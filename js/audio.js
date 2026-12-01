// the soundtrack. tracks live in assets/tracks/tracks.json: [{ "title": "...", "src": "assets/tracks/x.mp3" }]
(function () {
  'use strict';

  let tracks = [], cur = 0, el = null, actx = null, an = null, buf = null, muted = false, playing = false;
  let low = null, lowBuf = null, lp = null;
  const listeners = [];
  const emit = () => listeners.forEach(f => f());

  function graph() {
    if (an || !window.AudioContext && !window.webkitAudioContext) return;
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      const src = actx.createMediaElementSource(el);
      an = actx.createAnalyser(); an.fftSize = 64; an.smoothingTimeConstant = 0.78;
      buf = new Uint8Array(an.frequencyBinCount);
      // a low-pass in front of everything, wide open unless the site is encrypted
      lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.7;
      src.connect(lp); lp.connect(an); an.connect(actx.destination);
      // a second, barely smoothed analyser just for the low end, so kicks show up as kicks
      low = actx.createAnalyser(); low.fftSize = 1024; low.smoothingTimeConstant = 0.1;
      lowBuf = new Uint8Array(low.frequencyBinCount);
      src.connect(low);
    } catch (e) { an = null; }
  }

  function fadeIn() {
    const t0 = performance.now();
    const step = () => {
      if (!el || muted) return;
      const k = Math.min(1, (performance.now() - t0) / 3500);
      el.volume = 0.5 * k;
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }

  // ---- beat grid ----
  // the track is decoded once and analysed in a worker: spectral flux for onsets, autocorrelation for the
  // tempo, then the exact period and phase that put the most hits on the grid across the whole song.
  // half-time feels get the double-time grid, and each beat remembers how hard its kick and its snare hit.
  const grids = {};
  const WORKER = `
    onmessage = e => {
      const x = e.data, sr = 11025, N = 1024, hop = 128, fps = sr / hop, frames = Math.floor((x.length - N) / hop);
      const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
      const re = new Float32Array(N), im = new Float32Array(N), bits = Math.log2(N), rev = new Uint32Array(N);
      for (let i = 0; i < N; i++) { let r = 0; for (let k = 0; k < bits; k++) r |= ((i >> k) & 1) << (bits - 1 - k); rev[i] = r; }
      const cs = new Float32Array(N / 2), sn = new Float32Array(N / 2);
      for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = -Math.sin(2 * Math.PI * i / N); }
      // bins are ~10.8hz wide. all: the rhythm range for finding the tempo.
      // kick: 30-150hz (kicks, 808s). body + crack: 160-500hz and 1.5-5khz, a snare has both, a hat only the crack.
      const B = 465;
      let prev = new Float32Array(B), cur = new Float32Array(B);
      const rAll = new Float32Array(frames), rKick = new Float32Array(frames), rBody = new Float32Array(frames), rCrack = new Float32Array(frames);
      for (let f = 0; f < frames; f++) {
        for (let i = 0; i < N; i++) { re[rev[i]] = x[f * hop + i] * win[i]; im[rev[i]] = 0; }
        for (let size = 2; size <= N; size <<= 1) {
          const half = size >> 1, st = N / size;
          for (let s = 0; s < N; s += size) for (let k = 0; k < half; k++) {
            const t = k * st, a = s + k, b = a + half;
            const tr = re[b] * cs[t] - im[b] * sn[t], ti = re[b] * sn[t] + im[b] * cs[t];
            re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          }
        }
        let all = 0, kick = 0, body = 0, crack = 0;
        for (let k = 1; k < B; k++) {
          cur[k] = Math.log1p(10 * Math.hypot(re[k], im[k]));
          const d = cur[k] - prev[k];
          if (d <= 0) continue;
          if (k <= 200) all += d;
          if (k >= 3 && k <= 14) kick += d;
          else if (k >= 15 && k <= 46) body += d;
          else if (k >= 140) crack += d;
        }
        rAll[f] = all; rKick[f] = kick; rBody[f] = body; rCrack[f] = crack;
        const t = prev; prev = cur; cur = t;
      }
      const n = frames;
      const detrend = r => { const o = new Float32Array(n); for (let f = 0; f < n; f++) { let m = 0, c = 0; for (let d = -16; d <= 16; d++) { const v = r[f + d]; if (v !== undefined) { m += v; c++; } } o[f] = Math.max(0, r[f] - m / c); } return o; };
      const on = detrend(rAll), oKick = detrend(rKick), oBody = detrend(rBody), oCrack = detrend(rCrack);
      const score = (p, ph) => { let s = 0; for (let b = ph; b < n - 2; b += p) { const i = Math.round(b); s += Math.max(on[i - 1] || 0, on[i], on[i + 1]); } return s; };
      let lag0 = 0, best = -1;
      for (let lag = Math.floor(fps * 60 / 190); lag <= Math.ceil(fps); lag++) {
        let s = 0; for (let i = lag; i < n; i++) s += on[i] * on[i - lag];
        s *= Math.exp(-0.5 * Math.pow(Math.log2(60 * fps / lag / 120), 2));
        if (s > best) { best = s; lag0 = lag; }
      }
      let P = lag0, phase = 0, top = -1;
      for (let p = lag0 - 1.5; p <= lag0 + 1.5; p += 0.01) for (let ph = 0; ph < p; ph += 1) { const s = score(p, ph); if (s > top) { top = s; P = p; phase = ph; } }
      if (60 * fps / P < 100) {
        const h = P / 2; top = -1;
        for (let p = h - 0.5; p <= h + 0.5; p += 0.005) for (let ph = 0; ph < p; ph += 0.5) { const s = score(p, ph); if (s > top) { top = s; P = p; phase = ph; } }
      }
      const beats = Math.floor((n - phase) / P);
      const peak = (o, k) => { const i = Math.round(phase + k * P); let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, o[i + d] || 0); return m; };
      const norm = a => { const ref = Array.from(a).sort((p, q) => p - q)[Math.floor(a.length * 0.9)] || 1; for (let k = 0; k < a.length; k++) a[k] = Math.min(1, a[k] / ref); return a; };
      const K = new Float32Array(beats), SB = new Float32Array(beats), SC = new Float32Array(beats), S = new Float32Array(beats);
      for (let k = 0; k < beats; k++) { K[k] = peak(oKick, k); SB[k] = peak(oBody, k); SC[k] = peak(oCrack, k); }
      norm(K); norm(SB); norm(SC);
      // a snare needs both its body and its crack, with no 808 underneath (or the body is just the 808).
      // strict on purpose: a missed snare is fine, a hi-hat pretending to be one isn't.
      for (let k = 0; k < beats; k++) S[k] = K[k] < 0.3 ? Math.min(SB[k], SC[k]) : 0;
      postMessage({ bpm: +(60 * fps / P).toFixed(2), period: P / fps, offset: phase / fps, kick: K, snare: S });
    };`;

  async function analyse(t) {
    if (!t || grids[t.src] !== undefined) return grids[t && t.src];
    grids[t.src] = null;
    const key = 'beatgrid:v3:' + t.src;
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c) { c.kick = Float32Array.from(c.kick); c.snare = Float32Array.from(c.snare); grids[t.src] = c; return c; } } catch (e) {}
    try {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const full = await new Off(1, 44100, 44100).decodeAudioData(await (await fetch(t.src)).arrayBuffer());
      const sr = 11025, off = new Off(1, Math.ceil(full.duration * sr), sr);
      const src = off.createBufferSource(); src.buffer = full; src.connect(off.destination); src.start();
      const x = (await off.startRendering()).getChannelData(0).slice();
      const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
      const g = await new Promise((ok, bad) => {
        const w = new Worker(url);
        w.onmessage = e => { w.terminate(); ok(e.data); };
        w.onerror = err => { w.terminate(); bad(err); };
        w.postMessage(x, [x.buffer]);
      });
      URL.revokeObjectURL(url);
      if (t.bpm) { g.bpm = t.bpm; g.period = 60 / t.bpm; }
      if (t.offset != null) g.offset = t.offset;
      grids[t.src] = g;
      try { localStorage.setItem(key, JSON.stringify({ bpm: g.bpm, period: g.period, offset: g.offset, kick: Array.from(g.kick, v => +v.toFixed(2)), snare: Array.from(g.snare, v => +v.toFixed(2)) })); } catch (e) {}
      return g;
    } catch (e) {
      return null;
    }
  }

  function play(i) {
    if (!tracks.length) return false;
    cur = (i + tracks.length) % tracks.length;
    if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('ended', () => play(cur + 1)); }
    el.src = tracks[cur].src; el.volume = 0; el.muted = muted;
    analyse(tracks[cur]);
    graph();
    if (actx && actx.state === 'suspended') actx.resume();
    el.play().then(() => { playing = true; fadeIn(); emit(); }).catch(() => { playing = false; emit(); });
    emit();
    return true;
  }

  window.Player = {
    async load() {
      try { const r = await fetch('assets/tracks/tracks.json', { cache: 'no-cache' }); tracks = r.ok ? await r.json() : []; }
      catch (e) { tracks = []; }
      return tracks;
    },
    get tracks() { return tracks; },
    get current() { return tracks[cur] || null; },
    get index() { return cur; },
    get playing() { return playing; },
    get muted() { return muted; },
    start() { return playing ? true : play(cur); },
    play,
    next() { return play(cur + 1); },
    prev() { return play(cur - 1); },
    mute(v) { muted = v == null ? !muted : v; if (el) el.muted = muted; emit(); return muted; },
    bars(n) {
      const out = new Array(n).fill(0);
      if (!an || !playing || muted) return out;
      an.getByteFrequencyData(buf);
      for (let i = 0; i < n; i++) out[i] = buf[Math.min(buf.length - 1, 1 + Math.floor(i * (buf.length - 2) / n))] / 255;
      return out;
    },
    // where the song is right now in beats: { k: beat index, kick, snare } or null
    beat() {
      const t = tracks[cur], g = t && grids[t.src];
      if (!g || !el || !playing || muted || el.paused) return null;
      const heard = el.currentTime - ((actx && (actx.outputLatency || actx.baseLatency)) || 0);
      const k = Math.floor((heard - g.offset) / g.period);
      if (k < 0) return null;
      return { k, kick: g.kick[k] || 0, snare: g.snare[k] || 0, bpm: g.bpm };
    },
    analyse,
    muffle(on) {
      if (!lp) return;
      lp.frequency.setTargetAtTime(on ? 480 : 20000, actx.currentTime, on ? 0.7 : 0.25);
    },
    bass() {
      if (!low || !playing || muted) return 0;
      low.getByteFrequencyData(lowBuf);
      // bins are ~43hz wide here, so 1..4 is roughly 40-170hz
      return (lowBuf[1] + lowBuf[2] + lowBuf[3] + lowBuf[4]) / 1020;
    },
    on(f) { listeners.push(f); }
  };
})();

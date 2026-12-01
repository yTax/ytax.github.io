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

  function play(i) {
    if (!tracks.length) return false;
    cur = (i + tracks.length) % tracks.length;
    if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('ended', () => play(cur + 1)); }
    el.src = tracks[cur].src; el.volume = 0; el.muted = muted;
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

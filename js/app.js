(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HEX = '0123456789abcdef';
  const hex = n => Array.from({ length: n }, () => HEX[Math.random() * 16 | 0]).join('');
  const wait = ms => new Promise(r => setTimeout(r, still ? Math.min(ms, 30) : ms));
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const LINKS = [
    ['github', 'https://github.com/yTax'],
    ['discord', 'https://dsc.bio/clarke'],
    ['spotify', 'https://open.spotify.com/artist/4iyvPP3oT3dM7INRbJjdoy'],
    ['steam', 'https://steamcommunity.com/profiles/76561198855854971']
  ];
  const TAGS = ['reverse engineering', 'windows internals', 'go backends', 'taking software apart'];
  const ABOUT = "most of my time goes into reverse engineering, malware analysis and windows internals. i like taking software apart to see how it protects itself, finding where it breaks, and then writing protection that's annoying to take apart.";

  let POSTS = [];
  let view = 'home', busy = false, current = null;

  // pauses inside a transition. a click during one skips straight to the end.
  let skipping = false, skipNow = null;
  const hold = ms => (skipping || still) ? Promise.resolve() : new Promise(r => {
    const t = setTimeout(r, ms);
    skipNow = () => { clearTimeout(t); r(); };
  });
  function skip() { if (!busy || skipping) return; skipping = true; if (skipNow) skipNow(); }
  ['pointerdown', 'pointerup', 'click'].forEach(type => addEventListener(type, e => {
    if (!busy) return;
    e.stopPropagation(); e.preventDefault();
    if (type === 'click') skip();
  }, true));

  /* ---------- home ---------- */

  const home = $('home'), roseCv = $('rose'), hint = $('hint'), nameEl = $('name');
  const tag = $('tag'), tabs = $('tabs'), panel = $('panel'), mq = $('mq'), tilde = $('tilde');
  let state = 'intro';

  const rose = asciiView(roseCv, { font: 10, motes: 150, sway: 0.014, puff: 0.08, bloom: 0.55, click: () => (state === 'bud' ? enter() : rose.toggle()) });
  rose.setShape(OBJECTS.rose);
  fit(roseCv, rose);

  function fit(canvas, v) {
    const go = () => { const r = canvas.getBoundingClientRect(); if (r.width) v.resize(r.width, r.height, dpr()); };
    new ResizeObserver(go).observe(canvas);
    go();
  }

  mq.firstElementChild.innerHTML = Array(8).fill(LINKS.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">« ${n} »</a>`).join('')).join('');

  let tab = 'projects';
  function renderPanel() {
    if (tab === 'about') { panel.innerHTML = `<p class="about">${ABOUT}</p>`; return; }
    if (tab === 'links') {
      panel.innerHTML = LINKS.map(([n, u]) => `<a class="row" href="${u}" target="_blank" rel="noopener"><span>${n}</span><span>${u.replace('https://', '')}</span></a>`).join('');
      return;
    }
    const list = POSTS.filter(p => p.kind === tab);
    panel.innerHTML = list.length
      ? list.map(p => `<button type="button" class="row${p.locked ? ' locked' : ''}" data-id="${p.id}"><span${p.locked ? ' data-scramble="' + p.title.length + '"' : ''}>${p.locked ? hex(p.title.length) : p.title}</span><span>${esc(p.locked ? p.locked : p.blurb)}</span></button>`).join('')
      : '<p class="about">nothing here yet.</p>';
  }
  tabs.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    tab = b.dataset.t;
    tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    renderPanel();
  });
  panel.addEventListener('click', e => {
    const b = e.target.closest('button[data-id]');
    if (b) { e.stopPropagation(); open(b.dataset.id); }
  });
  setInterval(() => document.querySelectorAll('[data-scramble]').forEach(s => { s.textContent = hex(+s.dataset.scramble); }), 140);

  async function intro(skip) {
    const type = $('type');
    if (!skip) {
      const lines = ['> ytax.cc', '> loading ytax.exe', '> packed · entropy 7.97'];
      let out = '';
      for (const l of lines) {
        for (const ch of l) { out += ch; type.textContent = out + '_'; await wait(28); }
        out += '\n'; await wait(260);
      }
      await wait(300);
      type.textContent = '';
      const t0 = performance.now(), D = still ? 80 : 1400, final = 'ytax';
      while (true) {
        const k = Math.min(1, (performance.now() - t0) / D), len = Math.round(12 - 8 * k), keep = Math.floor(k * 1.15 * final.length);
        let s = '';
        for (let i = 0; i < len; i++) s += i < keep && i < final.length ? final[i] : HEX[Math.random() * 16 | 0];
        nameEl.textContent = s;
        if (k >= 1) break;
        await wait(40);
      }
    }
    type.textContent = '';
    nameEl.textContent = 'ytax';
    roseCv.classList.add('on');
    state = 'bud';
    home.classList.add('bud');
    hint.classList.add('on');
  }

  function enter() {
    if (state !== 'bud') return;
    state = 'in';
    home.classList.remove('bud');
    hint.classList.remove('on');
    rose.decrypt();
    [tag, tabs, panel, mq, tilde].forEach((el, i) => setTimeout(() => el.classList.add('on'), still ? 0 : 500 + i * 160));
    cycleTags();
    askTilt();
    if (Player.start()) $('np').hidden = false;
  }
  home.addEventListener('click', e => { if (!e.target.closest('a,button')) enter(); });

  function cycleTags() {
    let i = 0, n = 0, dir = 1;
    const step = () => {
      const w = TAGS[i];
      n += dir; tag.textContent = w.slice(0, n);
      if (dir > 0 && n >= w.length) { dir = -1; setTimeout(step, 1700); }
      else if (dir < 0 && n <= 0) { dir = 1; i = (i + 1) % TAGS.length; setTimeout(step, 260); }
      else setTimeout(step, dir > 0 ? 55 : 24);
    };
    setTimeout(step, still ? 0 : 900);
  }

  /* ---------- particles, for moving between pages ---------- */

  const fx = (() => {
    const c = $('fx'), ctx = c.getContext('2d'), cap = $('fxcap');
    let COLS = ['#5a1424', '#a2213f', '#e3355f', '#ff9db3', '#ffe3ea'];
    let W = 0, H = 0, N = 0, px, py, vx, vy, tx, ty, tone, on = false, alpha = 0, alphaT = 0, fadeRate = 5;
    let mx = -1e4, my = -1e4;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

    function size() {
      W = innerWidth; H = innerHeight;
      c.width = W * dpr(); c.height = H * dpr();
      ctx.setTransform(dpr(), 0, 0, dpr(), 0, 0);
    }
    function start(from) {
      size();
      N = W < 700 ? 1800 : 3200;
      px = new Float32Array(N); py = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
      tx = new Float32Array(N); ty = new Float32Array(N); tone = new Uint8Array(N);
      for (let i = 0; i < N; i++) {
        const q = from.length ? from[(i * 7919) % from.length] : [W / 2 + (Math.random() - 0.5) * 200, H / 2 + (Math.random() - 0.5) * 200];
        px[i] = tx[i] = q[0] + (Math.random() - 0.5) * 4;
        py[i] = ty[i] = q[1] + (Math.random() - 0.5) * 4;
        vx[i] = (Math.random() - 0.5) * 6; vy[i] = (Math.random() - 0.5) * 6;
        tone[i] = Math.random() * 5 | 0;
      }
      on = true; alpha = alphaT = 1; fadeRate = 5;
      c.classList.add('on');
    }
    function to(pts) {
      if (!pts.length) return;
      const off = Math.random() * pts.length | 0;
      for (let i = 0; i < N; i++) {
        const q = pts[(i * 7919 + off) % pts.length];
        tx[i] = q[0] + (Math.random() - 0.5) * 2; ty[i] = q[1] + (Math.random() - 0.5) * 2;
      }
    }
    function text(str) {
      const o = document.createElement('canvas'); o.width = W; o.height = H;
      const g = o.getContext('2d'), fs = Math.min(H * 0.2, W * 1.25 / Math.max(4, str.length));
      g.font = `600 ${fs}px "IBM Plex Mono", Consolas, monospace`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      g.fillText(str, W / 2, H * 0.42);
      const d = g.getImageData(0, 0, W, H).data, pts = [];
      for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (d[(y * W + x) * 4 + 3] > 128) pts.push([x, y]);
      cap.style.top = (H * 0.42 + fs * 0.62) + 'px';
      return pts;
    }
    function caption(s) { cap.textContent = s || ''; cap.classList.toggle('on', !!s); }
    function fade(fast) { alphaT = 0; fadeRate = fast ? 16 : 5; }
    function step(dt) {
      if (!on) return;
      alpha += (alphaT - alpha) * Math.min(1, dt * fadeRate);
      const f = Math.min(3, dt * 60), damp = Math.pow(0.8, f);
      for (let i = 0; i < N; i++) {
        vx[i] += (tx[i] - px[i]) * 0.06 * f; vy[i] += (ty[i] - py[i]) * 0.06 * f;
        const dx = px[i] - mx, dy = py[i] - my, d2 = dx * dx + dy * dy;
        if (d2 < 12100) { const d = Math.sqrt(d2) || 1, k = (1 - d / 110) * 9 * f; vx[i] += dx / d * k; vy[i] += dy / d * k; }
        vx[i] *= damp; vy[i] *= damp;
        px[i] += vx[i] * Math.min(f, 1.5); py[i] += vy[i] * Math.min(f, 1.5);
      }
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = COLS[k];
        for (let i = 0; i < N; i++) if (tone[i] === k) ctx.fillRect(px[i], py[i], 1.6, 1.6);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (alphaT === 0 && alpha < 0.02) { on = false; ctx.clearRect(0, 0, W, H); c.classList.remove('on'); }
    }
    return { start, to, text, caption, fade, step, setColors(c) { COLS = c; } };
  })();

  const screenPts = (canvas, v) => {
    const r = canvas.getBoundingClientRect();
    return v.targets().map(([x, y]) => [r.left + x, r.top + y]);
  };

  /* ---------- posts ---------- */

  const post = $('post'), objCv = $('obj'), md = $('md'), chapEl = $('chapters');
  const obj = asciiView(objCv, { font: 9, size: 0.34, spin: 0.35, tilt: 0.5, motes: 50, bloom: 0.45 });
  fit(objCv, obj);

  const mdCache = {};
  async function body(p) {
    if (p.locked) {
      return {
        html: `<p class="locked-note">${esc(p.locked)}.</p><p>${esc(p.blurb)}</p><pre class="cipher" data-cipher>${hex(900)}</pre>`,
        chapters: []
      };
    }
    if (!mdCache[p.id]) {
      try { const r = await fetch(`posts/${p.id}.md`, { cache: 'no-cache' }); mdCache[p.id] = r.ok ? await r.text() : 'this post is missing.'; }
      catch (e) { mdCache[p.id] = 'could not load this post.'; }
    }
    return renderMd(mdCache[p.id]);
  }

  async function fill(p) {
    const b = await body(p);
    $('kicker').textContent = (p.kind === 'research' ? 'research' : 'project') + (p.date ? ' · ' + p.date : '') + (p.tags ? ' · ' + p.tags : '');
    $('ptitle').textContent = p.title;
    $('pblurb').textContent = p.blurb;
    $('crumb').textContent = 'ytax.cc / ' + p.kind + ' / ' + p.id;
    md.innerHTML = b.html;
    chapEl.innerHTML = b.chapters.map((c, i) => `<li><button type="button" data-c="${c.id}"><i>${String(i + 1).padStart(2, '0')}</i>${esc(c.title)}</button></li>`).join('');
    chapters = b.chapters;
    const list = POSTS.filter(x => x.kind === p.kind), i = list.indexOf(p);
    const prev = list[i - 1], next = list[i + 1];
    $('pnext').innerHTML = (prev ? `<button type="button" data-id="${prev.id}">← <b>${prev.locked ? hex(prev.title.length) : prev.title}</b></button>` : '<span></span>') +
      (next ? `<button type="button" data-id="${next.id}"><b>${next.locked ? hex(next.title.length) : next.title}</b> →</button>` : '');
    obj.setShape(OBJECTS.get(p.object));
    obj.setRing(p.locked ? 'locked' : p.title);
    obj.setTilt(0.5); obj.setSpin(0.35);
    obj.lock(!!p.locked);
    obj.encrypt();
    figures();
    watchChapters();
  }

  async function open(id, instant) {
    const p = POSTS.find(x => x.id === id);
    if (!p || busy || (view === 'post' && current === p)) return;
    busy = true;
    const from = view === 'home' ? screenPts(roseCv, rose) : screenPts(objCv, obj);
    const fromEl = view === 'home' ? home : post;
    current = p;
    setHash(p.id);

    if (instant || still) {
      await fill(p);
      home.hidden = true; post.hidden = false; post.classList.remove('ghost');
      scrollTo(0, 0); view = 'post';
      setTimeout(() => obj.decrypt(), 300);
      busy = false;
      return;
    }

    skipping = false;
    fx.start(from);
    fromEl.classList.add(fromEl === home ? 'gone' : 'ghost');
    await hold(100);
    fx.to(fx.text(p.locked ? hex(p.title.length) : p.title));
    fx.caption(p.locked ? p.locked : p.blurb);
    const loading = fill(p);
    await hold(900);
    await loading;

    home.hidden = true; home.classList.remove('gone');
    post.hidden = false; post.classList.add('ghost');
    scrollTo(0, 0);
    view = 'post';
    obj.frame(performance.now() / 1000, 0);
    fx.caption('');
    if (!skipping) { fx.to(screenPts(objCv, obj)); await hold(680); }
    post.classList.remove('ghost');
    fx.fade(skipping);
    setTimeout(() => obj.decrypt(), skipping ? 0 : 200);
    busy = false; skipping = false;
  }

  async function goHome(instant) {
    if (view !== 'post' || busy) return;
    busy = true;
    setHash('');
    if (instant || still) {
      post.hidden = true; home.hidden = false; view = 'home'; current = null;
      unpreview();
      busy = false; return;
    }
    skipping = false;
    fx.start(screenPts(objCv, obj));
    post.classList.add('ghost');
    await hold(120);
    post.hidden = true;
    home.hidden = false; home.classList.add('gone');
    scrollTo(0, 0);
    view = 'home'; current = null;
    unpreview();
    rose.frame(performance.now() / 1000, 0);
    if (!skipping) { fx.to(screenPts(roseCv, rose)); await hold(720); }
    home.classList.remove('gone');
    fx.fade(skipping);
    busy = false; skipping = false;
  }

  $('back').addEventListener('click', () => goHome());
  // share links go to /p/<id>/, which has the preview card for discord and friends, then jumps to the post
  $('share').addEventListener('click', async () => {
    if (!current) return;
    const url = location.origin + '/p/' + current.id + '/', b = $('share');
    try { await navigator.clipboard.writeText(url); b.textContent = 'copied'; }
    catch (e) { b.textContent = url.replace(/^https?:\/\//, ''); }
    setTimeout(() => { b.textContent = 'copy link'; }, 1600);
  });
  $('pnext').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) open(b.dataset.id); });

  /* chapters: the list next to the object, and the object reacts as you move through them */
  let chapters = [], chapObs = null, activeChap = -1;
  function watchChapters() {
    if (chapObs) chapObs.disconnect();
    activeChap = -1;
    const heads = chapters.map(c => document.getElementById(c.id)).filter(Boolean);
    if (!heads.length) return;
    chapObs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        const i = heads.indexOf(en.target);
        if (i === activeChap) return;
        activeChap = i;
        chapEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
        obj.pulse();
        obj.setStage(i);
        obj.setTilt(0.32 + (i % 4) * 0.16);
        obj.setSpin(0.3 + (i % 3) * 0.15);
      });
    }, { rootMargin: '0px 0px -60% 0px' });
    heads.forEach(h => chapObs.observe(h));
  }
  chapEl.addEventListener('click', e => {
    const b = e.target.closest('button[data-c]');
    if (b) document.getElementById(b.dataset.c).scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  });

  /* figures: drawn as characters first, then the real image decrypts over them */
  const RAMP = ' .:-=+*#%@';
  function figures() {
    const obs = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      obs.unobserve(en.target);
      reveal(en.target);
    }), { rootMargin: '0px 0px -15% 0px' });
    md.querySelectorAll('.fig').forEach(f => {
      obs.observe(f);
      f.querySelector('.fig-box').addEventListener('click', () => lightbox(f));
    });
  }
  function reveal(f) {
    const img = f.querySelector('img'), cv = f.querySelector('canvas'), box = f.querySelector('.fig-box');
    img.onload = () => {
      box.classList.add('sized');
      requestAnimationFrame(() => {
        const r = cv.getBoundingClientRect(), g = cv.getContext('2d');
        cv.width = r.width * dpr(); cv.height = r.height * dpr();
        g.setTransform(dpr(), 0, 0, dpr(), 0, 0);
        const cw = 7, ch = 12, cols = Math.floor(r.width / cw), rows = Math.floor(r.height / ch);
        const s = document.createElement('canvas'); s.width = cols; s.height = rows;
        const sg = s.getContext('2d'); sg.drawImage(img, 0, 0, cols, rows);
        const d = sg.getImageData(0, 0, cols, rows).data;
        g.font = '11px ' + 'Consolas, "IBM Plex Mono", monospace'; g.textBaseline = 'top';
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4, l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
          const k = Math.min(RAMP.length - 1, l * RAMP.length | 0);
          if (!k) continue;
          g.fillStyle = l > 0.6 ? '#ff9db3' : l > 0.3 ? '#b5284b' : '#5a1424';
          g.fillText(RAMP[k], x * cw, y * ch);
        }
        setTimeout(() => f.classList.add('go'), still ? 0 : 700);
      });
    };
    img.onerror = () => {
      const g = cv.getContext('2d'), r = cv.getBoundingClientRect();
      cv.width = r.width; cv.height = r.height;
      g.fillStyle = '#6b6464'; g.font = '12px Consolas, monospace';
      g.fillText('[ image missing: ' + f.dataset.src + ' ]', 16, 24);
    };
    img.src = f.dataset.src;
  }
  function lightbox(f) {
    const lb = $('lightbox'), img = f.querySelector('img');
    if (!img.complete || !img.naturalWidth) return;
    lb.innerHTML = `<img src="${img.src}" alt="${esc(img.alt)}"><p>${f.querySelector('figcaption').innerHTML}</p>`;
    lb.hidden = false;
  }
  $('lightbox').addEventListener('click', () => { $('lightbox').hidden = true; });

  /* redactions: hover scrambles the bar, click gets told off */
  md.addEventListener('pointerover', e => {
    const r = e.target.closest('.redact'); if (!r || r._t) return;
    r.classList.add('live');
    r._t = setInterval(() => { r.textContent = hex(+r.dataset.n); }, 70);
  });
  md.addEventListener('pointerout', e => {
    const r = e.target.closest('.redact'); if (!r || r.contains(e.relatedTarget)) return;
    clearInterval(r._t); r._t = null;
    r.classList.remove('live'); r.textContent = '█'.repeat(+r.dataset.n);
  });
  md.addEventListener('click', e => {
    const r = e.target.closest('.redact'); if (!r) return;
    r.classList.remove('nope'); void r.offsetWidth; r.classList.add('nope');
    setTimeout(() => r.classList.remove('nope'), 1400);
  });

  /* reading progress: the post's address decrypts as you read */
  const prog = $('progress');
  let progT = 0;
  function progress(t) {
    if (t - progT < 0.08 || !current) return;
    progT = t;
    const max = document.documentElement.scrollHeight - innerHeight;
    const k = max > 0 ? Math.min(1, scrollY / max) : 1;
    const target = ('ytax.cc/#' + current.id).padEnd(22, ' ').slice(0, 22), n = Math.round(k * target.length);
    prog.innerHTML = `<b>${esc(target.slice(0, n))}</b>${hex(target.length - n)}`;
  }

  /* ---------- now playing ---------- */

  const npBars = $('npbars'), npTitle = $('nptitle');
  npBars.addEventListener('click', () => Player.mute());
  npTitle.addEventListener('click', () => (Player.playing ? Player.next() : Player.start()));
  const disc = document.createElement('button');
  disc.type = 'button'; disc.className = 'disc'; disc.setAttribute('aria-label', 'play or mute');
  $('np').append(disc);
  disc.addEventListener('click', e => {
    e.stopPropagation();
    if (!Player.playing) Player.start();
    renderList();
    tracklist.hidden = !tracklist.hidden;
  });
  function npRender() {
    const t = Player.current || Player.tracks[0];
    if (!t) return;
    npTitle.innerHTML = (Player.playing ? '' : '▶ ') + esc(t.title) + (t.artist ? ` <span>· ${esc(t.artist)}</span>` : '');
    if (t.cover && disc.dataset.src !== t.cover) {
      disc.dataset.src = t.cover;
      disc.innerHTML = `<img src="${t.cover}" alt="">`;
    }
    $('np').classList.toggle('playing', Player.playing && !Player.muted);
    npBars.classList.toggle('muted', Player.muted);
    npBars.setAttribute('aria-label', Player.muted ? 'unmute' : 'mute');
  }
  Player.on(npRender);
  const eq = npBars.querySelector('canvas'), eqx = eq.getContext('2d');
  eq.width = 30 * dpr(); eq.height = 14 * dpr();
  const lvl = new Float32Array(6);
  function bars() {
    if ($('np').hidden) return;
    const v = Player.bars(6), d = dpr();
    eqx.setTransform(d, 0, 0, d, 0, 0);
    eqx.clearRect(0, 0, 30, 14);
    eqx.fillStyle = Player.muted || !Player.playing ? '#3d3838' : '#e3355f';
    for (let i = 0; i < 6; i++) {
      lvl[i] += (v[i] - lvl[i]) * 0.35;
      const h = Math.max(2, Math.round(lvl[i] * 14));
      eqx.fillRect(i * 5, 14 - h, 3, h);
    }
  }

  /* ---------- hidden terminal ---------- */

  const term = $('term'), tout = $('termout'), tin = $('termin');
  const print = (s, cls) => { tout.insertAdjacentHTML('beforeend', (cls ? `<span class="${cls}">${esc(s)}</span>` : esc(s)) + '\n'); tout.scrollTop = tout.scrollHeight; };
  const CMDS = {
    help() { print('ls · open <post> · cat <post> · grep <word> · visualize · encrypt · decrypt · tracks · play [n] · next · mute · ytax · whoami · clear · exit', 'd'); },
    ls() { POSTS.forEach(p => print(`${p.kind.padEnd(9)} ${p.locked ? hex(p.title.length) : p.id}`)); },
    open(a) { const p = POSTS.find(x => x.id === a[0] || x.title === a[0]); if (!p) return print('no such post. try ls', 'r'); closeTerm(); open(p.id); },
    tracks() { if (!Player.tracks.length) return print('no tracks yet', 'd'); Player.tracks.forEach((t, i) => print(`${i + 1}. ${t.title}${i === Player.index && Player.playing ? '  ← playing' : ''}`)); },
    play(a) { if (!Player.tracks.length) return print('no tracks yet', 'd'); Player.play(a[0] ? +a[0] - 1 : Player.index); $('np').hidden = false; print('▶ ' + Player.current.title); },
    next() { if (Player.next()) print('▶ ' + Player.current.title); else print('no tracks yet', 'd'); },
    mute() { print(Player.mute() ? 'muted' : 'unmuted', 'd'); },
    whoami() { print('ytax'); },
    async cat(a) {
      const p = POSTS.find(x => x.id === a[0]);
      if (!p) return print('cat: ' + (a[0] || '') + ': no such post. try ls', 'r');
      if (p.locked) return print(hex(64) + '\n' + p.locked, 'd');
      (await postText(p)).split('\n').forEach(l => print(l));
    },
    async grep(a) {
      const q = a.join(' ').toLowerCase();
      if (!q) return print('usage: grep <word>', 'd');
      let n = 0;
      for (const p of POSTS) {
        if (p.locked) continue;
        for (const l of (await postText(p)).split('\n')) if (l.toLowerCase().includes(q)) { print(p.id + ': ' + l.trim().slice(0, 160)); n++; }
      }
      print(n ? n + (n > 1 ? ' matches' : ' match') + ' · open <post> to read it' : 'no matches', 'd');
    },
    visualize() { if (visualize(true)) closeTerm(); else print('go back home and decrypt the rose first', 'd'); },
    encrypt() { if (state !== 'in') return print('decrypt the rose first', 'd'); forced = true; if (!idle) sleep(); closeTerm(); },
    decrypt() { forced = false; wake(); print('decrypted', 'd'); },
    ytax() { closeTerm(); petals.toggle(); },
    sudo() { print('nice try', 'r'); },
    clear() { tout.textContent = ''; },
    exit() { closeTerm(); }
  };
  function openTerm() { term.hidden = false; if (!tout.textContent) print('ytax.cc · type help', 'r'); tin.focus(); }
  function closeTerm() { term.hidden = true; }
  $('termform').addEventListener('submit', e => {
    e.preventDefault();
    const line = tin.value.trim(); tin.value = '';
    if (!line) return;
    print('$ ' + line, 'd');
    const [c, ...a] = line.split(/\s+/);
    (CMDS[c.toLowerCase()] || (() => print(c + ': not found. try help', 'r')))(a);
  });
  tilde.addEventListener('click', e => { e.stopPropagation(); term.hidden ? openTerm() : closeTerm(); });
  addEventListener('keydown', e => {
    if (e.target === tin) { if (e.key === 'Escape' || e.key === '`') { e.preventDefault(); closeTerm(); } return; }
    if (e.key.length === 1) { typed = (typed + e.key.toLowerCase()).slice(-4); if (typed === 'ytax') petals.toggle(); }
    if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.metaKey && !e.altKey && view === 'home') visualize();
    if (e.key === '`' || e.key === '~') { e.preventDefault(); term.hidden ? openTerm() : closeTerm(); }
    else if (e.key === 'Escape') { if (viz) visualize(false); else if (!$('lightbox').hidden) $('lightbox').hidden = true; else if (view === 'post') goHome(); }
  });

  /* ---------- the rose listens to the music ---------- */

  // pulses come from the track's beat grid (see audio.js), so they land on the beat, not after it.
  // until the grid is ready, fall back to reacting to the low end live.
  let beatEnv = 0, bassAvg = 0, lastHit = 0, lastBeat = -1;
  // kicks and 808s make things swell
  function hit(v) {
    beatEnv = Math.max(beatEnv, v);
    if (v > 0.45) petals.kick();
  }
  function beatTick(now, dt) {
    const g = Player.beat();
    if (g) {
      if (g.k !== lastBeat) {
        lastBeat = g.k;
        if (g.kick > 0.4) hit(0.3 + 0.7 * g.kick);
      }
    } else {
      lastBeat = -1;
      const b = Player.bass();
      if (b > bassAvg * 1.18 + 0.04 && now - lastHit > 180) { lastHit = now; hit(1); }
      bassAvg += (b - bassAvg) * Math.min(1, dt * 3);
    }
    beatEnv = Math.max(0, beatEnv - dt * 4.5);
    rose.setBeat(viz ? Math.min(1.8, beatEnv * 1.8) : beatEnv);
    obj.setBeat(beatEnv * 0.6);
  }

  /* ---------- hovering a project turns the rose into its object ---------- */

  let previewing = null, nameTok = 0;
  function scrambleName(target) {
    const tok = ++nameTok, from = nameEl.textContent, t0 = performance.now(), D = still ? 0 : 380;
    const step = () => {
      if (tok !== nameTok) return;
      const k = D ? Math.min(1, (performance.now() - t0) / D) : 1;
      const len = Math.round(from.length + (target.length - from.length) * k), keep = Math.floor(k * target.length);
      let out = '';
      for (let i = 0; i < len; i++) out += i < keep ? target[i] : HEX[Math.random() * 16 | 0];
      nameEl.textContent = k < 1 ? out : target;
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }
  function preview(p) {
    if (!p || previewing === p.id || state !== 'in' || view !== 'home' || busy || idle) return;
    previewing = p.id;
    rose.setShape(OBJECTS.get(p.object));
    rose.setRing(p.locked ? 'locked' : p.title);
    rose.pulse();
    scrambleName(p.locked ? hex(p.title.length) : p.title);
  }
  function unpreview() {
    if (!previewing) return;
    previewing = null;
    rose.setShape(OBJECTS.rose);
    rose.setRing('');
    scrambleName('ytax');
  }
  panel.addEventListener('pointerover', e => {
    const b = e.target.closest('button[data-id]');
    if (b) preview(POSTS.find(x => x.id === b.dataset.id));
  });
  panel.addEventListener('pointerout', e => {
    const to = e.relatedTarget;
    if (!to || !to.closest || !to.closest('#panel button[data-id]')) unpreview();
  });

  /* ---------- idle: after a minute everything encrypts itself again ---------- */

  let idle = false, forced = false, idleK = 0, idleEls = [], idleT = 0, lastInput = performance.now();
  function sleep() {
    idle = true;
    unpreview();
    idleEls = [nameEl, ...tabs.querySelectorAll('button'), ...panel.querySelectorAll('.row span:not([data-scramble]), .about')]
      .map(el => ({ el, orig: el.textContent, th: Array.from(el.textContent, () => Math.random()) }));
    if (view === 'home') { rose.encrypt(); tag.classList.add('hush'); } else obj.encrypt();
    Player.muffle(true);
  }
  function wake() {
    if (!idle || forced) return;
    idle = false;
    Player.muffle(false);
    if (view === 'home') { rose.decrypt(); tag.classList.remove('hush'); }
    else if (current && !current.locked) obj.decrypt();
  }
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(t =>
    addEventListener(t, () => { lastInput = performance.now(); wake(); }, { passive: true, capture: true }));
  function idleTick(now, dt) {
    if (!idle && !viz && state === 'in' && !busy && term.hidden && now - lastInput > 60000) sleep();
    if (!idle && idleK === 0) return;
    idleK = Math.max(0, Math.min(1, idleK + (idle ? dt / 1.8 : -dt / 0.7)));
    if (view !== 'home' || (idleK > 0 && now - idleT < 70)) return;
    idleT = now;
    for (const it of idleEls) {
      let s = '';
      for (let i = 0; i < it.orig.length; i++) {
        const ch = it.orig[i];
        s += ch !== ' ' && it.th[i] < idleK ? HEX[Math.random() * 16 | 0] : ch;
      }
      it.el.textContent = s;
    }
    if (!idle && idleK === 0) idleEls = [];
  }

  /* ---------- tab icon is a tiny live rose, title cycles like the old site ---------- */

  const icon = document.createElement('link');
  icon.rel = 'icon';
  document.head.append(icon);
  const ic = document.createElement('canvas');
  ic.width = ic.height = 32;
  const icx = ic.getContext('2d');
  const TYPED = (() => {
    const n = 'ytax.cc', f = [];
    for (let i = 1; i <= n.length; i++) f.push(n.slice(0, i));
    return f.concat([n, n, n, '0x79746178', n, n]);
  })();
  let tick = 0;
  setInterval(() => {
    tick++;
    const src = view === 'post' ? objCv : roseCv;
    if (src.width && (view === 'post' || state !== 'intro')) {
      const s = Math.min(src.width, src.height) * 0.9;
      icx.fillStyle = '#000';
      icx.fillRect(0, 0, 32, 32);
      icx.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 32, 32);
      icon.href = ic.toDataURL('image/png');
    }
    document.title = idle ? hex(8)
      : view === 'post' && current ? `${current.locked ? hex(current.title.length) : current.title} · ytax.cc`
      : state === 'in' ? TYPED[tick % TYPED.length]
      : 'ytax.cc';
  }, 400);

  /* ---------- reading to the end gets a little spin ---------- */

  let endSeen = null;
  new IntersectionObserver(en => {
    if (!en[0].isIntersecting || !current || view !== 'post' || endSeen === current.id || scrollY < 200) return;
    endSeen = current.id;
    obj.pulse();
    obj.setSpin(2.4);
    setTimeout(() => obj.setSpin(0.35), 1600);
  }, { threshold: 0.6 }).observe($('pnext'));

  /* ---------- track list under the record ---------- */

  const tracklist = document.createElement('div');
  tracklist.className = 'nplist';
  tracklist.hidden = true;
  $('np').append(tracklist);
  function renderList() {
    tracklist.innerHTML = Player.tracks.map((t, i) =>
      `<button type="button" data-i="${i}" class="${i === Player.index && Player.playing ? 'on' : ''}">` +
      `${t.cover ? `<img src="${t.cover}" alt="">` : '<i></i>'}<span>${esc(t.title)}${t.artist ? ` <em>· ${esc(t.artist)}</em>` : ''}</span></button>`
    ).join('') + `<button type="button" data-tint>rose colours: <b>${tint ? 'from the cover' : 'rose'}</b></button>` +
      `<button type="button" data-mute>${Player.muted ? 'unmute' : 'mute'}</button>`;
  }
  tracklist.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (b.hasAttribute('data-mute')) { Player.mute(); renderList(); return; }
    if (b.hasAttribute('data-tint')) {
      tint = !tint;
      try { localStorage.setItem('tint', tint ? 'cover' : 'rose'); } catch (err) {}
      retint(); renderList(); return;
    }
    Player.play(+b.dataset.i);
    tracklist.hidden = true;
  });
  document.addEventListener('click', e => { if (!tracklist.hidden && !e.target.closest('.np')) tracklist.hidden = true; });
  Player.on(() => { if (!tracklist.hidden) renderList(); });

  /* ---------- the rose can take the colours of the cover art (switched on in the track list) ---------- */

  const ROSE_THEME = { shades: ['#4a1121', '#7c1b35', '#b5284b', '#e3355f', '#ff9db3'], hot: '#ffc2cf', ringBack: '#5a2633', ringFront: '#ff9db3' };
  const GREY_STEM = ['#141414', '#222222', '#363636', '#4f4f4f', '#7a7a7a'];
  let tint = false, theme = ROSE_THEME;
  try { tint = localStorage.getItem('tint') === 'cover'; } catch (e) {}
  const coverThemes = {};
  function themeFrom(h, s) {
    // grey covers give a grey, smoky rose instead of a random hue
    const S = s < 0.12 ? 6 : Math.max(38, Math.min(85, s * 120));
    const c = l => `hsl(${Math.round(h)}, ${Math.round(S)}%, ${l}%)`;
    return {
      shades: [c(14), c(26), c(40), c(56), c(74)], ramp: [8, 14, 21, 30, 40, 52, 67, 81].map(c), hot: c(86), spec: c(95),
      ringBack: c(22), ringFront: c(74), mote: [c(20), c(74)], stem: s < 0.12 ? GREY_STEM : undefined
    };
  }
  function coverTheme(src) {
    if (coverThemes[src]) return Promise.resolve(coverThemes[src]);
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0, 32, 32);
        const d = g.getImageData(0, 0, 32, 32).data, hist = new Float32Array(36);
        let sat = 0, wsum = 0;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
          const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
          if (dd < 0.001) continue;
          const s = dd / (1 - Math.abs(2 * l - 1));
          let h = mx === r ? ((gg - b) / dd) % 6 : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4;
          h = (h * 60 + 360) % 360;
          const w = s * (l > 0.12 && l < 0.88 ? 1 : 0.15);
          hist[Math.floor(h / 10) % 36] += w; sat += s * w; wsum += w;
        }
        let bi = 0;
        for (let i = 1; i < 36; i++) if (hist[i] > hist[bi]) bi = i;
        const t = themeFrom(bi * 10 + 5, wsum ? (sat / wsum) * Math.min(1, wsum / 200) : 0);
        coverThemes[src] = t;
        res(t);
      };
      im.onerror = () => res(null);
      im.src = src;
    });
  }
  function applyTheme(t) {
    theme = t || ROSE_THEME;
    rose.setPalette(theme);
    obj.setPalette(theme);
    fx.setColors([theme.shades[0], theme.shades[2], theme.shades[3], theme.shades[4], theme.hot]);
  }
  async function retint() {
    const t = Player.current || Player.tracks[0];
    applyTheme(tint && t && t.cover ? await coverTheme(t.cover) : null);
  }
  Player.on(retint);

  /* ---------- visualizer: everything but the rose goes away and it dances ---------- */

  let viz = false;
  const vizExit = document.createElement('button');
  vizExit.type = 'button';
  vizExit.className = 'viz-exit';
  vizExit.textContent = '× exit visualizer';
  vizExit.hidden = true;
  document.body.append(vizExit);
  function visualize(on) {
    on = on == null ? !viz : on;
    if (on && (view !== 'home' || state !== 'in' || busy)) return false;
    viz = on;
    home.classList.toggle('viz', on);
    document.body.classList.toggle('viz', on);
    vizExit.hidden = !on;
    if (on) { unpreview(); wake(); }
    return true;
  }
  vizExit.addEventListener('click', e => { e.stopPropagation(); visualize(false); });

  /* ---------- posts as plain text, for cat and grep in the terminal ---------- */

  const plain = md => md
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[\[redacted(?::(\d+))?(?:\|[^\]]+)?\]\]/g, (m, n) => '█'.repeat(+n || 10))
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '[fig: $1]')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|`/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  async function postText(p) {
    if (mdCache[p.id] == null) {
      try { const r = await fetch(`posts/${p.id}.md`, { cache: 'no-cache' }); mdCache[p.id] = r.ok ? await r.text() : ''; }
      catch (e) { mdCache[p.id] = ''; }
    }
    return plain(mdCache[p.id]);
  }

  /* ---------- phones: tilt to turn things ---------- */

  function onTilt(e) {
    if (e.gamma == null) return;
    const r = Math.max(-1, Math.min(1, e.gamma / 40)) * 0.7;
    const t = Math.max(-1, Math.min(1, (e.beta - 45) / 45)) * 0.35;
    rose.setExt(r, t);
    obj.setExt(r, t);
  }
  let tiltOn = false;
  function askTilt() {
    if (tiltOn || !matchMedia('(pointer: coarse)').matches) return;
    const D = window.DeviceOrientationEvent;
    const on = () => { tiltOn = true; addEventListener('deviceorientation', onTilt); };
    if (D && typeof D.requestPermission === 'function') D.requestPermission().then(s => { if (s === 'granted') on(); }).catch(() => {});
    else if (D) on();
    const M = window.DeviceMotionEvent;
    if (M && typeof M.requestPermission === 'function') M.requestPermission().then(s => { if (s === 'granted') addEventListener('devicemotion', onShake); }).catch(() => {});
    else if (M) addEventListener('devicemotion', onShake);
  }
  // shake: three hard jolts within a second blow the rose apart (or put it back)
  let shakeN = 0, shakeT = 0, shookAt = 0;
  function onShake(e) {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a) return;
    const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0), now = performance.now();
    if (m < 24) return;
    if (now - shakeT > 900) shakeN = 0;
    shakeN++; shakeT = now;
    if (shakeN >= 3 && now - shookAt > 1500) { shookAt = now; shakeN = 0; petals.toggle(); }
  }

  let typed = '';

  /* ---------- type "ytax": the rose breaks, the petals fall and pile up, tiny roses rain on top ---------- */

  const petals = (() => {
    const c = document.createElement('canvas');
    c.className = 'petals';
    document.body.append(c);
    const g = c.getContext('2d');
    const hintEl = document.createElement('button');
    hintEl.type = 'button';
    hintEl.className = 'egg-hint';
    hintEl.hidden = true;
    hintEl.textContent = matchMedia('(pointer: coarse)').matches ? 'tap here to put the rose back' : 'type ytax again to put the rose back';
    document.body.append(hintEl);
    hintEl.addEventListener('click', e => { e.stopPropagation(); toggle(); });

    const CH = '@%#*o', COLS = ['#7c1b35', '#b5284b', '#e3355f', '#ff9db3'], BW = 6;
    let items = [], ground = new Float32Array(2), mode = 'off', W = 0, H = 0, mx = -1e4, my = -1e4, kicked = false, rainT = 0;
    const size = () => {
      W = innerWidth; H = innerHeight;
      c.width = W * dpr(); c.height = H * dpr();
      ground = new Float32Array(Math.ceil(W / BW) + 2);
      items.forEach(p => { p.landed = false; });
    };
    size();
    addEventListener('resize', size);
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

    const floor = x => H - ground[Math.max(0, Math.min(ground.length - 1, Math.floor(x / BW)))];
    function land(p) {
      p.landed = true; p.vx = p.vy = p.vr = 0; p.hy = 0; p.hv = 0;
      p.rot = p.kind === 'r' ? (Math.random() < 0.5 ? -1.5 : 1.5) + (Math.random() - 0.5) * 0.3 : p.rot * 0.2 + (Math.random() - 0.5) * 0.6;
      p.y = floor(p.x) - p.s * 0.35;
      const a = Math.max(0, Math.floor((p.x - p.s / 2) / BW)), b = Math.min(ground.length - 1, Math.floor((p.x + p.s / 2) / BW));
      for (let i = a; i <= b; i++) ground[i] = Math.min(H * 0.22, ground[i] + p.s * 0.3);
    }

    function explode() {
      if (mode !== 'off' || view !== 'home' || state !== 'in' || busy) return;
      unpreview();
      const pts = screenPts(roseCv, rose);
      if (!pts.length) return;
      const r = roseCv.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.45;
      ground.fill(0);
      items = Array.from({ length: W < 700 ? 140 : 240 }, (_, i) => {
        const q = pts[(i * 7919) % pts.length], dx = q[0] - cx, dy = q[1] - cy, d = Math.hypot(dx, dy) || 1;
        const sp = 300 + Math.random() * 600;
        return {
          kind: 'p', x: q[0], y: q[1],
          vx: dx / d * sp + (Math.random() - 0.5) * 120, vy: dy / d * sp - 220 - Math.random() * 220,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9,
          ch: CH[Math.random() * CH.length | 0], col: theme.shades[1 + (Math.random() * 4 | 0)],
          s: 9 + Math.random() * 9, ph: Math.random() * 6.28, a: 1, landed: false, hy: 0, hv: 0, tx: 0, ty: 0
        };
      });
      roseCv.style.opacity = '0';
      mode = 'free'; rainT = -1.2;
      setTimeout(() => { if (mode === 'free') hintEl.hidden = false; }, 1200);
    }

    function rain() {
      items.push({
        kind: 'r', x: Math.random() * W, y: -26, vx: (Math.random() - 0.5) * 20, vy: 80 + Math.random() * 60,
        rot: (Math.random() - 0.5) * 0.4, vr: (Math.random() - 0.5) * 0.8, s: 11 + Math.random() * 4,
        ph: Math.random() * 6.28, a: 1, landed: false, hy: 0, hv: 0, tx: 0, ty: 0
      });
      let roses = 0;
      for (const p of items) if (p.kind === 'r') roses++;
      if (roses > 220) { const i = items.findIndex(p => p.kind === 'r' && p.landed); if (i >= 0) items.splice(i, 1); }
    }

    function restore() {
      if (mode !== 'free') return;
      hintEl.hidden = true;
      if (view === 'home') {
        const pts = screenPts(roseCv, rose);
        items.forEach((p, i) => { const q = pts.length ? pts[(i * 7919) % pts.length] : [W / 2, H / 2]; p.tx = q[0]; p.ty = q[1]; p.landed = false; p.hy = 0; });
        mode = 'back';
        setTimeout(() => { roseCv.style.opacity = ''; rose.pulse(); }, 750);
        setTimeout(() => { mode = 'fade'; }, 1050);
      } else {
        roseCv.style.opacity = '';
        mode = 'fade';
      }
    }

    function toggle() { mode === 'free' ? restore() : explode(); }

    function drawItem(p) {
      g.save();
      g.translate(p.x, p.y + p.hy);
      g.rotate(p.rot);
      g.globalAlpha = p.a * (view === 'post' ? 0.45 : 0.92);
      g.font = p.s + 'px Consolas, "IBM Plex Mono", monospace';
      if (p.kind === 'r') {
        g.fillStyle = theme.shades[4]; g.fillText('@', 0, 0);
        g.fillStyle = '#5e6b62'; g.fillText(',', 0, p.s * 0.75); g.fillText('|', 0, p.s * 1.3);
      } else {
        g.fillStyle = p.col; g.fillText(p.ch, 0, 0);
      }
      g.restore();
    }

    function step(dt, t) {
      if (mode === 'off') return;
      g.setTransform(dpr(), 0, 0, dpr(), 0, 0);
      g.clearRect(0, 0, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const kick = kicked; kicked = false;
      if (mode === 'free') { rainT += dt; while (rainT > 0.16) { rainT -= 0.16; rain(); } }
      for (const p of items) {
        if (mode === 'back') {
          p.vx += (p.tx - p.x) * 18 * dt; p.vy += (p.ty - p.y) * 18 * dt;
          p.vx *= Math.exp(-dt * 7); p.vy *= Math.exp(-dt * 7); p.vr *= Math.exp(-dt * 4);
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        } else if (p.landed) {
          if (kick) p.hv = -(60 + Math.random() * 90);
          if (p.hv || p.hy) { p.hv += 900 * dt; p.hy += p.hv * dt; if (p.hy >= 0) { p.hy = 0; p.hv = 0; } }
        } else {
          const grav = p.kind === 'r' ? 120 : 520;
          p.vx *= Math.exp(-dt * 1.2); p.vy *= Math.exp(-dt * (p.kind === 'r' ? 0.4 : 1.2));
          p.vy += grav * dt;
          p.vx += Math.sin(t * 1.4 + p.ph) * (p.kind === 'r' ? 30 : 18) * dt;
          const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
          if (d2 < 8100) { const d = Math.sqrt(d2) || 1; p.vx += dx / d * 900 * dt; p.vy += dy / d * 600 * dt; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          if (p.x < 4) { p.x = 4; p.vx = Math.abs(p.vx) * 0.4; } else if (p.x > W - 4) { p.x = W - 4; p.vx = -Math.abs(p.vx) * 0.4; }
          if (p.vy > 0 && p.y >= floor(p.x) - p.s * 0.35) land(p);
        }
        if (mode === 'fade') p.a -= dt * 2.5;
        if (p.a > 0) drawItem(p);
      }
      if (mode === 'fade' && items.every(p => p.a <= 0)) { mode = 'off'; items = []; ground.fill(0); g.clearRect(0, 0, W, H); }
    }

    return { toggle, step, kick() { if (mode === 'free') kicked = true; } };
  })();

  /* ---------- optional background: the page's own code scrolling by as a hex dump. preview with ?bg=hex ---------- */

  const hexbg = (() => {
    if (!/[?&]bg=hex\b/.test(location.search)) return { step() {} };
    document.documentElement.classList.add('bg-hex');
    const c = document.createElement('canvas');
    c.className = 'bghex';
    document.body.prepend(c);
    const g = c.getContext('2d');
    let bytes = new TextEncoder().encode(document.documentElement.outerHTML);
    fetch('js/app.js').then(r => r.text()).then(t => { bytes = new TextEncoder().encode(t); }).catch(() => {});
    let W = 0, H = 0, off = 0, glow = 0;
    const size = () => { W = innerWidth; H = innerHeight; c.width = W * dpr(); c.height = H * dpr(); };
    size();
    addEventListener('resize', size);
    const LH = 17, COLW = 610;
    return {
      step(dt, beat) {
        glow = Math.max(beat, glow - dt * 3);
        off += dt * 7;
        g.setTransform(dpr(), 0, 0, dpr(), 0, 0);
        g.clearRect(0, 0, W, H);
        g.font = '12px Consolas, "IBM Plex Mono", monospace';
        g.textBaseline = 'top';
        g.fillStyle = `rgba(228, 227, 227, ${0.045 + glow * 0.05})`;
        const cols = Math.max(1, Math.floor(W / COLW)), x0 = (W - cols * COLW) / 2 + 10;
        const first = Math.floor(off / LH), y0 = -(off % LH), rows = Math.ceil(H / LH) + 1;
        for (let k = 0; k < cols; k++) for (let r = 0; r < rows; r++) {
          const base = ((first + r) * 16 + k * 4096) % bytes.length;
          let h = '', a = '';
          for (let j = 0; j < 16; j++) {
            const v = bytes[(base + j) % bytes.length];
            h += v.toString(16).padStart(2, '0') + (j === 7 ? '  ' : ' ');
            a += v >= 32 && v < 127 ? String.fromCharCode(v) : '.';
          }
          g.fillText(base.toString(16).padStart(8, '0') + '  ' + h + ' ' + a, x0 + k * COLW, y0 + r * LH);
        }
      }
    };
  })();

  /* ---------- routing ---------- */

  let ownHash = false;
  function setHash(id) {
    ownHash = true;
    if (id) location.hash = id; else history.replaceState(null, '', location.pathname + location.search);
    setTimeout(() => { ownHash = false; }, 0);
  }
  addEventListener('hashchange', () => {
    if (ownHash) return;
    const id = location.hash.slice(1);
    if (id && POSTS.some(p => p.id === id)) open(id);
    else if (!id) goHome();
  });

  /* ---------- loop + boot ---------- */

  let last = performance.now();
  function loop(now) {
    const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!document.hidden) {
      if (!home.hidden) rose.frame(t, dt);
      if (!post.hidden) { obj.frame(t, dt); progress(t); }
      fx.step(dt);
      bars();
      beatTick(now, dt);
      hexbg.step(dt, beatEnv);
      petals.step(dt, t);
      idleTick(now, dt);
      const c = md.querySelector('[data-cipher]');
      if (c && Math.random() < 0.2) c.textContent = hex(900);
    }
    requestAnimationFrame(loop);
  }

  (async () => {
    try { const r = await fetch('posts/index.json', { cache: 'no-cache' }); POSTS = await r.json(); }
    catch (e) { POSTS = []; }
    renderPanel();
    await Player.load();
    requestAnimationFrame(loop);
    const id = location.hash.slice(1);
    if (id && POSTS.some(p => p.id === id)) {
      await intro(true);
      state = 'in'; home.classList.remove('bud'); hint.classList.remove('on'); rose.decrypt();
      [tag, tabs, panel, mq, tilde].forEach(el => el.classList.add('on'));
      cycleTags();
      if (Player.tracks.length) { $('np').hidden = false; npRender(); }
      askTilt();
      open(id, true);
    } else {
      intro(false);
    }
  })();
})();

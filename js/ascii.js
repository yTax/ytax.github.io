// draws a 3D point cloud as shaded characters. the rose and every post object go through this.
(function () {
  'use strict';

  const MONO = '"Martian Mono",Consolas,ui-monospace,monospace';
  const HEX = '0123456789abcdef';
  const RAMP = '.,:;=+*xoO0#%@';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how far the rose opens. fully open (1) folds the outer petals down and it looks wilted.
  const OPEN = 0.9;

  // colour slots. MAIN is the surface (8 shades), SEC is detail and encrypted hex, STEM is the stem and leaves.
  const MAIN = 1, SEC = 9, STEM = 14, HOT = 19, SPEC = 20, MOTE = 21, NL = 23;
  const DEF = {
    ramp: ['#2a0a13', '#4a1121', '#6e1830', '#962240', '#c22c52', '#e3355f', '#ff7593', '#ffb3c4'],
    sec: ['#2a2426', '#433a3d', '#62585b', '#877c7f', '#b3a8ab'],
    stem: ['#18301f', '#25472f', '#356343', '#4f8a5f', '#86b892'],
    hot: '#ffc2cf', spec: '#fff2f5', ringBack: '#5a2633', ringFront: '#ff9db3', mote: ['#5a2030', '#ff9db3']
  };

  window.asciiView = function (canvas, opt) {
    opt = Object.assign({
      font: 10, size: 0.36, spin: 0.3, tilt: 0.55, zoff: 0.1, ring: '', click: null,
      edge: 0.45,   // depth jump (object units) where one surface overlaps another, drawn as an outline
      outline: false, // also outline the silhouette
      gamma: 1.4,   // contrast of the shading
      spec: 1,      // white highlights where the light glints
      bloom: 0.5,   // glow strength
      motes: 0,     // dust floating around the object
      sway: 0,      // petals breathing
      puff: 0       // how far the shape opens up on a kick
    }, opt);
    const pal = new Array(NL).fill('');
    let ringBack, ringFront;
    function paint(t) {
      t = t || {};
      const ramp = t.ramp || DEF.ramp, sec = t.sec || DEF.sec, stem = t.stem || DEF.stem, mote = t.mote || DEF.mote;
      for (let i = 0; i < 8; i++) pal[MAIN + i] = ramp[i];
      for (let i = 0; i < 5; i++) { pal[SEC + i] = sec[i]; pal[STEM + i] = stem[i]; }
      pal[HOT] = t.hot || DEF.hot; pal[SPEC] = t.spec || DEF.spec;
      pal[MOTE] = mote[0]; pal[MOTE + 1] = mote[1];
      ringBack = t.ringBack || DEF.ringBack; ringFront = t.ringFront || DEF.ringFront;
    }
    paint();

    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, px = 1, g = null;
    let zb, kind, lum, spc, chars, lvl, rnd, rev, rowMask, minC, maxC, buf;
    let cloud = null, dyn = null, open = 1, openT = 1, lastOpen = -1;
    let enc = 1, encT = 1, dec = false, locked = false;
    let rot = 0.6, tilt = opt.tilt, tiltT = opt.tilt, spin = opt.spin, burst = 0, ring = opt.ring;
    let fling = 0, beat = 0, swayT = opt.sway, swayC = opt.sway, extRot = 0, extTilt = 0, extRotS = 0, extTiltS = 0;
    let stage = 0, stageT = 0, pox = new Float32Array(1), poy = pox, poz = pox, por = pox;
    const ptr = { x: 0, y: 0, in: false, down: false, lastX: 0, moved: 0, sx: 0, sy: 0 };
    let lit = [];

    // dust: radius, angle, height, speed, phase
    const M = opt.motes, mr = new Float32Array(M), ma = new Float32Array(M), mz = new Float32Array(M), mw = new Float32Array(M), mp = new Float32Array(M);
    for (let m = 0; m < M; m++) {
      mr[m] = 0.3 + Math.sqrt(Math.random()) * 1.05; ma[m] = Math.random() * 6.283; mz[m] = -0.95 + Math.random() * 2.1;
      mw[m] = (0.05 + Math.random() * 0.12) / mr[m]; mp[m] = Math.random() * 6.283;
    }

    // glow: the frame is halved four times and the two smallest are added back on top
    const blur = [];
    function bloom(a) {
      if (!a || !canvas.width) return;
      let src = canvas, w = canvas.width, h = canvas.height;
      for (let k = 0; k < 4; k++) {
        w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
        if (!blur[k]) { const c = document.createElement('canvas'); blur[k] = { c, g: c.getContext('2d') }; }
        const b = blur[k];
        if (b.c.width !== w || b.c.height !== h) { b.c.width = w; b.c.height = h; }
        b.g.globalCompositeOperation = 'copy';
        b.g.imageSmoothingEnabled = true;
        b.g.drawImage(src, 0, 0, w, h);
        src = b.c;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = Math.min(1, a * 0.8);
      ctx.drawImage(blur[2].c, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(blur[3].c, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function grid() {
      ctx.font = opt.font + 'px ' + MONO;
      const cw = ctx.measureText('M').width || opt.font * 0.6, ch = opt.font * 1.12;
      const cols = Math.max(8, Math.floor(W / cw)), rows = Math.max(8, Math.floor(H / ch));
      g = { cw, ch, cols, rows, ox: (W - cols * cw) / 2, oy: (H - rows * ch) / 2 };
      const n = cols * rows;
      zb = new Float32Array(n); kind = new Uint8Array(n); lum = new Float32Array(n); spc = new Float32Array(n);
      chars = new Uint16Array(n); lvl = new Uint8Array(n); rnd = new Float32Array(n); rev = new Float32Array(n);
      rowMask = new Uint32Array(rows); minC = new Int32Array(rows); maxC = new Int32Array(rows); buf = new Uint16Array(cols);
      for (let i = 0; i < n; i++) {
        rnd[i] = Math.random();
        const dx = (i % cols - cols / 2) / (cols / 2), dy = ((i / cols | 0) - rows * 0.45) / (rows / 2);
        rev[i] = Math.min(1, 0.85 * Math.hypot(dx, dy * 0.9) + 0.15 * Math.random());
      }
    }

    // the character grid depends on the font, so measure again once it has loaded
    if (document.fonts) document.fonts.load('10px "Martian Mono"').then(() => { if (W) grid(); }, () => {});

    function resize(w, h, scale) {
      if (!w || !h) return;
      W = w; H = h; px = Math.max(1, Math.min(3, scale || 1));
      canvas.width = Math.round(w * px); canvas.height = Math.round(h * px);
      grid();
    }

    const local = e => { const r = canvas.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * W; ptr.y = (e.clientY - r.top) / r.height * H; };
    canvas.addEventListener('pointermove', e => { local(e); ptr.in = true; if (ptr.down) ptr.moved = Math.max(ptr.moved, Math.hypot(ptr.x - ptr.sx, ptr.y - ptr.sy)); });
    canvas.addEventListener('pointerleave', () => { ptr.in = false; ptr.down = false; });
    canvas.addEventListener('pointerdown', e => { local(e); ptr.in = true; ptr.down = true; ptr.moved = 0; ptr.sx = ptr.x; ptr.sy = ptr.y; ptr.lastX = ptr.x; fling = 0; });
    canvas.addEventListener('pointerup', e => {
      ptr.down = false;
      if (ptr.moved < 6) (opt.click || toggle)();
      if (e.pointerType !== 'mouse') ptr.in = false;
    });

    function set(d) {
      if (locked) d = false;
      dec = d; encT = d ? 0 : 1;
      if (dyn) openT = d ? OPEN : 0.4;
      if (still) { enc = encT; open = openT; }
    }
    function toggle() { set(!dec); }

    function setShape(c) {
      if (typeof c === 'function') { dyn = c; open = 0.4; openT = dec ? OPEN : 0.4; lastOpen = -1; cloud = null; }
      else { dyn = null; cloud = c; }
      stage = stageT = 0;
    }

    function frame(t, dt) {
      if (!g) return;
      if (dyn) {
        open += (openT - open) * Math.min(1, dt * (dec ? 1.1 : 2.2));
        if (Math.abs(open - lastOpen) > 0.002) { cloud = dyn(open); lastOpen = open; }
      }
      if (!cloud) return;
      enc += (encT - enc) * Math.min(1, dt * (dec ? 0.9 : 2.4));
      burst = Math.max(0, burst - dt * 1.4);
      // drag sideways to spin it. let go mid-drag and it keeps going, then settles back to its normal spin.
      if (ptr.down) {
        const d = (ptr.x - ptr.lastX) * 0.012;
        rot += d;
        if (dt > 0) fling += (Math.max(-14, Math.min(14, d / dt)) - fling) * Math.min(1, dt * 18);
      } else {
        if (!still) rot += dt * spin * (1 + burst * 6);
        if (fling) { rot += fling * dt; fling *= Math.exp(-dt * 1.4); if (Math.abs(fling) < 0.02) fling = 0; }
      }
      ptr.lastX = ptr.x;
      extRotS += (extRot - extRotS) * Math.min(1, dt * 4);
      extTiltS += (extTilt - extTiltS) * Math.min(1, dt * 4);
      const tt = tiltT + extTiltS;
      tilt += (tt - tilt) * Math.min(1, dt * 3);

      zb.fill(-1e9); kind.fill(0);
      const ca = Math.cos(rot + extRotS), sa = Math.sin(rot + extRotS), ct = Math.cos(tilt), st = Math.sin(tilt);
      const S = Math.min(W, H * 1.3) * opt.size * (1 + beat * 0.04), cx = W / 2, cy = H * 0.5;
      const R = Math.min(W, H) * 0.16, R2 = R * R;
      // key light from the upper left, drifting slowly. the mouse pulls it around.
      let lx = -0.45 + (still ? 0 : Math.sin(t * 0.23) * 0.3) + (ptr.in ? (ptr.x / W - 0.5) * 0.9 : 0), ly = -0.55, lz = 0.7;
      let ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
      let hx = lx, hy = ly - 1, hz = lz;
      ll = Math.hypot(hx, hy, hz); hx /= ll; hy /= ll; hz /= ll;
      const pin = ptr.in, mx = ptr.x, my = ptr.y, zo = opt.zoff;
      const P = cloud.p, N = cloud.n, K = cloud.k, A = cloud.a, PT = cloud.part, parts = cloud.parts;
      swayC += (swayT - swayC) * Math.min(1, dt * 1.5);
      const sway = still || swayC < 1e-4 ? 0 : swayC, puff = beat * opt.puff, boost = 1 + beat * 0.22;
      // pull parts apart: each one eases out once the stage passes the chapter it leaves on
      stage += (stageT - stage) * Math.min(1, dt * 2.6);
      if (parts) {
        if (pox.length < parts.length) { pox = new Float32Array(parts.length); poy = new Float32Array(parts.length); poz = new Float32Array(parts.length); por = new Float32Array(parts.length); }
        for (let q = 0; q < parts.length; q++) {
          let a = Math.max(0, Math.min(1, stage - parts[q].st + 1));
          a = a * a * (3 - 2 * a);
          pox[q] = parts[q].v[0] * a; poy[q] = parts[q].v[1] * a; poz[q] = parts[q].v[2] * a; por[q] = parts[q].r * a;
        }
      }

      for (let i = 0, j = 0; i < P.length; i += 3, j++) {
        let x = P[i], y = P[i + 1], z = P[i + 2] - zo;
        const nx = N[i], ny = N[i + 1], nz = N[i + 2];
        if (PT) { const q = PT[j]; x += pox[q] + nx * por[q]; y += poy[q] + ny * por[q]; z += poz[q] + nz * por[q]; }
        if (sway && z > -0.3) { const w = sway * Math.sin(t * 1.7 + x * 6 + y * 4.5) * (z + 0.3); x += nx * w; y += ny * w; z += nz * w; }
        if (puff && z > -0.3) { const f = 1 + puff * Math.min(1, z + 0.3); x *= f; y *= f; }
        const x1 = x * ca - y * sa, y1 = x * sa + y * ca;
        const y2 = y1 * ct - z * st, z2 = y1 * st + z * ct;
        let sx = cx + x1 * S, sy = cy - z2 * S;
        if (pin) {
          const dx = sx - mx, dy = sy - my, dd = dx * dx + dy * dy;
          if (dd < R2) { const d = Math.sqrt(dd) || 1, f = (1 - d / R) * R * 0.42; sx += dx / d * f; sy += dy / d * f; }
        }
        const c = Math.floor((sx - g.ox) / g.cw), r = Math.floor((sy - g.oy) / g.ch);
        if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) continue;
        const idx = r * g.cols + c, depth = -y2;
        if (depth <= zb[idx]) continue;
        let n1x = nx * ca - ny * sa;
        const n1y = nx * sa + ny * ca;
        let n2y = n1y * ct - nz * st, n2z = n1y * st + nz * ct;
        // two-sided: always light the side facing us
        if (n2y > 0) { n1x = -n1x; n2y = -n2y; n2z = -n2z; }
        let d = n1x * lx + n2y * ly + n2z * lz; d = d > 0 ? d * (0.55 + 0.45 * d) : 0;
        let s = n1x * hx + n2y * hy + n2z * hz; s = s > 0 ? s : 0; s *= s; s *= s; s *= s; s *= s; s *= s;
        const rim = (1 + n2y) * (1 + n2y) * (1 + n2y);
        let fog = (depth + 1.1) / 2.2; fog = 0.58 + 0.42 * (fog < 0 ? 0 : fog > 1 ? 1 : fog);
        const ao = A ? A[j] : 1;
        zb[idx] = depth; kind[idx] = K[j];
        lum[idx] = Math.min(1, ((0.07 + 0.93 * d) * ao * fog + rim * 0.28 * ao) * boost);
        spc[idx] = s * ao;
      }

      const tq = Math.floor(t * 9), front = (1 - enc) * 1.06, cols = g.cols, rows = g.rows, T = opt.edge, RL = RAMP.length;
      lit = [];
      rowMask.fill(0); minC.fill(cols); maxC.fill(-1);
      const mark = (i, r, c, L) => { lvl[i] = L; rowMask[r] |= 1 << L; if (c < minC[r]) minC[r] = c; if (c > maxC[r]) maxC[r] = c; };
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        if (!kind[i]) { lvl[i] = 0; continue; }
        const qx = g.ox + (c + 0.5) * g.cw, qy = g.oy + (r + 0.5) * g.ch;
        if (i % 2 === 0) lit.push([qx, qy]);
        const ex = qx - mx, ey = qy - my, v = Math.pow(lum[i], opt.gamma);
        if ((pin && ex * ex + ey * ey < R2 * 0.42) || rnd[i] < burst * 0.5) {
          chars[i] = HEX.charCodeAt((((rnd[i] * 16) | 0) + tq) & 15); mark(i, r, c, HOT); continue;
        }
        if (rev[i] >= front) {
          // still encrypted: hex, but shaded, so it reads as a sculpture made of bytes
          chars[i] = HEX.charCodeAt((((rnd[i] * 97) | 0) + (tq >> 1)) & 15);
          mark(i, r, c, rev[i] - front < 0.045 && enc < 0.98 && enc > 0.02 ? HOT : SEC + Math.min(4, (v * 5.5) | 0));
          continue;
        }
        const k = kind[i];
        let L = k === 2 ? SEC + Math.min(4, (v * 5) | 0) : k === 3 ? STEM + Math.min(4, (v * 5) | 0) : MAIN + Math.min(7, (v * 8) | 0);
        const top = k === 2 ? SEC + 4 : k === 3 ? STEM + 4 : MAIN + 7;
        let chr = RAMP.charCodeAt(Math.min(RL - 1, (v * RL) | 0));
        if (T) {
          // where this cell sits in front of a neighbour, draw the outline in the direction of the edge
          const d = zb[i], e = opt.outline ? d - 1 : d;
          const dl = c > 0 && kind[i - 1] ? zb[i - 1] : e, dr = c < cols - 1 && kind[i + 1] ? zb[i + 1] : e;
          const du = r > 0 && kind[i - cols] ? zb[i - cols] : e, dd = r < rows - 1 && kind[i + cols] ? zb[i + cols] : e;
          if (d - Math.min(dl, dr, du, dd) > T) {
            const gx = (dr - dl) / g.cw, gy = (dd - du) / g.ch, ax = Math.abs(gx), ay = Math.abs(gy);
            chr = ax > ay * 2.4 ? 124 : ay > ax * 2.4 ? 95 : gx * gy > 0 ? 47 : 92;
            L = Math.min(top, L + 2);
          }
        }
        if (opt.spec && spc[i] > 0.6) L = k === 1 ? SPEC : top;
        chars[i] = chr; mark(i, r, c, L);
      }

      // dust drifting around and through the object
      if (M) {
        const zo2 = zo - 0.05, push = 1 + beat * 0.12;
        for (let m = 0; m < M; m++) {
          if (!still) { ma[m] += dt * mw[m]; mz[m] += dt * 0.03; if (mz[m] > 1.15) mz[m] = -0.95; }
          const x = mr[m] * push * Math.cos(ma[m]), y = mr[m] * push * Math.sin(ma[m]), z = mz[m] - zo2;
          const x1 = x * ca - y * sa, y1 = x * sa + y * ca, y2 = y1 * ct - z * st, z2 = y1 * st + z * ct;
          const c = Math.floor((cx + x1 * S - g.ox) / g.cw), r = Math.floor((cy - z2 * S - g.oy) / g.ch);
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const i = r * cols + c, depth = -y2;
          if (kind[i] && zb[i] >= depth) continue;
          const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + mp[m]), near = (depth + 1.4) / 2.8;
          const b = near * (0.4 + 0.6 * tw) + beat * 0.5;
          chars[i] = b > 0.95 ? 42 : b > 0.55 ? 183 : 46;
          mark(i, r, c, b > 0.62 ? MOTE + 1 : MOTE);
        }
      }

      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';

      // the name orbits the object. back half first, front half last.
      let back = [], frontRing = [];
      if (ring) {
        const RR = 1.22, circ = 2 * Math.PI * RR * S, n = Math.max(12, Math.floor(circ / (g.cw * 1.9)));
        let s = ''; while (s.length < n) s += ring + '  ·  ';
        for (let k = 0; k < n; k++) {
          const a = k / n * 2 * Math.PI - rot * 0.5;
          const x = RR * Math.cos(a), y = RR * Math.sin(a), z = -0.02 - zo;
          const x1 = x * ca - y * sa, y1 = x * sa + y * ca;
          const y2 = y1 * ct - z * st, z2 = y1 * st + z * ct;
          (y2 > 0 ? back : frontRing).push([cx + x1 * S, cy - z2 * S, s[k], y2]);
        }
        ctx.font = (opt.font * 1.15) + 'px ' + MONO;
        ctx.fillStyle = ringBack;
        back.forEach(q => ctx.fillText(q[2], q[0], q[1]));
      }

      ctx.font = opt.font + 'px ' + MONO;
      for (let l = 1; l < NL; l++) {
        const bit = 1 << l;
        let set = false;
        for (let r = 0; r < rows; r++) {
          if (!(rowMask[r] & bit)) continue;
          if (!set) { ctx.fillStyle = pal[l]; set = true; }
          const a = minC[r], b = maxC[r], base = r * cols;
          for (let c = a; c <= b; c++) buf[c - a] = lvl[base + c] === l ? chars[base + c] : 32;
          ctx.fillText(String.fromCharCode.apply(null, buf.subarray(0, b - a + 1)), g.ox + a * g.cw, g.oy + r * g.ch);
        }
      }

      if (ring) {
        ctx.font = (opt.font * 1.15) + 'px ' + MONO;
        ctx.fillStyle = ringFront;
        frontRing.forEach(q => ctx.fillText(q[2], q[0], q[1]));
      }

      bloom(opt.bloom * (1 + beat * 0.8));
    }

    return {
      resize, frame, toggle, setShape,
      decrypt() { set(true); },
      encrypt() { set(false); },
      lock(v) { locked = v; if (v) set(false); },
      pulse() { burst = 1; },
      setTilt(v) { tiltT = v; },
      setSpin(v) { spin = v; },
      setRing(s) { ring = s; },
      setBeat(v) { beat = v; },
      setSway(on) { swayT = on ? opt.sway : 0; },
      setPalette: paint,
      setStage(v) { stageT = v; },
      kick(v) { burst = Math.max(burst, v * 0.4); },
      setExt(r, t) { extRot = r; extTilt = t; },
      targets() { return lit; },
      get decrypted() { return dec; }
    };
  };
})();

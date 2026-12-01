// draws a 3D point cloud as shaded characters. the rose and every post object go through this.
(function () {
  'use strict';

  const MONO = 'Consolas,"IBM Plex Mono",ui-monospace,monospace';
  const HEX = '0123456789abcdef';
  const RAMP = '.,:;=+*xoO0#%@';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.asciiView = function (canvas, opt) {
    opt = Object.assign({ font: 10, size: 0.36, spin: 0.3, tilt: 0.55, zoff: 0.1, accent: '#8a7f81', ring: '', click: null }, opt);
    // 1-5 shades, 6 encrypted, 7 hot hex, 8 accent
    const pal = ['', '#4a1121', '#7c1b35', '#b5284b', '#e3355f', '#ff9db3', '#6e6868', '#ffc2cf', opt.accent];
    let ringBack = '#5a2633', ringFront = '#ff9db3';
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, px = 1, g = null;
    let zb, kind, lum, chars, lvl, rnd, rev;
    let cloud = null, dyn = null, open = 1, openT = 1, lastOpen = -1;
    let enc = 1, encT = 1, dec = false, locked = false;
    let rot = 0.6, tilt = opt.tilt, tiltT = opt.tilt, spin = opt.spin, burst = 0, ring = opt.ring;
    let beat = 0, extRot = 0, extTilt = 0, extRotS = 0, extTiltS = 0;
    let stage = 0, stageT = 0, pox = new Float32Array(1), poy = pox, poz = pox, por = pox;
    const ptr = { x: 0, y: 0, in: false, down: false, lastX: 0, moved: 0, sx: 0, sy: 0 };
    let lit = [];

    function grid() {
      ctx.font = opt.font + 'px ' + MONO;
      const cw = ctx.measureText('M').width || opt.font * 0.6, ch = opt.font * 1.12;
      const cols = Math.max(8, Math.floor(W / cw)), rows = Math.max(8, Math.floor(H / ch));
      g = { cw, ch, cols, rows, ox: (W - cols * cw) / 2, oy: (H - rows * ch) / 2 };
      const n = cols * rows;
      zb = new Float32Array(n); kind = new Uint8Array(n); lum = new Float32Array(n);
      chars = new Uint16Array(n); lvl = new Uint8Array(n); rnd = new Float32Array(n); rev = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        rnd[i] = Math.random();
        const dx = (i % cols - cols / 2) / (cols / 2), dy = ((i / cols | 0) - rows * 0.45) / (rows / 2);
        rev[i] = Math.min(1, 0.85 * Math.hypot(dx, dy * 0.9) + 0.15 * Math.random());
      }
    }

    function resize(w, h, scale) {
      if (!w || !h) return;
      W = w; H = h; px = Math.max(1, Math.min(3, scale || 1));
      canvas.width = Math.round(w * px); canvas.height = Math.round(h * px);
      grid();
    }

    const local = e => { const r = canvas.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * W; ptr.y = (e.clientY - r.top) / r.height * H; };
    canvas.addEventListener('pointermove', e => { local(e); ptr.in = true; if (ptr.down) ptr.moved = Math.max(ptr.moved, Math.hypot(ptr.x - ptr.sx, ptr.y - ptr.sy)); });
    canvas.addEventListener('pointerleave', () => { ptr.in = false; ptr.down = false; });
    canvas.addEventListener('pointerdown', e => { local(e); ptr.in = true; ptr.down = true; ptr.moved = 0; ptr.sx = ptr.x; ptr.sy = ptr.y; ptr.lastX = ptr.x; });
    canvas.addEventListener('pointerup', e => {
      ptr.down = false;
      if (ptr.moved < 6) (opt.click || toggle)();
      if (e.pointerType !== 'mouse') ptr.in = false;
    });

    function set(d) {
      if (locked) d = false;
      dec = d; encT = d ? 0 : 1;
      if (dyn) openT = d ? 1 : 0.4;
      if (still) { enc = encT; open = openT; }
    }
    function toggle() { set(!dec); }

    function setShape(c) {
      if (typeof c === 'function') { dyn = c; open = 0.4; openT = dec ? 1 : 0.4; lastOpen = -1; cloud = null; }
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
      if (ptr.down) rot += (ptr.x - ptr.lastX) * 0.012;
      else if (!still) rot += dt * spin * (1 + burst * 6);
      ptr.lastX = ptr.x;
      extRotS += (extRot - extRotS) * Math.min(1, dt * 4);
      extTiltS += (extTilt - extTiltS) * Math.min(1, dt * 4);
      const tt = (ptr.in && !ptr.down ? 0.2 + 0.7 * (ptr.y / H) : tiltT) + extTiltS;
      tilt += (tt - tilt) * Math.min(1, dt * 3);

      zb.fill(-1e9); kind.fill(0);
      const ca = Math.cos(rot + extRotS), sa = Math.sin(rot + extRotS), ct = Math.cos(tilt), st = Math.sin(tilt);
      const S = Math.min(W, H * 1.3) * opt.size * (1 + beat * 0.09), cx = W / 2, cy = H * 0.5;
      const R = Math.min(W, H) * 0.16, R2 = R * R;
      let lx = -0.45 + (ptr.in ? (ptr.x / W - 0.5) * 0.9 : 0), ly = -0.55, lz = 0.7;
      const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
      const pin = ptr.in, mx = ptr.x, my = ptr.y, zo = opt.zoff;
      const P = cloud.p, N = cloud.n, K = cloud.k, PT = cloud.part, parts = cloud.parts;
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
        if (PT) { const q = PT[j]; x += pox[q] + N[i] * por[q]; y += poy[q] + N[i + 1] * por[q]; z += poz[q] + N[i + 2] * por[q]; }
        const x1 = x * ca - y * sa, y1 = x * sa + y * ca;
        const y2 = y1 * ct - z * st, z2 = y1 * st + z * ct;
        let sx = cx + x1 * S, sy = cy - z2 * S;
        if (pin) {
          const dx = sx - mx, dy = sy - my, dd = dx * dx + dy * dy;
          if (dd < R2) { const d = Math.sqrt(dd) || 1, f = (1 - d / R) * R * 0.42; sx += dx / d * f; sy += dy / d * f; }
        }
        const c = Math.floor((sx - g.ox) / g.cw), r = Math.floor((sy - g.oy) / g.ch);
        if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) continue;
        const idx = r * g.cols + c;
        if (-y2 <= zb[idx]) continue;
        const nx = N[i], ny = N[i + 1], nz = N[i + 2];
        const n1x = nx * ca - ny * sa, n1y = nx * sa + ny * ca, n2y = n1y * ct - nz * st, n2z = n1y * st + nz * ct;
        zb[idx] = -y2; kind[idx] = K[j];
        lum[idx] = Math.min(1, (0.06 + 0.94 * Math.pow(Math.abs(n1x * lx + n2y * ly + n2z * lz), 1.45)) * (1 + beat * 0.25));
      }

      const tq = Math.floor(t * 9), front = (1 - enc) * 1.06;
      lit = [];
      for (let i = 0; i < kind.length; i++) {
        if (!kind[i]) { lvl[i] = 0; continue; }
        const c = i % g.cols, r = i / g.cols | 0;
        const qx = g.ox + (c + 0.5) * g.cw, qy = g.oy + (r + 0.5) * g.ch;
        if (i % 2 === 0) lit.push([qx, qy]);
        const ex = qx - mx, ey = qy - my;
        if ((pin && ex * ex + ey * ey < R2 * 0.42) || rnd[i] < burst * 0.5) {
          chars[i] = HEX.charCodeAt((((rnd[i] * 16) | 0) + tq) & 15); lvl[i] = 7; continue;
        }
        if (kind[i] === 1 && rev[i] >= front) {
          chars[i] = HEX.charCodeAt((((rnd[i] * 97) | 0) + (tq >> 1)) & 15);
          lvl[i] = rev[i] - front < 0.045 && enc < 0.98 && enc > 0.02 ? 7 : 6;
          continue;
        }
        const k = Math.min(RAMP.length - 1, (lum[i] * RAMP.length) | 0);
        chars[i] = RAMP.charCodeAt(k);
        lvl[i] = kind[i] === 2 ? 8 : 1 + Math.min(4, (lum[i] * 5) | 0);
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
      const row = new Uint16Array(g.cols);
      for (let l = 1; l < pal.length; l++) {
        ctx.fillStyle = pal[l];
        for (let r = 0; r < g.rows; r++) {
          let any = false; const base = r * g.cols;
          for (let c = 0; c < g.cols; c++) {
            if (lvl[base + c] === l) { row[c] = chars[base + c]; any = true; } else row[c] = 32;
          }
          if (any) ctx.fillText(String.fromCharCode.apply(null, row), g.ox, g.oy + r * g.ch);
        }
      }

      if (ring) {
        ctx.font = (opt.font * 1.15) + 'px ' + MONO;
        ctx.fillStyle = ringFront;
        frontRing.forEach(q => ctx.fillText(q[2], q[0], q[1]));
      }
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
      setPalette(t) { for (let i = 0; i < 5; i++) pal[i + 1] = t.shades[i]; pal[7] = t.hot; ringBack = t.ringBack; ringFront = t.ringFront; },
      setStage(v) { stageT = v; },
      kick(v) { burst = Math.max(burst, v * 0.4); },
      setExt(r, t) { extRot = r; extTilt = t; },
      targets() { return lit; },
      get decrypted() { return dec; }
    };
  };
})();

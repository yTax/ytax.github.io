// point clouds for every object on the site. z is up, everything fits in roughly a unit sphere.
// k = 1 is the main surface, k = 2 is detail, k = 3 is stem and leaves. an optional a[] darkens points that sit in shadow.
(function () {
  'use strict';

  // every point belongs to a part. posts pull the parts away from each other, one chapter at a time.
  // a part is { v: [x, y, z] offset, r: push along the surface normal, st: the chapter it leaves on }
  function Cloud() { this.p = []; this.n = []; this.k = []; this.pt = []; this.cur = 0; this.parts = [{ v: [0, 0, 0], r: 0, st: 99 }]; }
  Cloud.prototype.part = function (v, st, r) { this.parts.push({ v: v || [0, 0, 0], r: r || 0, st }); this.cur = this.parts.length - 1; return this; };
  Cloud.prototype.base = function () { this.cur = 0; return this; };
  Cloud.prototype.add = function (x, y, z, nx, ny, nz, k) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.k.push(k || 1); this.pt.push(this.cur);
  };
  Cloud.prototype.done = function () {
    return { p: Float32Array.from(this.p), n: Float32Array.from(this.n), k: Uint8Array.from(this.k), part: Uint8Array.from(this.pt), parts: this.parts };
  };

  function sphere(c, cx, cy, cz, r, count, k, keep) {
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + 0.5) / count, s = Math.sqrt(1 - y * y), a = i * 2.39996;
      const nx = Math.cos(a) * s, nz = Math.sin(a) * s;
      if (keep && !keep(nx, y, nz)) continue;
      c.add(cx + nx * r, cy + y * r, cz + nz * r, nx, y, nz, k);
    }
  }

  // ring standing up, facing the viewer (axis = y)
  function hoop(c, cx, cz, R, r, nu, nv, k) {
    for (let i = 0; i < nu; i++) {
      const u = i / nu * 2 * Math.PI;
      for (let j = 0; j < nv; j++) {
        const v = j / nv * 2 * Math.PI;
        const nx = Math.cos(u) * Math.cos(v), nz = Math.sin(u) * Math.cos(v), ny = Math.sin(v);
        c.add(cx + (R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), cz + (R + r * Math.cos(v)) * Math.sin(u), nx, ny, nz, k);
      }
    }
  }

  function tube(c, pts, r, nv, k) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz) || 1;
      const tx = dx / len, ty = dy / len, tz = dz / len;
      let ux = 0, uy = 0, uz = 1; if (Math.abs(tz) > 0.9) { ux = 1; uz = 0; }
      let n1x = uy * tz - uz * ty, n1y = uz * tx - ux * tz, n1z = ux * ty - uy * tx;
      const nl = Math.hypot(n1x, n1y, n1z); n1x /= nl; n1y /= nl; n1z /= nl;
      const n2x = ty * n1z - tz * n1y, n2y = tz * n1x - tx * n1z, n2z = tx * n1y - ty * n1x;
      const steps = Math.max(1, Math.ceil(len / 0.015));
      for (let s = 0; s < steps; s++) {
        const f = s / steps, px = a[0] + dx * f, py = a[1] + dy * f, pz = a[2] + dz * f;
        for (let j = 0; j < nv; j++) {
          const ang = j / nv * 2 * Math.PI, cs = Math.cos(ang), sn = Math.sin(ang);
          const nx = n1x * cs + n2x * sn, ny = n1y * cs + n2y * sn, nz = n1z * cs + n2z * sn;
          c.add(px + nx * r, py + ny * r, pz + nz * r, nx, ny, nz, k);
        }
      }
    }
  }

  function box(c, cx, cy, cz, sx, sy, sz, step, k) {
    const face = (u, v, f) => {
      const nu = Math.max(1, Math.round(u / step)), nv = Math.max(1, Math.round(v / step));
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) f(i / nu - 0.5, j / nv - 0.5);
    };
    face(sx, sy, (a, b) => { c.add(cx + a * sx, cy + b * sy, cz + sz / 2, 0, 0, 1, k); c.add(cx + a * sx, cy + b * sy, cz - sz / 2, 0, 0, -1, k); });
    face(sx, sz, (a, b) => { c.add(cx + a * sx, cy + sy / 2, cz + b * sz, 0, 1, 0, k); c.add(cx + a * sx, cy - sy / 2, cz + b * sz, 0, -1, 0, k); });
    face(sy, sz, (a, b) => { c.add(cx + sx / 2, cy + a * sy, cz + b * sz, 1, 0, 0, k); c.add(cx - sx / 2, cy + a * sy, cz + b * sz, -1, 0, 0, k); });
  }

  function disk(c, cx, cy, cz, r0, r1, nr, na, k) {
    for (let i = 0; i <= nr; i++) {
      const r = r0 + (r1 - r0) * i / nr, n = Math.max(6, Math.round(na * r / r1));
      for (let j = 0; j < n; j++) { const a = j / n * 2 * Math.PI; c.add(cx + r * Math.cos(a), cy, cz + r * Math.sin(a), 0, 1, 0, k); }
    }
  }

  // the rose. it's rebuilt as it opens, so this one is a function of how open it is.
  function rosePt(x, th, o, out, i) {
    const phi = (Math.PI / 2) * Math.exp(-th / (8 * Math.PI)) * o;
    let m = (3.6 * th) % (2 * Math.PI); if (m < 0) m += 2 * Math.PI;
    const t = 1 - m / Math.PI, X = 1 - 0.5 * Math.pow(1.25 * t * t - 0.25, 2);
    const y = 1.95653 * x * x * Math.pow(1.27689 * x - 1, 2) * Math.sin(phi);
    const r = X * (x * Math.sin(phi) + y * Math.cos(phi));
    out[i] = r * Math.sin(th); out[i + 1] = r * Math.cos(th); out[i + 2] = X * (x * Math.cos(phi) - y * Math.sin(phi));
  }
  const NX = 50, NT = 820, T0 = -2 * Math.PI, T1 = 15 * Math.PI;

  // a leaf: base point, direction it grows in, length, width, how much the tip droops
  function leaf(c, b, d, len, wid, droop, k) {
    const dl = Math.hypot(d[0], d[1], d[2]); d = d.map(v => v / dl);
    let s = [d[1], -d[0], 0], sl = Math.hypot(s[0], s[1]);
    if (sl < 1e-3) { s = [1, 0, 0]; sl = 1; }
    s = s.map(v => v / sl);
    const m = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const f = (u, v) => {
      const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 0.85), fold = Math.abs(v) * w * 0.45;
      return [0, 1, 2].map(q => b[q] + d[q] * len * u + s[q] * v * w + m[q] * fold - (q === 2 ? droop * u * u : 0));
    };
    const nu = 34, nv = 12, e = 0.01;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv * 2 - 1, p = f(u, v);
      const a1 = f(Math.min(1, u + e), v), a0 = f(Math.max(0, u - e), v), b1 = f(u, Math.min(1, v + e)), b0 = f(u, Math.max(-1, v - e));
      const ux = a1[0] - a0[0], uy = a1[1] - a0[1], uz = a1[2] - a0[2], vx = b1[0] - b0[0], vy = b1[1] - b0[1], vz = b1[2] - b0[2];
      c.add(p[0], p[1], p[2], uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, k);
    }
  }

  // stem, leaves and thorns don't change as the rose opens, so they're built once
  const stemX = z => 0.06 * Math.sin((-0.12 - z) / 0.9 * 2.4);
  const stem = new Cloud();
  tube(stem, Array.from({ length: 30 }, (_, i) => { const z = -0.1 - i / 29 * 0.92; return [stemX(z), 0, z]; }), 0.024, 10, 3);
  [[-0.66, 0.3, 0.32], [-0.66, 0.95, 0.22], [-0.66, -0.35, 0.22]].forEach(([z, a, len]) =>
    leaf(stem, [stemX(z), 0, z], [Math.cos(a), Math.sin(a), 0.55], len, len * 0.36, len * 0.35, 3));
  leaf(stem, [stemX(-0.84), 0, -0.84], [-0.9, -0.3, 0.6], 0.26, 0.095, 0.08, 3);
  [[-0.56, 2.4], [-0.76, 4.1], [-0.94, 0.9]].forEach(([z, a]) => {
    const x = stemX(z), dx = Math.cos(a), dy = Math.sin(a);
    tube(stem, [[x + dx * 0.02, dy * 0.02, z], [x + dx * 0.05, dy * 0.05, z - 0.02]], 0.01, 6, 3);
  });
  sphere(stem, 0, 0, -0.07, 0.075, 420, 3);
  const stemC = stem.done();

  function rose(o) {
    // sepals hug the bud, then fold back as it opens
    const sep = new Cloud();
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 2 * Math.PI + 0.3;
      leaf(sep, [0.05 * Math.cos(a), 0.05 * Math.sin(a), -0.05], [Math.cos(a), Math.sin(a), 1.6 - 2.3 * o], 0.27, 0.05, 0.03 + 0.1 * o, 3);
    }
    const sepC = sep.done();
    const n = NX * NT, extra = stemC.k.length + sepC.k.length, all = n + extra;
    const P = new Float32Array(all * 3), N = new Float32Array(all * 3), K = new Uint8Array(all), A = new Float32Array(all);
    for (let a = 0; a < NX; a++) for (let b = 0; b < NT; b++) {
      rosePt(a / (NX - 1), T0 + (T1 - T0) * b / (NT - 1), o, P, (a * NT + b) * 3);
      // inner petals and petal bases sit in shadow, the outer edges catch the light
      const x = a / (NX - 1), inner = b / (NT - 1);
      A[a * NT + b] = (0.35 + 0.65 * Math.sqrt(1 - inner)) * (0.4 + 0.6 * Math.pow(x, 0.7)) * (x > 0.9 ? 1.25 : 1);
    }
    for (let a = 0; a < NX; a++) for (let b = 0; b < NT; b++) {
      const i = (a * NT + b) * 3, s1 = a < NX - 1 ? 1 : -1, s2 = b < NT - 1 ? 1 : -1;
      const ia = ((a + s1) * NT + b) * 3, ib = (a * NT + b + s2) * 3;
      const ux = (P[ia] - P[i]) * s1, uy = (P[ia + 1] - P[i + 1]) * s1, uz = (P[ia + 2] - P[i + 2]) * s1;
      const vx = (P[ib] - P[i]) * s2, vy = (P[ib + 1] - P[i + 1]) * s2, vz = (P[ib + 2] - P[i + 2]) * s2;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    }
    K.fill(1, 0, n);
    P.set(stemC.p, n * 3); N.set(stemC.n, n * 3); K.set(stemC.k, n);
    const m = n + stemC.k.length;
    P.set(sepC.p, m * 3); N.set(sepC.n, m * 3); K.set(sepC.k, m);
    A.fill(1, n);
    return { p: P, n: N, k: K, a: A };
  }

  const make = {
    lens() {
      const c = new Cloud();
      hoop(c, 0, 0.2, 0.55, 0.085, 170, 18, 1);
      c.part([0.32, 0, -0.42], 1);
      tube(c, [[0.39, 0, -0.19], [0.86, 0, -0.76]], 0.075, 14, 1);
      c.part([0, -0.75, 0.05], 2);
      disk(c, 0, 0, 0.2, 0.05, 0.47, 6, 70, 2);
      return c.done();
    },
    peak() {
      const c = new Cloud();
      const h = (x, y) => {
        const r = Math.hypot(x, y), a = Math.atan2(y, x);
        return 1.15 * Math.pow(Math.max(0, 1 - r), 1.25) * (1 + 0.18 * Math.sin(a * 5) * r) + 0.05 * Math.sin(x * 9) * Math.cos(y * 7) * (1 - r) - 0.45;
      };
      const pts = [];
      for (let i = 0; i < 160; i++) for (let j = 0; j < 160; j++) {
        const x = i / 159 * 2 - 1, y = j / 159 * 2 - 1;
        if (Math.hypot(x, y) > 1) continue;
        const z = h(x, y), e = 0.01;
        pts.push([x, y, z, -(h(x + e, y) - h(x - e, y)) / (2 * e), -(h(x, y + e) - h(x, y - e)) / (2 * e)]);
      }
      pts.filter(q => q[2] <= -0.12).forEach(q => c.add(q[0], q[1], q[2], q[3], q[4], 1, 1));
      c.part([0, 0, 0.28], 2);
      pts.filter(q => q[2] > -0.12 && q[2] <= 0.3).forEach(q => c.add(q[0], q[1], q[2], q[3], q[4], 1, 1));
      c.part([0, 0, 0.6], 1);
      pts.filter(q => q[2] > 0.3).forEach(q => c.add(q[0], q[1], q[2], q[3], q[4], 1, 2));
      return c.done();
    },
    planet() {
      const c = new Cloud();
      sphere(c, 0, 0, 0, 0.58, 9000, 1);
      const tl = 0.45, ct = Math.cos(tl), st = Math.sin(tl);
      const band = (from, to) => {
        for (let i = from; i < to; i++) {
          if (i % 7 === 3) continue;
          const r = 0.78 + i / 25 * 0.42;
          for (let j = 0; j < 280; j++) {
            const a = j / 280 * 2 * Math.PI, x = r * Math.cos(a), y = r * Math.sin(a);
            c.add(x, y * ct, y * st, 0, -st, ct, 2);
          }
        }
      };
      c.part([0, 0, 0.3], 1); band(0, 9);
      c.part([0, 0, -0.3], 2); band(9, 18);
      c.part([0, 0, 0.62], 3); band(18, 26);
      return c.done();
    },
    chip() {
      const c = new Cloud();
      box(c, 0, 0, 0, 1.3, 1.3, 0.18, 0.022, 1);
      const out = [[0, -0.32, 0], [0, 0.32, 0], [-0.32, 0, 0], [0.32, 0, 0]];
      for (let s = 0; s < 4; s++) {
        c.part(out[s], 2);
        for (let i = 0; i < 7; i++) {
          const o = -0.54 + i * 0.18;
          const xy = [[o, -0.75], [o, 0.75], [-0.75, o], [0.75, o]][s];
          box(c, xy[0], xy[1], -0.02, s < 2 ? 0.07 : 0.22, s < 2 ? 0.22 : 0.07, 0.05, 0.02, 2);
        }
      }
      c.part([0, 0, 0.5], 1);
      box(c, 0, 0, 0.1, 0.5, 0.5, 0.02, 0.02, 2);
      return c.done();
    },
    stack() {
      const c = new Cloud();
      c.part([0, 0, -0.32], 2); box(c, 0, 0, -0.42, 1.1, 1.1, 0.14, 0.025, 1);
      c.base(); box(c, 0, 0, 0, 0.98, 0.98, 0.14, 0.025, 1);
      c.part([0, 0, 0.32], 1); box(c, 0, 0, 0.42, 0.86, 0.86, 0.14, 0.025, 1);
      c.part([0, 0, 0], 3, 0.25);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) tube(c, [[sx * 0.4, sy * 0.4, -0.42], [sx * 0.4, sy * 0.4, 0.42]], 0.025, 8, 2);
      return c.done();
    },
    key() {
      const c = new Cloud();
      c.part([-0.32, 0, 0.05], 1); hoop(c, -0.55, 0, 0.3, 0.07, 130, 14, 1);
      c.base(); tube(c, [[-0.25, 0, 0], [0.88, 0, 0]], 0.065, 14, 1);
      c.part([0, 0, -0.32], 2);
      [[0.56, 0.18], [0.72, 0.12], [0.86, 0.24]].forEach(([x, h]) => box(c, x, 0, -h / 2 - 0.04, 0.07, 0.08, h, 0.02, 2));
      return c.done();
    },
    onion() {
      const c = new Cloud();
      [0.32, 0.58, 0.85].forEach((r, i) => {
        if (i === 2) c.part([0, 0, 0], 1, 0.42);
        else if (i === 1) c.part([0, 0, 0], 2, 0.26);
        else c.base();
        sphere(c, 0, 0, 0, r, Math.round(9000 * r * r) + 800, i === 1 ? 2 : 1, (x, y) => !(x > 0 && y < 0));
      });
      return c.done();
    },
    knot() {
      const c = new Cloud(), pts = [];
      for (let i = 0; i <= 420; i++) {
        const t = i / 420 * 2 * Math.PI, r = 0.55 + 0.25 * Math.cos(3 * t);
        pts.push([r * Math.cos(2 * t), r * Math.sin(2 * t), 0.3 * Math.sin(3 * t)]);
      }
      const n = 6, per = Math.ceil(pts.length / n);
      for (let k = 0; k < n; k++) {
        const seg = pts.slice(k * per, Math.min(pts.length, (k + 1) * per + 1));
        const m = seg[seg.length >> 1], l = Math.hypot(m[0], m[1], m[2]) || 1;
        c.part([m[0] / l * 0.32, m[1] / l * 0.32, m[2] / l * 0.32], 1 + (k % 3));
        tube(c, seg, 0.1, 18, 1);
      }
      return c.done();
    },
    virus() {
      const c = new Cloud();
      sphere(c, 0, 0, 0, 0.5, 7000, 1);
      c.part([0, 0, 0], 1, 0.3);
      const n = 26;
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * s, y, Math.sin(a) * s];
        tube(c, [[d[0] * 0.5, d[1] * 0.5, d[2] * 0.5], [d[0] * 0.82, d[1] * 0.82, d[2] * 0.82]], 0.025, 8, 2);
        sphere(c, d[0] * 0.86, d[1] * 0.86, d[2] * 0.86, 0.06, 90, 2);
      }
      return c.done();
    },
    phone() {
      const c = new Cloud();
      box(c, 0, 0, 0, 0.62, 0.09, 1.25, 0.02, 1);
      c.part([0, -0.38, 0], 1); box(c, 0, -0.047, 0.02, 0.52, 0.004, 1.02, 0.02, 2);
      c.part([0, -0.62, 0.12], 2); sphere(c, 0, -0.05, 0.56, 0.03, 60, 1);
      return c.done();
    },
    shield() {
      const c = new Cloud();
      const hw = z => z > 0.25 ? 0.6 : 0.6 * Math.sqrt(Math.max(0, (z + 0.85) / 1.1));
      const face = [];
      for (let zi = 0; zi <= 90; zi++) {
        const z = -0.85 + zi / 90 * 1.55, w = hw(z);
        for (let xi = -45; xi <= 45; xi++) face.push([xi / 45 * w, z]);
        for (const s of [-1, 1]) for (let yi = 0; yi <= 6; yi++) c.add(s * w, -0.08 + yi / 6 * 0.16, z, s, 0, 0.2, 1);
      }
      for (let xi = -45; xi <= 45; xi++) for (let yi = 0; yi <= 6; yi++) c.add(xi / 45 * 0.6, -0.08 + yi / 6 * 0.16, 0.7, 0, 0, 1, 1);
      c.part([0, -0.3, 0], 1); face.forEach(([x, z]) => c.add(x, -0.08, z, 0, -1, 0, 1));
      c.part([0, 0.3, 0], 2); face.forEach(([x, z]) => c.add(x, 0.08, z, 0, 1, 0, 1));
      c.part([0, -0.62, 0], 1);
      box(c, 0, -0.09, 0, 0.06, 0.01, 0.7, 0.015, 2);
      box(c, 0, -0.09, 0.12, 0.5, 0.01, 0.06, 0.015, 2);
      return c.done();
    },
    server() {
      const c = new Cloud();
      box(c, 0, 0, 0, 0.9, 0.6, 1.25, 0.022, 1);
      for (let i = 0; i < 6; i++) box(c, 0, -0.305, -0.5 + i * 0.2, 0.76, 0.005, 0.03, 0.015, 2);
      return c.done();
    }
  };

  const cache = {};
  window.OBJECTS = {
    rose,
    get(name) {
      if (name === 'rose') return rose;
      if (!make[name]) name = 'server';
      return cache[name] || (cache[name] = make[name]());
    }
  };
})();

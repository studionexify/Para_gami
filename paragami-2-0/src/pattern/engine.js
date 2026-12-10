/* Paragami pattern engine (life-2). Pure, dependency-free, deterministic (seeded RNG only).
   Clean-room: written from the contract in docs/pattern-contract.md and from observed behaviour only.
   Safe to inline inside the Generator engine text: everything lives in one IIFE, only `PG` is top level. */
const PG = (function () {
'use strict';
const abs = Math.abs, floor = Math.floor, ceil = Math.ceil, sqrt = Math.sqrt, sin = Math.sin, cos = Math.cos,
  atan2 = Math.atan2, PI = Math.PI, TAU = Math.PI * 2, hypot = Math.hypot, min = Math.min, max = Math.max,
  pow = Math.pow, round = Math.round, SQ3 = Math.sqrt(3);
const MAXC = 6000, GENCAP = 40000, DEG = PI / 180;
const clampv = (v, a, b) => v < a ? a : v > b ? b : v;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerpv = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };

/* ---------- seeded randomness and noise ---------- */
function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct) {
  let a = 0, amp = 0.5, f = 1, sum = 0;
  for (let i = 0; i < oct; i++) { a += amp * vnoise(x * f, y * f, s + i * 101); sum += amp; amp *= 0.5; f *= 2; }
  return clamp01((a / sum - 0.5) * 1.7 + 0.5);
}
function rngFor(spec) { return mulberry32((Math.imul((spec.seed | 0) + 1, 2654435761) ^ hashStr(spec.mode)) >>> 0); }

/* ---------- polygon helpers (flat arrays [x0,y0,x1,y1,...], CCW) ---------- */
function clipHP(P, nx, ny, c) { // keep nx*x+ny*y <= c
  const n = P.length >> 1; if (!n) return P;
  const out = [];
  let px = P[2 * n - 2], py = P[2 * n - 1], pd = nx * px + ny * py - c;
  for (let i = 0; i < n; i++) {
    const x = P[2 * i], y = P[2 * i + 1], d = nx * x + ny * y - c;
    if (d <= 0) {
      if (pd > 0) { const t = pd / (pd - d); out.push(px + (x - px) * t, py + (y - py) * t); }
      out.push(x, y);
    } else if (pd <= 0) { const t = pd / (pd - d); out.push(px + (x - px) * t, py + (y - py) * t); }
    px = x; py = y; pd = d;
  }
  return out;
}
function clipConvex(S, C) { // Sutherland-Hodgman, convex CCW clip window C
  const n = C.length >> 1;
  for (let i = 0; i < n && S.length; i++) {
    const ax = C[2 * i], ay = C[2 * i + 1], bx = C[2 * ((i + 1) % n)], by = C[2 * ((i + 1) % n) + 1];
    const nx = by - ay, ny = -(bx - ax);
    S = clipHP(S, nx, ny, nx * ax + ny * ay);
  }
  return S;
}
function areaCentroid(P) {
  const n = P.length >> 1; let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x0 = P[2 * i], y0 = P[2 * i + 1], x1 = P[2 * j], y1 = P[2 * j + 1], w = x0 * y1 - x1 * y0;
    a += w; cx += (x0 + x1) * w; cy += (y0 + y1) * w;
  }
  if (abs(a) < 1e-12) { let sx = 0, sy = 0; for (let i = 0; i < n; i++) { sx += P[2 * i]; sy += P[2 * i + 1]; } return [n ? sx / n : 0, n ? sy / n : 0, 0]; }
  return [cx / (3 * a), cy / (3 * a), a / 2];
}
function inrF(F) { // distance from the centroid to the nearest edge of a flat convex polygon (the Generator keeps cells where it is >= 2.5 mm)
  const [x, y] = areaCentroid(F); let m = Infinity;
  for (let i = 0; i < F.length; i += 2) { const ax = F[i], ay = F[i + 1], bx = F[(i + 2) % F.length], by = F[(i + 3) % F.length], l = hypot(bx - ax, by - ay) || 1; m = min(m, abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / l); }
  return m;
}
function pointInPoly(pts, x, y) { // pts [[x,y]..] any orientation
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function inConvex(P, x, y) {
  const n = P.length >> 1, eps = 1e-7;
  for (let i = 0; i < n; i++) {
    const ax = P[2 * i], ay = P[2 * i + 1], j = (i + 1) % n, bx = P[2 * j], by = P[2 * j + 1];
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < -eps * hypot(bx - ax, by - ay)) return false;
  }
  return true;
}
function circlePoly(r, N) { // equal-area N-gon so the clipped board matches the circle area
  const rr = r * sqrt((TAU / N) / sin(TAU / N)), P = [];
  for (let i = 0; i < N; i++) P.push(rr * cos(TAU * i / N), rr * sin(TAU * i / N));
  return P;
}
function rrectPoly(w, h, rad) {
  rad = clampv(rad, 0, min(w, h) / 2); const P = [], seg = rad > 0 ? 16 : 1;
  const cs = [[w / 2 - rad, h / 2 - rad, 0], [-w / 2 + rad, h / 2 - rad, 90], [-w / 2 + rad, -h / 2 + rad, 180], [w / 2 - rad, -h / 2 + rad, 270]];
  for (const c of cs) for (let k = 0; k <= seg; k++) { const a = (c[2] + 90 * k / seg) * DEG; P.push(c[0] + rad * cos(a), c[1] + rad * sin(a)); }
  return P;
}

/* ---------- Voronoi: grid buckets, half-plane clipping by neighbours in expanding rings ---------- */
function voronoi(xs, ys, win) {
  const n = xs.length;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (let i = 0; i < win.length; i += 2) { bx0 = min(bx0, win[i]); bx1 = max(bx1, win[i]); by0 = min(by0, win[i + 1]); by1 = max(by1, win[i + 1]); }
  for (let i = 0; i < n; i++) { bx0 = min(bx0, xs[i]); bx1 = max(bx1, xs[i]); by0 = min(by0, ys[i]); by1 = max(by1, ys[i]); }
  const w = max(bx1 - bx0, 1e-6), h = max(by1 - by0, 1e-6);
  const s = max(sqrt(w * h / max(n, 1)), max(w, h) / 2048, 1e-6);
  const cols = floor(w / s) + 1, rows = floor(h / s) + 1;
  const cx = new Int32Array(n), cy = new Int32Array(n), start = new Int32Array(cols * rows + 1), items = new Int32Array(n);
  for (let i = 0; i < n; i++) { cx[i] = min(cols - 1, floor((xs[i] - bx0) / s)); cy[i] = min(rows - 1, floor((ys[i] - by0) / s)); start[cy[i] * cols + cx[i] + 1]++; }
  for (let i = 0; i < cols * rows; i++) start[i + 1] += start[i];
  const fill = start.slice(0, cols * rows);
  for (let i = 0; i < n; i++) items[fill[cy[i] * cols + cx[i]]++] = i;
  const maxK = min(max(cols, rows) + 1, 40), // shortcut: cells needing more than 40 rings (extreme slivers) are clipped only by nearer neighbours; raise if the fuzz area check ever fails
     polys = new Array(n), nbs = new Array(n);
  const maxd2 = (P, px, py) => { let m = 0; for (let k = 0; k < P.length; k += 2) { const dx = P[k] - px, dy = P[k + 1] - py, d = dx * dx + dy * dy; if (d > m) m = d; } return m; };
  for (let i = 0; i < n; i++) {
    const px = xs[i], py = ys[i]; let P = win.slice(), R2 = maxd2(P, px, py); const nbl = []; let dead = false;
    ring: for (let k = 0; k <= maxK; k++) {
      if (k > 1) { const lim = (k - 1) * s; if (lim * lim > 4 * R2) break; }
      for (let gy = cy[i] - k; gy <= cy[i] + k; gy++) {
        if (gy < 0 || gy >= rows) continue;
        const full = k === 0 || gy === cy[i] - k || gy === cy[i] + k, stp = full ? 1 : 2 * k;
        for (let gx = cx[i] - k; gx <= cx[i] + k; gx += stp) {
          if (gx < 0 || gx >= cols) continue;
          const b = gy * cols + gx;
          for (let t = start[b]; t < start[b + 1]; t++) {
            const q = items[t]; if (q === i) continue;
            const dx = xs[q] - px, dy = ys[q] - py, d2 = dx * dx + dy * dy;
            if (d2 > 4 * R2) continue;
            if (d2 < 1e-9) { if (q < i) { dead = true; break ring; } continue; }
            P = clipHP(P, dx, dy, dx * (px + dx / 2) + dy * (py + dy / 2));
            nbl.push(q);
            if (P.length < 6) { dead = true; break ring; }
            R2 = maxd2(P, px, py);
          }
        }
      }
    }
    if (dead) { polys[i] = []; nbs[i] = []; continue; }
    const Q = []; // drop duplicate vertices
    for (let k = 0; k < P.length; k += 2) {
      const l = Q.length;
      if (l && abs(P[k] - Q[l - 2]) < 1e-6 && abs(P[k + 1] - Q[l - 1]) < 1e-6) continue;
      Q.push(P[k], P[k + 1]);
    }
    while (Q.length > 2 && abs(Q[0] - Q[Q.length - 2]) < 1e-6 && abs(Q[1] - Q[Q.length - 1]) < 1e-6) Q.length -= 2;
    polys[i] = Q.length >= 6 ? Q : [];
    const nb = [];
    for (const q of nbl) { // keep only neighbours that own an edge (>=2 vertices on the bisector)
      const nx = xs[q] - px, ny = ys[q] - py, len = hypot(nx, ny), c = nx * (px + nx / 2) + ny * (py + ny / 2); let cnt = 0;
      for (let k = 0; k < Q.length; k += 2) if (abs(nx * Q[k] + ny * Q[k + 1] - c) <= 1e-5 * len) cnt++;
      if (cnt >= 2) nb.push(q);
    }
    nbs[i] = nb;
  }
  return { polys, nbs };
}
function lloyd(xs, ys, win, iters) {
  for (let it = 0; it < iters; it++) {
    const v = voronoi(xs, ys, win);
    for (let i = 0; i < xs.length; i++) if (v.polys[i].length >= 6) { const c = areaCentroid(v.polys[i]); xs[i] = c[0]; ys[i] = c[1]; }
  }
}

/* ---------- polylines: Catmull-Rom, arc length, distance ---------- */
function crPoly(pts, seg) {
  const n = pts.length, out = [];
  if (n < 3) { for (const p of pts) out.push([p[0], p[1]]); return out; }
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[min(i + 2, n - 1)];
    for (let s = 0; s < seg; s++) {
      const t = s / seg, t2 = t * t, t3 = t2 * t, o = [0, 0];
      for (let d = 0; d < 2; d++) o[d] = 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
      out.push(o);
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
function prepLine(poly) {
  const n = poly.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
  return { p: poly, cum, total: cum[n - 1] || 0 };
}
function lineDist(L, x, y) { // -> [distance, arc parameter 0..1]
  let bd = Infinity, bt = 0; const p = L.p;
  if (p.length === 1) return [hypot(x - p[0][0], y - p[0][1]), 0];
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? clamp01(((x - ax) * dx + (y - ay) * dy) / l2) : 0, d = hypot(x - ax - u * dx, y - ay - u * dy);
    if (d < bd) { bd = d; bt = (L.cum[i] + u * sqrt(l2)) / (L.total || 1); }
  }
  return [bd, bt];
}
function walkLine(L, step, phase, cb) { // calls cb(x,y,tx,ty) every `step` mm along the polyline
  let seg = 0, s = phase;
  while (s <= L.total && seg < L.p.length - 1) {
    while (seg < L.p.length - 2 && L.cum[seg + 1] < s) seg++;
    const a = L.p[seg], b = L.p[seg + 1], l = L.cum[seg + 1] - L.cum[seg] || 1, u = clamp01((s - L.cum[seg]) / l);
    cb(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / l, (b[1] - a[1]) / l);
    s += step;
  }
}
const lineCache = new Map();
function ctlLine(c) {
  const key = c.kind + (c.pts ? JSON.stringify(c.pts) : '');
  let L = lineCache.get(key);
  if (!L) {
    const pts = (c.pts || []).filter(p => p && isFinite(p[0]) && isFinite(p[1]));
    L = pts.length ? prepLine(c.kind === 'curve' && pts.length > 2 ? crPoly(pts, 12) : pts.map(p => [p[0], p[1]])) : null;
    if (lineCache.size > 200) lineCache.clear();
    lineCache.set(key, L);
  }
  return L;
}

/* ---------- point-set generators ---------- */
const N = (k, label, mn, mx, step, def, unit, f) => Object.assign({ k, label, type: 'number', min: mn, max: mx, step, def, unit: unit || '' }, f || null);
const SEL = (k, label, opts, def, optLabels) => { const o = { k, label, type: 'select', opts, def }; if (optLabels) o.optLabels = optLabels; return o; };
const BOL = (k, label, def) => ({ k, label, type: 'bool', def });
const PTS = (k, label, def) => ({ k, label, type: 'pts', def });
const SP = { sp: 1 }, CN = { cn: 1 };
const ANG = N('angle', 'Rotate pattern', -90, 90, 1, 0, 'deg');

function uniq(pts, eps) {
  const g = new Map(), out = [], inv = 1 / eps;
  for (const p of pts) {
    const ix = floor(p.x * inv), iy = floor(p.y * inv); let dup = false;
    for (let a = -1; a <= 1 && !dup; a++) for (let b = -1; b <= 1 && !dup; b++) {
      const l = g.get((ix + a) + ',' + (iy + b));
      if (l) for (const q of l) if (abs(q.x - p.x) < eps && abs(q.y - p.y) < eps) { dup = true; break; }
    }
    if (dup) continue;
    const k = ix + ',' + iy; if (g.has(k)) g.get(k).push(p); else g.set(k, [p]);
    out.push(p);
  }
  return out;
}
function lattice(c, a1x, a1y, a2x, a2y, sites, ang, ox, oy) {
  const det0 = abs(a1x * a2y - a1y * a2x), est = c.W * c.H * sites.length / det0;
  if (est > GENCAP) { const f = sqrt(est / GENCAP); a1x *= f; a1y *= f; a2x *= f; a2y *= f; sites = sites.map(s => [s[0] * f, s[1] * f]); }
  const det = abs(a1x * a2y - a1y * a2x), m = max(hypot(a1x, a1y), hypot(a2x, a2y));
  ox = ox || 0; oy = oy || 0;
  const K = ceil((c.rad + m + hypot(ox, oy)) * m / det) + 2, ca = cos((ang || 0) * DEG), sa = sin((ang || 0) * DEG), out = [];
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    const bx = i * a1x + j * a2x, by = i * a1y + j * a2y;
    for (const s of sites) {
      const x = bx + s[0], y = by + s[1], X = x * ca - y * sa + ox, Y = x * sa + y * ca + oy;
      if (abs(X) <= c.hw + 1e-9 && abs(Y) <= c.hh + 1e-9) out.push({ x: X, y: Y });
    }
  }
  return out;
}
function poissonVar(c, rfun, rmin, R, cap) { // Bridson with position dependent radius (radius >= rmin)
  const cs = rmin / Math.SQRT2, gw = ceil(c.W / cs) + 1, gh = ceil(c.H / cs) + 1, grid = new Int32Array(gw * gh).fill(-1), out = [], act = [];
  const gi = (x, y) => floor((y + c.hh) / cs) * gw + floor((x + c.hw) / cs);
  const add = (x, y) => { grid[gi(x, y)] = out.length; act.push(out.length); out.push({ x, y }); };
  add((R() - 0.5) * c.W, (R() - 0.5) * c.H);
  while (act.length && out.length < cap) {
    const ai = floor(R() * act.length), p = out[act[ai]], r = rfun(p.x, p.y); let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const a = R() * TAU, d = r * (1 + R()), x = p.x + d * cos(a), y = p.y + d * sin(a);
      if (abs(x) > c.hw || abs(y) > c.hh) continue;
      const rc = rfun(x, y), sr = ceil(rc / cs), gx = floor((x + c.hw) / cs), gy = floor((y + c.hh) / cs); let bad = false;
      for (let yy = max(0, gy - sr); yy <= min(gh - 1, gy + sr) && !bad; yy++) for (let xx = max(0, gx - sr); xx <= min(gw - 1, gx + sr); xx++) {
        const q = grid[yy * gw + xx]; if (q >= 0 && hypot(out[q].x - x, out[q].y - y) < rc) { bad = true; break; }
      }
      if (!bad) { add(x, y); ok = true; }
    }
    if (!ok) { act[ai] = act[act.length - 1]; act.pop(); }
  }
  return out;
}
function poissonConst(c, r, R, cap) {
  const f = max(1, sqrt(c.W * c.H / (r * r * 0.7) / cap)); r *= f;
  return poissonVar(c, () => r, r, R, cap);
}
function fillBg(c, out, sp, R, keep, flag) { // jittered hex fill where keep(x,y) allows it (sparse modes)
  if (!(sp > 0)) return;
  const f = max(1, sqrt(c.W * c.H / (sp * sp * 0.87) / 8000)); sp *= f;
  for (const p of lattice(c, sp, 0, sp / 2, sp * SQ3 / 2, [[0, 0]], 0, 0, 0)) {
    const x = p.x + (R() - 0.5) * sp * 0.35, y = p.y + (R() - 0.5) * sp * 0.35;
    if (abs(x) <= c.hw && abs(y) <= c.hh && keep(x, y)) out.push(flag ? { x, y, bg: true } : { x, y });
  }
}
function near(grid, cell, x, y, d, ok) { // any point within d? grid is Map of 'ix,iy' -> [index]
  const ix = floor(x / cell), iy = floor(y / cell), r = ceil(d / cell), pts = grid.pts;
  for (let a = ix - r; a <= ix + r; a++) for (let b = iy - r; b <= iy + r; b++) {
    const l = grid.get(a + ',' + b); if (!l) continue;
    for (const q of l) if (hypot(pts[q].x - x, pts[q].y - y) < d && (!ok || ok(q))) return true;
  }
  return false;
}
function mkGrid(cell) { const g = new Map(); g.pts = []; g.cell = cell; g.add = (p) => { const k = floor(p.x / cell) + ',' + floor(p.y / cell); if (g.has(k)) g.get(k).push(g.pts.length); else g.set(k, [g.pts.length]); g.pts.push(p); return g.pts.length - 1; }; return g; }

function multigrid(c, N_, size, gam, ang) { // de Bruijn multigrid -> rhombus centres (Penrose N=5, Ammann-Beenker N=4 ...)
  const e = [], out = [], rr = c.rad / size + 2, A = ceil(rr / (N_ / 2)) + 3;
  for (let k = 0; k < N_; k++) { const a = (N_ % 2 ? TAU : PI) * k / N_ + (ang || 0) * DEG; e.push([cos(a), sin(a)]); }
  for (let j = 0; j < N_; j++) for (let k = j + 1; k < N_; k++) {
    const det = e[j][0] * e[k][1] - e[j][1] * e[k][0];
    if (abs(det) < 1e-9) continue;
    for (let a = -A; a <= A; a++) for (let b = -A; b <= A; b++) {
      const u = a - gam[j], v = b - gam[k], x = (u * e[k][1] - v * e[j][1]) / det, y = (e[j][0] * v - e[k][0] * u) / det;
      let px = (a + 0.5) * e[j][0] + (b + 0.5) * e[k][0], py = (a + 0.5) * e[j][1] + (b + 0.5) * e[k][1];
      for (let m = 0; m < N_; m++) if (m !== j && m !== k) { const K = ceil(x * e[m][0] + y * e[m][1] + gam[m]); px += K * e[m][0]; py += K * e[m][1]; }
      px *= size; py *= size;
      if (abs(px) <= c.hw && abs(py) <= c.hh) out.push({ x: px, y: py });
    }
  }
  return out;
}

const GEN = {}, TIL = {};
const MODES = [];
function mode(id, label, group, params, gen, margin) { MODES.push({ id, label, group, params, margin }); GEN[id] = gen; }
function tiling(id, label, group, params, fn) { MODES.push({ id, label, group, params, tiling: true }); TIL[id] = fn; } // fn(P, ctx) -> flat convex CCW polygons

/* --- SolidVents set (Classic): names, defaults, ranges follow docs/solidvents-behavior.md section 4 --- */
mode('random', 'Random', 'Classic', [N('n', 'Count', 1, 20000, 1, 100, '', CN), N('minDist', 'Min Dist', 0.1, 200, 0.1, 20, 'mm', SP)], (P, c) => {
  const R = c.R, out = [], cell = max(P.minDist, 1), grid = mkGrid(cell);
  for (let t = 0; t < P.n * 40 && out.length < P.n; t++) { // dart throwing, prefix stable for a given seed
    const x = (R() - 0.5) * c.W, y = (R() - 0.5) * c.H;
    if (near(grid, cell, x, y, P.minDist)) continue;
    const p = { x, y }; grid.add(p); out.push(p);
  }
  return out;
});
mode('array', 'Array', 'Classic', [
  SEL('arrangement', 'Arrangement', ['square', 'diamond', 'hex'], 'diamond', ['Square', 'Diamond', 'Hex']),
  N('xSpacing', 'X Spacing', 0.1, 300, 0.1, 17, 'mm', SP), N('zSpacing', 'Z Spacing', 0.1, 300, 0.1, 18, 'mm', SP),
  N('gridOffsetX', 'Grid Offset X', -250, 250, 0.5, 0, 'mm'), N('gridOffsetZ', 'Grid Offset Z', -250, 250, 0.5, 0, 'mm'),
  N('gridAngle', 'Rotation', -180, 180, 1, 0, 'deg'), N('rotation', 'Shape rotation', -180, 180, 1, 0, 'deg'),
  N('crossRowSpin', 'Cross-Row Spin', -360, 360, 1, 0, 'deg'), SEL('spinBy', 'Spin By', ['row', 'column', 'checker'], 'row', ['Row', 'Column', 'Both (checker)'])
], (P, c) => {
  // square (i*X, j*Z); diamond = (i+j) even of that; hex = (i+j) even of (i*X, j*Z/2): in-row pitch 2X, row pitch Z/2 (spec 4.1)
  let xs = P.xSpacing, zs = P.zSpacing;
  const sq = P.arrangement === 'square', est = c.W * c.H / (xs * zs) * (sq ? 1 : P.arrangement === 'hex' ? 1 : 0.5) * (P.arrangement === 'hex' ? 2 : 1);
  if (est > GENCAP) { const f = sqrt(est / GENCAP); xs *= f; zs *= f; }
  const zr = P.arrangement === 'hex' ? zs / 2 : zs, ca = cos(P.gridAngle * DEG), sa = sin(P.gridAngle * DEG), K = ceil((c.rad + hypot(P.gridOffsetX, P.gridOffsetZ)) / min(xs, zr)) + 1, out = [];
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    if (!sq && ((i + j) & 1)) continue;
    const x = i * xs, y = j * zr, X = x * ca - y * sa + P.gridOffsetX, Y = x * sa + y * ca + P.gridOffsetZ;
    if (abs(X) > c.hw + 1e-9 || abs(Y) > c.hh + 1e-9) continue;
    const idx = P.spinBy === 'row' ? j : P.spinBy === 'column' ? i : i + j;
    out.push({ x: X, y: Y, rot: P.rotation + idx * P.crossRowSpin });
  }
  return out;
});
function crClosed(pts, seg) { // closed Catmull-Rom through pts (last point repeats the first)
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < seg; s++) {
      const t = s / seg, t2 = t * t, t3 = t2 * t, o = [0, 0];
      for (let d = 0; d < 2; d++) o[d] = 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
      out.push(o);
    }
  }
  out.push([out[0][0], out[0][1]]);
  return out;
}
function segAt(L, s) { let lo = 0, hi = L.p.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L.cum[m] <= s) lo = m; else hi = m - 1; } return lo; }
function sampleLine(L, n, closed, shift) { // n points at equal arc length -> [x,y,tx,ty]
  const out = [], tot = L.total, st = closed ? tot / n : (n > 1 ? tot / (n - 1) : 0);
  for (let k = 0; k < n; k++) {
    let s = k * st + shift; s = closed ? ((s % tot) + tot) % tot : clampv(s, 0, tot);
    const i = segAt(L, s), a = L.p[i], b = L.p[i + 1], l = L.cum[i + 1] - L.cum[i] || 1, u = clamp01((s - L.cum[i]) / l);
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / l, (b[1] - a[1]) / l]);
  }
  return out;
}
function offsetLine(L, off) { // shift every vertex along the left normal (inward for a CCW closed path)
  const p = L.p, n = p.length, q = [];
  for (let i = 0; i < n; i++) {
    const a = p[max(i - 1, 0)], b = p[min(i + 1, n - 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = hypot(tx, ty) || 1; tx /= l; ty /= l;
    q.push([p[i][0] - ty * off, p[i][1] + tx * off]);
  }
  return prepLine(q);
}
const CIRCLE24 = []; for (let k = 0; k < 24; k++) CIRCLE24.push([round(150 * cos(TAU * k / 24) * 10) / 10, round(150 * sin(TAU * k / 24) * 10) / 10]);
mode('path', 'Path', 'Classic', [
  PTS('pts', 'Path', CIRCLE24), BOL('closed', 'Closed path', true), BOL('smooth', 'Smooth curve', true),
  N('n', 'Total Count', 1, 50000, 1, 50, '', CN), N('layers', 'Path Layers', 1, 200, 1, 1, ''), BOL('rotatePath', 'Rotate to Path', false),
  N('layerOffset', 'Layer Offset', -200, 200, 0.5, 20, 'mm'), N('layerShift', 'Layer Shift', -200, 200, 0.5, 0, 'mm'), N('spacingInc', 'Spacing Inc.', -50, 50, 0.1, 0, 'mm'),
  SEL('layerDist', 'Layer Dist.', ['density', 'count'], 'density', ['Keep Density', 'Keep Count']), N('bg', 'Background spacing (0 = none)', 0, 120, 1, 38, 'mm', SP)
], (P, c) => {
  const pts = P.pts.length ? P.pts : [[0, 0]], out = [], one = pts.length === 1, closed = P.closed && pts.length > 2;
  const base = one ? null : prepLine(P.smooth && pts.length > 2 ? (closed ? crClosed(pts, 16) : crPoly(pts, 16)) : (closed ? pts.concat([pts[0]]) : pts).map(p => [p[0], p[1]]));
  let extent = 0;
  for (let k = 0; k < P.layers; k++) {
    const off = k * P.layerOffset;
    if (one) { out.push({ x: pts[0][0] + off, y: pts[0][1] }); extent = max(extent, abs(off)); continue; }
    const L = k ? offsetLine(base, off) : base; extent = max(extent, abs(off));
    let n = P.n; if (P.layerDist === 'density') { const sp0 = base.total / P.n + k * P.spacingInc; n = max(1, round(L.total / max(sp0, 0.05))); }
    if (n > GENCAP) n = GENCAP;
    for (const q of sampleLine(L, n, closed, k * P.layerShift)) out.push(P.rotatePath ? { x: q[0], y: q[1], rot: atan2(q[3], q[2]) / DEG } : { x: q[0], y: q[1] });
  }
  if (P.bg > 0) { const B = base || prepLine([pts[0], pts[0]]); fillBg(c, out, P.bg, c.R, (x, y) => lineDist(B, x, y)[0] > extent + P.bg * 0.6, true); }
  return out;
});
mode('spiral', 'Spiral', 'Classic', [
  N('radius', 'Radius', 1, 1000, 1, 220, 'mm', SP), N('loops', 'Loops', 0.1, 50, 0.1, 5, ''), N('inner', 'Inner Radius', 0, 500, 1, 0, 'mm'), N('bias', 'Radial Bias', 0.05, 5, 0.05, 1, ''),
  N('n', 'Count', 1, 50000, 1, 200, '', CN), N('rotation', 'Rotation', -360, 360, 1, 0, 'deg'), BOL('even', 'Even Spacing', true), BOL('rotatePath', 'Rotate to Path', false),
  N('bg', 'Corner fill spacing (0 = none)', 0, 120, 1, 0, 'mm', SP)
], (P, c) => {
  // r(theta) = Rin + (R - Rin) (theta/Theta)^bias, Theta = 2 pi loops; node k of N at t = k/(N-1) (Rin > 0) or (k+1)/N (Rin = 0); t is an arc length fraction when even
  const Th = TAU * P.loops, Rin = min(P.inner, P.radius), R = P.radius, out = [], M = 2000, bi = P.bias;
  const rr = th => Rin + (R - Rin) * pow(max(th, 0) / Th, bi), tab = [0];
  if (P.even) for (let j = 1; j <= M; j++) { const t0 = Th * (j - 1) / M, t1 = Th * j / M, rm = rr((t0 + t1) / 2); tab.push(tab[j - 1] + hypot(rr(t1) - rr(t0), rm * (t1 - t0))); }
  for (let k = 0; k < P.n; k++) {
    const t = Rin > 0 ? (P.n > 1 ? k / (P.n - 1) : 0) : (k + 1) / P.n; let th = t * Th;
    if (P.even && tab[M] > 0) { const s = t * tab[M]; let lo = 0, hi = M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m] <= s) lo = m; else hi = m; } th = Th * (lo + (s - tab[lo]) / ((tab[hi] - tab[lo]) || 1)) / M; }
    const r = rr(th), ang = th + P.rotation * DEG, o = { x: r * cos(ang), y: r * sin(ang) };
    if (P.rotatePath) { const e = Th * 1e-4, dr = (rr(th + e) - rr(max(th - e, 0))) / (th + e - max(th - e, 0)); o.rot = (ang + atan2(r, dr)) / DEG; }
    out.push(o);
  }
  fillBg(c, out, P.bg, c.R, () => true, true);
  return out;
});
mode('concentric', 'Concentric', 'Classic', [
  N('rings', 'Rings', 1, 1000, 1, 4, ''), N('pointSpacing', 'Point Spacing', 0.1, 200, 0.1, 30, 'mm', SP), N('ringSpacing', 'Ring Spacing', 0.1, 200, 0.1, 50, 'mm', SP),
  N('rotation', 'Rotation', -360, 360, 1, 0, 'deg'), BOL('rotatePath', 'Rotate to Path', false)
], (P, c) => {
  const out = [];
  for (let i = 1; i <= P.rings && out.length < GENCAP; i++) {
    const r = i * P.ringSpacing, n = floor(TAU * r / P.pointSpacing);
    for (let k = 0; k < n && out.length < GENCAP; k++) { const a = P.rotation * DEG + TAU * k / n, o = { x: r * cos(a), y: r * sin(a) }; if (P.rotatePath) o.rot = a / DEG + 90; out.push(o); }
  }
  return out;
});
mode('fibonacci', 'Fibonacci', 'Classic', [
  N('n', 'Count', 1, 100000, 1, 300, '', CN), N('angle', 'Angle', -360, 360, 0.01, 137.5, 'deg'), N('density', 'Density', 0.1, 100, 0.1, 12, 'mm', SP)
], (P, c) => {
  const out = [];
  for (let k = 1; k <= P.n; k++) { const r = P.density * sqrt(k), a = k * P.angle * DEG; if (r > c.rad * 1.01) break; out.push({ x: r * cos(a), y: r * sin(a) }); }
  return out;
});
mode('cross', 'Cross Lines', 'Classic', [
  N('angle1', 'Left Angle', -180, 180, 1, 45, 'deg'), N('angle2', 'Right Angle', -180, 180, 1, -45, 'deg'),
  N('spacing1', 'Left Spacing', 0.1, 300, 0.1, 40, 'mm', SP), N('spacing2', 'Right Spacing', 0.1, 300, 0.1, 40, 'mm', SP),
  N('rotation', 'Rotation', -180, 180, 1, 0, 'deg'), N('crossRowSpin', 'Cross-Row Spin', -360, 360, 1, 0, 'deg'), SEL('spinBy', 'Spin By', ['left', 'right', 'both'], 'right', ['Left Lines', 'Right Lines', 'Both (checker)'])
], (P, c) => {
  // two families of lines through the centre, perpendicular spacing; one node per intersection (spec 4.7)
  const a1 = (P.angle1 + P.rotation) * DEG, a2 = (P.angle2 + P.rotation) * DEG, nA = [-sin(a1), cos(a1)], nB = [-sin(a2), cos(a2)], det = nA[0] * nB[1] - nA[1] * nB[0], out = [];
  if (abs(det) < 1e-6) return out;
  const f = max(1, sqrt((2 * c.rad / P.spacing1 + 1) * (2 * c.rad / P.spacing2 + 1) / GENCAP)), s1 = P.spacing1 * f, s2 = P.spacing2 * f, K1 = ceil(c.rad / s1), K2 = ceil(c.rad / s2);
  for (let i = -K1; i <= K1; i++) for (let j = -K2; j <= K2; j++) {
    const A = i * s1, B = j * s2, x = (A * nB[1] - B * nA[1]) / det, y = (nA[0] * B - nB[0] * A) / det;
    if (abs(x) > c.hw + 1e-9 || abs(y) > c.hh + 1e-9) continue;
    out.push({ x, y, rot: (P.spinBy === 'left' ? i : P.spinBy === 'right' ? j : i + j) * P.crossRowSpin });
  }
  return out;
});
mode('cracks', 'Cracks', 'Classic', [
  N('size', 'Cell Size', 2, 500, 1, 60, 'mm', SP), N('irregularity', 'Irregularity', 0, 100, 1, 60, '%'), N('width', 'Crack Width', 0, 100, 0.5, 5, 'mm'),
  N('corner', 'Corner Radius', 0, 50, 0.5, 2, 'mm'), N('rotation', 'Rotation', -180, 180, 1, 0, 'deg')
], (P, c) => { // Voronoi stones: jittered hex seeds, nearest neighbour distance = cell size (spec 4.8); seeds one cell outside the canvas keep the edge cells exact
  const R = c.R, out = [], s = P.size, j = P.irregularity / 100;
  for (const p of lattice(c, s, 0, s / 2, s * SQ3 / 2, [[0, 0]], P.rotation, 0, 0)) out.push({ x: p.x + (R() - 0.5) * s * j, y: p.y + (R() - 0.5) * s * j });
  return out;
}, P => P.size * 1.2);
tiling('flow', 'Flow Lines', 'Classic', [
  N('gap', 'Line Spacing', 0.5, 300, 0.5, 12, 'mm', SP), N('width', 'Line Width', 0.1, 100, 0.1, 4, 'mm'), N('rotation', 'Rotation', -180, 180, 1, 0, 'deg'), N('seg', 'Split length (0 = whole line)', 0, 500, 5, 0, 'mm')
], (P, c) => { // one strip cell per line; the mark is the line (width) along the strip centre
  const a = P.rotation * DEG, ca = cos(a), sa = sin(a), hn = c.hw * abs(sa) + c.hh * abs(ca), g = P.gap, Kn = ceil((hn - g / 2) / g), L = c.rad + 1, out = [];
  let seg = P.seg > 0 ? P.seg : 0; if (seg && (2 * Kn + 1) * (2 * L / seg + 1) > GENCAP) seg = 2 * L * (2 * Kn + 1) / GENCAP;
  const q = (t, o) => [t * ca - o * sa, t * sa + o * ca];
  for (let k = -Kn; k <= Kn; k++) {
    const o0 = k * g - g / 2, o1 = k * g + g / 2;
    if (!seg) { out.push([].concat(q(-L, o0), q(L, o0), q(L, o1), q(-L, o1))); continue; }
    for (let j = -ceil(L / seg); j <= ceil(L / seg); j++) { const t0 = j * seg - seg / 2, t1 = j * seg + seg / 2; if (t1 < -L || t0 > L) continue; out.push([].concat(q(t0, o0), q(t1, o0), q(t1, o1), q(t0, o1))); }
  }
  return out;
});
mode('free', 'Free Canvas', 'Classic', [PTS('pts', 'Points', (function () {
  const o = []; for (let n = 1; n <= 40; n++) { const r = 20 * sqrt(n), a = n * 137.508 * DEG; o.push([round(r * cos(a) * 10) / 10, round(r * sin(a) * 10) / 10]); } return o;
})())], (P) => P.pts.map(p => ({ x: p[0], y: p[1] })));

/* --- Organic --- */
mode('voronoi', 'Relaxed Voronoi', 'Organic', [
  N('size', 'Cell size', 8, 120, 0.5, 30, 'mm', SP), N('irregularity', 'Irregularity', 0, 1, 0.05, 1, ''), N('relax', 'Relaxation (Lloyd)', 0, 6, 1, 3, '')
], (P, c) => {
  const R = c.R, xs = [], ys = [], s = P.size * max(1, sqrt(c.W * c.H / (P.size * P.size) / GENCAP));
  for (let y = -c.hh + s / 2; y < c.hh; y += s) for (let x = -c.hw + s / 2; x < c.hw; x += s) { xs.push(x + (R() - 0.5) * s * P.irregularity); ys.push(y + (R() - 0.5) * s * P.irregularity); }
  for (let i = 0; i < xs.length; i++) { xs[i] = clampv(xs[i], -c.hw, c.hw); ys[i] = clampv(ys[i], -c.hh, c.hh); }
  lloyd(xs, ys, c.rect, xs.length > 8000 ? min(P.relax, 1) : P.relax);
  return xs.map((x, i) => ({ x, y: ys[i] }));
});
mode('poisson', 'Poisson disc', 'Organic', [N('radius', 'Min distance', 6, 100, 0.5, 24, 'mm', SP)], (P, c) => poissonConst(c, P.radius, c.R, GENCAP));
function noiseRad(c, P, rmin, rmax, sc, sharp) {
  const sd = (c.seed | 0) * 5 + 11;
  return (x, y) => { let t = fbm((x + c.hw) / sc, (y + c.hh) / sc, sd, 3); if (sharp) t = smooth((t - 0.5) / sharp + 0.5); return lerpv(rmax, rmin, t); };
}
mode('blobs', 'Pebbles', 'Organic', [
  N('size', 'Pebble size', 12, 120, 0.5, 40, 'mm', SP), N('vary', 'Size variation', 0, 1, 0.05, 0.6, ''), N('scale', 'Variation scale', 60, 600, 5, 220, 'mm'), N('relax', 'Relaxation', 0, 3, 1, 1, '')
], (P, c) => {
  const rmin = P.size * (1 - 0.7 * P.vary), f = max(1, sqrt(c.W * c.H / (rmin * rmin * 0.7) / GENCAP)), rm = rmin * f;
  const pts = poissonVar(c, noiseRad(c, P, rm, P.size * f, P.scale, 0), rm, c.R, GENCAP);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y); lloyd(xs, ys, c.rect, pts.length > 8000 ? 0 : P.relax);
  return xs.map((x, i) => ({ x, y: ys[i] }));
});
mode('turing', 'Turing spots', 'Organic', [
  N('size', 'Spot spacing', 8, 80, 0.5, 20, 'mm', SP), N('contrast', 'Contrast', 0, 1, 0.05, 0.8, ''), N('scale', 'Spot scale', 30, 300, 5, 90, 'mm')
], (P, c) => {
  const rmin = P.size * 0.55, rmax = P.size * (1 + 2 * P.contrast), f = max(1, sqrt(c.W * c.H / (rmin * rmin * 0.7) / GENCAP));
  return poissonVar(c, noiseRad(c, P, rmin * f, rmax * f, P.scale, 0.18), rmin * f, c.R, GENCAP);
});
mode('streams', 'Flow streamlines', 'Organic', [
  N('lineGap', 'Line gap', 6, 80, 0.5, 22, 'mm', SP), N('step', 'Step along line', 4, 60, 0.5, 14, 'mm', SP),
  N('turb', 'Turbulence', 0, 1.5, 0.05, 0.6, ''), N('scale', 'Flow scale', 40, 600, 5, 220, 'mm'), N('angle', 'Base angle', -90, 90, 1, 20, 'deg')
], (P, c) => {
  const R = c.R, sd = (c.seed | 0) * 7 + 3, out = [], lid = [], idx = [], cell = P.lineGap * 0.5, g = mkGrid(cell);
  const dirAt = (x, y) => P.angle * DEG + P.turb * PI * 2 * (fbm((x + c.hw) / P.scale, (y + c.hh) / P.scale, sd, 3) - 0.5);
  const seeds = []; fillBgSeeds(c, seeds, P.lineGap, R);
  const addPt = (x, y, L, i) => { const p = { x, y }; lid.push(L); idx.push(i); g.add(p); out.push(p); };
  let L = 0;
  for (const s of seeds) {
    if (out.length > GENCAP) break;
    if (near(g, cell, s.x, s.y, P.lineGap * 0.9)) continue;
    L++; addPt(s.x, s.y, L, 0);
    for (const sgn of [1, -1]) {
      let x = s.x, y = s.y;
      for (let k = 1; k < 500; k++) {
        const a1 = dirAt(x, y), mx = x + sgn * cos(a1) * P.step / 2, my = y + sgn * sin(a1) * P.step / 2, a2 = dirAt(mx, my);
        x += sgn * cos(a2) * P.step; y += sgn * sin(a2) * P.step;
        if (abs(x) > c.hw || abs(y) > c.hh) break;
        if (near(g, cell, x, y, P.lineGap * 0.5, q => lid[q] !== L || abs(idx[q]) < k - 3)) break;
        addPt(x, y, L, sgn * k);
      }
    }
  }
  return out;
});
function fillBgSeeds(c, out, sp, R) { // shuffled jittered grid, used as streamline seeds
  const f = max(1, sqrt(c.W * c.H / (sp * sp) / 6000)); sp *= f;
  for (let y = -c.hh + sp / 2; y < c.hh; y += sp) for (let x = -c.hw + sp / 2; x < c.hw; x += sp) out.push({ x: x + (R() - 0.5) * sp * 0.8, y: y + (R() - 0.5) * sp * 0.8 });
  for (let i = out.length - 1; i > 0; i--) { const j = floor(R() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
}
mode('wave', 'Wave rows', 'Organic', [
  N('rowGap', 'Row gap', 6, 100, 0.5, 22, 'mm', SP), N('step', 'Step along row', 5, 80, 0.5, 16, 'mm', SP), N('amp', 'Amplitude', 0, 80, 0.5, 18, 'mm'),
  N('length', 'Wavelength', 40, 600, 5, 170, 'mm'), N('phase', 'Phase shift per row', -3, 3, 0.05, 0.5, 'rad')
], (P, c) => {
  const out = [], f = max(1, sqrt(c.W * c.H / (P.rowGap * P.step) / GENCAP)), rg = P.rowGap * f, st = P.step * f;
  for (let j = -ceil(c.hh / rg) - 1; j <= ceil(c.hh / rg) + 1; j++) for (let x = -c.hw - st + ((j & 1) ? st / 2 : 0); x <= c.hw + st; x += st) {
    const y = j * rg + P.amp * sin(TAU * x / P.length + j * P.phase);
    if (abs(x) <= c.hw && abs(y) <= c.hh) out.push({ x, y });
  }
  return out;
});

/* --- Geometric --- */
const tri = t => [t, 0, t / 2, t * SQ3 / 2];
mode('hex', 'Hex honeycomb', 'Geometric', [N('size', 'Cell spacing', 6, 150, 0.5, 26, 'mm', SP), ANG], (P, c) => lattice(c, ...tri(P.size), [[0, 0]], P.angle, 0, 0));
mode('triangles', 'Triangle centres', 'Geometric', [N('size', 'Triangle edge', 8, 150, 0.5, 40, 'mm', SP), ANG], (P, c) => {
  const t = P.size; return lattice(c, ...tri(t), [[t / 2, t * SQ3 / 6], [t, t * SQ3 / 3]], P.angle, 0, 0);
});
mode('kagome', 'Kagome', 'Geometric', [N('size', 'Lattice spacing', 10, 200, 0.5, 52, 'mm', SP), ANG], (P, c) => {
  const t = P.size; return lattice(c, ...tri(t), [[t / 2, 0], [t / 4, t * SQ3 / 4], [3 * t / 4, t * SQ3 / 4]], P.angle, 0, 0);
});
mode('cairo', 'Cairo pentagons', 'Geometric', [N('size', 'Edge length', 6, 100, 0.5, 26, 'mm', SP), ANG], (P, c) => {
  const a = 1.9318517 * P.size, rr = P.size / Math.SQRT2, s = [];
  for (let k = 0; k < 4; k++) s.push([rr * cos((60 + 90 * k) * DEG), rr * sin((60 + 90 * k) * DEG)]);
  return lattice(c, a, 0, 0, a, s, P.angle, 0, 0);
});
mode('weave', 'Basket weave', 'Geometric', [N('block', 'Block size', 12, 160, 0.5, 48, 'mm', SP), N('strips', 'Strips per block', 2, 8, 1, 3, ''), ANG], (P, c) => {
  const S = P.block, m = P.strips, s = [];
  for (let k = 0; k < m; k++) { const o = (k + 0.5) * S / m; s.push([S / 2, o], [S + S / 2, S + o], [S + o, S / 2], [o, S + S / 2]); }
  return lattice(c, 2 * S, 0, 0, 2 * S, s, P.angle, -S, -S);
});
mode('islamic', 'Islamic star lattice', 'Geometric', [N('size', 'Tile size', 24, 200, 1, 72, 'mm', SP), N('points', 'Star points', 4, 16, 1, 8, ''), N('ring', 'Ring radius', 0.15, 0.45, 0.01, 0.3, ''), ANG], (P, c) => {
  const s = [[0, 0], [P.size / 2, P.size / 2]];
  for (let k = 0; k < P.points; k++) s.push([P.ring * P.size * cos(TAU * (k + 0.5) / P.points), P.ring * P.size * sin(TAU * (k + 0.5) / P.points)]);
  return lattice(c, P.size, 0, 0, P.size, s, P.angle, 0, 0);
});
mode('rhombille', 'Rhombille', 'Geometric', [N('size', 'Hexagon side', 6, 100, 0.5, 24, 'mm', SP), ANG], (P, c) => {
  const R = P.size, s = [90, 210, 330].map(a => [R / 2 * cos(a * DEG), R / 2 * sin(a * DEG)]);
  return lattice(c, SQ3 * R, 0, SQ3 * R / 2, 1.5 * R, s, P.angle, 0, 0);
});

/* --- Radial --- */
mode('polar', 'Polar rings', 'Radial', [N('ring', 'Ring spacing', 6, 100, 0.5, 24, 'mm', SP), N('sectors', 'Base sectors', 3, 24, 1, 12, '')], (P, c) => {
  const out = [{ x: 0, y: 0 }];
  for (let k = 1; k * P.ring <= c.rad && out.length < GENCAP; k++) {
    const r = k * P.ring, n = P.sectors * pow(2, max(0, floor(Math.log2(TAU * r / (P.ring * P.sectors)))));
    for (let i = 0; i < n; i++) out.push({ x: r * cos(TAU * (i + (k & 1) * 0.5) / n), y: r * sin(TAU * (i + (k & 1) * 0.5) / n) });
  }
  return out;
});
mode('ripple', 'Ripple rings', 'Radial', [
  N('ring', 'Ring spacing', 6, 100, 0.5, 20, 'mm', SP), N('step', 'Step along ring', 5, 60, 0.5, 17, 'mm', SP), N('lobes', 'Lobes', 0, 16, 1, 6, ''), N('wobble', 'Wobble', 0, 40, 0.5, 7, 'mm')
], (P, c) => {
  const out = [{ x: 0, y: 0 }];
  for (let k = 1; k * P.ring <= c.rad * 1.1 && out.length < GENCAP; k++) {
    const r0 = k * P.ring, n = max(6, round(TAU * r0 / P.step));
    for (let i = 0; i < n; i++) {
      const th = TAU * i / n + (k & 1) * PI / n, r = r0 + P.wobble * sin(P.lobes * th + k * 0.6);
      out.push({ x: r * cos(th), y: r * sin(th) });
    }
  }
  return out;
});
mode('phyllo', 'Phyllotaxis bloom', 'Radial', [
  N('spacing', 'Spacing', 5, 80, 0.5, 20, 'mm', SP), N('angle', 'Divergence angle', 125, 150, 0.01, 137.508, 'deg'), N('petals', 'Petals', 0, 16, 1, 8, ''), N('amp', 'Petal depth', 0, 0.4, 0.01, 0.18, '')
], (P, c) => {
  const out = [], k = P.spacing / sqrt(PI), ga = P.angle * DEG;
  for (let n = 0; n < GENCAP; n++) {
    const r0 = k * sqrt(n), th = n * ga, r = r0 * (1 + P.amp * cos(P.petals * th));
    if (r0 > c.rad * 1.2) break;
    out.push({ x: r * cos(th), y: r * sin(th) });
  }
  return out;
});

/* --- Aperiodic --- */
const GAM = { 5: [0.1, 0.3, 0.2, 0.25, 0.15], 4: [0.13, 0.37, 0.61, 0.29], 7: [0.11, 0.23, 0.37, 0.41, 0.53, 0.67, 0.71] };
mode('penrose', 'Penrose rhombs', 'Aperiodic', [N('size', 'Rhomb edge', 6, 100, 0.5, 28, 'mm', SP), ANG], (P, c) => multigrid(c, 5, P.size, GAM[5], P.angle));
mode('ammann', 'Ammann-Beenker', 'Aperiodic', [N('size', 'Tile edge', 6, 100, 0.5, 26, 'mm', SP), ANG], (P, c) => multigrid(c, 4, P.size, GAM[4], P.angle));
mode('heptagrid', 'Heptagonal quasi-lattice', 'Aperiodic', [N('size', 'Tile edge', 6, 100, 0.5, 24, 'mm', SP), ANG], (P, c) => multigrid(c, 7, P.size, GAM[7], P.angle));

/* --- Tilings: the mode returns its own convex polygons (second cell source, no Voronoi). Anchored at the centre, rotated by `angle`. --- */
const RC = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
function til(id, label, params, fn) {
  tiling(id, label, 'Tilings', params, (P, c) => {
    const polys = fn(P, c), A = (P.angle || 0) * DEG, ca = cos(A), sa = sin(A), out = [], lim = c.rad;
    for (const F of polys) {
      let mx = 0, my = 0, r = 0; const n = F.length >> 1;
      for (let i = 0; i < F.length; i += 2) { mx += F[i] / n; my += F[i + 1] / n; }
      for (let i = 0; i < F.length; i += 2) r = max(r, hypot(F[i] - mx, F[i + 1] - my));
      if (hypot(mx, my) - r > lim + 1) continue;
      if (!A) { out.push(F); continue; }
      const G = []; for (let i = 0; i < F.length; i += 2) G.push(F[i] * ca - F[i + 1] * sa, F[i] * sa + F[i + 1] * ca); out.push(G);
    }
    return out;
  });
}
const SZ = (lo, hi, def, label) => N('size', label || 'Tile size', lo, hi, 0.5, def, 'mm', SP);
til('brick', 'Running bond brick', [SZ(10, 200, 48, 'Brick length'), N('aspect', 'Length / height', 1, 6, 0.1, 2.4, ''), N('stagger', 'Row stagger', 0, 1, 0.05, 0.5, ''), ANG], (P, c) => {
  const L = P.size, h = L / P.aspect, out = [], J = ceil(c.rad / h) + 1, I = ceil(c.rad / L) + 2;
  for (let j = -J; j <= J; j++) { const sh = ((j & 1) ? P.stagger : 0) * L; for (let i = -I; i <= I; i++) out.push(RC(i * L + sh, j * h, (i + 1) * L + sh, (j + 1) * h)); }
  return out;
});
til('herringbone', 'Herringbone', [SZ(10, 200, 50, 'Brick length'), N('aspect', 'Length / width', 2, 5, 1, 2, ''), ANG], (P, c) => {
  const k = round(P.aspect), w = P.size / k, N_ = ceil(c.rad / w) + k + 3, out = [];
  for (let j = -N_; j <= N_; j++) for (let n = -N_; n <= N_; n++) {
    const bx = n - k * j, by = n + k * j; if (abs(bx) > N_ + k || abs(by) > N_ + k) continue;
    out.push(RC(bx * w, by * w, (bx + k) * w, (by + 1) * w), RC((bx + k) * w, (by - k + 1) * w, (bx + k + 1) * w, (by + 1) * w));
  }
  return out;
});
til('basket', 'Basket weave (rect pairs)', [SZ(12, 200, 48, 'Block size'), N('strips', 'Strips per block', 2, 6, 1, 2, ''), ANG], (P, c) => {
  const S = P.size, m = round(P.strips), out = [], K = ceil(c.rad / S) + 1;
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) for (let t = 0; t < m; t++) {
    const x = i * S, y = j * S, u = S / m;
    out.push(((i + j) & 1) ? RC(x + t * u, y, x + (t + 1) * u, y + S) : RC(x, y + t * u, x + S, y + (t + 1) * u));
  }
  return out;
});
til('truncsq', 'Truncated square (4.8.8)', [SZ(6, 120, 26, 'Edge length'), ANG], (P, c) => {
  const s = P.size, Pp = s * (1 + Math.SQRT2), Ro = s / (2 * sin(PI / 8)), K = ceil(c.rad / Pp) + 1, out = [], q = s / Math.SQRT2;
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    const x = i * Pp, y = j * Pp, o = []; for (let k = 0; k < 8; k++) o.push(x + Ro * cos(PI / 8 + k * PI / 4), y + Ro * sin(PI / 8 + k * PI / 4));
    const X = x + Pp / 2, Y = y + Pp / 2; out.push(o, [X + q, Y, X, Y + q, X - q, Y, X, Y - q]);
  }
  return out;
});
til('trihex', 'Trihexagonal (3.6.3.6)', [SZ(6, 120, 28, 'Edge length'), ANG], (P, c) => {
  const s = P.size, K = ceil(c.rad / s) + 2, out = [], ax = 2 * s, bx = s, by = s * SQ3;
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    const x = i * ax + j * bx, y = j * by, h = []; for (let k = 0; k < 6; k++) h.push(x + s * cos(k * PI / 3), y + s * sin(k * PI / 3));
    out.push(h, [x + ax / 2, y, x + bx / 2, y + by / 2, x + (ax + bx) / 2, y + by / 2], [x + (ax + bx) / 2, y + by / 2, x + ax + bx / 2, y + by / 2, x + bx + ax / 2, y + by]);
  }
  return out;
});
til('elongated', 'Elongated triangular (3.3.3.4.4)', [SZ(6, 120, 30, 'Edge length'), ANG], (P, c) => {
  const s = P.size, h = s * SQ3 / 2, per = s + h, M = ceil(c.rad / per) + 1, I = ceil(c.rad / s) + 2, out = [];
  for (let m = -M; m <= M; m++) {
    const Y = m * per, xo = (m & 1) * s / 2;
    for (let i = -I; i <= I; i++) {
      const x = i * s + xo;
      out.push(RC(x, Y, x + s, Y + s), [x, Y + s, x + s, Y + s, x + s / 2, Y + s + h], [x + s / 2, Y + s + h, x + 1.5 * s, Y + s + h, x + s, Y + s]);
    }
  }
  return out;
});
til('pythagorean', 'Pythagorean (two squares)', [SZ(10, 200, 50, 'Large square'), N('ratio', 'Small / large', 0.2, 0.95, 0.05, 0.6, ''), ANG], (P, c) => {
  const a = P.size, b = a * P.ratio, K = ceil(c.rad / min(a, hypot(a, b) / 2)) + 2, out = [];
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    const x = i * a - j * b, y = i * b + j * a; if (abs(x) > c.rad + 2 * a || abs(y) > c.rad + 2 * a) continue;
    out.push(RC(x, y, x + a, y + a), RC(x + a, y, x + a + b, y + b));
  }
  return out;
});
til('cubes', 'Rhombille cubes', [SZ(6, 120, 26, 'Hexagon side'), ANG], (P, c) => {
  const s = P.size, K = ceil(c.rad / s) + 2, out = [], V = (x, y, d) => [x + s * cos(d * DEG), y + s * sin(d * DEG)];
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    const x = i * SQ3 * s + j * SQ3 * s / 2, y = j * 1.5 * s;
    for (const d of [90, 330, 210]) out.push([].concat([x, y], V(x, y, d), V(x, y, d - 60), V(x, y, d - 120)));
  }
  return out;
});
til('rhombus', 'Rhombus lattice', [SZ(8, 200, 40, 'Rhombus width'), N('aspect', 'Width / height', 0.4, 3, 0.1, 1.6, ''), ANG], (P, c) => {
  const w = P.size, h = w / P.aspect, I = ceil(c.rad / (w / 2)) + 2, J = ceil(c.rad / (h / 2)) + 2, out = [];
  for (let j = -J; j <= J; j++) for (let i = -I; i <= I; i++) { if ((i + j) & 1) continue; const x = i * w / 2, y = j * h / 2; out.push([x + w / 2, y, x, y + h / 2, x - w / 2, y, x, y - h / 2]); }
  return out;
});
til('grid', 'Rectangle grid', [SZ(6, 200, 36, 'Cell width'), N('aspect', 'Width / height', 0.25, 4, 0.05, 1, ''), ANG], (P, c) => {
  const w = P.size, h = w / P.aspect, I = ceil(c.rad / w) + 1, J = ceil(c.rad / h) + 1, out = [];
  for (let j = -J; j <= J; j++) for (let i = -I; i <= I; i++) out.push(RC((i - 0.5) * w, (j - 0.5) * h, (i + 0.5) * w, (j + 0.5) * h));
  return out;
});
til('tri', 'Triangular grid', [SZ(8, 200, 40, 'Triangle edge'), ANG], (P, c) => {
  const s = P.size, h = s * SQ3 / 2, J = ceil(c.rad / h) + 1, I = ceil(c.rad / s) + 2, out = [];
  for (let j = -J; j <= J; j++) for (let i = -I; i <= I; i++) {
    const x = i * s + j * s / 2, y = j * h;
    out.push([x, y, x + s, y, x + s / 2, y + h], [x + s, y, x + s * 1.5, y + h, x + s / 2, y + h]);
  }
  return out;
});
function ringMesh(c, rad, n, twist, centre) { // quads (k,i)-(k,i+1)-(k+1,i+1)-(k+1,i) share vertices exactly, so the mesh tiles the plane without gaps
  const out = [], V = (k, i) => { const r = rad(k), a = TAU * (i + twist * k) / n; return [r * cos(a), r * sin(a)]; };
  const cell = (k, i) => { const F = []; for (const v of [V(k, i), V(k, i + 1), V(k + 1, i + 1), V(k + 1, i)]) { const l = F.length; if (l && abs(F[l - 2] - v[0]) < 1e-9 && abs(F[l - 1] - v[1]) < 1e-9) continue; F.push(v[0], v[1]); } return F; };
  const inr = inrF;
  // Rule 1: inner rings too thin to print (the Generator drops cells with inradius < 2.5 mm) join the centre disc instead of leaving a hole,
  // while going outward still thickens them (a ring spacing too small everywhere is left alone)
  let k0 = 0; while (k0 < 400 && rad(k0 + 1) < c.rad && inr(cell(k0, 0)) < 2.6 && inr(cell(k0 + 1, 0)) > inr(cell(k0, 0)) * 1.01) k0++;
  if (rad(k0) > 0) { const F = []; for (let i = 0; i < n; i++) F.push(...V(k0, i)); out.push(F); } // centre disc
  for (let k = k0; k < 400 && rad(k) < c.rad / cos(PI / n) * 1.001; k++) for (let i = 0; i < n; i++) {
    const q = [V(k, i), V(k, i + 1), V(k + 1, i + 1), V(k + 1, i)], F = [];
    for (const v of q) { const l = F.length; if (l && abs(F[l - 2] - v[0]) < 1e-9 && abs(F[l - 1] - v[1]) < 1e-9) continue; F.push(v[0], v[1]); }
    if (F.length >= 6) out.push(F);
  }
  return out;
}
til('polarbrick', 'Polar bricks', [N('ring', 'Ring spacing', 6, 100, 0.5, 26, 'mm', SP), N('segments', 'Segments per ring', 5, 48, 1, 16, '', CN), N('twist', 'Brick shift per ring', 0, 0.5, 0.05, 0, '')], (P, c) =>
  ringMesh(c, k => k * P.ring, P.segments, P.twist));
til('logspiral', 'Logarithmic spiral cells', [N('r0', 'Inner radius', 3, 60, 0.5, 8, 'mm', SP), N('growth', 'Ring growth', 1.1, 1.8, 0.01, 1.25, ''), N('segments', 'Segments per ring', 8, 48, 1, 16, '', CN), N('twist', 'Spiral twist', -0.5, 0.5, 0.05, 0.3, '')], (P, c) =>
  ringMesh(c, k => P.r0 * pow(P.growth, k), P.segments, clampv(P.twist, -1.5 * P.segments * (P.growth - 1) / TAU, 1.5 * P.segments * (P.growth - 1) / TAU))); // twist limited so cells stay convex
til('truchet', 'Diagonal Truchet', [SZ(8, 150, 36, 'Tile size'), N('mix', 'Orientation mix', 0, 1, 0.05, 0.5, ''), ANG], (P, c) => {
  const s = P.size, K = ceil(c.rad / s) + 1, out = [], R = c.R;
  for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) {
    const x = i * s, y = j * s, f = R() < P.mix;
    if (f) out.push([x, y, x + s, y, x + s, y + s], [x, y, x + s, y + s, x, y + s]); else out.push([x, y, x + s, y, x, y + s], [x + s, y, x + s, y + s, x, y + s]);
  }
  return out;
});

const MODE = {}; for (const m of MODES) MODE[m.id] = m;

/* ---------- spec: defaults, normalisation, window ---------- */
const TN = ['height', 'angle', 'fluidity', 'variation'], TR = { height: [0, 1], angle: [0, 35], fluidity: [0, 1], variation: [0, 1] };
function defT(t) { return { on: false, min: TR[t][0], max: TR[t][1], noise: 0, ctl: [], mode: 'value', unifyValue: true, unifyRange: false }; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function defaults(id) {
  const m = MODE[id] || MODE.array, p = {};
  for (const d of m.params) p[d.k] = clone(d.def);
  const targets = {}; for (const t of TN) targets[t] = defT(t);
  targets.height.on = true; targets.height.ctl = [{ kind: 'point', pts: [[0, 0]], v: 1, falloff: 'linear' }];
  return { v: 1, seed: 1, mode: m.id, p, boundary: { type: 'none', method: 'center', scale: 1, offset: 0, offx: 0, offy: 0 }, style: { shape: 'circle', size: 19, rot: 0 }, underside: { holes: false, web: 1.2, minHole: 2 }, targets };
}
function norm(spec) {
  const s = spec && typeof spec === 'object' ? spec : {}, id = MODE[s.mode] ? s.mode : 'array', d = defaults(id);
  const o = { v: 1, seed: isFinite(+s.seed) ? (+s.seed | 0) : 1, mode: id, p: Object.assign(d.p, s.p || {}), boundary: Object.assign(d.boundary, s.boundary || {}),
    style: Object.assign(d.style, s.style || {}), underside: Object.assign(d.underside, s.underside || {}), targets: {} };
  for (const t of TN) { const st = (s.targets && s.targets[t]) || null; o.targets[t] = st ? Object.assign(defT(t), st, { ctl: Array.isArray(st.ctl) ? st.ctl : [] }) : d.targets[t]; }
  return o;
}
function resolveP(spec) {
  const m = MODE[spec.mode], P = {};
  for (const d of m.params) {
    let v = spec.p ? spec.p[d.k] : undefined;
    if (d.type === 'select') P[d.k] = d.opts.indexOf(v) >= 0 ? v : d.def;
    else if (d.type === 'bool') P[d.k] = v == null ? d.def : !!v;
    else if (d.type === 'pts') P[d.k] = Array.isArray(v) ? v.filter(q => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1])).map(q => [+q[0], +q[1]]) : clone(d.def);
    else { v = +v; P[d.k] = isFinite(v) ? clampv(v, d.min, d.max) : d.def; }
  }
  return P;
}
const METHODS = ['center', 'area', 'clip'];
function xform(P, sc, ox, oy) { const o = []; for (let i = 0; i < P.length; i += 2) o.push(P[i] * sc + ox, P[i + 1] * sc + oy); return o; }
function rotFlat(P, deg) { const c = cos(deg * DEG), s = sin(deg * DEG), o = []; for (let i = 0; i < P.length; i += 2) o.push(P[i] * c - P[i + 1] * s, P[i] * s + P[i + 1] * c); return o; }
/* Boundary (SolidVents section 9): scale (x min(W,H) diameter for circle, x canvas size for rrect), offset (mm, + shrinks), offx/offy (translate),
   rrect corner radius (default 20) and rot; method center|area|clip decides which marks/cells survive near the edge. */
function windowOf(spec, W, H) {
  const hw = W / 2, hh = H / 2, rect = [-hw, -hh, hw, -hh, hw, hh, -hw, hh], b = spec.boundary || {}, method = METHODS.indexOf(b.method) >= 0 ? b.method : 'center';
  const sc = isFinite(+b.scale) && b.scale !== '' && b.scale !== null ? max(0, +b.scale) : 1, off = +b.offset || 0, ox = +b.offx || 0, oy = +b.offy || 0;
  if (b.type === 'circle') { const r = max(0.5, (b.r > 0 ? +b.r : min(W, H) / 2) * sc - off); return { rect, win: clipConvex(xform(circlePoly(r, 128), 1, ox, oy), rect), custom: null, method }; }
  if (b.type === 'rrect') {
    const w = max(1, (b.w > 0 ? +b.w : W) * sc - 2 * off), h = max(1, (b.h > 0 ? +b.h : H) * sc - 2 * off), rad = b.radius != null ? +b.radius : (b.r != null ? +b.r : 20);
    let P = rrectPoly(w, h, rad); if (+b.rot) P = rotFlat(P, +b.rot);
    return { rect, win: clipConvex(xform(P, 1, ox, oy), rect), custom: null, method };
  }
  if (b.type === 'custom' && Array.isArray(b.pts) && b.pts.length >= 3) {
    const pts = b.pts.map(p => [p[0] * sc + ox, p[1] * sc + oy]); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); }
    return { rect, win: clipConvex(rect, [x0, y0, x1, y0, x1, y1, x0, y1]), custom: pts, method };
  }
  return { rect, win: rect, custom: null, method: 'center', none: true };
}
function outsideDist(P, x, y) { // > 0 outside the convex CCW polygon (distance to the worst edge line), <= 0 inside
  const n = P.length >> 1; let m = -Infinity;
  for (let i = 0; i < n; i++) { const ax = P[2 * i], ay = P[2 * i + 1], j = (i + 1) % n, bx = P[2 * j], by = P[2 * j + 1], l = hypot(bx - ax, by - ay) || 1; m = max(m, -((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l); }
  return m;
}
function ctxOf(spec, W, H, wo, m) { m = m || 0; return { W: W + 2 * m, H: H + 2 * m, hw: W / 2 + m, hh: H / 2 + m, rad: hypot(W + 2 * m, H + 2 * m) / 2, seed: spec.seed, rect: wo.rect }; }
function genPoints(spec, P, W, H, wo, m) {
  m = m || 0; const c = ctxOf(spec, W, H, wo, m); c.R = rngFor(spec);
  const til = TIL[spec.mode];
  if (til) { // second cell source: the mode returns its own convex polygons (flat CCW arrays); clipped to the window here
    const out = [];
    for (const raw of til(P, c)) {
      if (raw.length < 6) continue;
      let F = raw; if (areaCentroid(F)[2] < 0) { F = []; for (let i = raw.length - 2; i >= 0; i -= 2) F.push(raw[i], raw[i + 1]); }
      const oc = areaCentroid(F);
      if (!wo.none && !wo.custom) {
        if (wo.method === 'area') { let full = true; for (let i = 0; i < F.length && full; i += 2) if (outsideDist(wo.win, F[i], F[i + 1]) > 1e-7) full = false; if (!full) continue; }
      }
      const G = clipConvex(F, wo.win); if (G.length < 6) continue;
      const g = areaCentroid(G); if (!(g[2] > 0.05)) continue;
      if (wo.custom && !pointInPoly(wo.custom, g[0], g[1])) continue;
      out.push({ x: g[0], y: g[1], ox: oc[0], oy: oc[1], f: G }); // x,y = clipped centroid (inside the board), ox,oy = whole tile centroid
    }
    return out;
  }
  let pts = GEN[spec.mode](P, c);
  pts = pts.filter(p => isFinite(p.x) && isFinite(p.y) && (wo.custom ? (abs(p.x) <= c.hw && abs(p.y) <= c.hh && pointInPoly(wo.custom, p.x, p.y)) : outsideDist(wo.win, p.x, p.y) <= m + 1e-7));
  return uniq(pts, 1e-3);
}
function marginOf(spec, P, wo) { // seeds outside the window that still own area inside it (cracks) or marks that stick into it (method clip)
  const mm = MODE[spec.mode].margin; let m = mm ? mm(P) : 0;
  if (!wo.none && wo.method === 'clip' && !wo.custom && !TIL[spec.mode]) m = max(m, markExtent(spec.style));
  return m;
}
function points(spec, W, H) {
  spec = norm(spec); const wo = windowOf(spec, W, H), P = resolveP(spec);
  let pts = genPoints(spec, P, W, H, wo, marginOf(spec, P, wo));
  if (pts.length > GENCAP) { const k = ceil(pts.length / GENCAP); pts = pts.filter((_, i) => i % k === 0); }
  return pts.map(p => { const o = { x: p.x, y: p.y }; if (p.rot != null) o.rot = p.rot; if (p.s != null) o.s = p.s; if (p.bg) o.bg = true; return o; });
}

/* ---------- marks (style shapes): polygons, extent, fit ---------- */
function markPoly(st) { // flat polygon at rotation 0, size = circumscribed diameter
  const D = +st.size > 0 ? +st.size : 10, R = D / 2, o = [];
  if (st.shape === 'rrect') return rrectPoly(D, D, D * 0.2);
  if (st.shape === 'slot') return rrectPoly(D, D / 2, D / 4);
  if (st.shape === 'hex') { for (let k = 0; k < 6; k++) o.push(R * cos(PI / 2 + k * PI / 3), R * sin(PI / 2 + k * PI / 3)); return o; }
  if (st.shape === 'star') { for (let k = 0; k < 10; k++) { const r = k & 1 ? R * 0.5 : R, a = PI / 2 + k * PI / 5; o.push(r * cos(a), r * sin(a)); } return o; }
  for (let k = 0; k < 48; k++) o.push(R * cos(TAU * k / 48), R * sin(TAU * k / 48));
  return o;
}
function markExtent(st) { const P = markPoly(st); let m = 0; for (let i = 0; i < P.length; i += 2) m = max(m, hypot(P[i], P[i + 1])); return m; }
function markFits(wo, W, H, MP, x, y, rot) { // whole mark inside the canvas (no boundary) or inside the boundary (Complete Area)
  const c = cos(rot * DEG), s = sin(rot * DEG), hw = W / 2, hh = H / 2;
  for (let i = 0; i < MP.length; i += 2) {
    const X = x + MP[i] * c - MP[i + 1] * s, Y = y + MP[i] * s + MP[i + 1] * c;
    if (wo.none) { if (abs(X) > hw + 1e-9 || abs(Y) > hh + 1e-9) return false; }
    else if (wo.custom ? !pointInPoly(wo.custom, X, Y) : outsideDist(wo.win, X, Y) > 1e-9) return false;
  }
  return true;
}

/* ---------- cells ---------- */
function adjacency(fs, cx, cy, rad) { // neighbours = cells sharing >= 2 boundary vertices (handles T-junctions of brick style tilings)
  const n = fs.length, g = new Map(); let mr = 0; for (const r of rad) mr = max(mr, r);
  const cs = max(2 * mr, 1e-3), key = (a, b) => a + ',' + b, nbs = new Array(n);
  for (let i = 0; i < n; i++) { const k = key(floor(cx[i] / cs), floor(cy[i] / cs)); if (g.has(k)) g.get(k).push(i); else g.set(k, [i]); nbs[i] = []; }
  const onEdge = (px, py, F) => { const m = F.length >> 1; for (let i = 0; i < m; i++) { const ax = F[2 * i], ay = F[2 * i + 1], j = (i + 1) % m, dx = F[2 * j] - ax, dy = F[2 * j + 1] - ay, l2 = dx * dx + dy * dy; if (l2 < 1e-12) continue; const u = clamp01(((px - ax) * dx + (py - ay) * dy) / l2); if (hypot(px - ax - u * dx, py - ay - u * dy) < 2e-3) return true; } return false; };
  const cnt = (A, B) => { let k = 0; for (let i = 0; i < A.length; i += 2) if (onEdge(A[i], A[i + 1], B)) k++; return k; };
  for (let i = 0; i < n; i++) {
    const gx = floor(cx[i] / cs), gy = floor(cy[i] / cs);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = g.get(key(gx + a, gy + b)); if (l) for (const q of l) if (q > i && hypot(cx[q] - cx[i], cy[q] - cy[i]) < rad[i] + rad[q] + 0.01 && (cnt(fs[i], fs[q]) >= 2 || cnt(fs[q], fs[i]) >= 2)) { nbs[i].push(q); nbs[q].push(i); } }
  }
  return nbs;
}
const cellCache = new Map();
function cells(spec, W, H) {
  spec = norm(spec);
  const key = JSON.stringify([spec.mode, spec.seed, spec.p, spec.boundary, spec.boundary.method === 'center' ? 0 : spec.style, W, H]);
  const hit = cellCache.get(key); if (hit) return hit;
  const wo = windowOf(spec, W, H), P = resolveP(spec), defs = MODE[spec.mode].params, m = marginOf(spec, P, wo);
  let pts = genPoints(spec, P, W, H, wo, m), clamped = false;
  for (let it = 0; it < 10 && pts.length > MAXC; it++) { // thin density deterministically: scale spacing / count params
    clamped = true; const f = sqrt(pts.length / (MAXC * 0.9)) * 1.01;
    for (const d of defs) { if (d.sp) P[d.k] *= f; else if (d.cn) P[d.k] = max(1, floor(P[d.k] / (f * f))); }
    pts = genPoints(spec, P, W, H, wo, m);
  }
  if (pts.length > MAXC) { clamped = true; const k = pts.length / MAXC; const q = []; for (let i = 0; i < MAXC; i++) q.push(pts[floor(i * k)]); pts = q; }
  let vor = null; // Rule 1: an edge sliver (a seeded cell on the edge, too thin to print) gives up its seed, so its neighbours grow into its place instead of leaving a gap
  const onEdge = F => { for (let i = 0; i < F.length; i += 2) if (outsideDist(wo.win, F[i], F[i + 1]) > -1e-6) return true; return false; };
  if (!TIL[spec.mode]) for (let pass = 0; pass < 2; pass++) {
    const v = voronoi(pts.map(p => p.x), pts.map(p => p.y), wo.win);
    if (!pass) { // only where the design's own cells are printable: a design denser than that keeps its edge as it is
      const r = []; for (const F of v.polys) if (F && F.length >= 6 && !onEdge(F)) r.push(inrF(F)); r.sort((a, b) => a - b);
      if (!r.length || r[r.length >> 1] < 3) { vor = v; break; }
    }
    const keep = pts.filter((p, i) => { const F = v.polys[i]; return !F || F.length < 6 || areaCentroid(F)[2] <= 0.05 || !onEdge(F) || inrF(F) >= 2.6; });
    if (keep.length === pts.length || !keep.length) { vor = v; break; } pts = keep;
  }
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), half = min(W, H) / 2, til = !!TIL[spec.mode], out = [];
  let polys, nbs;
  if (til) polys = pts.map(p => p.f); else { const v = vor || voronoi(xs, ys, wo.win); polys = v.polys; nbs = v.nbs; }
  const MP = wo.method === 'area' && !wo.none && !til ? markPoly(spec.style) : null, remap = new Int32Array(pts.length).fill(-1), fl = [];
  for (let i = 0; i < pts.length; i++) {
    const F = polys[i]; if (!F || F.length < 6) continue;
    const [cx, cy, ar] = areaCentroid(F); if (!(ar > 0.05)) continue;
    if (wo.custom && !pointInPoly(wo.custom, cx, cy)) continue;
    if (MP && !markFits(wo, W, H, MP, pts[i].x, pts[i].y, (+spec.style.rot || 0) + (pts[i].rot || 0))) continue;
    const poly = []; for (let k = 0; k < F.length; k += 2) poly.push([F[k], F[k + 1]]);
    remap[i] = out.length; fl.push(F);
    const cell = { x: cx, y: cy, poly, r: hypot(cx, cy) / half, a: atan2(cy, cx), i: out.length, px: pts[i].ox != null ? pts[i].ox : xs[i], py: pts[i].oy != null ? pts[i].oy : ys[i], nb: til ? [] : nbs[i], area: ar };
    if (pts[i].rot != null) cell.rot = pts[i].rot;
    if (pts[i].bg) cell.bg = true;
    out.push(cell);
  }
  if (til) {
    const rad = out.map(c => { let r = 0; for (const q of c.poly) r = max(r, hypot(q[0] - c.x, q[1] - c.y)); return r; }), nb = adjacency(fl, out.map(c => c.x), out.map(c => c.y), rad);
    out.forEach((c, i) => { c.nb = nb[i]; });
  } else for (const cl of out) cl.nb = cl.nb.map(q => remap[q]).filter(q => q >= 0);
  out.clamped = clamped;
  if (cellCache.size > 6) cellCache.clear();
  cellCache.set(key, out);
  return out;
}

/* ---------- fields ---------- */
function fall(type, s) {
  if (s <= 0) return 0;
  if (type === 'sharp') return smooth(s / 0.12);
  if (type === 'smooth') return smooth(s);
  return clamp01(s); // 'linear' (default, the SolidVents law)
}
function targetOf(spec, t) { const s = spec.targets && spec.targets[t]; return s ? Object.assign(defT(t), s, { ctl: Array.isArray(s.ctl) ? s.ctl : [] }) : defT(t); }
function radiusOf(T, c, W, H) { // own radius (default 0.25 x min(W,H)); with unifyRange every controller shares T.range, else the radius of ctl[sel]
  if (T.unifyRange && T.ctl.length) { if (T.range > 0) return +T.range; const q = T.ctl[clampv(T.sel | 0, 0, T.ctl.length - 1)]; if (q && q.r > 0) return +q.r; }
  return c.r > 0 ? +c.r : 0.25 * min(W || 300, H || 300);
}
/* Controller law (SolidVents section 5): t = min(d/R,1); value = base + (v - base) * falloff(1 - t). base = T.base (default 0, the far-field
   value). With base 0 this is the Angle law v*(1-t); with base 1 it is exactly the Size law v + (1-v)*t. Overlapping controllers: the one with the
   smaller d/R wins outright (no blending), ties go to the earlier controller. */
function fieldCore(spec, T, target, x, y, W, H, quiet) {
  if (T.on === false) return 0;
  const bs = isFinite(+T.base) ? clamp01(+T.base) : 0, uv = T.unifyValue !== false && isFinite(+T.value) && T.value !== null && T.value !== '';
  let bt = Infinity, win = null, wd = 0, wL = null, wR = 1;
  for (const c of T.ctl) {
    const R = radiusOf(T, c, W, H), L = c.kind === 'point' ? null : ctlLine(c); let d;
    if (!L || L.p.length === 1) { const p = (c.pts && c.pts[0]) || [0, 0]; d = hypot(x - p[0], y - p[1]); } else d = lineDist(L, x, y)[0];
    const t = min(d / R, 1);
    if (t < bt) { bt = t; win = c; wd = d; wL = L; wR = R; }
  }
  let v = bs;
  if (win && bt < 1) {
    let val = uv ? +T.value : (win.v == null ? 1 : +win.v);
    if (T.mode === 'range' && win.v2 != null) { const tt = wL && wL.p.length > 1 ? lineDist(wL, x, y)[1] : wd / wR; val = lerpv(val, +win.v2, clamp01(tt)); }
    v = bs + (val - bs) * fall(win.falloff, 1 - bt);
  }
  const nz = clampv(+T.noise || 0, 0, 2);
  if (nz > 0 && !quiet) { // Size noise law: value x (1 + N*u), u ~ U(-0.5,0.5) per mark (hash of the position); with no controller: N*U(0,1)
    const u = hash2(round(x * 10), round(y * 10), (spec.seed | 0) * 13 + TN.indexOf(target) * 977 + 5) - 0.5;
    v = T.ctl.length ? v * (1 + nz * u) : nz * (u + 0.5);
  }
  return clamp01(v);
}
function field(spec, target, x, y, W, H) { return fieldCore(spec, targetOf(spec, target), target, x, y, W, H, false); }
function gradient(spec, target, x, y, W, H) { // of the noise-free field, so tilt directions stay smooth
  const T = targetOf(spec, target), e = max(1, 0.004 * max(W || 300, H || 300)), f = (a, b) => fieldCore(spec, T, target, a, b, W, H, true);
  return [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)];
}

/* ---------- sample ---------- */
const sampleCache = [];
function sample(spec, W, H) {
  spec = norm(spec);
  const key = JSON.stringify([spec, W, H]), hit = sampleCache.find(e => e.key === key); if (hit) return hit.val;
  const cs = cells(spec, W, H), n = cs.length, Th = spec.targets.height, Ta = spec.targets.angle, Tf = spec.targets.fluidity, Tv = spec.targets.variation;
  const h = new Float64Array(n), tx = new Float64Array(n), ty = new Float64Array(n), fl = new Float64Array(n), vr = new Float64Array(n), sd = spec.seed | 0;
  for (let i = 0; i < n; i++) {
    const c = cs[i];
    h[i] = lerpv(Th.min, Th.max, field(spec, 'height', c.x, c.y, W, H));
    const amp = lerpv(Ta.min, Ta.max, field(spec, 'angle', c.x, c.y, W, H)), slope = Math.tan(clampv(amp, 0, 80) * DEG);
    let dx = 0, dy = 0;
    if (slope > 0) {
      let g = gradient(spec, 'angle', c.x, c.y, W, H), gl = hypot(g[0], g[1]);
      if (!(gl > 1e-6)) { g = gradient(spec, 'height', c.x, c.y, W, H); gl = hypot(g[0], g[1]); }
      if (gl > 1e-6) { dx = -g[0] / gl; dy = -g[1] / gl; } else { const rl = hypot(c.x, c.y); if (rl > 1e-9) { dx = c.x / rl; dy = c.y / rl; } }
    }
    tx[i] = dx * slope; ty[i] = dy * slope;
    fl[i] = clamp01(lerpv(Tf.min, Tf.max, field(spec, 'fluidity', c.x, c.y, W, H)));
    vr[i] = clamp01(lerpv(Tv.min, Tv.max, field(spec, 'variation', c.x, c.y, W, H)));
  }
  const th = Tf.on !== false || Tf.min > 0;
  if (th) for (let it = 0; it < 8; it++) {
    const h2 = h.slice(), x2 = tx.slice(), y2 = ty.slice();
    for (let i = 0; i < n; i++) {
      const nb = cs[i].nb; if (!nb.length || fl[i] <= 0) continue;
      let sh = 0, sx = 0, sy = 0; for (const q of nb) { sh += h[q]; sx += tx[q]; sy += ty[q]; }
      const w = fl[i] * 0.6 / nb.length;
      h2[i] = h[i] + (sh - h[i] * nb.length) * w; x2[i] = tx[i] + (sx - tx[i] * nb.length) * w; y2[i] = ty[i] + (sy - ty[i] * nb.length) * w;
    }
    h.set(h2); tx.set(x2); ty.set(y2);
  }
  const res = new Array(n);
  for (let i = 0; i < n; i++) {
    const c = cs[i], u1 = hash2(round(c.x * 10), round(c.y * 10), sd + 1) * 2 - 1, u2 = hash2(round(c.x * 10), round(c.y * 10), sd + 2) * 2 - 1, u3 = hash2(round(c.x * 10), round(c.y * 10), sd + 3) * 2 - 1;
    const hh = clamp01(h[i] + vr[i] * u1 * 0.3), ax = tx[i] + vr[i] * u2 * 0.15, ay = ty[i] + vr[i] * u3 * 0.15;
    res[i] = { h: hh, tilt: [ax, ay], ang: Math.atan(hypot(ax, ay)) / DEG, fl: fl[i], vr: vr[i] };
  }
  const grid = new Map(); for (let i = 0; i < n; i++) grid.set(round(cs[i].x * 100) + ',' + round(cs[i].y * 100), i);
  const val = {
    cells: cs, values: res,
    at(cell) { // by .i when present (trimmed cells move their centroid, so only px/py are compared), else by position
      if (cell && cell.i != null && cs[cell.i] && (cell.px == null || (abs(cs[cell.i].px - cell.px) < 1e-3 && abs(cs[cell.i].py - cell.py) < 1e-3))) return res[cell.i];
      const j = grid.get(round(cell.x * 100) + ',' + round(cell.y * 100)); if (j != null) return res[j];
      let b = 0, bd = Infinity; for (let i = 0; i < n; i++) { const d = hypot(cs[i].x - cell.x, cs[i].y - cell.y); if (d < bd) { bd = d; b = i; } }
      return res[b];
    }
  };
  sampleCache.push({ key, val }); if (sampleCache.length > 3) sampleCache.shift();
  return val;
}

/* ---------- stats ---------- */
function inFlat(F, x, y) { let ins = false; const n = F.length >> 1; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = F[2 * i], yi = F[2 * i + 1], xj = F[2 * j], yj = F[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; }
/* Points = marks that survive the boundary rule (none: the whole mark inside the canvas; else the method). Hole ratio = union area of those marks inside
   the reference region (canvas or boundary) / its area, percent with one decimal. Background filler cells (bg) are not marks. */
function stats(spec, W, H) {
  spec = norm(spec); const cs = cells(spec, W, H), wo = windowOf(spec, W, H), MP = markPoly(spec.style), ex = markExtent(spec.style), R = (+spec.style.size > 0 ? +spec.style.size : 10) / 2;
  const circ = !(spec.style.shape === 'rrect' || spec.style.shape === 'hex' || spec.style.shape === 'star' || spec.style.shape === 'slot'), marks = [], til = !!TIL[spec.mode];
  for (const c of cs) {
    if (c.bg) continue;
    const x = til ? c.x : c.px, y = til ? c.y : c.py, rot = (+spec.style.rot || 0) + (c.rot || 0);
    if (wo.none && !markFits(wo, W, H, MP, x, y, rot)) continue;
    marks.push([x, y, rot]);
  }
  let x0 = -W / 2, y0 = -H / 2, x1 = W / 2, y1 = H / 2, refA = W * H;
  if (!wo.none) {
    x0 = Infinity; y0 = Infinity; x1 = -Infinity; y1 = -Infinity;
    for (let i = 0; i < wo.win.length; i += 2) { x0 = min(x0, wo.win[i]); x1 = max(x1, wo.win[i]); y0 = min(y0, wo.win[i + 1]); y1 = max(y1, wo.win[i + 1]); }
    refA = wo.custom ? abs(areaCentroid(wo.custom.reduce((a, p) => a.concat(p), []))[2]) : areaCentroid(wo.win)[2];
  }
  if (spec.mode === 'cracks' || spec.mode === 'flow') { // the marks are the cells themselves: crack stones inset by half the crack width, flow lines = a band of Line Width on each strip
    const P = resolveP(spec), hw2 = P.width / 2, a = (P.rotation || 0) * DEG, nx = -sin(a), ny = cos(a); let pts = 0, ar = 0;
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < wo.win.length; i += 2) { const d = nx * wo.win[i] + ny * wo.win[i + 1]; lo = min(lo, d); hi = max(hi, d); }
    for (const c of cs) {
      let F = []; for (const q of c.poly) F.push(q[0], q[1]);
      if (spec.mode === 'flow') { const d = nx * c.px + ny * c.py; if (d < lo - 1e-7 || d > hi + 1e-7) continue; } // only lines whose centre line crosses the canvas
      if (spec.mode === 'cracks') { const n = F.length >> 1, G0 = F; for (let i = 0; i < n && F.length; i++) { const ax = G0[2 * i], ay = G0[2 * i + 1], j = (i + 1) % n, ex2 = G0[2 * j] - ax, ey2 = G0[2 * j + 1] - ay, l = hypot(ex2, ey2) || 1, ux = ey2 / l, uy = -ex2 / l; F = clipHP(F, ux, uy, ux * ax + uy * ay - hw2); } }
      else { F = clipHP(F, nx, ny, nx * c.px + ny * c.py + hw2); F = clipHP(F, -nx, -ny, -(nx * c.px + ny * c.py) + hw2); }
      const q = F.length >= 6 ? areaCentroid(F)[2] : 0; if (q > 1e-6) { pts++; ar += q; }
    }
    return { points: pts, holeRatio: round(min(100, ar / refA * 100) * 10) / 10 };
  }
  if (!marks.length || !(refA > 0)) return { points: marks.length, holeRatio: 0 };
  const px = clampv(sqrt(refA / 300000), 0.2, 5), gw = ceil((x1 - x0) / px), gh = ceil((y1 - y0) / px), ras = new Uint8Array(gw * gh);
  for (const m of marks) {
    const c = cos(-m[2] * DEG), s = sin(-m[2] * DEG), ix0 = max(0, floor((m[0] - ex - x0) / px)), ix1 = min(gw - 1, ceil((m[0] + ex - x0) / px)), iy0 = max(0, floor((m[1] - ex - y0) / px)), iy1 = min(gh - 1, ceil((m[1] + ex - y0) / px));
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      const dx = x0 + (ix + 0.5) * px - m[0], dy = y0 + (iy + 0.5) * px - m[1];
      if (circ ? dx * dx + dy * dy <= R * R : inFlat(MP, dx * c - dy * s, dx * s + dy * c)) ras[iy * gw + ix] = 1;
    }
  }
  let cnt = 0;
  for (let iy = 0; iy < gh; iy++) for (let ix = 0; ix < gw; ix++) if (ras[iy * gw + ix]) { const X = x0 + (ix + 0.5) * px, Y = y0 + (iy + 0.5) * px; if (wo.none || (wo.custom ? pointInPoly(wo.custom, X, Y) : outsideDist(wo.win, X, Y) <= 0)) cnt++; }
  return { points: marks.length, holeRatio: round(min(100, cnt * px * px / refA * 100) * 10) / 10 };
}

/* ---------- script / parse ---------- */
const PERF_SHAPE = { circle: ['circle'], rrect: ['cell'], hex: ['poly', 6], star: ['star', 5], slot: ['cell'] };
function script(spec, base, add) {
  spec = norm(spec); const js = JSON.stringify(spec), title = '// Pattern design: ' + MODE[spec.mode].label + '. Edit it in the Pattern panel; the line below stores the design.';
  const ps = PERF_SHAPE[spec.style.shape] || PERF_SHAPE.circle, u = spec.underside, st = spec.style;
  // Rule 2 (no sharp corners on organic designs): every footprint of an Organic mode is rounded by 2.5 mm; every other mode by 0.8 mm (the narrowest
  // printable line), which blunts slivers (Cracks, Polar bricks) and leaves right angles crisp
  const rr = ', round: ' + (MODE[spec.mode].group === 'Organic' ? 2.5 : 0.8);
  const mk = u.holes
    ? 'perf(c, { h: base + rise * s.h, shape: ' + JSON.stringify(ps[0]) + (ps[1] ? ', n: ' + ps[1] : '') + ', size: ' + (+st.size || 10) + ', rot: ' + (+st.rot || 0) + ', gap' + rr + ', web: ' + (+u.web || 1.2) + ', minHole: ' + (+u.minHole || 2) + ', group: bands(s.h, colours) });'
    : 'block(c, { h: base + rise * s.h, top, gap' + rr + ', tilt: s.tilt, group: bands(s.h, colours) });';
  // the pattern block runs from `const pspec =` to the `// @pattern end` line; a pattern added to a design (taken) leaves out the cells the design's pieces cover
  const tail = taken => 'const pspec = Object.assign(' + js + ', { seed: pseed });\n' +
    'const pfield = PG.sample(pspec, width, height);\n' +
    '// Rule 1 (fill the board): the Boundary only decides where the marks go; cells outside it stay as plain base blocks, so the whole board outline is covered.\n' +
    'const pin = PG.inBoundary(pspec, width, height);\n' +
    (taken ? '// the design above keeps its pieces: pattern cells that would overlap one are left out\nconst ptaken = PG.taken();\n' +
      '// ... and takes the pattern inside the Boundary: each piece keeps pkeep % of its height where the pattern is low, all of it where high; colour groups follow it\nPG.drive(pin, pfield, pkeep, colours);\n' : '') +
    'for (const c of PG.cellsFor(PG.fillSpec(pspec), width, height)) {\n' + (taken ? '  if (ptaken(c)) continue;\n' : '') +
    '  if (!pin(c)) { block(c, { h: base, top, gap' + rr + ', group: bands(0, colours) }); continue; }\n  const s = pfield.at(c);\n  ' + mk + '\n}\n' + (taken ? '}\n' : '') + '// @pattern end\n';
  // Regenerating from an existing pattern script: keep every line above the pattern block (slider lines, the design it was added to) and every line
  // after it (work added later), rewrite only the stored design and the block. Scripts saved before the end line end the block at its closing brace.
  if (typeof base === 'string' && /^[ \t]*\/\/[ \t]*@pattern[ \t]/m.test(base) && /^const pspec = /m.test(base)) {
    const i = base.search(/^const pspec = /m), blk = base.slice(i), e = /^\/\/[ \t]*@pattern end[^\n]*\n?/m.exec(blk) || /^}[ \t]*\n?/m.exec(blk);
    const head = base.slice(0, i)
      .replace(/^[ \t]*\/\/[ \t]*@pattern[ \t].*$/m, () => '// @pattern ' + js)
      .replace(/^\/\/ Pattern design:.*$/m, () => title)
      .replace(/^(let[ \t]+pseed[ \t]*=[ \t]*)-?\d+/m, (m0, p1) => p1 + spec.seed);
    return head + tail(/^const ptaken = PG\.taken\(\)/m.test(blk)) + (e ? blk.slice(e.index + e[0].length) : '');
  }
  const b = (base && typeof base === 'object') ? base : {}, v = (k, d) => b[k] != null ? b[k] : d;
  const G = [['Board', [['width', 'let width  = ' + v('width', 300) + ';  // [200:10:1200] Artwork width (mm)'], ['height', 'let height = ' + v('height', 300) + ';  // [200:10:1200] Artwork height (mm)']]],
    ['Blocks', [['gap', 'let gap    = ' + v('gap', 1) + ';    // [0:0.1:4] Block gap (mm)'], ['base', 'let base   = ' + v('base', 8) + ';    // [2:1:60] Rim / base height (mm)'],
      ['rise', 'let rise   = ' + v('rise', 60) + ';   // [0:1:160] Height range (mm)'], ['top', 'let top    = ' + v('top', 0.85) + '; // [0:0.05:1] Top size (0 = pyramid, 1 = prism)']]],
    ['Colour', [['colours', 'let colours = ' + v('colours', 4) + ';   // [1:1:6] Colour groups']]], ['Pattern', [['pseed', 'let pseed  = ' + spec.seed + ';    // [1:1:999] Pattern seed'], ['pkeep', 'let pkeep  = 60;   // [0:5:100] Design height kept where the pattern is low (%)']]]];
  const sliders = skip => G.map(g => { const l = g[1].filter(q => !skip(q[0])); return l.length ? '/* [' + g[0] + '] */\n' + l.map(q => q[1] + '\n').join('') : ''; }).join('');
  // Adding a pattern to a design (add = its script): the design stays byte for byte, the pattern block goes after it and declares only the sliders the design lacks
  if (typeof add === 'string') {
    const has = k => new RegExp('^[ \\t]*(?:let|const|var)[ \\t]+' + k + '\\b', 'm').test(add);
    return add.replace(/\s*$/, '\n\n') + title + '\n// @pattern ' + js + '\n' + sliders(has) + '{ // the pattern block has its own scope, so its names (pin, pfield, ...) never clash with the design\'s\n' + tail(true);
  }
  const header = typeof base === 'string' ? base.replace(/\s*$/, '\n') + sliders(k => k === 'width' || k === 'height' || k === 'pkeep') : sliders(k => k === 'pkeep'); // pkeep only drives a design
  return title + '\n// @pattern ' + js + '\n' + header + tail(false);
}
function parse(text) {
  if (typeof text !== 'string') return null;
  const m = /^[ \t]*\/\/[ \t]*@pattern[ \t]+(\{.*\})[ \t]*$/m.exec(text); if (!m) return null;
  let o; try { o = JSON.parse(m[1]); } catch (e) { return null; }
  if (!o || typeof o !== 'object' || o.v !== 1 || !MODE[o.mode]) return null;
  const s = /^[ \t]*let[ \t]+pseed[ \t]*=[ \t]*(-?\d+)/m.exec(text); // the Pattern seed slider wins over the stored seed
  if (s) o.seed = +s[1];
  return norm(o);
}

return {
  version: 1, MAXCELLS: MAXC, MODES, defaults, points, cells, field, gradient, sample, stats, script, parse,
  // Rule 1: decides which cells carry the design (the rest stay plain base blocks). Takes (x, y), or a cell: then the Boundary method decides,
  // the same way in the 3D script and the 2D editor. center: the seed (tile centre) is inside; area: the whole mark (whole tile) is inside; clip: any of it reaches inside.
  inBoundary: (spec, W, H) => {
    spec = norm(spec); const wo = windowOf(spec, W, H), til = !!TIL[spec.mode], MP = markPoly(spec.style), ex = markExtent(spec.style);
    const inP = (x, y, m) => wo.custom ? pointInPoly(wo.custom, x, y) : outsideDist(wo.win, x, y) <= (m || 0);
    return (a, b) => {
      if (wo.none) return true;
      if (typeof a !== 'object') return inP(a, b);
      const x = til || a.px == null ? a.x : a.px, y = til || a.py == null ? a.y : a.py, poly = a.poly || [];
      if (wo.method === 'area') return til ? poly.every(q => inP(q[0], q[1])) : markFits(wo, W, H, MP, x, y, (+spec.style.rot || 0) + (a.rot || 0));
      if (wo.method === 'clip') return til ? inP(x, y) || poly.some(q => inP(q[0], q[1])) : inP(x, y, wo.custom ? 0 : ex);
      return inP(x, y);
    };
  },
  fillSpec: spec => Object.assign({}, norm(spec), { boundary: { type: 'none', method: 'center', scale: 1, offset: 0, offx: 0, offy: 0 } }), // same cells, no window: they always fill the canvas
  cellsFor: (spec, W, H) => cells(spec, W, H), // the integrator replaces this inside the Generator (wraps each poly with __cell)
  util: { norm, noise: (x, y, s) => vnoise(x, y, s), fbm, mulberry32, crPoly, voronoi }
};
})();

/* TEST STUB of the PG API (contract subset). Not the engine; only lets the panel render without engine.js. */
const PG = (function () {
  const T = (min, max) => ({ on: false, min: min, max: max, noise: 0, ctl: [], mode: 'value' });
  const MODES = [
    { id: 'array', label: 'Array', group: 'Classic', params: [
      { k: 'sx', label: 'X Spacing', min: 8, max: 80, step: 1, def: 24, unit: 'mm' },
      { k: 'sy', label: 'Y Spacing', min: 8, max: 80, step: 1, def: 24, unit: 'mm' },
      { k: 'arr', label: 'Arrangement', type: 'select', def: 'grid', options: [['grid', 'Grid'], ['diamond', 'Diamond']] },
      { k: 'rot', label: 'Rotation', min: 0, max: 90, step: 1, def: 0, unit: 'deg' }] },
    { id: 'random', label: 'Random', group: 'Organic', params: [
      { k: 'n', label: 'Count', min: 10, max: 600, step: 1, def: 150 }] },
    { id: 'spiral', label: 'Spiral', group: 'Radial', params: [
      { k: 'n', label: 'Count', min: 10, max: 800, step: 1, def: 300 },
      { k: 'turns', label: 'Turns', min: 1, max: 20, step: 0.5, def: 8 }] },
    { id: 'concentric', label: 'Concentric', group: 'Radial', params: [
      { k: 'ring', label: 'Ring gap', min: 8, max: 60, step: 1, def: 20, unit: 'mm' }] },
  ];
  function defaults(mode) {
    const m = MODES.filter(x => x.id === (mode || 'array'))[0] || MODES[0];
    const p = {}; m.params.forEach(q => { p[q.k] = q.def; });
    return { v: 1, seed: 1, mode: m.id, p: p, boundary: { type: 'none' },
      style: { shape: 'circle', size: 10, rot: 0 }, underside: { holes: true, web: 2, minHole: 1.5 },
      targets: { height: Object.assign(T(0, 1), { on: true }), angle: T(0, 35), fluidity: T(0, 1), variation: T(0, 1) } };
  }
  function rnd(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
  function inside(spec, x, y, W, H) {
    const b = spec.boundary || {};
    if (b.type === 'circle') return x * x + y * y <= Math.pow(b.r || Math.min(W, H) / 2, 2);
    if (b.type === 'custom' && b.pts && b.pts.length > 2) {
      let c = false; const P = b.pts;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++)
        if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
      return c;
    }
    return true;
  }
  function points(spec, W, H) {
    const p = spec.p, out = [], r = rnd(spec.seed);
    if (spec.mode === 'random') for (let i = 0; i < p.n; i++) out.push({ x: (r() - .5) * W, y: (r() - .5) * H });
    else if (spec.mode === 'spiral') for (let i = 0; i < p.n; i++) { const t = i / p.n, a = t * p.turns * 6.283, rr = t * Math.min(W, H) / 2; out.push({ x: rr * Math.cos(a), y: rr * Math.sin(a) }); }
    else if (spec.mode === 'concentric') for (let rr = p.ring; rr < Math.max(W, H) / 2; rr += p.ring) { const n = Math.max(6, Math.round(6.283 * rr / p.ring)); for (let i = 0; i < n; i++) out.push({ x: rr * Math.cos(i / n * 6.283), y: rr * Math.sin(i / n * 6.283) }); }
    else for (let y = -H / 2 + p.sy / 2, k = 0; y < H / 2; y += p.sy, k++) for (let x = -W / 2 + p.sx / 2 + (p.arr === 'diamond' && k % 2 ? p.sx / 2 : 0); x < W / 2; x += p.sx) out.push({ x: x, y: y });
    return out.filter(q => Math.abs(q.x) <= W / 2 && Math.abs(q.y) <= H / 2 && inside(spec, q.x, q.y, W, H));
  }
  function cells(spec, W, H) {
    const pts = points(spec, W, H), a = pts.length ? Math.sqrt(W * H / pts.length) * .9 : 10;
    return pts.map(q => ({ x: q.x, y: q.y, poly: [[q.x - a / 2, q.y - a / 2], [q.x + a / 2, q.y - a / 2], [q.x + a / 2, q.y + a / 2], [q.x - a / 2, q.y + a / 2]], r: 0, a: 0 }));
  }
  function dist(c, x, y) {
    const P = c.pts;
    if (c.kind === 'point') return Math.hypot(x - P[0][0], y - P[0][1]);
    let d = 1e9;
    for (let i = 0; i < P.length - 1; i++) {
      const ax = P[i][0], ay = P[i][1], bx = P[i + 1][0], by = P[i + 1][1], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return d;
  }
  function field(spec, target, x, y) {
    const t = spec.targets[target]; let best = 0, val = .5;
    t.ctl.forEach(c => { const w = Math.exp(-Math.pow(dist(c, x, y) / (c.r || 100), 2)); if (w > best) { best = w; val = .5 + (c.v - .5) * w; } });
    return Math.max(0, Math.min(1, val + t.noise * (Math.sin(x * .13 + spec.seed) * Math.cos(y * .17) * .5)));
  }
  function stats(spec, W, H) {
    const n = points(spec, W, H).length;
    return { points: n, holeRatio: Math.round(Math.min(1, n * Math.PI * Math.pow(spec.style.size / 2, 2) / (W * H)) * 1000) / 10 };
  }
  function script(spec) { return '// @pattern ' + JSON.stringify(spec) + '\n// stub block loop\n'; }
  function parse(txt) {
    const m = /^\/\/ @pattern (.*)$/m.exec(txt || '');
    if (!m) return null;
    try { return JSON.parse(m[1]); } catch (e) { return null; }
  }
  return { defaults, MODES, points, cells, field, stats, script, parse };
})();

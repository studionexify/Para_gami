// Node test for src/pattern/engine.js (no browser). Run: node paragami-2-0/tests/test_pattern_engine.cjs
const fs = require('fs'), path = require('path'), assert = require('assert');
const file = path.join(__dirname, '..', 'src', 'pattern', 'engine.js');
const text = fs.readFileSync(file, 'utf8');
let fails = 0, passes = 0;
function t(name, fn) { try { fn(); passes++; } catch (e) { fails++; console.log('FAIL ' + name + '\n  ' + (e && e.message || e)); } }

// 1. source rules: ES2019, no banned APIs
t('source has no banned syntax or APIs', () => {
  assert(!/\?\.(?!\d)/.test(text), 'optional chaining');
  assert(!/\?\?/.test(text), 'nullish coalescing');
  for (const re of [/^\s*export\b/m, /\brequire\s*\(/, /Math\.random/, /\bDate\b/, /\bwindow\b/, /\bdocument\b/, /\bimport\s*\(/, /\bperformance\b/])
    assert(!re.test(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), String(re));
});

// 2. load inside a Generator-like strict sandbox where Math names are globals (a top-level redeclaration would throw)
const MATHN = ['clamp', 'lerp', 'hypot', 'PI', 'TAU', 'sin', 'cos', 'min', 'max', 'floor', 'ceil', 'abs', 'sqrt', 'atan2', 'round', 'pow', 'exp', 'log', 'fract', 'smoothstep', 'noise', 'fbm', 'seed', 'random', 'bands', 'block', 'perf', 'grid', '__cell', 'width', 'height', 'N', 'S', 'P', 'R', 'W', 'H', 'MODES', 'GEN', 'mode', 'field', 'sample', 'cells', 'points', 'script', 'parse'];
let PG;
t('loads in strict sandbox with Math globals', () => {
  PG = new Function(...MATHN, "'use strict';\n" + text + '\n;return PG;')(...MATHN.map(() => 0));
  assert(PG && PG.MODES && PG.cells);
});
if (!PG) { console.log('cannot continue'); process.exit(1); }
t('also loads plainly', () => { assert(new Function(text + ';return PG;')().MODES.length === PG.MODES.length); });

const W = 500, H = 500;
const GROUPS = ['Classic', 'Organic', 'Geometric', 'Radial', 'Aperiodic', 'Tilings'];
const SV = ['random', 'array', 'path', 'spiral', 'concentric', 'fibonacci', 'cross', 'cracks', 'flow', 'free'];
t('modes: SolidVents set + >= 14 extras, groups valid, params well formed', () => {
  const ids = PG.MODES.map(m => m.id);
  for (const id of SV) assert(ids.includes(id), 'missing ' + id);
  assert(ids.length - SV.length >= 14, 'extras ' + (ids.length - SV.length));
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const m of PG.MODES) {
    assert(GROUPS.includes(m.group), m.id + ' group');
    for (const p of m.params) { assert(p.k && p.label && p.type, m.id + ' param'); if (p.type === 'number') assert(p.min <= p.def && p.def <= p.max, m.id + '.' + p.k + ' def in range'); }
  }
  for (const g of GROUPS) assert(PG.MODES.some(m => m.group === g), 'empty group ' + g);
});

function cross(P, i) { const a = P[i], b = P[(i + 1) % P.length], c = P[(i + 2) % P.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); }
function polyArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function checkCells(cs, label, areaTarget, tol) {
  assert(cs.length > 0, label + ' no cells');
  assert(cs.length <= 6000, label + ' >6000');
  let sum = 0;
  for (const c of cs) {
    assert(c.poly.length >= 3, label + ' degenerate'); const a = polyArea(c.poly); assert(a > 0, label + ' not CCW / zero area');
    for (let i = 0; i < c.poly.length; i++) assert(cross(c.poly, i) > -1e-6 * (1 + a), label + ' not convex');
    assert(isFinite(c.x) && isFinite(c.y) && isFinite(c.r) && isFinite(c.a), label + ' fields');
    sum += a;
  }
  if (areaTarget) assert(Math.abs(sum / areaTarget - 1) < tol, label + ' area ratio ' + (sum / areaTarget).toFixed(5));
}

const table = [];
for (const m of PG.MODES) {
  t('mode ' + m.id + ': defaults give convex cells tiling the board', () => {
    const spec = PG.defaults(m.id), pts = PG.points(spec, W, H), cs = PG.cells(spec, W, H);
    assert(pts.length > 0, 'points');
    checkCells(cs, m.id, W * H, 0.01);
    assert(cs.clamped !== true, 'default must not clamp');
    assert(cs.length >= 20, 'too few cells ' + cs.length);
    table.push([m.id, m.group, cs.length]);
  });
  t('mode ' + m.id + ': circle boundary area within 1% of the circle', () => {
    const spec = PG.defaults(m.id); spec.boundary = { type: 'circle', r: 200 };
    checkCells(PG.cells(spec, W, H), m.id + ' circle', Math.PI * 200 * 200, 0.01);
  });
  t('mode ' + m.id + ': deterministic per seed', () => {
    const a = PG.points(PG.defaults(m.id), W, H), b = PG.points(PG.defaults(m.id), W, H);
    assert.deepStrictEqual(a, b);
    const s2 = PG.defaults(m.id); s2.seed = 7; assert.deepStrictEqual(PG.points(s2, W, H), PG.points(s2, W, H));
  });
}
t('seed changes random-driven modes', () => {
  for (const id of ['random', 'poisson', 'voronoi', 'cracks', 'streams', 'blobs', 'turing']) {
    const a = PG.defaults(id), b = PG.defaults(id); b.seed = 2;
    assert.notDeepStrictEqual(PG.points(a, W, H), PG.points(b, W, H), id);
  }
});
t('array diamond 17 x 18 on 500 x 500 gives 391 points', () => assert.strictEqual(PG.points(PG.defaults('array'), W, H).length, 391));
t('array arrangements, spin and offsets', () => {
  const s = PG.defaults('array'); s.p.arrangement = 'square'; assert.strictEqual(PG.points(s, W, H).length, 29 * 27);
  s.p.arrangement = 'hex'; s.p.crossRowSpin = 30; s.p.spinBy = 'checker';
  const pts = PG.points(s, W, H); assert(pts.some(p => p.rot === 60) && pts.some(p => p.rot === 0));
  const sq = PG.defaults('array'); sq.p.arrangement = 'square'; sq.p.xSpacing = 50; sq.p.zSpacing = 50; sq.p.crossRowSpin = 20; sq.p.spinBy = 'row';
  const sp = PG.points(sq, W, H); assert(sp.every(p => Math.abs(p.rot - 20 * Math.round(p.y / 50)) < 1e-9), 'cumulative index x spin (centre row 0)');
  const hx = PG.defaults('array'); hx.p.arrangement = 'hex'; hx.p.xSpacing = 60; hx.p.zSpacing = 50;
  const hp = PG.points(hx, W, H).filter(p => Math.abs(p.y) < 1e-9).map(p => p.x).sort((a, b) => a - b); assert(Math.abs(hp[1] - hp[0] - 120) < 1e-9, 'hex: in-row pitch 2X');
  assert(PG.points(hx, W, H).some(p => Math.abs(p.y - 25) < 1e-9), 'hex: row pitch Z/2');
  s.p.gridOffsetX = 5; const q = PG.points(s, W, H); assert(Math.abs(q[0].x - pts[0].x) > 1e-6 || q.length !== pts.length);
});
t('structure checks: hex cells are hexagons, cairo are pentagons', () => {
  const hex = PG.cells(PG.defaults('hex'), 500, 500), six = hex.filter(c => c.poly.length === 6).length; assert(six > hex.length * 0.8, 'hex ' + six + '/' + hex.length);
  const ca = PG.cells(PG.defaults('cairo'), 500, 500), five = ca.filter(c => c.poly.length === 5).length; assert(five > ca.length * 0.8, 'cairo ' + five + '/' + ca.length);
});
t('neighbour lists are mostly symmetric and in range', () => {
  const cs = PG.cells(PG.defaults('voronoi'), W, H); let asym = 0, tot = 0;
  for (const c of cs) for (const q of c.nb) { assert(q >= 0 && q < cs.length); tot++; if (!cs[q].nb.includes(c.i)) asym++; }
  assert(asym < tot * 0.02, asym + '/' + tot);
});

// boundaries
t('rrect boundary area', () => {
  const s = PG.defaults('hex'); s.boundary = { type: 'rrect', radius: 60, w: 400, h: 300 };
  checkCells(PG.cells(s, W, H), 'rrect', 400 * 300 - (4 - Math.PI) * 60 * 60, 0.01);
});
t('custom boundary: cells inside bbox, centroids inside polygon', () => {
  const pts = [[-150, -120], [160, -100], [100, 140], [-20, 40], [-140, 150]], s = PG.defaults('poisson'); s.boundary = { type: 'custom', pts };
  const cs = PG.cells(s, W, H); assert(cs.length > 10);
  for (const c of cs) {
    for (const p of c.poly) assert(p[0] >= -150 - 1e-6 && p[0] <= 160 + 1e-6 && p[1] >= -120 - 1e-6 && p[1] <= 150 + 1e-6, 'outside bbox');
    let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > c.y) !== (pts[j][1] > c.y) && c.x < (pts[j][0] - pts[i][0]) * (c.y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) ins = !ins;
    assert(ins, 'centroid outside polygon');
  }
  checkCells(cs, 'custom');
});

// cap and clamp
t('cap: tiny spacing clamps to <= 6000 and flags .clamped', () => {
  for (const [id, key, v] of [['array', 'xSpacing', 4], ['hex', 'size', 6], ['fibonacci', 'density', 3], ['poisson', 'radius', 6], ['voronoi', 'size', 8]]) {
    const s = PG.defaults(id); s.p[key] = v; if (id === 'array') s.p.zSpacing = 4; if (id === 'fibonacci') s.p.n = 100000;
    const cs = PG.cells(s, 800, 800); assert(cs.length <= 6000, id + ' ' + cs.length); assert(cs.clamped === true, id + ' clamped flag ' + cs.length);
    assert(cs.length > 2000, id + ' thinned too far: ' + cs.length);
  }
});
t('performance: ~6000 points in < 300 ms', () => {
  const s = PG.defaults('fibonacci'); s.p.density = 3.8; s.p.n = 100000; s.seed = 99;
  const n = PG.points(s, W, H).length; assert(n > 5000 && n <= 6000, 'points ' + n);
  const t0 = process.hrtime.bigint(); const cs = PG.cells(s, W, H); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert(cs.length === n, 'cells ' + cs.length); assert(ms < 300, ms.toFixed(0) + ' ms'); console.log('  6000 cells in ' + ms.toFixed(0) + ' ms');
  const s2 = PG.defaults('poisson'); s2.p.radius = 6.6; s2.seed = 5; const t1 = process.hrtime.bigint(); const c2 = PG.cells(s2, W, H); const ms2 = Number(process.hrtime.bigint() - t1) / 1e6;
  assert(ms2 < 300, 'poisson ' + ms2.toFixed(0) + ' ms (' + c2.length + ' cells)');
});

// fields
const gridXY = []; for (let x = -240; x <= 240; x += 40) for (let y = -240; y <= 240; y += 40) gridXY.push([x, y]);
t('field() stays within 0..1 for every target, controller kind and noise', () => {
  const s = PG.defaults('array');
  for (const tg of ['height', 'angle', 'fluidity', 'variation']) s.targets[tg] = { on: true, min: 0, max: 1, noise: 0.8, mode: 'range', ctl: [
    { kind: 'point', pts: [[0, 0]], v: 1, v2: 0, r: 150, falloff: 'smooth' }, { kind: 'line', pts: [[-200, 0], [200, 50]], v: 0.7, v2: 1.4, r: 90, falloff: 'linear' },
    { kind: 'curve', pts: [[-200, -150], [0, 100], [200, -150]], v: 2, v2: -1, r: 120, falloff: 'sharp' }] };
  for (const tg of ['height', 'angle', 'fluidity', 'variation']) for (const [x, y] of gridXY) { const f = PG.field(s, tg, x, y, W, H); assert(f >= 0 && f <= 1 && isFinite(f), tg + ' ' + f); }
});
t('each controller kind responds (near > far) for every falloff', () => {
  for (const falloff of ['smooth', 'linear', 'sharp']) {
    const mk = c => { const s = PG.defaults('array'); s.targets.height = { on: true, min: 0, max: 1, noise: 0, mode: 'value', ctl: [Object.assign({ v: 1, r: 80, falloff }, c)] }; return s; };
    const p = mk({ kind: 'point', pts: [[0, 0]] }), l = mk({ kind: 'line', pts: [[-100, 0], [100, 0]] }), cu = mk({ kind: 'curve', pts: [[-100, -50], [0, 50], [100, -50]] });
    assert(PG.field(p, 'height', 0, 0) > 0.99 && PG.field(p, 'height', 100, 0) === 0, 'point ' + falloff);
    assert(PG.field(l, 'height', 0, 5) > 0.5 && PG.field(l, 'height', 0, 150) === 0, 'line ' + falloff);
    assert(PG.field(cu, 'height', 0, 50) > 0.99 && PG.field(cu, 'height', 0, 200) === 0, 'curve ' + falloff);
    assert(PG.field(l, 'height', 0, 5) > PG.field(l, 'height', 0, 60) - 1e-9, 'monotonic ' + falloff);
  }
});
t('value vs range mode, off target, noise and combine', () => {
  const s = PG.defaults('array'); s.targets.height = { on: true, min: 0, max: 1, noise: 0, mode: 'range', ctl: [{ kind: 'line', pts: [[-100, 0], [100, 0]], v: 0, v2: 1, r: 60, falloff: 'smooth' }] };
  assert(PG.field(s, 'height', -90, 0) < 0.2 && PG.field(s, 'height', 90, 0) > 0.8, 'range along line');
  s.targets.height.mode = 'value'; assert(PG.field(s, 'height', -90, 0) === 0, 'value mode v=0');
  s.targets.height.on = false; assert(PG.field(s, 'height', 0, 0) === 0, 'off');
  s.targets.height = { on: true, min: 0, max: 1, noise: 1, mode: 'value', ctl: [] }; const vals = gridXY.map(([x, y]) => PG.field(s, 'height', x, y, W, H)); assert(Math.max(...vals) - Math.min(...vals) > 0.2, 'noise varies');
  const a = PG.field(s, 'height', 10, 10, W, H); s.seed = 3; assert(PG.field(s, 'height', 10, 10, W, H) !== a, 'noise follows seed');
  s.targets.height = { on: true, min: 0, max: 1, noise: 0, mode: 'value', ctl: [{ kind: 'point', pts: [[-50, 0]], v: 1, r: 120 }, { kind: 'point', pts: [[50, 0]], v: 0, r: 120 }] };
  assert(PG.field(s, 'height', -50, 0) > 0.9, 'dominant hill'); assert(PG.field(s, 'height', 50, 0) < 0.05, 'dominant sink');
});
t('gradient helper points uphill', () => {
  const s = PG.defaults('array'), g = PG.gradient(s, 'height', 50, 0, W, H); assert(g[0] < 0 && Math.abs(g[1]) < 1e-9, JSON.stringify(g));
});


// ---- SolidVents fidelity (docs/solidvents-behavior.md) ----
t('spec point counts on 500 x 500 (circle d=25): classic modes', () => {
  const want = { array: 169, path: 50, spiral: 200, concentric: 102, fibonacci: 300, cross: 145, flow: 41 };
  for (const id in want) {
    const s = PG.defaults(id); s.style = { shape: 'circle', size: 25, rot: 0 };
    if (id === 'array') { s.p.arrangement = 'square'; s.p.xSpacing = 35; s.p.zSpacing = 35; }
    assert.strictEqual(PG.stats(s, W, H).points, want[id], id);
  }
  const c = PG.defaults('cracks'); assert(Math.abs(PG.stats(c, W, H).points - 105) <= 4, 'cracks ' + PG.stats(c, W, H).points);
  const r = PG.defaults('random'); r.style = { shape: 'circle', size: 25, rot: 0 }; const rp = PG.stats(r, W, H).points; assert(rp >= 70 && rp <= 100, 'random ' + rp);
  assert.strictEqual(PG.stats(PG.defaults('array'), W, H).points, 391, 'demo state 17 x 18 diamond');
});
t('flow lines: rotation 15 gives 51 lines, hole ratio = line area', () => {
  const s = PG.defaults('flow'); s.p.rotation = 15; assert.strictEqual(PG.stats(s, W, H).points, 51);
  s.p.rotation = 0; s.p.width = 8; assert(Math.abs(PG.stats(s, W, H).holeRatio - 65.6) < 0.5);
});
t('hole ratio is a union (overlap removed) and uses the boundary area', () => {
  const s = PG.defaults('free'); s.p.pts = [[0, 0]]; s.style = { shape: 'circle', size: 50, rot: 0 };
  assert(Math.abs(PG.stats(s, 100, 100).holeRatio - 19.6) < 0.4, 'd=50 on 100x100 ' + PG.stats(s, 100, 100).holeRatio);
  s.style.size = 120; assert.deepStrictEqual(PG.stats(s, 100, 100), { points: 0, holeRatio: 0 }, 'does not fit');
  s.style.size = 100; s.boundary = { type: 'circle', scale: 1 }; assert(Math.abs(PG.stats(s, 500, 500).holeRatio - 4.0) < 0.15, 'boundary area denominator');
  const a = PG.defaults('array'); a.p.arrangement = 'square'; a.p.xSpacing = 35; a.p.zSpacing = 35; a.style = { shape: 'circle', size: 40, rot: 0 };
  assert(Math.abs(PG.stats(a, W, H).holeRatio - 76.6) < 1.5, 'd=40 on 35 grid ' + PG.stats(a, W, H).holeRatio);
});
t('boundary methods: complete area <= center point <= boundary clipping; scale, offset, offx', () => {
  const mk = m => { const s = PG.defaults('array'); s.p.arrangement = 'square'; s.p.xSpacing = 35; s.p.zSpacing = 35; s.style = { shape: 'circle', size: 25, rot: 0 }; s.boundary = { type: 'circle', method: m }; return PG.stats(s, W, H).points; };
  const a = mk('area'), c = mk('center'), k = mk('clip'); assert(a < c && c < k, a + ' ' + c + ' ' + k);
  assert(Math.abs(c - 161) <= 8 && Math.abs(a - 145) <= 8 && Math.abs(k - 177) <= 8, 'near the observed 145/161/177: ' + [a, c, k]);
  const s = PG.defaults('hex'); s.boundary = { type: 'circle', scale: 0.5 }; const cs = PG.cells(s, W, H), ar = cs.reduce((p, q) => p + q.area, 0); assert(Math.abs(ar / (Math.PI * 125 * 125) - 1) < 0.01, 'scale 0.5');
  s.boundary = { type: 'circle', offset: 50 }; assert(Math.abs(PG.cells(s, W, H).reduce((p, q) => p + q.area, 0) / (Math.PI * 200 * 200) - 1) < 0.01, 'offset shrinks');
  s.boundary = { type: 'circle', r: 100, offx: 80, offy: -40 }; const o = PG.cells(s, W, H); assert(Math.abs(o.reduce((p, q) => p + q.x * q.area, 0) / o.reduce((p, q) => p + q.area, 0) - 80) < 3, 'offx');
  s.boundary = { type: 'rrect', scale: 0.5 }; assert(Math.abs(PG.cells(s, W, H).reduce((p, q) => p + q.area, 0) / (250 * 250 - (4 - Math.PI) * 400) - 1) < 0.02, 'rrect scale, default corner 20');
  for (const m of ['area', 'clip']) { const q = PG.defaults('hex'); q.boundary = { type: 'circle', method: m }; const cc = PG.cells(q, W, H); assert(cc.length > 100); for (const c2 of cc) for (const p of c2.poly) assert(Math.hypot(p[0], p[1]) <= 250.5, 'inside ' + m); }
});
t('controller law: default radius 0.25 min(W,H), smaller d/R wins, Size law with base 1, unify toggles', () => {
  const s = PG.defaults('array'); s.targets.height = { on: true, min: 0, max: 1, noise: 0, mode: 'value', ctl: [{ kind: 'point', pts: [[0, 0]], v: 1, falloff: 'linear' }] };
  assert(Math.abs(PG.field(s, 'height', 62.5, 0, 500, 500) - 0.5) < 1e-9 && PG.field(s, 'height', 125, 0, 500, 500) === 0, 'radius 125 on 500x500');
  assert(Math.abs(PG.field(s, 'height', 31.25, 0, 250, 400) - 0.5) < 1e-9, 'min(W,H) of a non square canvas');
  s.targets.height.ctl = [{ kind: 'point', pts: [[0, 0]], v: 0, r: 200, falloff: 'linear' }, { kind: 'point', pts: [[100, 0]], v: 1, r: 100, falloff: 'linear' }]; s.targets.height.base = 1;
  // Size law s = v + (1 - v) t; at (60,0): t1 = .3, t2 = .4 -> controller 1 wins -> 0.3 (a blend or product would differ)
  assert(Math.abs(PG.field(s, 'height', 60, 0, 500, 500) - 0.3) < 1e-9, 'size law, nearest wins ' + PG.field(s, 'height', 60, 0, 500, 500));
  assert.strictEqual(PG.field(s, 'height', 0, 400, 500, 500), 1, 'far = neutral');
  s.targets.height.base = 0; s.targets.height.ctl = [{ kind: 'point', pts: [[0, 0]], v: 1, r: 100 }, { kind: 'point', pts: [[100, 0]], v: 0.5, r: 100 }];
  assert(Math.abs(PG.field(s, 'height', 40, 0) - 0.6) < 1e-9, 'angle law v(1-t), no blending');
  s.targets.height.unifyValue = true; s.targets.height.value = 0.8; assert(Math.abs(PG.field(s, 'height', 100, 0) - 0.8) < 1e-9, 'one centre value for all controllers');
  s.targets.height.value = null; s.targets.height.ctl[0].r = 50; s.targets.height.ctl[1].r = 100; assert(Math.abs(PG.field(s, 'height', 0, 25) - 0.5) < 1e-9, 'own radius');
  s.targets.height.unifyRange = true; s.targets.height.sel = 1; assert(Math.abs(PG.field(s, 'height', 0, 25) - 0.75) < 1e-9, 'unifyRange: every controller takes the radius of the selected one');
  assert(PG.util.norm(s).targets.angle.unifyValue === true && PG.util.norm(s).targets.angle.unifyRange === false, 'defaults');
});
t('noise 0..2: size law, deterministic, per seed, clamped to 2', () => {
  const s = PG.defaults('array'); s.targets.height = { on: true, min: 0, max: 1, noise: 0, mode: 'value', ctl: [{ kind: 'point', pts: [[0, 0]], v: 1, r: 1000, falloff: 'linear' }] };
  const f0 = gridXY.map(([x, y]) => PG.field(s, 'height', x, y, 500, 500)), ratio = n => { s.targets.height.noise = n; return gridXY.map(([x, y], i) => PG.field(s, 'height', x, y, 500, 500) / f0[i]); };
  const r1 = ratio(1), r2 = ratio(2), sd = a => { const m = a.reduce((p, q) => p + q, 0) / a.length; return Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length); };
  assert(r1.every(v => v >= 0.5 - 1e-9 && v <= 1.5 + 1e-9), 'N=1: factor 1 + N*u in 0.5..1.5'); assert(Math.max(...r1) > 1.3 && Math.min(...r1) < 0.7, 'covers the range');
  assert(sd(r2) > sd(r1), 'N=2 spreads more'); assert.deepStrictEqual(ratio(1), r1, 'deterministic'); assert.deepStrictEqual(ratio(5), r2, 'clamped to 2');
  s.seed = 4; assert.notDeepStrictEqual(ratio(1), r1, 'per seed');
});


// ---- Tilings (second cell source: the mode returns its own polygons) ----
const TIL = PG.MODES.filter(m => m.group === 'Tilings').map(m => m.id);
t('at least 12 tilings', () => assert(TIL.length >= 12, String(TIL.length)));
t('tilings: parameter extremes + rotation keep convex CCW cells that tile the board (1 %)', () => {
  for (const id of TIL) {
    const m = PG.MODES.find(q => q.id === id);
    for (const pick of ['min', 'max', 'def']) for (const rot of [0, 23]) {
      const s = PG.defaults(id);
      for (const d of m.params) if (d.type === 'number' && d.k !== 'angle') s.p[d.k] = pick === 'def' ? d.def : (pick === 'min' ? Math.max(d.min, d.sp ? 14 : d.min) : (d.sp ? Math.min(d.max, 100) : d.max));
      if (m.params.some(d => d.k === 'angle')) s.p.angle = rot;
      for (const [W2, H2] of [[500, 500], [420, 260]]) { const cs = PG.cells(s, W2, H2); checkCells(cs, id + ' ' + pick + ' ' + rot, W2 * H2, 0.01); }
    }
  }
});
t('tilings: points() are the cell centres, deterministic, neighbours symmetric, structure', () => {
  for (const id of TIL) {
    const s = PG.defaults(id), a = PG.points(s, W, H), b = PG.points(s, W, H); assert.deepStrictEqual(a, b); assert(a.length > 20, id); for (const q of a) assert(Math.abs(q.x) <= 250 + 1e-6 && Math.abs(q.y) <= 250 + 1e-6, id + ' point inside the board');
    const cs = PG.cells(s, W, H); let asym = 0, tot = 0;
    for (const c of cs) for (const q of c.nb) { tot++; if (!cs[q].nb.includes(c.i)) asym++; }
    assert(tot > cs.length && asym === 0, id + ' nb ' + tot + ' asym ' + asym);
  }
  const cnt = (id, n) => PG.cells(PG.defaults(id), W, H).filter(c => c.poly.length === n).length;
  assert(cnt('truncsq', 8) > 30 && cnt('truncsq', 4) > 30, 'octagons and squares'); assert(cnt('trihex', 6) > 40 && cnt('trihex', 3) > 100, 'hexagons and triangles');
  assert(cnt('brick', 4) > 250, 'bricks are rectangles'); assert(cnt('cubes', 4) > 350, 'rhombi'); assert(cnt('elongated', 3) > 200 && cnt('elongated', 4) > 100, 'triangles and squares');
  const th = PG.defaults('truchet'); th.seed = 3; assert.notDeepStrictEqual(PG.points(th, W, H), PG.points(PG.defaults('truchet'), W, H), 'truchet follows the seed');
});
t('tilings: boundaries, methods, clamp and speed', () => {
  for (const id of TIL) {
    const s = PG.defaults(id); s.boundary = { type: 'rrect', scale: 0.7, radius: 30 }; const w = 350, h = 350 - 0;
    checkCells(PG.cells(s, W, H), id + ' rrect', 350 * 350 - (4 - Math.PI) * 900, 0.01);
    s.boundary = { type: 'circle', method: 'area' }; const ca = PG.cells(s, W, H); assert(ca.length > 10, id + ' area');
    for (const c of ca) for (const q of c.poly) assert(Math.hypot(q[0], q[1]) <= 250.5, id + ' complete area inside');
    const sc = PG.defaults(id); sc.boundary = { type: 'custom', pts: [[-150, -120], [160, -100], [100, 140], [-20, 40], [-140, 150]] }; checkCells(PG.cells(sc, W, H), id + ' custom');
  }
  for (const [id, key] of [['brick', 'size'], ['truncsq', 'size'], ['tri', 'size'], ['grid', 'size'], ['polarbrick', 'ring']]) {
    const s = PG.defaults(id); s.p[key] = 10; if (id === 'polarbrick') { s.p.ring = 6; s.p.segments = 48; } const t0 = process.hrtime.bigint(), cs = PG.cells(s, 800, 800), ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert(cs.length <= 6000 && cs.length > 1500, id + ' ' + cs.length); assert(ms < 300, id + ' ' + ms.toFixed(0) + ' ms');
    checkCells(cs, id + ' clamped', 640000, 0.01);
  }
});
// sample
t('sample(): heights, tilt direction, fluidity, variation', () => {
  const s = PG.defaults('voronoi'); s.targets.angle = { on: true, min: 0, max: 30, noise: 0, mode: 'value', ctl: [{ kind: 'point', pts: [[0, 0]], v: 1, r: 250, falloff: 'smooth' }] };
  const sm = PG.sample(s, W, H), cs = PG.cells(s, W, H); assert.strictEqual(sm.cells.length, cs.length);
  let nearest = cs[0]; for (const c of cs) if (Math.hypot(c.x, c.y) < Math.hypot(nearest.x, nearest.y)) nearest = c;
  const far = cs.filter(c => Math.hypot(c.x, c.y) > 120 && Math.hypot(c.x, c.y) < 200)[0], a = sm.at(nearest), b = sm.at(far);
  assert(a.h > b.h && a.h <= 1 && b.h >= 0, 'height falls off'); assert(a.ang > b.ang, 'angle falls off');
  const dot = (b.tilt[0] * far.x + b.tilt[1] * far.y); assert(dot > 0, 'tilt leans downhill (outward)');
  assert.deepStrictEqual(sm.at({ x: far.x, y: far.y, poly: far.poly }), b, 'lookup by position works for foreign cell objects');
  const var0 = Array.from(sm.cells, c => sm.at(c).h); const mean = x => x.reduce((p, q) => p + q, 0) / x.length, sd = x => Math.sqrt(mean(x.map(v => (v - mean(x)) ** 2)));
  const s2 = JSON.parse(JSON.stringify(s)); s2.targets.height.ctl = [{ kind: 'line', pts: [[-200, -200], [200, 200]], v: 1, r: 60, falloff: 'sharp' }];
  const stepped = sd(Array.from(PG.sample(s2, W, H).values, v => v.h)); s2.targets.fluidity = { on: true, min: 1, max: 1, noise: 0, ctl: [], mode: 'value' };
  const flowing = sd(Array.from(PG.sample(s2, W, H).values, v => v.h)); assert(flowing < stepped, 'fluidity smooths ' + stepped.toFixed(3) + ' -> ' + flowing.toFixed(3));
  s2.targets.variation = { on: true, min: 1, max: 1, noise: 0, ctl: [], mode: 'value' };
  const v1 = PG.sample(s2, W, H).values.map(v => v.h), v2 = PG.sample(s2, W, H).values.map(v => v.h); assert.deepStrictEqual(v1, v2, 'variation deterministic');
  assert(sd(v1) > flowing, 'variation adds spread');
  assert(var0.every(x => x >= 0 && x <= 1));
});
t('stats()', () => { const st = PG.stats(PG.defaults('array'), W, H); assert.strictEqual(st.points, 391); assert(st.holeRatio > 20 && st.holeRatio < 90, String(st.holeRatio)); });

// script / parse
t('parse(script(spec)) round-trips for every mode and keeps seed slider', () => {
  for (const m of PG.MODES) {
    const spec = PG.defaults(m.id); spec.seed = 5; spec.boundary = { type: 'circle', r: 180 }; spec.targets.angle.on = true; spec.targets.height.ctl.push({ kind: 'curve', pts: [[-100, -50], [0, 80], [100, -50]], v: 0.5, r: 90, falloff: 'linear' });
    const sc = PG.script(spec), back = PG.parse(sc);
    assert.deepStrictEqual(back, PG.util.norm(spec), m.id);
    assert(/^\/\/ @pattern \{/m.test(sc) && sc.includes('PG.cellsFor') && sc.includes('// [200:10:1200]'));
  }
  assert.strictEqual(PG.parse('let x = 1;'), null); assert.strictEqual(PG.parse('// @pattern {nope'), null); assert.strictEqual(PG.parse('// @pattern {"v":2,"mode":"array"}'), null); assert.strictEqual(PG.parse(null), null);
  const sc = PG.script(PG.defaults('hex')).replace(/let pseed  = 1;/, 'let pseed  = 42;'); assert.strictEqual(PG.parse(sc).seed, 42);
});
t('generated script runs: one block per cell, sliders override the seed, holes use perf()', () => {
  for (const holes of [false, true]) {
    const spec = PG.defaults('hex'); spec.underside.holes = holes; spec.style = { shape: 'hex', size: 12, rot: 15 };
    const sc = PG.script(spec); let n = 0, calls = [];
    const run = new Function('PG', 'block', 'perf', 'bands', 'clamp', sc);
    run(PG, (c, o) => { n++; calls.push(['block', o]); }, (c, o) => { n++; calls.push(['perf', o]); }, (t, k) => Math.min(k, Math.floor(t * k) + 1), x => x);
    assert.strictEqual(n, PG.cells(spec, 300, 300).length); assert.strictEqual(calls[0][0], holes ? 'perf' : 'block');
    if (holes) assert(calls[0][1].shape === 'poly' && calls[0][1].n === 6 && calls[0][1].size === 12);
  }
  const sc = PG.script(PG.defaults('random')), a = [], b = [];
  new Function('PG', 'block', 'perf', 'bands', sc)(PG, c => a.push(c.x), null, () => 1);
  new Function('PG', 'block', 'perf', 'bands', sc.replace(/let pseed  = 1;/, 'let pseed  = 9;'))(PG, c => b.push(c.x), null, () => 1);
  assert.notDeepStrictEqual(a, b, 'pattern seed slider changes the layout');
  assert(PG.script(PG.defaults('hex'), 'let width = 400;  // [200:10:1200] W\nlet height = 400; // [200:10:1200] H').includes('let width = 400;'));
});
t('script(newSpec, previousScript) keeps every slider the user edited', () => {
  let sc = PG.script(PG.defaults('hex'), { width: 400, height: 350 });
  sc = sc.replace(/let rise   = 60;/, 'let rise   = 97;').replace(/let colours = 4;/, 'let colours = 6;').replace(/let width  = 400;/, 'let width  = 420;');
  const next = PG.defaults('kagome'); next.seed = 11; next.underside.holes = true;
  const sc2 = PG.script(next, sc);
  assert(/let rise   = 97;/.test(sc2) && /let colours = 6;/.test(sc2) && /let width  = 420;/.test(sc2) && /let height = 350;/.test(sc2), 'sliders kept');
  assert(/let pseed  = 11;/.test(sc2) && sc2.includes('perf(c,'), 'seed and loop rewritten');
  assert.deepStrictEqual(PG.parse(sc2), PG.util.norm(next));
  assert.strictEqual((sc2.match(/@pattern \{/g) || []).length, 1); assert.strictEqual((sc2.match(/const pspec/g) || []).length, 1);
});
t('script(spec, null, design) adds the pattern after a design; regenerating keeps the design and the work after the block', () => {
  const d = 'let width = 300;\nlet height = 300;\nlet gap = 2;\nboard("circle");\npart(foo);\n';
  const a = PG.script(PG.defaults('hex'), null, d);
  assert(a.startsWith(d) && !!PG.parse(a) && (a.match(/^let gap\b/gm) || []).length === 1 && /^let rise\b/m.test(a) && /PG\.taken\(\)/.test(a) && /^PG\.drive\(pin, pfield, pkeep, colours\);$/m.test(a) && /^let pkeep  = 60;/m.test(a) && !/pkeep/.test(PG.script(PG.defaults('hex'))), 'design kept, only missing sliders, taken and drive');
  assert.doesNotThrow(() => new Function('board', 'part', 'PG', 'block', 'bands', 'perf', a.replace('part(foo);', 'part(1); const pin = 2;')), 'compiles next to a design that uses the same names');
  const b = PG.script(PG.defaults('kagome'), a + '// later\nmore();\n');
  assert(b.startsWith(d) && /\/\/ @pattern end\n\/\/ later\nmore\(\);\n$/.test(b) && /PG\.taken\(\)/.test(b) && PG.parse(b).mode === 'kagome', 'design and later work kept, block rewritten');
  const old = PG.script(PG.defaults('hex')).replace('// @pattern end\n', '') + 'after();\n'; // saved before the end line existed
  assert(/\}\n\/\/ @pattern end\nafter\(\);\n$/.test(PG.script(PG.defaults('hex'), old)) && !/taken/.test(old), 'old block ends at its closing brace');
});
t('sample().at() trusts .i for trimmed cells whose centroid moved', () => {
  const s = PG.defaults('hex'), sm = PG.sample(s, 300, 300), c = sm.cells[7];
  assert.strictEqual(sm.at({ i: 7, x: c.x + 3, y: c.y - 2, px: c.px, py: c.py }), sm.values[7]);
});

console.log('\nmode           group       points on 500x500');
for (const [id, g, n] of table) console.log(id.padEnd(14) + g.padEnd(12) + n);
// Rule 1: ring tilings leave no cell too thin to print (inradius < 2.5 mm, which the Generator drops) inside the board; the centre disc takes them
t('ring tilings: no thin interior cells (Log spiral centre, Polar bricks)', () => {
  const inr = (P, x, y) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; m = Math.min(m, Math.abs((x - a[0]) * ey - (y - a[1]) * ex) / l); } return m; };
  for (const [id, p] of [['logspiral', {}], ['logspiral', { r0: 3, growth: 1.1, segments: 48 }], ['polarbrick', {}], ['polarbrick', { ring: 6, segments: 48 }]]) {
    const sp = PG.defaults(id); Object.assign(sp.p, p);
    const thin = PG.cellsFor(sp, 300, 300).filter(c => inr(c.poly, c.x, c.y) < 2.5 && Math.min(150 - Math.abs(c.x), 150 - Math.abs(c.y)) >= 8).length;
    assert.strictEqual(thin, 0, id + ' ' + JSON.stringify(p) + ': ' + thin + ' thin interior cells');
  }
});
console.log('\n' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);

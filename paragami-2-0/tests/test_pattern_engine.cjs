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
const GROUPS = ['Classic', 'Organic', 'Geometric', 'Radial', 'Aperiodic'];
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
  for (const id of ['random', 'poisson', 'voronoi', 'cracks', 'flow', 'blobs', 'turing']) {
    const a = PG.defaults(id), b = PG.defaults(id); b.seed = 2;
    assert.notDeepStrictEqual(PG.points(a, W, H), PG.points(b, W, H), id);
  }
});
t('array diamond 17 x 18 on 500 x 500 gives 391 points', () => assert.strictEqual(PG.points(PG.defaults('array'), W, H).length, 391));
t('array arrangements, spin and offsets', () => {
  const s = PG.defaults('array'); s.p.arrangement = 'square'; assert.strictEqual(PG.points(s, W, H).length, 29 * 27);
  s.p.arrangement = 'hex'; s.p.crossRowSpin = 30; s.p.spinBy = 'checker';
  const pts = PG.points(s, W, H); assert(pts.some(p => p.rot === 30) && pts.some(p => p.rot === 0));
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
  for (const [id, key, v] of [['array', 'xSpacing', 4], ['hex', 'size', 6], ['fibonacci', 'spacing', 5], ['poisson', 'radius', 6], ['voronoi', 'size', 8]]) {
    const s = PG.defaults(id); s.p[key] = v; if (id === 'array') s.p.zSpacing = 4;
    const cs = PG.cells(s, 800, 800); assert(cs.length <= 6000, id + ' ' + cs.length); assert(cs.clamped === true, id + ' clamped flag ' + cs.length);
    assert(cs.length > 2000, id + ' thinned too far: ' + cs.length);
  }
});
t('performance: ~6000 points in < 300 ms', () => {
  const s = PG.defaults('fibonacci'); s.p.spacing = 6.5; s.seed = 99;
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
  assert.strictEqual((sc2.match(/@pattern/g) || []).length, 1); assert.strictEqual((sc2.match(/const pspec/g) || []).length, 1);
});
t('sample().at() trusts .i for trimmed cells whose centroid moved', () => {
  const s = PG.defaults('hex'), sm = PG.sample(s, 300, 300), c = sm.cells[7];
  assert.strictEqual(sm.at({ i: 7, x: c.x + 3, y: c.y - 2, px: c.px, py: c.py }), sm.values[7]);
});

console.log('\nmode           group       points on 500x500');
for (const [id, g, n] of table) console.log(id.padEnd(14) + g.padEnd(12) + n);
console.log('\n' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);

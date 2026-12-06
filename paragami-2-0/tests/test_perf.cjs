const { run } = require('./harness.cjs'); const fs = require('fs');
const path = require('path');
// earcut ships with three.js tooling; point PG_NODE_MODULES at a node_modules folder that has it.
const earcut = require((process.env.PG_NODE_MODULES || '/tmp/claude-0/s/332193745801/scratchpad/work/node/node_modules') + '/earcut');
// the Generator's engine text, straight from the page
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const eng = html.match(/<script type="text\/plain" id="engine">([\s\S]*?)<\/script>/)[1];
function tris(p, fi) {   // same logic as the Generator's _e()
  const f = p.F[fi], out = [];
  const hasH = p.H && p.H[fi];
  if (!hasH) { for (let k = 1; k < f.length - 1; k++) out.push([f[0], f[k], f[k + 1]]); return out; }
  const idx = [], flat = [], holes = [];
  for (const loop of [f, ...p.H[fi]]) { if (idx.length) holes.push(idx.length); for (const v of loop) { idx.push(v); flat.push(p.V[3 * v], p.V[3 * v + 1]); } }
  let m = 0; for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length]; m += p.V[3 * a] * p.V[3 * b + 1] - p.V[3 * b] * p.V[3 * a + 1]; }
  const w = earcut(flat, holes);
  for (let k = 0; k < w.length; k += 3) {
    let a = idx[w[k]], b = idx[w[k + 1]], c = idx[w[k + 2]];
    const E = (p.V[3 * b] - p.V[3 * a]) * (p.V[3 * c + 1] - p.V[3 * a + 1]) - (p.V[3 * b + 1] - p.V[3 * a + 1]) * (p.V[3 * c] - p.V[3 * a]);
    if (Math.abs(E) < 1e-9) continue; if ((E > 0) !== (m > 0)) [b, c] = [c, b]; out.push([a, b, c]);
  }
  // T-junction repair, same as the Generator's _e(): split a triangle edge that passes through another face vertex
  const P2 = v => [p.V[3 * v], p.V[3 * v + 1]], res = [], q = out.slice();
  while (q.length) {
    const f2 = q.pop(); let done = false;
    for (let y = 0; y < 3 && !done; y++) {
      const v = f2[y], k = f2[(y + 1) % 3], N = f2[(y + 2) % 3], T = P2(v), E2 = P2(k), Fx = E2[0] - T[0], Fy = E2[1] - T[1], C = Fx * Fx + Fy * Fy;
      for (const L of idx) { if (L === v || L === k || L === N) continue; const P = P2(L), A = ((P[0] - T[0]) * Fx + (P[1] - T[1]) * Fy) / C;
        if (A > 1e-9 && A < 1 - 1e-9 && Math.abs((P[0] - T[0]) * Fy - (P[1] - T[1]) * Fx) < 1e-9 * Math.sqrt(C)) { q.push([v, L, N], [L, k, N]); done = true; break; } }
    }
    if (!done) res.push(f2);
  }
  return res;
}
function area2(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function check(p) {
  const E = new Map(); let vol = 0; const V = p.V;
  for (let fi = 0; fi < p.F.length; fi++) for (const [a, b, c] of tris(p, fi)) {
    for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = x + ',' + y; E.set(k, (E.get(k) || 0) + 1); }
    const A = [V[3 * a], V[3 * a + 1], V[3 * a + 2]], B = [V[3 * b], V[3 * b + 1], V[3 * b + 2]], C = [V[3 * c], V[3 * c + 1], V[3 * c + 2]];
    vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
  }
  let bad = 0; for (const [k, n] of E) { const [x, y] = k.split(','); if (n !== 1 || E.get(y + ',' + x) !== 1) bad++; }
  // expected volume = (cell area - hole area) * height, from the faces themselves
  const f0 = p.F[0].map(i => [V[3 * i], V[3 * i + 1]]); let exp = Math.abs(area2(f0));
  if (p.H) exp -= Math.abs(area2(p.H[0][0].map(i => [V[3 * i], V[3 * i + 1]])));
  exp *= p.tc[2];
  return { bad, vol, exp };
}
const tilings = ['square', 'hex', 'tri', 'cairo', 'polar', 'rect', 'voronoi', 'sunflower'];
const holes = [{ shape: 'circle' }, { shape: 'poly', n: 4, rot: 45 }, { shape: 'poly', n: 6, morph: .5 }, { shape: 'star', n: 5, inner: .4 }, { shape: 'star', n: 7, morph: .6, rot: 20 }, { shape: 'cell' }];
const boards = ['', 'board("circle");', 'board("hexagon");', 'board("heart");'];
let total = 0, withHoles = 0, fails = [], minWeb = 1e9;
for (const t of tilings) for (const edge of ['inside', 'centre', 'trim']) for (const bd of boards) for (const hs of holes) {
  const b = bd ? bd.replace(');', ', {edge:"' + edge + '"});').replace('"circle")', '"circle"').replace('"hexagon")', '"hexagon"') : '';
  const script = (bd ? bd.replace(/\);$/, ', {edge:"' + edge + '"});') : '') + 'const cs=grid("' + t + '",400,300,40,.8); cs.forEach((c,i)=>perf(c,Object.assign({h:5+(i%4),gap:' + (edge === 'trim' ? 1 : 0.5) + ',size:.2+.75*((i*37)%100)/100,group:1+i%3},' + JSON.stringify(hs) + ')));';
  const r = run(eng, script);
  if (r.error) { fails.push([t, edge, bd, JSON.stringify(hs), r.error]); continue; }
  for (const p of r.blocks) {
    total++; const c = check(p); if (p.H) withHoles++;
    if (c.bad || Math.abs(c.vol - c.exp) > 1e-6 * Math.max(1, c.exp) || c.vol <= 0) fails.push([t, edge, bd, JSON.stringify(hs), 'piece ' + p.id, JSON.stringify(c)]);
  }
}
console.log('pieces checked', total, 'with holes', withHoles, 'failures', fails.length); console.log(fails.slice(0, 8));
console.log(fails.length || !total ? 'FAILURES' : 'ALL OK'); if (fails.length || !total) process.exitCode = 1;

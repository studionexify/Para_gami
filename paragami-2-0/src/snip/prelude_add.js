
const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function bayer(i, j, n) { const b = bayer4[(j & 3) * 4 + (i & 3)]; return n === 4 ? (b + .5) / 16 : (4 * b + [[0, 2], [3, 1]][(j >> 2) & 1][(i >> 2) & 1] + .5) / 64 }
function ridged(x, y, o, s) { return pow(1 - abs(2 * fbm(x, y, o) - 1), s) }
function pimg(x, y, con, gam, edge, rad) {
  let v = photo(x, y);
  if (edge > 0) v += edge * (v - (photo(x + rad, y) + photo(x - rad, y) + photo(x, y + rad) + photo(x, y - rad)) / 4);
  return pow(clamp((v - .5) * con + .5), gam) }
function ctrlDist(x, y, e) {
  const p = e.p;
  if (e.k === "point") return hypot(x - p[0][0], y - p[0][1]);
  const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)); return hypot(a[0] + t * dx - x, a[1] + t * dy - y) };
  if (e.k === "line") return seg(p[0], p[1]);
  let d = 9, q = p[0];
  for (let i = 1; i <= 24; i++) { const t = i / 24, u = 1 - t, c = [u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1]]; d = min(d, seg(q, c)); q = c }
  return d }
function ctrl(x, y, els, R, base) {
  let best = 0, val = base;
  for (const e of els) { const d = ctrlDist(x / R, y / R, e), r = max(e.r, .001), f = e.hard ? (d < r ? 1 : 0) : 1 - min(1, d / r); if (f > best) { best = f; val = lerp(base, e.v, f) } }
  return val }
function finish(t, x, y) {
  if (fmode === "none") return t;
  if (fmode === "contour") { const s = t * flines; return clamp(1 - abs(s - round(s)) / (lwid * .5)) }
  const a = fang * PI / 180, u = x * cos(a) + y * sin(a), v = -x * sin(a) + y * cos(a);
  if (fmode === "dither") {
    const i = floor(u / fpitch), j = floor(v / fpitch);
    const th = fpat === "bayer4" ? bayer(i, j, 4) : fpat === "bayer8" ? bayer(i, j, 8) : fpat === "noise" ? fract(52.9829189 * fract(.06711056 * i + .00583715 * j)) : hash(i, j, 3);
    return clamp(floor(clamp(t) * (flev - 1) + th) / (flev - 1)) }
  const fu = u / fpitch - round(u / fpitch), fv = v / fpitch - round(v / fpitch), g = clamp(t), d = dmetric(fu, fv, fmetric === "line" ? "band" : fmetric);
  const r = fmetric === "line" ? g * .5 : sqrt(g) * (fmetric === "circle" ? .5642 : fmetric === "diamond" ? .7071 : .5);
  return r < .01 ? 0 : lerp(clamp(1 - d / r), d < r ? 1 : 0, fhard) }
function holeSpec() { return holeShape === "circle" ? { shape: "circle" } : holeShape === "square" ? { shape: "poly", n: 4, rot: 45 } : holeShape === "diamond" ? { shape: "poly", n: 4 } : holeShape === "triangle" ? { shape: "poly", n: 3 } : holeShape === "hexagon" ? { shape: "poly", n: 6 } : holeShape === "star" ? { shape: "star", n: holePts, inner: holeInner } : { shape: "cell" } }

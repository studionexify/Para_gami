seed(seedN);
const cells = grid(tile, width, height, cell, tile === "rect" ? 1 + 4 * tvar : tvar), raw = cells.map(c => field(c.x, c.y));
let lo = min(...raw), hi = max(...raw); if (hi - lo < 1e-9) hi = lo + 1;
const shape = t => curve === "ease in" ? t * t : curve === "ease out" ? 1 - (1 - t) * (1 - t) : curve === "s-curve" ? t * t * (3 - 2 * t) : curve === "fold" ? .5 - .5 * cos(TAU * t) : t;
const lev0 = (x, y) => shape(clamp((field(x, y) - lo) / (hi - lo)));
const tone = (t, x, y) => { t = finish(t, x, y); return reliefInv === "on" ? 1 - t : t };
const level = (x, y) => fmode === "dither" ? (reliefInv === "on" ? 1 - lev0(x, y) : lev0(x, y)) : tone(lev0(x, y), x, y);
const ka = keepSide * PI / 180, kx = cos(ka), ky = sin(ka), reach = abs(kx) + abs(ky), pf = 4 / (patch * max(width, height));
cells.forEach((c, i) => {
let t = tone(shape(clamp((raw[i] - lo) / (hi - lo))), c.x, c.y);
const e = cell * .35, gx = (level(c.x + e, c.y) - level(c.x - e, c.y)) / (2 * e), gy = (level(c.x, c.y + e) - level(c.x, c.y - e)) / (2 * e);
if (terraces >= 2) t = round(t * (terraces - 1)) / (terraces - 1);
let h = base + amp * t, tilt = [lean * amp * gx, lean * amp * gy];
const group = colourBy === "slope" ? bands((atan2(gy, gx) + PI) / TAU, colours) : colourBy === "radius" ? bands(c.r, colours) : colourBy === "patches" ? bands(fbm(c.x / 180 + 11, c.y / 180 - 4, 3), colours) : bands(t, colours);
let drop = false;
if (keep < 1) { // Fill Mask (after Book of Shapes): hidden cells drop to the lowest height, or are removed in the cut-through modes
const depth = .5 - (c.x / width * kx + c.y / height * ky) / reach, dice = hash(round(c.x * 10), round(c.y * 10), maskSeed);
const nz = clamp((noise(c.x * pf + maskSeed * 17.31, c.y * pf) - .5) * 1.5 + .5), d = lerp(dice, nz, patchy), dr = (depth + fray * d) / (1 + fray);
drop = !(lerp(d, dr, directed) < keep) }
if (cutMode === "blocks") { if (drop) { h = base; tilt = [0, 0] } block(c, { h, top: top * (1 - pointy * t), tilt, twist: twist * (t - .5) * 2, gap, group }); return }
if (drop || (cutMode === "knockout" && t < cutThr)) return;
const th = cutThick + cutFollow * amp * t;
if (cutMode === "knockout") { block(c, { h: th, top: 1, gap: cutGap, group }); return }
const sp = cutMode === "web" ? { shape: "cell" } : holeSpec();
perf(c, Object.assign({}, sp, { h: th, gap: cutGap, web: minWeb, minHole, size: lerp(sizeMin, sizeMax, t), rot: (sp.rot || 0) + holeTurn + holeSlope * atan2(gy, gx) * 180 / PI, morph: clamp(holeMorph * (1 - morphField) + t * morphField), group }))
});

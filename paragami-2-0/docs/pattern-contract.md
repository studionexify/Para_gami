# Pattern module contract (life-2)

Clean-room rebuild of a SolidVents-style parametric pattern editor, wired into the Paragami Generator. Behaviour reference: `docs/solidvents-behavior.md` (written from observation only; no third-party code or assets are used).

## Roles

- `src/pattern/engine.js`: ONE pure JS module, no DOM, no globals except `Math`. Defines `const PG = (...)` with the API below. It is inlined twice by the integrator: inside the Generator's engine text (so scripts can call it) and in the page (so the 2D canvas calls the exact same code). Two implementations are forbidden.
- `src/pattern/panel.js` + `src/pattern/panel.css`: right-column UI and the centre 2D editor. Talks to `PG` and to the host through the `host` object (below).
- `src/patch_generator.py`: the only edit path into `generator/index.html`. Idempotent. Agents never hand-edit the spliced regions.

## Coordinates and units

mm, board centred on (0,0), +x right, +y up (same as the engine's `grid()`). Canvas size = the Generator board `width` x `height`.

## Spec (state) schema, JSON, `v:1`

```
{ v:1, seed:1,
  mode: 'random'|'array'|'path'|'spiral'|'concentric'|'fibonacci'|'cross'|'cracks'|'flow'|'free'   // SolidVents set
        | extra base patterns (voronoi, hex, penrose-like, truchet, poisson, kagome, islamic, brick, weave, phyllo, wave, ripple, ...),
  p: { ...per-mode parameters, documented in docs/solidvents-behavior.md and in engine.js MODES table... },
  boundary: { type:'none'|'circle'|'rrect'|'custom', r?:mm, radius?:mm, pts?:[[x,y]..], method:'center'|'area'|'clip', scale?, offset?:mm, offx?:mm, offy?:mm, rot?:deg },
  style: { shape:'circle'|'rrect'|'hex'|'star'|'slot', size:mm, rot:deg },        // hole/cell mark used by the 2D view and the underside holes
  underside: { holes:true|false, web:mm, minHole:mm },                           // maps to perf()
  targets: {
    height:    T, angle: T, fluidity: T, variation: T                           // T below
  }
}
T = { on:bool, min:number, max:number, noise:0..2 (0-200 %), ctl:[ C... ], mode:'value'|'range',
      unifyValue:bool (default true), unifyRange:bool (default false), value?:number, range?:mm, sel?:int, base?:number }
C = { kind:'point'|'line'|'curve', pts:[[x,y]..], v:number, v2?:number, r?:mm, falloff:'smooth'|'linear'|'sharp' }
```
Defaults per target (min..max): height 0..1 (scaled by the script's Height slider), angle 0..35 deg, fluidity 0..1, variation 0..1.

## Target mapping (confirmed by the user)

| Target | Effect on the 3D blocks |
|---|---|
| Base underside | pattern points become the block layout (Voronoi cells clipped to board and boundary); optional through-holes via `perf()` |
| Height | `block h = base + rise * field` |
| Angle | top tilt: amount from the field, direction follows the field gradient (flow), falling back to radial |
| Fluidity | smoothing / blend of the height and tilt fields across neighbouring cells: 0 stepped, 1 flowing |
| Variation | seeded random jitter in height and tilt, amplitude scaled by the field |

One shared base layout per design; each target has its own amount (min/max) and its own controllers (Point, Line, Curve) and noise, like the SolidVents Gradient Control tabs.

## PG API (all deterministic given `spec.seed`)

```
PG.defaults(mode?)                 -> fresh spec
PG.MODES                           -> [{id,label,group,params:[{k,label,min,max,step,def,unit,type}]}]   // drives the panel
PG.points(spec, W, H)              -> [{x,y,rot?,s?}]       // raw layout, clipped by boundary, in mm
PG.cells(spec, W, H)               -> [{x,y,poly:[[x,y]..],r,a}]  // CONVEX cells tiling board∩boundary; r,a = polar of centre normalised like grid()
PG.field(spec, target, x, y)       -> 0..1                  // controllers + noise, before min/max and before fluidity
PG.sample(spec, W, H)              -> object with .at(cell) -> {h,tilt:[tx,ty],ang,fl,vr}   // applies min/max, fluidity smoothing, variation jitter
PG.stats(spec, W, H)               -> {points, holeRatio}
PG.script(spec, base?)             -> Generator script text containing a `// @pattern <json>` line and the block loop
PG.parse(scriptText)               -> spec | null           // reads the @pattern line
```
Limits: at most 6000 cells (engine cap); `PG.cells` clamps density and reports `{clamped:true}` on the returned array object.

## State lives in the script

The Generator script is the single source of truth. A pattern design is a script with one `// @pattern {json}` line. The panel edits spec -> `PG.script(spec)` -> host sets the script; the host calls `panel.load(PG.parse(script))` when the script changes (undo, preset, save, paste all keep working). A script with no `@pattern` line shows an empty state ("No pattern in this design") with a "Create pattern design" button.

## Host object given to `panel.mount(el2d, elProps, host)`

```
host.getBoard() -> {w,h}            host.setBoard({w,h})
host.getScript() -> string          host.setScript(text, name)
host.on(event, fn)                  events: 'script','board','theme'
host.view('3d'|'2d')                centre toggle
host.getVar(name) -> number|null    value of the script's `let name = N` slider line (optional; used for the topFlow hint)
host.setVar(name, n)                undoable edit of that line through the page (optional)
```

**Create pattern design (harmony with the left panel).** When the script has no pattern, `emit()` builds the new script from the current one: `PG.script(spec, header)` where `header` runs from the first `/* [` group marker or `let width` line through the `surface(...)` call (else the `board(...)` call), copied as typed; then same-named sliders carry over, clamped to the new slider's `[min:step:max]`: `width, height, gap, base, rise (or amp, relief), top, colours`. Nothing else of the old script is kept (its own design lets and loop are replaced); palette colours are page state and stay. `topFlow` is never changed by Create; while it is above 0 the Angle and Fluidity tabs show a hint with a "Set to 0" link (`host.setVar('topFlow', 0)`).

## UI rules

- Sliders: reuse the Generator's `.row` range + number component (same markup and CSS). No scrub-only fields.
- Dark Blender theme variables already in `src/blender.css`; light toggle must keep working.
- Panels (right column, collapsible, titled like areas): Gradient Control (tabs Height / Angle / Fluidity / Variation, Noise, Controls Point/Line/Curve, Center value, Value/Range, Clear), Point Style, Pattern Mode (mode picker grid, arrangement, mode params), Canvas Settings (mirrors board w/h), Boundary, Presets (own small set). Centre: 3D / 2D toggle; 2D shows cells shaded by the combined height field plus the base points and controller handles; right-click a line adds a point; readout `Points: N | Hole Ratio: X %`.
- Export and Live sync stay in the existing strip above the right column.

## Tests

`tests/test_pattern_engine.cjs` (Node, no browser): determinism, count limits, cell convexity, board coverage within 1 %, boundary containment, every mode runs with defaults, field range 0..1, `parse(script(spec))` round-trips. `tests/test_pattern_ui.cjs` (Playwright): mount, mode switch, controller add/move/clear, 2D/3D toggle, sync with the script text.

## Engine notes

`src/pattern/engine.js` (written by the engine agent; run `node tests/test_pattern_engine.cjs`). Everything is inside one IIFE, only `PG` is top level, so the file text can be pasted as is into the Generator engine text. Seeded RNG only (mulberry32 / integer hashes), ES2019, no DOM, no `Math.random`, no `Date`.

**Additions to the API.** `PG.gradient(spec,target,x,y,W,H) -> [dx,dy]` (field units per mm, central difference). `PG.cellsFor(spec,W,H)`, `PG.util` (`norm`, `noise`, `fbm`, `mulberry32`, `crPoly`, `voronoi`), `PG.MAXCELLS`. `PG.field(spec,target,x,y,W?,H?)`: pass the canvas size as 5th and 6th arguments so the noise scale (about 3 features per canvas, `T.scale` overrides) matches the script; default 300 x 300. `PG.sample(...)` returns `{cells, values, at(cell)}`; `at()` finds the cell by `cell.i` (when the position matches), else by centre position, else nearest. Cells returned by `cells()`/`sample()` are cached and shared: treat them as read only.

**cellsFor (integrator).** In the engine file `PG.cellsFor` is just `PG.cells`. Inside the Generator the integrator must replace it after inlining, so that scripts get real Generator cells: `PG.cellsFor = (spec, w, h) => { const out = []; for (const c of PG.cells(spec, w, h)) { const g = __cell(c.poly); g.i = c.i; /* keep the pattern index */ if (c.rot != null) g.rot = c.rot; /* then apply the same outline trim grid() applies: __keep / board edge mode 'trim' */ out.push(g); } return out; }`. `__cell(poly)` reverses clockwise polygons and sets `x,y,u,v,r,a`, with `r = hypot(x,y)/(min(W,H)/2)` unclamped, exactly what `PG.cells` returns, so cell fields are interchangeable. The engine already clips cells to the board rectangle and to its own `boundary` (circle, rrect, custom bounding box); a Generator `board()` outline (non-rectangular boards) must still be applied by the wrapper so rule 1 ("fill the board") holds, using whatever trimming `grid()` uses for its cells. The 6000 piece limit of the Generator equals `PG.MAXCELLS`.

**Cells.** `{x,y (area centroid), poly [[x,y]..] CCW convex, r, a, i (index), px,py (generating point), area, nb [indices of Voronoi neighbours with a shared edge], rot? (mark rotation), bg? (filler cell, not a mark)}`. Window = board rectangle, intersected with the boundary: `circle {r}` (default r = min(W,H)/2, 128-gon of equal area), `rrect {radius, w?, h?}` (corner radius default 20, size defaults to the board; `r` is accepted as an alias for `radius`), `custom {pts}` (cells are clipped to the bounding box of `pts` and cells whose centroid lies outside the polygon are dropped; points are only generated inside the polygon). Voronoi is exact (grid buckets plus half-plane clipping by neighbours in expanding rings, stop when the next ring is further than twice the cell radius), 6000 cells take about 40 ms. When a layout has more than 6000 cells the engine scales the spacing parameters (`*` below) or the point count (`#`) up by `sqrt(n/6000)` and regenerates, then falls back to a deterministic stride; `cells.clamped = true` in either case.

**Axes and angles.** The engine follows this contract (+y up, angles counter-clockwise positive, board centred). SolidVents uses +Z down and clockwise-positive angles, so if the panel mirrors SolidVents' labels it must negate `gridOffsetZ`, `rotation`, `crossRowSpin` and `gridAngle`.

**`at()` on trimmed cells:** the wrapper must copy `c.i` (and `px`,`py` if it can) onto the Generator cell; `at()` then needs no position match, which matters once a `board()` outline trim moves the centroid. Without `i` it falls back to a position key and finally to an O(n) nearest search per cell.

**Mode ids and parameter keys** (defaults in this order; `*` spacing scaled when the cap is hit, `#` count scaled; types and ranges are in `PG.MODES[i].params`, `type` is `number|select|bool|pts`; `select` params may carry `optLabels` (display text, same order as `opts`); `pts` params are edited on the canvas). Labels, defaults and ranges of the Classic group follow `docs/solidvents-behavior.md` section 4; angles keep our convention (+y up, CCW positive).
- `random` Random: n=100# (Count), minDist=20mm* (Min Dist). Dart throwing, prefix stable for a seed.
- `array` Array: arrangement [square|diamond|hex]=diamond, xSpacing=17*, zSpacing=18*, gridOffsetX/Z=0, gridAngle=0 (label "Rotation", rotates the lattice), rotation=0 (shape rotation, Point Style), crossRowSpin=0 (cumulative: rot = rotation + index x spin, index relative to the centre row/column), spinBy [row|column|checker]=row. square (i X, j Z); diamond = (i+j) even of that; hex = (i+j) even of (i X, j Z/2) (in-row pitch 2X, row pitch Z/2). The defaults are the SolidVents first-load demo (391 points on 500 x 500 with d=19); the clean SolidVents default (square 35 x 35, d=25) gives 169.
- `path` Path: pts (default circle r=150, 24 points), closed=true, smooth=true, n=50# (Total Count, equal arc length, first point at pts[0]), layers=1, rotatePath=false (per point `rot` = tangent), layerOffset=20 (+ inward for a CCW path), layerShift=0, spacingInc=0, layerDist [density|count]=density, bg=38* (filler cells, see below).
- `spiral` Spiral: radius=220*, loops=5, inner=0, bias=1, n=200#, rotation=0, even=true (arc length parametrisation), rotatePath=false, bg=0*. r = Rin + (R - Rin)(theta/Theta)^bias, Theta = 2 pi loops; node k at t = k/(N-1) (Rin > 0) or (k+1)/N (Rin = 0).
- `concentric` Concentric: rings=4, pointSpacing=30*, ringSpacing=50*, rotation=0, rotatePath=false. Ring i has radius i x ringSpacing and floor(2 pi r / pointSpacing) points (102 on defaults).
- `fibonacci` Fibonacci: n=300# (Count), angle=137.5, density=12*. r = density sqrt(k), theta = k angle, k = 1..n.
- `cross` Cross Lines: angle1=45 (Left), angle2=-45 (Right), spacing1=40*, spacing2=40*, rotation=0, crossRowSpin=0, spinBy [left|right|both]=right. One point per intersection of two line families through the centre (perpendicular spacing).
- `cracks` Cracks: size=60* (Cell Size), irregularity=60 (%), width=5 (Crack Width, only used by stats), corner=2 (not used by the engine), rotation=0. Voronoi stones of a jittered hex lattice (nearest neighbour distance = size); seeds one cell outside the canvas are kept so edge cells are exact (mode `margin`).
- `flow` Flow Lines (a tiling: one strip cell per line): gap=12* (Line Spacing), width=4 (Line Width, mark = a band of this width on the strip centre, used by stats), rotation=0, seg=0 (split every line into pieces of this length; 0 = whole line). The old streamline mode is now `streams` (Organic): lineGap, step, turb, scale, angle. SolidVents' Edge Style is not implemented.
- `free` Free Canvas: pts (default: 40 phyllotaxis points; SolidVents starts empty).
- Organic: `voronoi` (size, irregularity, relax = Lloyd passes), `poisson` (radius), `blobs` (size, vary, scale, relax), `turing` (size, contrast, scale), `streams` (see above), `wave` (rowGap, step, amp, length, phase).
- Geometric: `hex`, `triangles`, `kagome`, `cairo`, `rhombille` (size, angle), `weave` (block, strips, angle), `islamic` (size, points, ring, angle).
- Radial: `polar` (ring, sectors), `ripple` (ring, step, lobes, wobble), `phyllo` (spacing, angle, petals, amp).
- Aperiodic: `penrose`, `ammann`, `heptagrid` (size, angle). Voronoi cells of rhombus centres; `heptagrid` is a 7-fold quasi-lattice.
- **Tilings** (group `Tilings`; the mode returns its own convex polygons, see "Second cell source"): `brick` (size, aspect, stagger, angle), `herringbone` (size, aspect integer 2..5, angle), `basket` (size, strips, angle), `truncsq` 4.8.8 (size, angle), `trihex` 3.6.3.6 (size, angle), `elongated` 3.3.3.4.4 (size, angle), `pythagorean` (size, ratio, angle), `cubes` rhombille cubes (size, angle), `rhombus` (size, aspect, angle), `grid` (size, aspect, angle), `tri` (size, angle), `polarbrick` (ring, segments#, twist), `logspiral` (r0*, growth, segments#, twist), `truchet` diagonal Truchet triangles (size, mix, angle). `size` is the tile edge (brick: length, basket: block).
Sparse layouts (path, spiral with bg, streams) fill the rest of the board with a jittered hex background (`bg`); those points carry `bg: true` (also on the cell) and are not counted by `stats()`. Every mode only reads its own keys; unknown keys are ignored, out-of-range values are clamped, missing ones take the default.

**Second cell source (tilings).** A mode registered with `tiling(id,label,group,params,fn)` returns flat convex polygons `[x0,y0,x1,y1,..]` (any winding, fixed up) instead of points. `genPoints` clips every polygon to the window (Sutherland-Hodgman), skips Voronoi, and `cells()` fills `nb` from shared edges (T-junctions of brick tilings included). `points()` returns the unclipped tile centroids; `cell.px/py` is that centroid. The polygons must cover the disc of radius `ctx.rad` around the origin. The cap logic is the same as for point modes (`sp`/`cn` params).

**Fields (SolidVents section 5).** Per controller `d` = distance to the point / nearest point of the line or curve, `R` = its radius (default `0.25 x min(W,H)` when `r` is missing; pass W and H to `field`), `t = min(d/R, 1)`. The value is `base + (v - base) * falloff(1 - t)` with `base = T.base` (default 0, the far-field value) and `falloff` `linear` (default, spec law), `smooth` or `sharp`. With `base` 0 this is the Angle law `v (1 - t)`; with `base` 1 and `linear` it is exactly the Size law `v + (1 - v) t`. In `range` mode `v -> v2` runs along the radius (point) or the line/curve length. Overlapping controllers do not blend: the controller with the smaller `d/R` wins (ties go to the earlier one). Noise (0..2 = 0..200 %, clamped): the Size noise law, value x `(1 + N u)` with `u` in -0.5..0.5 from a seeded position hash (per seed and target); with no controller the field is `N` x U(0,1). `PG.gradient` uses the noise free field so tilt directions stay smooth. Result clamped to 0..1; `on:false` returns 0. `curve` is Catmull-Rom (12 segments per span), `line` the polyline.

**Unify toggles (per target).** `unifyValue` (default true) with optional `value`: when `unifyValue` is not false and `value` is a number, every controller uses `value` as its centre value; without `value` each controller keeps its own `v` (so the engine is inert until the panel writes `value`). `unifyRange` (default false) with optional `range` and `sel` (selected controller index, default 0): when true every controller takes `range` if set, else the radius of `controllers[sel]`. The panel should also write the shared number into every `ctl[i].v` / `ctl[i].r` so the stored design stays readable without the flags.

**Sample.** Per cell: height `lerp(min,max,field)`, tilt slope `tan(angle)`, direction = downhill of the angle field gradient (`-grad`), else of the height field gradient, else radially outward (so a cone leans outwards like the Sunburst preset). Fluidity (per cell amount `lerp(min,max,field)`) runs 8 passes blending each cell towards the mean of its Voronoi neighbours (height and tilt vector). Variation adds a seeded hash jitter (height +-0.3, tilt +-0.15 slope) scaled by its field. `values[i] = {h 0..1, tilt:[sx,sy] (slope, ready for block({tilt})), ang (deg), fl, vr}`. Height 0..1 is multiplied by the script's Height range slider (`rise`).

**Script.** `PG.script(spec, base?)`: `base` is either a string (a header such as the Generator `S` Board block that must define `width` and `height` sliders), or an object of slider defaults `{width,height,gap,base,rise,top,colours}`; with no `base` a minimal Board header (300 x 300) is written. Sliders: Block gap, Rim / base height, Height range, Top size, Colour groups, Pattern seed (`pseed`). The spec is embedded twice: in the `// @pattern <json>` line (what `parse` reads) and as an object literal in code, where `seed` is overridden by the `pseed` slider. `parse` folds the slider back in: if `let pseed = N` is present, `spec.seed = N`, so slider edits survive a round trip. With `underside.holes` the loop calls `perf(c,{h,shape,size,rot,gap,web,minHole,group})` (shape map: circle -> circle, hex -> poly n=6, star -> star n=5, rrect and slot -> cell) instead of `block`. **Regenerating keeps the user's sliders:** call `PG.script(newSpec, previousScriptText)`. When the second argument is a string that already contains a `// @pattern` line and a `const pspec` line, only the title comment, the `@pattern` line, the `pseed` value and everything from `const pspec` down (the loop) are rewritten; all slider lines (gap, base, rise, top, colours, width, height, any header the integrator supplied) stay exactly as typed. Use the string-header form of `base` only for the very first script of a design. Names used by the script that must exist in the Generator: `PG, block, perf, bands, width, height`; script variables are prefixed `pspec`/`pfield` to avoid clashes.

**stats (SolidVents sections 9 and 10).** `{points, holeRatio}`. `points` counts marks (`bg` filler excluded): with `boundary.type` none the whole mark (`style.shape/size/rot` plus the cell's own `rot`) must lie inside the canvas, with a boundary the `method` decides (`center` = generating point inside, `area` = whole mark inside, `clip` = partially inside marks kept and clipped; custom boundaries treat `clip` as `center`). `holeRatio` is the union area of the marks (rasterised, about 1 mm pixels, overlaps removed) inside the reference region (canvas, or the boundary) as a percentage with one decimal. `cracks` and `flow` use their own marks (stones inset by half the crack width; lines of `width` along each strip). Marks: circle (diameter), rrect (size x size, corner 0.2 size), hex (circumscribed diameter, vertex up), star (5 points, inner 50 %), slot (size x size/2 capsule). 6000 marks take about 60 ms.

**Boundary (fidelity pass).** `boundary = {type, method, scale, offset, offx, offy, r, radius, w, h, rot, pts}`. `circle`: radius `(r or min(W,H)/2) x scale - offset`; `rrect`: size `(w,h or the canvas) x scale - 2 offset`, corner `radius` (alias `r`, default 20), `rot` degrees; `custom`: `pts` scaled about the origin by `scale`; all three translated by `offx/offy` (mm). `method` `center` (default), `area` (Complete Area), `clip` (Boundary Clipping). For point modes: `center` keeps points inside the boundary and clips their Voronoi cells to it, `area` additionally drops cells whose mark does not fit completely inside, `clip` also generates seeds up to the mark size outside the boundary (their cells are clipped). For tilings `center` and `clip` both clip tiles to the boundary, `area` keeps only complete tiles. With no boundary the cells always tile the whole board.

**Schema additions the panel must wire.** `targets.<t>.unifyValue`, `.unifyRange`, `.value`, `.range`, `.sel`, `.base`; `noise` range 0..2 (slider 0..200 %); controller `falloff` default `linear` and `r` optional (default `0.25 x min(W,H)`); `boundary.method|scale|offset|offx|offy|rot`; `select` params expose `optLabels`; `stats()` marks follow `style.size/shape/rot` (so the readout depends on Point Style); `group` `Tilings`. Behaviour changes: Gradient `field` of overlapping controllers no longer blends; default height controller has no `r`.

**Deviations from SolidVents (known).** `free` starts with 40 points; `path`/`spiral`/`random` use our own random streams (SolidVents Random gives 85 marks at Count 100 and d=25, ours 91); `cracks` jitter amplitude is `size x irregularity x U(-0.5,0.5)` per axis and the seed lattice is anchored at the centre; Flow Lines Edge Style, Cracks corner radius, Rotate-to-Path for `flow`, Path Layers sign quirk and the Shape tab are not implemented; Complete Area / Clipping for custom boundaries is approximate; Spacing noise (positional jitter) is not applied (noise acts on the four Paragami targets only).

**Rule 1 in the Generator (`PG.inBoundary`, `PG.fillSpec`).** The script loops over `PG.cellsFor(PG.fillSpec(spec))` (every cell, no window) and asks `PG.inBoundary(spec, W, H)(cell)` which cells carry the design; the rest are built as plain base blocks. For a cell the Boundary method decides: `center` the seed (a tile's centre) is inside, `area` the whole mark (a whole tile) is inside, `clip` any of it reaches inside. `inBoundary(...)(x, y)` still answers for a point. The 2D editor draws the same cells with the same rule (outside cells in grey), and its Points readout counts the marks on the inside cells. `stats().holeRatio` keeps the SolidVents definition. Modes built from `tiling()` carry `tiling: true` in `PG.MODES`.

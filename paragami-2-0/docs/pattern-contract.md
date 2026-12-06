# Pattern module contract (life-2)

Clean-room rebuild of a SolidVents-style parametric pattern editor, wired into the Paragami Generator. Behaviour reference: `docs/solidvents-behavior.md` (written from observation only; no third-party code or assets are used).

## Roles

- `src/pattern/engine.js`: ONE pure JS module, no DOM, no globals except `Math`. Defines `const PG = (...)` with the API below. It is inlined twice by the integrator: inside the Generator's engine text (so scripts can call it) and in the page (so the 2D canvas calls the exact same code). Two implementations are forbidden.
- `src/pattern/panel.js` + `src/pattern/panel.css`: right-column UI and the centre 2D editor. Talks to `PG` and to the host through the `host` object (below).
- `src/patch_pattern.py`: the integrator's only edit path into `index.html`. Idempotent. Agents never hand-edit `index.html`.

## Coordinates and units

mm, board centred on (0,0), +x right, +y up (same as the engine's `grid()`). Canvas size = the Generator board `width` x `height`.

## Spec (state) schema, JSON, `v:1`

```
{ v:1, seed:1,
  mode: 'random'|'array'|'path'|'spiral'|'concentric'|'fibonacci'|'cross'|'cracks'|'flow'|'free'   // SolidVents set
        | extra base patterns (voronoi, hex, penrose-like, truchet, poisson, kagome, islamic, brick, weave, phyllo, wave, ripple, ...),
  p: { ...per-mode parameters, documented in docs/solidvents-behavior.md and in engine.js MODES table... },
  boundary: { type:'none'|'circle'|'rrect'|'custom', r?:mm, radius?:mm, pts?:[[x,y]..] },
  style: { shape:'circle'|'rrect'|'hex'|'star'|'slot', size:mm, rot:deg },        // hole/cell mark used by the 2D view and the underside holes
  underside: { holes:true|false, web:mm, minHole:mm },                           // maps to perf()
  targets: {
    height:    T, angle: T, fluidity: T, variation: T                           // T below
  }
}
T = { on:bool, min:number, max:number, noise:0..1, ctl:[ C... ], mode:'value'|'range' }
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
```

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

**Cells.** `{x,y (area centroid), poly [[x,y]..] CCW convex, r, a, i (index), px,py (generating point), area, nb [indices of Voronoi neighbours with a shared edge], rot? (array mode mark rotation)}`. Window = board rectangle, intersected with the boundary: `circle {r}` (default r = min(W,H)/2, 128-gon of equal area), `rrect {radius, w?, h?}` (corner radius default 40, size defaults to the board; `r` is accepted as an alias for `radius`), `custom {pts}` (cells are clipped to the bounding box of `pts` and cells whose centroid lies outside the polygon are dropped; points are only generated inside the polygon). Voronoi is exact (grid buckets plus half-plane clipping by neighbours in expanding rings, stop when the next ring is further than twice the cell radius), 6000 cells take about 40 ms. When a layout has more than 6000 cells the engine scales the spacing parameters (`*` below) or the point count (`#`) up by `sqrt(n/6000)` and regenerates, then falls back to a deterministic stride; `cells.clamped = true` in either case.

**Axes and angles.** The engine follows this contract (+y up, angles counter-clockwise positive, board centred). SolidVents uses +Z down and clockwise-positive angles, so if the panel mirrors SolidVents' labels it must negate `gridOffsetZ`, `rotation`, `crossRowSpin` and `gridAngle`.

**`at()` on trimmed cells:** the wrapper must copy `c.i` (and `px`,`py` if it can) onto the Generator cell; `at()` then needs no position match, which matters once a `board()` outline trim moves the centroid. Without `i` it falls back to a position key and finally to an O(n) nearest search per cell.

**Mode ids and parameter keys** (defaults in this order; `*` spacing scaled when the cap is hit, `#` count scaled; types and ranges are in `PG.MODES[i].params`, `type` is `number|select|bool|pts`; `pts` params are edited on the canvas):
- `random` (Classic): n=300#, minDist=12mm*
- `array` (Classic): arrangement [square|diamond|hex]=diamond, xSpacing=17*, zSpacing=18*, gridOffsetX=0, gridOffsetZ=0, gridAngle=0, rotation=0, crossRowSpin=0, spinBy [row|column|checker]=row. Diamond keeps the lattice sites with `i+j` even, centred on (0,0): 391 points on 500 x 500. `rotation`/`crossRowSpin` become the per point `rot`; `gridAngle` rotates the lattice.
- `path`: pts, smooth, step, rows, rowGap, stagger, bg (background fill spacing, 0 = none). `spiral`: arms, pitch, step, bias, bg. `concentric`: ring, step, stagger, centre. `fibonacci`: spacing, angle (divergence), power. `cross`: angle1, angle2, spacing1, spacing2, step. `cracks`: seeds#, step, turn, branch, bg. `flow`: lineGap, step, turb, scale, angle. `free`: pts.
- Organic: `voronoi` (size, irregularity, relax = Lloyd passes), `poisson` (radius), `blobs` (size, vary, scale, relax), `turing` (size, contrast, scale), `wave` (rowGap, step, amp, length, phase).
- Geometric: `hex`, `triangles`, `kagome`, `cairo`, `rhombille` (size, angle), `weave` (block, strips, angle), `islamic` (size, points, ring, angle).
- Radial: `polar` (ring, sectors), `ripple` (ring, step, lobes, wobble), `phyllo` (spacing, angle, petals, amp).
- Aperiodic: `penrose`, `ammann`, `heptagrid` (size, angle). Voronoi cells of rhombus centres; `heptagrid` is a 7-fold quasi-lattice.
Sparse layouts (path, cracks) fill the rest of the board with a jittered hex background (`bg`) so no huge cells appear. Every mode only reads its own keys; unknown keys are ignored, out-of-range values are clamped, missing ones take the default. A Voronoi of a point set can only give convex cells, so brick and herringbone style tiles are not offered (they come out as hexagons).

**Fields.** Each controller gives an influence `f` (falloff of `1 - distance/r`: `smooth` smoothstep, `linear`, `sharp` a hard disc/band with a short feather) and a value (`v`, or in `range` mode `v -> v2` along the point radius or along the line/curve length), contributing `v*f`. Combine rule (documented choice): a power weighted blend with weights `f^4`, so where one controller dominates the result equals that controller (the SolidVents "max for overlapping" behaviour, a point with `v=0` acts as a sink inside its own radius) and near ties the two blend without a seam. Controllers never add up beyond their own value, and far from every controller the field is 0 (the target's `min`). Noise: with controllers the field gets `+ noise*(fbm-0.5)`, without any controller it is `noise*fbm`. The result is always clamped to 0..1; `on:false` returns 0. `curve` is Catmull-Rom through `pts` (12 segments per span), `line` is the polyline through `pts`.

**Sample.** Per cell: height `lerp(min,max,field)`, tilt slope `tan(angle)`, direction = downhill of the angle field gradient (`-grad`), else of the height field gradient, else radially outward (so a cone leans outwards like the Sunburst preset). Fluidity (per cell amount `lerp(min,max,field)`) runs 8 passes blending each cell towards the mean of its Voronoi neighbours (height and tilt vector). Variation adds a seeded hash jitter (height +-0.3, tilt +-0.15 slope) scaled by its field. `values[i] = {h 0..1, tilt:[sx,sy] (slope, ready for block({tilt})), ang (deg), fl, vr}`. Height 0..1 is multiplied by the script's Height range slider (`rise`).

**Script.** `PG.script(spec, base?)`: `base` is either a string (a header such as the Generator `S` Board block that must define `width` and `height` sliders), or an object of slider defaults `{width,height,gap,base,rise,top,colours}`; with no `base` a minimal Board header (300 x 300) is written. Sliders: Block gap, Rim / base height, Height range, Top size, Colour groups, Pattern seed (`pseed`). The spec is embedded twice: in the `// @pattern <json>` line (what `parse` reads) and as an object literal in code, where `seed` is overridden by the `pseed` slider. `parse` folds the slider back in: if `let pseed = N` is present, `spec.seed = N`, so slider edits survive a round trip. With `underside.holes` the loop calls `perf(c,{h,shape,size,rot,gap,web,minHole,group})` (shape map: circle -> circle, hex -> poly n=6, star -> star n=5, rrect and slot -> cell) instead of `block`. **Regenerating keeps the user's sliders:** call `PG.script(newSpec, previousScriptText)`. When the second argument is a string that already contains a `// @pattern` line and a `const pspec` line, only the title comment, the `@pattern` line, the `pseed` value and everything from `const pspec` down (the loop) are rewritten; all slider lines (gap, base, rise, top, colours, width, height, any header the integrator supplied) stay exactly as typed. Use the string-header form of `base` only for the very first script of a design. Names used by the script that must exist in the Generator: `PG, block, perf, bands, width, height`; script variables are prefixed `pspec`/`pfield` to avoid clashes.

**stats.** `{points, holeRatio}`: `holeRatio` is a percentage (0..100, one decimal): mark area (from `style.shape`/`size`, limited to 90 % of its cell) over the pattern area.

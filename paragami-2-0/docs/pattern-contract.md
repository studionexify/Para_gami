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

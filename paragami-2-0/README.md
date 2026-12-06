# Paragami 2-0 (branch life-2)

The Paragami Generator with a Blender-style three-column layout. The original Paragami Generator is untouched. The earlier iframe "Pattern lab" has been removed; a new pattern module takes its place.

## Layout

```
 menu bar (File / Edit / View / Help) . design picker . undo / redo
+----------------+-------------------------------+---------------------+
| Generator tools| centre viewport               | Pattern             |
| Shape Board    |  [3D relief ... ]   [3D][2D Pattern]  [Live sync][Export]
| Colour         |  3D canvas  (#cv)             | #pgcol              |
| (left column)  |  or #pg2d (2D pattern editor) | pattern sections,   |
|                |                               | Effects, Print      |
+----------------+-------------------------------+---------------------+
```

Flow: pick a base design (drop-down on top) > basic edits on the left (**Shape**, **Board** size and outline, **Colour**) > advanced edits on the right (pattern, **Effects**, **Print**) on the same board in the centre. The left rail is main's own Part, Board, Flow and Colour tabs; everything advanced lives in the right column.

- The app is the repo's `generator/index.html` (one self-contained file, main's script-driven block engine). It is the source of truth; `paragami-2-0/index.html` no longer exists. The Pattern module, host bridge, menus, left-column handle and Blender layout are spliced in by `python3 src/patch_generator.py` (idempotent, anchored, `--check`), never by hand.
- Column widths are draggable (left handle `--lw`, right splitter `--sw`, `--pgh` when stacked; View > Reset layout). Below 1100 px the columns stack.
- Theme: Blender dark by default, light via View > Switch theme (`window.pgTheme(t)`).

### Host slots for the pattern module

| Hook | Meaning |
|---|---|
| `#pgcol` | Right column, below the Export + Live sync strip. Empty container (shows "Pattern panel loading" until the panel mounts). |
| `#pg2d` | Centre overlay, `hidden` until the 2D view is active. Covers the 3D canvas, which is kept (size and state), never destroyed. |
| `#vw3d`, `#vw2d` | 3D / 2D Pattern toggle buttons (`aria-pressed`). Also under View. |
| `window.__view(v?)` | `__view()` returns `'3d'` or `'2d'`; `__view('2d')` switches and returns the current view. |
| `window.__paragami.setScript(code, name?)` | Set the Generator script and render. With `name` the design is also registered under that name. |
| `window.__paragami.on(evt, fn)` | Events `script` (`fn(code, name)`, debounced, fires for every script change: typing, sliders, undo, presets, `setScript`), `live` (`fn(bool)`), `view` (`fn('3d'|'2d')`), `theme` (`fn(theme)`). Returns an unsubscribe function. |
| `window.__paragami.live` | Live sync state (the button above the column). |
| `window.__paragami.code` | The script `<textarea>`; `.value` is the current script. |

## Pattern module

The right column is a SolidVents-style pattern panel and the centre has a 2D pattern editor next to the 3D view. The pattern lives in the Generator script (a `// @pattern {json}` line plus a block loop), so the panel, the textarea, the sliders, undo and the 3D mesh stay in sync both ways.

- **Pattern design**: pick `Pattern` in the design picker (a fresh first run starts on it; later runs restore `paragami-gen`; choosing a design always loads that design's default script). Any design without an `@pattern` line shows "No pattern in this design" with **Create pattern design**.
- **Create pattern design keeps the left panel's work.** The new script is built on the current one: the header (from the first `/* [Board] */` / `width` line through the `surface(...)` call: width, height, board shape, depth, lobes, turn, seed, edge, outline, topFlow, topSmooth, topRipple, topPattern, topWave) is copied byte for byte, and same-named sliders of the old design carry over (clamped to the pattern slider's range): `gap`, `base`, `rise` (or `amp` / `relief` when there is no `rise`), `top`, `colours`. The Colour tab's palette colours live in the page, not in the script, so they stay as they are. Old-design-only sliders (`cell`, `tile`, `wave`, ...) have no counterpart and are dropped. The design is registered as `Pattern: <mode>`. Create is one undo step. Create never changes `topFlow`.
- **Left and right panels edit the same script**: left edits (board size, shape, colour groups, top surface...) on a pattern design leave the pattern alone and the Canvas Settings mirror follows; right edits rewrite only the `@pattern` line, the seed and the loop, so every left value stays. If `topFlow` (Shape > Top surface > Tops follow one surface) is above 0, the Angle and Fluidity tabs show an inline hint with a **Set to 0** link (an undoable script edit); the Height and Variation tabs do not.
- **Panels** (right column): Gradient Control (tabs Height / Angle / Fluidity / Variation, Noise 0-200 % with a dice that re-seeds, Point / Line / Curve controllers, Center value with its unit, Value / Range, Clear, the Unified Value (default on) and Unify Range (default off) toggles, a `#n` badge and per-controller value when Unified Value is off, and a draggable radius ring on the canvas, default radius 0.25 x min(W,H)), Point Style (with through-holes on the underside), Pattern Mode (layouts and their parameters, Seed), Canvas Settings (Width / Height, mirrors the Generator sliders), Boundary (type None / Circle / Rounded Rect / Custom, Determination Method Center Point / Complete Area / Boundary Clipping, Scale, Offset X / Y), Presets.
- **2D view**: toggle `3D` / `2D Pattern` above the viewport (or View menu, `window.__view('2d')`). Tools: V select, P point, L line, C curve, Z zoom, R ruler; right-click a line adds a point; Delete removes; `Points: N | Hole Ratio: X %` readout. The board is fitted into the view with margin on show, resize and board change (`0` / `Home` / the Fit button refit). The toolbar also has Reset to Defaults (`PG.defaults` of the current mode), Randomize Parameters (seeded, within each parameter's min/max; both undoable), Show cells and a size preview (marks shrink where the Height field is high; export size stays the Point Style size). Ctrl+Z / Ctrl+Shift+Z inside the panel use the panel history, elsewhere the Generator's.
- **How edits reach the 3D blocks**: panel -> `PG.script(spec, currentScript)` -> `__paragami.setScript`. Only the `@pattern` line, the seed value and the loop are rewritten, so Block gap, base, Height range, Top size, Colour groups and the Board block you edited stay. The loop builds cells with `PG.cellsFor` (engine cells passed through the Generator's `__cell` / `__keep`, so non-rectangular boards and `boardEdge` trim apply), samples the targets with `PG.sample` and calls `block()` (or `perf()` when through-holes are on). Height sets the block height (`base + rise * field`), Angle the top tilt, Fluidity smooths height and tilt over neighbours, Variation adds seeded jitter. Up to 6000 pieces (the engine and the Generator share the cap).
- **Effects and Print** are the last two sections of the right column (collapsed by default, same chevron / icon / collapse markup as the pattern sections, available for every design, also when the panel shows "No pattern in this design"). They are the Generator's own panels moved there as they were (ids, listeners and badges unchanged: Effects shows its orange stage count in the header, Print its `!` badge when pieces are steeper than the angle limit). `window.__pgSec('fx' | 'print')` opens a section and scrolls it into view; the Draw view (Effects > Attractors) and the model chip (Print) use it.
- **Live sync** (button above the column): off = panel edits do not touch the script and script edits do not reach the panel; turning it on reloads the panel from the script.
- New spec fields written by the panel: `targets.<t>.unifyValue` (default true), `unifyRange` (default false), `value` (shared centre value), `range` (shared radius), `boundary.method` (`center`|`area`|`clip`), `boundary.scale`, `boundary.offx`, `boundary.offy`. The panel also keeps every controller's `v` / `r` equal while a unify toggle is on, so an engine that ignores the new fields gives the same result.
- Headless tests: without network the 3D pane says "3D preview could not load" because three.js comes from a CDN; `tests/pw_helper.cjs` serves it from `PG_NODE_MODULES` (and `open(file, {gl:true, viewport})` enables SwiftShader WebGL for real 3D screenshots).
- Axis convention is the contract's (+y up, counter-clockwise). The Array mode shows SolidVents' Z offset and angle labels with their sign flipped, but stores contract values.

### Source of truth and how it is spliced

`src/pattern/` holds `engine.js` (pure, one IIFE exposing `PG`), `panel.js`, `panel.css` and `mount.js` (host wiring onto `__paragami`). `python3 src/patch_generator.py` inlines them into `generator/index.html` (host bridge `src/generator/host.js`, menus, `lw.js`, `layout.css`) (idempotent, fails loudly when an anchor is missing, `--check` reports whether the page is up to date): engine.js goes twice (Worker engine text, plus `PG.cellsFor` using `__cell` / `__keep`; and a page script for the 2D editor), panel.css into a `<style>`, panel.js and mount.js into `<script>`s, and it registers the `Pattern` design. After editing anything in `src/pattern/` run the script and commit `index.html`. See [docs/pattern-contract.md](docs/pattern-contract.md) for the `PG` API, spec schema and host object, and `docs/solidvents-behavior.md` for the behaviour reference.

## Other files

- `src/perf_src.js`: the `perf()` cut-through engine primitive (already inside the engine text in `generator/index.html`).
- `src/blender.css`, `src/skin.css`, `src/fonts/`: the Blender theme, the compact skin and Inter 11 px, reference copies (the live layout is `src/generator/layout.css`).
- `docs/`: contract and behaviour notes.

## Tests (`tests/`)

Playwright (Chromium, launched with `--no-sandbox`), against `generator/index.html` via `file://` (set `PG_APP=/path/to/dist/generator/index.html` to test the minified build). three.js and earcut are served from a local `node_modules`: `PG_NODE_MODULES=/path/to/node_modules`. Set `PG_SHOTS` to keep screenshots.

- `test_resp.cjs`: layout, menus, column drags, responsive stacking, 3D/2D toggle, script/live hooks.
- `test_theme.cjs`: dark/light toggle and persistence.
- `test_all.cjs`: clicks through every Generator control, builds every built-in design (50: the 49 originals plus Pattern).
- `test_pattern_integration.cjs`: the pattern module in the real page (panel <-> script <-> 3D mesh, 2D editor, undo, empty state, reload, themes, responsive); also asserts both inlined engine copies are byte-identical to `src/pattern/engine.js` and that `patch_pattern.py --check` is clean.
- `test_pattern_harmony.cjs`: the user's flow end to end (Sunburst, left tweaks, Create pattern design keeps them, left and right edits survive each other, topFlow hint, undo, Effects and Print in the right column, exports, both themes, stacked layouts).
- `test_pattern_engine.cjs`: the `PG` engine in Node (162 checks). `test_pattern_ui.cjs`: the panel against `pattern_harness.html` (real engine).
- `test_root.cjs`: `perf()` script plus every export format.
- `test_perf.cjs`: `perf()` mesh validity over tilings, boards and hole shapes (no browser).

# Paragami 2-0 (branch life-2)

The Paragami Generator with a Blender-style three-column layout. The original Paragami Generator is untouched. The earlier iframe "Pattern lab" has been removed; a new pattern module takes its place.

## Layout

```
 menu bar (File / Edit / View / Help) . design picker . undo / redo
+----------------+-------------------------------+---------------------+
| Generator tools| centre viewport               | Pattern             |
| (left column)  |  [3D relief ... ]   [3D][2D Pattern]  [Live sync][Export]
|                |  3D canvas  (#cv)             | #pgcol              |
|                |  or #pg2d (2D pattern editor) | (pattern panel)     |
+----------------+-------------------------------+---------------------+
```

- `index.html`: the whole Generator, one self-contained file; the repo file is the source of truth (the old `src/patch_*.py` build scripts are gone).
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

See [docs/pattern-contract.md](docs/pattern-contract.md) for the engine API (`PG`), the spec schema, the host object and the UI rules, and `docs/solidvents-behavior.md` for the behaviour reference. Sources live in `src/pattern/` (`engine.js`, `panel.js`, `panel.css`); `src/patch_pattern.py` is the only edit path into `index.html`.

## Other files

- `src/perf_src.js`: the `perf()` cut-through engine primitive (already inside the engine text in `index.html`).
- `src/blender.css`, `src/skin.css`, `src/fonts/`: the Blender theme, the compact skin and Inter 11 px, already inlined in `index.html` (reference copies).
- `docs/`: contract and behaviour notes.

## Tests (`tests/`)

Playwright (Chromium, launched with `--no-sandbox`), against `index.html` via `file://`. three.js and earcut are served from a local `node_modules`: `PG_NODE_MODULES=/path/to/node_modules`. Set `PG_SHOTS` to keep screenshots.

- `test_resp.cjs`: layout, menus, column drags, responsive stacking, 3D/2D toggle, script/live hooks.
- `test_theme.cjs`: dark/light toggle and persistence.
- `test_all.cjs`: clicks through every Generator control, builds every built-in design (49).
- `test_root.cjs`: `perf()` script plus every export format.
- `test_perf.cjs`: `perf()` mesh validity over tilings, boards and hole shapes (no browser).

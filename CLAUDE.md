# Paragami: rules every change must keep

App: `generator/index.html` (engine + app, single file).
After any edit run `node build.mjs` (writes `dist/`).

## Standing design rules (never break)

1. **Fill the board.** The base pattern (every tiling and every preset) covers the whole board outline, whatever its shape (convex or not, with holes). Cells are trimmed to the outline; only the gap/offset is left at the edge. Default edge mode is `trim`.
2. **No sharp corners on organic or fluid designs.** If the board shape or the design is organic, every footprint, neck and mouth is rounded; nothing in a fluid design may have a hard corner.
3. **Any number of colours.** Colours are plain hex values (`#rrggbb`) with no names by default; the user can add or remove as many as they like. Never cap the count or store names.
4. **Two exports.**
   - *Pieces by colour*: one file set per colour plus `LAYOUT/layout.svg`; each piece has its number debossed on the underside.
   - *Whole board*: the full design on its plate, no layout SVG and no numbers. Optional plate split into parts; seams run only through the channels between pieces, so no piece is ever split across two plate parts.
5. **Show the real overhang angle.** The app reports the measured overhang (from vertical, from the real mesh) per piece and overall against a user limit, so bending, leaning or twisting can be tuned to avoid supports.

Also: every wall, ribbon, groove rib or line is at least 0.8 mm wide; the controls run Part → Board → Flow (the Part tab shapes one element with `part()`, the Board tab sizes the board and its pattern scale, the Flow tab lays parts out); overhang past the limit is flagged, never blocking; parts keep 0.8 mm clearance above the base; tops follow one wave; everything is numbered; patterns are original; default board 300 × 300 mm.

## Pattern design (right column)

- A *Pattern design* is a normal script: a `// @pattern {json}` line plus a loop over `PG.cellsFor`; it uses `block()`/`perf()` and so keeps every rule above. Source: `paragami-2-0/src/` (engine, panel, host); `paragami-2-0/src/patch_generator.py` is the only way it enters `generator/index.html`. Run it after editing the sources, then `node build.mjs`.
- Rule 1 holds for every board shape, present and future: the Boundary only decides where the marks go; cells outside it stay as plain base blocks, so the whole board outline is always covered. `PG.inBoundary(spec, W, H)(cell)` applies the Boundary method (center/area/clip) and is the one rule both the 3D script and the 2D editor use; the Effects fill mask only lowers blocks, never removes them. A Pattern script saved with an older loop gets the current loop when it loads (slider lines kept).
- A design is progressive: no panel button replaces it. *Create pattern design* adds the pattern block (from `const pspec =` to `// @pattern end`) after the design, declaring only the sliders the design lacks; the design and its name stay. Pattern edits rewrite only that block, so work above and below it is kept. The added pattern drives the design's own pieces inside the Boundary (`PG.drive()`: height x (pkeep + (1 − pkeep)·h), the block's own `pkeep` slider, 60 % by default, so the design stays recognisable; colour group `bands(h, colours)`; recorded block/loft/part pieces are rebuilt from new options so the top flow and Effects keep it), and fills only the free board: cells that overlap a design piece are skipped (`PG.taken()`), so no two pieces share a place. Picking another design or Reset is undoable, name included.
- Edge slivers (pieces cut by the outline below 2.5 mm inradius, or `grid()` pieces under its relative min size) are never just dropped: `__mend` joins each to a neighbour as one convex piece, or splits it between neighbours; a printable piece nobody can take stays as its own. Seeded Pattern modes also let an edge cell under 2.6 mm inradius give up its seed. Only slivers that fit no neighbour convexly remain (e.g. 3 x 7 mm triangles of Pinwheel); `test_pattern_integration.cjs` checks coverage on rectangle, circle and heart.
- Rule 2 holds for every Pattern design: the script of an Organic mode passes `round: 2.5` to `block()`/`perf()` (every other mode `round: 0.8`, which blunts slivers), and `block()`/`perf()` also round by 2.5 mm by default on an organic board shape (blob, pebble, coast, cloud, wavy, flower, leaf, drop, egg, heart, crescent). `data.sharp` reports the sharpest footprint corner; `test_pattern_integration.cjs` fails if any mode drops below 120°.

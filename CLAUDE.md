# Paragami: rules every change must keep

Apps: `generator/index.html` (engine + app, single file), `paragami2/index.html` (lab; engine copied by `paragami2/sync_engine.py`).
After any engine edit run `python3 paragami2/sync_engine.py`, then `node build.mjs` (writes `dist/`).

## Standing design rules (never break)

1. **Fill the board.** The base pattern (every tiling and every preset) covers the whole board outline, whatever its shape (convex or not, with holes). Cells are trimmed to the outline; only the gap/offset is left at the edge. Default edge mode is `trim`.
2. **No sharp corners on organic or fluid designs.** If the board shape or the design is organic, every footprint, neck and mouth is rounded; nothing in a fluid design may have a hard corner.
3. **Any number of colours.** Colours are plain hex values (`#rrggbb`) with no names by default; the user can add or remove as many as they like. Never cap the count or store names.
4. **Two exports.**
   - *Pieces by colour*: one file set per colour plus `LAYOUT/layout.svg`; each piece has its number debossed on the underside.
   - *Whole board*: the full design on its plate, no layout SVG and no numbers. Optional plate split into parts; seams run only through the channels between pieces, so no piece is ever split across two plate parts.
5. **Show the real overhang angle.** The app reports the measured overhang (from vertical, from the real mesh) per piece and overall against a user limit, so bending, leaning or twisting can be tuned to avoid supports.

Also: parts keep 0.8 mm clearance above the base; tops follow one wave; everything is numbered; patterns are original; default board 300 × 300 mm.

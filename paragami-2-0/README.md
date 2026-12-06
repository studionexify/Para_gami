# Paragami 2-0 (branch life-2)

Mirror of the published artifact "Paragami_2-0". The original Paragami Generator is untouched.

- `index.html`: Generator root, with the new `perf()` cut-through primitive (engine is identical to the lab's).
- `paragami2/index.html`: Pattern lab with the new layers (Ridged, Image, Drawn), finishes (dither, halftone, contour), tilings (rect, voronoi, sunflower), Cut tab (plate, web, knockout) and 8 new presets.
- `src/`: `perf_src.js` engine primitive, `patch_lab.py` and `snip/` that build the lab from the previous lab.
- `tests/`: mesh test (`test_perf.cjs`), lab regression (`test_lab.cjs`), UI (`test_ui.cjs`), root (`test_root.cjs`). Paths inside are scratch-pad absolute; edit before running.

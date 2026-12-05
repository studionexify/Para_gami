# Pattern-engine study: Book of Shapes · SolidVents · Grainrad

How three generative tools build form, texture and pattern, and what each lends Paragami.
Studied 2026-12-05 from each site's live page data and shipped JS bundle.

---

## 1. Book of Shapes (bookofshapes.com): a node graph of math and geometry

**Engine**
- Every pattern is a **dataflow graph** (`graphData`: `nodes` + `connections`), rendered by one `PatternPlayer`.
- The 74 `grid`-tagged patterns use 100+ node types:
  - math: `multiply`, `add`, `lerp`, `remap`, `clamp`, `mod`, `power`, `ease`, `select`;
  - fields: `noise`, `random`, `radial-falloff`, `oscillator`;
  - point sets: `grid-points`, `jitter-points`, `polar-to-xy`, `isometric-positions`;
  - geometry: `rect`, `circle`, `arc`, `polyline`, `mesh-lines`;
  - composition: `compose`, `repeat`, `tile`, `crop`, `stack`, `map-mask`.
- **UI = the exposed nodes.** Any `number` node flagged `exposed` becomes a slider; `options` turns it into a segmented picker. A pattern usually has 6–20 controls.
- A `notes` node in each graph states the design rule in plain language. Those notes are the real documentation.

**Recurring controls** (they show up across most patterns)

| Control | Role |
|---|---|
| Columns / Rows / Format | lattice and sheet ratio |
| Seed | every random value is a hash of (position, seed), so the same seed gives the same picture |
| Phase | moves the pattern through one cycle; 0 and 1 give the same picture; it drives the animation |
| Turn / Angle | rotates the whole field |
| Noise · Noise Scale · Noise Drift | smooth variation; the scale is "hills per sheet", so it is independent of size |
| Curve [Linear/Exp/Ease In/Ease Out/S/Wave/Steps] + Strength | one shaping curve read at each element's position *t* |
| **Fill · Fill Angle · Fill Edge · Fill Noise · Fill Noise Scale · Fill Direction** | the shared **Fill Mask** sub-graph (below) |

**Fill Mask: the reusable "thinning" logic** (decoded node by node)
```
u,v      = x/W, y/H                          // −½..½
(ax,ay)  = polar(FillAngle)
depth    = ½ − (u·ax + v·ay)/(|ax|+|ay|)     // 0 = kept side, 1 = far corner
dice     = fract(sin(x·7919.31 + y·3371.97 + (seed+6)·311.77)·43758.55)
nz       = clamp(noise(x·f + seed·17.31, y·f)·0.75 + ½)   // f = 4/(NoiseScale·max(W,H))
d        = lerp(dice, nz, FillNoise)          // white noise ↔ smooth noise
directed = (depth + Edge·d) / (1 + Edge)      // gradient with a frayed edge
keep     = lerp(d, directed, FillDirection) < Fill
```
- One mask covers four looks: random thinning, smooth patches, a clean directional wipe, and a frayed wipe.
- When an element spans several points (lines, cells), it is kept only if **all its points are kept**. "Equal positions give equal dice", so neighbouring elements agree.

**Geometry tricks worth reusing**
- **Edge-consistent cell subdivision** (Hatch Cells, Ribbon Grid, String Corners). Split points sit at fixed fractions of each shared edge, so the bands of neighbouring cells meet and run on as continuous ribbons.
- **Refine grid** (Woven Grid): warp a coarse lattice, then subdivide each cell bilinearly. The lines bend only at cell borders, which gives a woven look.
- **Size field via corner sliding** (Hex Strands): move every vertex along the slope of a noise field. Cells shrink at the peaks and swell in the dips, and **stay convex** because neighbours move together.
- **Pixel Field**: size = 1 − distance-metric(focus), with a choice of metric (diamond |u|+|v|, circle, square max, band |u| or |v|). Then falloff, then noise, then cutoff, then **Steps** (quantize).
- **Packed Grid** (Corner Grid, Backpack Grid): random k×k merged blocks inside a fixed lattice.

---

## 2. SolidVents (solidvents.com/app): layouts × shapes × four gradient channels drawn by hand

**Pipeline**: `pattern (layout) → points → per-point size / spacing / angle / shape-morph → boundary clip → SVG/DXF/STEP`.

**Layouts (`pattern`)**
- `array`: square or staggered, with spin step and flip-alternate options.
- `random`: Poisson spacing via `minDistance`.
- `spiral`: even spacing, radial bias.
- `concentric`: ring spacing.
- `fibonacci`: 137.5°, density.
- `cross_lines`: two angled line families.
- `path`: copies along a user-drawn curve.
- `voronoi`: cell size, irregularity, gap, corner radius.
- `flow_lines`.
- `free_canvas`.

**Point shapes**: circle, rect, polygon(n, corner radius), star(points, inner ratio), and custom-drawn.

**The core idea: control elements drive four channels**
- Each channel (**Size, Spacing, Angle, Shape-morph**) has its own list of control elements that you draw on the canvas: `point`, `line`, `curve` (quadratic), and `polyline` (spline, optionally closed).
- Per element: `influence` radius, `targetValue`, `hardEdge`, `fillClosed`, `singleSide`, `infiniteExtend`.
- The factor at a point (from the decoded bundle):
  ```
  dist   = distance(point, element)        // point/segment/bezier/spline
  if infiniteExtend: extend line ends to infinity
  if singleSide:     only one side of the line counts
  if fillClosed and inside closed polyline: dist = 0
  f      = hardEdge ? (dist < R ? 1 : 0) : 1 − min(1, dist/R)
  factor = max over elements;  value = base + (target − base)·factor
  value *= 1 + noise·(hash(x,y,seed) − ½)        // per-channel noise, "random" or "wave"
  ```
- **The image is a fifth driver.** Any channel can read a background image's luminance (invert, contrast). That is how halftones are made.
- **Dropout**: random removal with a direction, like a Fill Mask.
- **Shape morph**: lerp each point's outline from the start shape to the target shape (rect → circle → star) by factor.
- **Manufacturing**: STEP solid or surface, **STP Split** (rows × cols tiles so CAD doesn't choke), and a **draft angle** on the side walls so the part releases from a mould.

---

## 3. Grainrad (grainrad.com): image → per-cell value → quantized mark, on WebGPU

**Pipeline**: `input (image · video · webcam · 3D) → pre-process → effect shader → post-process → export (PNG · SVG · GIF · video · Three.js)`.
- **Pre-process**: brightness, contrast, saturation, hue, gamma, sharpen, blur, **edge enhance**, **brightness mapping** (a tone curve), quantize colours.
- **Effects** (one WGSL fragment shader each):
  - ASCII, with a character set, shape matching and a font atlas;
  - **Dithering**: ordered Bayer 2/4/8/16, clustered dot, blue noise, interleaved gradient, and error diffusion (Floyd–Steinberg, Atkinson, JJN, Stucki, Burkes, Sierra ×3), against palettes such as GameBoy-4, C64-16, PICO-8, Risograph-5 and Newspaper-2;
  - **Halftone**: rotate the coordinates by the screen angle, take the distance to the nearest grid point (circle, square, diamond or line metric), and ink where `dist < sqrt(value)·½`. The sqrt keeps coverage perceptually linear. CMYK runs one screen per channel;
  - Dots, **Contour** (iso-lines of luminance), **Blockify**, Threshold, Crosshatch, **Voronoi** (3×3 neighbour search returning the nearest and second-nearest distance, so cell edges come from `d2 − d1`), noise field, pixel sort, wave lines, matrix rain, VHS.
- **Post-process**: bloom, grain, scanlines, chromatic aberration, CRT curve, vignette.
- **Three.js export maps brightness to depth (`depthScale`).** That is a relief, which is exactly Paragami's job.

---

## 4. Shared principles

1. **Small typed core, big combinatorial space.** Layout × field × shaping curve × mask × quantizer. Every stage is independent, so N stages give a product of looks.
2. **Every random value is a hash of position and seed.** Results are deterministic and reproducible, neighbours agree, and the seed is just another slider.
3. **Normalised units.** Noise scale is "features per sheet", and positions are −½..½. Controls keep their meaning when the size changes.
4. **Shaping curves and Steps quantization** sit between the field and the output.
5. **Masks are separate from fields**, and are applied per element with an all-corners-agree rule.
6. **Direct manipulation.** SolidVents lets you draw the gradient, which is faster than tuning ten sliders.
7. **Presets plus randomize** are the entry ramp, and exposed sliders are the depth.
8. **The output respects the medium.** SolidVents has STEP split and draft angle; Grainrad has palettes with fixed colour counts.

---

## 5. What this means for Paragami (a block's height, top and colour come from a field)

The current generator already has stage 1 (presets are scripts over `cell.u/v/r/a` using `noise` and `fbm`). The gain is in adding the **shared stages that every preset passes through**:

| # | Feature | Source | Paragami form | Cost |
|---|---|---|---|---|
| A | **Attractors** you draw on the board | SolidVents control elements | click a point, drag a line or curve, lasso a closed area; per element: radius, target height, hard edge, fill inside; channels = **height · top tilt · top size · colour** | medium |
| B | **Fill Mask** | Book of Shapes | thin blocks toward an angle with a frayed edge. Thinned blocks either **drop to the base height** or **are left out** (the backboard shows through) | small |
| C | **Shape curve + Steps** | BoS Curve / Pixel Field | remap the height through Linear, Ease, S, Wave or Steps. Steps gives terraces, and fewer distinct heights mean easier printing | small |
| D | **Image → relief** | Grainrad | upload a photo or logo; per-cell luminance with contrast, gamma, edge enhance and invert; then **dither into the colour groups and height levels** (Floyd–Steinberg/Atkinson over the cell neighbourhood, Bayer for an ordered look) | medium |
| E | **Edge-consistent sloped tops** | BoS Ribbon/Hatch | slope each top toward a neighbour-consistent direction so the facets join into **continuous ridges across blocks** | medium |
| F | **Phyllotaxis / Voronoi layouts** | SolidVents, Grainrad | seed points → Voronoi cells with a constant inset gap | medium, but see the caveat |
| G | **Phase animation in the preview** | BoS Phase | loop a preview of the field moving, then freeze a frame to export | small |
| H | **Split export + glue-up sheets** | SolidVents STP Split | tile the board into bed-sized panels | small |

**Caveats**
- **F against the "geometrically perfect gaps" rule.** A Voronoi inset keeps the gap width constant, but every cell has a different shape, so print-bed packing and the numbered assembly get harder. Recommendation: offer only centroid-relaxed (Lloyd) Voronoi, flagged "organic".
- **D needs height levels to stay printable.** A photo has 256 tones; Paragami wants 5 colours and roughly 6–12 heights. Dithering across *cells* (not pixels) is what keeps a portrait readable at 40 mm blocks. Expect ~20×20 cells to be the lower limit for a face to read.
- **A per-block "angle" channel** has no meaning for flat-top prisms, so it maps to **top tilt** instead.

**Recommended build order**: C → B → A → D. Each step is a stage after the preset, so all 21 presets gain from every step.

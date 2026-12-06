# SolidVents pattern editor - observed behaviour (clean-room functional spec)

Method: black-box driving of the live app (headless Chromium 1920x1000) and reading only (a) visible labels,
(b) DOM `<input>` attributes (min/max/step/value), (c) the on-canvas readout `Points: N | Hole Ratio: P%` and
(d) screenshot pixels (blob detection: centroids/areas converted to mm). No scripts, source maps, storage or assets
were exported or read. Skipped by instruction: AI Custom, Marketplace, Pro/Advanced items, Login, Upgrade, Export.
Everything below is *measured*; formulas marked **(fit)** were fitted to measured point positions (typical residual
0.2-0.4 mm = pixel noise); anything not measured is in "Unknowns" at the end.

## 0. Conventions

- Canvas coordinates: mm, origin = top-left, +X right, +Z (screen Y) DOWN. **Pattern origin = canvas centre**
  (all grids/rings/spirals are anchored at the centre, offset 0 puts a node exactly on the centre).
- Angles in degrees, **positive = clockwise on screen** (Y-down). Angle 0 = +X (east).
- "Shape fully inside canvas" test: a shape is kept only if its whole outline lies inside `[0,W]x[0,H]`, boundary
  inclusive (a 10 mm circle whose edge touches the canvas edge is kept; 0.5 mm further out is dropped; a shape larger
  than the canvas gives 0 points). Exception: modes that clip (Cracks, Flow Lines) and any active Boundary (section 9).
- The readout `Points` = number of kept shapes (cells/lines/layers for Cracks/Flow Lines/Free Canvas).
  `Hole Ratio` = (union area of kept shapes) / (canvas area, or boundary area when a Boundary is active) x 100, 1 decimal
  (see section 10).
- Panel layout (right column, top to bottom): **Gradient Control**, **Point Style**, **Pattern Mode**.
  Left column: Repository (presets/save - out of scope), **Canvas Settings**, **Boundary**, **Background Image**.
  Top bar: Reset to Defaults, Randomize Parameters, Ruler (R), Canvas Zoom (Z), Undo, Redo, (Upgrade, Export, Login = out of scope).
- All numeric inputs are `type=number step=any` "scrub" fields. Hover tooltip: *"Scroll or drag sideways to adjust —
  Adjust: wheel / drag sideways; Fine: hold Ctrl; Coarse: hold Shift."* HTML min/max below are the DOM attributes
  (blank = none). Out-of-range typed values are clamped on commit (verified for canvas size and Count fields).
- Dropdowns for Pattern Mode / Arrangement / Point Shape are custom popups; Boundary Type, Determination Method,
  Target Shape, Spin By, Edge Style, Layer Dist. are native `<select>`.
- Determinism: everything is a pure function of the parameters plus a hidden seed. Re-entering the same values gives
  the identical drawing. Seeds only change via the dice buttons (Random Count, Cracks Cell Size), the Noise
  "randomize" button and Randomize Parameters.

## 1. Defaults and the two start states

- First load of /app?from=site shows a *demo state*: Array/Diamond, circle d=19, X=17, Z=18, a Size point controller
  near the left-middle (small holes left, large right), 391 points, 33.5 %. **Reset to Defaults** gives the clean
  state below (no controllers, all noise 0, boundary None, canvas 500x500). Reset does NOT restore the point colour
  (observed colour stayed at whatever Randomize had set).
- Clean default: Pattern Mode = Array, Arrangement = Square, Shape = Circle, Diameter 25 mm, Rotation 0, colour #F7BB3B,
  X/Z spacing 35, offsets 0, Rotation 0, Cross-Row Spin 0, Spin By = Row. Result: 13x13 = **169 points, 33.0 %**.
  (169 x pi x 12.5^2 / 250000 = 33.18 %; the app shows 33.0, see tessellation note in section 10.)
- Default per-mode results at 500x500, circle d=25 after Reset (mode switched only):

| Mode | Points | Hole ratio |
|---|---|---|
| Random | 85 | 16.5 % |
| Array (Square) | 169 | 33.0 % |
| Path | 50 | 8.4 % |
| Spiral | 200 | 31.6 % |
| Concentric | 102 | 19.9 % |
| Fibonacci | 300 | 52.2 % |
| Cross Lines | 145 | 28.3 % |
| Cracks | 105 | 81.3 % |
| Flow Lines | 41 | 32.8 % |
| Free Canvas | 0 | 0.0 % |

## 2. Canvas Settings

| Field | Default | min | max | Notes |
|---|---|---|---|---|
| Width (mm) | 500 | 10 | 10000 | clamped on commit (5 -> 10, 20000 -> 10000) |
| Height (mm) | 500 | 10 | 10000 | same |

- Canvas is drawn auto-fitted and centred (dashed frame). At 500x500 the scale is 859 px / 500 mm = 1.718 px/mm.
- **Sync All Parameters** = toggle button (amber when on, `aria-pressed`). Default off. When ON, changing Width/Height
  scales every length parameter by the same factor so the pattern is identical in proportion: 500->1000 turned
  Diameter 25->50, X/Z spacing 35->70, kept 169 points / 33.0 %. When OFF, resizing the canvas only changes how many
  nodes fit (500->1000 with sync off at fixed 50/70 params still 169 points, back at 500: 49 points).
- Default controller radius (see 5.1) = 0.25 x min(W,H): measured 125 at 500x500, ~247 at 1000x1000, ~59 at 250x250, ~122 at 1000x500 (so min, not max/width).

## 3. Point Style

Shape picker = 5 icon cards: **Circle, Rectangle ("Rounded Rect"), Polygon ("Hex"), Star, Custom ("slot/curve")**.
Colour swatch (hex text field + picker). For Cracks / Flow Lines / Free Canvas the shape picker is replaced by a fixed
read-only label ("Stone Cracks (Voronoi)", "Flow Lines", "Free Canvas") and only Colour remains.

| Shape | Params (default / min / max) | Geometry (measured) |
|---|---|---|
| Circle | Diameter 25 (min 0.1) ; Rotation 0 deg | circle, tessellated for area |
| Rectangle | Width 15 (0.1) ; Height 15 (0.1) ; Corner R 4 (0 .. min(W,H)/2 = 7.5) ; Rotation 0 | W x H box centred on node, rounded corners. W/H/CornerR each have a lock-icon toggle (aspect lock). Switching from Circle d=25 resets to 15x15. |
| Polygon | Diameter 25 ; Sides 6 (3..20) ; Corner R 0 (0 .. R*sin(pi/n) = 6.2 at d=25,n=6) ; Rotation 0 | regular n-gon, **circumscribed** diameter = Diameter, **first vertex at top (-Z)** at rotation 0 (hex is pointy-top: bbox 34.6 x 40 for d=40). Triangle: apex up. n=4 is a diamond. |
| Star | Diameter 25 ; Points 5 (3..20) ; Inner Ratio % 50 (10..90) ; Corner R 0 (0 .. 3.7 at defaults) ; Rotation 0 | outer radius = Diameter/2, inner radius = Inner Ratio % of outer, vertex up. Area check d=40, 5pts, 50 %: 580 mm2 (= n*R*r*sin(pi/n) = 588). |
| Custom | "Edit Custom Shape" (vector editor), Diameter 25, W-lock/H-lock toggles, Rotation | empty custom shape draws nothing (0 visible points). |

- Shape **Rotation** (deg, clockwise) rotates each shape about its own centre; it is added to Angle-gradient and
  Cross-Row-Spin rotation and (when enabled) Rotate-to-Path.
- Colour: Randomize Parameters changes it (see Unknowns for a colour change seen after choosing a Boundary).

## 4. Pattern modes (one subsection per mode)

All "Rotation" below that live in the Pattern Mode panel rotate the **layout** about the canvas centre (clockwise),
not the shapes (shape rotation is in Point Style).

### 4.1 Array
Arrangement dropdown: Square (default), Diamond, Hex.

| Param | Default | min | Unit | Meaning |
|---|---|---|---|---|
| X Spacing | 35 | 0.1 | mm | horizontal pitch (see per-arrangement below) |
| Z Spacing | 35 | 0.1 | mm | vertical pitch |
| Grid Offset X | 0 | - | mm | shifts whole grid right (+) |
| Grid Offset Z | 0 | - | mm | shifts whole grid DOWN (+) |
| Rotation | 0 | - | deg | rotates whole lattice about canvas centre, clockwise (verified 30/45/90; lattice vectors (50,0)->(43.3,25) at 30) |
| Cross-Row Spin | 0 | - | deg | per-shape extra rotation = index x spin (see below) |
| Spin By | Row | - | select | Row / Column / Both (checker) |

Node positions, centre of canvas = (0,0) in the lattice, i,j integers:
- **Square**: (i*X, j*Z). Verified X=60,Z=50: columns 10,70,...,490; rows 50,100,...,450.
- **Diamond**: only nodes with (i+j) even of the Square(X,Z) lattice: in-row pitch **2X**, alternate rows shifted by **X**,
  row pitch **Z**. (X=60,Z=50 -> row y=50: 10,130,250,370,490; row y=100: 70,190,310,430; 41 points.)
  First-load demo uses Diamond X=17,Z=18.
- **Hex**: row pitch **Z/2**, in-row pitch **2X**, alternate rows shifted by **X** (X=60,Z=50: rows every 25; row y=250: 10,130,250,...;
  row y=225/275: 70,190,...; 85 points). So Z is the vertical distance between nodes in the *same* column.
- Nodes outside the canvas (shape not fully inside) are dropped; counting is inclusive at the edge. Rotating the lattice
  45 deg at X=Z=50,d=10 changed 81 -> 85 points (more nodes fit when rotated).
- Cross-Row Spin: shape rotation = (index) x Spin, index relative to the centre row/column (row j=0 = centre row has 0 deg;
  tested Spin=20: rows at -3..+3 had -60..+60 deg). "Row" -> index j; "Column" -> index i; "Both (checker)" -> (i+j).
  Positive spin = clockwise. This is cumulative (Spin=45 rotates 0,45,90,135,... not alternating +/-).

### 4.2 Random
| Param | Default | min | max | Notes |
|---|---|---|---|---|
| Count | 100 | 1 | 20000 | target number of random candidates; dice button next to it re-rolls the seed |
| Min Dist (mm) | 20 | 0.1 | - | min **centre-to-centre** distance; measured min nearest-neighbour 19.7 at setting 20 |

- Candidates are uniform over the whole canvas rectangle (not inset); those whose shape is not fully inside are dropped,
  so Points < Count (d=25: 85 of 100; d=10: 92-93). With Min Dist 20 and large Count the field saturates (Count 1000 -> 399 points
  at d=10, same for 20000), i.e. dart-throwing with a bounded attempt budget.
- Sequence is seeded and prefix-stable: the Count=50 pattern is a subset of the Count=100 pattern (46/46 identical positions).
  Same Count+seed -> identical pattern. Dice button changes the seed (3 clicks, 3 different patterns).
- Min Dist 0.1/5/20/40/60 at Count 100, d=10 -> 93/93/92/89/44 points.

### 4.3 Path
Controls: **Edit Path** button (vector editor; default path shown as "(Default: Circle)"), Total Count, Path Layers, Rotate to Path toggle.
| Param | Default | min | max |
|---|---|---|---|
| Total Count | 50 | 1 | 50000 |
| Path Layers | 1 | 1 | 200 |

- Default path = circle of radius **150 mm** (0.3 x 500) about the centre, points equally spaced by arc length, first point at angle 0
  (east), clockwise (50 points -> 7.2 deg step; hole 8.4 % at d=25 because neighbours overlap).
- Path Layers > 1: each extra layer is an offset copy of the path. The little icon button next to Path Layers opens
  advanced controls: **Layer Offset (mm, default 20)**, **Layer Shift (mm, 0)**, **Spacing Inc. (mm, 0)**, **Layer Dist.** select
  (`Keep Density` default / `Keep Count`).
  - Keep Density: points per layer scale with that layer's length (circle radius 170 -> round(50*170/150)=57, 190 -> 63; 3 layers = 170 points).
    Keep Count: every layer has Total Count points (3 x 50 = 150).
  - Quirk: with the advanced popup closed layers go **outward** by 20 mm; with the popup open and Layer Offset = +20 they go **inward**
    (130,150...); typing -20 gives outward again. Treat sign of Layer Offset as direction (+ inward / - outward) when the popup is open.
  - Layer Offset 30: radii 150/120/90 (inward). Spacing Inc. 5 reduced points (108 vs 130 for 3 layers).
- Rotate to Path (toggle, default off): shapes rotate to the path tangent (see 4.5 for the measured relation).

### 4.4 Spiral
| Param | Default | min | max | Unit |
|---|---|---|---|---|
| Radius | 220 | 1 | - | mm (outer) |
| Loops | 5 | 0.1 | - | turns |
| Inner Radius | 0 | 0 | = Radius (220) | mm |
| Radial Bias | 1 | 0.05 | - | exponent |
| Count | 200 | 1 | 50000 | |
| Rotation | 0 | - | - | deg, clockwise |
| Even Spacing | ON (amber) | toggle | | |
| Rotate to Path | off | toggle | | |

Fitted model (**fit**, mean residual 0.35 mm on N=20..200, loops 2/5, bias 0.5/1/2, inner 0/100):
- curve: `r(theta) = Rin + (R - Rin) * (theta / Theta)^bias`, `Theta = 2*pi*Loops`, angle measured clockwise from east, plus Rotation.
- Parameter t along the curve for node k (0-based) of N:
  - if Rin > 0: `t_k = k / (N-1)` (first node at r = Rin, angle = Rotation; last at r = R)
  - if Rin = 0: `t_k = (k+1) / N` (the centre point is skipped; last node at r = R, angle = Rotation + 360*Loops)
- "t" is **arc-length fraction** when Even Spacing is ON (nodes equally spaced along the curve, r^2 ~ linear in k),
  **angle fraction** (theta = t*Theta, r follows the bias law) when OFF (equal angular steps: N=12, loops 2: 60 deg steps, r = 18.3*(k+1)).
- Nodes whose shape is not fully inside the canvas are dropped. Radius 220 + shape d=25 stays inside the 500 canvas.
- Radius <= Inner Radius collapses to a ring at r~Rin.

### 4.5 Concentric
| Param | Default | min | Unit |
|---|---|---|---|
| Rings | 4 | 1 (max 1000) | |
| Point Spacing | 30 | 0.1 | mm (arc length between points) |
| Ring Spacing | 50 | 0.1 | mm |
| Rotation | 0 | - | deg |
| Rotate to Path | off | toggle | |

- Ring i (i = 1..Rings) has radius `i * RingSpacing`, with `n_i = floor(2*pi*r_i / PointSpacing)` points
  (defaults: 10,20,31,41 -> 102). Points at angle `Rotation + k*360/n_i`, k=0..n_i-1 (a point on the +X axis when Rotation=0).
  Rings bigger than the canvas keep only the points whose shape fits (Rings 10, spacing 30: ring r=300 only 7 of 37).
- Rotate to Path ON: shape rotation = tangent angle = (angular position + 90 deg) clockwise (measured: node at 36 deg -> long axis 126 deg, at 180 deg -> 90 deg).

### 4.6 Fibonacci (Vogel spiral)
| Param | Default | min | max |
|---|---|---|---|
| Count | 300 | 1 | 100000 |
| Angle (deg) | 137.5 | - | - |
| Density (mm) | 12 | 0.1 | - |

- Node k = 1..Count: `r_k = Density * sqrt(k)`, `theta_k = k * Angle` (deg, clockwise from east). k=1: r=12 at 137.5 deg; k=2: r=17 at 275 deg;
  k=300: r=207.8. Nodes whose shape is not fully inside are dropped (Count 2000 -> 541 points). Angle 90 gives 4 spiral arms.
- Count has no cap issue other than max 100000 (clamped).

### 4.7 Cross Lines
| Param | Default | min | Unit |
|---|---|---|---|
| Left Angle | 45 | - | deg |
| Right Angle | -45 | - | deg |
| Left Spacing | 40 | 0.1 | mm |
| Right Spacing | 40 | 0.1 | mm |
| Rotation | 0 | - | deg |
| Cross-Row Spin | 0 | - | deg |
| Spin By | Right Lines | - | select: Left Lines / Right Lines / Both (checker) (values col/row/both) |

- Two families of infinite parallel lines through the canvas centre. Family A direction angle = LeftAngle + Rotation (clockwise from east),
  spacing = **perpendicular** distance Left Spacing; family B likewise with Right values. Points sit at all intersections (one shape per intersection),
  kept if the shape fits. With unit normals `n_A = (-sin a, cos a)`, lattice nodes solve `n_A . p = i*sA`, `n_B . p = j*sB` (centre-anchored, i,j integers).
  Verified against 6 parameter sets (145/103/51/147/153/153 points, max residual 0.4 mm except where edge shapes were hidden).
- Cross-Row Spin rotates each shape by (line index) x Spin; Spin By selects whether the Left-line index, Right-line index or their sum is used (same pattern as Array).

### 4.8 Cracks (Stone Cracks / Voronoi)
| Param | Default | min | max | Unit |
|---|---|---|---|---|
| Cell Size | 60 | 2 | - | mm; dice button re-rolls seed |
| Irregularity | 60 | 0 | 100 (clamped, 150->100) | % |
| Crack Width | 5 | 0 | - | mm |
| Corner Radius | 2 | 0 | - | mm |
| Rotation | 0 | - | - | deg |

- Shapes are the Voronoi **cells** (they are the holes); the cracks (gaps) between them have width Crack Width. Cells touching the canvas edge are
  **clipped** to the canvas (inset by half a crack width), not dropped. Points = number of cells (105 at defaults).
- Seeds: a hex (honeycomb) lattice with nearest-neighbour distance = Cell Size, jittered by Irregularity (0 % = perfect pointy-top hexagon honeycomb,
  rows 0.866*CellSize apart). Cell counts: cell 30/45/60/90/120/250/500 -> 351/168/105/46/29/8/6 points (~ (500/cs + 2)^2 for small cs).
- Hole ratio = cell area / canvas: crack 0/2/5/10/20 -> 99.6/92.2/81.3/64.8/38.2 %; cell 30..500 -> 66.5..95.4 %; Corner Radius 0/2/10/30 -> 81.4/81.3/79.1/76.6 %.
  Crack Width >= ~10 starts deleting small cells (102/92 points at 10/20).
- Gradient tabs: Size and Spacing active; **Angle and Shape tabs are disabled (dim)**.

### 4.9 Flow Lines
Gradient tabs are renamed **Width / Spacing / Bend / Direction** (Direction is a Pro-flagged "Free to try" tab with only Line/Curve tools,
"Corner Fillet (mm)" 0, "Clear Controls").
| Param | Default | min | Notes |
|---|---|---|---|
| Line Spacing | 12 | 0.5 | mm, pitch between parallel lines |
| Line Width | 4 | 0.1 | mm |
| Rotation | 0 | - | deg clockwise (45 -> lines run top-left to bottom-right) |
| Edge Style | Flat Cut | - | select: Flat Cut / Round Caps / Follow Boundary |
| Invert Lines & Gaps | button | | swaps the drawn lines and the gaps (visual only; readout unchanged) |

- Lines span the full canvas, centred (a line passes through y=250 when count is odd; 41 lines at 12 mm: y = 250 + 12k, k=-20..20).
  Points = number of lines that intersect the canvas (500/12 -> 41; spacing 6/20/50/100/500 -> 83/25/9/5/1; Rotation 15/45 -> 51/57 (short corner
  slivers are dropped)). Hole ratio = line area / canvas (width 1/4/8/12/16 -> 8.2/32.8/65.7/97.8/99.2 %; capped by overlap).
- Round Caps: line ends rounded at the canvas edge; Follow Boundary: ends follow the active Boundary (no visible difference without one).
- Controllers: Width tab (point at centre, Center Scale 0.5) thins lines near the controller (linear falloff like Size);
  Spacing tab pinches lines toward the controller; Bend tab (Center Angle default **45**) bends lines in an S-curve around the controller;
  Direction tab = drawn guide lines/curves.

### 4.10 Free Canvas
- Panel: button "Open canvas and draw" ("Edit canvas" once content exists) + "(Canvas is empty)". Opens a modal **vector editor** (with a 12-step intro tour).
  Header: Tour, Mirror, Smart Snap, Snap to Grid (mm), Canvas Zoom, Undo, Clear. Left tools: Selection (V), Direct Select (A), Pen (P), Circle, Rect, Poly, Star,
  Import SVG/DXF, boolean Union / Subtract / Intersect / Exclude. Right: Layers list, Properties (Width/Height mm with link, Scale %, Rotate deg).
  Clicking a primitive tool prompts "Rect: Width mm / Height mm" (defaults 333.33) then Create. Footer: Cancel / Apply.
  Hints: Alt = centre/break, Shift = ratio/snap.
- Each layer = 1 point; the drawn geometry is the hole. Rect 100x60 -> Points 1, Hole 2.4 % (= 6000/250000). Empty -> 0 / 0.0 %.
- Gradient tabs: Size and Spacing active, Angle and Shape disabled. A "Preview lagging? Turn on Performance Mode" toast can appear (Settings option).

## 5. Gradient Control (right panel, top)

Tabs (all modes except Flow Lines): **Size, Spacing, Angle, Shape** (accent colours amber/teal/purple/green). Each tab has its own controller set,
its own Noise slider and its own "centre" value field. The Shape tab carries a "PRO - Free to try / Pro to export" banner (usable on screen).

Common controls: Noise slider + dice, Controls tools **Point / Line / Curve** (toggle buttons; stay on until toggled off), centre-value field,
**Unified Value** (button text "Value", aria-label "Unified Value") and **Unify Range** (text "Range", aria-label "Unify Range") toggle buttons (no hover title), **Clear** (aria-label "Clear Controls") (removes all controllers of the current tab), "Image as Controller" (disabled/Pro), "Advanced" (Pro).

Per-tab "centre" field:

| Tab | Field label | Unit tag | Default | Neutral value (no effect) | Effect at the controller |
|---|---|---|---|---|---|
| Size | Center Scale | Ratio | 0.5 | 1 | shape scale multiplier, any number (0 -> shape vanishes, 1.5 -> 150 %) |
| Spacing | Center Spacing Multiplier | Multiplier | 0.5 | 1 | local lattice spacing multiplier (<1 pulls nodes together, >1 pushes apart) |
| Angle | Center Angle | Degrees | 90 | 0 | extra shape rotation in degrees, clockwise; negative = counter-clockwise |
| Shape | Target Shape + Angle (deg, 0) | - | Circle | base shape | morph target shape (Circle / Rectangle / Polygon / Star) and its rotation |

Inputs have no min/max attribute (typed 1.5, 2, -45, 180 all accepted).

### 5.1 Influence model (per controller)
Let `d` = distance from a node to the controller (point: the point; line/curve/closed shape: nearest point on the polyline/curve/outline),
`R` = controller radius (default 0.25 x min(W,H) = 125 mm at 500x500; each controller has its own radius unless Unify Range is on, see 5.2), `t = min(d/R, 1)`.
- **Size**: `scale = v + (1 - v) * t` (**linear**). Verified v=0/0.2/0.5/0.8/1/1.5 and R=125/180/70 (e.g. v=0: scales 0.295 at d=35, 0.40 at 49.5, 0.57 at 70, 0.80 at 99 for R=125).
  Effective hole diameter = base diameter x scale; for non-circles the whole outline scales about its centre.
- **Angle**: `rotation = v * (1 - t)` degrees (**linear**; v=90, R=125: 64.8/39.6/14.8 deg at d=35/70/104). Added to shape rotation.
- **Spacing**: radial warp about the controller, every node at original distance `r < R` moves to `r' = r * (v + (1 - v) * s(r/R))` with
  `s(u) = u^2 (3 - 2u)` (**smoothstep**, fit within 0.5 mm, v=0.5: r 35/49.5/70/78/99/105/111 -> 20.7/33.2/55.4/65.7/93.1/101.1/108.3). Nodes beyond R are unchanged.
  Point count is unchanged. v=0 collapses the centre onto the controller; v=2 spreads it.
- **Shape**: shapes morph from the base shape to the target shape with weight (1 - t) (centre = full target, falls to base at R); rotation of the target = "Angle (deg)".
  Target options & params: Rectangle/Circle plain; target params read from the UI: Circle = none; Rectangle = Aspect Ratio 1 (min 0.1), Rounding 0 (0..1); Polygon = Sides 6 (min 3), Rounding 0 (0..1); Star = Points 5 (min 3), Rounding 0 (0..1), Inner 50 (0..100); plus Angle (deg) 0 for all. Morph is a continuous outline blend (intermediate shapes are rounded blobs).
- Flow Lines: Width tab uses the Size law; Spacing tab the Spacing law (pinch); Bend uses Angle semantics (default 45).

### 5.2 Controller types, creation and handles
- **Point**: select the Point tool, left-click on the canvas -> a point controller with a coloured ring (radius handle). Selected = bright ring, unselected = dim ring.
  Drag the centre to move; drag the ring to change radius (dragged 125 -> 180 mm, profile followed R=180).
- **Line**: Line tool, left-click vertices, right-click to end; influence = distance to the polyline (stadium/capsule outline of radius R, drawn as a faint rounded outline).
  Clicking back on the first vertex closes the shape; a closed outline is still distance-to-outline (inside nodes are NOT filled; values grow toward the interior centre).
- **Curve**: Curve tool, click control points, right-click to end; smooth spline passing through the clicked points; influence = distance to the curve.
- On-canvas help ("Tips" button, top-left of canvas): Start drawing = L-Click; End drawing = R-Click; **Add point on line = R-Click on line**
  (banner "Right-click line to add point"); Advanced menu = R-Click on shape; Copy Ctrl+C; Paste Ctrl+V; Drag-copy Alt+Drag; Repeat Duplicate Ctrl+D;
  Delete Del; Force-select line Ctrl+L-Click; Constrain H/V Shift+Drag; Scale closed area Scroll; Ctrl/Alt-click on line converts line<->curve (partial hint "...-click line to convert").
- Context menu (right-click a controller shape): Add Point, Add Fillet, Scale, Rotate, **Sync >** (checkboxes: Spacing / Angle / Shape = also drive those tabs from this geometry),
  Center Shape, Delete.
- **Unified Value** (default **ON**, amber when on) and **Unify Range** (default **OFF**) are independent toggles. Verified:
  - *Unified Value ON*: the single centre field ("Center Scale" etc.) is shared by every controller of the tab; editing it changes all controllers, and a new controller takes the shared value.
    Turning it ON while controllers hold different values sets all of them to the **currently selected** controller's value (3 controllers 0 / 1.5 / 0.5 with #3 selected -> all 0.5).
  - *Unified Value OFF*: each controller keeps its own value. The label gains a badge "#n" (controller index, creation order) and the field edits only the selected controller
    (tested #1 = 0, #2 = 1.5 -> independent; reselecting shows each own value). A new controller starts at the default centre value (0.5), not the last one.
  - *Unify Range OFF*: each controller has its own radius, dragged independently via the ring handle (handle only grabbable on the **selected** controller; select by clicking its centre).
    A new controller always gets the default radius (0.25 x min(W,H)), regardless of the radii of existing ones (tested with two 200 mm controllers -> new one 125 mm).
  - *Unify Range ON*: all controllers share one radius. Turning it ON immediately sets every controller's radius to the **selected** controller's radius; dragging any ring then changes all rings together
    (125 -> ~70 mm moved all three), and a new controller is created with that shared radius.
  - "Range" therefore means influence radius; "Value" means the centre value. For Line/Curve controllers the same toggles were not separately tested (radius = distance band width).
- Clicking on the selected controller's ring (even where you intend to place a new Point) grabs the handle instead of placing a controller; place new points away from existing rings.
- **Clear** removes all controllers of the tab. Controllers persist across pattern-mode changes (a v=0 Size point at the canvas centre kept shrinking nodes after Array -> Concentric -> Array; the Concentric ring at r=50 was scaled 0.4).

### 5.3 Multiple controllers
- **Equal values (Unified Value ON)**: overlapping influence = strongest influence wins (`t = min over controllers of min(d_i/R_i, 1)`); two points at x=200/300, R=70, v=0:
  node midway got 0.71, not the product 0.51 or sum 0.43; far nodes unaffected. Not additive, not multiplicative, not averaged.
- **Unequal values (Unified Value OFF)**: tested #1 (v=0, R=200 mm) and #2 (v=1.5, R=200 mm), 15 nodes inside both radii. Each node takes the scale of **the controller with the smaller d/R**
  (the nearest in normalised distance); values are **not** blended. Examples: node with t1=0.56, t2=0.95 -> 0.58 (= s1 0.56; product would be 0.57, sum 0.58 are indistinguishable only when s2~1);
  node with t1=0.79, t2=0.71 -> 1.16 (= s2 1.15; product 0.91, additive 0.94, average 0.97 all rejected); node with t1=0.64, t2=0.87 -> 0.66 (= s1 0.64; product 0.68, additive 0.71 rejected).
  With a single winner the model is `s = v_w + (1 - v_w) * t_w`, `w = argmin_i min(d_i/R_i, 1)` (ties with all t>=1 -> unaffected). Same rule is assumed (not separately re-measured) for Angle and Spacing tabs.

### 5.4 Noise
- Slider 0..200 (%), step 1 (note: the task brief said 0..100; the app's slider max is 200, measured), per tab, default 0, label "0%". Each tab's noise is independent and additive (Spacing noise also changes which nodes fit, e.g. 169 -> 179 points).
- Size noise: each shape's scale is multiplied by `1 + N * u`, `u ~ U(-0.5, 0.5)` (N as a fraction). Measured: N=25 % -> sizes 22.2..28.3 (sd 1.8) of 25.2; N=50 % -> 19.1..31.2 (sd 3.6);
  N=100 % -> 12.9..37.5 (sd 9.7 incl. merges); N=200 % -> 0..2x (points count rises to 180 because shapes can shrink/shift).
- Spacing noise = positional jitter (mean deviation grew with N); Angle noise = rotation jitter (not quantified).
- Deterministic: 50 -> 0 -> 50 returns the identical picture (same hash). The dice ("Randomize Noise Pattern") button picks a new seed each click; 0 % is always the clean pattern.

## 6. Pattern wide controls
- Noise also applies to Cracks / Flow Lines Size/Width/Spacing tabs.
- Reset to Defaults: restores clean defaults (no controllers, noise 0, canvas 500x500, boundary None, background image cleared (verified: uploaded image gone, 'Upload Image' button back)).
- **Randomize Parameters**: re-rolls shape type, colour (random hex), pattern mode (observed Array, Concentric...), arrangement, diameters/spacings (2-decimal values e.g. 22.33),
  rings, polygon sides, and also changes centre values (3.03, 0.33). Non-deterministic each click.
- **Undo / Redo**: toolbar buttons and keyboard Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y; they cover parameter edits and controller placement.
- **Ruler (R)**: key R toggles the tool (button highlights); drag on canvas draws a dashed amber line with a label "210.3 mm" (distance in mm using canvas scale).
- **Canvas Zoom (Z)**: key Z toggles the button highlight; wheel / Ctrl+wheel / drag had no visible effect in my tests.
- Escape closes menus/dialogs and ends drawing.

## 7. Background Image (left panel; reference only)
Upload an image -> drawn behind the pattern, clipped to the canvas rectangle; does not change Points/Hole Ratio.
| Field | Default | Range |
|---|---|---|
| Opacity | 0.5 | 0..1 step 0.05 (slider) |
| Image Scale % | 100 | 1..10000 |
| Fit / Fill | buttons | |
| X Offset mm / Y Offset mm | 0 / 0 | free |
| Clear Image | button | |
A 400x400 test image at scale 100 exactly covered the 500x500 canvas.

## 8. Image as Controller
Button is disabled (opacity-50, cursor-not-allowed, `disabled`) in the free tier -> not testable.

## 9. Boundary
`Boundary Type` select: **None** (default), **Circle**, **Rounded Rect**, **Custom**. Any boundary replaces the "fully inside the canvas" rule: shapes may now extend past the canvas frame
(e.g. Circle: top/bottom rows were drawn partly outside the 500x500 frame).

Common to Circle and Rounded Rect: **Determination Method** select (`center` = "Center Point" default, `strict` = "Complete Area", `clip` = "Boundary Clipping"),
**Scale** (default 1, min 0) and **Offset mm** (default 0).
| Param | Circle | Rounded Rect |
|---|---|---|
| Scale | diameter = Scale x min(W,H) (Scale 0.5 -> hole ratio x4: 16 %) | scales both W and H of the canvas-sized rectangle (Scale .5, 300 wide canvas -> 150x250 rect hole 21.1 %) |
| Offset | positive = **shrinks** (radius = 250 - offset: +50 -> 6.2 %, -50 -> 2.8 %) | positive shrinks each side (Offset 50 -> 400x400, 4.9 %) |
| Corner R mm | - | default 20, min 0 (250 degenerates to a circle: 4.0 %) |
| Rotation deg | - | default 0 |
- Determination methods (Circle, default array, d=25): Center Point 161 pts / 38.6 %, Complete Area 145 / 36.0 %, Boundary Clipping 177 / 39.9 % (partially inside shapes kept and clipped).
  Center Point = shape kept iff its centre lies inside the boundary. Rounded Rect default (500x500, R20): 221 points = 225 minus 4 corner nodes.
- **Custom**: "Determination Method" + "Edit Boundary" (opens the vector editor, as Free Canvas); with nothing drawn Points = 0.
- Hole Ratio denominator becomes the boundary area (Circle d=100 single shape: 7854 / (pi*250^2) = 4.0 %; with None it is 3.1 %).

## 10. Points and Hole Ratio computation (verified)
- Points: count of shapes passing the keep rule (fully inside canvas for no-boundary modes; boundary rule; clipped cells/lines).
- Hole Ratio = union area / reference area x 100, rounded to 1 decimal. Reference area = Width x Height (None) or boundary area (Circle: pi*(D/2)^2, Rounded Rect: W x H of the scaled rect with rounded corners).
  - Single circle on 100x100, X/Z huge: d=50 -> 19.6 %, d=100 -> 78.5 %, d=120 -> **0 points, 0 %** (does not fit).
  - Rect 100x60 on 500x500 -> 2.4 %. Hexagon (d=40) x9 -> 3.7 %. Star d=40 x9 -> 2.1 %.
  - Overlaps are removed (union): d=36 on a 35 grid -> 67.8 % (sum would be 68.8); d=40 on a 35 grid -> 76.6 % (sum 84.9).
  - Circle area is slightly **under**-estimated (tessellated polygon): 169 circles d=20/25/30/34 -> 21.1/33.0/47.5/61.0 vs analytic 21.24/33.18/47.78/61.38 (~ -0.6 %,
    consistent with a 32-gon); d=10 x225 -> 6.9 vs 7.07 (~ -2.5 %, consistent with a ~16-gon). Large single circles are near-analytic (d=480 -> 72.4 vs 72.38).
    Polygon tessellation therefore grows with size. Re-implementers can use exact areas; expect <= 1 % difference except tiny circles.
- Boundary-less modes: shapes only partly inside are removed (not clipped), so they do not contribute to the ratio.

## 11. Gradient/other quick reference of numeric attributes
| Control | min | max | step attr | default |
|---|---|---|---|---|
| Canvas W/H | 10 | 10000 | any | 500 |
| Diameter (Circle/Polygon/Star/Custom) | 0.1 | - | any | 25 |
| Width / Height (Rectangle) | 0.1 | - | any | 15 / 15 |
| Corner R (Rect / Poly / Star) | 0 | min(W,H)/2 / R*sin(pi/n) / star-dependent (3.7) | any | 4 / 0 / 0 |
| Sides / Points | 3 | 20 | any | 6 / 5 |
| Inner Ratio % | 10 | 90 | any | 50 |
| X/Z Spacing | 0.1 | - | any | 35/35 |
| Random Count / Min Dist | 1 / 0.1 | 20000 / - | any | 100 / 20 |
| Path Total Count / Layers | 1 / 1 | 50000 / 200 | any | 50 / 1 |
| Spiral Radius/Loops/Inner/Bias/Count | 1/0.1/0/0.05/1 | -/-/Radius/-/50000 | any | 220/5/0/1/200 |
| Concentric Rings / PointSpacing / RingSpacing | 1/0.1/0.1 | 1000/-/- | any | 4/30/50 |
| Fibonacci Count / Angle / Density | 1/-/0.1 | 100000/-/- | any | 300/137.5/12 |
| Cross Lines spacings | 0.1 | - | any | 40/40 |
| Cracks Cell Size / Irregularity / Crack W / Corner R | 2/0/0/0 | -/100/-/- | any | 60/60/5/2 |
| Flow Line Spacing / Width | 0.5 / 0.1 | - | any | 12 / 4 |
| Noise | 0 | 200 | (none) | 0 |
| BG Opacity / Scale % | 0 / 1 | 1 / 10000 | 0.05 / any | 0.5 / 100 |
| Boundary Scale / Offset / CornerR | 0 / - / 0 | - | any | 1 / 0 / 20 |

## Unknowns / not determined
1. Unified Value / Unify Range are resolved (see 5.2). Not tested: their behaviour for Line/Curve controllers, and the Spacing/Angle/Shape tabs' multi-controller rule with unequal values (assumed same as Size).
2. Per-controller values exist only with Unified Value OFF (resolved); how the "Sync" context-menu checkboxes interact with per-controller values is untested.
3. Exact Shape-tab morph algorithm (outline blend) and how the Rectangle target's Aspect Ratio is applied (width:height assumed).
4. Curve spline type (Catmull-Rom vs Bezier), "Add Fillet" semantics, Scale/Rotate tools, Sync subtleties, closed-shape "Scale closed area" scroll, line<->curve convert gesture.
5. Maximum controller radius; whether the default radius uses min(W,H) exactly for non-square canvases (1000x500 measured ~122 vs 125; slightly low from blob-size bias).
6. Per-tab Noise for Angle/Shape tabs (only Size and Spacing quantified); exact jitter law for Spacing noise.
7. Random mode PRNG and exact dart-throwing attempt budget (saturation 399 pts at d=10, Min Dist 20); Cracks seed layout offset, jitter amplitude definition, how Cell Size 500 gives 6 cells; Voronoi cell inset/corner rounding algorithm.
8. Spiral/Concentric/Path "Rotate to Path" on Spiral/Path (tested only Concentric = tangent +90 deg); Path Edit Path editor; Custom Shape editor; Custom boundary editor details (same editor family as Free Canvas).
9. Path Layers advanced popup: direction/sign quirk (outward with popup closed, inward +20 with popup open), meaning of Layer Shift and Spacing Inc. beyond observed point-count effects.
10. Canvas Zoom (Z) behaviour (button toggles, no visible effect from wheel/drag); auto-fit rule for non-square canvases (observed fit by height at 859 px).
11. Why the Point Style colour switched to #10FAFE after choosing a Boundary type, and whether Reset restores the colour (it did not after Randomize).
12. Hole-ratio tessellation counts (16/32-gon inferred), exact union algorithm, behaviour of Boundary Clipping area.
13. Cross Lines Spin By value mapping (col=Left, row=Right, both) inferred from option labels; not individually measured.
14. Random Parameters' distributions; Presets/Repository/Save; Pro "Advanced" panels; Export formats (out of scope).
15. Image as Controller (disabled), Angle/Shape tabs behaviour on Cracks/Free Canvas (disabled).

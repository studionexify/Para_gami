# Paragami for 3D printing — research notes

Sources: attached video "Making a Paragami – 3D printed art" (Brady / Factory Of Fun, 11:33; same video as the YouTube link, confirmed by oEmbed title + paragami.com/pages/help credit), paragami.com collection (167 products via `/collections/paragami-all-designs/products.json`), FAQ, Help and 12 guide pages.
Limits: video = 1 frame/8 s at 360p + Whisper-small transcript (may mis-hear, e.g. "bamboo" = Bambu). YouTube page itself is bot-walled. No purchased model files were inspected. Filament, backboard and paper-folding pages were skimmed, not exhaustively read.

## 1. What a Paragami is
- 3D wall art = a tessellated grid of many small vertical blocks (truncated pyramids / prisms / cones / cornets) glued to a backboard.
- Each block has the same footprint class (pentagon, hexagon, square, triangle) but its HEIGHT (and sometimes tilt/twist) is driven by a parametric field → spiral, wave, crater, bulge, topography, map, pixel-art.
- Colour = blocks grouped into up to 5 (World Map: 6) colour groups, usually height/zone bands; light + shadow on the faces does the rest.
- Same designs ship as: paper-folding templates (93), 3D-print exports (55), paper kits (17, "Hexspire"), membership.
- Example: Spiral Ramp = 666×666 mm, 312 blocks (~1,420 mm² per block), 5 colours.

## 2. 3D-model download package (per design)
- Formats: STL (mesh, slicer-ready), STEP/STP (smooth CAD), DWG-3D (NURBS surfaces).
- Two block versions: PLAIN (flat base, faster) and NUMBERED (number embossed in the base, matches PDF layout; slightly slower).
- Three organisations: (A) Whole model one file; (B) Colour groups COLOUR_01…05 (STL); (C) Individual blocks, number + colour in filename.
- PDF layout grid at full scale, numbers = block IDs (the video shows folders `NUMBERED/`, `PLAIN/`, `BLOCKS/`, and the PDF).
- Some designs add: LED version (hollow 0.4 mm walls, 33.333 mm grid = 30 LED/m), 3-colour-layout variants, tile variants, 4×4 grouped blocks.
- Tiling classes: seamless (edge blocks equal height/vertical, e.g. Coral Sponge 03), by-mirroring (vertical but unequal edges, e.g. High Tide), not tileable (Windy Fur).

## 3. Vendor-recommended print settings
- Layer 0.2–0.3 mm; perimeters 2–3; infill 0–5 % rectilinear; bottom solid 2; top solid 3; extra perimeters / min shell thickness / detect thin walls on.
- Filament: any decent PLA; 0.4 mm nozzle; blocks sized to fit 200×200 mm beds (Prusa MK3S used by vendor).
- Material examples @0.2 mm, 2 perim, 5 % infill, no numbers: Random Pentagons 666 mm = 5.11 kg; Crater Ring 750 mm = 3.85 kg; Block Wave 800×400 = 2.46 kg; Twisted Box 02 = 4.34 kg.
- Estimate your own: import Whole Model, enlarge virtual bed to fit at 100 %, slice, read time/weight.
- Orientation rules: print upside down via Place-on-Face for flat sloped tops (High Tide, Block Wave, Drapery Folds); print vertical for curved surfaces (Whipping Cream, Floating Fumes); pyramids on their side for sharper apex; hollow/open blocks = infill 0, top solid 2, bottom 0, perimeters 2.
- Colour tricks: filament change in first layers when printed upside down, or at a fixed height on all blocks (save as preset, "Replace with STL").
- Thin-wall gaps (Bambu/Orca): Arachne, transition filter margin 1000 %, transition length 150 %, min wall width 150 %, min feature 50 %, random seam, ensure vertical shell thickness; outer wall width 0.45→0.30 also helps.
- LED hollow blocks: 1 perimeter, 0 infill, 0 top/bottom, tilt + supports if walls too steep.

## 4. The video's workflow (Factory Of Fun, Spiral Ramp, Bambu H2D / P2S)
- 00:47 Paragami.com → 3D Models → pick design; site has interactive 3D colour/filament-brand previewer; paper kits as non-printer alternative.
- 02:18 Unzip → NUMBERED / PLAIN / PDF template. Print PDF with Poster mode at 100 % scale for a 1:1 layout. Author mostly uses the grouped files.
- 03:38 Bambu Studio (techniques transfer to Orca/Prusa): select the 5 numbered colour-group STLs together → answer YES to "treat as assembly with multiple parts" → keeps a colourised assembly view.
- Load ~6 filaments, objects tab, assign colour per group.
- Right-click → Split to objects → move groups apart → split one group at a time and arrange on plates (tedious; music).
- Lay each block face-down (Lay on face) so numbers face up and the visible top is the first-layer surface.
- Infill: default 15 % grid → Strength tab → Sparse infill pattern = Lightning (near-hollow; works for flat-topped simple shapes; finicky with many objects, caused collisions → fewer objects per plate).
- Tall blocks split across extra plates; print by colour. Assembly view afterwards to preview colour swaps.
- 07:44 Printing: a "semi-big bag of failed parts", so keep individual-block files for reprints.
- Print/assemble PDF template (light box helps), lay blocks on it by number; blue tape on imperfect parts.
- Frame: Fusion 360 parametric file (artwork size, padding); dado groove holding MDF backer; laminate-faced MDF cut with clamp guide; pine 1×3 on miter saw (60T); router table 1/4" depth stop (3D-printed); 3D-printed corner jigs + ratchet clamp; 4 finishing nails + glue; overnight cure.
- Paint: 2 light primer coats + ~3 coats slate blue.
- Final assembly: glue one block at a time using a 3D-printed right-angle guide; picture-hanging wire + D-rings measured down from top.

## 5. Backboard / layout
- Backboard options: foam core (light), aluminium composite, plywood, OSB, MDF (smooth, heavy), chipboard; large pieces: two boards staggered.
- Layout can be drawn directly (hex grid via compass "flower of life", block diameter e.g. 50 mm, bounding rectangle in the PDF), or printed in Poster mode (e.g. 1300×650 mm = 10 A3 sheets, 5 mm overlap, cut marks).
- Glue: universal hobby glue / Pattex Invisible; blocks are light at 0–5 % infill.
- Resizing: scale blocks in slicer, or crop by block numbers / Split-to-objects and delete.

## 6. Catalogue facts (3D-model exports, USD)
- Price range ~$4.56–$20.08 (Spiral Ramp $6.39 on sale; Coral Sponge 01 $18.26; Mosaic 10-block/25-layout $20.08).
- Notable designs: Coral Sponge 01/02/03 (acoustic absorber), Twisted Box 01–03 (LED), High Tide/Block Wave/Drapery Folds (upside-down print), World Map / XL (2,782 blocks), Lunar Calendar, Cornets de Fleur (plant pots ⌀60 mm), 225 Mushrooms, Topography Extract (real elevation data), Mosaic (only 10 block shapes, 25 layouts).
- Licence: one-off sale to a friend OK; regular business sales need ParagamiPRO (commercial licence); sharing/reselling files is prohibited.

See also `PATTERN_STUDY.md`: how Book of Shapes, SolidVents and Grainrad generate patterns, and the Paragami features that study suggests.

## 7. Open questions
- The exact geometry generator (base tessellation + height field + colour binning) is proprietary; only inferable from outputs, not visible in the public material.

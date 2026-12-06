# SolidVents pattern editor - observed behaviour (clean-room spec)

Source: black-box driving of https://solidvents.com/app?from=site in headless Chromium (1920x1000), 
reading only visible labels, DOM input attributes (min/max/step/value), the on-canvas "Points / Hole Ratio"
readout and screenshot pixels. No scripts, source maps, storage or assets were copied or inspected.
Skipped by instruction: AI Custom, Marketplace, Pro/Advanced items, Login, Upgrade, Export.

Conventions
- Canvas coordinates: mm, origin top-left, +X right, +Z (= screen Y) DOWN. Pattern origin (0,0 offset) = canvas centre.
- Angles are in degrees; positive = CLOCKWISE on screen (Y-down).
- "Readout" = bottom-right pill on the canvas: `Points: N | Hole Ratio: P%` (1 decimal).
- Numeric inputs are all `type=number`, `step="any"` (free float entry); the min/max below are the HTML attributes
  (blank = no attribute). Some inputs clamp silently on commit (noted).
- Defaults are after "Reset to Defaults" (the app's first-load state is a different demo state, see section 14).

(Document is built up section by section; see the final "Unknowns" list.)


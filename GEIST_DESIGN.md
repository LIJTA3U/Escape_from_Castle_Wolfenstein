# Geist — visual and gameplay design status (R30)

> **R30 delivers the first pixel-art presentation pass, not the complete AI/gameplay redesign.** The runtime prefers a dedicated 20-frame PNG atlas and retains the procedural Canvas model as a load-failure fallback.

## Implemented through R30

- `js/modules/enemies/geist-geometry.js` defines `GEIST_WIDTH_SCALE = 1.1` and the authored centre (`x = 56`).
- `enemy-renderer-beasts.js` keeps the previous 0.375 base scale and applies an X-only 1.10 transform centred on the same local point. Vertical scale and hover height are unchanged.
- `combat-hitboxes.js` obtains the head and body boxes from the same geometry helper. Horizontal centre and width therefore follow the 10% visual expansion; vertical coordinates remain unchanged.
- Regression coverage checks the base scale, 1.10 X-only transform and enlarged hitbox dimensions.
- R30 adds `assets/sprites/geist/geist-atlas.png`: 5×4 cells, 20 frames at 128×112, covering idle/hover, movement, wind-up, attack, damage, death, disappear and reappear.
- `js/modules/enemies/geist-sprite-atlas.js` resolves frames from existing Geist state and loads the atlas. `drawGeistModel()` uses the sprite when ready and keeps the prior Canvas model as a fallback.
- Confirmed Geist deaths are attributed through the existing enemy reward callback and unlock persistent `geist_hunter` (`ОХОТНИК НА ПРИВИДЕНИЙ`).

## Still outstanding

- The new atlas is a first animation pass; detailed per-frame polish, exact bounds review and browser capture are still required.
- Actor dimensions, visual bounds, attack reach and the new atlas have not had a full live-scene browser tuning pass.
- Enemy-on-enemy damage/target acquisition is not implemented for Geist. Current Geist attack launch resolves the player box; no general hostile-creature target transaction exists in the enemy combat controller.

## R30 art/animation follow-up

The first atlas uses an original, non-traced design based on the provided reference: a long-bodied, floating spectral predator with blue/cyan translucent organic surfaces, irregular ridges, a pronounced non-human head silhouette, bright energy nodes and thin trailing lower filaments. Avoid copying any game texture or exact contour. Use consistent side-view anatomy and a fixed ground/floating anchor in every cell. The attack tell must remain readable before the actual dive; the reappearance should have a distinct silhouette cue. Keep the glow bounded so it does not obscure hit feedback or other actors.

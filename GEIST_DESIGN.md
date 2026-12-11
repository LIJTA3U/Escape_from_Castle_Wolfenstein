> **Current status R61:** Geist keeps the R53 enemy-target melee behavior. Enemy factions now react to visible Geist independently: rifle-capable soldiers and SS units fire at its actor hitbox, Hunter/Sniffer/Looper/Ubermutant attack it through the shared enemy-damage pipeline, dogs retreat, and an SS commander in the `commander-suppressor` role raises an alarm with a cooldown. Turrets are deliberately excluded as both targets and attackers. Browser balance/animation acceptance still requires a live playtest; earlier R30 notes below are historical.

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
- **Resolved in R53:** enemy-on-enemy target acquisition and damage now use actor hitboxes and the shared enemy damage pipeline. See the R54 section below for opposing-faction reactions.

## R30 art/animation follow-up

The first atlas uses an original, non-traced design based on the provided reference: a long-bodied, floating spectral predator with blue/cyan translucent organic surfaces, irregular ridges, a pronounced non-human head silhouette, bright energy nodes and thin trailing lower filaments. Avoid copying any game texture or exact contour. Use consistent side-view anatomy and a fixed ground/floating anchor in every cell. The attack tell must remain readable before the actual dive; the reappearance should have a distinct silhouette cue. Keep the glow bounded so it does not obscure hit feedback or other actors.


## R37 Geist attack pipeline

The supernatural family now calls `updateGeist` through `enemy-attack-runtime.js` and `enemy-update-system.js`. The controller requires same-floor perception, `hidden=false` and an unobstructed world segment; it does not wait on the generic human-guard suspicion `canAttack` gate (which could leave a visible Geist in Pursue forever). At a range of 42–148 px it enters a 0.38 s wind-up (`aim` telegraph), commits a directional lunge, then enters Recover for 0.42 s; the dive cooldown is 2.7 s.

The movement stage advances the same lunge indoors and outdoors, moves toward the actual player-facing direction, and resolves impact only when the Geist attack AABB overlaps the current player box on the same floor and the segment is not blocked. The hit calls the shared `hurt()` damage path once per dive. A missed attack recovers without damage; walls, vertical separation and a player moving out of the hit volume prevent a hit. Disappear/reappear remains in the existing blink lifecycle.

Automated tests cover wind-up, strike, hit, miss, wall blocking, indoor lunge and EnemyUpdateSystem wiring. Browser timing/animation readability still requires visual QA.


## R54 faction reaction rules

The threat scan is performed before each enemy archetype's attack stage. It selects the nearest visible Geist on the same floor, within the archetype sight envelope, using the perception blocker rather than physical projectile collision. A turret (`type` 5 or 6) is excluded from the scan, and the Geist target candidate builder also excludes those turret types.

- Rifle-capable human enemies (types 0, 1, 2, 3, 8 and 12) turn toward Geist and use their ordinary ranged controller with an actor target reference.
- Mutants Hunter (4), Looper (9), Sniffer (13) and Ubermutant (11) use their archetype-specific melee/ranged attack logic against the Geist actor. Their damage is applied through `damageEnemy`; it is not misattributed as damage to the player.
- Dogs (7) enter their retreat state and move away instead of starting their bite/leap sequence.
- An SS commander with the squad role `commander-suppressor` emits a `geist-sighting` alarm event; the alarm has a cooldown and alerts nearby squad members. Other SS roles do not emit commander alarms.
- Turrets do not acquire Geist as a target and Geist cannot select a turret for melee. Turret fire remains locked to player targeting logic.

Automated R54 coverage checks line-of-sight acquisition, turret exclusion, rifle target references, dog retreat, commander cooldown, Ubermutant actor damage and projectile swept collision against Geist.

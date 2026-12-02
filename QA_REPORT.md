# QA Report — Stage 4.11.1 / R26

## Verification performed in this container

`npm run check` completed successfully after the final weapon-grip and HUD changes.

| Check | Result |
|---|---|
| `node scripts/check-imports.mjs` | PASS — 162 JavaScript files, 160 canonical runtime modules, relative imports resolved, no cycles or flat duplicates |
| `node scripts/check-syntax.mjs` | PASS — all 162 JavaScript files |
| `npm test` | PASS — 578 tests, 0 failures |
| Player atlas | PASS — 768×784 RGBA, 6×7 / 42 frames; lower-body locomotion frames remain selected by the existing gait state |
| Weapon atlas | PASS — 960×672 RGBA, 5×7; seven firearm-only silhouettes, no duplicated sleeves or palms |
| Weapon grip compositor | PASS — one shared action-sheet frame 7; hands are restored from the same original pixels above the firearm and follow the same pivot/aim/recoil/reload transform |
| HUD portrait | PASS — enlarged frontal Canvas face, 96×96 backing canvas, no portrait PNG load or atlas crop |
| Runtime asset cache keys | PASS — app scripts/styles and updated player/weapon atlases are versioned 4.11.1 |

Regression coverage includes the unified hand pose, weapon attachment transforms, zero duplicated arm layers, recoil/reload hand-follow transform, portrait dimensions, player facing, explosive death-to-ash transition, secret archive portal redraw after cached building backgrounds and mobile viewport resize deduplication.

## Not performed

A complete interactive browser playthrough and desktop/mobile visual review were not completed in this container. Automated checks and direct atlas composition inspection were used; final in-browser checks should still confirm the grip at native gameplay size and the HUD face scale on desktop and mobile.

Phaser 4 is not added to runtime dependencies; the separate assessment remains in `PHASER4_ASSESSMENT.md`.

---

## Verification performed in this container

`npm run check` completed successfully after the final changes.

| Check | Result |
|---|---|
| `node scripts/check-imports.mjs` | PASS — 162 JavaScript files, 160 canonical runtime modules, relative imports resolved, no cycles or flat duplicates |
| `node scripts/check-syntax.mjs` | PASS — all 162 JavaScript files |
| `npm test` | PASS — 578 tests, 0 failures |
| Player atlas | PASS — 768×784 RGBA, 6×7 / 42 frames; dark boot pixels remain opaque after background cleanup |
| Weapon atlas | PASS — 960×672 RGBA, 5×7; seven distinct silhouettes, foreground grip overlays, horizontal weapon geometry |
| HUD portrait | PASS — procedural frontal Canvas face; no portrait PNG load or atlas crop |

Regression coverage includes facing behind the player, weapon grip overlays and zero action-state tilt, the Canvas portrait path, explosive death-to-ash transition, secret archive portal redraw after cached building backgrounds, and mobile viewport resize deduplication with listener cleanup.

## Not performed

A complete interactive browser playthrough and desktop/mobile visual review were not completed. Automated checks and direct atlas inspection were used; final in-browser checks should still confirm sprite scale/hand placement at native gameplay size and the three-storey archive entrance during floor traversal.

Phaser 4 is not added to runtime dependencies; the separate assessment remains in `PHASER4_ASSESSMENT.md`.

---

# QA Report — Stage 4.10.5 / R20

## Verification performed in this container

`npm run check` completed successfully after the final changes.

| Check | Result |
|---|---|
| `node scripts/check-imports.mjs` | PASS — 322 JavaScript files, 320 runtime modules loaded, relative imports resolved, no cycles |
| `node scripts/check-syntax.mjs` | PASS — 322 JavaScript files |
| `npm test` | PASS — 565 tests, 0 failures |
| Player atlas | PASS — 768×784 RGBA, 6×7 / 42 frames; source generator now cleans each tile and removes the painted ladder from climb cells |
| Weapon atlas | PASS — 960×672 RGBA, 5×7 cells / 7 distinct weapon models × 5 states |
| HUD portrait | PASS — 128×128 RGBA, regenerated from the cleaned player art |

Regression coverage added/updated for: action-frame suppression of baked generic weapons, live weapon-row selection, ladder-vs-stair pose choice, reverse gait, every generated upper-storey window in both facade directions, contact-mine full detonation, explosive fatal damage classification and reduced death shake, archive entrance hint persistence, Tesla generator loot clearance and rotating menu tips.

## Not performed

A real-browser playthrough and visual review on desktop/mobile were not available in this container. Check the Sprite mode using `?playerSprites=1`, especially the weapon hand grip and player silhouette at native game scale. Automated tests validate atlas selection and layout, but cannot fully judge subjective visual fit or timing in a live browser.

Phaser 4 was not added to the runtime; the recommendation remains documented in `PHASER4_ASSESSMENT.md`.

---

# QA Report — Stage 4.10.4 / R19

## Verification performed in this container

`npm run check` completed successfully after the final changes.

| Check | Result |
|---|---|
| `node scripts/check-imports.mjs` | PASS — 162 JavaScript files, 160 runtime modules, relative imports resolved, no cycles |
| `node scripts/check-syntax.mjs` | PASS — 162 JavaScript files |
| `npm test` | PASS — 558 tests, 0 failures |
| Player atlas | PASS — 768×784 RGBA, 6×7 / 42 frames |
| Weapon atlas | PASS — 960×672 RGBA, 5×7 cells / 7 models × 5 states |
| HUD portrait | PASS — 128×128 RGBA, derived from the unified player art |

Regression coverage added for: declared `deathSequence` on the sealed game-state facade; mine/explosion classification; the five-second ash/corpse tableau; one-shot Game Over completion; impact/collapse/prone sprite frames; and finite `scroll`/`previousPlayerY` when player movement exits early on death.

## Not performed

A real-browser playthrough and visual review on desktop/mobile were not available in this container. The sprite offsets/scale, grip alignment, HUD damage placement and the mine/explosion dissolve should still be checked in the game using `?playerSprites=1`. Static syntax/import checks and automated tests do not replace that visual QA.

Phaser 4 was not added to the runtime; the recommendation is documented in `PHASER4_ASSESSMENT.md`.

---

## QA Report — 4.10.2 / R18

- `npm run check` — passed: 161 JavaScript files, 159 runtime modules loaded, relative imports resolved, no cycles.
- `npm test` — passed: **550 tests, 0 failures** (about 7.4 seconds in the recorded run).
- Added HUD regression coverage for all seven weapon icons; `drawRetroWeaponIcon` now has a defined `metal` palette entry and cannot throw the reported `ReferenceError`.
- Verified the supplied Blazkowicz 4×4 action atlas is the exact project PNG (512×448). Tests cover portrait PNG dimensions, eye visibility at 20%, and distinct radio/Tesla/grenade reactions.
- Action-sheet poses are limited to authored whole-body actions (punch/knife/grenade/hurt/death); aim/fire/reload/jump retain the armed body and equipped weapon sprite, avoiding a generic action-sheet weapon replacing the current weapon.
- Roof decor uses a floor-anchored vertical fit transform on short upper storeys, plus the 48px safe-ceiling clip; tests verify top-floor scale and floor anchor.
- Story/menu tests ensure the ritual of Heinrich I and RTCW events outside the castle remain in the future at the start of Chapter I, and that HUD/records navigation remains visible.
- Manual browser playthrough is not claimed in this environment. Runtime UI and combat-frame pacing should still be confirmed in the target browser with the user's full scene.

## 4.9.7 — R14: weapon sprites, crouch/run state, windows, dogs, turrets and spawn placement

### Automated verification

- `npm run check` — passed: 159 JavaScript files, 157 runtime modules loaded, relative imports resolved, no cycles.
- `npm test` — passed: **535 tests, 0 failures** (about 4.9 seconds).
- New regressions verify the 4×7 real weapon image atlas and its source rectangles for all seven weapon slots; Canvas vector rendering stays separate.
- Crouch idle is locked to the same low frame across elapsed time. Run frames use fixed-step phase, and the selector accepts the run hysteresis state.
- Broken upper-floor pane traversal uses the swept body/aperture overlap and recovers the actual floor from the player's support Y if `floorIndex` is stale.
- Dog overlap handling performs one current-body check and never searches for a distant endpoint; spawns are checked against solid world geometry and movement uses near-full body extents.
- Fixed turrets cannot be displaced by player contact or the generic cover solver.
- Upper-floor pickup placement is checked against world-ground bypass-route geometry, and the route's `platformY` is respected.
- Collision query broadphase builds facade-window candidates once per ray instead of rescanning every global obstacle at each sample.

### Manual verification

- No live browser playthrough is claimed in this environment. The project is verified by deterministic tests and syntax/import checks; weapon sprite scale/hand alignment should still be visually reviewed in the target browser.

## 4.9.5 — R12: single-style sprite atlas, window escape and building Geist physics

- Удалено смешение старых locomotion-кадров и нового action-набора. Sprite-рендерер использует только `blazkowicz-full-atlas.png`: 42 кадра, сетка 6×7, общая точка подошвы 108. Несовместимые прежние PNG-атласы и манифесты убраны из дистрибутива.
- Во время загрузки единственного PNG Sprite-рендерер не подменяет тело старой Canvas-моделью; это убирает визуальный скачок стиля. Canvas остаётся отдельным режимом по умолчанию и fallback при реальной ошибке загрузки.
- Приседание на земле имеет приоритет над стоячими action-кадрами (в том числе при прицеливании/стрельбе); weapon/effect layers и 44px crouch hitbox остаются в существующих системах.
- Проём наружного окна теперь доходит до 4px над полом; прежняя щель 50px не пересекалась с 44px crouch hitbox. Целое стекло блокирует движение, разбитое окно даёт 44px проход. После выхода через фасадный проём игрок снимается с поддержки верхнего этажа до полного выхода hitbox за здание и затем падает на наружный пол.
- Открытая наружная дверь больше не делает случайное соседнее окно проходимым: требуется соответствие с точной дверью, которая заблокировала и затем разрешила вход.
- Исправлен Geist внутри многоэтажных зданий: полётная высота/фаза и blink-цикл продолжаются на внутренних этажах. Точка материализации ограничена текущим зданием и проверяется мировой коллизией, чтобы не телепортироваться сквозь стены.
- Видео-review: подтверждены смешение art rows, невозможное вертикальное пересечение окна при приседе и остановка Geist-ветки при `buildingId`. Поведение пехоты по этажам не менялось без достоверной демонстрации проникновения через перекрытия.
- QA: `npm test` — 525/525; `npm run check` — 157 JavaScript-файлов, 155 runtime-модулей, относительные импорты разрешены, циклов нет.

# QA Report — 4.9.5 / R12

## Automated verification

- `npm run check` — passed: 157 JavaScript files, 155 runtime modules loaded, relative imports resolved, no cycles; syntax check passed.
- `npm test` — passed: **525 tests, 0 failures**.
- New regression coverage checks single-atlas frame selection, grounded crouch priority, broken upper-storey window exit/fall, exact open-door passage, and Geist flight/blink behavior inside a building, in addition to earlier combat, canine, Tesla and secret-room tests.
- Sprite mode uses only one 42-frame full-body atlas. Canvas remains the default and safe error fallback. The animation selector does not own combat events or physics.

## Video review and manual verification

The uploaded browser recording was reviewed at normal speed and with selected frame inspection. It showed the mixed locomotion/action art, the upper-storey window sill gap and a Geist movement branch that was skipped inside buildings. The code-level regressions were fixed and tested. A full real-time browser playthrough after the changes was not performed.

---


# QA Report — 4.9.1 / R8

- Automated tests: **493/493 PASS** (`npm test`).
- Syntax check: **PASS (156 JavaScript files)** (`npm run check`).
- Import check: **PASS (154 runtime modules loaded)**.
- Relative imports: resolved.
- Import cycles: none.
- Combat floor dependency: `combat-system-graph.js` imports `getBuildingFloorY` as a safe default and accepts the configured floor resolver from the composition root. `getCombatPlayerFloor()` is tested for upper floors, an active ladder transition, and an absent `climbTargetY` field.
- Canine movement ownership: the generic navigation stage skips type 7; patrol/chase/leap/latch locomotion has one owner in the dog systems. Regression test confirms a normal AI update does not add a second movement step.
- Canine world collision: chase/leap/latch/recovery movement uses a swept collision query with body extents. A blocked leap/latch cannot snap through an obstacle or damage the player; blocked patrols pause/reverse rather than resetting their state every frame.
- Cover spacing: `MIN_COVER_GAP = 240` px edge-to-edge is enforced against existing covers; a near-adjacent spawn is rejected and a spawn beyond the minimum gap is accepted.
- Grenadier: the mutant renderer includes broad, layered shoulder plates on both sides. They remain inside the existing sprite envelope and do not alter hitboxes; the launcher arm still has no separate gripping hand.
- Browser visual playtest: **not claimed**. The R8 fixes are covered by deterministic unit/regression tests and source/import checks; Canvas appearance and in-browser dog movement still need a manual browser playtest.

## Focused regression coverage

- Shared building floor resolver is available to hostile projectile collision.
- Undefined `climbTargetY` does not count as an active climb.
- Dogs are not moved by both generic navigation and their dedicated locomotion controller.
- Blocked chase/leap movement is rejected by a swept body collision.
- A blocked latched dog cannot follow or bite through a newly closed obstacle.
- Patrol dogs pause at a blocked route instead of repeatedly resetting state.
- Consecutive cover placements respect the 240 px clear gap.
- Grenadier shoulder armor source contains both prominent layered shells.

## QA Report — 4.9.7

- Weapon sprites: separate transparent atlas cells for all seven slots; Rail Cannon and Tesla Gun use distinct artwork; slot 3 is the MP-43; no Venom Gun is added.
- Weapon placement: per-weapon scale/grip offsets and a shared Sprite-only arm/hand rig; Canvas vector path retained.
- Panzerfaust: empty launcher is represented by a hollow muzzle state; live ammo, fire and reload states remain connected to game state.
- Doors/windows: wider player clearance at door frames without changing rendered door width; broken-window crossing uses actual player support height when floorIndex lags.
- Locomotion: tired walking cadence is reduced at low world speed.
- Browser playthrough: not claimed; visual fit should be checked in the user's browser at native game scale.


## QA Report — 4.10.0 / R16

- `npm run check` — passed: 161 JavaScript files and 159 runtime modules loaded; relative imports resolve and no import cycles were found.
- Automated tests: 546 passed, 0 failed. New tests cover spatial-index locality/update, zero-scroll broken-window traversal, open-door jamb clearance in both building and ray collision, Chapter I start-menu continuity and records back navigation.
- Weapon sprites are raster exports of the existing Canvas weapon renderer, with a shared `x+39/y-50` registration pivot and a separate empty Panzerfaust cell.
- Sprite mode uses the armed full-body atlas; duplicate sprite-only arm/hand drawing helpers were removed.
- Battle collision broad-phase uses `enemy-spatial-index.js` for projectile hit and near-miss candidate lookup.
- Manual browser gameplay is not claimed; weapon fit and battle frame-time should be checked in the target browser with the user's full scene and display settings.


## QA Report — 4.10.1 / R17

- `drawRetroWeaponIcon` covers Luger, MP40, Breach Shotgun, MP-43, Panzerfaust, Rail Cannon and Tesla Gun without an undefined palette reference.
- Portrait uses the armed Blazkowicz sprite head; damage tiers and radio/Tesla/grenade reactions are tested. 20% health does not use a closed-eye frame.
- The exact 4×4 action atlas is used for melee/grenade/hurt/death actions; armed locomotion remains a single sprite-body model.
- Classic HUD contains both HUD and player-render toggles; the records overlay is above the status bar and exposes a sticky back control.
- Building interior decor bounds have a 48px roof clearance and placement checks reject invalid floor anchors.
- The Chapter I briefing explicitly leaves the Heinrich I ritual and RTCW outside-castle operations for later chapters.


## R25 additions

- `npm run check`: PASS (162 JavaScript files, 160 runtime modules, 580/580 tests).
- Six-panel comic asset and one-time/forced-open lifecycle: covered by `tests/comic-intro-and-render-guard.test.mjs`.
- Player weapon hand-layer regression: fixed by reading the shared hand patch from `PLAYER_WEAPON_HAND_RIG.handLayer`; regression test included.
- Headless browser screenshot attempt did not complete in this environment; manual browser/device verification remains outstanding.

## R26 verification (2026-12-02)

- `node scripts/check-imports.mjs`: PASS — 163 JavaScript files, 161 runtime modules; relative imports resolve and no cycles found.
- `node scripts/check-syntax.mjs`: PASS — 163 JavaScript files.
- `npm test`: PASS — 586 tests, 0 failures.
- Intro API: PASS — `WolfGame.showIntro()` is registered on the existing `WolfGame` object and listed in `WolfGame.help()`; the separate `window.Wolf` global is no longer created.
- Comic: PASS — six panels on a single local WebP sheet; the scene recalls Richard Wesley (Agent One), keeps the Kessler meeting in the future, and closes with Blazkowicz outside the castle.
- Canvas/Sprite separation: PASS — Canvas remains procedural; Sprite uses the PNG atlas and temporary Canvas fallback while the image loads.
- Sprite anatomy: PASS — armed upper body and animated legs are composed from the same 6×7 atlas via `player-sprite-compositor.js`; no second hand/arm pass is drawn.
- Ladder art: PASS — climb cells 38–40 are generated without the character-painted ladder; world ladder geometry remains the single visible ladder.

## Not performed in R26

A complete live browser playthrough and desktop/mobile visual review were not completed in this container. In-game verification is still recommended for weapon hand contact at native scale and climb animation against the level ladder.


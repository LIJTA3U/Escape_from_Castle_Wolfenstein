# QA Report — Stage 4.17.0 / R32 (partial)

## Automated verification

`npm run check` — PASS.

| Check | Result |
|---|---|
| Import validation | PASS — 176 JavaScript files, 174 runtime modules loaded, relative imports resolved, no cycles |
| Syntax validation | PASS — 176 JavaScript files |
| Automated tests | PASS — 638/638, 0 failures |
| Story Mode / menu | Choice wired through the shared menu/runtime; Endless remains default; saved campaign is not erased on mode selection |
| Totenkopf facility | Unit-tested four-building spawn and suppression of random spawns in the authored distance band |
| Main Control Room | Unit-tested proximity discovery and 4.5-second interruptible self-destruct interaction |
| V2 / alert | Unit-tested one-shot destruction, persistent launch prevention, alarm emission and restore without replaying the blast |
| Tesla / radio | Unit-tested optional objective completion before the main console, linked barriers and radio-event handling |
| Outer Compound | Unit-tested that exit can only complete after V2 destruction and that river progression cannot skip it |

## Browser verification limitation

The local HTTP server returns HTTP 200 for `index.html`. Chromium was launched in headless mode with no-sandbox/single-process flags, but it hung before producing DOM output or a screenshot; its log contains DBus connection errors and the process timed out. Therefore this release does **not** claim a completed browser walkthrough, visual QA of the base, or confirmed tactile traversal of every door/stair/guard route. Automated tests validate state transitions and module contracts, not actual in-browser playability.

## Scope limitations

R32 delivers the playable-code vertical slice around the Totenkopf facility. The Outer Compound is a ground-floor trigger beyond the radio bunker, not yet a full alternate exfiltration level. Alarm propagation alerts existing nearby enemies through the shared perception system; staged reinforcement waves, dynamic door/searchlight lockdown and a full base escape route remain open. The river/bridge, sawmill, Ludwig Kessler *The Old Blood* NPC, ending cutscene and chapter-completion screen are not implemented.

---

# QA Report — Stage 4.15.1 / R29.1

## R29.1 comic update verification

- Rewrote all six intro-comic lines in `js/modules/ui/comic-intro.js` and exposed the content as a frozen six-line set for direct regression tests.
- Confirmed the dialogue names RTCW's Operation Resurrection and its three mission parts. Helga von Schabbs and Nachtsonne remain separate dossier threads.
- Moved all six dialogue anchors upward into the oval portions of the illustrated balloons; the lower-row adjustments are larger because the old positions were visibly low in the balloon tails.
- Added Russian `lang` and per-line accessible labels; updated the app/cache version to 4.15.1.
- New tests check the RTCW mission grouping, the exact dialogue content/length, all six raised text positions, mobile overflow handling and font-size recovery after resizing.

## Verification status

- `npm test`: PASS — 607/607 tests.
- `npm run check`: PASS — import validation, syntax validation and all 607 tests.
- `node scripts/check-imports.mjs`: PASS — 166 JavaScript files, 164 runtime modules loaded, no broken relative imports or cycles.
- `node scripts/check-syntax.mjs`: PASS — 166 JavaScript files.
- Final ZIP integrity: PASS — archive test reports no errors.
- Clean-copy round-trip: PASS — extracted R29.1 copy runs `npm run check`: 607/607 tests, 166-file import check and 166-file syntax check. `.git` and `node_modules` are absent from the archive.
- The 540–720 px mobile comic-sheet width and horizontal scrolling are covered by a focused CSS regression; no browser-specific rendering success is claimed.
- A static text-over-art preview was rendered from the shipped 1536×1024 comic and the final CSS anchor percentages: `qa/comic-intro-r29.1-static-preview.png`. It helps inspect alignment, but is not a browser screenshot.
- Chromium was attempted in headless and Xvfb modes but timed out before requesting the local page (the local server saw no GET request). Therefore in-browser visual QA remains unverified.
- The CSS-aware fit regression simulates desktop/mobile computed font sizes, resizing and a narrow-device dossier bubble. The narrow layout uses a horizontally scrollable 540–720 px comic sheet so the lettering does not collapse. These checks do not replace live layout inspection in a working browser.

---

# QA Report — Stage 4.15.0 / R29

## R28 baseline (historical; not a new R29 verification)

## Automated verification

| Check | Result |
|---|---|
| `npm run check` | Historical R29 baseline — 601 tests, 0 failures; current R29.1 result is recorded above |
| `npm test` | Historical R29 baseline — 601/601; current R29.1 result is recorded above |
| `node scripts/check-imports.mjs` | Historical R29 baseline — 165 JavaScript files, 163 runtime modules |
| `node scripts/check-syntax.mjs` | Historical R29 baseline — all 165 JavaScript files |
| ZIP round-trip | Historical R29 baseline — current R29.1 round-trip is to be rerun after final packaging |
| `npm run sprites:player` | PASS — generator rebuilt the 768×784 RGBA atlas using the shipped atlas fallback because the authoring preview JPG is not distributed |
| Iron Bastion geometry/render/garrison | PASS — two storeys, unique renderer, 7 defenders, at least 2 mutants |
| Sprite composition regressions | PASS — standing armed torso seam, crouch body, one weapon layer and 0.55 weapon scale covered |
| Secret archive reward recovery | PASS — missing documents recreated when the secret wall is destroyed |
| Comic continuity | PASS — six clearer monologues; Kessler meeting is not shown |

## R28 manual browser verification

Not performed. The browser/desktop visual playthrough could not be completed in this environment. In particular, the revised Sprite appearance at native game scale, weapon grip alignment for all seven weapons, crouch silhouette, ladder transitions, and Iron Bastion gameplay still need interactive browser QA. Automated tests validate code paths and geometry contracts, not subjective visual quality.

---

# QA Report — Stage 4.13.0 / R27

## Automated verification

| Check | Result |
|---|---|
| `npm test` | PASS — 592 tests, 0 failures |
| `npm run check` | PASS — import check, syntax check and all 592 tests |
| `node scripts/check-imports.mjs` | PASS — 165 JavaScript files, 163 runtime modules loaded, no broken relative imports or cycles |
| `node scripts/check-syntax.mjs` | PASS — all 165 JavaScript files |
| ZIP round-trip | PASS — the extracted archive runs `npm run check`: 592/592 tests, import check and syntax check pass |
| Intro comic image | Replaced with 1536×1024 local WebP; six dialogue overlays are covered by DOM regression tests |
| Radio bunker prop | Deterministic CONTROL ROOM placement covered by building-layout test |
| Radio ambience | Occupancy gating and sparse cadence covered by unit test; browser listening test not performed |
| Ubermutant cover arc | Cover selection and 10-point damage selector covered by regression tests; full browser fight not manually played |
| Spawn balance | Threshold boundary tests updated for the R27 deltas |
| WolfGame console | Bounded debug vitals/ammo and floor-spawn APIs covered by unit tests |

## Manual browser verification

Not performed in this environment. No claim is made that the game was manually played through every requested browser scenario. Canvas/Sprite rendering, third-floor window traversal, Panzerfaust impact on each vertical surface, grenade direction during live movement, and dog pathing still require interactive browser QA.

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



## R29 retest / 2026-12-03

### Code changes included

- Seven independent weapon grip points/scales replace the universal R28 0.55 rig. A static compositor preview is included at `qa/weapon-grip-static-atlas-preview.jpg`. It was rendered from the shipped player frame-24 cell and each of the seven real weapon atlas rows. This validates the authored PNG/source-cell overlay only; it is **not** an in-game/browser screenshot.
- HUD portrait tests cover stable blue irises through normal, weapon pickup, radio, Tesla and critical reactions; terminal death takes priority over a transient reaction and, with health still positive, does not paint damage marks.
- Comic fitting tests exercise a synthetic measurable balloon and ensure the fitter reduces font size until the bounding box fits. Actual browser DOM rendering could not be visually verified in this environment.
- Geist's original 0.375 base scale is retained; X-only scale 1.10 is applied around its source centre. Hitbox width and horizontal centre are synchronized; vertical hitbox dimensions remain unchanged.

### Automated checks

- Targeted suites after the edits: 22/22 passed for `stage3.test.mjs` + `stage312.test.mjs`, and 20/20 for the comic/HUD/weapon/R28 regression subset.
- `npm run check`: PASS — 603/603 tests.
- `node scripts/check-imports.mjs`: PASS — 166 JavaScript files, 164 runtime modules loaded.
- `node scripts/check-syntax.mjs`: PASS — all 166 JavaScript files.

### Not verified / not implemented

- Chromium is installed, but local headless launch attempts stalled before making an HTTP request to the local server. No browser gameplay screenshots were captured; therefore no live Sprite, window-hole, dog-navigation, bridge, comic layout or Kessler-cutscene visual QA is claimed.
- No repeatable performance profile or MP40/MP-43/Tesla/Panzerfaust stress-test measurements were obtained. No frametime, object count or peak-load improvement is claimed.
- `Sync-R29.ps1` and its explicit cleanup allow-list were reviewed statically. Neither `pwsh` nor Windows PowerShell is installed in this container, so the script itself was not executed here.
- The current runtime does not include Story Mode, chapter objectives, Totenkopf base, river/bridge transition, Kessler NPC/cutscene, requested achievement unlocks, or a full Geist target-acquisition/combat redesign.
- Existing automated tests cover selected established systems (including dog pathing, exterior apertures and archive reward restoration), but do not validate all requested cross-system acceptance criteria.

**Result:** R29 is a targeted source correction build. It is not a complete fulfilment of the Chapter 1 production brief and must not be presented as a finished campaign release.


### R27/R28 provenance audit

The uploaded archive does not contain R27/R28 release tags or a commit boundary that cleanly separates those releases. Git reports `HEAD = 0137163` (`chore: remove obsolete legacy modules`) and a large working-tree diff; the changelog is the only explicit R27/R28 version ledger. Consequently, attribution by release is limited to the changelog plus current code/test inspection, not a diff between two complete immutable release snapshots.

| Area | Present in current source | Runtime/test evidence | Finding |
|---|---|---|---|
| R27 radio bunker | `audio/radio-ambience-system.js`, bunker radio layout/rendering and audio wiring | Module is imported from `game.js`; layout/audio tests exist | Code is integrated; browser/audio listening was not verified. |
| R27 Ubermutant cover strike | Dedicated attack controller and cover-destruction path | Controller and cover tests exist | Code is integrated; live tactical readability was not checked. |
| R27 spawn tuning and radio placement | probability constants and layout placement | deterministic boundary/layout tests | Code and tests exist. |
| R27 comic artwork/dialogue | local six-panel WebP plus DOM dialogue | source and comic tests | Art/text is wired; bubble overflow was not measured before R29. |
| R28 player composition | frame-24 generic weapon mask, full-body lower frames, 72px compositor seam; crouch branch draws full crouch frame | atlas generator, compositor and crouch tests | These are in code; does not by itself prove correct anatomy/hand contact in the running browser. |
| R28 weapon rig | shared pistol/long-gun rig, common 0.55 scale | old tests asserted 0.55 | In source but visibly suspect in the supplied screenshot. R29 replaces it with seven individually calibrated grips/scales. |
| R28 Iron Bastion | type-9 building, renderer and mutant garrison placement | building/render/garrison tests | In code and unit-tested; live overlap/visual QA remains outstanding. |
| R28 secret archive recovery | document re-creation in progression/pickup path | tests verify restoration and no respawn after collection | In code and unit-tested. Persistence across all historical saves still needs browser/save-file testing. |
| R28 mode design | `GAME_MODES_DESIGN.md` | no story-mode entry, controller, objective graph or fixed level runtime in `game.js` | Documentation only, not a playable Story Mode. |

The current project also contains real source paths for exterior-window apertures, multi-floor transit and dog-specific AI. Regression tests exercise a number of those contracts. That is narrower than the requested end-to-end browser tests: a test of aperture geometry is not proof of every floor, enemy portal and player traversal working together visually.

### Browser and performance attempt

An HTTP server was started on port 5500. Chromium 144 was available, but both headless and Xvfb screenshot launches hung before the server logged a request; no `?playerSprites=1` page screenshot could be produced. The static weapon/atlas composite is retained only as a developer inspection, not as evidence of in-game alignment. No MP40/MP-43/Tesla/Panzerfaust stress run or frame/object-count instrumentation was completed, so no performance improvement is claimed.

### ZIP clean-copy verification

PASS — `/mnt/data/Escape_from_Castle_Wolfenstein_R29.zip` passes `unzip -t`; the archive was extracted into a new clean directory (without `.git`), and `npm run check` passed from that extracted copy: 166 JavaScript files, 164 runtime modules, 603/603 tests. This is separate from browser visual QA, which remains unverified.


## Stage 4.16.0 — R30: partial Story foundation, Geist sprite and achievement presentation

- Added the global achievements `geist_hunter`, `rocket_cutter` and `chapter1_complete`. Geist unlock is connected to its confirmed enemy-death reward. Rocket and chapter unlocks are connected to the Story Chapter 1 event director and require the respective confirmed destruction / completed Kessler conversation events.
- Added Steam-inspired, non-blocking achievement toasts with a single-card queue, duplicate suppression, responsive layout, live-region announcement and reduced-motion support. Existing archive rendering reads the expanded progression definition list.
- Added an original 20-frame Geist atlas and runtime state selection. The former procedural renderer is retained as a fallback; actor dimensions, AI and combat targeting are not claimed to be redesigned.
- Restored the action-frame-7 forearm/glove pixels in Blazkowicz's frame-24 weapon-ready pose via the atlas generator. The weapon-only atlas and `y=72` body seam are unchanged.
- Added the versioned campaign save/objective/encounter state machine and legacy-safe `mode`/`chapterId` game-state fields. The debug bridge exercises event sequencing; it is not a world implementation.

### R30 automated checks

`npm run check` — passed: 174 JavaScript files, 172 runtime modules, relative imports resolved, no cycles; syntax check passed; **623 tests passed, 0 failed**. Browser-only visual QA has not been certified by this report. Local HTTP checks returned 200 for the app shell, runtime modules and both updated sprite atlases, but headless Chromium timed out before producing DOM or screenshot output (DBus/zygote errors). A static source-cell preview is stored at `qa/weapon-grip-static-atlas-preview.jpg`; it is not an in-game screenshot.

### R30 outstanding work

- Story Mode menu selection and playable chapter world.
- Authored Totenkopf facility, rocket control/sabotage/collapse/lockdown, Tesla/radio world objects and their real linked effects.
- River/bridge render, audio, motor interaction and synchronized collision.
- Ludwig Kessler *The Old Blood* Sprite actor, sawmill placement, dialogue/camera state machine and final cutscene.
- Full browser walkthrough and visual QA for all sprite animations, all seven player weapons and the complete chapter.

**R30 result:** verified partial implementation only. The first-Kill Geist achievement and achievement presentation are wired into the live progression system. The Rocket and Chapter 1 unlock contracts exist but cannot be earned through ordinary play yet because their owning authored world events and cutscene have not been shipped.

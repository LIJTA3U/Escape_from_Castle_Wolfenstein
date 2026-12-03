# R32 — playable Totenkopf base vertical slice (partial)

- Added distinct Endless Mode and Story Mode start-menu choices; Endless remains the default and both modes retain the shared simulation stack.
- Spawned a fixed four-building Totenkopf facility at 6000 m using existing architecture blueprints, garrison population, stair/door traversal, collision and renderer. Procedural spawning is suppressed within the authored base band.
- Added the upper-floor Main Rocket Control Room, proximity discovery, 4.5-second interruptible E interaction, V2 destruction prop/effect, persistent launch-prevention transaction and shared full-alert event.
- Added Tesla and radio optional objective wiring. The Tesla generator disables only its linked electric barriers; optional tasks can be completed before the main control-room objective.
- Added an Outer Compound gate trigger gated on V2 destruction; river progression cannot bypass the exit objective.
- Added regression coverage for authored layout, room discovery, sabotage, optional objective order, exit gating and spawn suppression.
- **Still incomplete:** full lockdown/reinforcements, multiple exfiltration routes, river/bridge, sawmill, Ludwig Kessler (The Old Blood) sprite/NPC and ending cutscene. No completed browser visual QA is claimed.

# R31 — Totenkopf rocket objective sequence

- Clarified Chapter 1's rocket-base mission around the three user-approved objectives: locate the Main Control Room, stop the V2 launch before launch, and reach the Outer Compound.
- Added a Russian mission briefing describing Deathshead's London threat, unknown chemical warhead, self-destruct switch and emergency evacuation.
- Added an interruptible, configurable rocket-console hold sequence. It commits the self-destruct and rocket-destruction events only after uninterrupted interaction; leaving range, taking an interrupting hit or changing mission state cancels the attempt.
- Persisted `rocketLaunchPrevented` and `escape.outerCompoundReached`, and added checkpoints for the control room, emergency evacuation and Outer Compound.
- Migrated R30 objective identifiers (`rocket-destroyed`, `base-evacuated`) to the clarified objective IDs.
- Added regression coverage for objective gating, sabotage interruption/retry, persistence and save migration.
- **Not implemented in R31:** authored Totenkopf geometry, room/console collider and E-key binding, rocket visual destruction, alert-state enemy/world changes, and the evacuation route. The new interaction service is the logic boundary to connect to those future world objects.

## Stage 4.16.0 — R30: Geist atlas, achievement toast and Chapter 1 foundations (partial)

- Added three persistent global achievements for the first Geist kill, Totenkopf rocket destruction and Chapter 1 completion; only confirmed events are eligible to unlock the latter two.
- Connected confirmed Geist deaths to the progression action and added a queued, responsive, Steam-inspired achievement notification with a live region and reduced-motion support.
- Added an original 20-frame Geist atlas, state-to-frame resolver and runtime image loader. The existing procedural renderer remains a safe fallback; AI, physics and hitboxes are not duplicated.
- Restored the weapon-ready Blazkowicz forearm/glove from action-atlas frame 7 into the full-body frame-24 upper section. The 72px belt seam and single weapon-only rendering layer are preserved.
- Added versioned campaign persistence, an idempotent objective ledger, distance-band encounter contracts, Story Chapter 1 transition/event gating, and global-achievement dispatch for confirmed rocket and Kessler completion events.
- Added `mode` and `chapterId` to the state contract with legacy-safe defaults and exposed `WolfGame.storyDebug` for development-only event tests.
- Bumped cache keys and app version to 4.16.0; added regression coverage and `IMPLEMENTATION_STATUS_R30.md`.
- **Still not playable / not delivered:** Story Mode menu selection, authored Totenkopf base and interior, rocket world event/lockdown, Tesla/radio objects and consequences, river/bridge/collision, Kessler NPC sprite and final cutscene. No browser end-to-end QA is claimed.

## Stage 4.15.1 — R29.1: comic dialogue and balloon alignment

- Rewrote all six Russian comic captions as shorter, more natural first-person lines; the brief now reads as Blazkowicz's private thoughts rather than a sequence of mission-report fragments.
- Added the *Return to Castle Wolfenstein* operation **«Воскрешение»** by its correct mission-group name and identified its three parts: «Раскопки» (*The Dig*), «Возвращение в замок Вольфенштайн» (*Return to Castle Wolfenstein*) and «Генрих» (*Heinrich*). The dialogue keeps Helga von Schabbs' notes and Nachtsonne research as separate dossier threads rather than mislabelling them as RTCW objectives.
- Repositioned each text block higher within the oval reading area of its illustrated balloon; the lower row received the larger correction because its previous text anchors sat down in the balloon tails. The text boxes were re-centred against the actual balloon widths. On narrow screens the comic sheet remains at a readable minimum width and becomes horizontally scrollable instead of shrinking the dialogue to tiny text.
- Added Russian language metadata and accessible labels to the dialogue overlays.
- Bumped the app and asset cache version to 4.15.1 and added regression tests for mission attribution, dialogue length, accessible text and all six raised anchors.
- No new claim is made for the incomplete Story Mode or the remaining visual/gameplay work listed in `QA_REPORT.md`.

## Stage 4.15.0 — R29: targeted visual corrections (partial release)

- Replaced the shared weapon-only sprite offset with seven weapon-specific grip coordinates and scales. The renderer scales the source grip before translating it to the common body-hand pivot, and continues to draw a single weapon-only atlas instance.
- Normalized the HUD portrait iris to its blue palette across reaction states. The terminal death overlay takes priority over pickup/reaction expressions and does not add combat wounds to an otherwise undamaged portrait.
- Added `fitComicDialogueBubbles()` and scheduled fitting after DOM insertion, image load and viewport resize; balloon text wraps and contracts within each authored bubble.
- Added `geist-geometry.js`; Geist's rendered body is widened 10% on X only about its existing centre. The head/body hit zones share that factor. Existing height, base render scale and hover offsets are preserved.
- Added regression tests for per-weapon grip calibration, portrait state priority, comic balloon fitting and Geist width/hitbox consistency.
- Updated release version and cache-busting to 4.15.0.
- **Not delivered in R29:** playable Story Mode/Chapter 1, Totenkopf base, Tesla/radio optional objectives, bridge/river, Kessler sprite/cutscene, cross-mode achievement persistence, full Geist redesign/hostile creature targeting, and in-browser visual/performance certification. These remain explicit open work, not completed features.

## Stage 4.14.0 — R28: Sprite rig repair, Iron Bastion and archive reliability

- Fixed the duplicate-gun composition: the generic firearm baked into Blazkowicz's armed torso frame is cleared by the reproducible atlas generator; the equipped weapon atlas is now the sole visible firearm layer.
- Fixed crouch composition so a complete crouched body is drawn instead of pasting the standing armed torso over crouched legs. The selected weapon is attached at a lower crouch grip position.
- Increased the seven weapon-only sprite scales to 0.55 while retaining the authored grip pivot and original 192×96 atlas cells.
- Moved the standing torso/leg compositor seam to the belt line (72 px) to reduce mismatched upper-thigh overlap; the lower body still comes from the same full-body atlas.
- Added the two-storey Iron Bastion archetype (type 9), with a distinct twin-tower steel/stone silhouette and a seven-enemy garrison containing at least two randomly selected mutants.
- Randomized mutant archetypes and their interior placement in building garrisons while retaining existing garrison totals; the Black Sun Keep still has exactly two top-floor defenders.
- Secret Archive document rewards are restored if an older/missing world state reaches the destroyed-wall event without the guaranteed pickup.
- Rewrote the six intro monologues to make the perimeter, Agent One's loss, the mission to reach Kessler, and the river/sawmill destination clearer without depicting the meeting.
- Fixed the player atlas generator: if the bulky authoring contact sheet is absent from the distribution, it now reprocesses the shipped canonical RGBA atlas instead of failing.
- Added regression coverage for Sprite composition, weapon scale, Iron Bastion geometry/garrison randomization, missing archive documents and comic continuity.

## Stage 4.13.0 — R27: intro comic redesign, radio bunker ambience, cover-breaking tactics and spawn balance

- Replaced the six-panel intro artwork with an original, symbol-safe vintage graphic-novel sheet. Dialogue now appears in six aligned speech balloons over the art, with Russian text kept outside the image asset for clean typography and easy editing.
- Preserved the story order: the outer door is still inside the guarded perimeter; Richard Wesley / Agent One appears only in memory; Kessler remains a future contact at the sawmill beyond the river.
- Added a dedicated field radio to the radio bunker's CONTROL ROOM and sparse procedural static/tuning chatter, spatially activated only while the player occupies the bunker interior.
- Added a distinct close-range dual-knife cover strike for the Ubermutant. Each registered strike applies 10 durability damage to every cover within the knife arc on the same floor; the boss uses suppressive machine-gun fire while the cover is still outside knife reach.
- Adjusted the R26 spawn bands by the exact requested increments: Sniffer +1 percentage point; vertical platforms +0.5 percentage point; ordinary ammo pickup band −1.5 percentage points.
- Restored the documented module layout by deleting 146 unreferenced flat legacy modules and three obsolete legacy directories from the delivered archive; domain-folder modules remain canonical.
- Extended WolfGame with floor-specific enemy spawning, a radio-bunker shortcut, player-vitals controls and per-weapon ammo controls for repeatable QA.
- Added regression coverage for new radio placement/audio, Ubermutant knife reach, console commands and the exact probability boundaries.

## Existing player Sprite work retained from R26

The R26 full-body player atlas and render-mode separation were retained. The seven-row weapon atlas received a mechanical-detail pass (toggle links, folding-stock hardware, magazine/receiver details, Panzerfaust fins and Tesla/rail-cannon coil components) without changing its 960×672 dimensions, 192×96 cells, weapon slots, action columns or grip pivot. Existing Canvas/Sprite separation, shared grip rig and ladder-artifact fixes remain in place and are covered by the current regression suite.

## Stage 4.11.1 / R26

- Исправлен вызов вступительного комикса: он зарегистрирован в имеющемся `WolfGame` API как `WolfGame.showIntro()` и документирован в `WolfGame.help()`; лишний глобальный `Wolf` удалён.
- Переписан сюжет шести панелей: Ричард Уэсли («Агент Один») в воспоминании поручает Бласковицу встретиться с Кесслером у лесопилки за рекой; Бласковиц скорбит о погибшем напарнике. Комикс заканчивается выходом из замка и не показывает встречу.
- Canvas-режим снова рисует самостоятельную процедурную модель; Sprite остаётся самостоятельным режимом и использует Canvas только на время загрузки атласа.
- Вооружённая композиция Sprite использует единый канонический атлас для верхней части модели и ног, чтобы не смешивать разные исходники и не отрывать ноги. Координаты оружия привязаны к существующей двухручной позе, дополнительные ладони больше не рисуются.
- Удалены остатки встроенной лестницы из кадров climb; визуальная лестница остаётся только в уровне.
- Обновлены генераторы и документация, версия приложения и cache-buster до 4.11.1.

## Stage 4.11.0 / R25

- Добавлен одностраничный вступительный комикс из шести панелей, показываемый один раз на профиль браузера; пропуск доступен кнопкой и клавишами Escape/Enter/Space. в R25 использовался временный отдельный глобал; в R26 повторный показ переведён на `WolfGame.showIntro()`.
- Исправлен `drawExperimentalSpritePlayer`: foreground hand clipping теперь берёт `handLayer` из общего `PLAYER_WEAPON_HAND_RIG`, а не из pistol/longGun attachment, что устраняет чтение `x` у undefined и обрыв рендера.
- Обновлены версия/cache-busting, регрессионные тесты и сюжетная документация. Удалён неиспользуемый `js/modules/world/spawn-area-clear.js`.

## 4.10.9 / R24 — articulated hand attachment, matching player modes and HUD scale

- Replaced weapon-specific upper-body swaps with one weapon-neutral two-hand pose from the supplied action atlas (frame 7) for all seven weapons.
- Added a true layered grip order: player forearms, weapon geometry, then the original wrist/hand pixels from the same pose. The hand patch follows the weapon pivot, aim angle, recoil and reload offsets, so no extra arms or duplicated palms are created.
- Recalibrated per-class attachment transforms around the shared hand pivot; weapon-only PNGs now meet the player's actual wrist positions rather than floating ahead of the body.
- Canvas and Sprite modes share the exact same 128×112 atlas compositor, body anchor and locomotion frame timing; idle/walk/run/crouch lower-body animation is preserved.
- Increased the front-facing Canvas HUD portrait scale while keeping its original 96×96 backing canvas and live damage/reaction behavior.
- Bumped the app/cache version to 4.10.9 and added cache-busting to the updated player and weapon atlases.
- Updated regression tests for the unified pose and animated grip transform. `npm run check` passes: 578 tests, 0 failures.

## 4.10.8 / R23 — single-source weapon grip and sprite-matched Canvas player

- Removed sleeves, palms and fingers from the weapon atlas generator; weapon PNGs now contain firearms only.
- Added a distinct compact pistol-ready upper-body pose for Luger P08; long guns use the authored two-handed pose.
- Added semantic per-class weapon attachment transforms and a single arm/hand source, eliminating the duplicate four-hand composite.
- Canvas and Sprite modes now share the same atlas-based Canvas compositor and retain the same 128×112 body anchor and locomotion gait.
- Enlarged the front-facing Canvas HUD portrait to fill the existing status cell while keeping its live health/reaction expressions.

# Changelog

## 4.10.7 / R22 — player sprite corrections, Canvas HUD face, archive persistence and module cleanup

- Tightened the atlas background-removal threshold and added a lower-footwear foreground mask so dark boot pixels survive JPEG background cleanup.
- Rebuilt the 5×7 weapon atlas with straight, individually identifiable weapon silhouettes; foreground hands now sit over the grip/fore-end, and action states no longer roll the whole weapon sprite. Display names are MP40 and MP-43.
- Resolved player facing from horizontal aim direction so aiming behind the character turns the player model and its weapon rig together; near-vertical aiming retains the last facing.
- Replaced the side-profile sprite portrait with a separate front-facing Canvas portrait; removed portrait-image loading and generation.
- Redrew the discovered secret-archive portal from live world/floor coordinates after cached building bitmaps are painted.
- Canvas explosive deaths now leave the live model and reveal the ash-effect layer at the same transition time as Sprite mode.
- Deleted 146 flat duplicate modules and two duplicate controller directories. Canonical runtime modules now exist only under the 12 domain folders.
- Rounded mobile viewport dimensions and skipped duplicate resize style writes; retained existing safe-area/touch-control layouts.
- Added regression coverage; `npm run check` and `npm test` pass.

## 4.10.6 / R21 — ladder and door ownership, sprite grips, dog recovery and HUD portrait

- Ladder travel now owns the player's vertical position for the entire climb. Lift/bypass support no longer overrides the climbing state or snaps the player off the upper landing; bypass platforms also yield to a player standing on a building floor.
- Closed-door checks now run during stationary contact as well as world scrolling, and swept collision continues to block both approach directions while allowing retreat.
- Removed the extra procedural sleeve overlay from Sprite mode. The selected weapon PNG already contains its own paired sleeves and grip gloves; it is now drawn once at its grip-aligned pivot. The weapon sprite is scaled to its intended in-world size and remains unique to the equipped slot.
- Restored the lower part of climb cells 38–40 in the full-body atlas. The old cleanup mask cut through the last 53 pixels of the frames, removing legs and boots; atlas generation now preserves the complete lower silhouette.
- Fatal hits during a jump retain vertical velocity and use a small death-only fall solver to land on the first floor/platform below. Death smoke/ash follows the falling player and stops following on landing.
- Canvas death presentation now eases from the impact pose into a final prone pose instead of applying an immediate fixed rotation; the corpse remains rendered even though the live actor is no longer visible.
- Embedded dogs are guided through the nearest collision-safe side of the cover instead of being frozen in place. Hearing/scent processing runs before the blocked-movement wait so a dog can still investigate sounds while movement is temporarily obstructed.
- The HUD portrait is painted through Canvas from the actual Blazkowicz atlas face crop. Canvas overlays add increasingly visible cheek, temple and jaw injuries at 80/60/40/20 health thresholds.
- Added R21 regression coverage for climb/lift and bypass interaction, closed doors across all building archetypes, embedded dogs, blocked-dog hearing, airborne death, Canvas death posture, weapon grip layers and progressive HUD injuries.
- Bumped app/cache version to 4.10.6.

## 4.10.5 / R20 — Sprite, mine, traversal and menu fixes

- Reworked full-body atlas cleanup at the source generator: per-tile edge-connected background removal and small-island cleanup eliminate stray pixels around the head; climb cells are composited with alpha replacement so no ladder from the source sheet remains baked into the character.
- Sprite action selection no longer layers a generic rifle from the body atlas over the separate equipped weapon. Fire, aim and reload are rendered through the selected weapon's own unique atlas row; ladder pose is selected only during actual vertical ladder traversal, not ordinary diagonal stair movement.
- Walk/run/crouch gait phases advance from absolute movement speed while moving backward; the same forward-authored locomotion clip is reused.
- Contact mines now invoke `destroyObstacle` and the normal blast pipeline, with one player damage event. Expanded explosive cause classification so fatal mine/grenade/Panzerfaust/rocket/barrel/bomb damage plays the explosion death sequence; reduced lethal screen shake from 8 to 2.
- Broken exterior-window portal detection is now keyed independently by building and facade side. Added full integration coverage for every generated upper-storey pane in all building archetypes and both exterior directions.
- The discovered secret-archive portal gets an edge hint while off-screen; the hint remains as long as the player is still inside the containing building, including the bitmap-cache fallback path.
- Moved the Tesla-lab chest clear of generator footprints and explicitly rejected pickups inside Tesla-generator footprints.
- Main-menu tips now rotate across SS tactics, sound/noise, searchlights, dogs, mines, Tesla generators, stamina, windows and heavy-enemy behavior.
- Bumped app/cache version to 4.10.5 and added regression tests for the requested issues.

## 4.10.4 / R19 — Unified sprites, death and module organization

- Replaced the two-body Sprite path with one 42-frame Blazkowicz atlas; the reference 4×4 action sheet is retained but no longer loaded as a second body model.
- Replaced Canvas-captured weapon PNGs with seven distinct hand-authored sprite models, each with idle/aim/fire/reload/empty states and grip-arm details. Sprite mode and world pickups use the unique PNGs; there is no Canvas weapon substitution while Sprite assets load.
- Rebuilt the HUD portrait from the same player artwork and repositioned progressive damage marks to the cheek/jaw without painting over the source eye.
- Added impact/collapse death frames. Mine/explosion deaths dissolve into a layered ash mound with smoke/embers; the sequence lasts five seconds and completes once.
- Added `deathSequence` to the fixed game-state contract; initialized finite world frame `scroll`/`previousPlayerY` before player-motion early returns to resolve the reported runtime exceptions.
- Reorganized 160 modules into 12 domain directories under `js/modules/` and updated relative imports.
- Bumped runtime cache version to 4.10.4. Phaser 4 evaluation is documented separately; Phaser is not a dependency.
- Added regression coverage for death-state mutability, mine/explosion classification, five-second completion, death animation frames and building update after a player death early-return.

## Stage 4.10.2 — R18: action sheet integration, HUD recovery, portrait and roof decor

- Fixed `ReferenceError: metal is not defined` in `drawRetroWeaponIcon`; the Wolf3D HUD no longer aborts the update loop while drawing weapon icons.
- Kept Storm Rifle as slot 4; no Venom Gun is introduced. HUD artwork and metadata match the seven configured weapons.
- Included the user's 512×448 4×4 action atlas byte-for-byte. It supplies punch, knife, grenade, damage and death poses. Aim/fire/reload/jump remain on the armed-body atlas and separate equipped-weapon layer so generic baked weapons do not replace the live weapon sprite.
- Preserved the Canvas-derived 5×7 weapon sprite sheet and exact Canvas registration pivot; selected-weapon recoil/fire/reload states are rendered by the dedicated weapon atlas.
- Added height-aware vertical fitting for tall interior decorations on short upper storeys. Props are anchored to the floor, shrunk only as needed and clipped below the roof clearance margin.
- Portrait uses the same Blazkowicz sprite palette and facial proportions, cumulative damage marks, a guaranteed open eye at 20% health, and distinct radio/Tesla/grenade-kill reactions.
- Chapter I continuity corrected: Wolfenstein 3D and the inside-castle RTCW events are prior history; the Heinrich I ritual and RTCW operations outside the castle are not completed yet.
- HUD and player-render switches are adjacent above the Wolf3D status bar; records return button remains sticky above the classic HUD.

## 4.9.6 — R13: real weapon sprite atlas, stable movement and collision performance

- Добавлен отдельный настоящий прозрачный PNG-атлас оружия 4×7 (`assets/sprites/weapons/weapons-atlas.png`): семь строк для семи экипируемых видов оружия и четыре состояния `idle/aim/fire/reload`. Sprite-рендерер берёт изображение непосредственно из PNG-атласа; Canvas-модели оружия больше не растрируются в runtime.
- Исходные Canvas-рисунки оружия/подборов и звуковые профили `weapon-audio.js` сохранены. Спрайтовый слой не меняет снаряды, расход патронов или таймеры.
- Неподвижный присед закреплён на одном низком кадре; бег использует fixed-step gait phase и hysteresis, а не `gameClock`/частоту вывода кадров.
- Разбитое наружное окно проверяется по пересечению всей движущейся апертуры с хитбоксом. При небольшом рассогласовании `floorIndex` этаж выводится из действительной высоты опоры игрока; разрушенное окно остаётся проходимым только на верхнем этаже.
- Удалён поиск свободной точки в радиусе 420 px для застрявших собак. Он проверял только конечную позицию и мог переносить собаку сквозь стену. Теперь используются неизменяемая позиция при блокировке, таймер повторной попытки и swept collision с почти полным размером тела; общий cover-solver больше не телепортирует собак. Спавн собак проверяет свободный объём.
- Неподвижные турели исключены из коррекции контакта игрока и generic cover displacement; игрок не может отталкивать их бесконечно.
- Поправлены координаты мирового низа при размещении добычи на этажах: высота этажа предмета больше не подменяет глобальную высоту земли при проверке обходных платформ прожекторов/радиомачт. Обходные маршруты используют фактическую высоту настила.
- Оптимизированы canine collision/recovery и broadphase фасадных окон в лучевых проверках; убраны повторные десятки запросов коллизии в каждом кадре.
- Canvas/Sprite переключение и один полнотелый атлас Бласковица сохранены; новые модели персонажа не создавались.

## 4.9.5 — R12: single-style sprite atlas, window escape and building Geist physics

- Удалено смешение старых locomotion-кадров и нового action-набора. Sprite-рендерер использует только `blazkowicz-full-atlas.png`: 42 кадра, сетка 6×7, общая точка подошвы 108. Несовместимые прежние PNG-атласы и манифесты убраны из дистрибутива.
- Во время загрузки единственного PNG Sprite-рендерер не подменяет тело старой Canvas-моделью; это убирает визуальный скачок стиля. Canvas остаётся отдельным режимом по умолчанию и fallback при реальной ошибке загрузки.
- Приседание на земле имеет приоритет над стоячими action-кадрами (в том числе при прицеливании/стрельбе); weapon/effect layers и 44px crouch hitbox остаются в существующих системах.
- Проём наружного окна теперь доходит до 4px над полом; прежняя щель 50px не пересекалась с 44px crouch hitbox. Целое стекло блокирует движение, разбитое окно даёт 44px проход. После выхода через фасадный проём игрок снимается с поддержки верхнего этажа до полного выхода hitbox за здание и затем падает на наружный пол.
- Открытая наружная дверь больше не делает случайное соседнее окно проходимым: требуется соответствие с точной дверью, которая заблокировала и затем разрешила вход.
- Исправлен Geist внутри многоэтажных зданий: полётная высота/фаза и blink-цикл продолжаются на внутренних этажах. Точка материализации ограничена текущим зданием и проверяется мировой коллизией, чтобы не телепортироваться сквозь стены.
- Видео-review: подтверждены смешение art rows, невозможное вертикальное пересечение окна при приседе и остановка Geist-ветки при `buildingId`. Поведение пехоты по этажам не менялось без достоверной демонстрации проникновения через перекрытия.
- QA: `npm test` — 525/525; `npm run check` — 157 JavaScript-файлов, 155 runtime-модулей, относительные импорты разрешены, циклов нет.


## 4.9.4 — единый атлас и исправление приседания

- Объединены базовые и action-кадры Бласковица в один PNG-атлас 4×9; Sprite-рендерер загружает ровно одно изображение.
- Координаты кадров действий смещены на пять строк единого атласа.
- При приседании выбор позы приседания/движения в приседе имеет приоритет над прицеливанием и жестами ожидания; активные боевые действия сохраняют свои клипы.
- Canvas-рендерер и общая физика не изменены.

## 4.9.3 — R10: combat triggers, canine recovery, Tesla balance and sprite action atlas

- Боевая музыка включается сразу, если по игроку летит вражеский снаряд/он получает попадание, а также когда не менее двух ближайших противников уже заметили его. Для одиночного скрытого обнаружения прежняя логика входа в бой сохранена.
- Собаки больше не заходят корпусом в закрытый дверной проём: безопасная дистанция учитывает ширину двери и размер собаки. При наличии открытого альтернативного перехода собака предпочитает его; восстановление из уже возникшего пересечения с препятствием использует общий collision query и не телепортирует через стены.
- Наружные оконные проёмы увеличены по высоте с 92 до 108 px при сохранении привязки к фасаду и проверки границ здания. На этажах с ограничением потолочной плитой нижняя кромка корректируется, чтобы оставить проём пригодным для присевшего игрока.
- Контур обнаруженного секретного входа рисуется после светового overlay, поэтому поворот игрока и выход из конуса освещения больше не скрывают найденный проход.
- Tesla Gun может уничтожать searchlight/spotlight/projector цели. Оглушение врага теперь возможно только после 2,5 секунд непрерывного контакта и один раз на каждого врага; дальнейшие попадания дают только замедление движения. Скорости AI/патруля/флангов/особых атак используют общий коэффициент замедления.
- Кулаки и нож наносят урон генераторам лаборатории Теслы; радиусный взрыв гранаты также уменьшает их прочность с учётом расстояния, этажа и line-of-sight.
- Sprite-режим получил отдельный 4×4 RGBA action-atlas (16 полнотелых поз): фазы прыжка/приземления, выстрел/отдача, прицеливание, перезарядка, кулачный и ножевой удар, замах/выпуск гранаты, реакция на урон и смерть. Пять базовых клипов idle/walk/run/crouch/crouchWalk остаются в основном атласе. Селектор читает игровые таймеры и не выполняет игровые события повторно.
- Canvas-рендерер сохранён как режим по умолчанию и fallback; общие физика, коллизии, урон, расход боеприпасов и projectile-системы не перенесены в анимационный код. Семь моделей оружия продолжают рисоваться отдельным слоем.
- Регрессии: `npm test` — 522/522; `npm run check` — 157 JS-файлов, 155 runtime-модулей, импорт-циклов нет.

## 4.9.2 — R9: player sprite alignment, low window hop and room traversal

- Sprite-кадры теперь имеют собственные `groundAnchorY`: видимые подошвы совмещаются с физической координатой пола, а прозрачный отступ ячейки больше не поднимает персонажа над землёй. Canvas сохранён.
- Добавлен отдельный низкий импульс прыжка из присяда; присевший силуэт/профиль сохраняется в воздухе до фактического приземления. Низкий проход через наружное окно разрешён только после разрушения стекла.
- Коллизии закрытых дверей распространены на межкомнатные проёмы. Сохраняется ссылка на точную дверь, блокирующую проход; нажатие E открывает её, а не соседнюю дверь или сундук.
- Позиции наружных окон рассчитываются относительно локальной геометрии фасада-владельца, проверяются по полосе наружной стены и синхронизируются с прокруткой здания.
- Архивный портал получает отдельный передний контур после отрисовки игрока без заливки самого отверстия. Секретные документы гарантированно размещаются на столе/аналое и не используют bob-анимацию.
- Добавлен `SPRITE_ANIMATION_ROADMAP.md`: механики движения, прыжков, лестниц, оружия, перезарядки, ближнего боя, бросков, укрытий, взаимодействий, урона и поэтапный проект слоистой спрайтовой анимации.
- Регрессионное покрытие: 514 тестов пройдено; import/syntax check — 157 JS-файлов, 155 runtime-модулей, без циклов.

## 4.9.1 — R8: combat-floor dependency, canine collision and cover spacing

- Fixed the `getBuildingFloorY is not defined` runtime error in `combat-system-graph.js` by importing the shared geometry fallback and injecting the configured floor resolver from the composition root. Added `getCombatPlayerFloor()` and corrected nullish ladder-transition detection.
- Dogs no longer receive generic navigation movement in addition to their dedicated canine movement controller. This removes the per-frame double-step that caused jitter.
- Dog chase, wind-up, leap, latch-follow and recovery movement now use swept body collision against world geometry with actor half-width/half-height. Blocked leaps/latches abort before damage or positional snap, so dogs cannot pass through walls or closed doors.
- Replaced the old full dog-state reset on blocked movement with a preserved alert/search state and short blocked-path wait. Unalerted patrol dogs reverse and pause at solid geometry instead of twitching against it.
- Added prominent, layered shoulder pauldrons to both Grenadier shoulders. No separate hand was added to the integrated launcher arm; model footprint and hitboxes are unchanged.
- Added a 240px edge-to-edge minimum gap between independently spawned covers to prevent continuous back-to-back cover chains.
- Updated README, architecture documentation, roadmap and QA report. Added regression tests for the runtime floor resolver, dog movement ownership/collision, and cover spacing.
- QA: `npm test` and `npm run check` results are recorded in `QA_REPORT.md`. Browser visual playtest is not claimed.

## Stage 4.9.0 — R7: entry flow, infantry rollback and domain graph split

- Fixed exterior-door entry flow. When a closed facade door halts world scroll, `building-update-system.js` stores the exact `{ buildingId, floor, worldX }` reference in the sealed `gameState`; `interactDoor()` resolves that door before nearby chests/interior doors. Opening it clears the blocker and releases facade traversal on the matching floor.
- Kept exterior-door interaction range bounded (86 px general search / 112 px for the stored blocker) to avoid opening distant doors accidentally.
- Restored ordinary Wehrmacht rendering to its earlier appearance: original facial details, exposed hand anchors, weapon placement and walk sway. SS-specific rendering remains isolated in its own branch.
- Raised the SS peaked-cap brim above the eye line, removed facial side hair and simplified the face into a clean-shaven compact pixel portrait with Wolf3D-like proportions. SS scale, hitboxes and AI behaviour are unchanged.
- Reinforced both Grenadier shoulder guards with raised plate rims, seams and visible fasteners: an asymmetric organic-side pauldron and a layered cannon-side plate stack. The integrated cannon arm still terminates in the receiver; no extra hand is drawn.
- Kept three domain graph factories in separate modules: world, combat and AI. `game-system-graph.js` is now only the top-level composition root. Domain graphs do not import peer graph modules; cross-domain services are passed as explicit callbacks/dependency objects.
- Registered `blockedOuterDoor` in the sealed state contract and reset it at run start.
- Regression coverage includes entry through five building archetypes, correct door selection when a chest is nearby, Wehrmacht appearance rollback, SS cap/face, Grenadier shoulder armour and graph dependency boundaries.
- QA: `npm test` — 485/485; `npm run check` — 156 JavaScript files, 154 runtime modules, all relative imports resolved, no cycles. Full interactive browser playtest was not claimed.

## Stage 4.8.9 — R6 P0–P2: window traversal, combat continuity, secret archive and architecture

### P0 — регрессии геймплея
- Восстановлен проход через наружные окна: `findExteriorWindowCrossing` находит именно ту панель, которая пересекает игрока на текущем шаге прокрутки, проверяет этаж и вертикальное перекрытие. Неподходящее окно на той же стене больше не открывает произвольный участок фасада; соседняя закрытая наружная дверь не блокирует корректное пересечение через окно. Внутренние двери не используются как уличные барьеры.
- Попадание снаряда по врагу исключено из обработки «близкого пролёта». Прямое попадание наносит урон, но не сбрасывает прицеливание/фазу уже начатой атаки; реальные свидетели рядом по-прежнему могут реагировать на выстрел.
- На руке, встроенной в гранатомёт, убрана кисть: конец конечности оформлен как часть приёмника пушки; противоположная органическая клешня сохранена.
- Секретный портал Чёрной цитадели синхронизирован с верхним этажом и проёмом слабой стены; больше не используется Y-координата первого этажа.

### P1 — визуальная и пространственная целостность
- Рюкзак Бласковица оформлен как один центральный полевой ранец с клапаном, простроченной центральной панелью, боковыми швами, стяжками, нижним карманом, усиленным дном и двумя лямками, уходящими за корпус. Дополнительный боковой объём, который выглядел как второй рюкзак, не добавляется.
- Архивный проход имеет проём шириной 46 px, его контур/порог рисуется по `secretRoom.top/bottom`, а не по базовому полу здания. Портал отрисовывается после фасадного декора и дверей, чтобы поздние проходы рендера не закрывали вход.
- Для архива гарантированно размещаются документы на третьем этаже; есть безопасная детерминированная позиция на случай, когда общий placement resolver не находит свободную точку.

### P2 — архитектура и разгрузка координатора
- Составление игровых доменных систем вынесено из `js/game.js` в `js/modules/core/game-system-graph.js`. Граф владеет созданием и соединением подсистем боя, урона, врагов, зданий, окон, лестниц, секретного архива, снарядов, укрытий, освещения, стелса и спавна.
- `game.js` оставлен браузерным composition root для Canvas/DOM, ввода, звука, состояния приложения, HUD, рендера и игрового цикла. Он передаёт живые зависимости в граф и использует возвращённые сервисы; gameplay-модули не получают доступ к DOM.
- `game.js` сокращён с 579 до 372 строки (−207 строк, около 36%). Удалены ставшие ненужными прямые импорты фабрик и коллизий; зависимости графа передаются явно.
- Добавлен интеграционный тест, который создаёт граф со всеми обязательными зависимостями и проверяет наличие ключевых runtime-систем.

- HUD-макеты, портрет и таймер улыбки не менялись. Баланс оружия, здоровье, урон и характеристики врагов не менялись.
- QA R6: `npm test` — 480/480; `npm run check` — 153 JavaScript-файла, 151 runtime-модуль, относительные импорты разрешены, циклов нет.

## 4.8.8 — R5 Combat, Character & Browser Smoke Polish

- Restored SS ranged-fire visibility path.
- Reworked SS face readability and ranged weapon/hand presentation.
- Removed the exposed pink palm from the Grenadier mechanical launcher hand.
- Consolidated the player backpack into one centered silhouette.
- Reduced hit/headshot/explosion/damage FX intensity.
- Added deterministic humanoid idle/combat pose variants.
- Increased enemy separation correction.
- Repainted the secret archive portal after generic building passes.
- Added `scripts/browser-smoke-test.html`.
- Automated verification: 472/472 tests, import and syntax checks pass.

# Changelog

## 4.10.4 / R19 — Unified sprites, death and module organization

## 4.8.7 — P4 visual/gameplay correction pass

- Restored the SS firearm in normal ranged combat; the shared combat knife appears only during SS melee wind-up.
- Corrected the SS face: smaller natural eyes, restrained mouth and readable facial planes.
- Added mechanical finger, palm and knuckle detail to the Grenadier launcher hand.
- Reduced enemy hit-flash intensity.
- Re-aligned the Black Sun archive entrance with its destructible wall and cache signature so the opened doorway remains visible.
- Reworked the player backpack placement so it sits behind the torso with attached shoulder straps.
- Wolfenstein 3D HUD now shows travelled distance instead of floor; the portrait artwork and reaction logic are unchanged.
- Added a world line-of-sight check for directional guards, so walls and closed doors block normal visual acquisition.

## 4.8.7 — R4 stealth foundations

- Fixed dog scent perception: runtime scent is now event-driven, honours `autoScent: false`, and consumes stance-aware player events without creating a duplicate automatic trail.
- Dog scent detection now considers each signal's strength, radius, remaining lifetime and floor. Weak crouched traces have less reach than running/sprinting traces; stale and cross-floor traces are ignored.
- Ordinary Wehrmacht/SS guards now have a persistent forward-facing visual cone (±62°). The direction is updated by sight, sound investigation and movement, and the rendered humanoid model faces the same direction.
- Ordinary infantry line-of-sight now checks eye height and world occlusion including closed doors and solid building geometry. Geist retains its separate supernatural perception.
- Added R4 stealth regression tests including an end-to-end signature-bus-to-dog-scent integration check.
- QA: 458/458 tests; 152 JavaScript files syntax-checked; 150 runtime modules loaded; relative imports resolved; no cycles.
- No weapon damage, health, enemy sizes, or special-enemy perception balance changed.


## 4.8.5 — R3 character, stairs and secret archive polish

- Added subtle facial details to SS soldiers without changing model dimensions or behaviour.
- Unified the player and SS combat knife through the same shared renderer; adjusted the SS hand placement and removed the obsolete separate weapon silhouette.
- Set the new-weapon predatory grin duration to 3.5 seconds and corrected portrait draw order/eye openness. Damage and death expressions retain priority when appropriate.
- Added articulated mechanical components to the Mutant Grenadier launcher arm without changing its size or combat behaviour.
- Fixed stair traversal so active transitions continue and enemies cannot attack during the transition-start frame.
- Fixed the guaranteed upper-floor secret archive in the three-storey Black Sun Keep; a destroyed weak-wall panel no longer occludes the doorway and the building render cache updates when the wall breaks.
- Added `R3_REVIEW.md` and `STEALTH_REVIEW.md`. Stealth findings are analytical only; stealth balance was not changed in this release.
- QA: 448/448 tests; 152 JavaScript files syntax-checked; 150 runtime modules loaded; relative imports resolved; no cycles.

# CHANGELOG

## Stage 4.8.4 — P2 polish

- Добавлена отдельная экранная реакция на попадание по игроку: янтарная краевая вспышка при поглощении урона бронёй и красная — при потере здоровья. При критически низком здоровье появляется слабая пульсация края. Существующий `game.flash`, используемый также как сигнал портрету HUD, сохранён без изменений.
- Тёмная форма СС получила сдержанные холодные контурные блики по внешним линиям кителя, фуражки и ног. Масштаб модели, основные цвета, хитбоксы и поведение не менялись.
- Эффект хедшота стал менее перегруженным: центральная вспышка компактнее, а отдельное расширяющееся кольцо ослаблено. Урон и критический множитель не менялись.
- Портрет Бласковица и `wolfenstein-retro-hud.js` не изменялись. HUD-макеты оставлены независимыми.
- QA: `npm test` — 439/439; `npm run check` — 151 JS-файл, 149 runtime-модулей. Визуальный browser playtest в этой среде недоступен.


## Stage 4.8.3 — P1 gameplay и visual polish

- Вернули раздельные макеты Wolfenstein 3D и полевого HUD. В ретро-HUD восстановлены подробно прорисованные пиксельные силуэты всех семи видов оружия; финальный слой портрета рисует хищную улыбку после стандартного рта/выражения здоровья.
- Исправлен смертельный урон: HP принудительно устанавливается в 0 и немедленно публикуется в существующие HUD до остановки игрового цикла и показа экрана поражения.
- Уличные укрытия/препятствия больше не появляются в горизонтальном объёме зданий; здания при спавне обходят уже созданные укрытия с зазором.
- Улучшен контакт обеих рук с оружием: плечо, локоть и запястье следуют за теми же локальными точками и углом, что кисти оружия; поддерживающая ладонь Luger оформлена отдельно. Пустая поза рук не остаётся при выброшенном оружии.
- СС получили небольшую детализацию формы и фуражки без изменения масштаба модели, габаритов или AI.
- Попадания по врагам дают яркий краткий impact flash вместо провала прозрачности; многоэтажные здания получили читаемые обозначения этажей.
- Удалено поле/утверждение о месте забега в рейтинге. Таблица результатов сохраняет роль локального архива.
- `scroll * .82` удалён: NPC, собаки и статичные объекты теперь живут в одной системе мировых координат и получают одинаковую прокрутку камеры. Собственная скорость AI и скриптовое движение остаются раздельными; оглушённая собака продолжает перемещаться вместе с миром.
- QA: `npm test` — 432/432; `npm run check` — 150 JS-файлов, 148 runtime-модулей, относительные импорты разрешены, циклов нет. Полноценный браузерный playtest не подтверждён: headless Chromium зависает даже на `about:blank` в текущем окружении.


## Stage 4.8.2 — безопасный спавн, боевая музыка и классический HUD

- Исправлена ошибка запечатанного состояния `secretArchiveCreated`: флаг больше не записывается в `gameState`, существование единственного архива определяется по массиву зданий.
- Добавлен resolver размещения зданий по мировым границам: конфликтующий корпус сдвигается за существующий с зазором 112 px.
- Гранаты Гренадёра не могут уничтожить укрытие даже при 1 HP или при принудительном маршруте урона; они лишь повреждают и подавляют позицию.
- Боевой трек запускается после пяти секунд боя с двумя и более вовлечёнными врагами; Ubermutant включает его немедленно. Audio manager повторяет заблокированный браузером `play()` раз в 900 мс, пока боевое состояние активно.
- Шкала спринта классического HUD привязана к `sprintEnergy`; переключатель HUD расположен под ней. Ячейки оружия и спринта сохранены справа, переключение в полевом режиме доступно сверху и по `F2`.
- Проверены idle-анимации Бласковица после 12 секунд бездействия и их отмена при возобновлении действий.
- Добавлены сквозные тесты на sealed game state, overlap-free building placement, защиту укрытий, двух противников, audio retry и idle.

## Stage 4.8.1 — согласованность портрета, рук и броска камня

- Удалены все постоянные шрамы с лица Бласковица и красные отметины из портрета HUD. Повреждение отображается мимикой и миганием, без добавления лицевых рубцов.
- Общая палитра `BLAZKOWICZ_HAIR` используется в мировом спрайте и портрете HUD.
- Восстановлены прежние точки крепления и геометрия человеческих рук игрока; анимация броска работает как отдельный временный жест.
- Ретро HUD дополнен числом запасных магазинов (`CLIPS`), шумом и уровнем заметности. Портрет меняется по диапазонам здоровья: нормальное, напряжённое, ранение, тяжёлое ранение, критическое и погибшее состояние.
- Камень скрыт как отдельный снаряд во время подготовки: он находится в ладони на замахе, выпускается в момент выноса руки вперёд и затем летит по баллистической дуге, вращаясь.
- Рука Гренадёра создана заново вручную на противоположном плече: анатомия металлической конечности, локтевой подшипник, гидравлика, интегрированный шестикамерный барабан и механическая кисть. Органическая клешня остаётся на своей стороне; ветка модели Гренадёра не использует зеркальное отражение рук.
- Добавлены регрессионные проверки согласованности портрета/волос, полей HUD, человеческих рук, протеза и фазы выпуска камня.

## Stage 4.8.0 — состояние без мутаций, возврат классического силуэта и ретро HUD

- `secretWallBlocked` объявлен в `gameState` до `Object.seal`, валидируется как boolean, связан с игровым backing state и сбрасывается при старте забега. Исправлен `Uncaught TypeError: Cannot add property secretWallBlocked, object is not extensible`.
- Замок возвращён к историческим параметрам Stage 4.5.9: `i * 1320 + 160`, `GROUND`, scale `1.08`, parallax `-worldOffset * .022`.
- Бласковиц возвращён к предыдущему органическому полевому силуэту. Вместо жёстких металлических/роботизированных деталей добавлены умеренные тканевые детали и более выразительное человеческое лицо по визуальному ориентиру `The Old Blood`.
- Добавлен анимированный нижний HUD, вдохновлённый компоновкой `Wolfenstein 3D`: этаж, счёт, броня, портрет, здоровье, боезапас, гранаты и текущая пушка. Портрет имеет циклическое моргание/движение глаз и меняется при уроне/критическом здоровье.
- Кнопка в верхней панели и `F2` переключают классический HUD и прежний полевой HUD. Режим сохраняется в `localStorage`.
- В меню рекордов окончательно убраны формулировки «топ-10/топ-5» и «лидерборд»: это история лучших личных результатов в локальном браузерном архиве.
- Добавлены уникальные версии ресурсов в `index.html` для принудительного обновления локального браузерного кеша.


## Stage 4.7.0 — тактическая читабельность, приманки и секретный архив

- Металлический шестизарядный гранатомёт Гренадёра перенесён на противоположную руку; органическая клешня теперь на другой стороне, тело и голова остаются в исходной ориентации.
- Замок возвращён к исходным мировым координатам и масштабу заднего плана.
- Наружные окна остаются на прежней фасадной высоте; горизонтальное положение скорректировано на 2 px, а рамка/тень уменьшены до 2 px, чтобы весь видимый элемент оставался внутри наружной стойки и не перекрывал входные/выходные двери. Разбитая рама и проём используют одну опорную координату нижней кромки.
- Проверено уничтожение прожекторов Tesla Gun при пересечении луча.
- Детализирован Бласковиц: лицо, волосы/щетина, шрам, плоскости щёк и челюсти, ремень, радиостанция, подсумки, бирка и карабин.
- Добавлен камень-приманка на `H`, включая отдельную кнопку touch UI. Бросок даёт тихий сигнал, удар камня о поверхность — более громкий звук с радиусом 510 px и TTL 3,8 с.
- Трёхэтажная Чёрная цитадель получает одну секретную архивную комнату за слабой разрушаемой стеной; секретные документы гарантированы, а подбор открывает достижение «АРХИВ ЗА КАМЕННОЙ СТЕНОЙ».
- Подобранный нож больше не заменяет огнестрельное оружие в руках; нож отображается как отдельный небольшой инструмент ближнего боя. Модели оружейных подборов — уменьшенные полноценные рендеры соответствующих видов оружия.
- Обычные бонусы и выпадающее оружие проверяют свободное пространство и не появляются внутри препятствий/на неподходящих платформах.
- Дробовая пеллета поражает не более двух разных врагов. Таблица результатов остаётся локальной; онлайн-рейтинг не заявляется.
- Контакт врага с игроком не блокирует движение игрока: противник ищет безопасную позицию сбоку. Выделенная логика укуса собак не перезаписывается общей системой раздвижения акторов.
- Враги реагируют на близкий пролёт пуль/снарядов и получают приблизительную область для расследования, а не точные координаты игрока.
- Perception event bus передаёт типизированные события `noise`, `sight`, `scent`, `alarm`, `radio`, `supernatural` с координатами, этажом, источником, дальностью и временем жизни. Слух и запах остаются отдельными каналами.
- Боевой трек обновлён на `IRON HORIZON — BREACH PROTOCOL` (160 BPM, около 48 с). Он быстрее, тяжелее и ритмически контрастнее исследовательской композиции; музыка оригинальная, без семплов или транскрипции мелодии референса.
- Проверки релиза: `npm test` — 398/398; `npm run check` — 146 JS-файлов, 144 runtime-модуля, относительные импорты разрешены, циклов нет.

## Stage 4.6.0 — отход из окрестностей, боевой нож и динамический саундтрек

- Сюжет переключён с проникновения на отход: Бласковиц уже покинул замок и проходит через охраняемые внешние районы. Замок рисуется дальше позади и движется медленнее мира.
- Исправлена обработка хедшота щитоносца: фронтальное попадание в отдельный хитбокс открытой части шлема обрабатывается раньше рикошета; щитовая плита остаётся защищённой.
- Правая кибернетическая рука Гренадёра оформлена как оригинальный металлический протез в духе кинематографических сегментированных механических рук: шарниры, гидравлика, металлические накладки и интегрированный шестизарядный гранатомёт. Звезда/эмблема отсутствует.
- Панель game-over расширена до 1320 px на широком экране с адаптивным поведением на мобильных устройствах.
- Обновлены силуэты подбираемого оружия; нож и глушитель получили отдельные пиктограммы.
- Добавлен боевой нож: гарантированная логика 25%-го броска у СС типа 8, 2 HP урона, отдельные взмах/удар, звуки, визуальные эффекты и комбо из трёх последовательных атак. `B` переключает нож/кулаки; сенсорные интерфейсы получили отдельное действие.
- Исправлена геометрия входных/выходных дверей наружных стен: игрок должен полностью проходить через проём, окна не могут генерироваться внутри зоны двери, соседняя дверь не делает проходимой всю стену.
- Звуковая сигнатура шагов учитывает стекло, гравий, металл, решётки, обломки и грунт. Восприятие собак сохраняет независимый слуховой и запаховый каналы.
- Добавлен оригинальный 58,18-секундный индустриальный metal-трек `ASHEN PERIMETER — LAST CHECKPOINT` (132 BPM). Динамический директор запускает его после >5 секунд устойчивого боя с 3+ врагами или немедленно при Ubermutant; основная музыка приглушается и плавно возвращается.
- Добавлены регрессионные тесты на хедшот и рикошет, нож/комбо/дроп, pickup-иконки, боевой музыкальный триггер/crossfade, тактильный переключатель и аудио/визуальную сигнатуру.
- QA Stage 4.6.0: 384/384 теста; 145 JS-файлов прошли синтаксический аудит, 143 runtime-модуля загрузились, относительные импорты разрешены, циклов нет.

## Stage 4.5.9 — окна, стелс, глушитель и тактическая модульность

- Восстановлены прежние координаты фасадных окон: стекло высотой 92 px с приподнятым подоконником; отдельный нижний лаз при разрушении — 54 px, проход только в приседе.
- Мутант-гренадёр: отчётливый встроенный наручный шестизарядный гранатомёт с дульным узлом и барабаном подачи поверх механизированной руки.
- Мини-HUD сигнатуры перенесён в левую нижнюю область над подсказками; для touch-интерфейса не перекрывает джойстик.
- Подтверждена стадийная схема enemy update: preparation, movement, dog update, SS squad behaviour и cleanup.
- Добавлено динамическое освещение, реально меняющее заметность и дальность зрения врагов; прожекторы учитывают непрозрачные стены/укрытия.
- Проверены оба независимых собачьих канала — слух через perception event bus и затухающий запаховый след.
- Экран смерти стал послемиссионным отчётом с позицией в рейтинге, лучшими результатами и выделением текущего забега.
- Глушитель Luger P08 появляется как редкий pickup на заводе или третьем этаже трёхэтажной Чёрной цитадели; приглушает звук/вспышку и сбрасывается с началом нового забега.
- Фронтальный выстрел в отдельную хит-зону головы щитоносца наносит двойной урон; бронеплита спереди по-прежнему отражает попадания.
- Регрессионный тест проверяет, что точный хедшот не перехватывается щитом.

## Stage 4.5.8 — сигнатура игрока, восприятие и правила укрытий

- Добавлены `perception-event-bus.js` и `player-signature-system.js`: общий поток шума/визуальных импульсов, расчёт звуковой и визуальной сигнатуры, запись координаты X/этажа для HUD.
- Звуки удара, перезарядки, броска оружия и гранаты, двери, разбитого стекла, бочек, мин и Panzerfaust переведены на общий publisher; источник события сохраняется в цепных взрывах.
- HUD показывает две живые шкалы — шум и заметность — и позицию игрока. Шаги учитывают стойку и материал поверхности; оружейная вспышка повышает заметность, временные сигналы затухают. Заметность управляет дальностью зрения обычных врагов: ×0,72–×1,40; собаки и Geist исключены из этой общей формулы.
- Выстрелы больше не переводят ближайших солдат в alert прямой записью позиции. Обычный слух вызывает расследование источника, но не визуальное подтверждение и не слепую атаку.
- Geist получает отдельную сверхъестественную сигнатуру; собаки продолжают использовать независимые каналы запаха и звука. Подтверждённая собачья цель допускает обход одиночной собакой, но не разрушение укрытия.
- Фланговое окружение и атаки по укрытиям ограничены подтверждённым обнаружением игрока; Hunter, Sniffer, Grenadier, SS и Ubermutant не начинают разрушать укрытие по одному лишь звуковому следу. Полевые укрытия больше не получают урон от оружия/взрывов самого игрока.
- Гренадёрская граната больше не применяет общий взрывной урон по другим врагам; тяжёлый луч турели наносит 2 HP игроку.
- Исправлена отсутствующая зависимость `launchEnemyAttack` у Ubermutant; исправлен радиус взаимодействия с дверьми.
- Наружный разбитый оконный проём теперь 50 px (стекло 46 px + 4 px зазор) и требует приседания. Hunter имеет открытые руки и ограниченную броню; Гренадёр сохраняет собственную шлемную палитру и встроенный гранатомёт.
- Добавлены 17 regression tests. Проверки релиза: `npm test` (368/368) и `npm run check`.

## Stage 4.5.7 — исправления окон, тактическое окружение и семейств врагов

- Исправлен TDZ в `environment-renderer.js`: `floorY` объявляется до вычисления координаты верха укрытия.
- Прочность профилей: дерево 7 HP, растительность 5 HP, мешки с бетоном 10 HP; прочие материалы не ниже 5 HP.
- Введена явная таксономия `soldier` (СС уникальный подтип), `mutant`, `boss` (Ubermutant), `turret`, `supernatural` (Geist), а также отдельное звериное семейство собак. Добавлены family controllers; общий цикл выбирает нужное семейство, не теряя прежний API.
- Ubermutant получил 37 HP вместо 34. Верхняя атака рисует действующую пару рук по тем же плечевым якорям и подавляет resting pose на время удара, устраняя визуальную третью пару.
- `enemy-tactical-surround-system.js` назначает не более трёх фланкеров на одно укрытие за столкновение; один противник остаётся в роли давления. Слоты не освобождаются при гибели назначенного фланкера, чтобы не создавать бесконечную цепочку обходов.
- Уличные враги по другую сторону здания замораживают погоню и остаются привязаны к прокрутке стены; bespoke lunges ограничены исходной позицией на время окклюзии. Глобальный outdoor cap — 8 живых врагов; неуспешный spawn откладывается, а `null` не считается успешным размещением.
- Наружные окна высотой 92 px размещаются минимум в 4 px от потолочного/кровельного перекрытия. Разбитая апертура идёт от окна до пола по всей толщине наружной стены; игрок может пройти через неё, а шум стекла распространяет `glass-break` тревогу.
- Добавлены регрессионные тесты на материал HP, классификацию врагов, Ubermutant HP/анимацию, лимит фланкеров, outdoor cap, окно/шум/проход и ошибку `floorY`.


## Stage 4.5.6 — разрушаемые укрытия, безопасный фланг и выход гарнизона

- Сохранена фирменная способность Geist телепортироваться за спину игрока. Обычный обход препятствий больше не переписывает `enemy.x` на рассчитанную точку около/за игроком; при пересечении тел враг отступает физически в `yield` с ограниченной скоростью.
- Добавлен `enemy-building-exit-queue.js`: выпуск гарнизона по очереди с интервалом 1.15 с, локальным ограничением 2 бойца у одного выхода и общим лимитом 4 вышедших врага одного этажа в радиусе 640 px от игрока. Остальные ждут внутри.
- Укрытия получили HP по материалу: дерево 5, растительность 5, мешки с песком 8, бетон 16, камень 18, сталь 24. Добавлены повреждения, трещины/индикатор прочности и визуальные эффекты разрушения.
- Обычные вражеские выстрелы, гранатные взрывы и силовые удары разрушают укрытия; cadence атаки по укрытию замедлен в 1.25 раза. Hunter/Sniffer используют ближние атаки, Ubermutant — тяжёлый удар, СС — только противотанковую гранату. Собаки и Geist укрытия не повреждают.
- `enemy-attack-runtime.js` разделён на восемь независимых контроллеров; `enemy-renderer.js` делегирует модели четырём отдельным renderer-модулям (гуманоиды, мутанты, машины, существа).
- Саундтрек переименован в `Black Sun Citadel: Siege Overture` и удлинён до 96 секунд; MP3 и Python-генератор включены в проект.
- Добавлены тесты на материалозависимую прочность, blast damage, темп атак, исключения dog/Geist/SS, гранату СС, физическое уступание и очередь выхода из зданий.

## Stage 4.5.5 — Audio Manager, адаптивная музыка и декомпозиция AI

- Audio Manager стал единственной browser-facing точкой звука: фоновая музыка, Web Audio эффекты, оружейный Foley, mute, громкость, pause/resume и cleanup проходят через него. `audio-runtime.js` сохранён как совместимый фасад.
- Создан оригинальный 96-секундный циклический трек `Black_Sun_Citadel_Siege_Overture.mp3` на основе общих атмосферных характеристик приложенного референса. Мелодия и аудиосемплы оригинальной записи не копировались.
- `music-state-director.js` независимо определяет музыкальные состояния `explore`, `alert`, `combat`, `boss` на основе живых угроз рядом с игроком и на том же этаже. Audio Manager меняет интенсивность фоновой композиции.
- Общий мобильный AI разделён на независимо вызываемые стадии `targeting`, `perception`, `decision` и `navigation`; фасад `enemy-ai.js` сохраняет прежний API `update()` для системы врагов.
- Исправлено появление врагов слишком близко или за игроком: обычный уличный и сценарный спавн сохраняет безопасный отступ и вход из-за границы камеры; Geist больше не телепортируется за спину и отменяет перемещение, если безопасная точка впереди заблокирована.
- Гренадёру добавлены сегментированные рёберные пластины, абдоминальный фартук, броня бёдер и щитки голеней; размеры модели/хитбокса не увеличены.
- Добавлен `ARCHITECTURE_AUDIT.md` с анализом текущих механик, границ модулей, крупных файлов и приоритетов следующего этапа.
- Добавлены тесты адаптивного музыкального директора, стадий AI и блокировки спавна; `npm run check` и `npm test` являются release gates.

## Stage 4.5.4 — движение назад, слух собак и навигация врагов

- При движении назад игрок разворачивается, а не играет отдельную анимацию пятящегося шага; используется обычный цикл походки.
- Исправлена знаковая прокрутка мира: при обратном движении дорожные объекты, препятствия, добыча и уличные враги смещаются в противоположную сторону, а не продолжают ехать к игроку.
- Выстрелы создают звуковое событие в районе корпуса игрока; собаки слышат близкую стрельбу даже с ослаблением за укрытием и переходят к расследованию шума.
- Планировщик обхода и распределения фланговых слотов распространён на собак и поддерживаемые мобильные архетипы; назначенный фланкер SS тоже обходит укрытие, сохраняя командирское подавление и восьмисекундное предупреждение о гранате. Geist и Ubermutant сохраняют собственную тактику.
- Индикаторы патруля, подозрения и тревоги подняты ближе к голове противника.
- У Гренадёра появились бронепластины на обеих руках. Бронированная огневая позиция увеличена до 142 × 96.
- В трёхэтажную Чёрную Солнечную Цитадель добавлен верхнеэтажный реликварий Чёрного Солнца.
- Dev-консоль получила групповой спавн `spawnEnemyGroup` / `spawnWave` и выбор типа укрытия в `spawnCover`.
- Добавлены регрессионные тесты на обратное движение, слух собак, новый интерьерный объект, броню рук и команды WolfGame.

## Stage 4.5.3 — радиобункер, тактический слух и звуковые профили

- Индикаторы патруля/подозрения/поиска/тревоги перенесены сбоку от головы; предусмотрено переключение стороны у границы экрана.
- Обратный бег отделён от обычного бега: игрок продолжает смотреть на угрозу и получает отдельную анимацию отступления.
- Палитра кожи Мутанта-Гренадёра приведена к более естественным серо-оливковым и тёплым телесным оттенкам; рука со встроенной пушкой дополнена механическими рельсами, сервоприводами, бронепластинами, кабелем, крепежом и ребрами охлаждения.
- Универсальный обход укрытий не вмешивается в специализированную командную тактику бойцов СС. При внезапном перекрытии маршрута остальные поддерживаемые архетипы используют безопасное возвращение к исходной позиции.
- Собакам добавлены синтезированные лай, рычание перед атакой и звуковой эффект укуса с защитой от повторного срабатывания каждый кадр.
- При попадании в противника ближайшие союзники того же этажа получают тревогу; при пролёте пули рядом с головой или корпусом цель и её ближайшие коллеги реагируют и идут к последней известной позиции игрока.
- Радиобункер усилен радиотехническими деталями на крыше. Добавлен отдельный разрушаемый центр управления (`radio_control_center`, 6 HP): уничтожение приносит 500 очков и достижение «РАДИОМОЛЧАНИЕ».
- Для семи видов оружия заданы отдельные профили начала перезарядки, установки магазина/энергоячейки и пустого щелчка; Panzerfaust также звучит при досылании ракеты, Rail Cannon — при цикле конденсатора.
- Добавлено новое укрытие игрока — бронированная огневая позиция (`field_emplacement`).
- Дальний замок увеличен на 20% без изменения его привязки к грунту.
- README дополнен описанием новых состояний ИИ, радиобункера, укрытия и звуковых событий; добавлены десять регрессионных тестов для новых функций.

## Рабочее обновление — визуальные исправления и восстановление ИИ

- Цвет открытой кожи торса и рук Мутанта-Охотника приведён к базовому цвету головы `#bfa99d`; оттенки освещения оставлены для объёма.
- Мутант-Гренадёр получил дополнительные детали на руках: локтевые/плечевые накладки, усиленные манжеты, крепёж и заклёпки. На ногах добавлены компактные щитки коленей и элементы защиты голени; габариты спрайта и хитбокс не менялись.
- Если участок маршрута обхода укрытия внезапно блокируется, враг переключается в состояние возврата и пытается безопасно пройти к исходной координате. Если обратный путь также перекрыт, временный план снимается на последней безопасной позиции, чтобы обычная навигация могла продолжиться.
- Основание фонового замка привязано к `GROUND`, а не к линии дальнего горного склона.
- Порог выбора вертикальной платформы увеличен с 5,5% до 7%; доля ступенчатых вертикальных групп — с 40% до 42%.
- README расширен: управление, оружие, 14 врагов, 9 зданий, тайминги, дорожные объекты, опасности, платформы, добыча и средства разработчика.
- Добавлены регрессионные проверки общего цвета кожи Охотника, вероятностей платформ и ступенчатого спавна, а также возврата врага при блокировке манёвра.


## Stage 4.5.2 — исправление запуска новой игры

- Исправлена ошибка `Cannot add property exitWallBlocked, object is not extensible` при старте новой игры из меню.
- `exitWallBlocked` теперь заранее объявлен в схеме запечатанного `gameState`, подключён к внутренней переменной рантайма и проходит проверку типа `boolean`.
- Сброс новой сессии корректно очищает состояние блокировки ворот AUSGANG, не пытаясь добавлять новое свойство в уже запечатанный объект.
- Добавлен интеграционный тест полного вызова `runSession.reset()` через фасад `createGameState`, который проверяет повторный запуск и начальное значение флага.

## Stage 4.5.1 — возврат фона и физическая граница выхода

- Восстановлен прежний вид дальнего фона из Stage 4.4.0: возвращена прежняя высота и посадка замка, убрана добавленная в 4.5.0 массивная новая опорная кладка и возвращены прежние контуры башен и крыш.
- Снято искусственное ограничение обратного спринта по дистанции: спринт назад доступен с начала забега.
- Стартовый выход AUSGANG больше не декоративный: добавлена твёрдая коллизия ворот. При упоре игрока в выход обратное движение останавливается, ворота остаются перед игроком; после отпускания кнопки движение снова доступно.
- Индикаторы «подозрение», «поиск» и «тревога» перемещены с положения над головой на боковую сторону туловища; у края экрана маркер автоматически переносится на другую сторону.
- Добавлены регрессионные проверки обратного спринта, непроходимости AUSGANG и бокового расположения индикаторов.

## Stage 4.5.0 — наземный обход укрытий, геометрия и тактическое восприятие

- Заменён воздушный vault обхода укрытий на наземный боковой манёвр: подход, выход в передний боковой план, горизонтальное пересечение, возвращение в основную полосу. Координата ног остаётся на уровне пола; столкновения с другими объектами по-прежнему проверяются.
- Во время активного бокового манёвра временно блокируется движение игрока из соответствующего укрытия. Враг не наносит контактный или специальный урон на протяжении обхода; при небезопасном маршруте останавливается и уступает место.
- Для врагов введены состояния «подозрение», «поиск» и «тревога». Подозрение даёт короткую реакцию без атаки, поиск ведёт к последней известной позиции, тревога разрешает полноценное преследование и атаку. Над противниками отображаются соответствующие маркеры.
- Добавлен двухголовый прожектор `searchlight_arc`: две синхронно вращающиеся световые головы, отдельные конусы обнаружения, урон и разрушение по общим правилам прожекторов.
- Замок опущен к линии грунта и получил видимую опорную кладку; контуры крыш приведены к единой геометрии заполнения и обводки без расходящихся дублирующих скатов.
- Уши боевой собаки перерисованы с корнями, перекрывающими контур головы; габарит и базовая модель собаки сохранены.
- Гренадёр получил широкие органические бёдра, массивные мышечные ноги, открытые участки кожи, следы операций и экспериментов вместо преобладающих механических деталей. Габариты модели и хитбокс не увеличены.
- У Охотника открыты руки и добавлены открытые участки торса; броня сведена к небольшим элементам на груди и защитным деталям ног.
- Солдатам добавлен связующий пояс таза/верх бёдер в общем анимируемом пространстве, чтобы ноги не визуально отделялись от корпуса при шаге.
- Во время прохождения лестницы игрок защищён от входящего урона. Проверка действует для перехода по `stairTravel`, промежуточному `stairProgress` и вертикального перемещения по лестничной системе.
- Исправлено смещение уличных врагов при обратном движении игрока: дорожный дрейф использует абсолютную величину прокрутки, тогда как враги внутри зданий сохраняют направленную привязку к интерьеру.
- Обратный спринт недоступен на первых 20 игровых метрах; обычное движение назад не блокируется.
- Добавлены регрессионные проверки бокового обхода, блокировки урона на лестнице, этапов обнаружения и второго прожектора.

## Stage 4.4.0 — инструменты диагностики и визуальные/ИИ исправления

- Добавлен dev HUD: время симуляции и рендера, число врагов, снарядов, эффектов, частиц и проверок объектов.
- Профилировщик сохраняет до 24 снимков медленных кадров с распределением времени и количеством активных сущностей; порог настраивается.
- Добавлен ограниченный журнал событий с seed, игровым временем и последовательностью; автоматически фиксируются выстрелы, урон и debug-спавн. Доступны команды чтения, очистки и ручной метки.
- Усилено восприятие собаками выстрелов и звуков, расположенных выше уровня их головы; сохранено ослабление звука препятствиями.
- Добавлен визуальный пояс таза солдат, перекрывающий верх бёдер во время шага и уменьшающий эффект «отделённых ног».
- Добавлена дополнительная проверка перемещения врага по мировой коллизии после навигации, чтобы закрытые двери оставались непроходимыми для обычного преследования и атак.
- README сокращён до актуальной инструкции без повторения полной истории версий. CHANGELOG ведётся на русском языке.

## Stage 4.3.0 — тактика Убермутанта, фланговый AI и уникальные предметы

- Убермутант бросает верхний нож только после получения урона в активной красной фазе ярости; рывок направлен к игроку.
- Восстановлены фазы подхода, пересечения и приземления при обходе укрытий; фланговые позиции распределяются между врагами.
- Убрана видимая траектория предупреждения гранаты Гренадёра.
- Шанс выбора Нюхача увеличен на 5 процентных пунктов; обычный уличный спавн исключён из видимой зоны камеры.
- Детализированы ноги Гренадёра без изменения размеров модели; исправлены наручные элементы Hunter.
- Добавлены семь уникальных иконок подбираемого оружия.
- Оптимизированы временные наборы коллизий планировщика обхода укрытий.

## Stage 4.2.9 — броня Hunter и оптимизация тяжёлых сцен

- Hunter получил закрывающую торс и ноги полевую экипировку; обновлён кэш архитектуры Чёрной цитадели.
- Сокращены повторные проверки столкновений и видимости в тяжёлых сценах.

## Stage 4.2.8 — наземный обход и безопасная граната

- Добавлена система бокового обхода укрытий и безопасного разведения врагов по флангам.
- Добавлена защита от спавна обычных врагов в видимой зоне.

## Stage 4.2.7 — тактика мутантов и анимации

- Обновлены анимации Hunter и Гренадёра, тени, атаки Убермутанта и тактические действия Geist.

## Stage 4.2.6 — окружение и критические зоны

- Исправлена геометрия окон/дверей, добавлены критические зоны турелей и анимации нескольких архетипов.

## Stage 4.2.5 — коллизии прыжков

- Уточнена дуга пересечения укрытий и момент отключения коллизии при фактическом просвете.

## Stage 4.2.3 — обход и разрушаемые окна

- Добавлен конечный маршрут обхода укрытий, разрушаемые наружные окна и уточнена палитра Лопера.

## Stage 4.2.2 — оружие и окружение

- Перебалансированы дробовик, Rail Cannon и Panzerfaust; добавлены разрушаемые генераторы Tesla.

## Stage 4.2.1 — прогрессия и оружие

- Настроены секретные документы, Tesla Gun и отображение Panzerfaust.

## Enemy suppression / return-fire fix

- Near-miss gunfire no longer resets an enemy's accumulated aim wind-up. Enemies still receive alert/search information.
- A confirmed hit can prime one quicker retaliation, but repeated bullets share a 0.85s throttle so fire cooldown cannot be pinned indefinitely.
- A committed pending attack is left intact by ordinary projectile hits.

## Экспериментальный рендер персонажа v6

- Добавлен отдельный атлас Бласковица с руками и перчатками внутри каждого кадра; оружие осталось отдельным динамическим слоем.
- Добавлено переключение старого Canvas и нового Sprite-режима кнопкой в HUD и клавишей F3.
- Режим запоминается в localStorage; URL-параметры `playerSprites=1/0` работают как явный выбор.
- При ошибке загрузки PNG игра автоматически откатывается к Canvas.
- Для ближнего боя, броска камня, выброшенного оружия и сильного вертикального прицеливания сохранён временный Canvas fallback.
- Хитбокс, физика, управление и AI не изменены.


## v6.1 — стабильный режим Sprite без случайного Canvas fallback

- Убраны переходы на процедурную Canvas-модель при прицеливании под большим углом, ближнем бое, броске камня и выброшенном оружии.
- В Sprite mode тело всегда остаётся спрайтом; оружие рисуется отдельным слоем, а во время ближнего боя показывается компактный графический сигнал/нож.
- Возврат к Canvas остаётся только при явном выборе пользователя или реальной ошибке загрузки атласа.
- Добавлен регрессионный тест на стабильность визуального режима в состояниях боя.

## Stage 4.9.7 — оружие, хват и выходы

- Откалиброваны размеры и точки хвата всех семи видов оружия для единого Sprite-тела; руки и кисти теперь подведены к рукояти/цевью конкретной модели.
- Rail Cannon и Tesla Gun получили разные прозрачные силуэты; впоследствии восстановлен исходный Storm Rifle.
- Добавлена отдельная пустая модель Panzerfaust и сохранены независимые кадры выстрела/перезарядки.
- Увеличен запас прохода через дверную коробку без изменения её визуальной ширины; выход через разбитое окно учитывает фактическую высоту игрока при устаревшем floorIndex.
- Замедлен и сглажен темп уставшей ходьбы при низком спринте. Canvas-оружие и Canvas-руки оставлены прежними.


## Stage 4.10.0 — R16: Canvas-matched weapons, reliable portals and battle broad-phase

- Оружейный PNG-атлас пересобран офлайн непосредственно из `drawHeldWeaponVector`: те же модели, тот же масштаб и тот же pivot `x+39 / y-50`, что у Canvas-рендера. Пятая колонка содержит отдельную пустую модель Panzerfaust. Canvas-путь в игре оставлен векторным.
- В Sprite-режиме тело берётся из `blazkowicz-atlas-armed.png`; в нём уже нарисована одна пара рук и кистей. Удалены неиспользуемые дополнительные спрайтовые руки. Storm Rifle восстановлен в четвёртом слоте; Venom Gun не добавляется.
- Разбитое наружное окно остаётся порталом даже на кадре с нулевой прокруткой, если игрок уже упёрся в проём и направлен наружу. Переход сохраняет фактический этаж и освобождает поддержку верхнего перекрытия.
- Для открытой наружной двери увеличен только collision-clearance у косяка; видимая ширина/модель двери не меняется.
- Боевые попадания используют spatial broad-phase по горизонтальным ячейкам и этажам, чтобы пули, near-miss и локальные проверки контакта не сканировали весь список противников. Попарное раздвижение врагов выполняется sweep-and-prune.
- Стартовое досье кратко фиксирует, что действия Wolfenstein 3D и бои внутри замка RTCW уже завершились; Глава I начинается на внешнем периметре 17 марта 1943 года. В архиве рекордов есть явный возврат в главное меню.


## Stage 4.10.1 — R17: portrait reactions, HUD controls, chapter continuity and roof clearance

- Исправлена ошибка `metal is not defined` в `drawRetroWeaponIcon`; силуэты семи оружий, включая Storm Rifle, теперь рисуются без падения HUD.
- Портрет HUD пересобран из головы Бласковица в его настоящем armed-atlas: увеличено разрешение, добавлены нарастающие ушибы/порезы, открытый глаз при 20% здоровья и отдельные выражения для уничтожения радио, генератора Тесла и убийства гранатой.
- В Sprite-режиме действия punch/knife/grenade/hurt/death выбираются из точного 4×4 листа пользователя; ходьба/бег остаются на единой armed-body модели.
- Переключатели FIELD/WOLF 3D HUD и PLAYER CANVAS/SPRITE объединены в панель над классическим HUD; overlay рекордов выведен поверх HUD, кнопка «Назад в главное меню» закреплена сверху списка.
- Увеличен запас до потолка интерьера и скорректированы базовые Y-координаты настенного декора; невалидный этаж декора пропускается.
- Исправлено вступление: завершены Wolfenstein 3D и только внутренняя часть замка RTCW; ритуал Генриха I и операции за пределами замка ещё впереди.

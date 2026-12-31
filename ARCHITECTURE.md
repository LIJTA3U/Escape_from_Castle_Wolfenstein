
## World contact policy boundary (R79)

Player collision geometry remains in `world/environment-collision-system.js`, while the consequence policy for touching a solid obstacle is resolved by `world/obstacle-contact-policy.js`. This keeps collision detection independent from damage semantics: solid barriers and vault walls share one contact-damage contract, and authored scenery can opt out with `damageOnContact: false` or tune `contactDamage`. New obstacle types should declare their collision/solidity separately from their contact consequence rather than adding special-case damage branches to the update loop.

# Архитектура проекта

## Текущее состояние — R79 / runtime 4.72.0

- R76–R78 ground the Sprite castle as a layered set-piece: side shoulders sit behind both curtain-wall wings; the fortress is sunk into its footing; an irregular ground/rock lip and foreground vegetation overlap its base. The castle fades fully before the Black Forest/sawmill background becomes active. Canvas mode keeps the procedural fallback.
- R75–R78 complete the Story world pass: durable visible checkpoint beacons, Story-preserving game-over retry, fixture-specific light destruction effects, a continuously blended bridge-to-sawmill transition with a persistent river-crossed distance, a timber-framed sawmill hall and dense layered forest. Kessler's cinematic auto-starts at proximity.
- The full-body Sprite weapon rig is calibrated to per-frame hand pivots. MP-43, Panzerfaust and Rail Cannon use compact projections; the combat knife grip follows the authored strike-frame wrist. The active Sprite scale and physical player collision geometry remain independent.
- The castle sprite still consumes the single player render-mode getter (`renderRuntime.player.getRenderMode()`). In `sprite` mode the corresponding LOD PNG is drawn; in `canvas` mode the existing procedural `drawCastle()` is called unchanged. The Story and Endless anchor remains `(160, GROUND)`.
- R70 HUD portrait stays Canvas-only. The face uses sampled `BLAZKOWICZ_SKIN` and `BLAZKOWICZ_FACIAL_HAIR` palettes with swept hair, sideburns, moustache and jaw stubble/beard. Existing eye/brow/blink and damage expression branches are retained.

- `castle-sprite-renderer.js` loads two transparent 832×584 RGBA castle sprites with a shared bottom baseline and stepped terrain footing. It reads the same `activeRenderMode` state as the player render toggle; Sprite mode draws the detailed asset at normal scales and the simplified far silhouette below scale 0.68. Canvas mode and the Sprite-loading fallback both call the unchanged procedural `drawCastle()`. Story and Endless use the same x/baseline anchor; Endless retains its `worldOffset × 0.022` parallax repeat.
- `story-environment-progression.js` exposes normalized continuous castle/perimeter/river/sawmill weights. `world-renderer-systems.js` composites zone backgrounds and overlays independent terrain tint, vegetation, distant architecture, lighting and haze layers. `story-environment-audio-director.js` follows the same weights with sparse zone-specific ambient cues.
- `cinematic-director.js` is the reusable cinematic presentation owner: eased camera focus/zoom, actor animation states, one-shot audio cues, sound mix and resumable camera snapshots. `kessler-final-scene.js` owns the nine-step dialogue sequence, typewriter text (16 chars/s), skip and timeline persistence (~1 s). `story-game-runtime.js` restores the saved dialogue beat and typewriter elapsed only after the sawmill and Kessler actor have been reconstructed.
- HUD portrait remains Canvas-only. `wolfenstein-retro-hud.js` uses the sprite rig's shared hair palette while preserving the original 48×48 drawing grid, 96×96 backing canvas scaling, damage states, gaze, blink, brow, weapon and event reactions.
- R69 verification includes render-mode exclusivity/anchor, both castle LODs, normalized environment blend, Story-only ambient cue policy, generic cinematic director and Kessler reload-resume tests. `npm run check` passed 919/919 tests, 212 JavaScript syntax checks, 210 runtime modules/no import cycles, 19 local asset references, 40 manifest checksums and both sprite-atlas validations. Browser visual playthrough remains a separate acceptance step.
- R71 verification: `npm run check` passed 921/921 tests, 212 JavaScript syntax checks, 210 runtime modules/no import cycles, 19 local asset references, 40 manifest checksums and both sprite-atlas validations. Browser visual playthrough remains a separate acceptance step.

- R68 uses the same castle screen-space anchor (`x=160`, ground baseline) in Story and Endless; Story may still adjust only the distance-driven recession scale/opacity.
- `player-visual-palette.js` holds the sprite-sampled Blazkowicz hair colours and is consumed by both the world Canvas rig and the Canvas-only retro HUD portrait. No portrait atlas image is inserted into the HUD.
- `runup_vault_wall` is a 104×214 obstacle. Its dedicated pass condition uses run charge ≥0.55 s, speed ≥13.2 and the stronger −17.3 take-off impulse. Its collision token releases only after the obstacle has passed behind the player.
- Scribe medallion `dropped`/`collected` flags are normalized in CampaignSave defaults and restore player ownership after load. The reward remains unique.
- README now consolidates code-derived player, weapon, enemy, stealth, world, story, boss, audio and timing mechanics; non-time coefficients are labelled to avoid presenting them as seconds.
- R68 verification: `npm run check` passed 913/913 tests, 208 syntax checks, 206 runtime modules/no import cycles, 17 local resource references, 37 manifest checksums and both sprite-atlas validations. Browser visual playthrough was not performed.

- R65 world-persistence and campaign restore guarantees remain in place. R67 additionally culls long world entities by the full horizontal bounds, preventing the 1,250 m bridge/water from disappearing when their left edge leaves the camera.
- The R67 Story river is a true terrain gap: no continuous ground slab is drawn beneath the river channel. Upper banks, an air gorge, a lower water plane, 420 px approach/exit ramps, bridge deck surface and falling/drowning rules are aligned. The 1,250 m bridge uses a deeper truss and high railings.
- Story backdrops crossfade continuously over distance bands; the castle remains anchored at x=160 with its baseline lowered by 60 px. Scribe's restored type-14 actor is selected separately from its summoned allies, the pre-battle crate is retained/recreated, and arena movement is clamped in both directions.
- The six identified Scribe lines use the supplied MP3 voice bank; old Scribe WAV files are removed. A single active voice channel and per-encounter line/cooldown guards prevent overlapping or rapid repetition. The extra unidentified MP3 is retained but not mapped.
- Scribe Veil orbs/trails use dedicated projectile rendering. Tesla beams stop before opaque blockers; ballistic projectile gravity is integrated with frame-size-invariant acceleration.
- R67 test coverage verifies bridge/river geometry and culling, movement and drowning, Scribe animation/voice/save restoration, Tesla line-of-sight and ballistic gravity. Browser visual walkthrough remains a separate acceptance step.


- Игровая тема переключена на единственный канонический файл `assets/audio/overture.mp3`; старое дублирующее имя удалено. События Книжника используют шесть соответствующих MP3-реплик по явным индексам в `scribe-bridge-boss.js`; прежние WAV удалены.
- `js/game.js` остаётся composition root; 205 runtime modules распределены по 12 доменным папкам (`js/modules/`). Всего в проекте 207 JavaScript-файлов, включая bootstrap и проверочные/служебные модули.
- R64 увеличивает визуальный rig Бласковица ровно на 5% вокруг опорной линии ботинок в Canvas и Sprite path; atlas source scale остаётся `0.50`. При 86 px исходного видимого роста это даёт около 90 px — близко к стандартному солдату высотой 91 px. Физический hitbox не меняется.
- R64 использует одну таблицу `PLAYER_WEAPON_HAND_RIG.canvasPistol` для Canvas-origin/scale, wrist endpoints и palm overlays. В Sprite режиме grip центра рукояти Люгера (`121,50`) привязан к body hand pivot (`86,45`); destination bounds уменьшены до `24×14.5 px`. Обе руки Canvas-рендера оканчиваются в тех же координатах, где рисуются ладони и пистолет.
- `world/secret-archive-state.js` — единый stateless helper размещения/сохранения секретных документов: он создаёт гарантированный pickup, привязывает его к `building.x` и этажу, восстанавливает потерянный reward, убирает дубликаты и удерживает открытую комнату/стену до сбора документов. `environment-update-system.js` синхронизирует pickup до compaction; `pickup-system.js` повторно проверяет и восстанавливает его во время world update.
- `world-generation.js` является единственным источником платформенной таксономии: `WORLD_PLATFORM_TYPES` и `WORLD_MOVING_PLATFORM_TYPES` используются при collision/landing, переносе pickup, player traversal и enemy flank/navigation. Новый `iron_bunker_pylon` — вертикальное бетонное укрытие; `armoured_lift_platform` — движущаяся бронеплатформа с отдельным рендером и физикой.
- `environment-spawn.js` задаёт редкие типы через `SPECIAL_OBSTACLE_SPAWN_BANDS`: диапазоны вероятностей не пересекаются и не затеняют более поздние типы. MG 42 сохраняет 3% band, новые lift/step set-pieces получают собственные окна появления.
- R56 исправил bootstrap TDZ: `segmentBlockedByPerception` становится доступен только после завершения деструктуризации `gameSystemGraph`. Активный menu soundtrack — `assets/audio/main_menu_theme.mp3`; старое имя `Perimeter_Blackout_Menu_Theme.mp3` в runtime не запрашивается.
- R57 разделяет weapon render modes: процедурный Canvas renderer сохраняет собственную геометрию Luger/knife/MP-40; PNG atlas из `assets/sprites/weapons/` используется только через явный Sprite renderer и загружается лениво после переключения режима. `drawHeldWeapon()` не включает image atlas в Canvas path; `knife-renderer.js` получает `useSprite` только из `playerRenderMode === 'sprite'`.
- R57 player atlas генератор (`scripts/generate-player-full-atlas.py`) использует `UNIFORM_SOURCE_SCALE = 0.50`, общий `groundAnchorY = 108` и удаление detached sheet marks перед построением клеток. 42 source cells компонуются в full-body atlas; alpha-connected-component checks и sole-anchor bounds в `scripts/validate-animation-atlases.py` ловят разрывы, остатки сетки и некорректные границы.
- `selectBlazkowiczActionSpriteFrame()` выбирает full-body позы для ходьбы, бега, стойки, приседания, прыжка/приземления, получения урона/смерти, лазания, подбора, гранаты и melee. Bayonet strike использует шесть исходных кадров 30–35. Fire/aim/reload остаются ответственностью equipped-weapon atlas, чтобы не рисовать поверх рук второй generic gun rig. В случаях, где source art не содержит отдельного hand-drawn transition (например, pickup/jump), используется ближайшая доступная согласованная поза, а не выдуманный новый кадр.
- `world/mg42-emplacement-system.js` управляет шестираундовой очередью MG 42 через общий hostile projectile pipeline: 6 секунд подготовки, 6 пуль с шагом 95 мс и 6 секунд до следующей очереди. Живой оператор — полноценный enemy actor в `game.enemies`, получает обычный урон/смерть и kill event; после его гибели допустимый соседний Wehrmacht/SS soldier может занять место, а пулемёт остаётся безмолвным, пока место пустует. Оповещение перед очередью рисуется стандартным enemy attack-indicator. Само гнездо — отдельный world obstacle с деревянно-земляным бруствером, U-образными мешками, посадочным местом и MG 42 на поворотной опоре.
- MG 42 размещается в roadside world generation после 680 m с вероятностью 3% на подходящем спавне; `WolfGame.spawnObstacle('mg42_nest', distance)` позволяет тестировать и вручную создавать экземпляр. Отдельный actor привязан к гнезду только на время несения службы; уничтожение позиции возвращает выжившего стрелка к обычному AI.
- R57 `game.runKills` — live state binding; `run-session.js` сбрасывает счётчик на новый run, `enemy-death.js` публикует единичное событие после idempotent death claim, combat graph увеличивает счётчик и открывает `run_100_kills` на 100. HUD snapshot, ретро HUD, game-over panel и `WolfGame.getRunStats()` используют один счётчик.
- R57 achievements: `mg42_nest_destroyed` («ТИШИНА НА ПЕРИМЕТРЕ») и `run_100_kills` («Жуткий Билли»). Они хранятся в общем progression store; одно и то же уничтожение/смерть не может выдать событие повторно.
- R56 portrait reactions remain priority-arbitrated, cycle through three deterministic variants and respond to player actions, damage causes, guard sighting, headshots and hostile-projectile near misses. `WolfGame` exposes runtime snapshots, debug weapon equip, portrait reactions and projectile clearing.
- R55 акустика работает через `core/acoustic-propagation.js` и единый perception event bus. Шаги формируют материал-зависимые события; двери, стекло, выключатели и разрушение ламп публикуют отдельные типы шума. `enemy-perception.js` преобразует услышанное в неточный поисковый сектор, не выдавая его за зрительный контакт.
- R55 генераторы образуют локальное поле маскировки для тихих действий игрока. Маскировка ослабляет шаги, дверные звуки и щелчки у слушателя в пределах акустического радиуса, учитывает этажи, здание и препятствия и применяется как к обычным противникам, так и к собакам. Выстрелы, взрывы и разбитое стекло не маскируются.
- R55 `stealth-lighting-system.js` вычисляет exposure по активным fixture profiles, световым вспышкам, опасностям, прожекторам и укрытиям. Результат поступает в `player-signature-system.js`; `detectionRate` меняет скорость накопления подозрения у стандартного AI и собак. `stealth-lighting-renderer.js` рисует световые пулы на Canvas; выключение/разрушение лампы и `building.powerDisabled` одинаково учитываются в рендерере и perception.
- Один игровой loop, единый Canvas world renderer, общий input command bus, общие collision/combat services и общий Audio runtime обслуживают Endless Mode и Story Mode. Story-specific orchestration находится в `story-game-runtime.js` и `story-runtime.js`; кампанийные факты не смешиваются с глобальным progression/achievement store.
- CampaignSave использует схему v5 под исходным localStorage key. Снимок мира версии 1 перед применением проходит структурную проверку в `checkpoint-world-snapshot.js`; некорректный снимок отбрасывается, checkpoint snapshot сбрасывается, а мир восстанавливается из сохранённых сюжетных фактов и детерминированной контрольной точки.
- R53 Story autosave captures a version-1 world snapshot at every newly crossed 2,000 m milestone (2,000 / 4,000 / …). It persists distance, floor, player Y and story phase in the existing CampaignSave v5 record; Continue restores the newer valid autosave or checkpoint. The storage key and v5 schema are unchanged.
- R53 Geist target acquisition queries nearby enemy actors on the same floor, rejects blocked line-of-sight candidates, locks a chosen target through the attack, and applies damage through `damageEnemy(..., 'geist')`. Geist kills bypass player reward/streak callbacks.
- R53 exterior windows retain local facade anchors and are re-synchronized after world movement. Broken panes cut a transparent jagged aperture out of an offscreen facade bitmap; collision retains the corresponding crouch-through passage.
- R54 window-exit transit no longer competes with vertical traversal: `stairTravel`/`stairBuildingId` own the player during stair interpolation, and stale `windowExitTransit` is cleared rather than applying an exterior drop.
- R54 enemy faction targeting lives in `geist-threat-system.js` and `enemy-update-system.js`: human ranged classes fire at visible Geist, mutant melee/ranged controllers target its actor reference, dogs retreat, and the SS commander role emits an alarm event. Turrets (`type` 5/6) are excluded from both directions of target acquisition.
- R54 perception uses `segmentBlockedByPerception`, separate from physical `segmentBlockedByWorld`. Tesla generators are ignored by visual/hearing occlusion but remain solid to actors and projectiles. Noise propagation no longer drops events merely because the listener and source have the same building ID.
- R54 projectile resolution compares swept actor/player intersections with the first world obstruction. It no longer discards a projectile at a farther wall before a nearer player hit; thrown grenades detonate on wall contact, acid/shadow-trail projectiles stop and deposit a floor hazard, and cover durability handling remains on its dedicated path.
- Historical R61/R63/R64 releases changed the player scale in their respective builds. R73 defines one explicit current transform (`BLAZKOWICZ_RENDER_SCALE = 1.15`) in both Canvas and Sprite paths, anchored at the boot baseline; the weapon and hand rig scale together. The Luger has a separate compact 24×14.5 px display bound and a calibrated grip pivot. Crouch-walk uses a restrained four-frame low gait; knife, suppressor and MP-43 bayonet are attached in their owning hand/weapon coordinate spaces. R61 also added MG42 safe-placement fallback and distinct interaction radii. Desktop classic HUD face width remains 74px; mobile remains compact.
- `npm run check` запускает проверки импортов/циклов, синтаксиса, локальных ресурсов, Node regression tests, manifest checksums и player animation atlases; конкретные актуальные итоги последнего полного прогона фиксируются в `CHANGELOG.md`. Пользовательская боевая тема `combat_theme.mp3` остаётся отдельным внешним ресурсом; меню использует `main_menu_theme.mp3`, игровая тема — `overture.mp3`.
- Исторические разделы ниже описывают соответствующие предыдущие релизы и не являются актуальным описанием версии или схемы сохранения.

## Исторический архитектурный snapshot R36 — runtime 4.21.0

## R36 — shared encounter balance and verification

R36 adds `core/encounter-balance.js`, a small stateless helper shared by `enemies/enemy-spawn.js`, `world/environment-spawn.js` and `world/building-population.js`. It subtracts 0.005 (0.5 percentage points) from the selected dog candidate share while redistributing the difference across non-dog alternatives. This helper consumes one RNG sample per decision to preserve seeded call cadence. Explicit/scripted dog spawns bypass the probability helper. The module owns no game state and is not an alternate enemy spawn system.

`npm run check` now also runs `scripts/check-assets.mjs` to resolve local asset references and validate PNG/WebP/MP3 signatures. Runtime/package/cache version is 4.21.0; CampaignSave v4 and the global progression store are unchanged.

## Актуальный Story Mode runtime (R35, unchanged in R36)

R35 добавляет `kessler-final-scene.js` в существующую Story Mode композицию `story-game-runtime.js`. Система не владеет отдельной физикой, камерой, renderer, input или хранилищем достижений: она управляет последовательностью и вызывает общие adapters.

- `story-game-runtime.js` создаёт `createKesslerFinalSceneSystem`, подключает событие E из `story-sawmill-system.js`, маршрутизирует только cinematic update, пока сцена активна, и экспортирует skip/status API.
- `story-game-bridge.js` связывает сцену с общим `input-command-bus.js`, `audio-manager.js`, `game-lifecycle.js`, `menu-controller.js` и collision graph. `createStoryCinematicSafetyAdapter` проверяет оба actor box и линию видимости до начала.
- `world-renderer.js` применяет мягкий zoom/offset к существующему Canvas world render; `environment-renderer.js` рисует sprite NPC и dossier prop. Отдельная камера или отдельный render canvas не создаются.
- `kessler-final-scene.js` владеет девятью детерминированными stage IDs, subtitle/speaker overlay, folder handoff motion, skip fast-forward и fail-safe release. `sceneInProgress`, `sceneState`, `sceneLineIndex` и `completedAt` сохраняются в CampaignSave.
- `story-chapter-director.js` проверяет Story Mode, физические факты переправы/лесопилки, NPC readiness и обязательные objective IDs. Только `kessler-scene-completed` переводит кампанию в `chapterComplete` и вызывает `progressionSystem.unlock('chapter1_complete')`.
- `progression-system.js` остаётся единственным глобальным achievement store. `achievement-notifications.js` сохраняет единую очередь уведомлений.
- `menu-controller.js` показывает factual Chapter I debrief; переход в несуществующую главу заблокирован.

CampaignSave schema version is **4**. R34 version 3 and earlier R30–R33 schemas migrate into v4; the original localStorage key is unchanged. The global achievement store is not migrated or replaced by Chapter Save.

## Runtime version

Package, HTML entry/cache-busting references, sprite asset URLs and app build use **4.21.0 / R36**. The project still uses one game loop, one world renderer, one shared input bus, common collision and the existing audio manager.

---

# Архитектура проекта — исторический snapshot R34

## Story Mode runtime (R34)

`game.js` остаётся lean composition root. `story-game-runtime.js` собирает story-specific провайдеры: `story-runtime.js` / `story-chapter-director.js`, `totenkopf-base-system.js`, `reinforcement-wave-director.js`, `story-river-system.js` и `story-sawmill-system.js`. Физика, платформы, столкновения, враги, оружие, общий Canvas renderer и AudioManager остаются общими подсистемами.

- `campaign-save.js` хранит схему v3 и явно мигрирует v1/v2 под прежним localStorage key. Checkpoint snapshots сериализуют локальное состояние мира; story flags остаются источником необратимых фактов.
- `story-objective-adapter.js` — единое отображение текущей сюжетной фазы в одну основную HUD-задачу.
- `reinforcement-wave-director.js` — конечные ID волн и сериализованный ledger; врагов создаёт общий enemy spawn provider.
- `story-river-system.js` — одна переменная `bridgeProgress` управляет визуальным и доступным физическим состоянием моста; физический проход открыт только в safe state. Альтернативный береговой проход использует общую платформенную физику.
- `story-sawmill-system.js` — Story-only authored encounter после `riverCrossed`; физический вход создаёт одного Kessler actor, сохраняемого в checkpoint snapshot. Взаимодействие E подтверждает готовность сцены, но не запускает финал.
- `kessler-sprite-atlas.js` — общий atlas-frame contract для шести анимационных циклов. Текущий PNG — нейтральный RGBA blockout и не является подтверждённым Old Blood артом.
- `checkpoint-world-snapshot.js` — ограниченный JSON snapshot для respawn. Он не сохраняет и не изменяет глобальный achievement store.

Исторические заметки ниже описывают предыдущие релизы и не являются текущей границей реализации.


# R29 corrections

- `weapons/weapon-sprite-atlas.js` is the canonical table of seven authored grips and seven individual scales. `weapons/weapon-renderer.js` scales the source grip and aligns it to the body hand pivot. The seven atlas rows remain independent; there is one selected gun draw per frame.
- `enemies/geist-geometry.js` owns the 1.10 horizontal-width multiplier and derives the expanded Geist head/body rectangles. `enemies/rendering/enemy-renderer-beasts.js` applies that multiplier around the same source-space centre while retaining the former Y scale.
- `ui/wolfenstein-retro-hud.js` prioritizes the terminal portrait state and shares one blue iris/pupil palette across the normal and transient reaction expressions. The HUD controller forwards death-sequence state explicitly.
- `ui/comic-intro.js` fits each dialogue element after layout, image load and resize. The authored comic image remains a fixed six-panel sheet; the Russian text remains a separate DOM overlay.
- The current `game.js` composition root still boots the existing Endless game loop. `GAME_MODES_DESIGN.md` is architectural documentation only; there is no Story Mode runtime controller or campaign state machine in this release.

## R27 runtime additions

- `audio/radio-ambience-system.js` owns the spatial occupancy/timing policy for radio-bunker chatter; Web Audio synthesis remains in `audio-system.js` / `audio-manager.js`.
- `world/building-interior-layout.js` reserves a non-overlapping `field_radio` prop in the radio bunker CONTROL ROOM; `world/building-renderer.js` draws the transceiver.
- Ubermutant cover suppression remains in the dedicated attack controller; once the boss reaches knife distance, its cover strike has a separate dual-knife pose and applies 10 damage to each cover selected by `world/cover-destruction.js#getCoversInMeleeReach`.
- Spawn probabilities are centralized in `enemies/enemy-spawn.js` and `world/environment-spawn.js`; R27 applies +1pp Sniffer, +0.5pp vertical-platform, and −1.5pp ordinary-ammo changes to the archived R26 values.
- `ui/developer-console.js` adds bounded debug setters and floor-specific enemy spawning; `WolfGame.spawnRadioBunker`, `spawnEnemyOnFloor`, `setPlayerVitals` and `setWeaponAmmo` remain optional developer APIs and do not enter gameplay simulation.
- The six-panel comic is a single 3:2 artwork sheet with six CSS-positioned, selectable dialogue overlays; `WolfGame.showIntro()` remains the presentation API.

## R28 runtime changes

- `player/player-renderer.js` keeps the full crouch frame intact and draws the equipped weapon at the crouch grip offset; the standing armed torso is no longer composited over crouched legs.
- `player/rendering/player-sprite-compositor.js` places the armed torso seam at the belt line (72 px). `scripts/generate-player-full-atlas.py` clears the generic firearm from frame 24 so only the equipped weapon atlas is drawn.
- `weapons/weapon-sprite-atlas.js` increases weapon-only sprite scale to 0.55 while retaining the shared authored hand pivot and the original atlas cells.
- `world/building-generation.js` adds type 9, the two-storey Iron Bastion. `world/building-renderer.js` owns its twin-tower architecture; `world/building-population.js` caps its garrison at seven with at least two random mutant archetypes.
- Building garrisons now vary mutant type and safe room position without changing the existing total count. The Black Sun Keep preserves its two top-floor guards.
- `progression/secret-archive-system.js` recreates the guaranteed documents pickup when the archive wall is destroyed and the saved/world state has lost that reward.

## Карта модулей

`js/game.js` — composition root: создаёт состояние игры и связывает system graphs. Все 184 ES-модуля сгруппированы по ответственности внутри `js/modules/`:

```text
js/
  game.js
  modules/
    core/          game state, runtime, loop, simulation, lifecycle, system graph
    player/        movement, damage, death, sprite atlas, player renderer and palette
    enemies/       enemy AI/update; attack-controllers/, family-controllers/, rendering/
    world/         buildings, world generation/update, environment, cover, stairs
    combat/        combat graph, damage, projectiles, explosions, melee
    weapons/       inventory, weapon state, weapon renderer and sprite atlas
    rendering/     effects, world renderer, render runtime, viewport
    input/         keyboard, mouse, touch and input runtime
    audio/         audio runtime, music and sound directors
    ui/            HUD, classic Wolf3D portrait, menu and developer HUD
    progression/   records, progression, secrets and streak systems
    utils/         geometry and shared pure helpers
```

Система импортирует зависимости по относительным путям; `node scripts/check-imports.mjs` проверяет разрешение импортов и циклы. Новые модули следует добавлять в папку владельца состояния, а не возвращать в общий плоский каталог.

## Поток обновления и контракты состояния

`game.js` формирует `gameState` через `createGameState()` и связывает его с графами систем. Фасад состояния намеренно не расширяем, поэтому все новые поля нужно объявлять в `STATE_FIELDS`/`OBJECT_FIELDS` и в composition-root bindings. Поле `deathSequence` теперь включено в контракт; сама последовательность — вложенный изменяемый объект.

Кадр мира передаётся по фазам как объект с конечным `dt`, `scroll` и `previousPlayerY`. `playerUpdateSystem.updateMotion()` задаёт безопасные значения `scroll=0` и `previousPlayerY=player.y` до любого раннего выхода (включая замороженную позу смерти). `buildingUpdateSystem` получает эти значения на каждом world tick.

Смерть блокирует обычную симуляцию и запускает пят секундный death tableau. Нормальная смерть проходит hit → collapse → prone; взрыв и мина переводят спрайт в ash-pile visual effect. После окончания последовательности выполняется Game Over ровно один раз.

## Sprite renderer

Sprite-режим загружает один 6×7/42-frame player atlas (`assets/sprites/blazkowicz/blazkowicz-full-atlas.png`) и отдельный weapon atlas 5×7 (`assets/sprites/weapons/weapons-atlas.png`) с семью уникальными строками оружия. Пользовательский 4×4 action atlas остаётся художественным референсом, но runtime не подменяет тело вторым набором. Canvas остаётся default/fallback режимом.

## Phaser 4

Phaser 4 не входит в runtime-зависимости. Техническое решение и критерии будущего эксперимента зафиксированы в `PHASER4_ASSESSMENT.md`.

---

# История архитектурных этапов

## Исправление схемы состояния

`gameState` остаётся запечатанным фасадом (`Object.seal`). Все доступные для записи поля должны быть объявлены в `STATE_FIELDS` и иметь backing binding в `js/game.js`. Флаг `exitWallBlocked` зарегистрирован как boolean-поле; `run-session.js` может безопасно сбрасывать его при каждом новом забеге.

Ниже перечислены актуальные контракты текущей версии. Более ранние секции документа описывают исторические реализации на момент соответствующих этапов; при расхождении приоритет имеет этот раздел.

## Stage 4.5.8 — сигнатура игрока и единый канал восприятия

- `perception-event-bus.js` — единый синхронный канал immutable событий `noise`, `visual` и `supernatural`.
- `player-signature-system.js` — производит события шагов с учётом стойки/материала поверхности, рассчитывает шкалы шума и заметности, сообщает X/этаж для HUD и выдаёт Geist отдельный импульс жизненной сигнатуры. `enemy-ai.js` масштабирует дальность обычного зрения множителем ×0,72–×1,40; dog/Geist не используют этот общий множитель.
- `hud-system.js` — получает готовый signature snapshot и рендерит noise/visibility meters и position label; DOM не содержит правил симуляции.
- `enemy-perception.js` — обычный слух переводит врага в расследование источника; зрительное подтверждение хранится отдельно и только оно даёт знание о позиции игрока для атак по укрытию. Дальность зрения обычных врагов масштабируется текущей заметностью игрока от ×0,72 до ×1,40; собаки и Geist остаются на специализированных сенсорных моделях.
- `dog-perception.js` — отдельный запаховый след и буфер короткоживущих звуков; dog AI использует эти каналы независимо от пехоты.
- Визуальные и звуковые источники создаются в игровых действиях/окружении, а игровой координатор подключает слушателей bus к соответствующим сенсорным системам.

## Stage 4.5.7 — семейства врагов, тактическое окружение и наружные окна

- `enemy-archetypes.js` — каноническая таблица типов и семейств. Солдаты: Wehrmacht rifle/assault/scout, SS elite (уникальный подтип), shield bearer. Мутанты: Grenadier, Hunter, Looper, Sniffer. Босс: Ubermutant. Турели: light/heavy. Сверхъестественный: Geist. Собаки выделены в звериное семейство. Старые числовые type ID сохранены для save/console API.
- `enemies/family-controllers/` группирует боевые контроллеры soldier, mutant, boss, turret, supernatural и beast. `enemy-attack-runtime.js` остаётся фасадом совместимости; `enemy-update-system.js` вызывает семейный контроллер там, где он определён.
- `enemy-tactical-surround-system.js` различает роль `pressure` и `flanker`. Обычная пехота может занять фланг только после подтверждённого зрительного контакта; собака может идти одна, если у неё есть звуковой/запаховый/зрительный след. Для одного активного укрытия назначается до трёх уникальных фланкеров; слоты сохраняются до ухода игрока с укрытия, даже если назначенный противник погибает. Геометрия скрытия учитывает этаж, дальность и наличие укрытия между угрозой и игроком.
- Уличный враг, отделённый от игрока зданием на том же уровне, следует за мировым scroll вместе со стеной и удерживает позицию; после bespoke attack/navigation фазы x/y восстанавливаются к безопасной scroll-adjusted точке. `enemy-spawn.js` ограничивает число живых outdoor actor до 8; локальная близость ограничивает плотные группы. `world-spawn-system.js` применяет backoff после неудачного размещения и не принимает `null` за успех.
- `building-generation.js` и `exterior-window-system.js` размещают внешние окна высотой 46 px с минимальным зазором 4 px от кровельной/межэтажной плиты. Разрушение создаёт апертуру 50 px (`window.h + 4`) на всю толщину стены; `building-update-system.js` проверяет полный hitbox и пропускает только присевшего игрока. Закрытое стекло/камень блокируют scroll. `glass-break` распространяет звуковой stimulus на собак и общую систему слуха врагов.
- `cover-destruction.js`: дерево 7 HP, растительность 5 HP, мешки с бетоном 10 HP, бетон 16 HP, камень 18 HP, сталь 24 HP. `environment-renderer.js` вычисляет `floorY` до верхней координаты укрытия, исключая TDZ.
- `game-config.js` задаёт Ubermutant 37 HP (ранее 34). `uber-mutant-renderer.js` подавляет resting-path верхней пары на время верхней атаки; активная поза подключается от тех же плечевых anchors.


- `enemy-flank-planner.js` реализует наземный манёвр `approach → sidestep-out → cross → sidestep-in`. Враг сохраняет `y = floorY`; визуальный `flankDepthOffset` перемещает спрайт только в переднюю глубинную полосу, не меняя высоту/уровень пола. При пересечении временно игнорируется лишь выбранное укрытие, а остальные стены, двери и препятствия проверяются swept-коллизией.
- Планировщик распределяет слоты фланга для нескольких врагов, учитывает ширину тела и останавливает маршрут перед дополнительной стеной; в отряде SS общий маршрут разрешён только назначенному фланкеру, остальные сохраняют роль командира-подавителя/поддержки. Если игрок покинул исходное укрытие или безопасный путь не найден, враг переходит в `yield`, разрывает пересечение и не продолжает движение через игрока.
- `cover-system.js` разрешает обход только выбранного укрытия во время фазы `cross` при активном `flankDepthOffset`. `game.js` использует `isCoverFlankLocked()` для блокировки выглядывания и горизонтального перемещения игрока во время бокового прохода. `enemy-update-system.js` подавляет атаки и контактный урон на всём протяжении активного манёвра.
- `enemy-perception.js` хранит состояния `patrol`, `suspicion`, `search`, `alert`. При обычном визуальном обнаружении враг около 0.58 с находится в подозрении и не атакует; потеря цели переводит его к расследованию последней известной позиции; подтверждённая тревога разрешает атаку. Попадание по врагу и обнаружение лучом прожектора поднимают тревогу немедленно. `enemy-renderer.js` размещает компактный маркер состояния сбоку от туловища и переносит его на левую сторону у правого края экрана.
- `searchlight_arc` зарегистрирован в `world-generation.js`/`environment-spawn.js`, имеет две подвижные головы и два конуса в `effects-renderer.js`; `spotlight-system.js` вычисляет оба угла, `enemy-perception.js` проверяет каждый конус, а урон/разрушение проходит через общие пути взаимодействия с прожекторами.
- `player-damage-system.js` является единым шлюзом входящего урона и блокирует его при `stairBuildingId`, `stairTravel`, незавершённом `stairProgress`, `climbTargetY` или `climbBuildingId`. Это защищает игрока на всём протяжении перехода между площадками.
- `player-update-system.js` разрешает обратный спринт с начала забега. При движении назад игрок разворачивается (`facing = -1`) и использует обычный цикл походки без отдельной анимации пятящегося шага. `environment-update-system.js` и `enemy-update-system.js` применяют знаковую величину `scroll`: при отрицательной прокрутке уличные объекты и обычные враги перемещаются вправо, а не продолжают двигаться в сторону игрока. Сущности интерьеров используют полный подписанный scroll. `environment-collision-system.js` обрабатывает стартовый `secret_exit` с `solidForPlayer`: при контакте ворота фиксируются перед игроком, `worldSpeed` останавливается, а удерживаемое движение назад блокируется до отпускания клавиши.
- `world-renderer-systems.js` восстановлен из Stage 4.4.0 для возврата прежней композиции дальнего фона, положения замка и силуэтов крыш/башен. Локальная геометрия зданий управляется отдельно в `building-renderer.js`.
- `enemy-renderer.js` сохраняет исходный габарит Гренадёра и собаки: Гренадёр отрисовывает широкую органическую мускулатуру, следы экспериментов и открытые участки кожи внутри прежнего envelope; корни ушей собаки перекрывают верхний контур головы. Hunter получил открытые руки и участки торса при минимальной броне на груди и ногах; солдатам добавлено связующее перекрытие таза/верхних бёдер в том же transform-контексте, что и анимация ног.
- Свободный обратный спринт, твёрдая коллизия AUSGANG, боковые маркеры состояний, трёхфазное восприятие и наземный фланг покрыты регрессионными тестами в `tests/stage450-grounded-stealth-and-stairs.test.mjs`, `tests/stage451-background-exit-and-awareness.test.mjs` и связанных тестовых файлах.


## Stage 4.5.6 — разрушаемые укрытия, управление выходом гарнизона и декомпозиция модулей

- `cover-destruction.js` отвечает за материал, прочность, попадания, урон взрывом, разрушение, debris FX и удаление укрытий из коллекций. Профили: дерево 5 HP, растительность 5, мешки с песком 8, бетон 16, камень 18, сталь 24. HUD-рендер укрытия показывает cracks/прочность.
- Обычные ranged-контроллеры удлиняют aim/wind-up/recovery/fire cadence по укрытию в 1.25 раза относительно игрока. `enemy-cover-melee-controller.js` реализует удары Hunter/Sniffer с таким же множителем. Ubermutant наносит силовой удар по укрытию с отдельным tell. СС не ломают укрытия винтовкой: выделенный противотанковый бросок уничтожает свою цель; собака и Geist исключены из урона укрытиям.
- `enemy-building-exit-queue.js` сериализует выпуск из конкретного дверного проёма и задаёт глобальный локальный pressure cap: одновременно не более четырёх outdoor enemies в радиусе игрока на том же уровне. Остальной гарнизон ждёт у внутреннего порога.
- `enemy-flank-planner.js` больше не меняет `enemy.x` на рассчитанную позицию около игрока при выходе игрока из-за укрытия. Если тела пересекаются, враг физически отходит с ограниченной скоростью в `yield`; иначе обход отменяется на текущей координате.
- `enemy-attack-runtime.js` — фасад, собирающий независимые контроллеры `dog`, `grenadier`, `hunter`, `sniffer`, `looper`, `uber-mutant`, `ranged` и `ss-knife` из `enemies/attack-controllers/`.
- `enemy-renderer.js` — оркестратор отрисовки; модели разнесены в `enemy-renderer-humanoids.js`, `enemy-renderer-mutants.js`, `enemy-renderer-machines.js` и `enemy-renderer-beasts.js`.
- Geist сохраняет способность к целевому телепортированию за спину игрока. Только обычный планировщик обхода препятствий лишён перемещения координат скачком.
- Саундтрек получил название `Black Sun Citadel: Siege Overture` и длительность 96 секунд; генератор — `scripts/generate-original-soundtrack.py`.

## Stage 4.5.5 — Audio Manager, адаптивная музыка, AI stages и безопасный спавн

- `audio-manager.js` — единый browser-facing аудиофасад для музыки, Web Audio эффектов, weapon Foley, mute, громкости, pause/resume и cleanup. `audio-runtime.js` оставлен совместимым adapter API и делегирует создание менеджеру.
- `music-state-director.js` — чистая read-only функция выбора `explore`/`alert`/`combat`/`boss` по живым врагам в пределах threat range и на текущем этаже. `game.js` обновляет её результат в HUD cadence, не на каждом render.
- `assets/audio/overture.mp3` — оригинальный 96-секундный циклический трек. `scripts/generate-original-soundtrack.py` генерирует полностью синтезированную композицию; MP3-конверсия выполняется FFmpeg. Пользовательский референс служил ориентиром общего тембра/настроения, но его семплы и мелодические фразы не включены.
- `enemy-ai-targeting-stage.js`, `enemy-ai-perception-stage.js`, `enemy-ai-decision-stage.js`, `enemy-ai-navigation-stage.js` — четыре независимые части общего AI. `enemy-ai.js` сохраняет старый `update()` и объединяет их для существующего `enemy-update-system.js`.
- `enemy-spawn.js` гарантирует минимальный player-relative gap для обычного и scripted outdoor spawn, сохраняя появление за границей камеры. `enemy-blink.js` сохраняет фирменный blink Geist за спину игрока с проверкой свободной посадочной зоны и минимальной дистанции; он не связан с обычным фланговым планировщиком.
- `enemy-renderer.js` добавляет Гренадёру сегментированные рёберные щитки, короткий бронефартук, защиту бёдер и голеней; envelope и hitbox не увеличиваются.
- `ARCHITECTURE_AUDIT.md` содержит анализ текущих модулей/механик, крупных точек концентрации кода, известных ограничений навигации и приоритетов следующих улучшений.
- Автотесты проверяют четыре AI стадии, spawn gap, направление телепортации Geist, Audio Manager и выбор адаптивного музыкального состояния.

## Stage 4.5.4 — исправления движения, восприятия и контента

- Обратное движение разворачивает спрайт игрока и использует ту же фазу походки, что и обычное движение; флаг `backpedal` не управляет отдельной позой.
- Подписанный scroll синхронно двигает уличные объекты, препятствия, добычу и неинтерьерных врагов. Увеличение координаты при отрицательном scroll покрыто регрессионным тестом.
- Выстрел игрока создаёт событие `gunfire` в точке его корпуса, с радиусом, зависящим от оружия, и временем жизни 3.6 с. Система слуха собак допускает ослабленное обнаружение выстрела за укрытием; переход в `investigate` не разрешает слепую атаку.
- Общий планировщик обхода доступен собакам, мобильной пехоте/мутантам и назначенному роли `flanker` бойцу SS. SS-командир и бойцы поддержки сохраняют `ss-squad-system`; тактическая тревога и гранатное предупреждение продолжают обновляться даже во время активного обхода SS-фланкера. Geist и Ubermutant используют собственные правила перемещения.
- Индикатор осведомлённости смещён ближе к голове: справа на 5 px, с зеркальным размещением у края экрана; вертикальный отступ над головой уменьшен.
- Бронированная огневая позиция увеличена до 142 × 96 игровых единиц. У Гренадёра добавлены плечевые, локтевые и наручные пластины на обе руки без изменения коллизионного envelope.
- Black Sun Keep гарантированно резервирует `black_sun_reliquary` первым при построении интерьера, поэтому уникальный постамент с парящим осколком размещается на третьем этаже и не вытесняется предшествующим декором.
- `WolfGame.spawnEnemyGroup(kind, count, spacing, options)` и псевдоним `spawnWave(...)` создают группы до 20 бойцов; `spawnCover` принимает указанный тип укрытия в обоих порядках аргументов. `help()` и `list()` отражают новые варианты.
- Регрессионные проверки этих правок собраны в `tests/user-requested-regressions.test.mjs`; браузерная визуальная проверка по-прежнему требует ручного запуска.

---

## Исторический снимок Stage 4.3.0 — combat triggers и первоначальная система обхода

- `enemy-death.js` is the authoritative point where a successful hit is converted into `uberDamageKnifePending`. `enemy-attack-runtime.js` consumes that intent only while `uberRage` is active, starts one wind-up, and launches the projectile using the direction from boss centre to player centre. Rage entry is presentation/state only, not an attack trigger.
- `enemy-flank-planner.js` owns the full `approach → takeoff → vault → landing` route. Source and destination are placed on opposite sides of the selected barrier, and `coverSlots` staggers concurrent actors. Every swept segment still passes through the shared world-collision callback; player overlap enters the existing `yield`/`recover` path. Single-cover ignore sets are cached per barrier in a `WeakMap` rather than allocated for every sample.
- `enemy-spawn.js` raises the Sniffer selection threshold by 0.05 and applies an off-screen entry clamp to all outdoor spawns, including explicit world coordinates. `allowVisibleSpawn` is an intentional opt-in for scripted set pieces; ordinary encounters do not use it. Building-room population keeps its own room-local placement rules.
- `effects-renderer.js` renders `grenadierGrenadeTell` as a local hand/fuse cue only. The cue has no target point, line segment or projected arc; grenade physics and blast logic remain in the projectile system.
- `enemy-renderer.js` adds Grenadier leg surface detail inside the existing model envelope. Hunter's arm restraints use dark, separate fittings instead of cross-body lines and bright wrist loops. `environment-renderer.js` draws a weapon-index-specific pickup silhouette for all seven weapon slots.
- `game.js` remains the composition root: it wires domain factories but does not own their combat, navigation, spawn or drawing rules. Runtime lifecycle, render, audio, input, and developer-console responsibilities remain in their dedicated modules. Performance work is placed at the owning hot path (here, flank collision sampling) instead of duplicating logic or expanding the bootstrap file.

## Stage 4.2.4 — planner recovery, façade geometry and bootstrap split

- `enemy-flank-planner.js` now caps hops at 96 px and uses short `takeoff → vault → landing` timings. `yield` prevents actor/player overlap; `recover` retreats to a safe side, descends with swept body collision and returns to `flankHoldCover` if no path exists. Source/target points shift with the current cover bounds so world scrolling cannot leave stale waypoints behind.
- `enemy-navigation.js` treats a missing `flankPlan` as a normal state while honoring `flankHoldCover`; generic pursuit does not steer a planner-controlled enemy into the obstacle. `cover-system.js` skips only the cover owned by the active plan, while all other cover collision remains enabled.
- Turret sensor art is mounted to the upper receiver using the same local pivot/rotation/bob/recoil transform as the weapon assembly. `combat-hitboxes.js` keeps the critical box centered on this sensor.
- `environment-spawn.js` rejects `secret_documents`; `building-loot.js` checks that document loot lies within a top-floor room. `developer-console.js` validates the building ID, top-floor index and room bounds for manual document spawning.
- `building-generation.js` defines exterior windows on the narrow left/right wall strips. `exterior-window-system.js` records a persistent local wall aperture on break; `world-collision.js` subtracts only that aperture from the opaque wall, even after short-lived glass fragments are removed.
- `enemy-renderer.js` widens the Looper's asymmetrical snarling mouth with gum, irregular teeth and a defined lower jaw. The head ellipse, silhouette, body anchors and Tesla disk remain fixed.
- `developer-console.js` owns `window.WolfGame`; `game.js` now wires the module using dependency injection. No domain runtime depends on the global console object. `game.js` is 28,659 bytes, down from 37,479 bytes in Stage 4.2.3.

## Stage 4.2.3 — tactical cover traversal and façade windows

- `enemy-flank-planner.js` owns the finite ground-infantry cover manoeuvre. Its states are `approach`, `takeoff`, `vault`, `landing` and `yield`; it validates body-sized swept segments with the `isWorldBlocked` callback before advancing. The planner never disables collision globally: it skips only the cover owned by the active plan while the planner validates its own swept segments; the cover system continues to resolve every other collision.
- `enemy-navigation.js` suspends generic investigation/pursuit while `flankPlan.active` or `flankHoldCover` is present. A successful landing sets `flankClearedCover` for that enemy so `enemy-perception.js` ignores the single cover it has crossed; the mark clears after the player leaves that cover. A failed/blocked route holds the actor outside the obstacle rather than repeatedly applying pursuit velocity into it.
- Player-safety handling compares the enemy's full actor box to the current player box on every proposed movement segment. When the player stands into the flight corridor, the planner tries a short vertical dodge only if the existing world-collision callback confirms headroom; otherwise it yields in place until a route is safe. It does not teleport or bypass walls, floors, doors or unrelated covers.
- Scope is intentionally limited to normal ground infantry `0–3` and shield soldier `12`. War dogs (`7`), SS command/squad AI (`8`), Hunter (`4`), Looper (`9`), Geist (`10`), Ubermutant (`11`) and Sniffer (`13`) retain their dedicated movement/attack logic.
- `building-generation.js` authors `exteriorWindowAnchors` separately from interior decor. `building-population.js` places `exterior_window` obstacles from those anchors; `exterior-window-system.js` owns HP, crack/shatter effects and +25 score; `environment-renderer.js` draws the framed glass; `world-collision.js` treats intact panes as projectile blockers; `player-projectile-impact.js` forwards hits; `environment-update-system.js` retains the short-lived break effect before cleanup. They are not player-hazard or actor-collision surfaces.
- The starting `secret_exit` remains a decorative obstacle and is now `210 × 280 px`. Its renderer uses the obstacle's top coordinate and ground threshold; the collision policy continues to ignore the decorative exit.
- The Looper renderer keeps the same path coordinates, body envelope and Tesla disk radii. Palette colors now follow the RTCW visual reference: weathered grey-brown flesh, lighter beige exposed arms, cold blue-grey steel armour and cyan electrical light; facial wrinkle/cheek detail is drawn inside the original envelope.

## Stage 4.2.2 — generator and combat extension

- `tesla-generator-system.js` owns generator HP, destruction scoring, achievement unlocks, radial enemy damage and player self-damage. Generator instances share `game.obstacles`, so scrolling, projectile tracing and existing update ownership stay consistent.
- Tesla Gun hits a generator only when it is the first visible target on its firing line; it does not skip a nearer enemy or ignore a world blocker.
- The starting secret exit is a decorative obstacle flagged `decorative`; environment collision skips it and projectile/visibility tracing explicitly ignores its type.
- Turret headshot geometry follows the rendered top sensor (12×12 px), while the broad turret body handles hits on the receiver and barrels.

## Stage 4.9.1 — R8 runtime contracts and movement ownership

- `combat-system-graph.js` imports `getBuildingFloorY` and accepts the configured implementation as an explicit `floorY` dependency. `getCombatPlayerFloor()` is a pure resolver used by hostile projectile collision. It treats only non-null `climbTargetY` or an active stair building as vertical traversal; an absent field is not a transition.
- Canine locomotion has one owner. `enemy-ai.js` still computes targeting/perception/decision facts for dog actors, but skips the generic navigation stage for type `7`; `dog-ai.js` and `dog-attack-controller.js` exclusively own patrol/chase/leap movement.
- `dog-attack-controller.js` validates each movement segment against world geometry using the dog's swept body extents. A blocked leap or latch is cancelled before the latch can damage the player. `enemy-update-dog-stage.js` retains alert/search state on blocked movement and uses a wait/reversal policy for patrol collisions.
- `environment-spawn.js` exports `MIN_COVER_GAP = 240`. `spawnCover()` validates the clear edge-to-edge gap against all existing cover before inserting a new cover.
- Grenadier shoulder pauldrons are drawn as prominent layered plates late in the upper-body render pass so they remain visible over the arm/launcher details. They do not change actor dimensions, hitboxes or arm endpoint geometry.

## Stage 4.8.0 — state contract and HUD composition

- `gameState` remains a sealed live facade. A mutable property must be part of `STATE_FIELDS`, have a binding in the coordinator, and pass the relevant validator before any subsystem can assign it. `secretWallBlocked` follows that contract.
- `createWolfensteinHudController` is a presentation-only adapter: it reads the live game facade, paints the pixel portrait/weapon slot, updates status text, and switches `classic` / `field` modes. It does not own player or weapon state.
- The classic HUD is independent from rendering/simulation and can be disabled without changing the existing field HUD. The selected mode is persisted in browser local storage.

## Stage 4.7.0 — типизированное восприятие, тактический отход и боевой директор музыки

`enemy-update-system.js` остаётся composition/coordinator layer: он собирает зависимости, подготавливает per-tick context, затем делегирует повторяющиеся части симуляции независимым стадиям. Подготовка и единый вызов сенсорного обновления собак принадлежат `enemy-update-preparation-stage.js`; сдвиг мира/состояние движения и препятствий — `enemy-update-movement-stage.js`; canine scent/hearing/decision — `enemy-update-dog-stage.js`; роли и групповое поведение СС — `enemy-update-ss-squad-stage.js`; компактизация завершённых акторов — `enemy-update-cleanup-stage.js`. Главный цикл связывает их с семейными атаками, этажной навигацией, флангами и турельными выстрелами, сохраняя один update per tick.

`stealth-lighting-system.js` вычисляет exposure в мире из тёмного помещения, локальных источников света, активных огненных/электрических препятствий, тени укрытий, луча прожектора и кратковременных вспышек. `player-signature-system.js` использует exposure при расчёте visibility; `enemy-update-preparation-stage.js` превращает visibility в sight range scale для обычной визуальной AI-проверки. Собаки сохраняют независимые слух и обоняние: event bus передаёт шумовые события в `dog-perception.js`, а scent trail пополняется на каждом шаге сенсорного обновления.

Наружное стекло опирается на исходную высотную привязку: `building-generation.js` объявляет 92px panes, `exterior-window-system.js` ставит их на 50px выше пола с поправкой на потолочный зазор. При разрушении стекла открывается нижняя стеновая апертура 54px от подоконника к полу; `building-update-system.js` пропускает только присевший player body, а `world-collision.js` вычитает эту апертуру из непрозрачной внешней стены.

Глушитель хранится в runtime-статусе первого оружия, подбирается как `luger_suppressor`, меняет силу звукового и визуального импульса выстрела и сбрасывается при новом забеге. Щитоносец имеет отдельную голову над плитой: при обработке обычного снаряда/rail зона `head` проверяется до фронтального deflect, а зона `shield` сохраняет рикошет.



## Изменения Stage 4.6.0

- `combat-hitboxes.js`: хитбокс головы щитоносца соответствует открытой части шлема над щитом. Хитбокс щитовой плиты теперь повторяет вертикальный bob и текущий визуальный разворот, поэтому на шаге нет рассинхронизации, из-за которой попадание могло переклассифицироваться в щит. `player-projectile-system.js` пропускает head-hit через front-deflect и начисляет x2 damage; щит остаётся рикошетным.
- Ближний нож использует те же command/damage/pickup слои, что и остальной combat: `enemy-rewards.js` делает 25%-й drop СС, `pickup-system.js` экипирует оружие, `player-actions.js` переключает режим `knife/fist` по `B` и считает таймер трёхударного комбо, `player-renderer.js` рисует взмах, `audio-manager.js` создаёт draw/swing/hit Foley.
- `battle-music-director.js` рассчитывает только условие боя: 3+ врага в состоянии вовлечённости, тот же этаж, до 940 px, дольше 5 с, либо Ubermutant в пределах 1500 px. Он не владеет аудио; `audio-manager.js` переключает новый `combat_theme.mp3` и приглушает штатную музыку.
- `building-generation.js` использует внешний портал с центром 52 px от фасадного края и исключает окно, попадающее в прямоугольник этого портала. `building-update-system.js` требует полного горизонтального/вертикального попадания тела игрока в движущийся дверной проём и не открывает для прохода остальную стену.
- `environment-renderer.js` содержит разные силуэты семи видов оружия и отдельные пиктограммы ножа/глушителя. Глушитель размещается `building-population.js` в заводе или на верхнем этаже трёхэтажной цитадели.
- Сюжетная позиция игры изменена: игрок уже сбежал из замка, текущая цель — покинуть его внешние окрестности. Визуальный замок движется как удалённый landmark с замедленным параллаксом.

# Архитектура проекта

## Общая схема

`index.html` загружает `js/game.js` и `js/game-bootstrap.js`. `game.js` экспортирует `bootstrapGame()` и собирает доменные игровые системы; `game-bootstrap.js` отвечает за запуск после готовности DOM. Четыре runtime-модуля в `js/modules/` разделяют жизненный цикл/цикл игры (`game-runtime.js`), рендер (`render-runtime.js`), звук (`audio-runtime.js`) и ввод (`input-runtime.js`); пятый файл `js/game-bootstrap.js` служит браузерным entrypoint. Системы не импортируют `game.js`; runtime-модули получают зависимости через параметры фабрик.

Основное состояние игры по-прежнему совместимо с действующей моделью `gameState`. Рефакторинг разделяет владение правилами и обновлением, но не вводит новый формат сохранений и не меняет структуру игровых сущностей без необходимости.


## Runtime ownership и интеграция — Stage 4.20

- `game-bootstrap.js` — тонкий браузерный entrypoint: ожидает `DOMContentLoaded`, берёт зарегистрированный `window.bootstrapWolfGame` и запускает его. `game.js` регистрирует экспорт `bootstrapGame()` и не выполняет запуск до импорта entrypoint.
- `game-runtime.js` собирает `simulation`, `game-loop`, `game-lifecycle`, `run-session` и `menu-controller`; отдаёт единый `dispose()` и регистрирует его в `WolfGame`.
- `render-runtime.js` соединяет world/enemy/weapon/player/environment/building/effects renderers, не дублируя геометрию отрисовки.
- `audio-runtime.js` владеет Web Audio initialisation, синтезом тонов и игровым звуковым набором.
- `input-runtime.js` собирает keyboard/mouse/touch bindings, viewport controller и симметричную очистку event listeners.
- `pickup-placement.js` предоставляет единый 2D-контракт `isPickupPlacementClear()`/`findPickupPlacement()` для сундуков, генератора мира и выпадения лута. Он учитывает препятствия, укрытия и объём обходных настилов.
- `dog-perception.js` хранит короткоживущие шумовые события и затухающий след запаха. Выстрел игрока отправляет событие `gunfire`; укрытия/стены ослабляют слух и запах, но запах не обрывается полностью.
- `enemy-attack-runtime.js` отменяет активные leap/latch собаки, когда `canAttack` становится false или этаж перестаёт совпадать; `enemy-update-system.js` разрешает столкновение собаки с укрытием до AI-движения.

## Навигация зданий и геометрия лестниц — Stage 4.18

- `building-generation.js` формирует `stairLinks`: каждая запись описывает переход между двумя соседними этажами и локальные X-координаты нижней/верхней площадок. Для Чёрной цитадели описаны оба перехода (`0 → 1` и `1 → 2`); валидатор проверяет этажи и границы координат.
- `building-renderer.js`, `player-controller.js`, `player-traversal-system.js` и `enemy-navigation.js` читают один контракт `stairLinks`. `stair-geometry.js` предоставляет общую линейную интерполяцию актёров и размещение визуальных ступеней по центру того же пролёта. Отрисовка и движение больше не используют разные направления или независимые координаты.
- `enemy-navigation.js` добавляет виртуальные вершины `outside:0:left/right` в таблицу рёбер навигационного графа. Они не увеличивают публичное число комнатных узлов. Гуманоиды могут открыть наружную дверь; собаки сохраняют ограничение на взаимодействие с ручками.
- `player-traversal-system.js` активирует марш только вблизи соответствующей площадки, как при подъёме, так и при спуске. `createStairTravel()` отклоняет маршрут, если его конец лежит за видимой областью, вместо геометрически неверного clamp к краю экрана.
- `BUILDING_EDGE_MARGIN` в `building-geometry.js` — общий предел движения гарнизона внутри здания и точка передачи врага обычному миру после выхода. `building-update-system.js` сначала проверяет swept-траекторию закрытой двери и только затем фиксирует общий scroll. Если дверь блокирует игрока, фаза обнуляет `frame.scroll` до перемещения зданий и откатывает величины, уже начисленные в `player-update-system.js`.

## Цикл и обновление мира — Stage 3.2

- `game-loop.js` — фиксированный шаг симуляции, ограничение catch-up, управление RAF и синхронизация рендера.
- `simulation.js` — граница между loop и world pipeline: допуск симуляции по состояниям игры и нормализация delta time; не содержит игровых фаз.
- `world-update-system.js` — единственный координатор порядка доменных фаз. Он проверяет состав систем, фиксирует callbacks при создании и не допускает вложенного/повторного обновления.
- `player-update-system.js` — горизонтальное движение, ускорение/инерция, спринт, knockback, прыжок, базовая вертикальная физика и таймеры действий игрока. Traversal лестниц/лестничных маршей принадлежит `player-controller.js` и `building-update-system.js`.
- `building-update-system.js` — прокрутка зданий, закрытые двери, удержание на лестнице/лестнице-стремянке, обходные платформы и вертикальное приземление.
- `world-spawn-system.js` — появление новых объектов мира и анимация препятствий.
- `environment-update-system.js` — движение и завершение жизненного цикла укрытий, препятствий, предметов и зданий; обновление прожекторов.
- `environment-collision-system.js` — столкновения игрока с минами, электрическими/огненными препятствиями, бочками и нависающей геометрией.
- `enemy-update-system.js` — один проход обновления противников и уплотнение коллекции после прохода.
- `player-projectile-system.js`, `enemy-projectile-system.js` — движение снарядов и обработка их жизненного цикла.
- `effects-update-system.js` — временные эффекты и частицы.

За один фиксированный шаг `world-update-system.js` выполняет фазы строго в таком порядке:

1. `playerMotion`
2. `buildings`
3. `playerActions`
4. `spawning`
5. `environment`
6. `enemies`
7. `environmentCollision`
8. `pickups`
9. `playerProjectiles`
10. `enemyProjectiles`
11. `effects`
12. `progression`
13. `hud`

Каждая фаза вызывается ровно один раз на успешный шаг. Обновление объектов и отрисовка остаются отдельными операциями. Системы, удаляющие сущности, по возможности уплотняют существующие массивы на месте, чтобы не менять идентичность живых коллекций, на которые могут ссылаться другие системы.

## Боевая архитектура — Stage 3.3

- `combat-hitboxes.js` — общие формы/классификация попаданий по игровым сущностям.
- `player-combat.js`, `weapon-inventory.js`, `weapon-runtime.js` — команды стрельбы, выбор оружия, боезапас и runtime оружия.
- `player-projectile-system.js` — обновление снарядов игрока и передача попаданий общей логике воздействия.
- `player-projectile-impact.js` — столкновения с объектами мира, препятствиями и поисковыми прожекторами; попадания по врагам классифицирует `combat-hitboxes.js` и обрабатывает `player-projectile-system.js`.
- `enemy-attack-system.js` — формирование атак/снарядов противников и выбор варианта ближней атаки Охотника.
- `enemy-attack-runtime.js` — таймеры и переходы runtime-состояний атак собак, Охотников, Лоперов, Ubermutant, SS и дальнобойных врагов. Он вызывает общие боевые callbacks, не владея правилами начисления наград.
- `enemy-projectile-system.js` — вражеские снаряды, гранаты игрока, Tesla pulse и временные опасные зоны.
- `explosion-system.js` — выбор целей взрыва по радиусу, этажу и линии видимости, затухание урона и единая передача урона целям.
- `damage-system.js` — атомарное уменьшение здоровья противника и однократный claim перехода смерти.
- `enemy-death.js` — транзакция смерти: один раз фиксирует смерть и делегирует награду.
- `enemy-rewards.js` — очки, выпадение обычного лута, награда за зачистку гарнизона и уникальные предметы Ubermutant.
- `player-damage-system.js` — правила получения урона игроком: броня, здоровье, неуязвимость и исход поражения.

`game.js` остаётся точкой композиции и предоставляет системам необходимые эффекты, звук, состояние и callbacks. Радиальный урон проходит через `explosion-system.js`; резервная копия расчёта взрыва в системе снарядов не используется. Прямой урон противнику проходит через общий `damage-system.js`/`enemy-death.js`, а политика наград не смешивается с правилами урона.

## Архитектура врагов — Stage 3.4

- `enemy-spawn.js` — создание врагов и первоначальное состояние.
- `building-population.js` — размещение гарнизонов в зданиях.
- `enemy-ai.js` — composition facade, объединяющий четыре отдельно вызываемые стадии и сохраняющий прежний `update()` contract.
- `enemy-ai-targeting-stage.js`, `enemy-ai-perception-stage.js`, `enemy-ai-decision-stage.js`, `enemy-ai-navigation-stage.js` — независимые targeting, perception, intent selection и locomotion/navigation стадии.
- `enemy-targeting-system.js` — базовый расчёт геометрических фактов выбора цели: этаж, дистанция, смещение и состояние скрытности.
- `enemy-perception.js` — видимость, тревога и расследование последней известной позиции.
- `enemy-navigation.js` — патрулирование, преследование, расследование, движение по зданиям и взаимодействие с дверями/лестницами.
- `enemy-attack-runtime.js` — отдельные боевые машины состояний архетипов; их тайминги и значения урона сохранены.
- `enemy-status-system.js` — общие таймеры оглушения, попадания и временных эффектов врагов.
- `enemy-update-system.js` — единый проход жизненного цикла врагов: движение, статусы, AI, вызов атак, столкновения и удаление погибших после итерации. Уже помеченные погибшими враги пропускают весь update-проход, чтобы завершённые атаки не срабатывали после смерти.
- `damage-system.js`, `enemy-death.js`, `enemy-rewards.js` — общий и идемпотентный путь смерти и награды.

AI не вычисляет урон и не выдаёт награды. Runtime атак не выбирает маршруты. Система обновления связывает эти этапы в одном предсказуемом порядке. Уже погибший враг не обновляет движение, статусы или атаки и удаляется при уплотнении коллекции в конце прохода. Повторный переход смерти не выполняется; награда выдаётся один раз.

### Специализированный AI овчарок — Stage 4.2

- `dog-ai.js` владеет состояниями патруля/отдыха, фактом обнаружения игрока и памятью последней замеченной позиции. Он подключён непосредственно к `enemy-update-system.js`; это не отдельный неиспользуемый фасад.
- `enemy-ai.js` предоставляет dog AI факты о текущем этаже и блокировке линии обзора. Для овчарки применяется дальность обнаружения 430 игровых единиц; стены, закрытые двери и укрытия по-прежнему блокируют зрение через `isPlayerHiddenFromEnemy()`.
- Пока Бласковиц не обнаружен, собака патрулирует полосу шириной 5 игровых метров. Поскольку в проекте нет физической системы единиц, зафиксирован scale `60 world units = 1 gameplay metre`, то есть общая полоса 300 единиц.
- На границе полосы собака садится, затем ложится на случайный интервал и разворачивается для обратного прохода. Патрульные якоря перемещаются вместе с прокруткой мира; внутри зданий границы коридора дополнительно ограничиваются стенами помещения.
- После обнаружения собака переходит к преследованию и хранит последнюю видимую позицию 5.5 секунды. При временной потере видимости она идёт к последней замеченной позиции, но не начинает атаку вслепую. После истечения памяти патруль запускается заново от текущей позиции.
- `enemy-attack-runtime.js` остаётся владельцем только боевой части: подготовка, прыжок, захват, укусы и восстановление. Точка броска фиксируется при переходе `windup → leap`; уход игрока с траектории может привести к промаху. Если этажи расходятся во время захвата, собака корректно освобождает игрока и переходит к восстановлению.
- `enemy-renderer.js` отображает отдельные позы `sit` и `lie`; рендерер только читает состояние и не управляет переходами AI.

## Архитектура мира — Stage 3.5

- `building-generation.js` строит blueprint для пяти существующих архетипов зданий и передаёт его через `validateBuildingBlueprint` до появления в мире. Проверяются число этажей, шаг вертикальной геометрии, высота крыши, лестничные/лестнично-стремянные позиции, комнаты, двери, точки сундуков и декор крыши.
- `building-geometry.js` остаётся единственным источником вертикальных констант этажей и вычисления верхней границы здания.
- `building-population.js` наполняет здания гарнизонами с привязкой к `buildingId` и реальному этажу; `building-loot.js` и `building-rewards.js` отвечают за предметы, сундуки и награды за зачистку.
- `world-generation.js` определяет геометрию препятствий и укрытий; `world-spawn-system.js` и `environment-spawn.js` размещают их и дорожные encounters с проверкой свободного пространства.
- `world-collision.js`, `environment-collision-system.js` и `building-update-system.js` используют согласованные правила пространства, столкновений и вертикального перемещения.
- `game-state.js` предоставляет проверяемую live-view игрового состояния и общий реестр коллекций; `replaceCollection()` заменяет содержимое массива без потери его идентичности.
- Геометрический QA проверяет все пять архетипов и реальные гarrison-spawn сценарии, а не только наличие файлов.

## Жизненный цикл игры — Stage 3.6

Текущий игровой режим — бесконечное выживание: отдельного асинхронного экрана загрузки уровня и условия победы в нём нет. Поэтому lifecycle отражает реальные игровые состояния `start`, `playing`, `paused`, `gameover`, а не вводит недостижимые UI-состояния только ради формального соответствия.

- `game-lifecycle.js` владеет разрешёнными переходами `start → playing → paused → playing/gameover` и перезапуском из состояний меню, паузы и поражения.
- `game-loop.js` владеет единственным RAF/fixed-step циклом, не запускает второй цикл при повторном `start()` и при скрытии документа приостанавливает накопление симуляции.
- `simulation.js` пропускает игровые обновления, если lifecycle не находится в состоянии `playing`.
- Lifecycle регистрирует очистку обработчиков и останавливает loop при dispose; ошибки остановки не мешают выполнить остальные очистки, ошибки cleanup агрегируются.
- Сброс забега очищает динамические коллекции, оружейный runtime, ввод, счётчики и таймеры, не меняя контракт сущностей и сохранений.

## Оптимизация рендеринга — Stage 3.7

- `world-renderer.js` сохраняет установленный draw-order и открывает/закрывает snapshot каждого рендерера один раз на кадр.
- `beginFrame()` обновляет общие ссылки/состояние renderer один раз; последующие draw-вызовы в этом же кадре не повторяют snapshot. Прямые вызовы вне кадрового scope сохраняют прежнее поведение синхронизации.
- Статический фон использует существующий offscreen cache; анимация и временные эффекты по-прежнему обновляются системами симуляции, а не рисованием.
- В рендере разделителей зданий координаты обходятся обычными циклами без промежуточных массивов на каждый draw.
- Порядок слоёв, canvas-эффекты и визуальные параметры не менялись. Измерение FPS/памяти в настоящем браузере не выполнено, поэтому количественный прирост производительности не заявляется.

## Случайность и воспроизводимость забега

`random-system.js` продолжает предоставлять независимый детерминированный PRNG для симуляции и визуальных эффектов. Теперь обычный новый забег получает свежий seed из Web Crypto (с fallback для ограниченных браузерных контекстов), поэтому ранние последовательности врагов больше не повторяются неизменно. Для QA и воспроизведения бага можно закрепить seed через `?seed=...` или `WolfGame.setSeed(seed)`; `WolfGame.getSeed()` возвращает seed текущего забега. Составы encounter-паттернов и базовая частота появления не переписаны: варьируются типы/число противников за счёт нового выбора паттерна и смещения их точек размещения внутри заданных полос.

## QA и стабилизация — Stage 3.8

- `tests/` содержит unit- и integration-проверки геометрии/населения зданий, случайности первых встреч, жизненного цикла, fixed-step loop, рендерных frame scopes и ранее завершённых боевых этапов.
- `npm test` запускает весь автоматический набор; `npm run check` проверяет относительные импорты, загрузку runtime-модулей, циклические зависимости и синтаксис JavaScript.
- Браузерный smoke test в текущем контейнере заблокирован: Chromium зависает до формирования DOM, поэтому его результат нельзя считать пройденным.

## Игрок и управление

- `player-state.js`, `player-controller.js`, `player-update-system.js` — состояние, вертикальный traversal, движение, базовая физика и таймеры игрока.
- `keyboard-input.js`, `mouse-input.js`, `touch-input.js`, `input-command-bus.js` — ввод и команды.
- `player-damage-system.js` — расчёт результата получения урона; визуальная и звуковая реакция остаётся в игровом слое.

## Мир и здания

- `building-geometry.js`, `building-generation.js`, `building-population.js`, `building-loot.js`, `building-rewards.js` — общая вертикальная геометрия, валидируемые blueprint зданий, гарнизоны, сундуки и награды зачистки.
- `world-generation.js`, `world-spawn-system.js`, `environment-spawn.js` — создание объектов окружения.
- `world-collision.js`, `cover-system.js`, `geometry.js` — геометрия столкновений, укрытия и общие пространственные проверки.
- `building-renderer.js`, `building-roof-renderer.js` — визуальное представление этажей, лестниц, стен и крыш; игровые расчёты геометрии остаются в модулях мира.

## Отрисовка и звук

`world-renderer.js`, `world-renderer-systems.js`, `building-renderer.js`, `building-roof-renderer.js`, `enemy-renderer.js`, `player-renderer.js`, `weapon-renderer.js`, `environment-renderer.js` и `effects-renderer.js` отображают состояние, не обновляя симуляцию. Рендереры синхронизируют зависимости один раз в рамках кадра и сохраняют независимую синхронизацию для прямых вызовов. `audio-manager.js` — единый фасад музыки/эффектов; `audio-system.js` — низкоуровневый Web Audio движок, `weapon-audio.js` — оружейный Foley, `music-state-director.js` — выбор музыкальной интенсивности. `audio-runtime.js` — совместимый adapter.

## Правила зависимостей

1. `game.js` может импортировать системы и связывать их через dependency injection.
2. Модули не импортируют `game.js`.
3. Зависимости передаются фабрикам явно; обязательные callbacks проверяются при создании системы.
4. Общие расчёты попаданий, урона и взрывов не дублируются в вызывающих системах.
5. AI, навигация, runtime атак, урон, смерть и награды имеют отдельные обязанности.
6. Рендереры читают состояние и не владеют правилами симуляции.
7. Изменения боевого поведения должны сохранять прежние параметры баланса и сопровождаться регрессионными тестами.

## Этапы рефакторинга

| Этап | Состояние в текущем проекте | Основная интеграция |
|---|---|---|
| 3.2 — World Update System | PASS | Фиксированный pipeline из 12 фаз; player movement/actions, здания, spawning, окружение, враги, снаряды, эффекты и HUD разделены; интеграционные тесты порядка и update/cleanup |
| 3.3 — Combat Architecture | PASS | Общая классификация hitbox, общая система взрывов, централизованный урон врагам, отдельные смерть/награды и общая точка урона игроку |
| 3.4 — Enemy Architecture | PASS | Координатор AI, отдельные targeting/perception/navigation, runtime атак, статусы и единый жизненный цикл с немедленным прекращением update после смерти |
| 3.5 — World Architecture | PASS | Валидируемые blueprint всех пяти архетипов, согласованная вертикальная геометрия и интеграционные проверки реального размещения гарнизонов/лута |
| 3.6 — Game Lifecycle | PASS для текущего режима | Проверены переходы start/playing/paused/gameover, idempotent loop, пауза/возобновление, перезапуск и cleanup; loading/victory не применимы к текущей бесконечной игре без загрузки уровня и условия победы |
| 3.7 — Rendering Optimization | PASS с ограничением измерений | Один renderer snapshot на кадр, прежний draw-order и cache статического фона; измерения FPS/памяти в браузере недоступны |
| 3.8 — QA & Stabilization | PARTIAL | Все автоматические тесты и статические проверки проходят; браузерный smoke test и ручной playtest заблокированы невозможностью запуска headless Chromium в среде |
| 3.9 — Projectile Impact | Реализован ранее | Попадания снарядов по объектам мира вынесены в отдельную систему |
| 4.0 — Shared Explosions | Реализован ранее | Общая система радиального урона |
| 4.1 — Player Damage | Реализован ранее | Правила урона игроку вынесены в `player-damage-system.js` |
| 4.2 — Dog Intelligence | PASS | Патруль 5 м, sit/lie, обнаружение, память цели, преследование и фиксированная точка прыжка |
| 4.3 — Dog Senses & World Visual Pass | PASS с браузерным ограничением | Слух, запах, фланговая координация, двери ×1.5, окна, замок и `WolfGame` console API; автоматические тесты проходят, визуальный browser playtest не подтверждён |
| 4.4 — Building Navigation & Traversal | PASS по автоматическим проверкам | Граф комнат/дверей/лестниц, door interaction, переходы этажей для врагов и собак, traversal-aware player hit detection, исправленные окна/лестница/замок и вертикальный лифт |

## Улучшение AI овчарок — Stage 4.3

- `dog-perception.js` — отдельный runtime сенсорики овчарок. Он хранит ограниченную очередь шумовых событий (выстрел, граната, взрыв, дверь, металлический сундук), затухающий след игрока и выполняет проверку дальности/этажа. Непрозрачная геометрия уменьшает эффективную дальность слуха; запах не требует прямой видимости. Коллекции очищаются при новом забеге.
- `dog-ai.js` получает только факты восприятия (`visible`, `heard`, `scent`) и решает, какой сигнал исследовать. Зрение остаётся единственным основанием для немедленной атаки; звук и запах переводят собаку в `investigate`/`tracking`, но `canAttack` остаётся false.
- `dog-pack-system.js` координирует локальную группу на одном этаже: одна собака получает роль `pursuer`, остальные — разнесённые левые/правые `flanker`-точки. Пока преследователь находится в windup/leap/latched, фланкеры не начинают одновременный бросок. После завершения атаки роль может перейти другой собаке.
- `enemy-update-system.js` обновляет сенсорные события один раз на фиксированный шаг, получает групповые роли и передаёт решения в существующий `enemy-attack-runtime.js`. Отдельной параллельной боевой системы нет.
- `game.js` публикует звуковые события при стрельбе, броске/взрыве гранаты, детонации Panzerfaust, открытии дверей и сундуков. Все события используют координаты/этаж игрового мира; шумовые и запаховые следы очищаются при reset.

## Геометрия дверей и архитектурная отрисовка — Stage 4.3

- `building-geometry.js` теперь содержит единые `BUILDING_DOOR_HEIGHT = 153` и `BUILDING_DOOR_WIDTH = 48`. Высота 153 соответствует прежним 102 единицам × 1.5.
- `building-generation.js` записывает ширину и высоту в каждый door blueprint. `building-renderer.js`, `world-collision.js` и `building-update-system.js` читают общую геометрию: увеличена не только картинка, но и вертикальный диапазон проверки закрытой двери/проёма.
- `building-renderer.js` рисует арочные оконные проёмы с утопленной рамой, несколькими стёклами, свинцовыми переплётами, каменным подоконником, отражениями/трещинами и мягким тёплым светом. Окна применяются к двум этажам многоэтажных зданий и полевому посту.
- `world-renderer-systems.js` сохраняет существующие слои гор и лунного неба, но `drawCastle()` теперь строит более крупную оригинальную альпийскую готическую крепость: центральный keep, шпиль, башни, стены с бойницами, gatehouse с решёткой, снежные линии крыш, флаги, кладку, повреждения и факелы. Это самостоятельная процедурная композиция в жанровой эстетике, не копия конкретной игровой карты или извлечённый ассет.

## Служебный API разработчика — Stage 4.3

`window.WolfGame` остаётся локальным браузерным API. Сохранены `spawnEnemy`, `spawnWeapon`, `setSeed`, `getSeed`, `getRandomState` и `list`; добавлены `spawnPickup`, `spawnBuilding` и `help`. Команды проверяют ID/типы и числовые offsets; ошибочные значения теперь приводят к явной ошибке вместо тихого fallback на Wehrmacht. `building-population.js` принимает необязательный forced archetype и offset, сохраняя обычный случайный выбор при вызове без аргументов. Полный справочник и примеры находятся в README.


## Навигация врагов и вертикальные переходы — Stage 4.4

- `enemy-navigation.js` строит небольшой детерминированный граф для каждого blueprint: узлы соответствуют комнатам на конкретных этажах, рёбра — внутренним дверям и лестничному маршруту между этажами. Поиск пути выполняется BFS; в бесконечной игре граф перестраивается по текущему blueprint без сохранения устаревших world-coordinate путей.
- `enemy-ai.js` экспортирует `updateBuildingNavigation`, а `enemy-update-system.js` вызывает его в основном цикле после обновления awareness. Бойцы с активной тревогой и собаки в состояниях расследования/слежения используют этот маршрут; закрытая дверь открывается после таймера взаимодействия. Движение через лестницу интерполирует горизонтальную и вертикальную координаты. Закреплённая фаза dog attack не прерывается навигацией.
- В `enemy-targeting-system.js` игрок при `climbTargetY`/`stairBuildingId` может оставаться целью с обоих соседних этажей, когда его фактическая высота попадает в диапазон досягаемости. `enemy-projectile-system.js`, `player-combat.js` и callback `getPlayerFloor` используют высоту персонажа во время перехода; сенсорный след собак и тень игрока также остаются на фактической высоте.
- `building-update-system.js` не применяет обычную посадку на этаж к персонажу, который движется по вертикальной лестнице. В `building-renderer.js` окна размещаются по комнатным anchor-точкам с проверкой расстояния от дверей и лестницы; дверь и служебная лестница рисуются после окон. `building-generation.js` смещает сервисную лестницу в отдельный пролёт.
- `world-renderer-systems.js` ограничивает оконные проёмы замка прямоугольником центрального keep и отрисовывает имперский горизонтальный триколор; горы и параллакс сохраняются. `world-generation.js`, `environment-spawn.js`, `world-spawn-system.js`, `environment-renderer.js` и collision systems добавляют вертикальный лифт, который переносит игрока и отпускает его при прыжке.
- Проверки Stage 4.4 находятся в `tests/stage44-navigation-and-world.test.mjs`: граф, проход бойца через дверь и этаж, навигация собаки без прерывания прыжка, видимость/targeting игрока в переходе, блокировка ошибочного snap-back на лестнице, создание и движение лифта, оконные anchor-точки для всех пяти типов здания.


## Боевые и визуальные исправления — Stage 4.5

- Попадания снарядов игрока и Rail Cannon определяются фактической swept-геометрией относительно хитбоксов врагов. Номер этажа, вычисленный по `floorIndex`, больше не отбрасывает реальное пересечение во время прыжка с временной платформы или лифта.
- `weapon-inventory.js` разделяет заряженный магазин (`ammo`) и запасные обоймы (`reloads`). Подбор патронов для перезаряжаемого оружия увеличивает резерв на одну обойму; Panzerfaust и Rail Cannon пополняют свои дискретные заряды.
- Дорожная генерация предметов использует базовый порог оружия 0.86 вместо 0.81; адаптивная надбавка за малое количество разблокированных видов оружия не меняется.
- `world-renderer-systems.js` рисует снежные шапки, скальные грани и геологические слои внутри маски горного силуэта; фон по-прежнему собирается в существующий статический cache.

## Щитоносец Вермахта и коллизии интерьерных объектов — Stage 4.6

- `shield-soldier.js` содержит единое правило направления щита, плавный поворот и создание отражённого снаряда. Тип противника `12` регистрируется в `game-config.js`, спавнится как в дорожных встречах, так и в гарнизонах зданий; AI использует существующий enemy update/navigation/attack runtime.
- `combat-hitboxes.js` описывает дополнительную выступающую вперёд пластину щита. `player-projectile-system.js` и `rail-cannon.js` проверяют swept-попадания по этой пластине до урона; при переднем ударе создаётся `shieldRicochet`. `enemy-projectile-system.js` обрабатывает возвратный рикошет как вражеский снаряд с обычным уроном игроку.
- Проверка направления повторно используется в melee, Tesla и `explosion-system.js`; фронтальный щит блокирует эти источники, а атака сзади уязвима. Дробовик создаётся в `enemy-attack-system.js` как пять `shotgunPellet` с разными вертикальными углами.
- `enemy-renderer.js` рисует самостоятельный процедурный Canvas-спрайт с тяжёлым полевым доспехом, шлемом, респиратором/фильтрами, дробовиком и многослойным металлическим щитом. Визуальный поворот интерполируется отдельно от боевого направления; `effects-renderer.js`, `weapon-renderer.js` и `game.js` добавляют дульную вспышку, гильзу, искры, след рикошета и синтезированные звуковые сигналы.
- `building-interior-layout.js` единоразово распределяет windows/furniture/decor в координатах здания, резервируя интервалы статических препятствий и ранее размещённых объектов. `building-generation.js` прикладывает layout к blueprint; `building-renderer.js` использует те же anchor-координаты, чтобы визуальная расстановка совпадала с проверяемой.
- `validateInteriorLayout()` проверяет room bounds, взаимные пересечения и конфликты с дверями, сундуками, лестницей, верхней площадкой, стремянкой, фиксированными койками, шкафом и окнами одноэтажного здания. Если свободного места нет, декоративный элемент не размещается.
- Регрессионные тесты Stage 4.6 находятся в `tests/shield-soldier-and-interior-layout.test.mjs`; полный набор — **137/137**.

## Stage 4.8 runtime additions

- `world-spawn-system.js` теперь управляет отдельным таймером случайных дорожных припасов, плотностью encounter/cover и короткими повторными попытками при блокировке spawn anchor. Таймер припасов локален системе и сбрасывается через `resetSpawning()` на старте забега.
- `combat-hitboxes.js` вычисляет turret critical zone от текущего pivot/aim/bob/recoil оптики; renderer и collision share одну world-space pose.
- `enemy-lifecycle.js` отделяет off-screen retention от немедленного удаления: враги зданий удерживаются, пока игрок находится в том же помещении/на этаже, затем получают отдельный grace period.
- `player-controller.js` и `building-update-system.js` удерживают X игрока внутри горизонтального viewport во время подъёма и движения по ступеням.
- `world-generation.js` регистрирует `shell_crater`; его графическая геометрия находится в `environment-renderer.js`, а физический урон остаётся в общей `environment-collision-system.js`.
- `enemy-renderer.js` рисует разные визуальные профили Wehrmacht weapons, `uber-mutant-renderer.js` — обновлённую голову, `effects-renderer.js` — слоистый туман и атмосферные частицы.

## Stage 4.9 runtime additions

- `enemy-attack-system.js` задаёт четыре независимых варианта ближней атаки Hunter; `enemy-attack-runtime.js` ведёт собственные таймеры замаха/удара/восстановления и создаёт события урона/эффектов. Тип `13` (`sniffer`) подключён через `game-config.js`, `enemy-spawn.js`, `enemy-update-system.js`, `enemy-renderer.js` и `enemy-rewards.js`.
- `updateSniffer()` использует фазы преследования, wind-up, claw strike и recovery. Удары различаются: `rake` наносит быстрый боковой урон, `lungeClaw` добавляет резкий бросок/отдачу. Проверка перехода таймера через ноль выполняется до потери факта wind-up, поэтому крупный fixed-step не пропускает сам удар. Носитель динамита детонирует при смерти через callback из `game.js`; отдельные FX kinds рисуются `effects-renderer.js`.
- `world-spawn-system.js` снижает вероятность cover до 0.45, сохраняя короткие retry при блокировке точки и независимый таймер припасов.
- `fortress_lift` добавлен в geometry/spawn/render/collision/update цепочку как вертикальная движущаяся платформа увеличенного размера. Обновление платформы переносит стоящего игрока; прыжок снимает attachment.
- `enemy-renderer.js` разводит silhouette light/heavy turret на открытый tripod и закрытый reinforced casemate; slot identity и attack runtime остаются прежними.
- `building-generation.js` знает archetype `6` (`black_sun_keep`): девять комнат на трёх уровнях, двери и stair links для каждого перехода; `building-population.js` задаёт фиксированный гарнизон из семи сущностей с одной light turret и одним mutant. `building-renderer.js` рисует орган, портрет и зеркало, а `building-interior-layout.js` резервирует их позиции вместе с остальным интерьером.
- `gold_crown` — отдельный pickup kind: он поддержан loot table, pickup handling, Canvas renderer и `WolfGame.spawnPickup/list/help`.
- `hud-system.js` распознаёт третий этаж. `enemy-targeting-system.js` берёт межэтажный шаг из `BUILDING_FLOOR_SPACING` вместо локальной константы. Тесты геометрии охватывают архетипы `0..6`.
- `index.html` и `styles.css` содержат обновлённый брифинг и адаптивные карточки функций; `README.md` и единый `CHANGELOG.md` описывают Stage 4.9 и текущие console aliases.


### Stage 4.10 integration notes

- `clampEnemyToBuildingFloor` keeps `floorIndex` and `floorY` aligned across every storey; stair interpolation switches the logical floor at its midpoint. This prevents the Black Sun Keep's top-floor defenders from being snapped down to floor 2.
- `strasser_portrait` is a procedural Canvas prop in gothic layouts.
- `gold_black_sun` is integrated with the pickup renderer, score/notice handler, chest loot, building treasure rolls and `WolfGame.spawnPickup`.
- `clockwork_lift` follows the same moving-platform lifecycle as the existing lifts, including world animation, player carry, landing, collision exclusions, and `WolfGame.spawnObstacle`.
- All alerted human infantry archetypes share the building-door navigation route and door-open action.


### Stage 4.11 integration notes

- `enemy-renderer.js` draws the Sniffer's low human-derived quadrupedal sprite; `world-renderer-systems.js` exposes `drawSnifferShadow`, which builds four soft radial lobes for torso, hands and feet, and `world-renderer.js` draws the dedicated shadow pass.
- `building-renderer.js` centralizes interior decoration bounds in `getInteriorDecorBounds`: 24 px below the ceiling and 12 px above the floor. Each interior decor pass is clipped to those bounds; tall decorations are positioned against `safeTop`. The Strasse portrait uses a local 0.58 transform and restores the Canvas state before drawing the next prop.
- `ss-squad-system.js` assigns deterministic commander-suppressor/flanker/support roles. `enemy-update-system.js` owns the 8-second wind-up and launch; `enemy-projectile-system.js` owns the anti-armour grenade trajectory, target-cover destruction, blast FX and player damage. `enemy-renderer.js` displays the attack tell.
- `hud-system.js` has a rocket-specific Panzerfaust label and shows `НЕТ РАКЕТ` at zero. `enemy-renderer.js` bridges the Shield soldier's pelvis and thigh plates.
- `index.html` exposes the exact document title `Escape from Castle Wolfenstein`; `index.html`, `js/game.js` and `styles.css` provide matching static/dynamic menu layout and control instructions.
- `tests/stage411-polish-and-ss-tactics.test.mjs` covers rocket HUD, SS grenade timing/damage, squad roles, Sniffer renderer/shadow, interior roof margin/Canvas transform and Shield soldier leg/torso continuity.


## Stage 4.16 — Tesla rendering, random weapon drops and ammo belt

- `weapon-renderer.js` has a complete muzzle-flash palette for weapon slot 6 (Tesla) and bounds/validity guards for the flash event.
- `environment-spawn.js` chooses every still-locked weapon from a weighted drop table; Tesla participates from the beginning at a low weight rather than using a guaranteed 1800 m unlock path.
- Generic supply roll probabilities allocate 34% to ordinary ammo and 2.5% to `ammo_belt`. `pickup-system.js` applies the ammo refill twice for the belt; `environment-renderer.js` draws a dedicated belt silhouette.
- Developer pickup allowlists and public `WolfGame.list()`/`help()` expose `ammo_belt`.

## Stage 4.15 — Combat score streaks and world corrections

- `building-generation.js` expands the validated archetype registry to IDs `0..8`. `tesla_lab` is a separate single-storey blueprint with its own rooms, ground-floor exterior doors, chest anchor and electrical decor. `building-population.js` includes IDs 2/5/7/8 in the shared three-guard single-storey rules and guarantees one mutant. `building-renderer.js` owns the laboratory's roof coils, insulated windows and capacitor banks.
- `validateBuildingBlueprint()` continues to reject every `outer` door whose `floor !== 0`; regression coverage iterates over all ten archetypes and explicitly checks the third-floor Citadel doors.
- `environment-spawn.js` creates grouped `vertical_platform` staircases with stable shared IDs and linked loot. `world-spawn-system.js` skips lift animation for staircase treads so their step heights remain fixed.
- `no-damage-kill-streak.js` counts enemy kills since the last actually applied player damage and exposes the current multiplier. `enemy-rewards.js` applies the multiplier to the enemy score reward; the damage callback in `game.js` resets the streak only when damage is actually applied. Threshold sequence: 3/5/10/15/20/25 kills => ×1.05/×1.10/×1.15/×1.20/×1.25/×1.30, then +0.05 every five kills.
- `melee-targeting.js` rejects a melee target if the body/floor checks fail or any of three horizontal strike segments is blocked by the world collision system. This includes closed building doors; an open door removes that obstruction.
- `environment-spawn.js` selects all still-locked weapons from the weighted random drop pool; Tesla is included with a low rarity weight and no distance threshold.
- `enemy-attack-runtime.js` keeps the Sniffer in a `charge`/`stalk` quadruped gait while pursuing and transitions to `windup`/`recover` for its crouched attack. `enemy-renderer.js` uses a compressed run silhouette, animated fore/hind limbs, low body bob and a separate wind-up tell.
- `environment-renderer.js` draws each gold reward as an individual artifact silhouette without a square tile. `uber-mutant-renderer.js` raises contrast on the swept-back hair crest while retaining the classic broad face, brown military clothing and chest rotary gun.
- Regression coverage is grouped in `tests/stage415-world-combat-and-rewards.test.mjs`; all relevant gameplay modules continue to be assembled from the `game.js` composition root.

## Stage 4.14 — Вертикальная добыча, поведение Нюхача и прогрессия

- `environment-spawn.js` присваивает верхним платформам стабильный `platformId` и создаёт привязанный pickup: обычные боеприпасы либо редкие золотые реликвии. `world-spawn-system.js` сохраняет вертикальный offset добычи при движении `fortress_lift`/`clockwork_lift`; при удалении/сборе pickup проходит обычный lifecycle. Для части `gothic_step` генерируется `bypass_route`, которая обрабатывается как отдельная наклонная геометрия обхода. `building-update-system.js` сообщает о реальном приземлении на платформу и пересечении обхода через callbacks.
- `enemy-attack-runtime.js` ведёт Нюхача через фазы `charge`/`stalk`, `windup`, `rake`/`lungeClaw` и `recovery`. В фазе преследования он ускоренно движется к игроку на четвереньках; подготовка выбирается по общей конфигурации `SNIFFER_ATTACK_WINDUP`. Во время wind-up логика понижает позу корпуса, а `enemy-renderer.js` рисует согнутый каркас, движение конечностей и тот же временной индикатор, используя те же значения задержки.
- `combat-hitboxes.js` строит верхний критический прямоугольник light/heavy turret на уровне ствольной коробки/оптики, а не только узкого центра прицела. Смещение учитывает поворот, отдачу и покачивание; верхняя зона классифицируется до основного hitbox корпуса, чтобы перекрывающиеся пиксели давали headshot.
- `progression-system.js` хранит 10 достижений и максимальную достигнутую дистанцию под отдельным ключом `localStorage`. Действия headshot, убийство Нюхача/Убермутанта, подбор редкой реликвии и посадка на верхнюю платформу передаются через callbacks из combat, enemy rewards, pickup и building update. Дистанционные пороги 500/1000/1500/2500/4000 м выдаются один раз за забег и включают score + ресурсную награду. Система допускает недоступное/заполненное browser storage без падения игрового цикла.
- `record-system.js` по-прежнему хранит локальный top-10 и лучший результат отдельно от достижений. `game.js` объединяет оба store и добавляет экран `records` к главному overlay router: список забегов, дата, очки, дистанция, статус достижений и подсказка к ближайшему рубежу. Стартовое меню открывает этот экран и предоставляет возврат без сброса профиля.
- `environment-renderer.js` отображает ammo pickup как армейский ящик с несколькими латунными патронами и контрастной маркировкой `AMMO`. README содержит полный перечень игровых механик и актуальное управление; `CHANGELOG.md` фиксирует Stage 4.14.
- Регрессионные проверки Stage 4.14 находятся в `tests/stage414-progression-sniffer-turret.test.mjs`; проверки прежнего таймера/базового поведения Нюхача дополнены в `tests/stage49-expansion.test.mjs`, проверки платформ — в `tests/stage412-enemy-visuals-and-castlevania-step.test.mjs`.

## Stage 4.4.0 — diagnostics, replay metadata and presentation

- `performance-profiler.js` now retains up to 24 slow-frame snapshots (24 ms default) with frame/update/render timings and entity counts. `game-runtime.js` attaches the per-frame snapshot; `developer-console.js` exposes `WolfGame.setDevHud`, `setSlowFrameThreshold`, `getPerformanceStats` and profile toggles.
- `world-collision.js` tracks detailed object checks; the dev HUD displays the cumulative count alongside active entity totals.
- `event-journal.js` is a bounded, immutable event log. It records seed/time/sequence and accepts gameplay events. Enemy spawn, player shots, damage and floor transitions are emitted by their owning systems. The journal is run history, not a full input replay; full deterministic replay still requires command/input recording.
- `cover-system.js` exports `isCoverFlankLocked`; player peek is suppressed while an active enemy maneuver crosses the same cover lane. Existing flank path collision checks remain authoritative.
- `enemy-update-system.js` performs a post-navigation world-segment collision check so a closed door cannot be crossed by an attack/pursuit displacement.
- `dog-perception.js` attenuates vertical sound distance less aggressively and expands floor tolerance, allowing dogs to investigate gunfire/impacts above their head while preserving wall attenuation.
- `enemy-renderer.js` adds a waist/hip bridge to human infantry, broadens Grenadier greaves, shifts its exposed arm coloration toward flesh, removes Hunter arm plates/cuffs, and keeps the War Dog ear geometry unchanged.
- `building-renderer.js` adds clipped local pools of light for interior lamps/torches. `world-renderer-systems.js` moves distant mountain/fortress silhouettes into the dynamic parallax pass and adds drifting smoke and layered searchlight beams. Rare weapon pickups receive a restrained pulse glow.
- README is now an operator guide; historical release notes live only in the Russian CHANGELOG.


## Stage 4.9 — независимые графы World / Combat / AI

- `world-system-graph.js` владеет геометрией/генерацией мира, зданиями, окнами, дверями, лестницами, окружением, спавном и world collision.
- `combat-system-graph.js` владеет боевыми снарядами, уроном, взрывами, разрушением укрытий, наградами и боевыми эффектами.
- `ai-system-graph.js` владеет perception, enemy decision/navigation orchestration, семейными контроллерами, собаками и командным поведением.
- `game-system-graph.js` — композиционный корень. Он создаёт World, затем передаёт его сервисы Combat, затем передаёт World/Combat callbacks в AI. Графы не импортируют друг друга напрямую; зависимости передаются через параметры фабрик.
- `game.js` остаётся browser coordinator: Canvas/DOM, ввод, звук, HUD и lifecycle. Новые доменные системы следует подключать через graph factories, а не импортировать/создавать внутри browser coordinator.
- Наружный вход использует точную ссылку `blockedOuterDoor` в запечатанном `gameState`; взаимодействие открывает именно дверь, остановившую фасадный scroll.


## R25 presentation module

`js/modules/ui/comic-intro.js` owns the six-panel one-time intro overlay. It is isolated from simulation state; replay is registered through the existing developer-console namespace as `WolfGame.showIntro()` and appears in `WolfGame.help()`. Its image is a compressed local WebP in `assets/story/`; it does not allocate a canvas or enter the per-frame render loop.


## R26 player rendering boundaries

`js/modules/player/player-renderer.js` remains the coordinator for selecting the live player pose. Sprite-only composition is delegated to `js/modules/player/rendering/player-sprite-compositor.js`; it draws the belt-aligned upper armed pose and the live lower locomotion frame from the same full atlas, then invokes the weapon layer once. Canvas mode never enters that compositor and retains the procedural model. The climb-frame generator removes the ladder baked into the character art, leaving the level geometry as the only ladder.


## R37 runtime additions (4.22.0)

- `player-sprite-atlas.js` serves the 42-frame weapon-neutral body atlas and stable floor anchors.
- `player-sprite-compositor.js` composes lower locomotion frames with the weapon-ready upper body, the independent weapon sprite, and two rotated hand patches.
- `weapon-sprite-atlas.js` stores per-weapon alpha bounds, Canvas visible bounds, primary/support grip coordinates and X/Y calibration. `weapon-renderer.js` applies per-model sprite details and returns grip-transform metadata for the hand overlay.
- `player-death-sequence.js` owns `PLAYER_DEATH_PRESENTATION_DURATION = 3.5`; `player-damage-controller.js` switches lethal explosive hits to an immediate ash effect. `wolfenstein-retro-hud.js` displays the maximum injury portrait while dead.
- `enemy-attack-runtime.js` provides `updateGeist` through `supernatural-family-controller.js`; `geist-attack-controller.js` owns wind-up/strike/recover, while `enemy-update-movement-stage.js` owns directional lunge motion and collision-checked impact through the shared damage path.


## R38 state-boundary clarification

The game-state facade is intentionally sealed. Story systems must not append incidental fields to it. Alert phase is authoritative in CampaignSave/StoryChapterDirector and is passed as callback data; it is not mirrored into an undeclared `game.storyAlertState` property. The previous transient `storyEmergencyLighting` and `storyCinematicActive` flags were unused outside their writers and have been removed.

The render/collision state that is read across systems is declared explicitly in `createGameState`: `storyRiverState` (environment collision and river visuals), `cinematicCamera` (world camera composition), and `cinematicFolder` (handoff prop rendering). These are optional schema fields with stable null defaults, included in snapshot output.

The Totenkopf `rocket-command` building is a Story-authored render role on the existing command-building archetype. Its `storyRocketSilo` descriptor is part of the building snapshot. The V2 obstacle keeps the persistent objective/destruction identity but opts out of independent world rendering; the launch-hall building renderer draws the V2 inside the vertical shaft.


## R42 browser startup contract (runtime 4.29.0)

`index.html` includes two deferred module scripts in document order: `js/game.js` first, then `js/game-bootstrap.js`. `game.js` is the sole composition root and registers `window.bootstrapWolfGame`; the thin bootstrap waits for `DOMContentLoaded` and invokes that registration. The bootstrap does not import `game.js`, preserving the enforced import boundary in `scripts/check-imports.mjs`. It guards duplicate startup and surfaces synchronous/async startup failures in a visible `#bootFailure` panel.

Story Scribe type 14 is a boss-managed actor. It is rendered through the enemy renderer and shares the normal projectile/damage pipeline, but is deliberately skipped by the procedural `EnemyUpdateSystem` loop because it is not part of the fourteen-entry standard `enemyTypes` array. The Scribe encounter controller owns its timed spells, shields, phase shift, teleports, and arena state.


## R42 boot contract and Scribe bridge scene dependency

The document loads `game.js` as the composition root before `game-bootstrap.js`. `game.js` registers `window.bootstrapWolfGame`; the thin bootstrap consumes that function, reports startup failures visibly, and does not import the composition root (the import checker intentionally forbids that dependency direction).

Story gameplay runtime constructs the Scribe bridge boss controller at initialization. The river subsystem must expose `getBridgeScene()` as a stable query API; it returns the active bridge/alternate deck, its platform Y, bridge progress, and confirmed river-crossing state. This API was absent in the supplied R41 source and caused runtime construction to fail before the menu could start a game. It is now provided and integration-tested.

Scribe is type 14 and is a story-boss-managed actor. It is excluded from the procedural enemy update loop to avoid indexing the 0–13 ordinary enemy type table. It continues to use the common projectile/damage/progression paths and its dedicated boss controller.


## R43 launch transaction and UI navigation (runtime 4.30.0)

### Launch order and failure boundary

The page still has one module composition root: `index.html` loads `js/game.js` before the thin `js/game-bootstrap.js`; `game.js` registers `window.bootstrapWolfGame`. Bootstrap validates the returned runtime (game loop, lifecycle and menu controller), records its step on the document root, and reports synchronous exceptions, rejected promises and failed resources. Once the runtime exists, errors are routed to the menu controller's diagnostic view. The diagnostic view presents a stage, a short user-facing explanation and a technical cause, with retry and main-menu actions.

`MenuController.startGame()` is now a guarded transaction: reject a duplicate/live start; optionally reset only for an explicit new campaign; select the mode; ask `GameLifecycle.startNewGame()` to reset the run; restore Story checkpoint through `beforeTransition`; then commit the state transition to `playing`; ensure audio; draw the first frame; and only then hide the menu. A failed reset, restore, state transition or first draw is caught. If the state had reached `playing`, the error path pauses and returns the lifecycle to `start`, while retaining the diagnostic screen. Audio autoplay errors are logged but do not invalidate an otherwise successful gameplay transition.

`GameLifecycle` now rejects calls while another start is in progress, while disposed, and while already in `playing`; `beforeTransition` runs before the `playing` state becomes visible. This prevents a second menu click from resetting a live session and ensures checkpoint failures do not leave a half-started Story run.

### Campaign save semantics

`CampaignSave` uses `perimeter-approach` as a clean initial checkpoint sentinel. That value alone is not evidence that a player has started or saved a campaign. `hasCampaignProgress()` checks meaningful checkpoint state, snapshots, objective completion and Story facts, and is shared by the menu's Continue availability and launch validation. A clean New Campaign can therefore begin without an old checkpoint. A saved campaign whose required checkpoint cannot be restored aborts before `playing` rather than silently starting from the default world. The global progression store and existing achievement IDs remain untouched; loading does not clear or re-award unlocked achievements.

### One archive and explicit return context

The one `MenuController` owns the `mainMenu`, `pauseMenu` and `achievementArchive` presentation states; `archiveReturnState` records the origin explicitly. Both entry points render the same archive component and consume the existing progression and record stores. Achievement filter and personal-record sections are local view state, not new persistence layers. A main-menu archive exposes only the main-menu return action. A pause archive exposes `В ПАУЗУ` and `ПРОДОЛЖИТЬ ИГРУ`.

When the archive is opened from pause, the existing input command bus is locked and held keys are released. Returning to pause unlocks inputs but leaves the lifecycle `paused`. Direct Continue unlocks input, calls the existing lifecycle `resume()` exactly once, restores audio and hides the overlay; it does not recreate the run or level. `togglePause()` ignores Escape while the archive overlay is active, preventing an accidental unpause behind the archive. No second simulation loop, pause service, progression store, CampaignSave or navigation controller is created. The game loop remains the original runtime loop; world simulation advances only while state is `playing`.

### Audio and responsive layout

AudioManager pauses music and suspends the shared WebAudio context; resume restores the prior music state and context. The archive is a fixed full-viewport overlay with its own scroll regions. Desktop uses a profile sidebar and central archive pane; tablet/mobile collapses the sidebar into a compact header and stacks achievement cards. CSS handles narrow widths, short landscape viewports, safe-area insets, independent archive scrolling and minimum touch target dimensions.


## R44 browser launch root cause, menu UI and soundtrack (runtime 4.31.0)

### Why the game appeared not to start

The click path was reaching the lifecycle correctly. `MenuController.startGame()` committed the transition to `playing`, the original game loop rendered frames, and the pause/game state changed. The failure was in the final visual handoff: the early `#overlay.hidden { display:none }` selector was later overridden by `#overlay.pcMenuOverlay { display:flex }` with equal specificity. The controller added `hidden` but left the `pcMenuOverlay` class, so the main menu stayed on screen above an already-running world. This produced the reported symptom without a JavaScript exception or console error.

R44 adds a later, more specific hidden-state rule with `display:none !important`, removes both menu/archive presentation classes as part of the successful handoff, and checks `getComputedStyle(overlay).display` before considering the transition complete. A failed visual handoff is routed to the existing startup diagnostic screen. The intro comic is no longer automatically shown on first boot and therefore cannot intercept the first menu interaction.

### Additional runtime defects

- `getStoryStatus()` traverses the Story sawmill subsystem. That subsystem did not expose the `getSnapshot()` method expected by the status API. R44 adds a stable read-only snapshot on the existing sawmill system; it does not create another Story state store.
- The achievement list node was cached before `panel.innerHTML` created the archive's markup. The cached reference was therefore `null`, leaving an empty list with no exception. `renderAchievementList()` now resolves the current node after markup insertion.
- The portrait viewport controller rotated the whole shell even when main menu/archive UI was active. R44 keeps these UI states upright and applies the gameplay rotation only outside the menu/archive presentation states.
- On mobile, the intro replay button was placed in a desktop-only footer, and a narrow-screen comic footer could clip its return button. These controls are now in the visible menu tool rail and the mobile transcript/return action have their own scrolling and width constraints.

### Navigation and menus

The existing `MenuController` remains the single navigation owner. Controls opens the keyboard layout panel; Help opens a separate field-manual dialog. The intro replay is a distinct action. The existing pause-origin archive remains the shared archive component and keeps its explicit return context. No second menu, progression store, CampaignSave, pause system or simulation loop is added.

### Story inspection and testing surface

The existing `WolfGame` developer API now includes `getPlayerSnapshot()` as a read-only projection of player position, floor, health, world speed/offset, distance and facing. This permits browser QA to verify actual movement without reaching into mutable runtime internals. `getStoryStatus()` uses the sawmill's stable read-only snapshot API.

### Original menu audio

`AudioManager` owns one additional menu music element that is distinct from the existing gameplay and battle music elements. `playMenuMusic()` pauses the other tracks and requests the menu loop; `ensureAudio()` stops/resets menu music and starts the game mix; mute/dispose covers all three tracks. Browser autoplay rejection is handled through the existing first-user-gesture fallback. The current supplied menu track is `assets/audio/main_menu_theme.mp3` and the runtime resolves it relative to `audio-manager.js`. The older `Perimeter_Blackout_Menu_Theme.mp3` asset is not present in the delivered tree and is not requested by the current runtime. `scripts/generate-menu-theme.py` is a historical generator path, not the source of the supplied R56 track.

### Preservation boundaries

The existing CampaignSave v5 schema and storage key are unchanged. The global progression store and achievement IDs are unchanged. The new snapshot functions are read-only; no new persistent data store was introduced. The screenshot and Playwright QA fixtures live only under `qa-screenshots/` and use an ephemeral browser profile.


## R45 mode ownership, sprite animation and platform drop-through (runtime 4.32.0)

- `MenuController.startGame` now commits the requested mode inside `GameLifecycle.startNewGame({ beforeTransition })`, after `RunSession.reset()` and before Story checkpoint restore. It asserts the live `game.mode` and invokes `onModeChanged` for immediate Story-only UI refresh.
- `StoryMissionPanel` remains the sole owner of the Story journal. The HUD toggle's authored flex display now has an explicit `[hidden]` override; Endless mode hides the journal and Story save badge.
- Blazkowicz retains one sprite atlas coordinate system (128×112, ground anchor 108). The walk flipbook now cycles four phases `[3,4,5,4]`; no per-animation render scale is introduced.
- Scribe sprite loading is owned by the existing `EnemyRenderer`; `drawScribeModel` uses the 4×4 atlas when ready and keeps the existing Canvas implementation as a fallback. No second enemy store or renderer is created.
- Platform drop-through is a player movement state (`dropThroughTimer`), not a new physics subsystem. Down+Space clears support IDs and suppresses platform/bypass reattachment during the initial fall.
- Ubermutant's canonical archetype HP is 40.


## R46 — Endless Scribe spawn and player sprite pose integrity

- The Endless debug Scribe path calls the existing Scribe boss factory immediately. The optional pre-battle supply crate is not a spawn prerequisite. `WolfGame.spawnScribe()` validates the live enemy collection before returning success. Story encounter activation remains on its original Story-only gate.
- Player movement render uses full-body atlas frames for walk/run. The previous upper-ready/lower-gait compositor remains available for non-locomotion action poses; walk/run bypass it so one frame owns the entire silhouette. Armed idle maps to the complete weapon-ready frame. Weapon placement accepts a per-motion pivot override without changing weapon inventory or state ownership.
- `storyRunline` is a single UI row owned by the existing Story mission panel controller; it composes the active save marker with one concise goals toggle. The full objective model remains in the same journal component.
- P08 suppressor rendering remains a presentation-only attachment controlled by `weapons[0].suppressed`; its mesh-like Canvas strokes/rectangles are placed relative to the barrel muzzle in weapon-cell coordinates.


## R47 Stage 1 — reset-safe encounters and enemy combat

- `RunSession` accepts `resetRuntimeSystems` and calls their `resetForRun()` hook before replacing world collections. The Story gameplay runtime delegates to the Scribe boss controller, which clears its closure-owned actor, encounter flags, player lock, phase state, boss-owned projectiles, and temporary supplies. This closes the orphan-actor lifecycle hole: clearing `game.enemies` alone was insufficient because the boss controller retained a private actor reference and continued to tick it.
- Tesla reflection visuals are always appended through the injected `game.visualFx` collection.
- Loper combat is a stateful wind-up → leap → close-range ground Tesla discharge → recovery loop. The leap target uses a bounded correction toward the current player position; it is not an unavoidable homing attack.
- Raised-platform drop-through is routed through the existing jump command when the player is grounded on a supported platform. A separate descent command is not required for this traversal.
- `low_stone_barricade` is a low solid world obstacle (96×36) in the procedural obstacle pool; the regular player jump arc clears it.
- Dog pounce uses a bounded lead based on the player horizontal velocity; existing scent/hearing/pack and safe obstacle-hop systems remain authoritative.

## R47 Stage 2 additions
- Scribe combat remains owned by `story/scribe-bridge-boss.js`; paired Shadow trails are ordinary enemy projectiles that become hazards in the shared enemy-projectile system.
- Black Sun presentation is driven by `player.blackSunPhaseActive` and drawn by the existing world renderer; the game-state object is not mutated with an ad-hoc property. Voice playback is routed through the existing AudioManager.
- Checkpoint capture preserves tagged authored campaign buildings even outside the camera-local snapshot window. Restore uses the existing Totenkopf base system to re-adopt or deterministically rebuild authored facilities when a legacy snapshot is incomplete.
- Story river trees and zone transitions remain presentation-only in the existing world renderer; collision geometry and CampaignSave ownership are unchanged.


## R48 — weapon feedback, jump action atlas, bayonet and environmental audio

- The existing `AudioManager` remains the only sound owner. `sfxShot(kind)` chooses per-weapon profiles; specialist heavy-weapon sounds remain separate. `sfxFootstep` and `sfxAmbient` are handed to the existing `EnvironmentAmbienceSystem` after manager destructuring to avoid temporal-dead-zone reads. Ambient events are sparse and update only while gameplay is active.
- Casings and metal sparks are records in the shared `game.visualFx` collection. Existing effect update/render systems handle motion, lifetime, scale/tint and cleanup. No new effect loop was created.
- Recoil stays as a transient player/weapon pose property. Reload pose stays in the weapon atlas row/state selector.
- Airborne Blazkowicz sprite frames now select full-body cells from the existing companion action atlas. `createPlayerSpriteAtlas` owns one loaded main atlas and one optional action atlas; it draws a complete action cell into the same 128×112 footprint. This avoids the earlier unrelated-cell and splice behavior.
- MP-43 bayonet state (`player.hasMp43Bayonet`) is owned by player state; pickup registration/collection is in the existing pickup system; spawning is scheduled by WorldSpawnSystem after MP-43 slot unlock; attack and damage are handled by existing PlayerActions. The damage multiplier is 1.25 versus the knife reference.
- HUD portrait is still rendered by `WolfensteinRetroHud`; reaction selection is a small cause-to-expression mapping in the existing damage/weapon input paths. Dog bite and Loper electric hits retain their cause labels through shared damage handling.
- `WolfGame.getPlayerSnapshot()` is a read-only debug projection. It now includes bayonet possession, melee animation state and portrait reaction for browser QA; no gameplay state is mutated by reading it.


## R49 Stage 1 — runtime hardening

- The Black Sun phase is player-owned (`blackSunPhaseActive` / `blackSunPhaseRemaining`); renderers read this state instead of writing `game.blackSunWorldActive`.
- The bayonet overlay now animates a brace/thrust/contact/recovery sequence; MP-43 bayonet damage is 3.
- `low_stone_barricade` replaces the ambiguous `jump_barrier` type.
- Building garrison retention checks the full player AABB against the facade and exterior threshold; building-sourced loot retains its `buildingId`.
- `surface-materials.js` is the canonical material property registry. It currently drives footsteps and player noise; friction, traces and material-specific destruction are incremental follow-ups.
- AudioSystem caps active short voices at 32 and allows priority-based eviction; footsteps use low priority.
- Developer HUD adds projectile TTL, collision-hit count, last damage cause, AI state counts and per-phase timing.
- Deterministic replay helper, SHA-256 asset manifest validation and configured atlas-grid/alpha validation were added.


### Mobile touch layout (4.76.0)
`js/modules/input/touch-layout-editor.js` owns the editable presentation layout and versioned `localStorage` persistence (`wolfenstein.touch-layout`). `js/modules/input/touch-input.js` remains the owner of the left movement stick and action buttons, with independent Pointer Event IDs and held-source cleanup. The old right aim stick is hidden: `js/modules/input/mouse-input.js` also handles touch pointers on the gameplay canvas, setting the aim point and firing on `pointerdown`; pointer capture keeps aim tracking active while the finger is dragged. A touch press on the world is therefore aim + one shot, and a new press fires again.

The viewport controller does not rotate the DOM shell. Coarse-pointer devices in portrait receive the full-screen `#orientationGate`; landscape uses the native viewport. The action pad becomes a transparent full-screen anchor, with individual controls positioned from the persisted normalized coordinates. The left stick remains in the lower-left and pause is pinned to the upper-left. The separate aim zone is hidden to keep the middle/right playfield open. On mobile, the classic HUD is a centered, narrow, 58 px strip showing only score, face, health, ammo, grenades and weapon; secondary values are hidden so the road and enemy lanes remain visible. `mobileTouchGuide` is shown on both the static/dynamic main menu and the pause panel. Layout values are clamped to normalized screen coordinates and re-applied on resize/orientation changes.

### Castle background compositing (4.76.0)
`world-renderer-systems.js` uses `drawCastleBackgroundLandmark()` for both Story and Endless. It clips the castle sprite/procedural landmark and its side supports to the background region ending eight pixels above `GROUND`. This leaves the grass lip and the full road surface as later foreground layers rather than allowing the lower sprite footing to paint over them.

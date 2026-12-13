# Changelog

## R65 — persistent story world, campaign restore, location transitions and river bridge · runtime 4.58.0

- Story-authored buildings, scenery, objectives, bridge/sawmill pieces, documents and boss set-pieces are now explicitly persistent across procedural searchlight-route cleanup, camera-distance retirement and checkpoint snapshot filtering. Ordinary scenery still uses a wider off-screen grace window before cleanup.
- The six-panel Russian prologue now opens on the first Story Mode start only. It remains absent from the initial main menu, pauses the new run while visible, resumes gameplay on dismissal and remains manually accessible from the menu/API.
- Added a smooth 1.8-second crossfade between the perimeter, river valley and sawmill backdrops. The castle stays anchored at its established lower-left skyline position while easing down in scale as the campaign progresses.
- Rebuilt the river bridge span to fit the 1280 px world view, clarified its abutments, girders, braces, deck plates and railings, and aligned the visible deck plane with its collision surface. Older serialized bridge layouts are normalized when adopted.
- Campaign restore now accepts snapshot-less 2,000 m autosave metadata, restores its distance/floor/player position and advances stale phase metadata without rewinding committed story facts or overwriting the semantic checkpoint. Campaign storage retries in a compact form when an optional world snapshot exceeds the localStorage quota.
- Added regression tests for story set-piece retention, route cleanup, story snapshot inclusion, quota fallback, snapshot-less campaign continuation, one-time comic playback, castle recession and bridge geometry. `npm run check` passed: 893/893 tests; 208 JavaScript files syntax-checked; 206 runtime modules loaded with relative imports resolved and no cycles; 17 local resource references resolved; 36 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R64 — player scale and weapon grip correction, persistent archive, Wolfenstein vertical set-pieces · runtime 4.57.0

- Increased Blazkowicz's complete Canvas/Sprite render rig by exactly 5% around the boot baseline. The generated full-body atlas remains at its canonical source scale (0.50); the visible player silhouette now measures about 90 px, matching the standard soldier's 91 px gameplay height without inflating the hitbox.
- Reduced the held Luger sprite bounds to 24×14.5 px and moved its source grip anchor to the centre of the wooden handle. Canvas mode now shares one `canvasPistol` rig for gun origin/scale, wrist endpoints and drawn palms; trigger and support hands resolve to the same coordinates as their arms rather than independently guessed offsets.
- Made the opened Black Sun archive and its uncollected documents persistent across camera culling and floor transitions. `secret-archive-state.js` owns the reward anchor, recreation, deduplication and retention policy; the folder is re-anchored to its building/floor and is released only after collection.
- Added `iron_bunker_pylon`, a tall reinforced-concrete bunker obstruction with full actor/projectile/sight blocking, and `armoured_lift_platform`, a moving riveted cargo lift with guide rails, chains and a warning beacon. Both use the shared world geometry/platform registries and have dedicated Wolfenstein-style rendering.
- Centralized platform type membership in `world-generation.js` and consumed it in collision, landing, pickup carrying, player traversal and enemy flank/navigation rules. Replaced overlapping procedural spawn thresholds with exclusive probability bands; this fixes rare lift/step encounter branches that could previously be shadowed by earlier `roll < threshold` checks.
- Added regression coverage for pistol hand alignment, player/enemy relative height, archive persistence/recreation/deduplication, the two new vertical set-pieces, platform registration and non-overlapping spawn bands. Documentation remains consolidated in README, ARCHITECTURE and this changelog; no per-release QA/audit documents were added.
- `npm run check` passed: 886/886 tests; 207 JavaScript files syntax-checked; 205 runtime modules loaded with relative imports resolved and no cycles; 17 local resource references resolved; 36 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R63 — refined player rig, MG 42 emplacement, weapon attachments and audio · runtime 4.56.0

- Switched the in-game overture to `assets/audio/overture.mp3` and removed the obsolete `Black_Sun_Citadel_Siege_Overture.mp3` duplicate.
- Increased Blazkowicz by another 10% relative to R62 and reduced the Luger display scale by 5%, preserving its hand pivot.
- Rebuilt the MG 42 emplacement as a timber-reinforced, sandbagged fighting bay with a proper gunner recess, receiver, barrel jacket, sights, belt, ammunition can and traversing support. The living operator now receives the same visible wind-up warning used by other enemies.
- Re-timed crouch-walking to a four-frame low gait; recalibrated the knife to the authored fist pose, the Luger suppressor to the muzzle axis, and the MP-43 bayonet to the weapon muzzle in Canvas and Sprite paths.
- Matched the Scribe's six voiced lines one-to-one with the six bundled WAVs. Kept documentation consolidated in README, ARCHITECTURE and this changelog; no separate QA/audit report files are added.
- `npm run check` passed: 879/879 tests; 206 JavaScript files; 204 runtime modules with resolved imports and no cycles; 17 local resource references; 36 manifest resources with matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R62 — living MG 42 operators, replacement gunners and portrait polish · runtime 4.55.0

- MG 42 emplacements now spawn a real Wehrmacht infantryman or SS soldier as a normal enemy actor. The operator has the standard enemy health, projectile hit detection, death, score and kill tracking; the emplacement remains a separate destructible world obstacle.
- When the operator is killed, the nest stops firing. A nearby living Wehrmacht infantryman or SS soldier (never a shield bearer) can occupy the seat; the replacement is bound to the nest, takes over the gun and resumes its six-round burst cycle after a short re-aim delay. If no eligible soldier is nearby, the gun remains unmanned and silent.
- Seated operators use a lowered/crouched render pose and remain attached to the emplacement as the world scrolls. Destroying the nest releases a surviving operator back to normal enemy AI.
- Increased the portrait's facial consistency with a final aligned eye/brow pass, smoothly interpolated blink/squint states and a dedicated closed-eye fatal expression. Earlier reaction layers remain for distinct gameplay emotions.
- Added R62 regression tests for real operator creation, replacement recruitment, faction restrictions and portrait eye/brow rendering. Full validation: 875/875 tests; 206 JS files; 204 runtime modules without cycles; 35 asset-manifest checksums; two animation atlases.

## R61 — Runtime 4.54.0

- Increased the complete Blazkowicz rig by 10% from R60 (0.825 → 0.9075) in Canvas and Sprite renderers; held weapons, hands and melee overlays remain in the same transformed rig.
- Fixed `WolfGame.spawnMG42Nest(offset)`: the developer command searches forward for the nearest valid placement in 24px increments, up to 960px, while the procedural obstacle spawner keeps its strict collision/spacing rules.
- Increased the classic HUD portrait cell by 10px on desktop/tablet, taking the width from the VISIBILITY column; compact mobile portrait widths are unchanged.
- Increased generated-light keep-out margins around doors and chests by 10px, and staggered interaction activation radii (light switches 58px, chests 72px, doors 78px) so nearby E-key targets are less likely to compete; authored gameplay anchors remain intact.
- Consolidated project history into this single changelog. README is now a game overview and documentation index; obsolete per-release changelog, audit, QA and implementation-status files are removed.

## Historical releases

## R57 — weapon render-mode separation, Blazkowicz atlas, MG 42 and run kill achievements · runtime 4.50.0

- Restored the procedural Canvas weapon models as the default Canvas path. The supplied Luger, knife and MP-40 PNGs are now used only by the explicit Sprite renderer; the knife image loader is Sprite-mode-only. The weapon atlas is lazy-loaded only after Sprite mode is selected, so Canvas mode makes no weapon-PNG requests.
- Rebuilt the Blazkowicz full-body player atlas with one source scale (`0.50`), a common ground anchor (`108`) and removal of detached sprite-sheet/grid marks. The bayonet attack uses a six-frame strike cycle. Sprite action selection now includes the mapped jump/landing, climb, pickup/reach, throw, hit and death poses; equipped-weapon atlas owns firearm fire/reload animation.
- Added the MG 42 nest obstacle with a sandbag/steel emplacement and seated Wehrmacht infantry or SS operator (never the shield bearer). It begins firing after six seconds, fires six rounds at 95 ms intervals, then repeats after a six-second cooldown. Five direct Luger hits destroy it; destruction awards 250 points and the `ТИШИНА НА ПЕРИМЕТРЕ` achievement.
- Added a per-run enemy kill counter to the live game state, HUD and game-over result. New runs reset the counter. The 100th uniquely claimed enemy death unlocks `Жуткий Билли`.
- Added R57 regression coverage for mode isolation, action frames, MG 42 timing/collision/destruction/spawn and run-kill reset/achievement behavior. Full release check: 855/855 tests; 206 JS files; 204 runtime modules without cycles; 17 local references; 36 checksums; two animation atlases.

## R56 — runtime bootstrap, menu audio, weapon sprites, reactive HUD and console API · runtime 4.49.0

- Fixed `ReferenceError: Cannot access 'segmentBlockedByPerception' before initialization`: the perception blocker binding now occurs after the system graph's `const` destructuring.
- Connected the main-menu track to the exact supplied filename `assets/audio/main_menu_theme.mp3`. The nonexistent historical `Perimeter_Blackout_Menu_Theme.mp3` URL is no longer requested; no asset rename was made.
- Added the original Luger P08, knife and MP-40 PNGs from the supplied sprite archive. Luger and MP-40 are used in Canvas and Sprite render paths; their alpha crops and rig dimensions preserve proportions and closely match the prior held-weapon size. The knife uses the shared combat-knife renderer.
- Added priority-aware HUD portrait reactions with three deterministic variants. New automatic reactions include confirmed spotted, headshot and incoming-projectile near miss, alongside the existing damage/weapon/pickup/explosion reactions.
- Added `WolfGame.getRuntimeSnapshot()`, `WolfGame.equipWeapon()`, `WolfGame.triggerPortraitReaction()` and `WolfGame.clearProjectiles()`, plus updated `list()` and `help()` output.
- Added eight R56 regression tests.

## R55 — acoustic masking, dynamic light perception and electric interior fixtures · runtime 4.47.0

- Added local ambient sound masking by running generators. Quiet player footsteps, door movement and small switch sounds lose localization strength near machinery; the model attenuates across floors/buildings and behind occlusion. Gunfire, explosions and glass break remain loud and are not masked.
- Applied the same acoustic masking to human guards and canine hearing. Player footsteps, doors, broken glass, light-switch clicks, broken lamps and power cuts remain distinct investigation stimuli, not exact visual target acquisition.
- Generator operation emits one start/operating cue rather than repeatedly resetting AI search; continuous generator noise is represented by the local masking field. Generator shutdown/power cut remains a strong, separate cue. Disabled circuits no longer provide a masking field.
- Connected light exposure to AI detection speed and Canvas light pools. Active fixtures brighten rooms; switched-off/broken fixtures and power-disabled buildings lose both their rendered glow and their stealth exposure contribution.
- Ordinary barracks, checkpoints, factories, bunkers and industrial buildings now use wall, ceiling and industrial electric lamps. Gothic chapel/crypt/Black Sun interiors retain their deliberate chandeliers/candelabra. Legacy `wall_torch` records remain readable but are no longer generated in ordinary layouts.
- Fixed a layout reservation bug that could place two generated lamps at the same coordinate. Wall/ceiling fixtures can sit above floor furniture, while doors, windows, stairs, ladders, chests and other fixtures remain protected from overlap.
- Added 14 R55 regression tests for acoustic propagation/masking, canine hearing, generator state transitions, light rendering and perception, and fixture archetypes. Full verification:

## R54 — Geist faction reactions, stealth lights, Tesla perception and projectile physics · runtime 4.46.0

- Fixed broken-window/stair traversal ownership: while `stairTravel` is active, stale `windowExitTransit` cannot reset the player's vertical position or floor.
- Added class-specific hostile reactions to Geist: rifle soldiers/SS units fire on him; Hunter, Sniffer, Looper and Ubermutant attack his actor; dogs retreat; the SS commander role raises a cooldown-gated alarm. Turrets and Geist are excluded from each other's target lists.
- Added up to two wall-torch/signal-lamp fixtures per floor where a room has safe layout space. E silently switches the closest light; projectiles break it. Fixture state now affects both the interior renderer and stealth exposure.
- Split AI/sound perception occlusion from physical collision. Tesla generators are transparent to AI sight/hearing but remain solid to actors and projectiles; same-building noise events are no longer discarded.
- Audited projectile physics: ballistic integration is frame-subdivision invariant; enemy projectile hit ordering resolves the nearest actor/player/world contact; grenades detonate on walls and acid/shadow-trail projectiles stop and leave hazards at the contact point. Cover durability and door collision paths remain active.
- Added 17 R54 regression tests. `npm run check`: **824/824 tests**, 201 JavaScript files, 199 runtime modules without cycles, 16 local resource references, 32 asset checksums and two animation atlases verified.
- Headless Chromium did not complete navigation in this container; browser visual/end-to-end QA is **not claimed** for R54.


## R53 — Geist faction combat, unified player sprites, true window apertures and campaign autosave · runtime 4.45.0

- Geist now acquires the nearest visible eligible enemy on the same floor, commits to that target through wind-up/strike, and applies enemy damage through the shared damage pipeline. Geist-caused deaths do not award player score, loot, kill streak progress or kill callbacks.
- Replaced split upper/lower Blazkowicz sprite composition with one full 128×112 atlas cell per pose. Weapon and same-pose hand overlays are drawn after the body in the same coordinate space.
- Anchored exterior-window objects and broken apertures to their owning building/floor after world movement. Broken panes punch a jagged transparent opening out of an offscreen facade bitmap via `destination-out`; visible frame fragments and shards remain around the passage.
- Added Story Campaign autosaves at each newly crossed 2,000 m milestone, including a world snapshot, distance, floor, player position and chapter phase. Continue selects the newest valid autosave/checkpoint snapshot. CampaignSave v5 and the existing storage key remain compatible.
- Added seven R53 regression tests. `npm run check`: **807/807 tests**, 199 JavaScript files, 197 runtime modules/no cycles, 16 local resource references, 32 asset checksums and two animation atlases verified.
- Chromium headless was available but did not complete navigation in this container; browser visual/end-to-end QA is therefore **not claimed** for R53.

## R52 — checkpoint recovery hardening · runtime 4.43.0

- Added strict structural validation for serialized campaign world snapshots before any live game-state mutation. Invalid player coordinates, malformed collections, invalid entity records, scalar containers or weapon collections are rejected atomically.
- Corrupt v1 checkpoint snapshots are cleared and rebuilt from durable chapter/checkpoint facts through the existing deterministic restore path. Re-activating the same checkpoint can now attach the rebuilt snapshot.
- Added regression tests for malformed collection types, invalid entity records, atomic restore rejection, legacy partial snapshot compatibility and checkpoint snapshot replacement.
- Updated live package, entry-point cache-busting, asset URLs, in-game build labels and replay metadata to 4.43.0.
- Verification: `npm run check` and Chromium Story/Endless boot/input smoke;

## R51 — supply, bayonet overlay and save backup · runtime 4.41.0

- Reduced MP-43 bayonet appearance to a 1% chance per roadside supply opportunity; removed the previous guaranteed timer drop.
- Removed duplicate arm/hand geometry from the bayonet overlay so the existing rig draws exactly two arms.
- Added a previous-generation campaign-save backup and recovery path for corrupted primary save data.
- Prevented oversized checkpoint snapshots from silently dropping all pickups and hazards; over-budget snapshots now fail safely after compaction of disposable roaming enemies.

## R50 Stage 2 — thrown weapons, tactical AI and conductive world · runtime 4.41.0

- Added speed/mass-scaled physical throws for all seven weapons (`X`). At max sprint speed every slot can kill a standard 5 HP SS soldier on a clean hit; Luger P08 reaches 5.424 damage. Thrown weapons recover as pickups with their original ammo/reserve. Added the one-time “ЛЕТЯЩИЙ АРСЕНАЛ” achievement for thrown-weapon kills.
- Resolved swept thrown-weapon collision ordering so walls block targets behind them and weapons/pickups stop at the impact point.
- Completed R49 Stage 2 material profiles, metal-conduction graph (distance/building/floor bounded, with insulation breaks), SS squad roles (suppression/flank/exit denial/support), floor-aware dog sound/scent perception and the Loper counter-window after electrical discharge or failed leap. Connected seeded replay recording/playback to actual input-bus held states, triggers and aim; live input is locked during playback.
- Expanded animation atlas validation to include alpha bounds, sole baseline/center and adjacent-frame bounds; replaced the Story map save marker with a classic floppy-disk icon. CampaignSave, records and achievement storage keys/schemas remain backward compatible.
- Verification: `npm run check` — **791/791 tests**, 199 JS files checked, 32 asset checksums match, two configured player atlases pass. Chromium smoke: Story and Endless launch, replay records real keyboard/aim input; 0 page/console errors and 0 failed local resource requests.



## R49 — materials, metal conduction, squad roles and replay · runtime 4.40.0

- Fixed the Scribe Black Sun crash on non-extensible game-state objects.
- Improved MP-43 bayonet sprite thrust animation; damage increased to 3.
- Renamed `jump_barrier` to `low_stone_barricade`.
- Prevented premature building-garrison retirement while any part of the player remains inside the building threshold; retained building-linked loot.
- Added canonical surface material profiles, low-priority footsteps and a 32-voice audio budget.
- Extended optional combat/performance telemetry.
- Added deterministic replay helper, asset manifest/checksum validation and player-atlas grid/alpha checks.
- Added regression tests for exterior window damage and traversal constraints.

## R48 — expressive combat, jump sprite and ambience · runtime 4.39.0

- Added weapon-specific ballistic shot profiles, shared brass casing FX with per-weapon tint/size/physics, recoil on the shared weapon rig, per-weapon reload atlas frames and metallic impact sparks/sound.
- Fixed Blazkowicz airborne pose selection: jump up/apex/down/landing now draw whole-body cells from the companion action atlas with a fixed 128×112 destination/floor anchor. Sprite background remains alpha-transparent; no body-part splice is used in jump poses.
- HUD portrait now distinguishes weapon switching, dog bite, electric/Loper hit and explosion in addition to existing fire/reload/melee/pickup/jump/damage reactions. Damage cause now reaches the common portrait router.
- Added MP-43 bayonet pickup. It becomes available after slot 3 is unlocked, can be collected once and gives the MP-43 a separate F/V close attack with dedicated animation/audio. Damage is 2.5 versus knife 2.0 (1.25×).
- Wired the existing room/material-aware ambience after AudioManager initialization; this removes a TDZ ordering bug and enables stone/wood/metal footfalls, quieter interior reflections, distant steps, machine hum, metal creaks and electrical crackle.
- Made missing pickup bob phases robust (`undefined` no longer causes `NaN` overlap coordinates); registered `mp43_bayonet` in the standard developer pickup API; extended read-only player snapshot for QA.
- Added 10 R48 regression tests; full `npm run check`: **773/773**. Loper/dog/physics focused regression subset: **62/62**. Chromium checked Story start, sprite jump, MP-43 and bayonet collection/attack, fire/reload and audio update path; console/page errors and failed requests 0. Native-origin storage persistence is not claimed due container navigation policy.
- Runtime/package/cache-busting updated to 4.39.0. CampaignSave, progression and achievement storage schemas unchanged.

## R47 — Stage 1: combat fixes, enemy AI foundation and movement · runtime 4.34.0

- Исправлен `ReferenceError: visualFx is not defined` при отражении Tesla-разряда от щита: эффект теперь записывается через `game.visualFx`.
- Исправлена очистка Книжника при перезапуске забега. RunSession вызывает `resetForRun()` у story runtime: контроллер сбрасывает собственную ссылку на босса, `fightActive`, фазовые таймеры, блокировку игрока, его снаряды, временные ящики и призывы. Это предотвращает невидимого «осиротевшего» босса, продолжающего атаковать после очистки `game.enemies`.
- Стартовое здоровье Бласковица увеличено с 2 до 3; максимум 5 не менялся.
- Спрыгивание с поддерживаемой платформы теперь выполняется обычной клавишей прыжка без обязательного приседания. Для обычной поверхности Space по-прежнему выполняет прыжок вверх.
- Добавлено новое препятствие `jump_barrier` (96×36): низкая разрушенная каменная преграда, которую можно перепрыгнуть стандартным прыжком. Оно добавлено в процедурный пул и имеет отдельную отрисовку.
- Расширен AI Лопера: предупреждение перед прыжком, прыжок с ограниченным наведением на позицию игрока, атака тесла-диском по земле, время восстановления и выразительная анимационная фаза прыжка/зарядки. Индикатор подготовки теперь отображается также для прыжка Лопера и ближних атак, которые ранее не попадали в общий фильтр.
- Улучшено поведение собак: прыжок на игрока теперь слегка упреждает движение цели, но ограничивает прогноз скорости, поэтому уклонение игрока может сорвать бросок. Существующие слух, запах, память цели, обход препятствий и координация стаи сохранены.
- Возвращены исторические флаги Германской Империи на замок: чёрно-бело-красный горизонтальный триколор без эмблем и дополнительных знаков.
- Исправлены устаревшие QA-ожидания для названия достижения, отсутствующего извлечённого каталога кадров и исторических флагов; добавлены R47 regression tests.
- Runtime/package/cache-busting обновлён до 4.34.0. Схемы CampaignSave, ID достижений и глобальное хранилище не менялись.

## R46 — Scribe Endless spawn, unified movement poses and P08 suppressor · runtime 4.33.0

- Исправлен Endless debug spawn Книжника: вызов `WolfGame.spawnScribe()` теперь немедленно создаёт живого type-14 босса через существующую систему, а не только арену и ящик, открытие которого ранее было обязательным условием появления. Ящик остаётся дополнительной наградой; API проверяет, что актёр включён в `game.enemies`.
- Строка `СТАРТ · ВНЕШНИЙ ПЕРИМЕТР` и кнопка `ЦЕЛИ` объединены в одну горизонтальную полосу без переноса. Полный текст текущей цели и список из 12 пунктов остаются в раскрываемом журнале. Ширина адаптирована для desktop и мобильного landscape shell.
- Устранена склейка Бласковица по верхней части бедра: walk/run рисуют целые кадры 128×112 без подстановки низа другого спрайта; idle при удерживаемом оружии использует цельную ready-позу. Для ходьбы и бега настроены отдельные hand pivot оружия. Единая ячейка и floor anchor сохранены.
- Глушитель Люгера перемещён с корпуса на дульную часть P08; цилиндрический металлический элемент с воротником, торцевой заглушкой, бликами и технологическими полосами приведён к одному виду в Sprite-atlas и Canvas режимах.
- Обновлены регрессионные тесты на немедленный спавн, цельную отрисовку, одну строку целей и позицию глушителя.
- Package/runtime/cache-busting: 4.33.0. CampaignSave, ключи достижений и рекордов не менялись.
- Проверка: `npm run check` — 754/754 теста; 191 JavaScript-файл, 189 runtime-модулей, 15 локальных ресурсов. Chromium walkthrough проверил Endless + spawnScribe, Story + journal, Sprite walk/idle, Luger suppressor renderer и viewport 430×932/390×844/360×800/768×1024. Прямой localhost navigation заблокирован политикой контейнера; интерактивный проход выполнен через локальную маршрутизацию реальных ресурсов и in-memory storage shim.

## R45 — режимы, анимация и sprite Bookman · runtime 4.32.0

- Исправлена причина появления Story задач в Endless: authored `display:inline-flex` перебивал нативный `hidden` на `storyMissionToggle`. Добавлен явный `[hidden] { display:none !important }`.
- Выбранный режим фиксируется после сброса RunSession и до checkpoint restore; добавлена проверка соответствия `game.mode` выбранному режиму и немедленное обновление Story-only UI.
- Walk цикл Бласковица расширен до четырёх фаз; для всех кадров сохранены единые размеры ячейки 128×112 и опорная линия пола y=108.
- Книжник переведён на sprite-first renderer: отдельный оригинальный 4×4 atlas (idle/walk/cast/hit/defeat), сохранён Canvas fallback при загрузке.
- Ubermutant усилен до 40 HP.
- Добавлен управляемый спуск с платформ S/↓ + Space с временной блокировкой повторного прилипания к поверхности.
- Достижения получили более тематические уникальные глифы; справка дополнена тактикой, оружием, сохранениями и вертикальным перемещением.
- Добавлен отдельный Story save badge с названиями контрольных точек, не дублирующий здание Ausgang.
- Package/runtime/cache-busting обновлены до 4.32.0. Существующие ID достижений и CampaignSave v5 не изменялись.

## R44 — browser launch fix, opening comic and main-menu soundtrack · runtime 4.31.0

- Подтверждена и воспроизведена в Chromium первопричина «игра запускается без ошибки, но остаётся под меню»: позднее правило `#overlay.pcMenuOverlay { display:flex }` имело ту же специфичность, что раннее `#overlay.hidden`, и визуально переопределяло скрытое состояние. Добавлен явный приоритет `display:none !important`; контроллер удаляет menu-классы, проверяет computed display и сообщает диагностическую ошибку, если оверлей не исчез.
- Вступительный комикс больше не перекрывает первый запуск автоматически. Его шесть реплик заменены на новые русские тексты; длинные реплики на узких экранах вынесены в независимую прокручиваемую расшифровку.
- Кнопки «Управление и клавиши» и «Открыть справку» теперь открывают разные интерфейсы: раскладку клавиш и отдельный диалог полевого руководства. Обе кнопки стали заметными и получили увеличенную сенсорную область; повтор комикса вынесен из скрытого футера.
- Исправлен Story API: `getStoryStatus()` обращался к отсутствующему `sawmill.getSnapshot()`. Добавлен read-only snapshot API системы лесопилки.
- Исправлен архив: список достижений запрашивался до вставки динамической разметки, поэтому карточки отсутствовали без ошибки. Теперь DOM-контейнер находится после создания разметки; в Chromium отображаются все 24 определения и фильтры.
- Исправлена ориентация viewport: общий поворот игрового shell больше не применяется к главному меню и архиву в портретной ориентации. Исправлены вертикальное переполнение мобильного меню и ширина кнопки выхода из комикса.
- Добавлена оригинальная зацикленная композиция **Perimeter Blackout Menu Theme** (75,8 с, stereo MP3 44,1 kHz/192 kbps), отдельная от фоновых треков боя и игрового процесса. Трек создан процедурным синтезом, без сэмплирования прикреплённой пользователем композиции.
- Добавлен read-only `WolfGame.getPlayerSnapshot()` для диагностики фактического состояния игрока (позиция, этаж, здоровье, world offset, дистанция и направление).
- Runtime/package version: `4.31.0`. CampaignSave v5, ключи локальных сохранений и внутренние ID достижений не переименовывались и не очищались.
- Проверка: `npm run check` — 744/744 теста; 190 JS-файлов, 188 runtime-модулей, относительные импорты разрешены, циклов нет, 14 ссылок на локальные ресурсы валидны. Реальный Chromium walkthrough проверил Endless, New Story, Continue с тестовым сохранением CampaignSave v5, управление игроком, паузу, общий архив, фильтры, личные рекорды, возвраты и мобильные размеры.

Краткая история выпусков. Полное описание игры, сюжета, механик, характеристик оружия, управления, таймингов, режимов и документации находится в `README.md`.

## R43 — launch lifecycle, full-screen operative archive and mobile UI · runtime 4.30.0

- Исправлены подтверждённые дефекты R42 в цепочке старта: чистое значение checkpoint больше не считается сохранённым прогрессом; продолжение доступно только при реальном состоянии кампании; восстановление Story checkpoint выполняется до `playing`; ошибка восстановления останавливает запуск и сохраняет меню видимым.
- `GameLifecycle` блокирует повторные старты и повторный reset уже идущего забега. Проверяется результат перехода, первый render выполняется до скрытия меню; синхронные ошибки, `unhandledrejection` и ошибки ресурсов выводятся через читаемую диагностическую панель с повтором/возвратом.
- Архив оперативника заменён единым полноэкранным разделом с профилем, достижениями, фильтрами и личными рекордами из существующих stores. Убрана техническая строка с названием checkpoint.
- Архив доступен из меню и паузы. Контекст возврата явный; в архиве из паузы блокируется игровой ввод, «В паузу» не возобновляет мир, «Продолжить игру» вызывает один `resume()` без перезапуска уровня; WebAudio переводится в pause/resume.
- Добавлены responsive-перестроения архива, safe-area и touch targets; cache-busting keys и package version обновлены до 4.30.0.
- Добавлены R43 regression tests; изменены устаревшие UI/version assertions. `npm run check`: 739 тестов, 0 ошибок. HTTP `GET /` возвращает 200; интерактивный браузерный walkthrough не подтверждён: локальный Chromium блокирует как HTTP, так и `file://` с `ERR_BLOCKED_BY_ADMINISTRATOR`.

## R42 — startup, Scribe, achievements and mobile UI · runtime 4.29.0

- Исправлен запуск: в `index.html` явно загружаются `game.js` и `game-bootstrap.js` в правильном порядке; bootstrap теперь показывает диагностическую панель при ошибке.
- Исправлена ещё одна блокирующая ошибка Story runtime: `story-river-system` теперь предоставляет `getBridgeScene()`, требуемый мостовым боссом/сценой.
- Книжник зарегистрирован как уникальный архетип босса, исключён из обычного enemy update lookup, имеет отдельную модель/хитбоксы и управляемую фазу боя.
- Добавлены `WolfGame.spawnScribe()` / `WolfGame.spawnBookman()` для Endless Mode и однократное глобальное достижение «РАЗРУШИТЕЛЬ ПОКРОВА» за убийство Книжника.
- Архив достижений встроен в главное меню, доступен из паузы с возвратом в паузу; фильтры и мобильные touch/scroll состояния проверяются тестами.
- Уточнён текст вступительного комикса и меню: Ричард Уэсли назван Агентом Один, описание папки сокращено для мобильного баллона, имя «Мёртвая голова» используется последовательно; убрана отдельная плашка «Операция „Внешний периметр“».
- Runtime/package/cache version обновлён до 4.29.0.
- `npm run check`: 729 тестов, 0 ошибок; браузерный walkthrough остаётся непроверенным из-за тайм-аута Chromium.

## R41 — Bookman / Scribe bridge boss · runtime 4.28.0

- Добавлена основа Книжника, Black Sun phase, Endless debug-spawn, боссовое состояние CampaignSave v5 и achievement hook.

## R40 — Campaign reset, bridge and sawmill · runtime 4.26.0

- Исправлен сброс objective ledger новой кампании.
- Поднят мост над водой и расширена лесопилка.
- Уточнены формулировки главы I и добавлены регрессионные проверки.

## R39 — video review and presentation · runtime 4.25.0

- Обновлены Story-биомы, сворачиваемый журнал миссии, PC-меню, фасады Totenkopf и сцена Кесслера.

## R38–R36 — maintenance and Chapter I polish · runtimes 4.23.0–4.21.0

- Исправления Story state facade и ракетной шахты; Sprite rig/weapon attachment, Geist attack, смерть и HUD; баланс собак и регрессионные проверки.

История релизов R30–R60 сохранена в этом едином журнале; архитектурные и механические детали вынесены в тематическую документацию.

## R47 Stage 2A / 2B — runtime 4.35.0
- Extended the Scribe's Black Sun phase with shielded energy absorption and an empowered paired Shadow volley that leaves five-second damaging ground traces.
- Added distinct Black Sun dimension rendering, portal/energy effects, percentage health display, and six generated synthetic German voice clips through the shared audio manager.
- Fixed checkpoint snapshots dropping distant authored Totenkopf buildings; added deterministic adoption/rebuild fallback for older partial snapshots.
- Replaced rounded bridge-forest blobs with layered spruce silhouettes and added a short atmospheric blend between Story backdrop zones.
- Kept CampaignSave v5 and snapshot v1 compatibility.

## R58 / 4.51.0 — Sprite attachment, HUD and Loper polish

- Recalibrated Luger and MP40 Sprite-mode grip anchors to the visible handle pixels; Canvas weapons remain unchanged.
- Restored the compact HUD portrait width at desktop/tablet and mobile breakpoints.
- Increased Blazkowicz Sprite-mode size uniformly by 8%, anchored at the feet.
- Added unique gear/skull achievement icons for the MG 42 nest and 100-kill run achievements.
- Limited Loper pursuit to 100 metres from spawn and stopped its attack/navigation after the limit.
- Reworked Loper Tesla charge visuals to keep short filaments attached to the generator disc.
- Added six R58 regression tests; full release checks pass.


## R60 / 4.53.0

- Reduced Blazkowicz's complete visual rig to 55% of the previous 1.5x scale in Canvas and Sprite modes; weapon and knife share the same transform.
- Smoothed crouch acceleration and deceleration.
- Added persistent lifetime enemy-kill statistics to the achievement archive.
- Added a jumpable 76x62 field barrier and raised MG 42 nest probability to 3%.
- Added WolfGame spawn commands for deterministic formations, seeded-random enemy sets, MG 42 nests, jump barriers and fuel barrels.
- Updated release/cache versions. The user-supplied combat_theme.mp3 remains an external local asset and must be present at assets/audio/combat_theme.mp3.

## R66 — Story set-piece reliability

- Kessler's first physical interaction now starts the meeting cutscene immediately; cinematic positioning tolerates stale sawmill actor anchors while retaining floor alignment.
- River crossing is now a 500 m authored bridge span (6,667+ world pixels), with water below the bank plane and broad stone-to-steel approach ramps.
- Scribe encounter is positioned in the playable opening section of the long bridge and arena bounds are local to the fight rather than spanning the full bridge.
- Four-tread vertical-platform staircases use a shorter run and gentler rise so the top tread is reachable with a normal jump.
- Castle landmark retains its established screen-space anchor.

# Escape from Castle Wolfenstein — Stage 4.17.0 / R32 (partial)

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


## Stage 4.15.0 — R29: targeted sprite, HUD, comic and Geist corrections

### R29 scope and release status

- Added seven per-weapon Sprite grip anchors and individual in-hand scales. The weapon-only atlas is positioned by its authored trigger/support grip instead of the former shared offset.
- Made the classic HUD portrait keep its blue iris palette across weapon pickup and radio/Tesla/grenade reactions. A death-state flag now wins over transient reactions and produces a no-fresh-wounds death portrait even if the last health value was positive during the death animation.
- Added measured bubble fitting to the six-panel intro: font size contracts until the text fits the balloon's rendered client box; overflow wrapping and clipping prevent glyphs leaving the panel.
- Widened Geist's rendered silhouette by exactly 10% horizontally around its authored centre; the Y scale and hover height are unchanged. Head/body hitboxes use the same horizontal multiplier.
- **Release limitation:** R29 is a targeted correction build, not the complete campaign requested in the production brief. This tree still launches the existing Endless flow; it does not contain a playable Story Mode, the Totenkopf base sequence, the river/bridge event, the Kessler cutscene, or the three requested new achievements. See `QA_REPORT.md` and `STORY_MODE_DESIGN.md`.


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


Браузерная 2D action-игра на HTML Canvas и JavaScript ES modules. Игровой мир прокручивается по мере продвижения игрока: встречаются дорожные препятствия, укрытия, патрули, многоэтажные здания, лифты, ловушки и секретные награды. Проект запускается через локальный HTTP-сервер — открытие `index.html` напрямую через `file://` не гарантирует работу ES modules.

## R32 — актуальный частичный срез Story Mode

- В меню доступны «Бесконечный режим» и «Сюжетная кампания · Глава I»; Endless остаётся режимом по умолчанию.
- На 6000 м в Story Mode появляется авторский комплекс Totenkopf из четырёх связанных зданий, построенных на существующих архитектурных шаблонах и системах гарнизона/коллизий.
- Главный пункт управления находится на верхнем этаже командного здания. Пульт обнаруживается физическим приближением; удержание E в течение 4,5 секунд запускает прерываемое самоуничтожение V2.
- Уничтожение V2 переводит миссию в эвакуацию и поднимает тревогу существующих врагов. Дополнительные цели Tesla и радиоцентра влияют только на связанные с ними системы.
- Выход на внешний периметр фиксируется отдельным триггером и обязателен перед переходом к будущему речному этапу.

R32 не завершает первую главу: река/мост, лесопилка, NPC Людвиг Кесслер из *The Old Blood*, его катсцена, полноценная система подкреплений и финал главы ещё не реализованы. Проверка Chromium визуально не завершена; автоматические тесты и проверки синтаксиса указаны в `IMPLEMENTATION_STATUS_R32.md`.

Архитектуру и текущий статус сюжетной кампании см. в [GAME_MODES_DESIGN.md](GAME_MODES_DESIGN.md) и [CHAPTER_1_MISSION_FLOW.md](CHAPTER_1_MISSION_FLOW.md). В R32 добавлен выбор Story Mode и частично проходимая база Totenkopf; река, мост, лесопилка и финальная сцена с Людвигом Кесслером пока не реализованы.

## Stage 4.11.1 — R26: revised six-panel intro, renderer separation and sprite rig repair


The weapon atlas contains firearm-only pixel sprites. Sprite mode aligns each weapon to the existing two-hand pose in the canonical Blazkowicz atlas; the body/leg seam is composed from that same atlas. Canvas remains a separate procedural player model. The six-panel intro recalls Richard Wesley (Agent One) and ends before Blazkowicz meets Kessler.

- Fixed the player atlas background key so dark boot pixels are no longer treated as gray preview background; the lower-footwear mask preserves both boots as opaque pixels.
- Rebuilt all seven weapon rows as straight, distinct pixel-art silhouettes. MP40/MP-43 names are consistent across runtime, HUD, pickup metadata and docs; weapon geometry no longer tilts during fire/reload, and foreground glove pixels visibly wrap the Luger grip / long-gun fore-end.
- Player body facing now follows the horizontal aim direction (including aim behind the back) while near-vertical aim preserves the previous facing. Canvas and Sprite weapon rigs receive the same resolved facing.
- Wolfenstein 3D portrait is now drawn in frontal view with Canvas primitives and live injury/reaction state; the old profile portrait PNG is no longer generated or loaded.
- Discovered secret-archive openings are redrawn from live floor coordinates outside the building bitmap cache, so changing floors/cache refreshes cannot erase the portal.
- Canvas explosive deaths enter the shared ash-effect phase after the impact beat, matching Sprite-mode timing.
- Removed 146 flat duplicate module files and two duplicate controller directories. The 160 runtime modules now live only in their 12 owning domain folders; updated tests/import paths and architecture docs.
- Rounded/deduplicated mobile viewport resize updates and retained the existing safe-area/touch HUD layouts.
- Added regression checks for the updated weapon poses, frontal Canvas portrait, player facing, archive redraw and explosive death transition.

## Stage 4.10.6 — R21: traversal, weapon grip, death, canine AI and HUD portrait fixes

- Ladder travel owns vertical motion until the landing is complete; nearby lift/bypass platforms cannot steal support on the way up or snap the player off the upper floor.
- Closed doors block static overlap and both moving approach directions, but the player can retreat from a closed doorway.
- Sprite weapons render one integrated layer per equipped weapon: the weapon atlas already contains the matching sleeves and grip gloves, so the duplicate procedural arms have been removed.
- Restored the feet and boots cut off by the previous climb-frame cleanup mask in frames 38–40.
- Airborne death retains gravity and lands on the first floor/platform. Canvas death smoothly collapses into the final prone pose.
- Dogs can move out of cover they are already embedded in and still process sounds/scent while temporarily blocked.
- HUD portrait is drawn through Canvas from the player's actual sprite face, with progressive facial injuries at multiple health thresholds.
- Added targeted regression tests for all reported issues.

## Stage 4.10.5 — R20: sprite cleanup, weapon grip and world interaction fixes

- Cleaned the player atlas per sprite tile using connected background removal; the climb frames no longer contain detached ladder or isolated head noise.
- Removed baked generic-gun action frames from Sprite selection; each equipped weapon is drawn only from its own row in the seven-weapon atlas.
- Fixed reverse gait phase, mine detonation, explosive death, secret archive visibility, exterior windows, Tesla loot placement and menu tips.

## Stage 4.10.4 — R19: single player atlas, unique weapon sprites, death sequence and module layout

- Sprite mode now loads one 6×7, 42-frame Blazkowicz body atlas. The old 4×5 armed model is no longer used as a second body; the supplied 4×4 action sheet remains in the project as an art reference.
- Replaced Canvas-captured weapon PNGs with seven separately illustrated sprite models (Luger P08, MP40, Breach Shotgun, MP-43, Panzerfaust, Rail Cannon and Tesla Gun), each with idle/aim/fire/reload/empty states and grip hands.
- Rebuilt the HUD portrait from the same player art. Damage is cumulative on the cheek/jaw and does not repaint the face's source eye.
- Added animated impact/collapse frames. Explosions and mines dissolve the player into an ash mound; the death tableau lasts 5 seconds before Game Over.
- Added `deathSequence` to the sealed game-state contract and initialized building-update frame coordinates before player-motion early returns. This fixes the reported `deathSequence` TypeError and the subsequent finite `dt/scroll/previousPlayerY` RangeError.
- Reorganized 163 canonical runtime modules into system folders under `js/modules/` and rewrote relative imports.
- Version/cache key for R19: 4.10.4. Phaser 4 is evaluated separately in `PHASER4_ASSESSMENT.md`; it is not added as a runtime dependency.

## Stage 4.10.2 — R18: action sheet integration, portrait polish and HUD crash fix

- Fixed the Wolf3D weapon icon runtime crash by defining the complete local HUD palette, including `metal`; all seven weapon icons now render independently.
- The supplied 512×448 4×4 Blazkowicz sheet is included byte-for-byte and used for its authored punch, knife, grenade, hurt and death poses. Aim/fire/reload/jump stay on the armed body atlas so the selected weapon PNG cannot be replaced by a generic gun baked into an action frame.
- Kept the Canvas-derived 5×7 weapon PNG atlas, MP-43 slot and Canvas-aligned weapon pivot. Weapon-specific `aim/fire/reload/empty` states remain driven by the live equipped weapon.
- Upper-floor interior props receive a height-aware fit transform around the floor anchor, with the 48px roof clearance clip retained; tall relics and mirrors no longer protrude onto roof planes.
- Portrait uses the supplied Blazkowicz art palette, cumulative cheek/temple damage, an open eye at critical health and short Wolf3D-style reactions for radio/Tesla destruction and confirmed grenade kills.
- Start briefing now explicitly places the game after Wolfenstein 3D and only the in-castle RTCW events; Heinrich I's ritual and the outside-castle RTCW operations are still ahead.
- The paired HUD/player-render switches remain beside the Wolf3D status bar; the records page keeps a sticky, visible return-to-menu control above the retro HUD.
- Automated verification: `npm run check` and `npm test` are recorded in `QA_REPORT.md`. Browser playthrough is not claimed.

## Stage 4.10.1 — R17: portrait reactions, classic HUD controls and story continuity

- Fixed the retro HUD weapon icon crash by restoring the `metal` palette color used by the MP-43 silhouette.
- Replaced the low-resolution HUD face with a larger portrait cropped from Blazkowicz’s actual armed sprite atlas; health damage accumulates as bruises/cuts, critical health keeps the eye open, and reactions cover radio control destruction, Tesla generator destruction and grenade kills.
- The user-provided 4×4 action atlas is loaded for punch/knife/grenade/hurt/death actions, while locomotion remains on the single armed-body atlas.
- Moved both HUD and player-render toggles into a paired control dock above the Wolfenstein 3D status bar; the records overlay now stays above the HUD and has a sticky back-to-menu button.
- Increased the interior decoration ceiling clearance and moved wall-mounted props down so furniture and decor cannot clip onto roof planes.
- Corrected the Chapter I prehistory: Wolfenstein 3D and only the inside-castle portion of RTCW are complete; the Heinrich I ritual and RTCW operations outside the castle are future events.

## Stage 4.10.0 — R16: Canvas-matched weapon sprites, reliable exterior portals and battle optimization

- Added a transparent 5×7 weapon PNG atlas for all seven held weapons. Its pixels are exported offline from the same Canvas vector models; Sprite mode selects the equipped row and idle/aim/fire/reload/empty column. The Canvas runtime renderer remains vector-based and unchanged.
- Stationary crouching now holds one fixed low frame. Run frames advance from fixed-step gait phase with hysteresis instead of global wall-clock time, removing frame-rate-driven gait jitter while keeping one Blazkowicz body atlas.
- Broken upper-storey window passage checks the swept player box and derives the physical floor from the player's support Y when `floorIndex` is one tick stale. The passage remains tied to the exact broken pane and does not open intact windows or lower-storey facades.
- Removed the canine's distant free-endpoint recovery search and generic cover push. Dogs now hold their last safe position at a blocked segment, retry after a short cooldown, use near-full body extents in swept collision, and are spawned outside solid cover. No endpoint-only relocation can move them through a wall.
- Player contact no longer displaces fixed turret emplacements. Upper-floor loot placement now keeps world-ground geometry separate from the pickup's current floor, and roadside bypass-route bounds use their actual platform elevation.
- Reduced frame-time spikes by eliminating repeated multi-dozen canine collision probes and reusing a per-ray facade-window broadphase during world collision checks.
- QA: see `QA_REPORT.md`; full automated tests and syntax/import checks are recorded for this build. A manual browser playthrough is not claimed.

- The 5×7 weapon PNG atlas is exported offline from the same `drawHeldWeaponVector` models used by Canvas; Sprite mode uses the exact Canvas pivot (`x+39`, `y-50`) and native 192×96 cells. The fifth column contains an empty Panzerfaust.
- MP-43 is restored to weapon slot 4; no Venom Gun has been added. The armed Blazkowicz body atlas is the single source for the player silhouette and already contains one pair of arms/hands.
- A broken upper-storey window stays traversable at zero-scroll jamb contact when the player faces outward. Open exterior door clearance accounts for the complete body at the jamb while preserving the visible door width.
- Enemy combat queries use a per-tick spatial index for local projectile/near-miss candidates; enemy separation uses a sorted sweep instead of a full all-pairs pass.
- The start dossier states that Wolfenstein 3D and the castle portion of RTCW are already over; Chapter I begins at the outer perimeter. The records view includes a clear return-to-main-menu control.

## Stage 4.9.5 — R12: one full-body sprite atlas, window escape and Geist building physics

- Sprite mode now loads exactly one 42-frame, 6×7 Blazkowicz atlas. Old mixed-style locomotion/action atlases are removed from the distributable; the player no longer changes visual identity between movement and actions.
- Grounded crouching has priority over standing aim/fire/reload poses. Canvas remains the original default renderer and a separate selectable fallback; it is not temporarily drawn while Sprite is loading.
- Broken upper-storey windows now have a floor-level sill, a 44px escape aperture and a real outside-transition state. Once the full player hitbox clears the facade, upper-storey support is released and gravity carries the player down to the outdoor floor.
- Open exterior doors only unblock the exact door the player opened; they no longer make an unrelated neighboring intact window passable.
- Geists keep their hover and blink cycle inside buildings; blink destinations stay inside the current building and are collision-tested.
- Existing combat/music, canine, Tesla, generator and secret-room improvements are preserved.
- QA: `npm test` — 535/535; `npm run check` — 159 JS files, 157 runtime modules, no import cycles. Video review is documented in `VIDEO_REVIEW_4.9.5.md`; a full live browser replay after the changes was not run.

## Stage 4.9.2 — R9: player sprite alignment, low window hop and room traversal

- Sprite mode теперь привязывает подошву к полу по отдельному anchor каждого кадра; Canvas-рендерер сохранён как основной режим и резерв.
- Добавлен низкий прыжок из присяда с сохранением компактной позы до приземления; он предназначен для выхода через разбитое наружное окно.
- Закрытые межкомнатные двери теперь останавливают проход, а `E` открывает именно ту дверь, которая заблокировала игрока.
- Наружные окна закреплены в локальной геометрии фасада и не могут смещаться за контур здания.
- Контур секретного портала повторно рисуется поверх персонажа без непрозрачной заливки; секретные документы закреплены на столе и не парят.
- Добавлены регрессионные проверки; полный перечень механик игрока и план всех Sprite-клипов описан в `SPRITE_ANIMATION_ROADMAP.md`.
- QA: `npm test` — 514/514; `npm run check` — 157 JavaScript-файлов, 155 runtime-модулей, относительные импорты разрешены, циклов нет.

## Stage 4.9.1 — R8: combat floor dependency, canine collision and cover spacing

- Исправлен `ReferenceError: getBuildingFloorY is not defined` в `combat-system-graph.js`. Геометрия этажа импортируется как безопасное значение по умолчанию и одновременно принимается как явная dependency (`getBuildingFloorY: floorY`), которую передаёт composition root. `getCombatPlayerFloor()` корректно различает этаж и активный переход по лестнице; `undefined` в `climbTargetY` больше не трактуется как переход.
- Устранено двойное перемещение собак: общая `EnemyAISystem` больше не запускает locomotion/navigation для типа `7`, поскольку патруль, преследование и прыжок принадлежат специализированным `dogAISystem` и `dogAttackController`.
- Все перемещения собаки в погоне, wind-up, прыжке, захвате и отходе проходят через swept world-collision с шириной и высотой тела. Прыжок/захват отменяется при блокирующей геометрии до нанесения урона; собака не переносится к игроку сквозь стену или закрытую дверь.
- При blocked path собака сохраняет alert/last-known state, останавливается и получает короткую паузу. Неподвижный патрульный разворачивается от препятствия и ждёт вместо повторного сброса всей state machine, который вызывал визуальное дёрганье.
- У Гренадёра усилены именно плечевые паулдроны: добавлены две отчётливые многослойные бронепластины с фасками, контрастными внутренними панелями, окантовкой и крупными креплениями. Новые элементы остаются в пределах существующего силуэта и не меняют hitbox; отдельная кисть на конце интегрированного гранатомёта не возвращена.
- При генерации укрытий введён минимальный свободный промежуток `MIN_COVER_GAP = 240` px от края до края. Ближайшие укрытия не могут формировать плотную непрерывную цепочку; остальные правила генерации препятствий и зданий не менялись.
- Обновлены QA, архитектурный аудит, roadmap, README и changelog. Добавлены регрессионные тесты на floor resolver, double navigation собак, заблокированную погоню/захват, паузу у препятствия, межукрытийный интервал и плечевые пластины Гренадёра.

## Stage 4.9.0 — R7: наружные двери, солдаты и независимые графы

- Исправлен вход через фасад: когда закрытая наружная дверь останавливает прокрутку, её точная ссылка сохраняется в `game.blockedOuterDoor`. Нажатие `E` открывает именно эту дверь, а не соседний сундук или интерьерную дверь. После открытия та же сторона фасада пропускает игрока на соответствующем этаже.
- Взаимодействие с наружной дверью ограничено разумной дистанцией; точная ссылка на дверь используется только пока игрок находится рядом, дверь закрыта и этаж совпадает. Поле зарегистрировано в запечатанной схеме `gameState` и сбрасывается при новом забеге.
- Внешность обычных солдат возвращена к прежней версии: восстановлены их исходные лицо, руки, силуэт оружия и цикл шага. Изменения R5/R6, которые влияли на обычную пехоту, не применяются к Wehrmacht; отдельные изменения СС сохранены.
- СС получили поднятую фуражку, которая не закрывает глаза, чисто выбритое лицо без бакенбардов, компактные пиксельные черты и более строгие пропорции лица в духе Wolfenstein 3D. Масштаб, hitbox и боевое поведение не менялись.
- У Гренадёра усилены броневые элементы обоих плеч: асимметричная наплечная пластина органической клешни и многослойная броня стороны интегрированного гранатомёта получили окантовку, швы и заклёпки. Отдельная кисть на конце гранатомётной руки не добавлялась.
- Сборка игровых систем оформлена тремя отдельными графами: `world-system-graph.js`, `combat-system-graph.js`, `ai-system-graph.js`. `game-system-graph.js` остаётся composition root: создаёт графы и передаёт междоменные сервисы через явные зависимости. Графы не импортируют друг друга напрямую.
- `game.js` остаётся браузерным координатором, а не местом сборки отдельных боевых/AI/мировых систем. Текущее разделение сохраняет существующий порядок обновления игры.
- QA R7: `npm test` — 485/485; `npm run check` — 156 JavaScript-файлов, 154 runtime-модуля, относительные импорты разрешены, циклов нет.
- Интеграционный тест входа проходит по пяти архетипам здания: закрытая наружная дверь останавливает прокрутку, `E` открывает именно её, декoy-сундук остаётся закрытым, после чего игрок может продолжить движение внутрь.
- Полноценный визуальный browser playtest в этой среде не заявляется; сценарий входа проверен модульно и интеграционно на фактической геометрии blueprints.

## Stage 4.8.9 — R6 P0–P2


- Исправлено прохождение через наружные окна: учитывается конкретное пересечение панели игроком, этаж и высота; внутренние двери и соседние закрытые двери не блокируют/не открывают проход ошибочно.
- Прямое попадание по врагу больше не считается близким пролётом и не сбрасывает его начатую атаку.
- На интегрированной гранатомётной руке Гренадёра нет отдельной кисти; противоположная органическая клешня оставлена.
- Рюкзак Бласковица детализирован как единый центральный ранец без второго бокового объёма.
- Вход в секретный архив совмещён с проёмом слабой стены на третьем этаже и рисуется поверх фасадного декора; документы гарантированы.
- Создание доменных подсистем вынесено в `js/modules/core/game-system-graph.js`. `js/game.js` теперь отвечает за браузерный runtime/orchestration и сокращён с 579 до 372 строки.
- Подробности R6, включая ограничения визуальной проверки, находятся в `R6_REVIEW.md`.
- QA: `npm test` — 480/480; `npm run check` — 153 JS-файла, 151 runtime-модуль, циклов нет.

## Изменения Stage 4.8.7 — R4 stealth foundations

- Система запаха собак теперь использует реальные события `scent` от `player-signature-system` через общий `perceptionEventBus`; отключённый `autoScent: false` больше не создаёт скрытый дублирующий след.
- Сила, радиус, время жизни и этаж каждого запахового события влияют на его обнаружение. След от приседания слабее и короче, чем след от бега; устаревший или межэтажный след не выдаёт актуальную позицию.
- Запах ослабляется препятствиями, но не блокируется как зрение. Слух собак остаётся отдельным каналом и не смешивается с обонянием.
- Для обычных солдат, штурмовиков, разведчиков, Гренадёров и СС добавлен направленный сектор обзора шириной 124° (±62° от направления взгляда). Направление сохраняется в состоянии врага и синхронизируется с отображением модели.
- Звуковые события и близкие промахи поворачивают охранника к приблизительному сектору расследования, не сообщая ему точные координаты игрока. При визуальном контакте охранник действительно смотрит на игрока.
- Проверка линии зрения обычной пехоты учитывает высоту глаз, укрытия, закрытые двери и общую геометрию мира. Geist сохранён как отдельный сверхъестественный случай и не ограничен обычной геометрией зрения.
- Баланс оружия, урон, здоровье, размеры моделей и специализация сверхъестественных/боссовых противников не менялись.
- Подробные детали R4 и его ограничения собраны в `R4_STEALTH_REPORT.md`; текущие P4 изменения описаны в `P4_REVIEW.md`.
- QA P4/R4: `npm test` — 464/464; `npm run check` — 152 JavaScript-файла, 150 runtime-модулей, относительные импорты разрешены, циклов нет.

## Изменения Stage 4.8.5 — R3 character, stairs and secret archive polish

- Лица СС получили небольшие дополнительные детали (брови/глаза, щетина, тени скул и блики); общие размеры и пропорции модели сохранены.
- Нож СС и нож игрока теперь используют одну функцию `drawCombatKnife` из `knife-renderer.js`. Координаты SS-руки скорректированы так, чтобы рукоять попадала в ладонь; старый отдельный силуэт ножа/пистолета удалён.
- Таймер улыбки при подборе нового оружия установлен на 3,5 секунды. Улыбка рисуется после обычного выражения портрета, а штатное состояние глаз сделано более открытым; повреждение и смерть сохраняют приоритет соответствующих выражений.
- Механическая рука Мутанта-Гренадёра дополнена локтевым приводом, штоком, шарнирными крышками, крепежом и деталями подачи. Размер модели и боевые параметры не менялись.
- Исправлен переход врага на лестницу: AI продолжает уже начатое перемещение даже при удержании огневой позиции; в кадре начала подъёма/спуска атака подавляется, чтобы враг не стрелял с лестничной траектории.
- Исправлена секретная комната в трёхэтажной Чёрной цитадели: гарантирована верхняя архивная комната и её документ; после разрушения слабой стены панель больше не рисуется поверх прохода, а кеш здания обновляется по состоянию стены.
- Стелс отдельно проанализирован по видеозаписи и коду. Сам стелс-баланс в R3 не менялся; подробности и ограничения анализа приведены в `STEALTH_REVIEW.md`.
- QA R3: `npm test` — 448/448; `npm run check` — 152 JavaScript-файла, 150 runtime-модулей, относительные импорты разрешены, циклов нет.

## Изменения Stage 4.8.4 — P2 polish

- Добавлена отдельная экранная реакция на урон: тёплый янтарный край при поглощении бронёй и приглушённый красный край при потере здоровья. При критически низком здоровье отображается едва заметная пульсация краёв. Существующий сигнал `game.flash` и портрет Бласковица не менялись.
- Тёмная форма СС получила сдержанные холодные контурные блики по кителю, фуражке и ногам, чтобы модель лучше отделялась от ночного фона. Масштаб, геометрия, цвета базовой формы и поведение AI сохранены.
- Сигнал хедшота упрощён: компактная центральная вспышка и отдельное тонкое расширяющееся кольцо вместо конкурирующих крупных колец/лучей. Урон и множитель критического попадания не менялись.
- HUD, портрет, оружие, баланс и механики не менялись.
- QA: `npm test` — 439/439; `npm run check` — 151 JavaScript-файл, 149 runtime-модулей.

## Изменения Stage 4.8.3

- Ошибка `secretArchiveCreated, object is not extensible` исправлена: уникальность секретного архива выводится из списка построенных зданий, а не записывается в запечатанный `gameState`.
- Новый корпус размещается через `resolveBuildingSpawnX`, который проверяет его полный горизонтальный диапазон относительно существующих зданий и оставляет минимум 112 px.
- Гранаты Гренадёра больше не уничтожают укрытия даже с 1 HP; специальная защита также имеет приоритет над принудительным путём разрушения.
- Боевая музыка включается после более чем 5 секунд боя с двумя или более вовлечёнными врагами; Ubermutant запускает её сразу. При блокировке autoplay воспроизведение повторно запрашивается раз в 900 мс, пока бой активен.
- Классический HUD: блоки оружия/спринта остаются в правой части статус-панели, спринт обновляется из реального `sprintEnergy`, переключатель HUD находится под шкалой спринта. В полевом режиме переключение доступно в верхней панели и через `F2`.
- Idle-анимации Бласковица запускаются после 12 секунд отсутствия действий и сбрасываются сразу после возобновления управления.
- Проверки включают `Object.seal(game)`, уникальность архива, безопасное размещение зданий, стойкость укрытий, порог боя, повторный запуск музыки и idle-анимации.


## Запуск и проверка

```bash
npm test
npm run check
```

`npm test` запускает модульные и интеграционные тесты на Node.js. `npm run check` проверяет внутренние импорты и синтаксис JavaScript. Для обычного запуска подойдёт любой локальный сервер статических файлов, например `npx serve .`, затем откройте показанный локальный адрес.

Архитектурный разбор текущих границ модулей, а также проектирование секретных комнат и ключ-карт см. в [`ARCHITECTURE_ROADMAP.md`](ARCHITECTURE_ROADMAP.md).

## Изменения Stage 4.8.1

- Лицо Бласковица очищено от постоянных шрамов и отметин; при получении урона портрет меняет выражение и закрывает глаза, но не рисует «шрамы» или кровяные царапины.
- Цвета волос портрета и игровой модели берутся из единой палитры `player-visual-palette.js`, поэтому совпадают базовый тон, полутон и блик.
- Возвращены исходные естественные руки игрока и их прежние точки крепления/положение; отдельная анимация броска камня не заменяет стандартную позу.
- Классический HUD показывает запасные магазины (`CLIPS`), текущий шум и заметность игрока. Портрет имеет отдельные состояния от нормального до критического и погибшего здоровья в духе статус-лица `Doom`.
- Бросок камня синхронизирован с замахом: камень остаётся в ладони при подготовке, выходит из руки при завершающем движении и только затем летит по дуге с вращением. Визуально это отдельный каменный снаряд, а не выстрел.
- Металлическая рука Гренадёра перерисована вручную на левой стороне: отдельный плечевой узел, наклонный локоть, интегрированный шестикамерный барабанный гранатомёт и механическая кисть. Правая органическая клешня сохраняет собственную анатомию и исходное положение. Ветвь Гренадёра больше не зеркалирует группу рук.
- Добавлены регрессионные тесты на отсутствие постоянных шрамов, общую палитру волос, состояния портрета, поля ретро HUD, прежнюю геометрию рук игрока, анатомию протеза и момент выпуска камня.
- Обновлены номер версии и параметры кеширования ресурсов до `4.8.1`.

## Изменения Stage 4.8.0

Классический HUD: `F2` переключает синюю статус-панель Wolfenstein 3D и прежний полевой интерфейс. Настройка запоминается между перезагрузками.


- Исправлена ошибка `Cannot add property secretWallBlocked, object is not extensible`: флаг добавлен в строгую схему `gameState`, имеет boolean-валидацию, getter/setter и сбрасывается при начале нового забега. Фасад состояния остаётся запечатанным; отключать `Object.seal` не требуется.
- Восстановлены прежние положение и размер фонового замка из Stage 4.5.9: привязка `i * 1320 + 160`, опорная линия `GROUND`, масштаб `1.08`, медленный параллакс `-worldOffset * .022`.
- Бласковиц возвращён к прежнему человечному силуэту полевого бойца: мягкая тканевая куртка, естественная поза рук и ног. Добавлены аккуратные швы, карманы, ремень и подсумки. Лицо перерисовано в духе образа из `Wolfenstein: The Old Blood`: короткие светло-русые волосы, широкая челюсть, выраженные скулы, голубые глаза и лёгкая щетина; механической/роботизированной брони нет.
- Добавлен переключаемый живой HUD в духе `Wolfenstein 3D`: синяя нижняя статус-панель, уровень этажа, счёт, броня, анимированный портрет, здоровье, патроны, гранаты и силуэт текущего оружия. Значения обновляются из текущего состояния игры; портрет моргает, двигает взгляд, меняет выражение и получает повреждения при низком здоровье/получении урона.
- Переключение между ретро HUD и прежним полевым интерфейсом — кнопкой `HUD: WOLF 3D / HUD: FIELD` или клавишей `F2`. Выбор запоминается локально в браузере.
- Для CSS и точек входа скриптов используется cache-busting параметр версии сборки, чтобы локальный браузер не продолжал использовать устаревшие ресурсы.

## Изменения Stage 4.7.0

- Протез Гренадёра окончательно перенесён на противоположную руку: металлический гранатомёт теперь слева на экране, органическая клешня — справа; голова и корпус не зеркалируются.
- Замок возвращён к прежнему мировому якорю и масштабу на заднем плане.
- Наружные окна сдвинуты на 2 px к внутренней кромке фасадной стойки, а графическая рамка/тень уменьшена до 2 px: проём сохраняет прежнюю высоту, остаётся внутри стены и не заходит в зону наружной двери. Разбитое состояние продолжает использовать координаты нижней кромки того же стекла.
- Tesla Gun уничтожает прожекторы при пересечении луча.
- Модель Бласковица дополнена лицом с отдельными плоскостями челюсти/скул, бровями, глазами, щетиной и шрамом; экипировка получила ремни, радиостанцию, подсумки, бирку, карабин и швы.
- Камень бросается отдельной клавишей `H` и отдельной кнопкой сенсорного интерфейса. Шум броска малый, звук удара — более сильный и локальный; враг идёт проверять область падения.
- В трёхэтажной Чёрной цитадели есть одна гарантированная секретная архивная комната. Вход — через разрушаемую слабую стену; внутри уникальный декор и гарантированные секретные документы. Их подбор открывает достижение «АРХИВ ЗА КАМЕННОЙ СТЕНОЙ».
- Нож остаётся отдельным предметом ближнего боя и не заменяет удерживаемое огнестрельное оружие. Его визуальный размер уменьшен.
- Все случайные бонусы и выпадающее оружие проходят проверку свободного объёма: предмет не появляется внутри ящика, стены или на платформе без явной привязки к ней. Pick-up оружия использует уменьшенные рендеры полноценных моделей.
- Дробовые пеллеты поражают не более двух разных противников.
- Удалены любые заявления об онлайн-рейтинге: таблица рекордов является локальной и хранится в браузере.
- При фланге управление игроком не блокируется. При физическом контакте противник ищет свободную позицию сбоку, не заходя внутрь игрока/укрытия; специализированная логика укуса собак не перезаписывается.
- Пули, пролетающие рядом с головой/корпусом или над врагом, вызывают реакцию на свист и расследование приблизительной области, без знания точной позиции игрока.
- Восприятие использует типизированные события `noise`, `sight`, `scent`, `alarm`, `radio`, `supernatural` с координатами, этажом, источником, дальностью и TTL. Слух даёт сектор поиска, а не точку игрока.
- Боевое сопровождение — `IRON HORIZON — BREACH PROTOCOL` (160 BPM, около 48 секунд), отдельное от более медленного атмосферного исследовательского трека. Условия боя остаются прежними: 3+ вовлечённых противника дольше 5 секунд или Ubermutant.

## Изменения Stage 4.6.0

- **Сюжетная рамка:** игрок уже покинул замок; текущая операция — отход через его внешние окрестности, патрульные посты, промышленные дворы, дорожные блокпосты и радиосекторы. Замок остаётся удаляющимся визуальным ориентиром позади игрока.
- **Щитоносец:** зона головы привязана к фактической геометрии шлема над верхней кромкой щитовой плиты. Фронтальный выстрел, классифицированный как `head`, проходит мимо проверки рикошета и наносит двойной урон. Удар в саму бронеплиту продолжает рикошетить.
- **Кибернетическая рука Гренадёра:** цельная оригинальная металлическая конструкция с плечевым шарниром, кольцевым локтевым подшипником, гидравлическими штоками, сегментированными пластинами предплечья и интегрированным шестикамерным гранатомётом. Звезда и эмблемы не используются.
- **Экран после смерти:** ширина увеличена до 1320 px на широких экранах (с адаптивным ограничением по высоте и отдельным мобильным правилом).
- **Подборы:** силуэты оружия различаются по типу; боевой нож и глушитель имеют собственные пиктограммы. Глушитель отображается как отдельный цилиндрический насадок, а не как общее оружие.
- **Боевой нож:** СС (тип 8) роняет нож с вероятностью 25%. Подобранный нож наносит 2 HP, имеет отдельную анимацию взмаха/попадания и Foley-звуки; три своевременных удара образуют комбо. `B` переключает нож/кулаки, для сенсорного управления добавлена отдельная кнопка.
- **Двери/окна:** наружные двери выходят на корректную линию прохода, движение проверяет полное попадание тела игрока в проём, а окна исключаются из конфликтной зоны двери. Проход через дверь больше не превращает всю стену в открытый портал.
- **Звук/видимость:** звуковой профиль шагов зависит от материала (включая металл, гравий, стекло и обломки), динамическая освещённость влияет на реальную дальность зрения. Для собак остаются два независимых канала — слух и запаховый след.
- **Боевой трек Stage 4.6.0:** `ASHEN PERIMETER — LAST CHECKPOINT` был промежуточной композицией версии 4.6.0. В Stage 4.7.0 она заменена на более быстрый и контрастный `IRON HORIZON — BREACH PROTOCOL`; правила динамического переключения сохранены.
- Добавлены сквозные тесты на фронтальный хедшот, бой с несколькими врагами/боссом, оригинальный саундтрек и crossfade, шум поверхностей, собачий слух/нюх, вероятность ножа, комбо и touch-переключатель.

## Изменения Stage 4.5.9

- Наружные окна возвращены на исходное место из загруженной версии: стекло 92 px высотой, его нижняя кромка остаётся примерно на 50 px выше уровня пола (с учётом зазора под кровлей). Разбитие создаёт нижний проём 54 px от подоконника до пола; стоя пройти нельзя, присев — можно.
- Мутант-гренадёр получил явно читаемый отдельный наручный шестизарядный гранатомёт: трубчатый ствол, контрастная дульная часть, барабан подачи, крепление и механические направляющие руки. Оружие прорисовывается поверх биологической руки и не меняет хитбокс.
- Мини-HUD шума/заметности и координат размещён слева внизу над строкой подсказок управления; на сенсорных экранах панель поднята над виртуальным джойстиком.
- `enemy-update-system.js` теперь выступает координатором независимых стадий: подготовка контекста/перцепции, перемещение и коллизии, отдельный цикл собак, поведение отряда СС и очистка акторов. Эти этапы выделены в `enemy-update-preparation-stage.js`, `enemy-update-movement-stage.js`, `enemy-update-dog-stage.js`, `enemy-update-ss-squad-stage.js` и `enemy-update-cleanup-stage.js`.
- Динамическое освещение влияет на настоящую заметность игрока: тёмные помещения и высокие укрытия снижают обнаружение, лампы, огонь, электрические вспышки и луч прожектора повышают его. Препятствие между прожектором и игроком сохраняет тень. Шкала заметности влияет на дальность зрения обычных врагов.
- Проверена интеграция слуха и обоняния собак: общий канал событий передаёт выстрелы/шаги/стекло собачьему слуху; запаховый след обновляется отдельно каждые 0,18 с, живёт 11 с и обнаруживается до 350 px. След и звук могут вызвать выслеживание, но не дают собаке права атаковать без зрительного контакта.
- Экран поражения переработан в отчёт после операции: дистанция, счёт, место забега в таблице, лучший счёт и рекорд дистанции; текущая строка выделяется в топ-5.
- В заводе и трёхэтажной Чёрной цитадели появляется одноразовый подбор глушителя для Luger P08. Он меняет вид оружия, ослабляет звук выстрела и дульную вспышку; на новый забег улучшение сбрасывается.
- Щитоносец получил отдельную открытую зону головы над щитовой плитой: точный фронтальный хедшот наносит двойной урон, а попадания в сам щит спереди продолжают рикошетить.
- Добавлены сквозные регрессионные проверки расположения окон, пролома, фронтального хедшота, динамического освещения, обнаружения собак по слуху/запаху и подбора глушителя.

## Изменения Stage 4.5.8

- Добавлена связка `perception-event-bus.js` + `player-signature-system.js`: шум, вспышки и визуальные жесты становятся реальными событиями восприятия, а не только цифрами на HUD.
- Звуковые события действий и окружения — удар, перезарядка, бросок оружия/гранаты, дверь, разбитое стекло, бочки, мины и ракетные взрывы — проходят через один publisher; цепная реакция сохраняет источник шума.
- HUD показывает уровень шума, заметность и мировую позицию `X / FLOOR`. Шум шагов зависит от стойки и поверхности; вспышка оружия и бросок гранаты временно увеличивают заметность.
- Заметность участвует в дальности зрения обычных врагов: множитель от ×0,72 при низкой сигнатуре до ×1,40 при максимальной. Собаки сохраняют независимые слух/обоняние, Geist — сверхъестественное обнаружение.
- Звуковой контакт направляет солдат к району источника, но не раскрывает точную позицию игрока и сам по себе не разрешает стрельбу/разрушение укрытия. Hunter, Sniffer, Grenadier, SS и Ubermutant не начинают ломать укрытие по одному лишь звуковому следу; атака и давление на укрытие требуют реального зрительного контакта.
- Собаки могут обойти укрытие по запаховому/звуковому следу; укус выполняется после зрительного контакта. Собаки и Geist не повреждают укрытия.
- Игрок не повреждает собственные полевые укрытия. Гранаты Гренадёра угрожают игроку и выбранному укрытию, но не наносят взрывной урон другим врагам; тяжёлый луч турели снимает 2 HP.
- Hunter получил открытую кожу рук и уменьшенную броню; Гренадёр сохраняет уникальную оливковую броню, соответствующую шлему, и детализированный встроенный наручный гранатомёт.
- Исправлена передача `launchEnemyAttack` в контроллер Ubermutant. Исправлен расчёт расстояния до центра дверей — взаимодействие работает в радиусе 76 px.
- Стекло наружного окна — 46 px, разбитая апертура — 50 px и проходима только в приседе.
- Проверка релиза: 368/368 тестов, 137 JS-файлов проходят синтаксический и импортный аудит.
- Исправлена ошибка `Cannot access 'floorY' before initialization` в отрисовке укрытий.
- Прочность: дерево — 7 HP, растительность — 5 HP, мешки с бетоном — 10 HP, бетон — 16 HP, камень — 18 HP, сталь — 24 HP.
- Введена таксономия врагов: солдаты (СС — уникальный элитный подтип), мутанты, босс Ubermutant, турели, сверхъестественный Geist и отдельное звериное семейство собак. Боевые контроллеры и визуальные модели разделены по семействам.
- Ubermutant получил 37 HP вместо 34. Верхняя атака использует существующую верхнюю пару рук без дополнительной дублирующей пары.
- Тактическое окружение учитывает укрытие, этаж, препятствие и расстояние. Один враг удерживает давление, а одно укрытие получает максимум три уникальных фланкера за столкновение.
- Враги за зданием удерживают позицию относительно него, а не пытаются преследовать игрока сквозь стену. Лимит активных уличных врагов — 8.
- Наружные окна расположены на фасаде на исходной высоте (92 px стекла и поднятый подоконник); разбитие открывает отдельный 54 px лаз под окном, через который проходит только присевший игрок. Шум стекла распространяется через общую систему восприятия.
- Geist сохраняет фирменную телепортацию за спину игрока; исправлена только посторонняя телепортация обычного флангового ИИ.

## Управление

| Клавиша | Действие |
|---|---|
| `D` / `→` | Двигаться вперёд |
| `A` / `←` | Двигаться назад |
| `Shift` | Спринт |
| `S` / `↓` / `Ctrl` | Присесть |
| `C` | Высунуться из укрытия / выглянуть |
| `Space` / `↑` | Прыжок |
| `W` | Подъём на верхний этаж по лестнице/маршруту здания |
| `Z` | Спуск на нижний этаж |
| `I` / `Num8` | Прицелиться вверх |
| `O` | Прицелиться вниз |
| `U` / `M` | Диагональное прицеливание вверх / вниз |
| `J` / `K` / `Enter` / `Num0` | Стрельба |
| `F` / `V` | Удар в ближнем бою |
| `B` | Переключить подобранный боевой нож / кулаки |
| `H` | Бросить камень и отвлечь врагов звуком удара |
| `1`–`7` / `Num1`–`Num7` | Выбрать слот оружия |
| `Q` | Переключить оружие назад по списку доступного |
| `X` | Бросить текущее оружие |
| `R` | Перезарядить оружие |
| `G` | Бросить гранату |
| `E` | Взаимодействовать с дверью или сундуком |
| `Esc` | Пауза |
| `T` | Перезапустить забег из состояния поражения или во время игры |

В проекте также предусмотрены сенсорные элементы управления. Мышь используется для соответствующих экранных/прицельных действий, если они доступны в текущем режиме.

## Игровой цикл и механики

- **Бесконечный забег и дистанция.** Состояния игры: стартовое меню (`start`), игра (`playing`), пауза (`paused`) и поражение (`gameover`). Дистанция управляет доступностью более опасных типов врагов, платформ и препятствий. Мир прокручивается, а локальные интерьеры удерживают собственную геометрию.
- **Здоровье и броня.** Игрок начинает с 2 единицами здоровья при максимуме 5, без брони; броня ограничена 100. Подбор здоровья восстанавливает 1 единицу, броня добавляет до 35 за предмет. Гранат можно хранить не более двух.
- **Спринт и перемещение.** Спринт расходует запас энергии и восстанавливается после паузы; доступны движение в обе стороны, приседание, прыжок и переходы по лестницам/межэтажным маршрутам. При движении назад персонаж разворачивается по направлению движения и использует обычный цикл походки без отдельной анимации пятящегося шага. При подъёме или спуске по лестнице действует защита от входящего урона.
- **Семь видов оружия.** Оружие различается ёмкостью магазина, уроном, темпом стрельбы и типом снаряда. Дробовые снаряды могут пробить не более двух противников на одной траектории. Можно подобрать новое оружие, боеприпасы и патронную ленту. Выброшенное оружие можно бросить в противника как отдельное действие.
- **Отвлечение камнем.** Клавиша `H` бросает небольшой камень по дуге. Сам бросок создаёт слабый шум рядом с игроком, удар о поверхность — более громкий и продолжительный локальный звук; враги расследуют примерный район падения, не получая точные координаты игрока.
- **Ближний бой и критические попадания.** Есть удар кулаком и подбираемый боевой нож; нож выпадает из СС с шансом 25%, наносит 2 HP и использует трёхударное комбо при своевременных нажатиях. Клавиша `B` переключает нож и кулаки. Есть отдельное действие удара; у ряда противников определены зоны головы/сенсора и соответствующие критические попадания. Головы и крупные зоны попадания размечаются отдельно от корпуса.
- **Укрытия.** Кусты, полевые ниши, бетонные блоки, бронированные огневые позиции и бронекорпуса блокируют движение, обзор и обычные снаряды. Игрок может присесть или выглянуть. Игрок не повреждает собственные укрытия. Вражеские бойцы могут разрушать их только после реального обнаружения цели; собаки и Geist укрытия не разрушают. Фланговый маршрут проходит по земле через подход, боковой выход, горизонтальное пересечение и возврат на исходную полосу; промежуточные точки проверяются на коллизии.
- **Восприятие врагов.** Общая сигнатура игрока вычисляет шум/заметность; событие звука переводит обычного солдата в `search` и указывает район расследования, но не устанавливает `alert` и не раскрывает точную позицию. Слух учитывает радиус события и ослабление за преградой до ×0,62. Заметность меняет дальность визуального обнаружения множителем ×0,72–×1,40. Зрительное обнаружение требует подходящего этажа, дистанции, отсутствия скрытия и видимости; подтверждение длится 0,58 с. После визуального контакта враг хранит его 2,4 с. Попадание по врагу или близкий пролёт пули остаются отдельным боевым сигналом.
- **Прожекторы.** Обычный и двухголовый `searchlight_arc` сканируют сектор в 180°. Попадание игрока в луч сообщает тревогу ближайшему отряду; прожектор можно уничтожить.
- **Собаки и след.** Овчарки патрулируют и отдыхают, полагаясь главным образом на запах и звук. След запаха живёт 11 с, обновляется каждые 0,18 с и обнаруживается на дистанции до 350 px; звуковая память живёт 3,2 с. Собака может обойти укрытие по запаху/шуму, но атакует укусом после зрительного контакта и не ломает укрытия.
- **Здания.** Внутри здания есть комнаты, двери, этажи, лестничные связи и/или служебные лестницы. Двери открываются взаимодействием `E` на расстоянии до 76 px от центра двери; сундуки открываются один раз. В зданиях находятся гарнизон, боеприпасы, здоровье, броня и сокровища. Наружное окно возвращено на исходную фасадную высоту: стекло 92 px, подоконник около 50 px над полом. После разрушения открывается нижний лаз высотой 54 px, доступный только в приседе.
- **Вертикальные маршруты.** Ступени, бонусные платформы и движущиеся подъёмники позволяют добираться до верхних точек и наград. Лут, связанный с движущимся подъёмником, следует за платформой.
- **Разрушаемые объекты и взрывы.** Бочки могут взрываться цепочкой; мины, баррикады, прожекторы, столбы и часть крупных объектов разрушаются. Взрыв наносит урон в радиусе с учётом преград и уровня пола, а также может оглушать противников.
- **Случайные потоки.** Игровая случайность и визуальная случайность разделены. Seed позволяет воспроизводить игровой забег; визуальные эффекты не должны сдвигать последовательность игровых случайных событий.
- **Звук и музыка.** `audio-manager.js` — единый фасад музыки, эффектов и оружейной механики. Исследовательский фон — `Black_Sun_Citadel_Siege_Overture.mp3`; отдельный боевой трек `IRON_HORIZON_Breach_Protocol.mp3` включается при 3+ вовлечённых врагах более 5 секунд либо сразу при Ubermutant. Боевой трек — оригинальная быстрая индустриальная metal-композиция, заметно более ритмичная и агрессивная, чем исследовательская. Эффекты по-прежнему синтезируются Web Audio, а фоновая оригинальная композиция `assets/audio/Black_Sun_Citadel_Siege_Overture.mp3` зацикливается во время игры. Состояния `explore`, `alert`, `combat` и `boss` меняют музыкальную интенсивность; меню/пауза приостанавливают фон. Записанные голосовые реплики не добавлены.

К концепциям следующего этапа, а не к текущим функциям, относятся постоянные тела погибших и их перетаскивание, секретные стены, цветные ключ-карты и переключаемая нижняя панель HUD в стиле Wolfenstein 3D. Их проектное описание находится в `STEALTH_AND_WOLF3D_DESIGN.md`.


## AI и архитектурные границы

Общий AI мобильных врагов проходит четыре независимых этапа: `targeting` собирает геометрические факты и контекст этажа; `perception` обновляет зрительное обнаружение и осведомлённость; `decision` формирует намерение (`engage`, `investigate`, `patrol`); `navigation` перемещает актёра и обслуживает переходы внутри зданий. Фабрика `createEnemyAISystem()` сохраняет совместимый единый API для основного цикла и одновременно предоставляет отдельные стадии. Специализированные контуры собак, отряда SS, Geist, Ubermutant, турелей и флангового планировщика остаются отдельными, чтобы общий AI не стирал их уникальные роли.

`audio-runtime.js` сохраняет старую точку импорта для совместимости, но передаёт управление `audio-manager.js`. Audio Manager владеет фоновым треком, mute/volume, Web Audio эффектами, оружейным Foley и состоянием музыки. `music-state-director.js` переводит текущую ситуацию в `explore`, `alert`, `combat` или `boss`; музыкальное состояние обновляется с интервалом HUD, а не на каждом рендер-кадре.

Оригинальная циклическая композиция длительностью 96 секунд лежит в `assets/audio/Black_Sun_Citadel_Siege_Overture.mp3`. Она создана синтезом с нуля по общим характеристикам приложенного референса — низкий тревожный фон, тяжёлое оркестровое остинато и сигнальные акценты; семплы и мелодия исходной записи не использовались. Инструкция и генератор находятся в `assets/audio/README.md` и `scripts/generate-original-soundtrack.py`.

## Тактическое окружение

Окружение не является автоматическим «телепортом за спину»: актёры распределяют функции и физически обходят конкретный барьер. Планировщик запускается, когда игрок присел за полевым укрытием и между ним и подходящим врагом действительно есть перекрывающий объект. Для обычной пехоты и мутантов требуется недавний визуальный контакт; одних шагов, выстрела или другого звука недостаточно.

- **Давление.** При одном обычном противнике он сохраняет давление с исходной стороны укрытия, вместо немедленного фланга. При нескольких угрозах часть продолжает занимать роль `pressure` и мешает игроку свободно выглядывать/перемещаться, а назначенные `flanker` обходят укрытие.
- **Фланкеры.** На одно укрытие назначается максимум три уникальных фланкера за столкновение. Слоты не передаются бесконечной цепочке новых врагов после гибели назначенного бойца. Враг проходит `approach → sidestep-out → cross → sidestep-in`: выходит в переднюю полосу, пересекает горизонталь укрытия и возвращается на обычную глубину. Ноги остаются на уровне пола; проверяются swept-коллизии, другие стены и свободное место перед игроком.
- **Бойцы СС.** Группа формируется по этажу/зданию и дистанции связи 520 px. Первый боец — `commander-suppressor`, второй — `flanker`, остальные — `support`. Командир поддерживает подавляющий огонь и, только увидев игрока за укрытием, объявляет восьмисекундную подготовку противотанковой гранаты.
- **Собаки.** След запаха или услышанный звук позволяет собаке обойти укрытие даже в одиночку. Это не разрешение кусать через препятствие: укус возможен после визуального контакта; собака не царапает и не разрушает укрытие.
- **Разрушение укрытий.** Hunter и Sniffer могут перейти к ближнему удару, Grenadier — к гранате за укрытие, СС — к отдельной противотанковой гранате, Ubermutant — к силовому удару. Для начала разрушения укрытия каждый из них должен иметь подтверждённое визуальное знание о позиции игрока. Потеря цели после такого контакта допускает конечное продолжение уже начатой тактической реакции, но шум сам по себе её не инициирует.

## Оружие игрока

Значения ниже — базовые параметры из `game-config.js`: `урон` за попадание/снаряд, `интервал` между выстрелами в секундах. Для дробовика урон относится к дробине, если цель пересекает несколько снарядов.

| Слот | Оружие | Магазин | Урон | Интервал | Особенность |
|---:|---|---:|---:|---:|---|
| 1 | LUGER P08 | 12 | 1 | 0,28 с | Пистолет, обычная пуля |
| 2 | MP40 | 30 | 1 | 0,095 с | Автоматическая стрельба |
| 3 | BREACH SHOTGUN | 6 | 1,5 | 0,62 с | 5 дробин за выстрел |
| 4 | MP-43 | 24 | 2 | 0,16 с | Автоматическая винтовка |
| 5 | PANZERFAUST | 2 (запас до 4) | до 99 по области | 1,1 с | Ракета и взрыв по радиусу |
| 6 | RAIL CANNON | 1 (запас до 4) | 7 | 0,78 с | Мощный рельсовый снаряд |
| 7 | TESLA GUN | 45 | 1,7 | 0,16 с | Электрический разряд, не обычная пуля |

## Враги

Маркеры состояния патруля, подозрения, поиска и тревоги располагаются сбоку от головы, а не поверх туловища. Если рядом с маркером не хватает места, он переносится на противоположную сторону головы. Это сохраняет читаемость силуэта и не закрывает анимацию тела.

Враги получают тактическую информацию о перестрелке: попадание в одного противника сообщает о местоположении игрока союзникам на том же уровне в радиусе до 460 игровых единиц. Пуля, прошедшая рядом с головой или корпусом, также переводит цель в тревогу/поиск, а ближайшие союзники получают укороченное предупреждение. Пролёт проверяется по отрезку движения снаряда, поэтому быстрые пули не пропускаются между кадрами. События ограничены по радиусу и уровню этажа.

У бойцов СС сохраняется отдельная ролевая координация (командир-подавитель и фланговый боец); универсальный планировщик обхода не перехватывает их специализированную тактику. Нюхач и Лупер могут использовать общий боковой маршрут обхода укрытий. Если путь становится непроходимым во время манёвра, враг возвращается к безопасной исходной точке, а не начинает бесконечно толкаться о препятствие.

В стартовой таблице `game-config.js` для каждого архетипа заданы здоровье (`HP`), дальность стрельбы/обнаружения (`range`, игровые единицы) и базовый интервал стрельбы (`fire`, секунды). Для ближних врагов и особых атак реальная дистанция удара задаётся отдельной логикой. У турелей дальность — радиус атаки, они не перемещаются как обычная пехота.

| № | Враг | HP | Range | Базовый интервал | Роль / особенность |
|---:|---|---:|---:|---:|---|
| 0 | Пехотинец вермахта | 2 | 660 | 1,00 с | Базовый стрелок |
| 1 | Штурмовик вермахта | 3 | 720 | 1,10 с | Более стойкий стрелок, очередь из 3 пуль |
| 2 | Полевой разведчик | 2 | 600 | 1,25 с | Точный одиночный выстрел |
| 3 | Мутант-гренадёр | 5 | 570 | 1,25 с | Бросает гранату за укрытие, носит встроенный гранатомёт |
| 4 | Мутант-охотник | 4 | 620 | 1,00 с | Две кислотные капли и четыре варианта удара когтями/кулаком |
| 5 | Лёгкая автоматическая турель | 7 | 760 | 1,35 с | Стационарная, очередь из 3 энергетических зарядов |
| 6 | Тяжёлая импульсная турель | 11 | 820 | 1,80 с | Стационарная, заряжает и выпускает энергетический луч |
| 7 | Боевая овчарка | 2 | 430 | — | Патруль, след, бросок и укус |
| 8 | Элитный боец СС | 5 | 760 | 0,90 с | Очереди, подавление, нож и граната за укрытие |
| 9 | Лопер | 6 | 390 | 2,60 с | Быстрый мутант с ближней тактикой |
| 10 | Geist | 2 | 780 | 2,40 с | Исчезает и появляется в другой позиции; затем атакует |
| 11 | Ubermutant | 37 | 760 | 3,50 с | Тяжёлый босс с очередью, рывком и мощными атаками |
| 12 | Щитоносец вермахта | 7 | 570 | 1,65 с | Закрыт фронтальным щитом; уязвимее со спины |
| 13 | Нюхач (Блутшляйхер) | 3 | 500 | — | Низкий быстрый преследователь с двумя вариантами атаки когтями |

`fire` — параметр интервала/перезарядки атаки, а не количество выстрелов в секунду. Значение `—` означает, что тип атакует особой логикой, а не обычной пулей из этой таблицы.

## Здания и интерьеры

Радиобункер (архетип 5) получил более выраженный силуэт радиотехнического объекта: направленные антенные решётки, тарелку, мачты, изоляторы, кабельные трассы и крышные релейные блоки. На крыше размещён отдельный разрушаемый **центр управления радиостанцией** (`radio_control_center`) с 6 единицами прочности. При уничтожении он приносит 500 очков, эффект взрыва и достижение «РАДИОМОЛЧАНИЕ» (`radio_silencer`, действие `radio_control_center`). Центр учитывается как отдельная цель для пуль и другого оружия; после уничтожения повторно очки не выдаются.

Генератор содержит десять архитектурных архетипов. Ширина указана в игровых единицах. Число этажей: четыре варианта — одноэтажные, обычные крупные здания имеют два этажа, Чёрная цитадель — три.

| Архетип | Ширина | Этажи | Что внутри |
|---|---:|---:|---|
| Казармы (`barracks`) | 860 | 2 | Стандартные комнаты и гарнизон из 5 бойцов |
| Промышленный корпус (`factory`) | 930 | 2 | Производственные помещения, решётки, гарнизон из 6 бойцов |
| Полевой пост (`checkpoint`) | 650 | 1 | Небольшой контрольный пункт с 3 защитниками |
| Готическая часовня (`gothic_chapel`) | 840 | 2 | Неф, святилище, ризница, хор и органная галерея |
| Командный склеп (`command_crypt`) | 1040 | 2 | Оружейная, командный зал, архив и крипта |
| Радиобункер (`radio_bunker`) | 780 | 1 | Радиооборудование, консоли и до 3 защитников |
| Чёрная цитадель (`black_sun_keep`) | 1160 | 3 | Подземелье, реликварий, Кровавая галерея, архив Чёрного солнца, тронный зал и колокольня; 7 защитников |
| Железолитейный цех (`iron_foundry`) | 900 | 1 | Печь, оружейная и грузовой склад; 3 защитника |
| Лаборатория Тесла (`tesla_lab`) | 940 | 1 | Зал катушек, галерея управления, хранилище конденсаторов, 3 генератора Tesla и 3 защитника |
| Железный бастион (`iron_bastion`) | 1080 | 2 | Две сторожевые башни, командная галерея, машинный зал; 7 защитников, минимум 2 случайных мутанта |

Двух- и трёхэтажные здания соединяются лестницами; служебная лестница используется как отдельная вертикальная связь. Внутренние комнаты разделены перегородками и дверями. Состав и позиции мутантов в гарнизонах выбираются случайно из Гренадёра, Охотника, Лупера и Нюхача при сохранении лимитов каждого здания. Одноэтажные здания сохраняют гарнизон из 3 защитников; обычные двухэтажные — 5 или 6; Чёрная цитадель — 7 с двумя защитниками на верхнем этаже; Железный бастион — ровно 7 и не менее 2 мутантов.

В каждой постройке размещается одно сокровище. В Чёрной цитадели сундук расположен в Тронном зале; у других зданий сундук выбирается в специальной комнате или на верхнем этаже. У Лаборатории Тесла три генератора, каждый с 8 HP.

## Тайминги и вероятности

Таймеры ниже — игровые секунды при нормальном обновлении симуляции; это не реальные интервалы ожидания пользователя.

| Система | Значение | Примечание |
|---|---:|---|
| Первичное подозрение врага | 0,58 с | При обнаружении цель ещё не считается подтверждённой до конца этого окна |
| Визуальная память после контакта | 2,4 с | Короткое окно сохранения последнего реально увиденного игрока |
| Шаги: присед / ходьба / бег / спринт | 0,94 / 0,60 / 0,42 / 0,30 с | Интервал звуковых событий; радиусы до 88 / 176 / 270 / 360 px до поправки поверхности |
| Уровень звука шагов | 13 / 34 / 66 / 91% | Присед / ходьба / бег / спринт; радиус отдельно масштабируется материалом |
| Звук оружия | 640 / 740 / 780 / 920 px | Обычное оружие / дробовик / Tesla / Panzerfaust или Rail Cannon |
| Звук броска гранаты игрока | 390 px | Отдельное событие шума и визуального жеста броска |
| Ближний удар / перезарядка / бросок оружия | 150 / 260 / 310 px | Отдельные звуковые события; бросок оружия также даёт визуальный импульс |
| Открытие двери / разбитое стекло | 360 / 820 px | Взаимодействие с дверью и разрушение наружного окна |
| Взрыв бочки / мины / Panzerfaust | 920 / 1250 / 1250 px | Передаётся через общий канал восприятия; цепная реакция сохраняет сторону-инициатора |
| Поправка укрытия к заметности | −19 / −9 пунктов | Присевший / стоящий игрок; выглядывание добавляет 22 пункта |
| Влияние заметности на зрение врага | ×0,72–×1,40 | Масштабирует дальность зрения; собаки и Geist используют отдельные сенсорные модели |
| Затухание шкалы шума | 31 пункт/с | Шум от шага/оружия постепенно исчезает |
| Затухание заметности | 43 пункта/с | Вспышки и визуальные события постепенно исчезают |
| Заметность в покое | 15% присев / 39% стоя | Базовая видимость до поправок укрытия/выглядывания |
| Заметность при движении | 29% присед / 61% ходьба / 81% бег / 96% спринт | Базовое значение до укрытия и временных визуальных импульсов |
| Позиция на HUD | Каждый кадр симуляции | Отображает мировую координату `X` и номер этажа |
| Пульс жизненной сигнатуры Geist | каждые 0,42 с; дальность 430 px | Сверхъестественное обнаружение, отдельное от обычного зрения/слуха |
| Память запахового следа | 11 с | Собачий след обновляется каждые 0,18 с; радиус обнаружения 350 px |
| Память звука собакой | 3,2 с | Собачье обоняние/слух работают независимо от обычной пехоты |
| Высота разбитого оконного проёма | 50 px | Окно 46 px + 4 px допуска; проход возможен только присев |
| Дверь: радиус взаимодействия | 76 px | Расстояние измеряется до центра двери |
| Урон тяжёлого луча турели | 2 HP | При нулевой броне; при наличии брони урон принимает броня по общему правилу |
| Поиск после потери подозреваемой цели | не менее 2,2 с | Проверяется последняя известная позиция |
| Обычная длительность расследования | 2,8 с | Базовый интервал для перемещающегося врага |
| Тревога от прожектора | 6,5 с | Общая отметка последней известной позиции для ближайшего отряда |
| Память овчарки о видимой цели | 5,5 с | После потери видимости собака ищет последнюю точку |
| Расследование звука собакой | 3,2 с | Шум задаёт направление расследования |
| Отслеживание запаха собакой | 4,6 с | Отдельный канал от зрения и звука |
| Отдых собаки сидя | 1,0–1,8 с | Часть цикла патрулирования |
| Отдых собаки лёжа | 2,0–3,8 с | Затем патруль меняет направление |
| Предупреждение гранаты Гренадёра | 1,35 с | Видимая телеграфия перед запуском; после броска есть время полёта |
| Перезарядка гранаты Гренадёра | 7,5 с | Между бросками за укрытие |
| Предупреждение ножа СС | 0,18 с | Короткое окно ближней атаки |
| Стрельба СС | 2,8 с | Обычная подготовка; подавляющий режим — 2,25 с |
| Предупреждение гранаты СС за укрытие | 8 с | Таймер особой тактической атаки |
| Атака Нюхача: рубящий удар / выпад | 0,68 / 0,82 с | Время подготовки когтевой атаки |
| Удар Охотника | 0,30–0,46 с | Левый/правый удар, двойная атака или тяжёлый удар |
| Появление Geist | 0,18 + 0,42 + 0,22 с | Исчезновение, телеграф точки появления, фаза появления |
| Повторный скачок Geist | 7,2–10,5 с | Случайный cooldown между скачками |
| Обычная встреча на дороге | 2,05–3,05 с | Таймер после успешного размещения; чуть ускоряется с дистанцией |
| Появление укрытия | 1,85–3,05 с | Попытка создания; базовый шанс появления — 45% |
| Обычный дорожный предмет | каждые 6,2–8,6 с | При неудачном размещении повтор через 0,7–1,15 с |
| Гарантированное здоровье | через 620–920 единиц дистанции | После успешного размещения; при блокировке повтор через 130–210 |
| Следующее здание | через 930–1280 единиц дистанции | После успешного размещения; при блокировке повтор через 180–260 |

### Платформы и лифты

- Вертикальная платформа: базовая высота `GROUND − 30`, ход 116, скорость фазы 0,82.
- Подъёмник крепости: `GROUND − 48`, ход 174, скорость фазы 0,56.
- Часовой подъёмник: `GROUND − 62`, ход 206, скорость фазы 0,68.
- Лифт движется по синусоидальной траектории; предмет, привязанный к платформе, следует за ней.
- Ступенчатая вертикальная группа состоит из 3 или 4 неподвижных площадок; горизонтальный шаг — 112, подъём каждой следующей ступени — 48. Верхняя ступень всегда содержит тайник, нижние могут содержать дополнительные предметы.
- Выбор вертикальной платформы использует порог 7% при дистанции больше 520 игровых единиц (на уровнях с отдельными более высокими типами лифтов их полосы вероятности резервируются раньше). Это увеличение на 1,5 процентного пункта относительно прежнего порога 5,5%. Вероятность ступенчатой конфигурации для выбранной вертикальной платформы теперь 42% вместо 40%.

## Дорожные объекты, препятствия и опасности

В пул укрытий добавлена бронированная огневая позиция (`field_emplacement`): широкая стальная ниша со смотровой амбразурой. Она блокирует актёров, пули и обзор и доступна игроку как дополнительное дорожное укрытие.

Размеры — базовые `ширина × высота` из `world-generation.js` в игровых единицах; фактическое размещение и доступность объекта зависят от столкновений и текущего участка мира.

| Объект | Размер | Поведение |
|---|---:|---|
| Бочка (`barrel`) | 37×52 | Взрывается, цепляет соседние бочки в радиусе цепной реакции |
| Обломки (`debris`) | 64×34 | Разрушаемая преграда |
| Воронка (`shell_crater`) | 112×32 | Низкое препятствие рельефа |
| Колючая проволока (`barbed`) | 86×43 | Разрушаемая заграда |
| Мина (`mine`) | 44×24 | При разрушении взрывается с радиусом не менее 190 |
| Электрическая установка (`electric`) | 40×116 | Периодически активируется; можно уничтожить |
| Бетонная заграда (`concrete`) | 68×104 | Разрушаемая преграда |
| Огненная ловушка (`flame`) | 58×92 | Периодически выпускает огонь; можно уничтожить |
| Навес (`overhang`) | 100×64 | Элемент геометрии уровня |
| Каменная колонна (`pillar`) | 48×174 | Высокая разрушаемая преграда |
| Противопехотные шипы (`caltrops`) | 72×22 | Низкая разрушаемая опасность |
| Прожектор (`searchlight`) | 58×196 | Сканирует сектор, обнаруживает игрока, разрушается после попаданий |
| Двойной прожектор (`searchlight_arc`) | 78×218 | Два согласованных луча, обнаружение и разрушение |
| Каменный страж (`stone_sentinel`) | 76×164 | Большой декоративный объект уровня |
| Сигнальная мачта (`signal_mast`) | 46×210 | Высокий объект, рядом формируется маршрут обхода |
| Полугусеничный транспорт (`halftrack`) | 132×66 | Крупная разрушаемая преграда |
| Мешки с песком (`sandbag`) | 112×42 | Разрушаемое укрытие/преграда |
| Бонусная платформа (`bonus_platform`) | 138×24 | Неподвижная высокая площадка |
| Готическая ступень (`gothic_step`) | 146×28 | Высокая неподвижная площадка и маршрут обхода |
| Вертикальная платформа (`vertical_platform`) | 132×24 | Движущийся подъёмник или часть ступенчатой группы |
| Подъёмник крепости (`fortress_lift`) | 156×30 | Большая движущаяся платформа |
| Часовой подъёмник (`clockwork_lift`) | 148×32 | Длинный подъёмник с большим ходом |
| Готическая колонна (`gothic_column`) | 58×184 | Вертикальное укрытие, блокирует актёров, пули и обзор |
| Арка-реликварий (`reliquary_arch`) | 126×172 | Вертикальное укрытие, блокирует актёров, пули и обзор |

Дополнительно генерируются тактические укрытия: полевая огневая ниша, кусты, низкий/высокий бетонный блок и перевёрнутый бронетранспортёр. Они останавливают движение и обычные снаряды, а непрозрачные укрытия закрывают линию видимости. Для прожекторов, двухголовых прожекторов и сигнальной мачты создаётся дополнительная зона обхода.

## Предметы и сокровища

| Подбор | Эффект / ценность |
|---|---|
| Здоровье (`health`) | +1 HP, максимум 5 |
| Броня (`armor`) | До +35, максимум 100 |
| Граната (`grenade`) | +1, максимум 2 |
| Боеприпасы (`ammo`) | Пополняют текущий доступный ствол |
| Патронная лента (`ammo_belt`) | Дважды применяет обычное пополнение боеприпасов |
| Оружие (`weapon`) | Разблокирует найденный вид оружия |
| Золото (`gold`) | 250 очков |
| Золотой идол (`gold_idol`) | 420 очков |
| Золотые часы (`gold_watch`) | 540 очков |
| Золотая реликвия (`gold_reliquary`) | 760 очков |
| Золотая корона (`gold_crown`) | 980 очков |
| Знак Чёрного солнца (`gold_black_sun`) | 1320 очков |
| Секретные документы (`secret_documents`) | 6000 очков; размещаются только в допустимом верхнем помещении/секретном сундуке |

Предметы слегка покачиваются: вертикальное смещение рассчитывается синусоидально с амплитудой 5 игровых единиц. Неиспользуемые из-за полного здоровья/брони/боезапаса предметы остаются на уровне.

## Звук и музыкальное состояние

`audio-manager.js` — единая точка управления звуком: он владеет фоновым аудиофайлом, Web Audio движком эффектов, профилями оружия, общим mute и громкостью. `audio-runtime.js` оставлен как совместимый фасад для старых импортов. Музыка запускается после пользовательского действия, зациклена в игровом процессе и останавливается на паузе/в меню.

`music-state-director.js` выбирает `explore`, `alert`, `combat` или `boss` по состоянию ближайших врагов на этаже игрока. Состояние `boss` включается при присутствии Ubermutant; активная тревога/атака переключает соответствующие музыкальные уровни громкости. Основная композиция — оригинальный 96-секундный `Black_Sun_Citadel_Siege_Overture.mp3`. Голосовые реплики и отдельные музыкальные stems пока не добавлены.

У каждого из семи слотов оружия собственный тембр и частотный профиль трёх механических событий: начала перезарядки, установки/фиксации магазина и пустого щелчка. Для Panzerfaust используется отдельный звук досылания и фиксации ракеты; у Rail Cannon после разряда звучит уникальный цикл перезарядки конденсатора. Эти специальные механизмы не имитируют обычный съёмный магазин. Выстрелы, двери, золото, попадание в голову, Geist, Tesla, ракеты, собачий лай/рычание/укус, взрывы и короткие радиопомехи радиобункера синтезируются через Web Audio API. Радио слышно только внутри соответствующего здания и не повторяется слишком часто.

Дальний замок увеличен на 20% относительно предыдущего масштаба (`0.9` → `1.08`) и остаётся привязанным основанием к уровню игрового грунта.

## Консоль разработчика

Откройте DevTools браузера и используйте глобальный объект `WolfGame`:

| Команда | Назначение |
|---|---|
| `WolfGame.help()` | Справка по доступным командам |
| `WolfGame.list()` | Архетипы, оружие, здания, укрытия и интерьерный декор |
| `WolfGame.spawnEnemy('grenadier', 90)` | Создать врага указанного типа |
| `WolfGame.spawnEnemyGroup('ss', 4, 86)` | Создать группу из четырёх SS с интервалом 86 px |
| `WolfGame.spawnWave('wehrmacht', 6, 72)` | Псевдоним группового спавна |
| `WolfGame.spawnCover('armoured_emplacement', 90)` | Создать бронированную огневую позицию |
| `WolfGame.spawnCover(90, 'bunker')` | Создать выбранный вариант укрытия |
| `WolfGame.spawnRadioBunker(220)` | Создать радиобункер с контрольной комнатой и радиоаппаратом |
| `WolfGame.spawnEnemyOnFloor('sniffer', buildingId, 2)` | Создать врага на указанном этаже существующего здания |
| `WolfGame.setPlayerVitals({hp:5, armor:100})` | Задать проверяемые значения здоровья и брони игрока |
| `WolfGame.setWeaponAmmo('mp40', {ammo:30, reloads:3})` | Задать магазин и запас патронов выбранного оружия |
| `WolfGame.setSeed(12345)` | Запустить воспроизводимый забег с seed |
| `WolfGame.getSeed()` | Получить seed текущего забега |
| `WolfGame.setPerformanceProfiling(true)` | Включить сбор метрик |
| `WolfGame.setDevHud(true)` | Показать dev HUD |
| `WolfGame.setDevHud(false)` | Скрыть dev HUD |
| `WolfGame.getPerformanceStats()` | Времена симуляции/рендера, p95, сущности и медленные кадры |
| `WolfGame.getEventJournal()` | Получить журнал событий текущего забега |
| `WolfGame.recordEvent('ai-note', { id: 7 })` | Добавить пользовательскую метку в журнал |
| `WolfGame.clearEventJournal()` | Очистить журнал |
| `WolfGame.setSlowFrameThreshold(30)` | Изменить порог медленного кадра в мс |

`spawnEnemyGroup` принимает тип, количество (1–20), расстояние между бойцами и необязательные параметры; `spawnEnemyOnFloor` проверяет ID здания, индекс этажа и границы комнаты; `setPlayerVitals` и `setWeaponAmmo` проверяют значения по максимальным пределам сущности; `spawnCover` позволяет явно выбрать `armoured_emplacement`, `bunker`, `field_niche`, `bush`, `wreck`, `concrete`, `high` или `low`. Трёхэтажная Чёрная Солнечная Цитадель получила уникальный верхнеэтажный объект `black_sun_reliquary` — узкий обсидиановый постамент с бронзовой клеткой и парящим осколком руны.

Dev HUD показывает время обновления и рендера, количество врагов, снарядов, эффектов/частиц и накопленное число проверок объектов. Профилировщик хранит до 24 кадров, превысивших порог (по умолчанию 24 мс). Журнал хранит ограниченную историю событий с порядковым номером, игровым временем и seed. Это не полная запись ввода и не проигрыватель забега.

## Справочные документы проекта

- `ARCHITECTURE.md` — устройство модулей и потоков обновления.
- `CHANGELOG.md` — история изменений версий.
- `ARCHITECTURE_RECOMMENDATIONS.md` — технические рекомендации по развитию.
- `STEALTH_AND_WOLF3D_DESIGN.md` — концепт развития стелса и классического HUD; предложения в нём не следует считать уже реализованными функциями.
- `QA_REPORT.md` — автоматизированный отчёт по качеству.
- `CLEANUP_REPORT.md` — точный список удалённых legacy-файлов и инструкция по очистке старой папки.
- `PHASER4_ASSESSMENT.md` — отдельная оценка целесообразности Phaser 4.

## Экспериментальные спрайты Бласковица

Новый необязательный pixel-art renderer можно включить кнопкой `PLAYER: CANVAS / SPRITE` или клавишей `F3`; также поддерживается параметр `?playerSprites=1`. Sprite-режим загружает один полнотелый атлас 6×7 (42 кадра) и отдельный оружейный атлас 5×7 с семью уникальными моделями оружия. Canvas-рендерер остаётся режимом по умолчанию; hitbox 42×86, физика и управление не изменяются.

HUD-портрет построен из того же арта. Смерть проходит анимацию удара/падения; взрыв или мина превращают игрока в анимированную гору пепла. Сцена смерти удерживается 5 секунд, затем выводится Game Over. Подробности и карта кадров: `PLAYER_RENDER_MODES.md` и `SPRITE_ANIMATION_ROADMAP.md`.

## Диагностика экспериментальных спрайтов

С Live Server открой `http://127.0.0.1:5500/index.html?playerSprites=1` (если Live Server выбрал другой порт, используй именно его). Адрес без `?playerSprites=1` запускает обычный рендерер. В консоли браузера должно появиться сообщение `[Blazkowicz sprites] Экспериментальный рендерер включён`. Основной атлас: `/assets/sprites/blazkowicz/blazkowicz-full-atlas.png`; оружие: `/assets/sprites/weapons/weapons-atlas.png`.

## Enemy suppression and return-fire balance

Player gunfire still alerts enemies and near-misses still update their search/last-known-position behaviour. Near-misses no longer reset the enemy's accumulated ranged aim wind-up. Confirmed hits may accelerate the first return shot, but this boost is throttled per enemy (0.85 seconds), so a stream of bullets cannot continually pin the return-fire cooldown. A committed pending attack is not rewritten by ordinary projectile hits.

Regression coverage: `tests/enemy-suppression-balance.test.mjs`.


Режимы рендеринга и death-sequence: `PLAYER_RENDER_MODES.md`; карта кадров и дальнейшая полировка: `SPRITE_ANIMATION_ROADMAP.md`; оценка Phaser 4: `PHASER4_ASSESSMENT.md`.


## Вступительный комикс 4.14.0 / R27

При первом запуске показывается новый лист из шести кадров в стилистике состаренного военного графического романа. Пустые речевые облака заполняются русскими репликами интерфейса: выход AUSGANG всё ещё внутри периметра; затем идут воспоминание о Ричарде Уэсли («Агент Один»), его последнее поручение о встрече с Кесслером у лесопилки за рекой, продолжение побега и вид на долину уже за стенами. Комикс не показывает встречу с Кесслером — она остаётся будущим событием игры. Пропуск запоминается в localStorage. Повторный показ через существующее API: `WolfGame.showIntro()`. Лист находится в `assets/story/comic-intro.webp`; реплики и вёрстка — `js/modules/ui/comic-intro.js` и `styles.css`.

## Режимы рендеринга игрока

Canvas остаётся отдельной процедурной моделью. Sprite — экспериментальный PNG-рендерер, включаемый `?playerSprites=1` или существующим переключателем. При загрузке PNG Sprite временно использует Canvas, а после загрузки переключается на атлас. Вооружённая верхняя часть и анимируемые ноги теперь берутся из одного канонического атласа и имеют общую точку опоры; оружие крепится к существующей двухручной позе, дополнительные ладони не рисуются. Кадры подъёма/спуска очищены от встроенной нарисованной лестницы, чтобы оставалась только лестница уровня.


## R29.1 comic update

The six Russian intro monologues were rewritten and repositioned higher in their illustrated speech bubbles. The RTCW dossier now correctly names Operation Resurrection and its three parts — The Dig, Return to Castle Wolfenstein, and Heinrich — while keeping Helga von Schabbs and Nachtsonne in separate source threads. See `STORY_CONTINUITY.md`, `QA_REPORT.md`, and `qa/comic-intro-r29.1-static-preview.png` for details and verification limits.


## R30 — Geist atlas, achievement toasts and campaign foundations

R30 adds a 20-frame original pixel-art Geist atlas, uses the existing combat/death event for the first-Geist-kill achievement, and displays newly unlocked achievements through a queued Steam-inspired toast. The three global additions are `ОХОТНИК НА ПРИВИДЕНИЙ`, `РАКЕТА НЕ ВЗЛЕТИТ` and `ПЕРВАЯ ГЛАВА`. The last two are wired to the Chapter 1 confirmed-event director; they are not earned by reaching a distance marker alone.

The Blazkowicz weapon-ready pose now restores its forearm and glove from action-atlas frame 7 into full-atlas frame 24. The runtime still uses one full-body player atlas and the separate weapon-only atlas; no second arm rig is introduced.

A versioned campaign-save/objective/encounter director is included, but **Story Mode is not yet a playable menu option**. The authored Totenkopf complex, river/bridge, Tesla/radio consequences, Kessler NPC and final cutscene remain outstanding. See `IMPLEMENTATION_STATUS_R30.md` for the exact boundary between delivered foundations and unfinished gameplay.

# Текущее состояние — Stage 4.5.2

## Исправление схемы состояния

`gameState` остаётся запечатанным фасадом (`Object.seal`). Все доступные для записи поля должны быть объявлены в `STATE_FIELDS` и иметь backing binding в `js/game.js`. Флаг `exitWallBlocked` зарегистрирован как boolean-поле; `run-session.js` может безопасно сбрасывать его при каждом новом забеге.

Ниже перечислены актуальные контракты текущей версии. Более ранние секции документа описывают исторические реализации на момент соответствующих этапов; при расхождении приоритет имеет этот раздел.

- `enemy-flank-planner.js` реализует наземный манёвр `approach → sidestep-out → cross → sidestep-in`. Враг сохраняет `y = floorY`; визуальный `flankDepthOffset` перемещает спрайт только в переднюю глубинную полосу, не меняя высоту/уровень пола. При пересечении временно игнорируется лишь выбранное укрытие, а остальные стены, двери и препятствия проверяются swept-коллизией.
- Планировщик распределяет слоты фланга для нескольких врагов, учитывает ширину тела и останавливает маршрут перед дополнительной стеной. Если игрок покинул исходное укрытие или безопасный путь не найден, враг переходит в `yield`, разрывает пересечение и не продолжает движение через игрока.
- `cover-system.js` разрешает обход только выбранного укрытия во время фазы `cross` при активном `flankDepthOffset`. `game.js` использует `isCoverFlankLocked()` для блокировки выглядывания и горизонтального перемещения игрока во время бокового прохода. `enemy-update-system.js` подавляет атаки и контактный урон на всём протяжении активного манёвра.
- `enemy-perception.js` хранит состояния `patrol`, `suspicion`, `search`, `alert`. При обычном визуальном обнаружении враг около 0.58 с находится в подозрении и не атакует; потеря цели переводит его к расследованию последней известной позиции; подтверждённая тревога разрешает атаку. Попадание по врагу и обнаружение лучом прожектора поднимают тревогу немедленно. `enemy-renderer.js` размещает компактный маркер состояния сбоку от туловища и переносит его на левую сторону у правого края экрана.
- `searchlight_arc` зарегистрирован в `world-generation.js`/`environment-spawn.js`, имеет две подвижные головы и два конуса в `effects-renderer.js`; `spotlight-system.js` вычисляет оба угла, `enemy-perception.js` проверяет каждый конус, а урон/разрушение проходит через общие пути взаимодействия с прожекторами.
- `player-damage-system.js` является единым шлюзом входящего урона и блокирует его при `stairBuildingId`, `stairTravel`, незавершённом `stairProgress`, `climbTargetY` или `climbBuildingId`. Это защищает игрока на всём протяжении перехода между площадками.
- `player-update-system.js` разрешает обратный спринт с начала забега. `environment-collision-system.js` обрабатывает стартовый `secret_exit` с `solidForPlayer`: при контакте ворота фиксируются перед игроком, `worldSpeed` останавливается, а удерживаемое движение назад блокируется до отпускания клавиши. Выход остаётся прозрачным для трассировки выстрелов, чтобы не менять прежние правила попаданий. `enemy-update-system.js` применяет `Math.abs(scroll)` к уличным сущностям, чтобы обратная прокрутка не уводила видимых врагов в неверную сторону; сущности интерьеров используют подписанный scroll.
- `world-renderer-systems.js` восстановлен из Stage 4.4.0 для возврата прежней композиции дальнего фона, положения замка и силуэтов крыш/башен. Локальная геометрия зданий управляется отдельно в `building-renderer.js`.
- `enemy-renderer.js` сохраняет исходный габарит Гренадёра и собаки: Гренадёр отрисовывает широкую органическую мускулатуру, следы экспериментов и открытые участки кожи внутри прежнего envelope; корни ушей собаки перекрывают верхний контур головы. Hunter получил открытые руки и участки торса при минимальной броне на груди и ногах; солдатам добавлено связующее перекрытие таза/верхних бёдер в том же transform-контексте, что и анимация ног.
- Свободный обратный спринт, твёрдая коллизия AUSGANG, боковые маркеры состояний, трёхфазное восприятие и наземный фланг покрыты регрессионными тестами в `tests/stage450-grounded-stealth-and-stairs.test.mjs`, `tests/stage451-background-exit-and-awareness.test.mjs` и связанных тестовых файлах.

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
12. `hud`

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
- `enemy-ai.js` — координатор решений: объединяет выбор цели, восприятие и навигацию для одного врага.
- `enemy-targeting-system.js` — факты выбора цели: этаж, дистанция, смещение и состояние скрытности.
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

`world-renderer.js`, `world-renderer-systems.js`, `building-renderer.js`, `building-roof-renderer.js`, `enemy-renderer.js`, `player-renderer.js`, `weapon-renderer.js`, `environment-renderer.js` и `effects-renderer.js` отображают состояние, не обновляя симуляцию. Рендереры синхронизируют зависимости один раз в рамках кадра и сохраняют независимую синхронизацию для прямых вызовов. `audio-system.js` и `weapon-audio.js` обслуживают звуковые эффекты.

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
- `index.html` и `styles.css` содержат обновлённый брифинг и адаптивные карточки функций; `README.md`, `CHANGELOG.md` и `QA_REPORT.md` описывают Stage 4.9 и текущие console aliases.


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
- `validateBuildingBlueprint()` continues to reject every `outer` door whose `floor !== 0`; regression coverage iterates over all nine archetypes and explicitly checks the third-floor Citadel doors.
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

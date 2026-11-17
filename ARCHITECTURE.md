# Архитектура — Escape from Castle Wolfenstein v12 Stage 3.1.1

## 1. Границы и принципы

`index.html` загружает `js/game.js` как ES module. `game.js` — composition root: создаёт state facade, игровые фабрики и renderer pipeline, связывает их через dependency injection, подключает устройства ввода и запускает цикл. В версии Stage 3.1.1 файл занимает **562 строки**. Entry point связывает модули и содержит оставшуюся legacy world-update транзакцию; поэтапное выделение её фаз запланировано отдельно.

Системные модули не импортируют `game.js`. Статический скрипт `npm run check` проверяет относительные пути, синтаксис, отсутствие import cycles и прямых импортов `game.js` из других файлов внутри `js/`.

Верхнеуровневый доступ к состоянию проходит через `game-state.js`. Система предоставляет проверенные getter/setter-поля и frozen snapshot верхнего уровня. Для совместимости с существующей симуляцией вложенные объекты игрока и записи массивов остаются изменяемыми системами, которым передан state facade; это не глубокая immutable-store модель.

## 2. Dependency graph

Ниже показаны основные зависимости. Связи с пометкой DI означают передачу фабрики/функции через параметры, а не прямой ES import.

```mermaid
flowchart TD
  HTML[index.html] --> GAME[js/game.js · composition root]
  GAME --> STATE[game-state.js]
  GAME --> LOOP[game-loop.js]
  GAME --> CONFIG[game-config.js · frozen definitions]
  GAME --> RUNTIME[weapon-runtime.js]
  GAME --> SIM[simulation.js]
  GAME --> WEAUDIO[weapon-audio.js]
  GAME --> SPAWN[enemy-spawn.js]
  GAME --> DEATH[enemy-death.js]
  GAME --> ENEMYUPDATE[enemy-update-system.js]
  ENEMYUPDATE --> PERCEPTION[enemy-perception.js]
  ENEMYUPDATE --> NAV[enemy-navigation.js]
  DEATH --> DAMAGE[damage-system.js]
  DEATH --> REWARDS[building-rewards.js]
  GAME --> BUILDPOP[building-population.js]
  GAME --> BUILDLOOT[building-loot.js]
  GAME --> ENVPOP[environment-spawn.js]
  GAME --> COLLISION[world-collision.js]
  BUILDPOP -. DI .-> BUILDGEN[building-generation.js]
  ENVPOP -. DI .-> WORLDGEN[world-generation.js]
  COLLISION -. DI .-> COVER[cover-system.js]
  GAME --> HUD[hud-system.js]
  GAME --> BUS[input-command-bus.js]
  GAME --> KEYBOARD[keyboard-input.js]
  GAME --> MOUSE[mouse-input.js]
  GAME --> TOUCH[touch-input.js]
  KEYBOARD -. commands .-> BUS
  MOUSE -. commands .-> BUS
  TOUCH -. commands .-> BUS
  GAME --> WR[world-renderer.js]
  WR --> WRS[world-renderer-systems.js]
  WR --> BR[building-renderer.js]
  WR --> PR[player-renderer.js]
  WR --> WRPN[weapon-renderer.js]
  WR --> ER[enemy-renderer.js]
  WR --> ENVR[environment-renderer.js]
  WR --> FX[effects-renderer.js]
  PR --> PC[player-controller.js]
```

Дополнительные leaf-модули (combat, geometry, projectile, audio, spotlight) подключаются непосредственно composition root или передаются конкретным системам. Ни один игровой модуль не создаёт обратную зависимость на entry point.

## 3. Порядок инициализации

1. Браузер загружает `index.html`, CSS и `js/game.js`; создаются Canvas context, константы мира и ссылки на DOM.
2. Создаётся `gameState` facade, привязанный к внутренним полям runtime. Неизменяемые определения оружия/врагов импортируются из `game-config.js`; mutable weapon runtime создаётся через `weapon-runtime.js`, начальное состояние игрока — из `player-state.js`.
3. Инициализируются аудио и чистые combat/geometry helpers: hitbox, projectile, explosion, cover, world geometry, stair traversal и spotlight.
4. Создаются enemy spawn/death/update systems. Enemy update получает функции восприятия, навигации, столкновений, урона и звука через DI.
5. Создаются building population, building loot, environment spawn и world collision systems. Их фабрики получают генераторы геометрии, spawn callbacks и cover policy явно.
6. Создаются HUD snapshot/render functions.
7. Создаются специализированные Canvas renderers, затем `world-renderer.js` связывает их в порядок отрисовки.
8. Создаётся input command bus; keyboard, mouse и touch adapters получают его экземпляр. Каждое касание сохраняет свой источник удерживаемой команды.
9. Инициализируются overlay, viewport sizing, player и оружейные боезапасы.
10. `simulation.js` оборачивает legacy world-update callback: проверяет активность симуляции и ограничивает delta time до 0.05 s. `game-loop.js` вызывает coordinator и `worldRenderer.render()`.

## 4. Состояние и обновление

### `game-state.js`

`createGameState(bindings)` создаёт sealed facade с проверкой типов основных полей. Для числовых значений требуется конечное число, для коллекций — массив, для `state` — одно из `start`, `playing`, `paused`, `gameover`. `snapshot()` возвращает frozen shallow snapshot полей. Функция `replaceCollection` сохраняет identity общего массива, когда это требуется адаптерам.

Игровые системы получают facade или подмножество аргументов фабрики. Сам `game-state.js` не импортирует runtime и не знает о DOM.


### `simulation.js` — coordinator Stage 3.1.1

`createSimulation({ update, shouldUpdate, maxDelta })` — переходный координатор симуляции. Он проверяет, что симуляция активна, отбрасывает невалидный/неположительный dt и ограничивает шаг сверху. Сейчас в него передаётся одна существующая `updateWorld(dt)` транзакция из `game.js`: это намеренно сохраняет её взаимозависимый порядок без рискованного механического разрезания. Следующий этап сможет заменить callback на список явно упорядоченных систем, не меняя контракт `game-loop.js`.

### `weapon-runtime.js` и `game-config.js`

`game-config.js` экспортирует frozen definitions оружия. `game.js` создаёт отдельные mutable runtime-записи через `createWeaponRuntime()`, поэтому изменение `ammo`/`reloads` в прохождении больше не меняет импортированную конфигурацию. `resetWeaponRuntime()` восстанавливает боезапас из definition. Текущая политика резервных магазинов сохранена: `[4, 2, 4, 4, 0, 0, 2]` по слотам оружия.

Runtime-объекты сохраняют прежнюю плоскую форму (`name`, `mag`, `ammo`, `reloads`, `kind` и т. д.), чтобы существующие combat, HUD, pickup и inventory helpers не требовали одновременного переписывания.

### `weapon-audio.js` — Rail Cannon

`createWeaponAudio()` предоставляет отдельный `railCannonShot()`: короткий rising capacitor charge, нисходящий sawtooth discharge, низкочастотный импульс и короткий высокочастотный transient. При стрельбе из слота Rail Cannon вызывается этот профиль вместо общего `sfxShot()`. PANZERFAUST, Tesla Gun и остальные звуки не менялись. Звук синтезируется через существующий Web Audio facade, внешние audio assets не добавлялись.

### `game-loop.js`

- фиксированный симуляционный шаг: `1/60` секунды;
- максимальная учитываемая длительность одного кадра: `0.1` секунды;
- максимум шесть шагов симуляции за кадр;
- при превышении лимита остаточный backlog сбрасывается по модулю шага, не создавая spiral of death;
- когда `shouldUpdate()` ложно (например, внутриигровая пауза), симуляция не обновляется, но отрисовка продолжает отображать меню/состояние паузы;
- при `visibilitychange` в hidden цикл приостанавливается; при возвращении сбрасывается timestamp и не симулируется время скрытой вкладки.

Сохранение исходной скорости обеспечивается передачей update фиксированного шага 60 Hz. Внутри игрового `update` остаётся дополнительная локальная защита delta time.

## 5. AI и противники

| Модуль | Ответственность |
|---|---|
| `enemy-spawn.js` | выбор архетипа, размеры, безопасные координаты, лимит гарнизона/соседства, caps Geist и Ubermutant |
| `enemy-perception.js` | обнаружение, скрытие за укрытиями/дверьми, last-known position, обнаружение прожектором |
| `enemy-navigation.js` | патруль, investigate, движение к последней позиции, дверные и этажные переходы |
| `enemy-update-system.js` | пошаговое обновление врагов, связывание perception/nav/combat callbacks |
| `enemy-death.js` | единый урон/смерть, очки, дроп, удаление из гарнизона, одноразовая награда Ubermutant |
| `enemy-attack-system.js` | формирование вражеских атакующих снарядов |
| `enemy-ai.js` | backward-compatible re-export прежних helper API из perception/navigation |
| `damage-system.js` | применение урона и claim смерти ровно один раз |
| `combat-hitboxes.js` | зоны головы/корпуса Hunter, Grenadier и овчарки; классификация попаданий |

## 6. Здания, добыча и мир

| Модуль | Ответственность |
|---|---|
| `building-generation.js` | пять архетипов здания: планировка комнат, этажи, двери, лестницы, перегородки, декор, допустимые точки сундуков |
| `building-population.js` | гарнизоны, гарантированные мутанты, размещение предметов/сокровищ и привязка к зданию |
| `building-loot.js` | интеракция с дверями и сундуками; сундук открывается и выдаёт добычу один раз |
| `building-rewards.js` | единый decrement гarrison и однократный бонус за зачистку |
| `environment-spawn.js` | дорожные укрытия, препятствия, вертикальные set pieces, шаблоны встреч и pickups |
| `world-generation.js` | справочник размеров obstacles и конвертация `gothic_column`/`reliquary_arch` в cover objects |
| `world-collision.js` | trace/segment collision с cover, закрытыми дверями, геометрией здания и obstacle |
| `cover-system.js` | геометрия укрытий, LOS/снаряды, столкновения актёров, peek и боевой хитбокс игрока |
| `explosion-system.js` | отбор целей взрыва по радиусу, этажу и line-of-sight |
| `geometry.js` | пересечения и swept rectangle |

Population policy отделена от blueprint geometry. Генераторы геометрии не создают AI-состояния; population-фабрика получает spawn callbacks через DI. Система collision получает cover predicate через DI и не импортирует игровые координаторы.

## 7. Отрисовка

`world-renderer.js` — композитор порядка рендеринга. Он не выполняет физическое обновление. Отдельные отрисовщики:

| Модуль | Содержимое |
|---|---|
| `world-renderer-systems.js` | фон, небо/ландшафт, кэш фона, динамические тени и задний план |
| `building-renderer.js` | фасады, комнаты, двери, сундуки и интерьерные декорации |
| `player-renderer.js` | модель игрока, поза лестницы, анимации, визуальный слой оружия |
| `weapon-renderer.js` | модели оружия, muzzle flash, снаряды и визуальные следы |
| `enemy-renderer.js` | модели и состояния врагов, включая специальные archetypes |
| `environment-renderer.js` | obstacle, cover, pickups и опасные элементы окружения |
| `effects-renderer.js` | дым, частицы, взрывы, Tesla/энергия, spotlight FX и визуальные overlays |
| `uber-mutant-renderer.js` | базовый процедурный спрайт Ubermutant, используемый другими отрисовщиками |

`player-renderer.js` использует `getPlayerRenderPose` из `player-controller.js`; weapon renderer передаётся ему как зависимость. Рендер-проходы используют переданный Canvas context и читают state; тест сравнивает snapshot до и после полного composition render и проверяет отсутствие изменения state.

## 8. Ввод и HUD

`input-command-bus.js` предоставляет общий набор действий и source-counted удержания. Клавиатура, мышь и touch — адаптеры. Один pointer освобождает только собственные команды, не отменяя удержания другого пальца/устройства. Дискретные действия (`interact`, `reload`, `grenade`, `melee`, переключение оружия) маршрутизируются через handler map.

`hud-system.js` отделяет создание HUD snapshot (числа, выбранное оружие, здоровье, броня, гранаты, статус) от записи текста в DOM. Мобильные контролы и overlay остаются в HTML/DOM-слое entry point; CSS не переносился в JavaScript.

## 9. Каталог всех ES-модулей

| Файл | Назначение |
|---|---|
| `audio-system.js` | аудио facade поверх Web Audio |
| `building-generation.js` | blueprint пяти типов зданий |
| `building-loot.js` | открытие сундуков и дверей, дроп сундука |
| `building-population.js` | гарнизоны зданий и предметы внутри |
| `building-renderer.js` | визуализация зданий и интерьеров |
| `building-rewards.js` | однократная награда за зачистку |
| `combat-hitboxes.js` | анатомические hitbox и headshot classification |
| `cover-system.js` | укрытия, peek, line-of-sight и cover collision |
| `damage-system.js` | damage application и death claim |
| `effects-renderer.js` | эффекты и атмосфера Canvas |
| `enemy-ai.js` | backward-compatible AI exports |
| `enemy-attack-system.js` | вражеские projectile patterns |
| `enemy-death.js` | единая смерть и наградная транзакция |
| `enemy-navigation.js` | поведение движения и investigation |
| `enemy-perception.js` | восприятие, last-known position, searchlight alert |
| `enemy-renderer.js` | отрисовка врагов |
| `enemy-spawn.js` | выбор типа, safe spawn, caps |
| `enemy-update-system.js` | композиция пошагового AI update |
| `environment-renderer.js` | obstacle, cover и pickup rendering |
| `environment-spawn.js` | encounter/obstacle/cover/pickup generation |
| `explosion-system.js` | радиальный отбор целей взрыва |
| `game-config.js` | frozen definitions оружия и конфигурация врагов |
| `weapon-runtime.js` | mutable runtime боезапаса, независимый от definitions |
| `weapon-audio.js` | отдельный synthesized Rail Cannon discharge |
| `simulation.js` | активность симуляции и контракт delta time для world update |
| `game-loop.js` | fixed-step loop, pause и visibility suspension |
| `game-state.js` | проверяемая facade состояния игры |
| `geometry.js` | общие геометрические проверки |
| `hud-system.js` | HUD snapshot и DOM presentation |
| `input-command-bus.js` | единая маршрутизация и source counting input |
| `keyboard-input.js` | клавиатурный адаптер |
| `mouse-input.js` | мышь, pointer aim и fire adapter |
| `player-combat.js` | muzzle pose и генерация player projectile |
| `player-controller.js` | лестницы, вертикальный переход и render pose |
| `player-renderer.js` | отрисовка Бласковица |
| `player-state.js` | фабрика состояния игрока |
| `projectile-system.js` | обновление снарядов |
| `spotlight-system.js` | pose прожектора и проверка конуса света |
| `touch-input.js` | multi-pointer/multi-touch адаптер |
| `uber-mutant-renderer.js` | спрайт Ubermutant |
| `weapon-renderer.js` | отрисовка оружия и снарядов |
| `world-collision.js` | столкновения мира и traceWorldImpact |
| `world-generation.js` | dimensions obstacles и вертикальные cover types |
| `world-renderer-systems.js` | фон, задний план и dynamic shadows |
| `world-renderer.js` | композиция всех Canvas renderers |

## 10. Проверки и дальнейшие ограничения

Запуск тестов и фактические результаты перечислены в `QA_REPORT.md`. Все 37 автоматических unit-тестов проходят; статический анализ проверяет 49 файлов JavaScript внутри `js/`. Browser smoke test и мобильный эмулятор в этой среде не были подтверждены; это явно отражено в QA, поэтому статические тесты не приравниваются к ручной игровой сертификации.

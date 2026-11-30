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

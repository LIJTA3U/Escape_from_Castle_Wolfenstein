> **Текущий статус R68 / runtime 4.61.0:** Endless Mode остаётся режимом по умолчанию; Story Mode использует тот же runtime и содержит завершённую Chapter I (Totenkopf → V2 sabotage → Full Alert/эвакуация → физическая переправа → лесопилка → сцена Кесслера). Режимы используют общий экранный anchor и baseline замка. HUD портрет остаётся Canvas-only и использует общую со спрайтовым ригом палитру волос. Добавлена высокая стена, преодолеваемая только прыжком с разбега; сохранение медальона Книжника проверяется после Continue. Справочник механик и таймингов собран в `README.md`; детали см. в `CHANGELOG.md`. Следующие главы и отдельная карта не реализованы.

# Предложение: разделение Endless и Story Mode

Документ описывает архитектуру двух режимов и актуальную реализацию R36 (основа главы I — R35). Endless и Story Mode используют общую симуляцию; R36 снижает долю собак в общих случайных таблицах на 0,5 процентного пункта, не меняя авторские сюжетные появления. Story Mode включает Totenkopf, Full Alert, эвакуацию, checkpoints, реку, переправу, лесопилку и финальную встречу с Кесслером. Глава I завершается только после финальной внутриигровой сцены; следующая глава пока отсутствует. Kessler sprite — оригинальная reference-guided интерпретация без запрещённой символики, а не официальная извлечённая модель.


## R36 — current implementation boundary

- R36 does not add campaign content. It retains the R35 Story Mode route and results/achievement commit, and adds a shared −0.5 percentage-point reduction to random dog selection in enemy pools, paired encounters, the dog-and-mine pattern and Iron Bastion non-mutant guard selection. Explicit authored/scripted dog placements remain unchanged.
- Endless remains the default menu mode and uses the same common runtime. Its procedural dog chance receives only the explicitly requested small adjustment; no Endless progression, scoring, map cadence or difficulty rules were changed. Story-authored set pieces remain gated by Story state.
- Automated chapter state-graph tests and all legacy test suites pass. The full in-browser chapter walkthrough remains unverified due to Chromium startup/navigation timeout.

## R35 — historical implementation boundary

- Story Mode reaches the authored sawmill only after the physical `riverCrossed` fact. Kessler is a one-time NPC in the shared environment renderer; the final meeting can be started only after objective and interaction prerequisites.
- R35 adds a deterministic in-world cinematic state machine and a results overlay. It uses shared game camera/render, input-command bus, AudioManager, CampaignSave and global progression services.
- `chapterComplete` and `chapter1_complete` are committed once after the scene's final state or safe skip. Reload during an unfinished scene clears the transient state and permits a clean restart; reload after completion does not replay the finale.
- Endless does not create the authored sawmill or finale. The next Story chapter is not implemented and the results action is disabled.
- CampaignSave v3 migrates into v4; global achievements remain in the existing progression store.

## R34 — historical implementation boundary

The existing Endless runtime remains the shared simulation owner. R34 adds story-owned event orchestration and authored set-pieces without duplicating physics, AI, combat, rendering or audio. `CampaignSave` v1/v2→v3 migration preserves existing objective/destruction facts and adds serializable wave, lockdown, checkpoint and river/bridge state. The story route extends from the opposite river bank to the sawmill yard. A floor-anchored Kessler actor can be approached and marked scene-ready; the exact Old Blood likeness and the chapter finale are not yet approved/implemented.

## 1. Главный принцип

Оставить существующий бесконечный забег как отдельный режим и добавить сюжетную кампанию поверх уже существующих игровых систем. Не создавать две копии физики, AI, оружия, укрытий, вертикального перемещения или рендереров.

Общий runtime должен получать конфигурацию режима:

```js
{
  mode: 'endless' | 'story',
  seed: number,
  chapterId: string | null,
  difficulty: 'normal' | 'hard',
  checkpointId: string | null
}
```

R30 уже добавляет `mode` и `chapterId` в `STATE_FIELDS` с совместимыми значениями по умолчанию (`endless` / `null`). Полная конфигурация режима, seed/difficulty/checkpoint binding и переключение провайдеров мира остаются отдельной задачей.

## 2. Endless Mode — бесконечный забег

Сохранить текущий игровой цикл без сюжетных ограничений:

- процедурная генерация зданий, противников, платформ, укрытий и предметов;
- рост сложности по дистанции и времени;
- случайный состав гарнизонов в рамках правил каждого архетипа;
- рекорд дистанции, очков и времени;
- seed забега для воспроизводимого QA и таблицы рекордов;
- отсутствие обязательной финальной катсцены: забег заканчивается поражением или добровольным выходом.

Текущий режим должен остаться режимом по умолчанию для старых сохранений и ссылок.

## 3. Story Mode — сюжетная кампания

**R32 status:** Story Mode is now selectable from the start menu. At 6000 m, the game spawns a fixed Totenkopf base using existing building blueprints, enemy garrisons, doors, stairs and collision. The player can physically reach the upper-floor Main Control Room, discover the console by proximity and complete an interruptible self-destruct interaction. Optional Tesla/radio objectives and the Outer Compound trigger are connected. This is a vertical slice: the full lockdown route, river/bridge, sawmill, Kessler and chapter-ending flow are not complete.

Сюжетный режим должен использовать те же боевые и физические подсистемы, но заменить бесконечный director на Chapter Director.

### Отличия

- главы имеют начало, конкретные цели и завершение;
- здания и ключевые комнаты размещаются авторскими сценариями, а случайные вариации ограничены декором, патрулями и разрешёнными слотами;
- важные персонажи, радиосообщения, записки и сюжетные предметы привязаны к chapter state;
- игрок сохраняет прогресс по контрольным точкам, а не только рекорд забега;
- необязательные секреты и скрытые документы могут менять дополнительные реплики, награды и финальную сцену, но не блокировать основной сюжет;
- провал боевого столкновения возвращает к последней контрольной точке, не обнуляя завершённые главы.

### Предлагаемые главы

1. **Внешний периметр** — выйти из охраняемой территории замка.
2. **Слепая зона** — отключить ретрансляторы и добраться до лесопилки.
3. **Под часовней** — открыть путь в склеп и сорвать ритуал.
4. **Айзенштадт** — проникнуть в промышленный посёлок и уничтожить энергетический узел.
5. **Последний состав** — остановить эвакуацию оборудования и завершить локальную операцию.

Это сохраняет существующую STORY_CONTINUITY.md; названия и порядок глав не требуют менять предысторию комикса.

## 4. Как технически разделить режимы

Рекомендуемая граница — не `if (storyMode)` по всему коду, а один интерфейс поставщика сценария:

- `EndlessRunDirector`: вызывает существующую процедурную генерацию по дистанции.
- `StoryChapterDirector`: выдаёт авторские encounter-пакеты, цели, переходы глав и checkpoint state.
- `EncounterDefinition`: список допустимых врагов, этажей, позиций, условий тревоги и предметов.
- `ObjectiveTracker`: отслеживает интерактивные цели и завершение главы.
- `CampaignSave`: сохраняет chapterId, checkpointId, выполненные цели, найденные сюжетные документы и настройки сложности.

Оба director-а должны передавать в один и тот же `spawnEnemy`, `spawnBuilding`, `spawnPickup` и существующие update/render системы. Сами сущности не должны знать, в каком режиме их создали, кроме необязательного `encounterId` / `storyTag` для сценарных триггеров.

## 5. Финальная катсцена и появление Кесслера

Кесслер не должен появляться во вступительном комиксе: там остаётся только поручение Ричарда и ориентир на лесопилку. Первое полноценное появление Кесслера — сюжетный payoff после финальной миссии.

### Предлагаемая последовательность

1. Бласковиц завершает последнюю цель, выводит из строя установку и покидает зону эвакуации.
2. Управление игроком блокируется только после подтверждения завершения миссии; HUD мягко затемняется, звук боя уходит в дальний план.
3. Короткий игровой переход показывает ночную дорогу и лесную кромку. Камера следует за Бласковицем, а не переключается на отдельный несвязанный видеоролик.
4. На лесопилке появляется силуэт вооружённого связного. Он не стреляет и не подходит мгновенно: сначала проверяет пароль/условный знак.
5. Бласковиц называет поручение Ричарда. Кесслер узнаёт имя Уэсли и подтверждает, что ждал именно его.
6. Кесслер сообщает, что замковая операция была лишь одним узлом более крупной программы; найденные документы дают следующий маршрут.
7. Камера показывает обоих персонажей на фоне реки и работающей лесопилки. Последняя реплика оставляет крючок к следующей кампании, но не пересказывает события The New Order заранее.
8. Появляется экран завершения кампании с результатами, найденными секретами и кнопкой продолжения/новой игры.

### Тон сцены

Сдержанный военный триллер: усталость, недоверие, короткие фразы, проверка личности и практическая информация. Не превращать Кесслера в комедийного напарника и не делать длинную экспозиционную речь. Память о Ричарде должна быть эмоциональным основанием встречи.

## 6. Порядок реализации

1. Добавить выбор режима в стартовое меню, не меняя существующий старт Endless.
2. Ввести `mode` и `chapterId` в state contract, сохранения и reset pipeline.
3. Выделить интерфейс `RunDirector`, перенести текущий endless spawning под `EndlessRunDirector` без изменения баланса.
4. Реализовать `StoryChapterDirector` на одной тестовой главе «Внешний периметр».
5. Добавить objective/checkpoint save и регрессионные тесты на перезапуск.
6. Перенести остальные главы постепенно, проверяя каждую в браузере.
7. Добавить финальную катсцену как управляемую sequence state machine, а не таймер с набором случайных DOM-эффектов.

## 7. Что нельзя делать

- Не копировать `player-update`, `enemy-ai`, `combat`, `world-collision` и рендереры отдельно для Story Mode.
- Не превращать сюжетные главы в обычный Endless с длинными текстовыми notice.
- Не спавнить Кесслера как обычного случайного NPC.
- Не сохранять только `distance` для сюжетного режима.
- Не связывать завершение кампании с единственным обязательным секретом или достижением.
- Не показывать встречу с Кесслером до финальной катсцены.

## R39 — presentation separation

R39 changes the Story presentation layer only: Story gets phase-aware perimeter/river/sawmill backdrops while Endless retains the original background renderer. The mission journal is Story-only and is docked to the HUD and player-render selectors. Main menu is a dedicated PC-style screen; it does not replace the pause/game-over/records overlays.

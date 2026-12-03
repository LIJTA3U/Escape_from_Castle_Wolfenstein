# Режимы рендеринга игрока — 4.15.0 / R29

## R28 regression note

R28 fixes a real double-firearm composition: the generic rifle baked into armed torso frame 24 is cleared by the reproducible atlas generator, leaving the equipped weapon atlas as the only firearm layer. The crouch path now draws a complete crouched frame and attaches the equipped weapon lower; it no longer pastes the standing armed torso over the crouched lower body. The standing body seam is at y=72 (belt line), and weapon sprite scale is 0.55. The 42-frame body atlas is retained rather than falsely claiming a newly authored full animation set. Ladder frames remain ladder-free: the ladder is rendered by the world layer, while the player sheet contains a complete body pose.

В игре остаются два способа отображения одного игрового состояния:

- **Canvas** — режим по умолчанию; самостоятельная процедурная модель, рисуемая через Canvas-примитивы. Она не зависит от PNG-атласов.
- **Sprite** — экспериментальный режим через `F3`, кнопку `PLAYER: CANVAS / SPRITE` или `?playerSprites=1`; отключается через `?playerSprites=0`. Если атлас ещё загружается либо недоступен, временно отображается Canvas-модель.

Переключается только визуальный слой. Позиция, hitbox, коллизии, физика, AI, урон, оружие, патроны и игровые таймеры общие.

## R28 composition rules

- Standing armed pose: frame 24 supplies the authored arms/grip, the torso/leg seam is at 72 px, and the selected firearm is drawn once from the weapon-only atlas.
- Grounded crouch: draw the complete crouch frame (18) without the standing armed torso; draw the selected firearm at `offsetY = 7`.
- Weapon-only atlas scale: 0.55 for pistol and long guns. Cell size and pivot remain unchanged.
- The generator applies the same firearm-clearing mask as the checked-in atlas; regenerating the player atlas will not restore the baked generic rifle.

## Единая модель игрока

Sprite-рендерер загружает ровно один полнотелый атлас:

- Файл: `assets/sprites/blazkowicz/blazkowicz-full-atlas.png`.
- RGBA, 768×784 px, сетка 6×7, кадр 128×112 px, 42 кадра.
- Общая точка подошвы: `groundAnchorY = 108`.
- Исходный контакт-лист: `blazkowicz-full-atlas-preview.jpg`; построение воспроизводится `scripts/generate-player-full-atlas.py`.
- `blazkowicz-action-atlas.png` — сохранённый референсный лист 4×4; текущий runtime не загружает его. Все боевые и traversal-позы выбираются из полнотелого атласа.
- `blazkowicz-atlas-armed.png` и старые объединённые наборы не используются Sprite-рендерером.

| Кадры | Анимации |
|---|---|
| 0–2 | idle |
| 3–5 | walk |
| 6–11 | run |
| 12–17 | crouch-walk |
| 18–23 | crouch, crouch-hop, jump-rise/apex/fall, landing |
| 24–26 | исходные вооружённые позы; frame 24 служит верхней частью общей позы при выборе оружия |
| 27–29 | запасные вооружённые варианты исходного листа; runtime выбирает отдельный оружейный кадр |
| 30–35 | punch, knife, grenade wind-up/release |
| 36–37 | damage / death impact and collapse |
| 38–40 | climb |
| 41 | final prone death pose |

Селекторы `selectBlazkowiczSpriteFrame()` и `selectBlazkowiczActionSpriteFrame()` читают игровые таймеры и выбирают кадр. Они не двигают персонажа, не создают снаряды и не расходуют патроны. Кадры body-атласа с универсальной винтовкой не выбираются для aim/fire/reload: эти состояния целиком обслуживает текущая строка отдельного weapon-атласа. Лестничная геометрия рисуется только игровым миром; нарисованная лестница удалена из кадров climb, а climb-поза выбирается только при действительном вертикальном переходе.

## Уникальные спрайты оружия

Runtime загружает `assets/sprites/weapons/weapons-atlas.png` — отдельный RGBA-атлас 960×672 px, сетка 5×7: пять состояний на каждое из семи оружий. Это самостоятельные sprite-модели, а не сохранённые Canvas-кадры и не растрирование `drawHeldWeaponVector()`.

| Строка | Оружие | Отличительный силуэт |
|---:|---|---|
| 0 | Luger P08 | toggle-lock затвор и деревянная рукоять |
| 1 | MP40 | компактный автомат с деревянным прикладом и магазином |
| 2 | Breach Shotgun | длинный помповый дробовик с трубчатым магазином |
| 3 | MP-43 | винтовка с наклонным магазином и угловым цевьём |
| 4 | Panzerfaust | труба, раструб и боеголовка с оперением |
| 5 | Rail Cannon | прямые направляющие и прямоугольные индукционные рёбра |
| 6 | Tesla Gun | прямой корпус, прямоугольные катушки-рёбра и голубой излучатель |

Столбцы: `idle`, `aim`, `fire`, `reload`, `empty`. Оружейный слой содержит только геометрию самого оружия. Рукава и обе руки принадлежат единой верхней позе action-sheet (кадр 7); исходные пиксели кистей восстанавливаются поверх оружия и следуют тому же pivot/aim/recoil/reload transform. Те же PNG-модели используются для предметов-подборов. Это исключает второй комплект ладоней и не требует отдельной модели рук в каждой строке оружейного атласа.

Генератор: `scripts/generate-weapon-sprite-atlas.py`; Node-обёртка: `scripts/generate-weapon-sprite-atlas.mjs`. Для повторной генерации требуется `python3` и Pillow (`requirements-sprites.txt`).

## Смерть игрока

`gameState` содержит заранее объявленное поле `deathSequence`; объект игрового состояния может быть запечатан, а состояние смерти остаётся изменяемым вложенным объектом.

Обычная смерть проходит кадры 36 → 37 → 41: удар, падение и неподвижная поза. Смерть от `explosion` или `mine` использует ту же начальную реакцию, затем тело растворяется в анимированную гору пепла с дымом и угасающими угольками. Сцена смерти длится 5 секунд, после чего вызывается экран Game Over. Контроллер завершения защищён от повторного вызова.

## HUD-портрет

Портрет Wolfenstein 3D рисуется отдельным Canvas-слоем в анфас: симметричные глаза, нос, рот, волосы и челюсть строятся примитивами `fillRect`/Canvas path. Он не загружает `blazkowicz-portrait.png` и не вырезает кадр из боковой модели игрока. Состояние здоровья добавляет повреждения поверх лица по уровням 80/60/40/20%; реакционные состояния также обновляют тот же Canvas.

## Проверки и ограничения

- `node scripts/check-imports.mjs` — относительные импорты разрешаются, циклов нет.
- `node scripts/check-syntax.mjs` — синтаксис всех JS-файлов.
- `npm test` — регрессии атласа, оружия, HUD, смерти и обновления зданий.
- Canvas — самостоятельная процедурная модель. Sprite — отдельный PNG-рендерер; пока атлас загружается или недоступен, Sprite безопасно показывает Canvas-модель. После загрузки Sprite возвращается к атласной модели.


## Weapon grip and separate player modes (R26)

Weapon atlas cells contain firearm geometry only. Sprite mode uses the canonical full-body armed pose from frame 24 of the same 6×7 Blazkowicz atlas as locomotion; its live lower-body frame is combined below the belt at y=72. Weapon-only PNGs overlay the firearm at the authored two-hand grip transform, so the pose's one existing pair of arms/hands remains the only hand layer. The `player-sprite-compositor.js` module owns this two-part composition. Canvas is a separate procedural renderer and never switches to the sprite atlas; Sprite mode uses Canvas only while the local PNG atlas is loading.


## R29: calibrated equipped-weapon grips

The Sprite renderer uses `PLAYER_WEAPON_HAND_RIG.weapons[weaponIndex]`, not one common pistol/long-gun attachment. Each rig has its own source-cell grip and scale: Luger 0.48, MP40 0.37, Breach Shotgun 0.38, MP-43 0.37, Panzerfaust 0.40, Rail Cannon 0.38 and Tesla Gun 0.38. The grip is measured in the 192×96 weapon source cell and scaled before subtraction from the 128×112 body pivot (86,43).

This corrects the former 0.55 universal offset/scale mathematically, but this release has **not** been certified by a live browser screenshot of every action state. Standing frame 24 and the weapon cells were composed in a static atlas preview only. Crouch and climbing actions still require live in-game pose validation.


## R30: repaired armed pose

The full-atlas generator restores the documented weapon-neutral grip pose from action frame 7 into the upper 72px of armed full-atlas frame 24. This replaces the forearm/glove pixels that were previously removed with the baked-in generic firearm. The runtime still uses one canonical body atlas plus the weapon-only atlas; no second arm rig is drawn.

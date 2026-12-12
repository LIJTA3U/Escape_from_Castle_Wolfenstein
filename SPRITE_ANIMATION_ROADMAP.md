> **Current R63 verification:** regression tests assert one complete 128×112 body cell per pose followed by weapon/hand overlays; both player atlases pass grid, alpha, sole-anchor and adjacent-frame bounds validation. The full in-browser visual matrix (actions × directions × weapons × resolutions) was not run for R53 and is still an open acceptance task. The R36/R35 notes below describe historical milestones.

## R36 — asset and animation regression

R36 does not generate or replace character frames. Local runtime asset references resolve; Blazkowicz, weapon, Geist, Kessler and intro-comic assets have valid file signatures, and the character PNGs retain RGBA alpha. Existing frame-range/anchor tests remain in the full suite. Live animation, pivot and floor-contact visual acceptance remains open because browser playback did not initialize.

## R35 — Kessler reference-guided atlas

R35 adds `assets/sprites/kessler/kessler-old-blood-atlas.png`: 384×864 RGBA, 4 columns × 6 rows, 96×144 pixels per cell, 24 frames, shared pivot X=48 and sole/floor anchor Y=138. The metadata file lists six 4-frame cycles: idle, talking, walking, turning, gesturing and alert. `kessler-sprite-atlas.js` selects frames for the existing environment renderer; it does not introduce a second actor renderer.

The supplied comparison image is the art guide, specifically its 2015 The Old Blood side. The atlas is original generated artwork, not official game files. It contains no prohibited insignia/political symbols. It should be considered **reference-guided, not likeness-approved** until checked in the actual game camera at desktop and mobile sizes. Automated checks validate PNG dimensions/alpha/frame ranges, not facial accuracy or foot contact in the rendered world.

# Спрайтовая анимация персонажей — статус 4.21.0 / R36

## R28 verification boundary

R28 corrects the actual compositor rather than claiming a new character atlas: frame 24 has its baked generic rifle cleared in both the checked-in atlas and generator; crouch draws its full-body low pose without a standing upper-body overlay; the armed seam moves to the belt line at y=72; and weapon-only sprite scale rises to 0.55. The 42-frame body atlas remains the same authored set. A genuinely new, expanded all-actions atlas is still future art work and is not claimed complete.

## Текущее состояние

Sprite-режим теперь использует один полнотелый 42-кадровый атлас персонажа (6×7, 128×112 на кадр), без переключения между яркой armed-моделью и пользовательским action-листом. Пользовательский 4×4 файл сохранён как художественный референс. Runtime загружает `blazkowicz-full-atlas.png` и выбирает все позы из одной модели.

Поддерживаются idle, walk, run, crouch/crouch-walk, прыжок/приземление, punch/knife, бросок гранаты, получение урона, climb и death. Состояния aim/fire/reload отображаются оружейным атласом, чтобы не показывать поверх выбранной модели вторую встроенную в тело универсальную винтовку. Игровая физика и таймеры остаются единственным источником состояния: анимации только отображают это состояние.

Оружейная система использует отдельный атлас 5×7: семь разных оружейных моделей, пять состояний на модель. PNG-кадры рисуются отдельным Pillow-генератором и не являются копиями Canvas-векторов. В оружейный слой включены рукава и перчатки в точках хвата, а Sprite-рендерер не подставляет Canvas-оружие во время загрузки PNG.

Смерть проходит фазами: удар → падение → финальная поза. Взрыв и мина превращают спрайт игрока в анимированную гору пепла с дымом/угольками. Сцена смерти удерживается 5 секунд, затем включается Game Over. HUD-портрет построен из того же арта и получает прогрессивные повреждения по щеке/челюсти.

## Карта кадров

| Диапазон | Назначение |
|---|---|
| 0–2 | idle |
| 3–5 | walk |
| 6–11 | run |
| 12–17 | crouch-walk |
| 18–23 | crouch, crouch-hop, jump, landing |
| 24–26 | исходные кадры с универсальным оружием; runtime не выбирает их |
| 27–29 | исходные кадры с универсальным оружием; runtime не выбирает их |
| 30–35 | punch, knife, grenade wind-up/release |
| 36–37 | hit and death collapse |
| 38–40 | climb (без встроенной лестницы; выбирается только при активном вертикальном переходе) |
| 41 | prone death |

Оружие: строки `Luger P08`, `MP40`, `Breach Shotgun`, `MP-43`, `Panzerfaust`, `Rail Cannon`, `Tesla Gun`; столбцы `idle/aim/fire/reload/empty`.

## Что ещё можно улучшить позже

1. Добавить отдельные 4–8 направленных верхних поз для точного прицеливания вверх/вниз без поворота всего корпуса.
2. Разделить рукава/руки на независимый слой для оружейной отдачи, сохранив текущие PNG-модели оружия.
3. Добавить тонкие переходы `weaponLower/weaponRaise` при смене слота и отдельную реакцию на пустой магазин.
4. Добавить дополнительные варианты climb/stair/platform, если на реальных уровнях текущих трёх кадров окажется недостаточно.
5. Сделать отдельный smoke/ash particle pass для разных типов взрывов после профилирования.

Эти пункты — художественная полировка; они не требуют добавлять вторую модель тела или создавать полный атлас для каждой комбинации «оружие × направление × стойка».

## Повторная генерация и проверки

```bash
python3 -m pip install -r requirements-sprites.txt
npm run sprites:player
npm run sprites:weapons
node scripts/check-imports.mjs
node scripts/check-syntax.mjs
npm test
```


## R29 validation status

Per-weapon grip offsets/scales are now separate. The atlas still does not provide a complete set of authored whole-body transition frames for all 21 actions in the request. The runtime still uses existing cells and state selection for idle/walk/run/crouch/jump/ladder/melee/grenade/death; aim, fire and reload mostly combine the armed torso pose with the separate weapon atlas. Standing/crouch/ladder drop transitions and every weapon/action combination have not been proven by browser screenshots. This roadmap is therefore **in progress**, not complete.


## R37 sprite-rig update

- [x] Remove the embedded firearm from active Blazkowicz character frames; use neutral frame 24 for two-handed attachment.
- [x] Remove the obsolete R36 `armed-*` source frame bank.
- [x] Normalize 42 body frames to a 128×112 cell with floor anchor y=108. The clean 4×4 action atlas is rebuilt from the same character-only source. Airborne frames 20–23 are clean locomotion poses; their jump silhouette still needs browser visual acceptance.
- [x] Attach the seven separate weapon sprites using per-model Canvas-bound calibration, primary/support grip metadata and rotated hand overlays.
- [x] Keep weapon attachment during crouch and compatible jump/landing poses.
- [ ] Browser visual verification of every locomotion/combat pose, both facing directions and all seven weapons remains pending. Automated atlas metadata and composition-order tests do not prove pixel-perfect seams or contact animation.

# Бласковиц — R37 weapon-neutral sprite rig

`blazkowicz-full-atlas.png` — основная полнотелая модель Sprite Mode: PNG RGBA 768×784, 6×7 кадров по 128×112, 42 кадра. Каждый кадр имеет прозрачный фон и стабильную линию пола `groundAnchorY=108`. Все кадры очищены от встроенного оружия и элементов окружения (лестниц, стен, ступеней и декораций).

## Карта кадров

| Кадры | Назначение |
|---|---|
| 0–2 | Idle |
| 3–5 | Walk |
| 6–11 | Run |
| 12–17 | Crouch-walk |
| 18–19 | Crouch stance |
| 20–23 | Jump up / apex / down / landing (weapon-neutral reference frames) |
| 24–29 | Weapon-neutral upper-body hold / aim / fire / reload |
| 30–35 | Punch, knife and grenade gestures |
| 36–37 | Damage reactions |
| 38–40 | Climb poses; no ladder is baked into the cells |
| 41 | Prone death pose |

`blazkowicz-action-atlas.png` — отдельный чистый 4×4 action atlas, собранный из этих же weapon-neutral кадров. `source/blazkowicz/` хранит два прозрачных исходных контакт-листа R37: основной лист персонажа и четыре jump reference кадра.

## Weapon attachment

Frame 24 — нейтральная двухручная поза без ствола/оружия. `player-sprite-compositor.js` использует верхнюю часть frame 24 и нижнюю часть текущего idle/walk/run/crouch/jump кадра. Отдельный `weapons-atlas.png` содержит только модели семи видов оружия. В `weapon-sprite-atlas.js` для каждого вида измерены alpha bounds и рассчитаны отдельные X/Y масштабы относительно Canvas-модели. primary and support grip переводятся в две точки кистей frame 24. Компоузер рисует отдельное оружие, затем возвращает поверх него основную кисть и, для двуручного оружия, поддерживающую кисть/манжету из того же weapon-neutral body frame; кисти вращаются вместе с углом оружия при прицеливании. Для пистолета поддерживающая кисть не накладывается на корпус, чтобы не создавать вторую парящую руку.

## Генерация и QA

Запуск: `python3 scripts/generate-player-full-atlas.py`. Скрипт использует `source/blazkowicz-r37-clean-atlas-source.png` и `source/blazkowicz-r37-jump-reference.png`, проверяет их размер и создаёт `sprite-atlas.json`, `sprite-atlas-actions.json` и per-frame metadata. Статические проверки проверяют 6×7 / 4×4 размеры, RGBA, alpha bounds и anchor y=108. Ручная проверка контакт-листов подтверждает отсутствие оружия и окружения в теле. Реальный браузерный QA всех поз, углов прицеливания и швов остаётся отдельной приёмкой.

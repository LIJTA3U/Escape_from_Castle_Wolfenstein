# Бласковиц — единый полноанимационный атлас

`blazkowicz-full-atlas.png` — единственная полнотелая модель, которую загружает Sprite-рендерер: RGBA 768×784 px, сетка 6×7, кадр 128×112 px, 42 кадра. Подошва выровнена по `groundAnchorY=108`.

## Кадры

| Кадры | Анимации |
|---|---|
| 0–2 | idle |
| 3–5 | walk |
| 6–11 | run |
| 12–17 | crouch-walk |
| 18–23 | crouch, jump, landing |
| 24–26 | aim/fire body pose |
| 27–29 | reload/interact |
| 30–35 | punch, knife, grenade |
| 36–37 | hit / death transition |
| 38–40 | climb |
| 41 | final prone death pose |

Полная карта находится в `sprite-atlas.json`. Атлас создаётся из проверенного контакт-листа `blazkowicz-full-atlas-preview.jpg` скриптом `scripts/generate-player-full-atlas.py`.

`blazkowicz-action-atlas.png` — сохранённый пользовательский 4×4 референс; текущий runtime его не загружает. Вооружённая поза берётся из frame 24 основного 6×7 атласа. `player-sprite-compositor.js` объединяет верх оружейной позы frame 24 с нижней частью актуального idle/walk/run/crouch-кадра на линии пояса y=72. Верх frame 24 восстановлен из weapon-neutral grip pose (frame 7) пользовательского `blazkowicz-action-atlas.png` над сохранённым швом y=72: это возвращает предплечье и кисть, которые раньше случайно вырезались вместе с запечённым оружием. Оружейный атлас содержит только сами модели оружия, которые накладываются на исходную точку хвата; дополнительные ладони и рукава не создаются. `blazkowicz-atlas-armed.png` и `blazkowicz-unified-atlas.png` — старые художественные варианты; текущий runtime их не загружает.

Портрет Wolfenstein 3D не хранится в этом каталоге: HUD рисует отдельное анфас-лицо через Canvas-примитивы и обновляет его по текущему здоровью/реакции игрока.

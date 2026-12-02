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

`blazkowicz-action-atlas.png` — приложенный 4×4 референс отдельных поз. Он остаётся в проекте, но runtime не переключает на него тело игрока. `blazkowicz-atlas-armed.png` и `blazkowicz-unified-atlas.png` — старые художественные варианты; их не загружает текущий Sprite-рендерер.

`blazkowicz-portrait.png` вырезан из того же 42-кадрового атласа и применяется HUD-версией.

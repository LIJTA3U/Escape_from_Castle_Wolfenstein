# Уникальные оружейные спрайты

`weapons-atlas.png` — RGBA-атлас 960×672 px: 5 столбцов × 7 строк, кадр 192×96 px. Строки соответствуют семи игровым типам оружия, столбцы — `idle`, `aim`, `fire`, `reload`, `empty`.

Это самостоятельные иллюстрированные sprite-модели с разными силуэтами, материалами, деталями, рукавами и перчатками в точках хвата. Они не снимаются с Canvas-рендерера и не генерируются вызовом `drawHeldWeaponVector()`.

Для обновления PNG:

```bash
python3 -m pip install -r requirements-sprites.txt
npm run sprites:weapons
```

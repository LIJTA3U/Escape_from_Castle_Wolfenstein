# Уникальные спрайты оружия

`weapons-atlas.png` — RGBA-атлас 960×672 px: 5 столбцов × 7 строк, кадр 192×96 px. Строки соответствуют семи игровым типам оружия, столбцы — `idle`, `aim`, `fire`, `reload`, `empty`.

Атлас содержит **только геометрию самого оружия**: ствол, ствольную коробку, приклад, рукоятки, магазин и вспышку. Руки и рукава не входят в PNG. Все семь типов оружия используют одну weapon-neutral двуручную позу (кадр 7 action-атласа). Рендерер рисует предплечья, затем оружие, а после восстанавливает точные исходные пиксели запястий и кистей поверх оружия. Передний фрагмент следует тому же pivot, aim, recoil и reload transform, поэтому ладони остаются прикреплёнными к рукоятке/цевью без второго комплекта рук. `PLAYER_WEAPON_HAND_RIG` содержит точки крепления.

Состояния `fire`/`reload` изменяют только само оружие; дополнительные ладони и отдельные руки во время перезарядки не создаются. Поворот оружия происходит вокруг точки хвата по фактическому углу прицеливания.

Для пересборки: `npm run sprites:weapons`.


## Imported classic weapon sprites

The Luger P08 and MP40 rows now use the corresponding transparent illustrations from the accompanying user-provided `guns.zip`. The combat knife renderer uses `source/knife_1.png`. The originals are preserved under `source/` with their supplied filenames; only the Luger and MP40 are cropped to visible alpha bounds and resampled into the existing five-state weapon atlas. The calibrated rig keeps their final screen bounds close to the previous weapon sizes.

The supplied archive did not include a license file or attribution terms. Verify the source pack's license before redistributing this project commercially.

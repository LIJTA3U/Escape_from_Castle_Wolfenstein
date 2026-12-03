# Geist — original pixel-art atlas

`geist-atlas.png` is the runtime 5×4 RGBA sprite sheet (640×448 px, 20 cells at 128×112 px). The design is an original blue/cyan spectral predator based on the user's supplied visual reference; it does not reuse another game's texture or exact creature silhouette.

## Frame layout

| Cells | State | Notes |
|---|---|---|
| 0–4 | Idle / hover | Hovering loop; slight body and tendril changes |
| 5–9 | Movement | Forward movement with trailing energy tendrils |
| 10 | Wind-up | Compressed posture before the attack |
| 11 | Attack | Extended diving pose |
| 12–13 | Damage | Recoil / disrupted energy silhouette |
| 14 | Death | Collapsed final silhouette |
| 15–17 | Disappear / telegraph | Progressive fade; the last cell is used for the pre-materialization warning |
| 18–19 | Reappear | Energy flare followed by a stable materialized pose |

`geist-source-contact-sheet.png` is the source contact sheet. Rebuild the runtime atlas with:

```bash
python3 scripts/process-geist-sprite-atlas.py
```

The runtime loader is `js/modules/enemies/geist-sprite-atlas.js`. `drawGeistModel()` prefers the atlas when loaded and retains the former procedural model as a load-failure/headless fallback. Physical dimensions and AI state remain owned by the existing enemy simulation.

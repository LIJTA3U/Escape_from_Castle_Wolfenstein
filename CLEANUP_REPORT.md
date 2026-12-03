# CLEANUP_REPORT — Stage 4.15.0 / R29

## R28 note

В R28 новые файлы не удалялись и существующие модули не перемещались. Удаления, перечисленные ниже, относятся к очистке R27 и уже отражены в поставляемой структуре. Не запускай повторное массовое удаление по этому отчёту поверх R28: перечисленные legacy-файлы уже отсутствуют.

## Причина очистки

В исходном архиве одновременно находились доменные модули (канонические) и старые плоские legacy-модули непосредственно в `js/modules/`. Статический обход импортов от `js/game.js` показал, что ни один корневой плоский `.js` файл и ни один файл трёх перечисленных legacy-каталогов не входит в активный runtime-граф. Проверка `scripts/check-imports.mjs` при этом падала именно из-за этих файлов, что противоречило `js/modules/README.md`. Поэтому из итогового архива удалены только эти неиспользуемые legacy-модули; доменные реализации сохранены.

## Удалённые плоские legacy-файлы

Из старой папки проекта удалить перечисленные ниже файлы. Все они находились непосредственно в `js/modules/` и не используются активным `js/game.js`:

- `js/modules/ai-system-graph.js`
- `js/modules/ammo-format.js`
- `js/modules/audio-manager.js`
- `js/modules/audio-runtime.js`
- `js/modules/audio-system.js`
- `js/modules/battle-music-director.js`
- `js/modules/building-generation.js`
- `js/modules/building-geometry.js`
- `js/modules/building-interior-layout.js`
- `js/modules/building-loot.js`
- `js/modules/building-placement.js`
- `js/modules/building-population.js`
- `js/modules/building-renderer.js`
- `js/modules/building-rewards.js`
- `js/modules/building-roof-renderer.js`
- `js/modules/building-update-system.js`
- `js/modules/combat-hitboxes.js`
- `js/modules/combat-system-graph.js`
- `js/modules/cover-destruction.js`
- `js/modules/cover-system.js`
- `js/modules/damage-system.js`
- `js/modules/developer-console.js`
- `js/modules/dog-ai.js`
- `js/modules/dog-pack-system.js`
- `js/modules/dog-perception.js`
- `js/modules/dog-world-overlap.js`
- `js/modules/effects-renderer.js`
- `js/modules/effects-update-system.js`
- `js/modules/enemy-ai-decision-stage.js`
- `js/modules/enemy-ai-navigation-stage.js`
- `js/modules/enemy-ai-perception-stage.js`
- `js/modules/enemy-ai-targeting-stage.js`
- `js/modules/enemy-ai.js`
- `js/modules/enemy-archetypes.js`
- `js/modules/enemy-attack-runtime.js`
- `js/modules/enemy-attack-system.js`
- `js/modules/enemy-blink.js`
- `js/modules/enemy-building-exit-queue.js`
- `js/modules/enemy-combat-controller.js`
- `js/modules/enemy-cover-melee-controller.js`
- `js/modules/enemy-death.js`
- `js/modules/enemy-flank-planner.js`
- `js/modules/enemy-lifecycle.js`
- `js/modules/enemy-navigation.js`
- `js/modules/enemy-perception.js`
- `js/modules/enemy-projectile-system.js`
- `js/modules/enemy-renderer-beasts.js`
- `js/modules/enemy-renderer-humanoids.js`
- `js/modules/enemy-renderer-machines.js`
- `js/modules/enemy-renderer-mutants.js`
- `js/modules/enemy-renderer.js`
- `js/modules/enemy-rewards.js`
- `js/modules/enemy-separation.js`
- `js/modules/enemy-spatial-index.js`
- `js/modules/enemy-spawn.js`
- `js/modules/enemy-status-system.js`
- `js/modules/enemy-tactical-surround-system.js`
- `js/modules/enemy-targeting-system.js`
- `js/modules/enemy-update-cleanup-stage.js`
- `js/modules/enemy-update-dog-stage.js`
- `js/modules/enemy-update-movement-stage.js`
- `js/modules/enemy-update-preparation-stage.js`
- `js/modules/enemy-update-ss-squad-stage.js`
- `js/modules/enemy-update-system.js`
- `js/modules/environment-collision-system.js`
- `js/modules/environment-destruction.js`
- `js/modules/environment-renderer.js`
- `js/modules/environment-spawn.js`
- `js/modules/environment-update-system.js`
- `js/modules/event-journal.js`
- `js/modules/explosion-system.js`
- `js/modules/exterior-window-system.js`
- `js/modules/game-config.js`
- `js/modules/game-lifecycle.js`
- `js/modules/game-loop.js`
- `js/modules/game-runtime.js`
- `js/modules/game-state.js`
- `js/modules/game-system-graph.js`
- `js/modules/geometry.js`
- `js/modules/hud-controller.js`
- `js/modules/hud-system.js`
- `js/modules/input-command-bus.js`
- `js/modules/input-runtime.js`
- `js/modules/keyboard-input.js`
- `js/modules/knife-renderer.js`
- `js/modules/melee-targeting.js`
- `js/modules/menu-controller.js`
- `js/modules/mouse-input.js`
- `js/modules/music-state-director.js`
- `js/modules/no-damage-kill-streak.js`
- `js/modules/perception-event-bus.js`
- `js/modules/performance-profiler.js`
- `js/modules/pickup-placement.js`
- `js/modules/pickup-system.js`
- `js/modules/player-actions.js`
- `js/modules/player-combat.js`
- `js/modules/player-controller.js`
- `js/modules/player-damage-controller.js`
- `js/modules/player-damage-feedback-renderer.js`
- `js/modules/player-damage-system.js`
- `js/modules/player-death-sequence.js`
- `js/modules/player-floor-utils.js`
- `js/modules/player-projectile-impact.js`
- `js/modules/player-projectile-system.js`
- `js/modules/player-renderer.js`
- `js/modules/player-signature-system.js`
- `js/modules/player-sprite-atlas.js`
- `js/modules/player-state.js`
- `js/modules/player-traversal-system.js`
- `js/modules/player-update-system.js`
- `js/modules/player-visual-palette.js`
- `js/modules/progression-system.js`
- `js/modules/progression-update-system.js`
- `js/modules/projectile-system.js`
- `js/modules/radio-control-system.js`
- `js/modules/rail-cannon.js`
- `js/modules/random-system.js`
- `js/modules/record-system.js`
- `js/modules/render-runtime.js`
- `js/modules/run-session.js`
- `js/modules/secret-archive-system.js`
- `js/modules/shield-soldier.js`
- `js/modules/simulation.js`
- `js/modules/spawn-area-clear.js`
- `js/modules/spotlight-system.js`
- `js/modules/ss-squad-system.js`
- `js/modules/stair-geometry.js`
- `js/modules/stealth-lighting-renderer.js`
- `js/modules/stealth-lighting-system.js`
- `js/modules/tesla-generator-system.js`
- `js/modules/touch-input.js`
- `js/modules/uber-mutant-renderer.js`
- `js/modules/viewport-controller.js`
- `js/modules/weapon-audio.js`
- `js/modules/weapon-inventory.js`
- `js/modules/weapon-renderer.js`
- `js/modules/weapon-runtime.js`
- `js/modules/weapon-sprite-atlas.js`
- `js/modules/wolfenstein-retro-hud.js`
- `js/modules/world-collision.js`
- `js/modules/world-generation.js`
- `js/modules/world-renderer-systems.js`
- `js/modules/world-renderer.js`
- `js/modules/world-spawn-system.js`
- `js/modules/world-system-graph.js`
- `js/modules/world-update-system.js`

## Удалённые legacy-каталоги

`js/modules/enemy-attack-controllers/` — 8 файлов:

- `dog-attack-controller.js`
- `grenadier-cover-controller.js`
- `hunter-attack-controller.js`
- `looper-attack-controller.js`
- `ranged-attack-controller.js`
- `sniffer-attack-controller.js`
- `ss-knife-attack-controller.js`
- `uber-mutant-attack-controller.js`

`js/modules/enemy-family-controllers/` — 6 файлов:

- `beast-family-controller.js`
- `boss-family-controller.js`
- `mutant-family-controller.js`
- `soldier-family-controller.js`
- `supernatural-family-controller.js`
- `turret-family-controller.js`

`js/modules/enemy-renderer-models/` — каталог без файлов.

## Что осталось

- 12 канонических доменных каталогов: `core/`, `player/`, `enemies/`, `world/`, `combat/`, `weapons/`, `rendering/`, `input/`, `audio/`, `ui/`, `progression/`, `utils/`.
- `js/modules/README.md` и все доменные модули, на которые ведут импорты runtime-графа.
- В `enemies/` сохранены актуальные подкаталоги `attack-controllers/`, `family-controllers/` и `rendering/`.

## Очистка старой папки при установке R29

Рекомендуемый способ — `Sync-R29.ps1 -TargetPath "C:\Games\EscapeFromCastleWolfenstein"`. Скрипт копирует новые файлы, сохраняет все совпадающие старые файлы в timestamped backup и перемещает только точные пути из `R29_OBSOLETE_PATHS.txt` в тот же backup. Неизвестные файлы и каталоги он не удаляет; исторические legacy-каталоги убираются только если полностью пусты.

Ручная очистка не требуется. Для ручной установки полный список устаревших путей приведён выше и в `R29_OBSOLETE_PATHS.txt`; не используйте wildcard по `js/modules/` и не удаляйте каталог целиком, поскольку в нём находятся актуальные доменные модули.


## R29 archive staging

No runtime modules were moved, merged or renamed in R29. No import paths were rewritten for this release. The new shared helper is `js/modules/enemies/geist-geometry.js`. The archive is staged without `.git`, dependency folders and transient caches/logs; the project source and shipped runtime assets remain in their normal relative paths.

The current Git working tree contains exactly these previously removed obsolete player-art exports (not runtime dependencies in the current renderer):

- `assets/sprites/blazkowicz/blazkowicz-atlas-armed.png`
- `assets/sprites/blazkowicz/blazkowicz-full-atlas-preview.jpg`
- `assets/sprites/blazkowicz/blazkowicz-portrait.png`
- `assets/sprites/blazkowicz/blazkowicz-unified-atlas.png`
- `assets/sprites/blazkowicz/preview-armed.png`

They are omitted from R29 as redundant/obsolete alternate exports; the canonical `blazkowicz-full-atlas.png` and weapon atlas are retained. R29 moves no runtime modules and rewrites no import paths. It removes these five obsolete artwork exports from the release. `Sync-R29.ps1` backs up every colliding file before replacing it. It then moves only the exact paths listed in `R29_OBSOLETE_PATHS.txt` (146 flat modules, 14 nested legacy controllers and 5 superseded art exports) into the timestamped backup tree; it never wildcard-deletes. The three historical legacy directories are removed only if they become completely empty. Unknown files and non-empty folders are retained. The source manifest is explicit and every cleaned path is preserved under the backup. The PowerShell script was not executed in this Linux container because PowerShell is unavailable; review the target path before running it on Windows.

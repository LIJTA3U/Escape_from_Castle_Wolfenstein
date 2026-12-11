# JavaScript system modules

The module tree is grouped by ownership of state and behavior. `js/game.js` is the composition root; it creates the state facade and wires the system graphs. All 204 runtime modules live inside the 12 domain folders below; there are no domain `.js` files at the `js/modules/` root. Add new code to the owning domain/subfolder, never as a flat duplicate. The current R61 tree contains 206 JavaScript files in total and 204 imported runtime modules. `npm run check` validates relative imports, cycles, module loading, local asset references and common media signatures.

| Folder | Responsibility |
|---|---|
| `core/` | game state, runtime, update loop, simulation, lifecycle and top-level graph |
| `player/` | player movement, damage, death, sprite atlas, rendering and palette |
| `enemies/` | enemy AI/update; `attack-controllers/`, `family-controllers/` and `rendering/` subfolders |
| `world/` | buildings, environment, cover, stairs, world generation and update |
| `combat/` | damage, projectiles, explosions, melee and combat graph |
| `weapons/` | inventory, weapon behavior, renderer and sprite atlas |
| `rendering/` | world/effect rendering, viewport and render runtime |
| `input/` | keyboard, mouse, touch and input runtime |
| `audio/` | audio runtime, music and sound directors |
| `ui/` | HUD Canvas portrait, menus and developer HUD |
| `progression/` | records, unlocks, secrets and streak systems |
| `utils/` | shared pure helpers and geometry |

## Contracts

- Use relative imports. `node scripts/check-imports.mjs` verifies that they resolve and that the runtime import graph has no cycles.
- Keep simulation/state changes out of renderer modules; renderers consume state and draw.
- Add every new top-level game-state field to `core/game-state.js` (`STATE_FIELDS`, `OBJECT_FIELDS`) and bind it in `js/game.js` before the facade is sealed.
- Keep the world frame contract finite: `dt`, `scroll` and `previousPlayerY` must be initialized before systems such as building update consume it.

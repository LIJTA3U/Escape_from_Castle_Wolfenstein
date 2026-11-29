# QA Report — 4.9.1 / R8

- Automated tests: **493/493 PASS** (`npm test`).
- Syntax check: **PASS (156 JavaScript files)** (`npm run check`).
- Import check: **PASS (154 runtime modules loaded)**.
- Relative imports: resolved.
- Import cycles: none.
- Combat floor dependency: `combat-system-graph.js` imports `getBuildingFloorY` as a safe default and accepts the configured floor resolver from the composition root. `getCombatPlayerFloor()` is tested for upper floors, an active ladder transition, and an absent `climbTargetY` field.
- Canine movement ownership: the generic navigation stage skips type 7; patrol/chase/leap/latch locomotion has one owner in the dog systems. Regression test confirms a normal AI update does not add a second movement step.
- Canine world collision: chase/leap/latch/recovery movement uses a swept collision query with body extents. A blocked leap/latch cannot snap through an obstacle or damage the player; blocked patrols pause/reverse rather than resetting their state every frame.
- Cover spacing: `MIN_COVER_GAP = 240` px edge-to-edge is enforced against existing covers; a near-adjacent spawn is rejected and a spawn beyond the minimum gap is accepted.
- Grenadier: the mutant renderer includes broad, layered shoulder plates on both sides. They remain inside the existing sprite envelope and do not alter hitboxes; the launcher arm still has no separate gripping hand.
- Browser visual playtest: **not claimed**. The R8 fixes are covered by deterministic unit/regression tests and source/import checks; Canvas appearance and in-browser dog movement still need a manual browser playtest.

## Focused regression coverage

- Shared building floor resolver is available to hostile projectile collision.
- Undefined `climbTargetY` does not count as an active climb.
- Dogs are not moved by both generic navigation and their dedicated locomotion controller.
- Blocked chase/leap movement is rejected by a swept body collision.
- A blocked latched dog cannot follow or bite through a newly closed obstacle.
- Patrol dogs pause at a blocked route instead of repeatedly resetting state.
- Consecutive cover placements respect the 240 px clear gap.
- Grenadier shoulder armor source contains both prominent layered shells.

# R31 implementation status — Totenkopf rocket objective logic (partial delivery)

R31 is the next incremental implementation stage after R30. It incorporates the user's clarified Totenkopf briefing and implements the mission objective/event logic that can be verified without inventing the missing base geometry.

## Implemented in R31

- Added `CHAPTER_1_ROCKET_BRIEF` with the Russian mission briefing: Deathshead's intended V2 strike on London, the unknown chemical warhead, the self-destruct switch in the Main Rocket Control Room, the unknown base layout and the full-alert evacuation.
- Replaced the broad former rocket/base objectives with three separately tracked main objectives:
  - `locate-main-control-room` — «Найти главный пункт управления ракетами».
  - `stop-v2-launch` — «Остановить запуск ракеты V2 до старта».
  - `reach-outer-compound` — «Найти выход и добраться до внешнего периметра».
- Bound each objective to a distinct confirmed Chapter Director event. Distance alone does not complete objectives.
- Added `createRocketSabotageSequence()`: configurable frame-updated hold action. It requires an explicit in-range validator (fails closed if none is supplied), commits only after the full duration, and cancels if the player leaves range, takes an interrupting hit or the mission state changes.
- The sabotage service dispatches the existing director events in order: `rocket-self-destruct-armed`, then `rocket-system-destroyed`. It does not create its own physics, player input, hitbox, room geometry or rocket destruction visuals.
- Persisted `main.rocketLaunchPrevented` and `escape.outerCompoundReached`.
- Added checkpoints for the Main Control Room, emergency evacuation and Outer Compound.
- Migrated R30 objective IDs (`rocket-destroyed`, `base-evacuated`) to the clarified IDs while preserving already completed progress.
- Exposed the mission briefing and sabotage-service factory through `WolfGame.storyDebug` for development/integration.
- Updated `CHAPTER_1_MISSION_FLOW.md`, `STORY_MODE_DESIGN.md` and `CHANGELOG.md` with the clarified intent and explicit remaining work.

## Still not implemented — must not be reported as complete

- Selectable Story Mode menu/controller and a complete Chapter 1 world.
- Authored Totenkopf buildings, room connections, guard placements, Main Control Room, actual console object/collider and player E-key/proximity integration.
- Rocket launch model, visible destruction/collapse effect, and full-alert effects on enemy dispatch, doors, searchlights and other world systems.
- Physical exit route from the base to the Outer Compound.
- Actual Tesla generator and radio-centre objects with linked powered-device / reinforcement consequences.
- River, water ambience, raised bridge, motor interaction, shared render/collision `bridgeProgress` and alternate route.
- Sawmill, Ludwig Kessler Sprite NPC, dialogue/camera sequence and Chapter 1 ending.
- Browser walkthrough and visual QA for the above locations.

The sabotage controller is ready to be bound to the future authored control-room interaction, but it is not currently connected to an in-world console because that console and the Story Mode authored world do not exist yet.

## Validation

`npm run check` — passed after R31 changes:
- import check: 175 JavaScript files, 173 runtime modules loaded, relative imports resolved, no cycles;
- syntax check: 175 JavaScript files;
- automated tests: 627 passed, 0 failed.

Automated tests cover the Russian mission brief, individual objective gating, persistent launch prevention, Outer Compound completion, interruption/retry of the sabotage interaction, fail-closed proximity validation and R30 save migration. No browser end-to-end or visual QA is claimed for the unimplemented world objects.

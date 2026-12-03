# Escape from Castle Wolfenstein — R32 implementation status (partial)

**Runtime version:** 4.17.0  
**Scope:** selectable Story Mode and the first playable-code vertical slice of the Totenkopf rocket facility.  
**Status:** automated checks pass; interactive browser visual QA remains unverified.

## Implemented

### Mode selection and campaign persistence

- The start menu now offers **Endless Mode** and **Story Campaign · Chapter I**.
- Endless remains the default mode and both choices use the existing shared player, physics, collision, combat, AI, audio and rendering systems.
- Selecting Story Mode does not wipe an existing `CampaignSave`. This matters after a browser reload, because the in-memory mode defaults to Endless while the campaign save is durable.
- The game version and runtime/cache keys have been advanced to 4.17.0.

### Authored Totenkopf compound

- At the Story Mode 6000 m trigger, the game spawns a fixed group of four buildings using existing archetypes: industrial approach (type 1), rocket command building (type 4), Tesla laboratory (type 8), and radio bunker (type 5).
- The buildings reuse the current building population, garrison, doors, stairs, collision and Canvas renderer. No parallel movement or combat implementation was added.
- Random encounters, cover, ordinary pickups and procedural buildings are suppressed within the authored facility distance band so they do not interleave with the set piece.
- A small facility marker is drawn on the tagged buildings.

### Main Rocket Control Room and V2

- The Main Rocket Control Room is on the upper floor of the command building. The player discovers it by reaching the console's actual floor and interaction radius; no waypoint by itself completes the objective.
- E starts a 4.5-second hold sequence. Leaving the radius, changing floors, taking an interrupting hit or changing mission state cancels it; the player can retry while the console remains available.
- Successful completion commits the persistent `rocketLaunchPrevented` / `rocketDestroyed` transaction, marks the V2 prop destroyed, disables the console, plays a one-shot blast presentation and changes the chapter phase to evacuation.
- The destruction emits the existing shared perception alarm so nearby existing enemies become alerted. On a later load, the saved destroyed state restores the alarm without replaying the explosion.

### Optional objectives

- The marked Tesla generator disables only its two linked electric barriers. It does not globally turn off Tesla devices.
- Destroying the radio control centre dispatches the existing radio-control-destroyed event; the shared enemy-response code continues to own radio disruption. On load, the saved destroyed state restores the local radio-disruption effect.
- Tesla and radio objectives can be completed immediately after entering the base, before or after locating the Main Control Room.
- Both optional objectives and their object state survive campaign reloads.

### Outer Compound objective

- A visible Outer Compound gate marker is placed after the radio bunker.
- It only confirms `reach-outer-compound` after V2 launch prevention, on the ground floor.
- The future river transition is gated on completion of this escape objective, so the campaign cannot skip the exit goal by crossing the 7000 m distance threshold.

## Files and systems changed

- `js/modules/story/totenkopf-base-system.js` — new authored facility runtime, console, V2, Tesla/radio/exit wiring.
- `js/modules/story/story-chapter-director.js` — optional objective ordering and Outer Compound-to-river gating.
- `js/modules/story/story-runtime.js` — mode selection retains saved campaign progress.
- `js/modules/world/world-spawn-system.js` — authored facility spawn suppression and permanent Tesla barrier state.
- `js/modules/world/environment-update-system.js`, `world-collision.js`, `environment-renderer.js`, `building-renderer.js` — preserve and render authored objects within existing collision/render systems.
- `js/modules/ui/menu-controller.js`, `index.html`, `styles.css` — mode buttons and Story objective/sabotage panel.
- `package.json`, `index.html`, runtime asset URLs — version/cache update to 4.17.0.
- `CHAPTER_1_MISSION_FLOW.md`, `STORY_MODE_DESIGN.md`, `GAME_MODES_DESIGN.md`, `CHANGELOG.md`, `README.md`, `QA_REPORT.md` — current implementation status.
- `tests/story-mode-foundation.test.mjs`, `tests/totenkopf-authored-base.test.mjs` — campaign persistence, objective order, base layout, console sabotage, alarm restore, optional objectives and exit gate regressions.

## Not implemented yet

R32 is **not the complete first chapter**. The following still require implementation:

- A full multi-route exfiltration level beyond the current Outer Compound trigger.
- Reinforcement waves, dynamic door/searchlight lockdown and broader full-alert encounter direction. R32 alerts existing nearby enemies through the shared alarm system.
- River environment, water/wind/chain ambience, raised bridge, motor panel, shared animation/collision progress and an alternate route if the motor is unavailable.
- Sawmill location and Ludwig Kessler's Sprite-compatible NPC using the agreed **Wolfenstein: The Old Blood (2015)** appearance.
- Kessler conversation/camera sequence, chapter-completion screen and the final Chapter 1 achievement event through a fully playable cutscene.
- Checkpoint-based respawn/continue flow. Campaign objective state is persisted; the game does not yet resume the player at the saved world checkpoint.

## Validation

`npm run check` completed successfully:

- Import validation: **176 JavaScript files**, **174 runtime modules** loaded, relative imports resolved, no cycles.
- Syntax validation: **176 JavaScript files** passed.
- Automated tests: **638 passed, 0 failed**.

The local HTTP server returned `200 OK` for `index.html`. Chromium was attempted in headless mode with no-sandbox/single-process flags but hung before emitting DOM output or a screenshot; its log contains DBus errors. Therefore **no browser walkthrough or in-browser visual QA is claimed**. Unit tests validate module logic and state transitions, not the physical accessibility of every route/door/stair in the running browser.

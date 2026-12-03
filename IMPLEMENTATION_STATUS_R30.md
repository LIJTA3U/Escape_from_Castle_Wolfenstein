# R30 implementation status — partial delivery

This update is intentionally marked **partial**. R29 documentation explicitly states that Story Mode, its authored locations and the Kessler scene were design-only and absent from runtime. This update adds durable foundations and verified features but does not claim that the campaign is playable end-to-end.

## Implemented in R30

- Added global persistent achievement definitions:
  - `geist_hunter` — «ОХОТНИК НА ПРИВИДЕНИЙ», action `geist_kill`.
  - `rocket_cutter` — «РАКЕТА НЕ ВЗЛЕТИТ», action `rocket_system_destroyed`.
  - `chapter1_complete` — «ПЕРВАЯ ГЛАВА», action `chapter1_complete`.
- Connected a confirmed Geist death (`enemy.type === 10`) to the existing one-shot enemy-death reward callback and global progression store.
- Added a non-blocking, queued achievement-toast presentation with a dark blue/steel palette, accessibility live region, reduced-motion handling and duplicate suppression. Newly unlocked distance achievements use the same presentation path.
- Added a new 5×4 Geist sprite atlas with 20 animation frames and integrated its state resolver/loader into the current enemy renderer. The prior procedural draw remains as a fallback if the sprite cannot load. Physics, collision dimensions and AI are unchanged.
- Repaired the armed Blazkowicz pose reproducibly: the atlas generator restores the forearm/glove from action-atlas frame 7 into the upper 72 px of full-atlas frame 24. The lower-body seam remains at `y=72`; the existing weapon-only layer remains the sole firearm renderer.
- Bumped the app and sprite/comic cache key to `4.16.0` so browsers do not keep the old armed-body atlas or scripts.
- Added mode/chapter fields to the validated game-state contract with safe legacy defaults (`endless`, `null`).
- Added a versioned campaign-save store, idempotent objective tracker, validated encounter trigger definitions and Chapter 1 event director. It persists the requested objective/destruction/bridge/Kessler flags, enforces event ordering and unlocks the rocket/chapter achievements only after their corresponding confirmed events.
- Exposed `WolfGame.storyDebug` as a development event bridge for exercising the Chapter 1 state machine; it is not presented as a playable mode.

## Still not implemented — must not be reported as complete

- A selectable, playable Story Mode in the front-end menu.
- Authored Totenkopf buildings/interiors, checkpoint placement, command room, rocket controls, one-shot collapse effects and lockdown changes to AI/doors/searchlights.
- Actual Tesla and radio-centre world objects and their gameplay consequences.
- The river, animated water, raised bridge motor, shared `bridgeProgress` render/collision interpolation and alternate route.
- Ludwig Kessler's animated Sprite atlas using the confirmed *The Old Blood* appearance, sawmill NPC placement, dialogue, camera/input lock and final cutscene sequence.
- Full browser walkthrough at 6000 / 7000–8000 / 8500 m and visual/performance certification.

The event director is a state/persistence foundation only; it does not spawn world geometry or fake completion by distance. The debug bridge can test confirmed-event contracts, but it does not make the world set pieces exist.

## Validation

`npm run check` — passed: 174 JavaScript files, 172 runtime modules, relative imports resolved, no cycles; syntax check passed; **623 tests passed, 0 failed**. Local HTTP checks returned 200 for the app shell, modules and updated sprite PNGs. Headless Chromium timed out before producing a DOM dump or screenshot, so browser-only visual QA remains outstanding.

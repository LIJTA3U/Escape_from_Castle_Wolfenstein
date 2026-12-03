# Chapter 1 — mission flow (R32 partial implementation)

> **Partial playable vertical slice (R32).** Story Mode can be selected from the menu and the Totenkopf facility, Main Control Room console, V2 destruction event and Outer Compound trigger are now connected to the existing world systems. River/bridge, sawmill and Kessler scene remain unimplemented.

## Flow

1. **Opening dossier.** Six-panel comic presents the escape and the folder. The player starts only after dismissing the overlay.
2. **Approach and breach — 0–5999 m.** Preserve ordinary combat, buildings, dog tracking, vertical traversal and pick-ups. No scripted event should teleport the player past an existing obstacle.
3. **Totenkopf complex — 6000 m.** R32 spawns a fixed four-building facility (industrial approach, two-storey rocket command building, Tesla laboratory and radio bunker) using the existing building blueprints, garrison population, door/stair traversal, collision and renderer. Random world spawns are suppressed over the authored facility band so they do not layer into its corridors. The command building is discoverable by physically reaching the console room; there is no waypoint-only completion.
4. **Main objective.** R32 places the Main Rocket Control Room on the command building's upper floor. Reaching the console's floor and interaction radius confirms the first objective. Pressing E starts a 4.5-second hold; leaving range, changing floors or taking an interrupting hit cancels it. Completion commits the launch-prevention/destruction save transaction, plays the one-shot V2 destruction effect and emits a full-alert event to the existing enemy perception system. The mission HUD then switches to the evacuation objective.
5. **Optional tasks.** R32 tags one Tesla generator and the radio control centre in their authored buildings. The Tesla generator disables only its two linked electric barriers. The radio-centre destruction event is handled through the shared radio event bus; the existing enemy radio-disruption response remains the owner of enemy coordination changes. Either optional task can be completed as soon as the facility is entered, before or after the Main Control Room is found, and both are persisted.
6. **Lockdown and exfiltration.** R32 changes the chapter phase to evacuation, alerts existing nearby enemies through the shared alarm event, and places an Outer Compound exit trigger beyond the radio bunker. Touching it on the ground floor after V2 destruction confirms the third main objective. Additional reinforcement waves, dynamic door/searchlight lockdown and a more extensive exfiltration route remain follow-up work.
7. **River — 7000–8000 m.** Water is animated visually without a fluid simulation. River audio and wind/chain ambience are distance attenuated. The bridge starts raised and blocked.
8. **Bridge mechanism.** E is accepted only inside an interaction radius and when the control panel is reachable. Deck interpolation, support/chain animation, sound and collision geometry share one `bridgeProgress` state. The deck is non-traversable until the collision slope/height is safe, and the final collider matches the lowered deck.
9. **Sawmill — approx. 8500 m.** Kessler is rendered as a full animated Sprite-compatible actor, placed on a floor anchor with no collision overlap. The camera and player input are locked only for the authored conversation duration.
10. **Chapter end.** The short conversation ends with Kessler inviting B.J. inside to pass on information and establish contact. Store chapter completion, grant the single global achievement and return to normal post-mission/menu flow. No next-chapter teaser.

## Core state transitions

`approach → baseEntered → rocketControlReached → selfDestructArmed → rocketDestroyed → evacuation → riverApproach → bridgeLowering → bridgePassable → sawmillApproach → kesslerScene → chapterComplete`

Every transition must be idempotent. `bridgePassable` must be derived from deck progress and physical clearance, not a separate boolean that can drift from rendering. If the bridge motor is destroyed or inaccessible, the mission should provide a grounded alternate route or explicitly communicate the blocker; it must never leave the player with an invisible collider.

## Acceptance coverage

- Automated coverage now verifies: Story-only base spawn, four-building composition, Main Control Room discovery, interruption/retry, one-shot rocket destruction, optional objective ordering, linked Tesla barriers, radio event routing, Outer Compound exit gating, save restoration and random-spawn suppression.
- Still pending: browser walkthrough of the facility; physical traversal of every room/door/stair; bridge visual/collider synchronisation; reinforcement and lockdown behaviour; Kessler sprite/cutscene viewport checks.
- Chapter completion persists and grants one global unlock only once.


## R30 visual continuity decision

The agreed Kessler appearance reference is **Ludwig Kessler from Wolfenstein: The Old Blood (2015)**, played by Urs Remond. Use that version's appearance only; keep this project's own sawmill meeting, mission beats and dialogue continuity. Do not move the scene to Paderborn or import the Old Blood plot. Kessler's runtime Sprite/NPC and cutscene are not included in the R30 partial delivery.

## R32 — playable Totenkopf vertical slice

- Added separate Endless Mode and Story Mode buttons to the start menu; Endless remains the default.
- Added a four-building Totenkopf facility at the 6000 m story trigger using existing architecture types 1, 4, 8 and 5, with existing guard population, doors, stairs, collision and Canvas rendering.
- Suppressed random encounters, cover, pickups and procedural buildings through the authored base band.
- Added the upper-floor Main Rocket Control Room console, a V2 world prop, the 4.5-second interruptible E interaction, one-shot destruction effect and shared enemy alarm event.
- Added optional Tesla and radio objective tags; the Tesla circuit affects only linked barriers, and both optional objectives may be completed before the main console.
- Added an Outer Compound gate marker and a ground-floor trigger that is only accepted after rocket launch prevention. The river transition is gated on completion of this escape objective.
- Automated tests cover base composition, room discovery, console interruption/retry, optional-objective order, V2 destruction, alert emission, exit gating and random-spawn suppression.

**R32 limitations:** the Outer Compound is a trigger at the end of the current authored facility, not yet a multi-route exfiltration level. Reinforcement waves, full lockdown geometry, river/bridge, sawmill and Kessler remain incomplete.

## R31 — Totenkopf rocket objective clarification

The user's supplied mission briefing is now the canonical objective framing for this chapter:

> Немецкое Сопротивление сообщает, что Дэтсхед намерен запустить по Лондону ракету V2 с новым химическим боезарядом неизвестной разрушительной силы. Все ракеты оснащены переключателем самоуничтожения, обычно расположенным в главном пункте управления. Внутреннее устройство базы практически неизвестно: путь к пункту управления предстоит найти самостоятельно. После уничтожения ракеты ожидается полная боевая тревога. Необходимо выбраться с базы и добраться до внешнего периметра.

The three main objectives must appear and complete separately, only on their owning gameplay events:

1. `locate-main-control-room` — locate the Main Rocket Control Room; complete on `rocket-control-reached`.
2. `stop-v2-launch` — stop the V2 launch before launch; complete only after the control-room self-destruct transaction commits `rocket-system-destroyed` and marks `rocketLaunchPrevented`.
3. `reach-outer-compound` — locate the exit and proceed to the Outer Compound; complete on the confirmed `base-evacuated` event.

The console action is a short, interruptible hold interaction. It must not arm or destroy the rocket on the initial E press. Leaving interaction range, taking an interrupting hit, or changing the mission state cancels the current attempt; the player may retry while the console remains available. The interaction controller is implemented in R31 as a standalone service and is ready to be bound to the future authored console collider. The authored base/room/console world object and player proximity wiring are still not shipped.

R31 persists `rocketLaunchPrevented`, `escape.outerCompoundReached`, and objective checkpoints. R30's `rocket-destroyed` and `base-evacuated` objective IDs are migrated to the clarified IDs when an existing campaign save is loaded.

# Текущий статус миссии — R68 / runtime 4.61.0

Chapter I is the only implemented story chapter. R68 retains the R67 river gorge, 1,250 m raised bridge, lower water and matching ramp/landing/drowning rules. It aligns the Story castle anchor with Endless, synchronizes HUD hair colour to the sprite palette without leaving Canvas portrait rendering, adds a run-up-only high vault wall and verifies unique Scribe medallion persistence across saves. README is now the consolidated runtime mechanics/timing reference. CampaignSave schema v5 and legacy migrations v1–v4 remain unchanged. Distance places authored encounters but does not complete physical objectives. Chapter II and a separate map UI are not implemented. See `CHANGELOG.md` for current release history and automated verification. Sections labelled R36/R35/R34 below remain historical implementation notes.

# R36 — regression/balance update

R36 does not change the authored Chapter I sequence or add a new chapter. The Story flow remains the R35 chain from intro comic, Totenkopf and V2 sabotage through Full Alert, evacuation, river crossing, sawmill, Kessler scene and `chapterComplete`. Authored gates are still event/physical-interaction driven; distance is only a placement hint. R36 lowers dog appearance in shared *random* spawn selection by 0.5 percentage points. Deliberate authored/scripted dog placements are not modified. This spawn tuning is shared by Endless and Story because both use the same procedural encounter systems; it does not change Story set-piece progression.

# Chapter 1 — mission flow (R36)

> R35 completes Chapter I at the sawmill meeting. It does not create Chapter II. The final scene uses the user-supplied 2015 The Old Blood visual reference for Kessler as an original, symbol-free sprite interpretation; the meeting itself remains an authored scene in this project's alternative chronology.

## R35 — Kessler finale

After `riverCrossed`, physical sawmill arrival, the one-time `ludwig-kessler` spawn, `kesslerEncounterAvailable` / `kesslerSceneReady`, and completion of all mandatory objectives, pressing E in the existing interaction range starts the blocking in-world finale. Distance around 8500 m is placement only, never a completion trigger.

The deterministic sequence is:

1. `approach` — the chase ambience recedes and the player approaches the meeting space.
2. `cameraFocusBJ` — the existing Canvas camera focuses on Blazkowicz.
3. `kesslerReveal` — the armed but non-hostile Kessler is revealed in the sawmill.
4. `identityCheck` — Kessler asks who sent the player; Blazkowicz names Richard Wesley.
5. `wesleyReference` — Kessler recognizes Richard and the reason for the meeting.
6. `folderHandoff` — the player passes a visible dossier prop to Kessler.
7. `missionContext` — Kessler briefly explains that the documents must be reviewed and handled carefully.
8. `shelterInvitation` — Kessler invites Blazkowicz inside.
9. `sceneComplete` — scene state, `kesslerScenePlayed`, `chapterComplete` and the global achievement are committed once; the results overlay opens.

The dialogue is original Russian text and does not reproduce game dialogue from RTCW, The Old Blood, Wolfenstein (2009) or The New Order. Intro comic remains unchanged and does not show Kessler.

The player input lock is active only during the scene. The shared input bus still accepts the scene skip command. Skip commits through the same ending path. Reload during an unfinished scene aborts the transient sequence, restores controls and allows it to restart from E; it does not persist a half-locked cinematic. Errors during start/update/skip attempt to unlock input and restore the audio mix.

`chapterComplete` and `kesslerScenePlayed` are set only after `sceneComplete`. The existing global `chapter1_complete` achievement («ПЕРВАЯ ГЛАВА») is awarded from the Story Director only after the commit. Duplicate dispatch/reload cannot award it again or enqueue a second toast. Rocket Cutter and Geist Hunter achievements remain in the existing global store.

The results screen shows the V2 stop, Tesla/radio optional targets, outer compound, river crossing, Kessler meeting, last saved checkpoint and unlocked Chapter I achievements. It does not invent time/score statistics. “Следующая глава” is disabled because Chapter II is not implemented; New Campaign and Main Menu remain available.

## Earlier stopping points

R34 documents the sawmill arrival and scene-ready event below. R33 documents the river/bridge route in the historical sections. R35 changes the R34 stopping point: the first chapter now ends only after the final Kessler sequence.

# Chapter 1 — mission flow (R34)

> R34 extends the route from the opposite river bank into the authored sawmill encounter. It ends when the player can physically approach Ludwig Kessler and set the persisted scene-ready flag; it does not play the chapter finale or complete Chapter 1.

## R34 — sawmill and Kessler encounter

10. **Sawmill approach — approx. 8500 m.** This is an encounter-placement band, not an objective completion trigger. The Story-only sawmill is eligible only after the save-backed `riverCrossed` fact and the `sawmill-approach` encounter flag. Endless Mode does not instantiate this location.
11. **Sawmill yard entry.** A real player/yard-trigger overlap on the correct ground floor commits `sawmill-zone-reached` and advances to `sawmillApproach`. The authored scene includes an outer yard, work hall, saw mechanism, timber stacks, fence, traversable yard passages and Resistance traces.
12. **Ludwig Kessler.** On physical yard entry, one `ludwig-kessler` scene actor is created ahead in the player's view and anchored to the ground floor. He is cautious/non-hostile and uses the shared Canvas environment sprite path. E is accepted only in the interaction radius and on the correct floor; it records `kesslerEncounterAvailable` / `kesslerSceneReady` once.
13. **R34 stopping point.** No long dialogue, blocking final cutscene, ending transition, chapter-complete flag or “ПЕРВАЯ ГЛАВА” achievement is emitted. R35 owns those beats.

**Visual reference limitation:** the checked-in 4×6 RGBA atlas is an anonymous technical blockout with six animation cycles, not a confirmed visual match. An accessible, inspected Old Blood in-game render/model turnaround is still required before the NPC can pass likeness QA. Do not substitute RTCW or Wolfenstein (2009) designs.

## R67 river and Scribe behavior

- River channel has no full-width ground polygon. Upper ground exists only on the two banks; the water plane begins at `ground + 56` and is below the bridge. Falling without an active bridge/maintenance route removes ground support and can end in drowning.
- Bridge main span is at least 1,250 m (16,667 world px); two 420 px access ramps extend its authored object width. Rendering, support and crossing checks use a shared smoothstep surface; viewport culling uses full `x..x+w` bounds so the bridge remains visible after its left edge scrolls away.
- The pre-battle supply crate is ensured until opened. The type-14 Scribe is rehydrated independently of summoned allies, the arena clamps movement in both directions, MP3 voice lines are serialized/rate-limited and Veil orbs have their own visual/projectile path.
- The Tesla Gun is implemented as an instant ray; it terminates before the first opaque blocker. Ballistic projectile systems integrate gravity independent of frame step size.

## R65 historical presentation and world-retention details (superseded where noted by R67)

- The six-frame intro comic is shown on the first Story Mode launch, not on application boot. Gameplay stays paused while the comic is open; dismissal starts the run. The existing manual intro action can replay it later.
- Perimeter, river and sawmill backdrops crossfade rather than flash-cut. The castle landmark remains at its established lower-left anchor and shrinks gradually with distance.
- Story facilities, bridge pieces, sawmill scenery/logs, objectives and boss-owned set-pieces are retained even when off-screen. Generic props are still retired after a larger behind-camera grace interval.
- Historical R65 bridge span was 420–520 px. R67 supersedes it with a 1,250 m elevated crossing through a deep gorge, with lower water and 420 px approach/exit ramps.

## Flow

1. **Opening and approach — 0–5999 m.** Preserve ordinary combat, buildings, dog tracking, vertical traversal and pickups. Story distance locates authored set-pieces; it never completes a physical objective by itself.
2. **Totenkopf complex — 6000 m.** The four-building facility uses existing building blueprints, garrisons, doors, stairs, collision and Canvas rendering. Procedural spawns are suppressed over the authored facility band.
3. **V2 sabotage.** The Main Rocket Control Room is on the command building's upper floor. Reaching the console floor/radius discovers it. E starts the interruptible 4.5-second self-destruct interaction. Successful completion persists rocket destruction and launch prevention, emits the alarm event once, enters `FULL_ALERT`, then `EVACUATION`.
4. **Full Alert / lockdown.** The shared perception system informs only groups reached by alarm propagation; it does not reveal the player's exact position globally. Two finite save-backed reinforcement waves use the existing enemy spawner. The radio-centre objective can cancel the coordinated perimeter wave without disabling local AI. Selected inner doors lock, alternative exterior openings remain usable, searchlights sweep, and emergency lights/beacons activate.
5. **Outer Compound.** The previous exit trigger now marks only physical entry. The player then chooses one of two physically distinct paths: a higher, guarded north-wall route or a lower service-ditch route. Both lead to an actual gate. `base-evacuated` and `reach-outer-compound` are recorded only at the gate after a valid route ID is confirmed. Tesla destruction keeps only its linked electric barriers disabled.
6. **River approach — 7000–8000 m.** A separate riverfront is spawned only after evacuation is confirmed. The dark blue-grey water is a layered Canvas visual, not a fluid simulation. Water, wind and chain audio are attenuated by player distance. Random procedural world spawns are suppressed through the authored river band.
7. **Raised bridge.** The bridge begins raised. E operates the panel only at the correct floor and within range. One persisted `bridgeProgress` in 0…1 drives deck render, mechanism, audio and final collision state. The deck is not physically traversable until progress reaches the fully safe state.
8. **Technical bypass.** If the motor/panel becomes unavailable, a visible bank-side maintenance catwalk can be traversed using the existing platform physics. The alternative route is saved and is not a teleport.
9. **Opposite bank.** `riverCrossed` is committed only after the player physically traverses the gap by the fully lowered bridge or the activated maintenance bypass. A checkpoint is captured on the opposite bank. Only then can progression reach the future sawmill distance band.

## Core state transitions

`rocketDestroyed → fullAlert → evacuation → outerCompoundEntered → outerCompoundReached → riverApproach → bridgeLowering → bridgePassable → riverCrossed`

The alternate path substitutes a confirmed `alternateRouteStarted` / `riverCrossed` traversal for bridge lowering. Every event is idempotent and grounded in physical overlap, a reachable interaction, or a completed world traversal. Distance only locates authored set-pieces.

R34 extends the sequence only after the river transition: `riverCrossed → sawmill-approach (distance placement) → sawmill-zone-reached (physical entry) → sawmill-npc-spawned → kessler-encounter-available (E in range/on floor)`. The last event sets `kesslerSceneReady`; it does not start the R35 cutscene.

## Save and checkpoint rules

**Current R65 save contract:** CampaignSave schema v5 migrates legacy versions v1–v4 under the unchanged localStorage key. Checkpoints retain a serialized world snapshot plus irreversible campaign facts. Story Mode records an autosave at every newly crossed 2,000 m threshold (2,000, 4,000, 6,000 …), including distance, floor, player Y and phase. Continue chooses the newer valid snapshot; when the optional world snapshot is unavailable or cannot fit the browser storage quota, restore rebuilds authored set-pieces from the saved campaign facts and autosave metadata. Quota fallback preserves the compact mission record rather than abandoning the save. Global achievements remain in the separate progression store.

## R33 acceptance coverage (historical)

Automated tests cover save migration, finite/reload-safe waves, radio-disruption scope, checkpoint snapshot restoration, physical evacuation gating, bridge safe-state gating, alternate-route completion, river spawn suppression and single-objective HUD state. Automated checks are summarised in `CHANGELOG.md`; unit tests are not presented as a substitute for a browser visual playthrough.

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

> Немецкое Сопротивление сообщает, что Мёртвая голова намерен запустить по Лондону ракету V2 с новым химическим боезарядом неизвестной разрушительной силы. Все ракеты оснащены переключателем самоуничтожения, обычно расположенным в главном пункте управления. Внутреннее устройство базы практически неизвестно: путь к пункту управления предстоит найти самостоятельно. После уничтожения ракеты ожидается полная боевая тревога. Необходимо выбраться с базы и добраться до внешнего периметра.

The three main objectives must appear and complete separately, only on their owning gameplay events:

1. `locate-main-control-room` — locate the Main Rocket Control Room; complete on `rocket-control-reached`.
2. `stop-v2-launch` — stop the V2 launch before launch; complete only after the control-room self-destruct transaction commits `rocket-system-destroyed` and marks `rocketLaunchPrevented`.
3. `reach-outer-compound` — locate the exit and proceed to the Outer Compound; complete on the confirmed `base-evacuated` event.

The console action is a short, interruptible hold interaction. It must not arm or destroy the rocket on the initial E press. Leaving interaction range, taking an interrupting hit, or changing the mission state cancels the current attempt; the player may retry while the console remains available. The interaction controller is implemented in R31 as a standalone service and is ready to be bound to the future authored console collider. The authored base/room/console world object and player proximity wiring are still not shipped.

R31 persists `rocketLaunchPrevented`, `escape.outerCompoundReached`, and objective checkpoints. R30's `rocket-destroyed` and `base-evacuated` objective IDs are migrated to the clarified IDs when an existing campaign save is loaded.


## R38 rocket-base presentation correction

The command facility is presented as a dedicated Totenkopf V2 launch hall rather than a generic multi-storey building. A vertical reinforced shaft, the V2 body, lift carriage, clamps, guide rails and service gantry are integrated into the command-building renderer. The player still reaches the existing Main Rocket Control Room and console through the authored floor/door/stair geometry. Destroyed V2 state is retained in the rocket-silo descriptor and is not restored after campaign reload.

## R39 — video-led location and objective presentation

R39 introduces distinct Story-only backdrops for the castle approach, outer perimeter, river valley and sawmill. Background placement is phase-aware: the sawmill backdrop is selected only when CampaignSave confirms `riverCrossed`; the approximate 8420 m encounter band remains a placement hint, not a crossing/completion trigger. Endless keeps its previous background route. The mission HUD has one primary objective adapter; after bridge motor activation the active task becomes “ОПУСТИТЬ ПОДЪЁМНЫЙ МОСТ”, while optional Tesla/radio goals remain in the journal. See `qa/video-review/VIDEO_ANALYSIS_R39.md` for observations from the supplied video.

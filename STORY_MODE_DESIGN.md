> **Current R78 status:** Story and Endless share the same castle sprite/canvas choice and identical screen-space castle anchor. The detailed/distant fortress sprites follow the frontal Old Blood approach silhouette: a central ribbed keep, flanking towers, outward walls, snowy cliffs and cable-car support mast and are used only in Sprite mode; the original Canvas castle is untouched. The HUD portrait remains Canvas-only and now more closely matches the full-body sprite's swept hair, complexion and facial hair while retaining its expression/damage animation. The latest source and asset verification is recorded in `CHANGELOG.md`.

# Story Mode — design record and implementation status (R36)

> **Status: R78 retains the Chapter I finale and results flow. Story/Endless castle anchors now match exactly and the Sprite foundation reaches the terrain; the HUD portrait continues to render using Canvas only with sprite-matched hair tones. The new high wall requires a charged running jump, and Scribe medallion ownership is save-restored. Browser end-to-end acceptance remains open.**

> **Historical R35 status:** R35 implemented the Chapter I finale and results flow. After all physical river/sawmill prerequisites, E starts the deterministic Kessler state machine. Completion or safe skip commits `kesslerScenePlayed` and `chapterComplete`, unlocks the existing global “ПЕРВАЯ ГЛАВА” achievement once, and opens the Chapter I results screen. The current 4×6 Kessler atlas is an original generated, symbol-free interpretation guided by the user-provided 2015 The Old Blood screenshot; it is not an official extracted model. Browser visual QA remains open.

## R34 — historical sawmill boundary

- 8500 m locates the encounter only. The sawmill is instantiated only in Story Mode after the save-backed `riverCrossed` fact and `sawmill-approach` encounter flag; it is not generated in Endless.
- `sawmill-zone-reached` requires physical overlap at the authored yard entrance. `sawmill-npc-spawned` is one-shot and identifies `ludwig-kessler`. `kessler-encounter-available` requires a nearby player interaction on the ground floor.
- `sawmill-arrival` snapshots the NPC and scenery after spawn. CampaignSave v1/v2 migrate to v3 and preserve prior campaign facts and objectives.
- The 4×6 RGBA blockout atlas defines idle/talking/walking/turning/gesturing/alert cycles. This is a technical sprite contract only; the Old Blood character-specific silhouette, face, hair and clothing still require a verified source reference and art integration.

## R65 historical runtime notes (superseded by R67)

- `environment-update-system.js`, `environment-spawn.js` and `checkpoint-world-snapshot.js` share `story-world-persistence.js`. Authored Chapter I content is not deleted by the generic searchlight-route cleanup or ordinary camera-distance pruning; disposable world clutter still retires after a behind-camera grace interval.
- `comic-intro.js` exposes `showOnce()`. `MenuController` invokes it only after the first Story Mode start; the new run remains paused until the player dismisses the comic. The application boot/menu remains unobstructed, and `WolfGame.showIntro()` remains a manual replay action.
- `world-renderer-systems.js` crossfades old/new Story backdrops for 1.8 seconds. The castle stays at x=160 and the current ground baseline while its scale eases down with campaign distance. Endless parallax remains unchanged.
- Historical R65 bridge geometry used a 420–520 px span and a `ground - 18` surface. R67 replaces this with the 1,250 m gorge/bridge, its own ramp profile and a lower water plane.
- The 2,000 m autosave metadata remains recoverable without a world blob. Storage quota fallback drops optional snapshots before it gives up on campaign metadata; a snapshot-less restore reconstructs authored set-pieces using the saved distance, floor, player Y and phase.

## Runtime mode boundary

The menu exposes Endless Mode and Story Mode through `MenuController.onStartMode`. Both use the same game session and shared systems; `StoryRuntime` selects the chapter event director when Story Mode is active. Endless remains the default. This is a shared-runtime mode boundary, not a separate copy of the simulation or a fully independent `EndlessRunDirector` implementation.

The target design is a mode configuration passed once to the shared composition root:

- `EndlessModeConfig`: procedural world generation, distance progression, random encounters, score/record flow and existing restart semantics.
- `StoryModeConfig`: authored Chapter 1 checkpoints, mission objectives, scripted set pieces, cutscene gates and chapter-completion state.
- Shared services: player, movement/physics, weapons, combat, enemy simulation, world collision/rendering, audio, HUD, persistence and achievements.

The mode config may choose spawn/event providers and update objective state, but it must not copy player, combat, AI, rendering or physics systems. Story objectives should subscribe to committed gameplay events (for example `generatorDestroyed`, `radioDestroyed`, `rocketSystemDestroyed`, `bridgeLowered`, `kesslerConversationComplete`) instead of polling visual effects.

## Chapter 1 beats (R35 implementation status)

| World distance | Authored event | Completion contract |
|---:|---|---|
| 0–5999 m | Perimeter escape and travel | The intro dossier is presentation only; player control begins after it closes. |
| 6000 m | Totenkopf rocket complex | Main objective: reach command control and activate rocket self-destruct. Optional: disable Tesla generator and radio centre. |
| 6000 m onward | Full Alert and Outer Compound | Finite reinforcement waves, dynamic door/searchlight lockdown and two physical evacuation routes; the exit gate confirms evacuation. |
| 7000–8000 m | River, raised bridge and technical bypass | One `bridgeProgress` drives deck animation/state; the bridge is traversable only at safe progress, otherwise use the physical maintenance bypass. |
| approx. 8500 m | Story-only sawmill yard and Kessler finale | Encounter band is eligible only after `riverCrossed`; physical yard entry and E contact make the scene ready. The nine-state finale then commits `kesslerScenePlayed`, `chapterComplete` and the existing global `chapter1_complete` achievement once. A generated 4×6 symbol-free atlas is guided by the supplied 2015 The Old Blood reference; exact likeness and live browser rendering remain unverified. |

These are world-distance targets, not screen coordinates. R35 carries forward the R33 Totenkopf/evacuation/river route and R34's sawmill. Distance only locates the encounter; physical `riverCrossed`, yard entry, NPC readiness and E interaction gate the finale.

## R32 — historical playable Totenkopf vertical slice baseline

`js/modules/story/totenkopf-base-system.js` spawns four authored buildings at the 6000 m trigger using existing building blueprints and population services. The Main Rocket Control Room is on the upper floor of the command building. The player discovers it by reaching the console's real floor/range, then holds E for 4.5 seconds; leaving range/floor or taking a damage interrupt cancels the attempt. Completion saves V2 launch prevention, plays the destruction effect once and emits the existing enemy alarm event.

The optional Tesla objective disables only two barriers explicitly linked to its marked generator. The radio centre publishes through the shared radio event bus and preserves the existing AI radio-disruption owner. Both optional objectives are available after entering the base, even before the main control room is discovered. The Outer Compound trigger is accepted only after V2 destruction and before the river transition. Random world spawns are suppressed within the authored facility distance band.

This is a playable base-complex slice, not the full Chapter 1: the trigger is not yet a complete alternate exfiltration route; reinforcement waves, full dynamic lockdown, river, bridge, sawmill and Kessler remain open work.

## R31 — clarified Totenkopf objective sequence

The rocket-base briefing supplied by the user defines three distinct main objectives:

- `locate-main-control-room`: find the Main Rocket Control Room.
- `stop-v2-launch`: stop the V2 launch before launch by using the control-room self-destruct switch.
- `reach-outer-compound`: locate the exit and proceed to the Outer Compound after the base enters full alert.

The new rocket-console interaction service is a configurable, frame-updated hold action. It can be interrupted by leaving the interaction radius, taking an interrupting hit, or a mission-state change. It dispatches `rocket-self-destruct-armed` and `rocket-system-destroyed` only after the hold completes. It does not own player movement, collision, room geometry or UI input; those require the future authored control-room object. The three objectives are represented separately in the director and campaign save.

## Objective state model

Current serializable state (CampaignSave v4):

```js
{
  chapterId: 'chapter-1',
  checkpointId: 'perimeter-approach',
  main: { rocketControlReached: false, selfDestructArmed: false, rocketDestroyed: false },
  optional: { teslaGeneratorDestroyed: false, radioCentreDestroyed: false },
  bridge: { mechanismActivated: false, deckLowered: false },
  ending: { kesslerSceneStarted: false, kesslerScenePlayed: false, chapterComplete: false, sceneInProgress: false, sceneState: 'idle', sceneLineIndex: 0, completedAt: null }
}
```

The rocket is not a conventional high-HP enemy. The intended sequence is: locate control room → interact with command panel → expose the appropriate system state → perform a short, interruptible sabotage sequence → set a persistent destruction transaction → play a one-shot launch-complex collapse event → raise the base alert and switch the evacuation encounter director. Re-entry and save restoration must not replay the destruction transaction or respawn destroyed objectives.

The optional Tesla generator and radio centre must each publish a gameplay consequence. For example, the Tesla unit may deactivate only explicitly linked powered defenses; the radio centre may remove squad coordination/reinforcement dispatch but not magically turn off all enemy AI.

## HUD and checkpoint rules

Objective changes should be represented in the existing HUD and mission log through a single objective-state adapter. A task is complete only after its owning system confirms the event. The checkpoint must serialize objective flags, destroyed-object flags, bridge state and the cutscene completion flag. The three requested achievements must live in the global progression store, not in the Story Mode save slot.

## Continuity rules

The folder, Totenkopf rocket, chemical warhead and the exact operation are **author-created elements for Escape from Castle Wolfenstein** per the user's override. Do not claim that Totenkopf or its London chemical payload is a documented mission/weapon from the source games. The source-game dossier should distinguish operations from mission/level names; see `STORY_CONTINUITY.md`.

## R39 — Story location presentation and mission journal

Story background selection is explicitly keyed to the current campaign phase and confirmed crossing state. The outer perimeter, river valley and sawmill each have distinct authored backdrops; the sawmill does not appear before `riverCrossed`. The expandable mission journal is docked with the HUD/renderer controls. `StoryMissionPanel` is the only writer of the primary mission text and sabotage progress; encounter systems publish state/notice changes rather than directly editing the HUD. The bridge objective is promoted when bridge motor activation is committed.


## R67 river, Scribe and combat corrections

- The river backdrop paints only the two banks. The open channel remains air down to the lower water plane; the bridge deck sits above it, with collision and rendering sharing the same ramp surface. Long bridge/water entities are culled by their right edge as well as their left edge.
- The river crossing span is 1,250 m at 0.075 gameplay metres per world pixel. Approach and exit ramps are each 420 px; failure to stay on an active route removes ground support and allows the player to fall into the water.
- The Scribe actor is rehydrated only from a saved type-14 actor or recreated from campaign boss state. Summoned allies cannot be mistaken for the boss. The pre-fight crate is ensured until claimed; arena scroll bounds apply in both directions.
- User-supplied Scribe MP3s replace the prior WAV voice set. The six filename-identified lines are mapped one-to-one; the extra timestamped MP3 remains unused until its intended dialogue is identified. Voice playback has encounter-level line guards and a serialized audio channel.
- Tesla is an instantaneous ray and stops at the first opaque world blocker; ballistic projectiles use integrated gravity. Scribe-specific Veil orbs and animation-state selection remain independent of ordinary pistol projectile/pose rendering.

## R66 bridge and encounter continuity

The authored river span is at least 500 campaign metres (campaign distance is 0.075 metres per world pixel). The river surface is below the bank plane; the bridge uses matching collision/deck height and long stone-to-steel approach ramps. Its visual lowering is a coherent vertical easing from a raised position to the exact walkable deck plane. The Scribe encounter is authored in the opening playable section of the long span, with arena bounds local to the fight. Kessler's first confirmed physical interaction starts his cutscene immediately; stale sawmill actor anchors are normalized to the yard floor for cinematic staging.

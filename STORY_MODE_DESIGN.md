# Story Mode — design record and implementation status (R30)

> **Status: partial playable vertical slice (R32), not a complete campaign.** The menu can start Story Mode; the 6000 m Totenkopf facility, Main Control Room console, V2 destruction transaction, linked Tesla barriers, radio-centre objective and Outer Compound trigger use the existing world systems. The river/bridge, sawmill, Ludwig Kessler NPC/cutscene, chapter-completion screen and full lockdown/reinforcement flow remain unimplemented.

## Runtime mode boundary

The menu exposes Endless Mode and Story Mode through `MenuController.onStartMode`. Both use the same game session and shared systems; `StoryRuntime` selects the chapter event director when Story Mode is active. Endless remains the default. This is a shared-runtime mode boundary, not a separate copy of the simulation or a fully independent `EndlessRunDirector` implementation.

The target design is a mode configuration passed once to the shared composition root:

- `EndlessModeConfig`: procedural world generation, distance progression, random encounters, score/record flow and existing restart semantics.
- `StoryModeConfig`: authored Chapter 1 checkpoints, mission objectives, scripted set pieces, cutscene gates and chapter-completion state.
- Shared services: player, movement/physics, weapons, combat, enemy simulation, world collision/rendering, audio, HUD, persistence and achievements.

The mode config may choose spawn/event providers and update objective state, but it must not copy player, combat, AI, rendering or physics systems. Story objectives should subscribe to committed gameplay events (for example `generatorDestroyed`, `radioDestroyed`, `rocketSystemDestroyed`, `bridgeLowered`, `kesslerConversationComplete`) instead of polling visual effects.

## Chapter 1 beats (full plan; R32 partial implementation)

| World distance | Authored event | Completion contract |
|---:|---|---|
| 0–5999 m | Perimeter escape and travel | The intro dossier is presentation only; player control begins after it closes. |
| 6000 m | Totenkopf rocket complex | Main objective: reach command control and activate rocket self-destruct. Optional: disable Tesla generator and radio centre. |
| 6000 m onward | Emergency lockdown and exfiltration | Alert state changes enemy reinforcements, doors/searchlights and route pressure; player must reach the outer perimeter. |
| 7000–8000 m | River and raised bridge | E activates a proximity-checked bridge motor; the bridge collider moves with the visual deck and is traversable only in safe states. |
| approx. 8500 m | Sawmill and Ludwig Kessler | Kessler is an animated NPC. A blocking cutscene ends after the information handoff and invitation to shelter; Chapter 1 then completes. |

These are world-distance targets, not screen coordinates. R32 implements the 6000 m base entry and Outer Compound trigger. River/bridge and sawmill remain future authored events; progression to the river is gated until the Outer Compound objective is complete.

## R32 — playable Totenkopf vertical slice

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

Proposed serializable state:

```js
{
  chapterId: 'chapter-1',
  checkpointId: 'perimeter-approach',
  main: { rocketControlReached: false, selfDestructArmed: false, rocketDestroyed: false },
  optional: { teslaGeneratorDestroyed: false, radioCentreDestroyed: false },
  bridge: { mechanismActivated: false, deckLowered: false },
  ending: { kesslerScenePlayed: false, chapterComplete: false }
}
```

The rocket is not a conventional high-HP enemy. The intended sequence is: locate control room → interact with command panel → expose the appropriate system state → perform a short, interruptible sabotage sequence → set a persistent destruction transaction → play a one-shot launch-complex collapse event → raise the base alert and switch the evacuation encounter director. Re-entry and save restoration must not replay the destruction transaction or respawn destroyed objectives.

The optional Tesla generator and radio centre must each publish a gameplay consequence. For example, the Tesla unit may deactivate only explicitly linked powered defenses; the radio centre may remove squad coordination/reinforcement dispatch but not magically turn off all enemy AI.

## HUD and checkpoint rules

Objective changes should be represented in the existing HUD and mission log through a single objective-state adapter. A task is complete only after its owning system confirms the event. The checkpoint must serialize objective flags, destroyed-object flags, bridge state and the cutscene completion flag. The three requested achievements must live in the global progression store, not in the Story Mode save slot.

## Continuity rules

The folder, Totenkopf rocket, chemical warhead and the exact operation are **author-created elements for Escape from Castle Wolfenstein** per the user's override. Do not claim that Totenkopf or its London chemical payload is a documented mission/weapon from the source games. The source-game dossier should distinguish operations from mission/level names; see `STORY_CONTINUITY.md`.

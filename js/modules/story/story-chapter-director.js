import { createObjectiveTracker, CHAPTER_1_OBJECTIVES } from './objective-tracker.js';
import { CHAPTER_1_ENCOUNTERS } from './encounter-definition.js';

const PHASE_ORDER = Object.freeze([
  'approach', 'baseEntered', 'rocketControlReached', 'selfDestructArmed', 'rocketDestroyed',
  'evacuation', 'riverApproach', 'bridgeLowering', 'bridgePassable', 'riverCrossed',
  'sawmillApproach', 'kesslerScene', 'chapterComplete'
]);
const KESSLER_SCENE_STATES = Object.freeze(['approach', 'cameraFocusBJ', 'kesslerReveal', 'identityCheck', 'wesleyReference', 'folderHandoff', 'missionContext', 'shelterInvitation', 'sceneComplete']);
const SCENE_STATE_INDEX = new Map(KESSLER_SCENE_STATES.map((state, index) => [state, index]));
const KESSLER_SCENE_REQUIRED_OBJECTIVES = Object.freeze(['locate-main-control-room', 'stop-v2-launch', 'reach-outer-compound', 'cross-river', 'reach-sawmill', 'kessler-encounter-available']);
const CHECKPOINTS = new Set([
  'totenkopf-main-control-room', 'totenkopf-emergency-evacuation',
  'totenkopf-outer-compound', 'river-approach', 'river-opposite-bank', 'sawmill-arrival'
]);

/** Chapter 1 event coordinator. Gameplay systems own actors, collision and physical confirmation. */
export function createStoryChapterDirector({
  campaignSave,
  progressionSystem = null,
  onAchievementUnlocked = () => {},
  onEncounter = () => {},
  onPhaseChanged = () => {},
  onAlertStateChanged = () => {},
  onStoryEvent = () => {},
  onCheckpointActivated = () => null,
  onAutosaveActivated = () => null,
  onAutosaveSaved = () => {},
  objectives = CHAPTER_1_OBJECTIVES,
  encounters = CHAPTER_1_ENCOUNTERS
} = {}) {
  if (!campaignSave || typeof campaignSave.getState !== 'function' || typeof campaignSave.commit !== 'function') {
    throw new TypeError('StoryChapterDirector requires a campaign save system');
  }
  const initial = campaignSave.getState();
  const legacyObjectiveIds = new Map([
    ['rocket-destroyed', 'stop-v2-launch'],
    ['base-evacuated', 'reach-outer-compound']
  ]);
  const migratedCompleted = [...new Set(initial.completedObjectives.map(id => legacyObjectiveIds.get(id) || id))];
  const legacyOuterCompoundReached = initial.completedObjectives.includes('base-evacuated');
  const needsObjectiveMigration = migratedCompleted.length !== initial.completedObjectives.length ||
    migratedCompleted.some((id, index) => id !== initial.completedObjectives[index]);
  if (needsObjectiveMigration || (legacyOuterCompoundReached && !initial.escape?.outerCompoundReached)) {
    campaignSave.commit(draft => {
      draft.completedObjectives = migratedCompleted;
      if (legacyOuterCompoundReached) draft.escape.outerCompoundReached = true;
      if (draft.main.rocketDestroyed) draft.main.rocketLaunchPrevented = true;
    });
  }
  const tracker = createObjectiveTracker({
    definitions: objectives,
    completed: migratedCompleted,
    onComplete: definition => campaignSave.markObjectiveComplete(definition.id)
  });
  const encounterById = new Map(encounters.map(encounter => [encounter.id, encounter]));
  const phases = new Set(PHASE_ORDER);
  const emitted = new Set(campaignSave.getState().encounterFlags);

  function current() { return campaignSave.getState(); }
  function record(type, payload = {}) {
    onStoryEvent(type, Object.freeze({ ...payload, phase: current().phase, alertState: current().alertState }));
  }
  function setPhase(next, context = null) {
    if (!phases.has(next)) throw new RangeError(`Unknown Chapter 1 phase: ${next}`);
    const before = current().phase;
    if (before === next) return false;
    campaignSave.setPhase(next);
    onPhaseChanged(next, before, context);
    record('chapter-phase-changed', { phase: next, previous: before, context });
    return true;
  }
  function setAlertState(next, context = null) {
    if (!['NORMAL', 'SUSPICIOUS', 'FULL_ALERT', 'EVACUATION'].includes(next)) return false;
    const before = current().alertState;
    if (before === next) return false;
    campaignSave.commit(draft => { draft.alertState = next; });
    onAlertStateChanged(next, before, context);
    record('base-alert-state-changed', { state: next, previous: before, context });
    return true;
  }
  function completeObjective(id, context) { tracker.complete(id, context); }
  function unlock(action) {
    const achievement = progressionSystem?.recordAction?.(action) || null;
    if (achievement) onAchievementUnlocked(achievement);
    return achievement;
  }
  function activateCheckpoint(id, payload = {}) {
    if (!CHECKPOINTS.has(id)) return false;
    const state = current();
    const context = {
      distance: payload.distance ?? state.checkpointState?.distance ?? 0,
      floorIndex: payload.floorIndex ?? 0,
      playerY: payload.playerY ?? 590,
      phase: state.phase
    };
    let worldSnapshot = null;
    try { worldSnapshot = onCheckpointActivated(id, Object.freeze({ ...context, phase: state.phase })); } catch { worldSnapshot = null; }
    const changed = campaignSave.setCheckpoint(id, { ...context, worldSnapshot });
    if (changed) record('checkpoint-activated', { checkpointId: id, ...context });
    return changed;
  }
  function triggerEncounter(definition, distance, { phase = current().phase, requireDistance = true } = {}) {
    if (!definition || emitted.has(definition.id)) return false;
    const state = current();
    if (definition.requiresPhase && state.phase !== definition.requiresPhase) return false;
    if (requireDistance && (distance < definition.trigger.min || distance > definition.trigger.max)) return false;
    emitted.add(definition.id);
    campaignSave.markEncounterTriggered(definition.id);
    onEncounter(definition, Object.freeze({ distance, phase }));
    return true;
  }

  function updateDistance(distance, mode = 'story', details = {}) {
    const value = Number(distance);
    if (mode !== 'story' || !Number.isFinite(value) || value < 0) return [];
    const triggered = [];
    if (current().phase === 'approach' && value >= 6000) setPhase('baseEntered', { distance: value });
    const baseEncounter = encounterById.get('totenkopf-complex');
    if (triggerEncounter(baseEncounter, value)) triggered.push(baseEncounter.id);

    // Distance locates authored world bands only. It never completes an
    // evacuation, selects a river route, lowers a bridge or confirms crossing.
    if (current().phase === 'riverCrossed' && value >= 8500) {
      const sawmillEncounter = encounterById.get('sawmill-approach');
      if (triggerEncounter(sawmillEncounter, value)) {
        triggered.push(sawmillEncounter.id);
        campaignSave.commit(draft => { draft.sawmill.encounterSpawned = true; });
      }
    }

    const latestMilestone = Math.floor(value / 2000) * 2000;
    const lastMilestone = Number(current().autosaveState?.milestone) || 0;
    if (latestMilestone >= 2000 && latestMilestone > lastMilestone) {
      const context = {
        milestone: latestMilestone,
        distance: value,
        floorIndex: Math.max(0, Math.min(3, Math.floor(Number(details.floorIndex) || 0))),
        playerY: Number.isFinite(details.playerY) ? details.playerY : 590,
        phase: current().phase
      };
      let worldSnapshot = null;
      try { worldSnapshot = onAutosaveActivated(latestMilestone, Object.freeze({ ...context })); } catch { worldSnapshot = null; }
      if (typeof campaignSave.setAutosave === 'function' && campaignSave.setAutosave({ ...context, worldSnapshot })) {
        try { onAutosaveSaved(latestMilestone, Object.freeze({ ...context })); } catch { /* The durable save has already committed. */ }
        record('campaign-autosaved', { milestone: latestMilestone, distance: value, floorIndex: context.floorIndex });
      }
    }
    return triggered;
  }

  function dispatch(eventName, payload = {}) {
    if (typeof eventName !== 'string' || !eventName) return false;
    const state = current();
    switch (eventName) {
      case 'rocket-control-reached':
        if (state.phase !== 'baseEntered' || state.main.rocketControlReached) return false;
        campaignSave.commit(draft => { draft.main.rocketControlReached = true; });
        activateCheckpoint('totenkopf-main-control-room', payload);
        completeObjective('locate-main-control-room', payload);
        setPhase('rocketControlReached', payload);
        return true;
      case 'rocket-self-destruct-armed':
        if (!state.main.rocketControlReached || state.main.selfDestructArmed || state.main.rocketDestroyed) return false;
        campaignSave.commit(draft => { draft.main.selfDestructArmed = true; });
        setPhase('selfDestructArmed', payload);
        return true;
      case 'rocket-system-destroyed':
        if (!state.main.selfDestructArmed || state.main.rocketDestroyed || state.main.rocketLaunchPrevented) return false;
        campaignSave.commit(draft => {
          draft.main.rocketDestroyed = true;
          draft.main.rocketLaunchPrevented = true;
          draft.destroyedObjectIds = [...new Set([...draft.destroyedObjectIds, 'totenkopf-rocket-system'])];
        });
        completeObjective('stop-v2-launch', payload);
        setPhase('rocketDestroyed', payload);
        setAlertState('FULL_ALERT', payload);
        record('rocket-system-destroyed', payload);
        setPhase('evacuation', payload);
        setAlertState('EVACUATION', payload);
        activateCheckpoint('totenkopf-emergency-evacuation', payload);
        unlock('rocket_system_destroyed');
        return true;
      case 'tesla-generator-destroyed':
        if (state.phase === 'approach' || state.optional.teslaGeneratorDestroyed) return false;
        campaignSave.commit(draft => {
          draft.optional.teslaGeneratorDestroyed = true;
          draft.destroyedObjectIds = [...new Set([...draft.destroyedObjectIds, String(payload.objectId || 'totenkopf-tesla-generator')])];
        });
        completeObjective('tesla-generator-destroyed', payload);
        record('tesla-generator-destroyed', payload);
        return true;
      case 'radio-centre-destroyed':
        if (state.phase === 'approach' || state.optional.radioCentreDestroyed) return false;
        campaignSave.commit(draft => {
          draft.optional.radioCentreDestroyed = true;
          draft.destroyedObjectIds = [...new Set([...draft.destroyedObjectIds, String(payload.objectId || 'totenkopf-radio-centre')])];
        });
        completeObjective('radio-centre-disabled', payload);
        record('radio-centre-destroyed', payload);
        return true;
      case 'outer-compound-entered':
        if (!payload.physical || !state.main.rocketLaunchPrevented || state.phase !== 'evacuation' || state.escape.outerCompoundEntered) return false;
        campaignSave.commit(draft => { draft.escape.outerCompoundEntered = true; });
        record('outer-compound-entered', payload);
        return true;
      case 'base-evacuated':
        if (!payload.physical || !state.main.rocketLaunchPrevented || state.phase !== 'evacuation' ||
            !state.escape.outerCompoundEntered || state.escape.outerCompoundReached ||
            !['north-wall', 'service-ditch'].includes(payload.routeId) || state.escape.routeId !== payload.routeId) return false;
        campaignSave.commit(draft => {
          draft.escape.outerCompoundReached = true;
          draft.escape.routeId = payload.routeId;
        });
        completeObjective('reach-outer-compound', payload);
        activateCheckpoint('totenkopf-outer-compound', payload);
        record('base-evacuated', payload);
        return true;
      case 'evacuation-route-selected':
        if (!state.escape.outerCompoundEntered || state.escape.routeId || !['north-wall', 'service-ditch'].includes(payload.routeId)) return false;
        campaignSave.commit(draft => { draft.escape.routeId = payload.routeId; });
        record('evacuation-route-selected', payload);
        return true;
      case 'river-approach-reached': {
        if (!payload.physical || !state.escape.outerCompoundReached || state.escape.riverApproachReached || state.phase !== 'evacuation') return false;
        campaignSave.commit(draft => {
          draft.escape.riverApproachReached = true;
          draft.river.approachReached = true;
        });
        completeObjective('find-river-crossing', payload);
        activateCheckpoint('river-approach', payload);
        setPhase('riverApproach', payload);
        const encounter = encounterById.get('river-and-raised-bridge');
        triggerEncounter(encounter, Number(payload.distance) || 0, { requireDistance: false });
        record('river-approach-reached', payload);
        return true;
      }
      case 'bridge-motor-activated':
        if (!payload.physical || !payload.panelAccessible || state.phase !== 'riverApproach' || state.bridge.mechanismActivated || !state.bridge.motorAvailable) return false;
        campaignSave.commit(draft => { draft.bridge.mechanismActivated = true; });
        setPhase('bridgeLowering', payload);
        record('bridge-motor-activated', payload);
        return true;
      case 'bridge-progress': {
        if (!state.bridge.mechanismActivated || state.bridge.deckLowered || state.phase !== 'bridgeLowering') return false;
        const progress = clamp01(payload.progress);
        if (progress <= state.bridgeProgress) return false;
        campaignSave.commit(draft => {
          draft.bridgeProgress = progress;
          draft.bridge.deckProgress = progress;
          if (progress >= 1) draft.bridge.deckLowered = true;
        });
        if (progress >= 1) {
          setPhase('bridgePassable', payload);
          completeObjective('bridge-lowered', payload);
        }
        record('bridge-progress', { progress });
        return true;
      }
      case 'bridge-motor-disabled':
        if (!state.escape.riverApproachReached || !state.bridge.motorAvailable) return false;
        campaignSave.commit(draft => { draft.bridge.motorAvailable = false; });
        record('bridge-motor-disabled', payload);
        return true;
      case 'river-alternate-route-started':
        if (!payload.physical || !['riverApproach', 'bridgeLowering'].includes(state.phase) || state.escape.alternateRouteStarted || state.escape.riverCrossed) return false;
        campaignSave.commit(draft => {
          draft.escape.alternateRouteStarted = true;
          draft.river.alternateRouteStarted = true;
        });
        record('river-alternate-route-started', payload);
        return true;
      case 'river-crossed': {
        const bridgeSafe = payload.route === 'bridge' && state.bridgeProgress >= 1 && state.bridge.deckLowered;
        const alternateSafe = payload.route === 'alternate' && state.escape.alternateRouteStarted;
        if (!payload.physical || state.phase === 'riverCrossed' || (!bridgeSafe && !alternateSafe)) return false;
        campaignSave.commit(draft => {
          draft.escape.riverCrossed = true;
          draft.river.crossed = true;
          // Preserve the actual far-bank crossing distance. The renderer uses
          // this durable anchor to blend the river into the Black Forest over
          // the following 520 m; falling back to the current distance on every
          // update made the transition restart perpetually and kept alpine peaks
          // visible behind the sawmill.
          const crossedAt = Math.max(0, Number(payload.distance) || Number(state.lastDistance) || 0);
          draft.escape.riverCrossedDistance = crossedAt;
          draft.river.riverCrossedDistance = crossedAt;
          if (alternateSafe) {
            draft.escape.alternateRouteCompleted = true;
            draft.river.alternateRouteCompleted = true;
          }
        });
        completeObjective('cross-river', payload);
        activateCheckpoint('river-opposite-bank', payload);
        setPhase('riverCrossed', payload);
        record('river-crossed', payload);
        return true;
      }
      case 'sawmill-zone-reached':
        if (!payload.physical || !state.escape.riverCrossed || state.phase !== 'riverCrossed' ||
            !state.encounterFlags.includes('sawmill-approach') || state.sawmill.approachReached) return false;
        campaignSave.commit(draft => { draft.sawmill.approachReached = true; });
        setPhase('sawmillApproach', payload);
        completeObjective('reach-sawmill', payload);
        record('sawmill-zone-reached', payload);
        return true;
      case 'sawmill-npc-spawned':
        if (state.phase !== 'sawmillApproach' || !state.sawmill.approachReached ||
            state.sawmill.kesslerSpawned || payload.actorId !== 'ludwig-kessler' || !payload.authoredSpawn) return false;
        campaignSave.commit(draft => { draft.sawmill.kesslerSpawned = true; });
        record('sawmill-npc-spawned', payload);
        return true;
      case 'kessler-encounter-available':
        if (state.phase !== 'sawmillApproach' || !state.sawmill.approachReached || !state.sawmill.kesslerSpawned ||
            state.sawmill.kesslerEncounterAvailable || !payload.physical || !payload.npcPresent ||
            payload.actorId !== 'ludwig-kessler') return false;
        campaignSave.commit(draft => {
          draft.sawmill.kesslerEncounterAvailable = true;
          draft.sawmill.kesslerSceneReady = true;
        });
        completeObjective('kessler-encounter-available', payload);
        record('kessler-encounter-available', payload);
        return true;
      case 'kessler-scene-started': {
        const requiredDone = KESSLER_SCENE_REQUIRED_OBJECTIVES.every(id => state.completedObjectives.includes(id));
        if (payload.mode !== 'story' || !payload.physical || !payload.playerSafe || !payload.npcSafe ||
            payload.actorId !== 'ludwig-kessler' || state.phase !== 'sawmillApproach' ||
            !state.escape.riverCrossed || !state.sawmill.approachReached || !state.sawmill.kesslerSpawned ||
            !state.sawmill.kesslerEncounterAvailable || !state.sawmill.kesslerSceneReady ||
            state.ending.kesslerScenePlayed || state.ending.chapterComplete || state.ending.sceneInProgress || !requiredDone) return false;
        campaignSave.commit(draft => {
          draft.ending.kesslerSceneStarted = true;
          draft.ending.sceneInProgress = true;
          draft.ending.sceneState = 'approach';
          draft.ending.sceneLineIndex = 0;
          draft.ending.sceneElapsed = 0;
          draft.ending.sceneLineElapsed = 0;
        });
        setPhase('kesslerScene', payload);
        record('kessler-scene-started', payload);
        return true;
      }
      case 'kessler-scene-state-changed': {
        if (!state.ending.sceneInProgress || state.ending.kesslerScenePlayed || state.ending.chapterComplete ||
            !SCENE_STATE_INDEX.has(payload.state)) return false;
        const previousIndex = SCENE_STATE_INDEX.get(state.ending.sceneState) ?? -1;
        const nextIndex = SCENE_STATE_INDEX.get(payload.state);
        const nextLine = Math.max(0, Math.min(20, Math.floor(Number(payload.lineIndex) || 0)));
        const nextElapsed = Math.max(0, Math.min(120, Number(payload.elapsed) || 0));
        const nextLineElapsed = Math.max(0, Math.min(90, Number(payload.lineElapsed) || 0));
        const forward = payload.fastForward === true;
        const samePosition = nextIndex === previousIndex && nextLine === state.ending.sceneLineIndex;
        const timelineForward = payload.timeline === true && samePosition &&
          (nextElapsed > (Number(state.ending.sceneElapsed) || 0) + .45 ||
           nextLineElapsed > (Number(state.ending.sceneLineElapsed) || 0) + .45);
        if ((!forward && (nextIndex < previousIndex || nextIndex > previousIndex + 1)) ||
            (nextIndex === previousIndex && !forward && !samePosition && nextLine !== state.ending.sceneLineIndex + 1) ||
            (nextIndex > previousIndex && nextLine !== 0)) return false;
        if (samePosition && !timelineForward && !forward) return false;
        campaignSave.commit(draft => {
          draft.ending.sceneState = payload.state;
          draft.ending.sceneLineIndex = nextLine;
          draft.ending.sceneElapsed = nextElapsed;
          draft.ending.sceneLineElapsed = nextLineElapsed;
        });
        record('kessler-scene-state-changed', { state: payload.state, lineIndex: nextLine,
          elapsed: nextElapsed, lineElapsed: nextLineElapsed, timeline: timelineForward, fastForward: forward });
        return true;
      }
      case 'kessler-scene-aborted':
        if (!state.ending.sceneInProgress || state.ending.chapterComplete || state.ending.kesslerScenePlayed) return false;
        campaignSave.commit(draft => {
          draft.ending.sceneInProgress = false;
          draft.ending.sceneState = 'idle';
          draft.ending.sceneLineIndex = 0;
          draft.ending.sceneElapsed = 0;
          draft.ending.sceneLineElapsed = 0;
        });
        if (current().phase === 'kesslerScene') setPhase('sawmillApproach', { recovered: true, reason: payload.reason || 'aborted' });
        record('kessler-scene-aborted', { reason: payload.reason || 'aborted' });
        return true;
      case 'kessler-scene-completed': {
        if (!payload.sequenceComplete || payload.state !== 'sceneComplete' || !state.ending.sceneInProgress ||
            state.ending.sceneState !== 'sceneComplete' || state.ending.kesslerScenePlayed || state.ending.chapterComplete) return false;
        campaignSave.commit(draft => {
          draft.ending.kesslerScenePlayed = true;
          draft.ending.chapterComplete = true;
          draft.ending.sceneInProgress = false;
          draft.ending.completedAt = new Date().toISOString();
          draft.completedObjectives = [...new Set([...draft.completedObjectives, 'kessler-conversation-complete'])];
        });
        completeObjective('kessler-conversation-complete', payload);
        setPhase('chapterComplete', payload);
        record('chapter-complete', { source: 'kessler-final-scene', achievement: 'chapter1_complete' });
        unlock('chapter1_complete');
        return true;
      }
      case 'kessler-conversation-complete':
        return false;
      default:
        return false;
    }
  }

  function restorePhase(next) {
    if (!phases.has(next)) return false;
    const currentIndex = PHASE_ORDER.indexOf(current().phase);
    const targetIndex = PHASE_ORDER.indexOf(next);
    // Restoring an autosave may advance stale phase metadata, but never rewind
    // an already committed campaign event or fabricate objectives/mission facts.
    if (targetIndex <= currentIndex) return false;
    return setPhase(next, { restored: true, source: 'campaign-autosave' });
  }

  function reset() {
    const previous = current().phase;
    campaignSave.reset();
    tracker.reset([]);
    emitted.clear();
    onPhaseChanged('approach', previous, { reset: true });
    onAlertStateChanged('NORMAL', current().alertState, { reset: true });
    return getSnapshot();
  }

  function getSnapshot() {
    const state = current();
    return Object.freeze({
      ...state,
      main: Object.freeze({ ...state.main }),
      optional: Object.freeze({ ...state.optional }),
      escape: Object.freeze({ ...state.escape }),
      bridge: Object.freeze({ ...state.bridge }),
      river: Object.freeze({ ...state.river }),
      sawmill: Object.freeze({ ...state.sawmill }),
      checkpointState: Object.freeze({ ...state.checkpointState }),
      reinforcementWaves: Object.freeze({ launched: Object.freeze([...state.reinforcementWaves.launched]), completed: Object.freeze([...state.reinforcementWaves.completed]) }),
      ending: Object.freeze({ ...state.ending }),
      completedObjectives: Object.freeze(tracker.getCompleted()),
      objectives: Object.freeze(tracker.getSnapshot()),
      encounterFlags: Object.freeze([...emitted])
    });
  }

  return Object.freeze({ updateDistance, dispatch, reset, getSnapshot, activateCheckpoint, restorePhase, objectives: tracker });
}

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
export const CHAPTER_1_PHASES = PHASE_ORDER;

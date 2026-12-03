import { createObjectiveTracker, CHAPTER_1_OBJECTIVES } from './objective-tracker.js';
import { CHAPTER_1_ENCOUNTERS } from './encounter-definition.js';

const PHASE_ORDER = Object.freeze([
  'approach', 'baseEntered', 'rocketControlReached', 'selfDestructArmed', 'rocketDestroyed',
  'evacuation', 'riverApproach', 'bridgeLowering', 'bridgePassable', 'sawmillApproach',
  'kesslerScene', 'chapterComplete'
]);

/** Chapter 1 story-event coordinator. It never simulates actors or changes collision. */
export function createStoryChapterDirector({
  campaignSave,
  progressionSystem = null,
  onAchievementUnlocked = () => {},
  onEncounter = () => {},
  onPhaseChanged = () => {},
  objectives = CHAPTER_1_OBJECTIVES,
  encounters = CHAPTER_1_ENCOUNTERS
} = {}) {
  if (!campaignSave || typeof campaignSave.getState !== 'function' || typeof campaignSave.commit !== 'function') {
    throw new TypeError('StoryChapterDirector requires a campaign save system');
  }
  const initial = campaignSave.getState();
  // R30 saves used two earlier objective IDs. Map them in memory and persist
  // the current IDs so returning players keep their completed mission records.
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
  const emitted = new Set(initial.encounterFlags);

  function current() { return campaignSave.getState(); }
  function setPhase(next, context = null) {
    if (!phases.has(next)) throw new RangeError(`Unknown Chapter 1 phase: ${next}`);
    const before = current().phase;
    if (before === next) return false;
    campaignSave.setPhase(next);
    onPhaseChanged(next, before, context);
    return true;
  }
  function completeObjective(id, context) { tracker.complete(id, context); }
  function unlock(action) {
    const achievement = progressionSystem?.recordAction?.(action) || null;
    if (achievement) onAchievementUnlocked(achievement);
    return achievement;
  }
  function triggerEncounter(definition, distance) {
    if (!definition || emitted.has(definition.id)) return false;
    const state = current();
    if (definition.requiresPhase && state.phase !== definition.requiresPhase) return false;
    if (distance < definition.trigger.min || distance > definition.trigger.max) return false;
    emitted.add(definition.id);
    campaignSave.markEncounterTriggered(definition.id);
    onEncounter(definition, Object.freeze({ distance, phase: state.phase }));
    return true;
  }

  function updateDistance(distance, mode = 'story') {
    const value = Number(distance);
    if (mode !== 'story' || !Number.isFinite(value) || value < 0) return [];
    const triggered = [];
    if (current().phase === 'approach' && value >= 6000) setPhase('baseEntered', { distance: value });
    const baseEncounter = encounterById.get('totenkopf-complex');
    if (triggerEncounter(baseEncounter, value)) triggered.push(baseEncounter.id);

    if (current().phase === 'evacuation' && current().escape.outerCompoundReached && value >= 7000 && value <= 8000) {
      const riverEncounter = encounterById.get('river-and-raised-bridge');
      if (triggerEncounter(riverEncounter, value)) triggered.push(riverEncounter.id);
      setPhase('riverApproach', { distance: value });
    }

    if (current().phase === 'bridgePassable' && value >= 8500) {
      const sawmillEncounter = encounterById.get('sawmill-and-kessler');
      if (triggerEncounter(sawmillEncounter, value)) triggered.push(sawmillEncounter.id);
      setPhase('sawmillApproach', { distance: value });
    }
    return triggered;
  }

  function dispatch(eventName, payload = {}) {
    if (typeof eventName !== 'string' || !eventName) return false;
    const state = current();
    switch (eventName) {
      case 'rocket-control-reached':
        if (state.phase !== 'baseEntered' || state.main.rocketControlReached) return false;
        campaignSave.commit(draft => {
          draft.main.rocketControlReached = true;
          draft.checkpointId = 'totenkopf-main-control-room';
        });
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
          draft.checkpointId = 'totenkopf-emergency-evacuation';
          draft.destroyedObjectIds = [...new Set([...draft.destroyedObjectIds, 'totenkopf-rocket-system'])];
        });
        completeObjective('stop-v2-launch', payload);
        setPhase('rocketDestroyed', payload);
        setPhase('evacuation', payload);
        unlock('rocket_system_destroyed');
        return true;
      case 'tesla-generator-destroyed':
        if (state.phase === 'approach' || state.optional.teslaGeneratorDestroyed) return false;
        campaignSave.commit(draft => {
          draft.optional.teslaGeneratorDestroyed = true;
          draft.destroyedObjectIds = [...new Set([...draft.destroyedObjectIds, String(payload.objectId || 'totenkopf-tesla-generator')])];
        });
        completeObjective('tesla-generator-destroyed', payload);
        return true;
      case 'radio-centre-destroyed':
        if (state.phase === 'approach' || state.optional.radioCentreDestroyed) return false;
        campaignSave.commit(draft => {
          draft.optional.radioCentreDestroyed = true;
          draft.destroyedObjectIds = [...new Set([...draft.destroyedObjectIds, String(payload.objectId || 'totenkopf-radio-centre')])];
        });
        completeObjective('radio-centre-disabled', payload);
        return true;
      case 'base-evacuated':
        if (!state.main.rocketLaunchPrevented || state.phase !== 'evacuation' || state.escape.outerCompoundReached) return false;
        campaignSave.commit(draft => {
          draft.escape.outerCompoundReached = true;
          draft.checkpointId = 'totenkopf-outer-compound';
        });
        completeObjective('reach-outer-compound', payload);
        return true;
      case 'bridge-motor-activated':
        if (state.phase !== 'riverApproach' || state.bridge.mechanismActivated) return false;
        campaignSave.commit(draft => { draft.bridge.mechanismActivated = true; });
        setPhase('bridgeLowering', payload);
        return true;
      case 'bridge-progress': {
        if (!state.bridge.mechanismActivated || state.bridge.deckLowered) return false;
        const progress = Math.max(0, Math.min(1, Number(payload.progress) || 0));
        if (progress <= state.bridge.deckProgress) return false;
        campaignSave.commit(draft => {
          draft.bridge.deckProgress = progress;
          if (progress >= 1) draft.bridge.deckLowered = true;
        });
        if (progress >= 1) {
          setPhase('bridgePassable', payload);
          completeObjective('bridge-lowered', payload);
        }
        return true;
      }
      case 'kessler-scene-started':
        if (state.phase !== 'sawmillApproach' || state.ending.kesslerSceneStarted || state.ending.chapterComplete) return false;
        campaignSave.commit(draft => { draft.ending.kesslerSceneStarted = true; });
        setPhase('kesslerScene', payload);
        return true;
      case 'kessler-conversation-complete':
        if (state.phase !== 'kesslerScene' || !state.ending.kesslerSceneStarted || state.ending.chapterComplete) return false;
        campaignSave.commit(draft => {
          draft.ending.kesslerScenePlayed = true;
          draft.ending.chapterComplete = true;
        });
        completeObjective('kessler-conversation-complete', payload);
        setPhase('chapterComplete', payload);
        unlock('chapter1_complete');
        return true;
      default:
        return false;
    }
  }

  function reset() {
    const previous = current().phase;
    campaignSave.reset();
    tracker.reset([]);
    emitted.clear();
    onPhaseChanged('approach', previous, { reset: true });
    return getSnapshot();
  }

  function getSnapshot() {
    return Object.freeze({
      ...current(),
      main: Object.freeze({ ...current().main }),
      optional: Object.freeze({ ...current().optional }),
      escape: Object.freeze({ ...current().escape }),
      bridge: Object.freeze({ ...current().bridge }),
      ending: Object.freeze({ ...current().ending }),
      completedObjectives: Object.freeze(tracker.getCompleted()),
      objectives: Object.freeze(tracker.getSnapshot()),
      encounterFlags: Object.freeze([...emitted])
    });
  }

  return Object.freeze({ updateDistance, dispatch, reset, getSnapshot, objectives: tracker });
}

export const CHAPTER_1_PHASES = PHASE_ORDER;

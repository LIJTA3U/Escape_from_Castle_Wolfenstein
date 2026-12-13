import { createCampaignSaveSystem } from './campaign-save.js';
import { createStoryChapterDirector } from './story-chapter-director.js';
import { createAchievementNotificationSystem } from '../ui/achievement-notifications.js';
import { createRocketSabotageSequence } from './rocket-sabotage-sequence.js';
import { CHAPTER_1_ROCKET_BRIEF } from './objective-tracker.js';

/** Compose the durable Chapter 1 event layer around shared runtime services. */
export function createStoryRuntime({ gameState, progressionSystem, eventJournal, documentRef = globalThis.document,
  windowRef = globalThis.window, storage, playAchievementSound = () => {}, onAlertStateChanged = () => {},
  onCheckpointActivated = () => null, onAutosaveActivated = () => null, onAutosaveSaved = () => {} } = {}) {
  const achievementNotifications = createAchievementNotificationSystem({ documentRef, windowRef });
  const campaignSaveSystem = createCampaignSaveSystem({ storage });
  const storyChapterDirector = createStoryChapterDirector({
    campaignSave: campaignSaveSystem,
    progressionSystem,
    onAchievementUnlocked: achievement => { achievementNotifications.notify(achievement); playAchievementSound(achievement); },
    onEncounter: (encounter, context) => eventJournal?.record?.('story-encounter-triggered', {
      id: encounter.id, distance: context.distance, phase: context.phase
    }),
    onPhaseChanged: (phase, previous, context) => {
      if (gameState) gameState.chapterId = 'chapter-1';
      eventJournal?.record?.('story-phase-changed', { phase, previous, context });
    },
    onCheckpointActivated, onAutosaveActivated, onAutosaveSaved,
    onAlertStateChanged: (state, previous, context) => {
      // Alert state is campaign-owned durable data. Do not write an ad-hoc
      // property onto the sealed game-state view: it intentionally exposes a
      // fixed schema and the alert callback already receives the new value.
      onAlertStateChanged(state, previous, context);
      eventJournal?.record?.('story-alert-state-changed', { state, previous, context });
    },
    onStoryEvent: (type, payload) => eventJournal?.record?.(type, payload)
  });
  function selectMode(mode) {
    const nextMode = mode === 'story' ? 'story' : 'endless';
    // Mode selection must not erase a saved campaign: after a browser reload
    // the in-memory game mode defaults to Endless, while CampaignSave is durable.
    if (gameState) { gameState.mode = nextMode; gameState.chapterId = nextMode === 'story' ? 'chapter-1' : null; }
    return nextMode;
  }
  const debug = Object.freeze({
    selectMode,
    getSnapshot: () => storyChapterDirector.getSnapshot(),
    getRocketBrief: () => CHAPTER_1_ROCKET_BRIEF,
    updateDistance: (value, details = {}) => storyChapterDirector.updateDistance(value, 'story', details),
    dispatch: (eventName, payload = {}) => storyChapterDirector.dispatch(eventName, payload),
    createRocketSabotageSequence: options => createRocketSabotageSequence({
      chapterDirector: storyChapterDirector,
      ...(options && typeof options === 'object' ? options : {})
    }),
    resetCampaign: () => storyChapterDirector.reset(),
    activateCheckpoint: (id, context = {}) => storyChapterDirector.activateCheckpoint(id, context),
    restorePhase: phase => storyChapterDirector.restorePhase(phase),
    clearCheckpointSnapshot: () => campaignSaveSystem.clearCheckpointSnapshot(),
    clearAutosaveSnapshot: () => campaignSaveSystem.clearAutosaveSnapshot(),
    markWaveLaunched: id => campaignSaveSystem.markWaveLaunched(id),
    markWaveCompleted: id => campaignSaveSystem.markWaveCompleted(id),
    markWaveCancelled: id => campaignSaveSystem.markWaveCancelled(id),
    setLockdownState: patch => campaignSaveSystem.setLockdownState(patch),
    setBossState: patch => campaignSaveSystem.setBossState(patch)
  });
  return Object.freeze({
    updateDistance: (distance, mode = 'story', details = {}) => storyChapterDirector.updateDistance(distance, mode, details),
    notifyAchievement: achievement => achievementNotifications.notify(achievement),
    dispose: () => achievementNotifications.dispose(),
    debug,
    getCampaignSave: () => campaignSaveSystem.getState()
  });
}

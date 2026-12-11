import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignSaveSystem } from '../js/modules/story/campaign-save.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { CHAPTER_1_ROCKET_BRIEF } from '../js/modules/story/objective-tracker.js';
import { createRocketSabotageSequence } from '../js/modules/story/rocket-sabotage-sequence.js';

function createMemoryStorage(seed = null) {
  const values = new Map(seed ? [['escape-from-castle-wolfenstein.campaign.v1', JSON.stringify(seed)]] : []);
  return {
    values,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

function createDirector(storage, achievements = []) {
  const save = createCampaignSaveSystem({ storage });
  const director = createStoryChapterDirector({
    campaignSave: save,
    progressionSystem: { recordAction: action => (achievements.push(action), { id: action }) }
  });
  return { save, director };
}

test('rocket briefing and the three main objectives preserve the supplied mission intent', () => {
  assert.match(CHAPTER_1_ROCKET_BRIEF.briefing, /Мёртвая голова/);
  assert.match(CHAPTER_1_ROCKET_BRIEF.briefing, /Лондону/);
  assert.match(CHAPTER_1_ROCKET_BRIEF.briefing, /химическим боезарядом/);
  assert.match(CHAPTER_1_ROCKET_BRIEF.briefing, /переключателем самоуничтожения/);
  assert.deepEqual(CHAPTER_1_ROCKET_BRIEF.objectives, [
    'Найти главный пункт управления ракетами.',
    'Остановить запуск ракеты V2 до старта.',
    'Найти выход и добраться до внешнего периметра.'
  ]);
});

test('control room, launch prevention and outer compound are three separately committed objectives', () => {
  const storage = createMemoryStorage();
  const achievements = [];
  const { director, save } = createDirector(storage, achievements);
  assert.deepEqual(director.updateDistance(6000, 'endless'), []);
  assert.deepEqual(director.updateDistance(6000, 'story'), ['totenkopf-complex']);

  assert.equal(director.dispatch('rocket-control-reached'), true);
  assert.equal(director.getSnapshot().objectives.find(item => item.id === 'locate-main-control-room')?.complete, true);
  assert.equal(save.getState().checkpointId, 'totenkopf-main-control-room');

  assert.equal(director.dispatch('rocket-self-destruct-armed'), true);
  assert.equal(director.dispatch('rocket-system-destroyed', { launchPrevented: true }), true);
  const afterDestruction = director.getSnapshot();
  assert.equal(afterDestruction.main.rocketLaunchPrevented, true);
  assert.equal(afterDestruction.objectives.find(item => item.id === 'stop-v2-launch')?.complete, true);
  assert.equal(afterDestruction.objectives.find(item => item.id === 'reach-outer-compound')?.complete, false);
  assert.deepEqual(achievements, ['rocket_system_destroyed']);

  assert.equal(director.dispatch('base-evacuated'), false, 'a phase change alone cannot count as evacuation');
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall', source: 'test-exit' }), false, 'outer compound must be entered first');
  assert.equal(director.dispatch('outer-compound-entered', { physical: true, source: 'test-entry' }), true);
  assert.equal(director.dispatch('evacuation-route-selected', { routeId: 'north-wall' }), true);
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall', source: 'test-exit' }), true);
  assert.equal(director.getSnapshot().escape.outerCompoundReached, true);
  assert.equal(director.getSnapshot().objectives.find(item => item.id === 'reach-outer-compound')?.complete, true);
  assert.equal(save.getState().checkpointId, 'totenkopf-outer-compound');
  assert.equal(director.dispatch('base-evacuated'), false);

  const restored = createCampaignSaveSystem({ storage });
  assert.equal(restored.getState().main.rocketLaunchPrevented, true);
  assert.equal(restored.getState().escape.outerCompoundReached, true);
  assert.deepEqual(restored.getState().completedObjectives, [
    'locate-main-control-room', 'stop-v2-launch', 'reach-outer-compound'
  ]);
});

test('rocket sabotage only completes after uninterrupted interaction and can be retried after interruption', () => {
  const storage = createMemoryStorage();
  const achievements = [];
  const { director } = createDirector(storage, achievements);
  director.updateDistance(6000, 'story');
  director.dispatch('rocket-control-reached');
  const failClosed = createRocketSabotageSequence({ chapterDirector: director });
  assert.equal(failClosed.begin(), false, 'console requires an explicit in-range validator');

  let inRange = true;
  let playerDamaged = false;
  const progress = [];
  const interrupted = [];
  let completed = 0;
  const sabotage = createRocketSabotageSequence({
    chapterDirector: director,
    durationSeconds: 4,
    canInteract: () => inRange,
    isInterrupted: () => playerDamaged,
    onProgress: value => progress.push(value),
    onInterrupted: reason => interrupted.push(reason),
    onCompleted: () => { completed += 1; }
  });

  assert.equal(sabotage.begin(), true);
  sabotage.update(1.5);
  assert.equal(sabotage.getSnapshot().status, 'running');
  assert.equal(sabotage.getSnapshot().progress, .375);
  playerDamaged = true;
  sabotage.update(.1);
  assert.equal(sabotage.getSnapshot().status, 'idle');
  assert.deepEqual(interrupted, ['player-interrupted']);
  assert.equal(director.getSnapshot().main.rocketDestroyed, false);
  assert.equal(achievements.length, 0);

  playerDamaged = false;
  assert.equal(sabotage.begin(), true);
  sabotage.update(2);
  inRange = false;
  sabotage.update(.1);
  assert.equal(sabotage.getSnapshot().status, 'idle');
  assert.equal(interrupted.at(-1), 'left-control-console');

  inRange = true;
  assert.equal(sabotage.begin(), true);
  sabotage.update(2);
  sabotage.update(2);
  assert.equal(sabotage.getSnapshot().status, 'completed');
  assert.equal(director.getSnapshot().main.rocketLaunchPrevented, true);
  assert.equal(completed, 1);
  assert.deepEqual(achievements, ['rocket_system_destroyed']);
  assert.equal(sabotage.begin(), false, 'completed console action cannot replay');
});

test('R30 objective identifiers migrate to the clarified mission objectives', () => {
  const storage = createMemoryStorage({
    version: 1,
    chapterId: 'chapter-1',
    checkpointId: 'legacy-checkpoint',
    phase: 'evacuation',
    main: { rocketControlReached: true, selfDestructArmed: true, rocketDestroyed: true },
    completedObjectives: ['rocket-destroyed', 'base-evacuated'],
    destroyedObjectIds: ['totenkopf-rocket-system'],
    encounterFlags: []
  });
  const { director, save } = createDirector(storage);
  assert.equal(director.getSnapshot().objectives.find(item => item.id === 'stop-v2-launch')?.complete, true);
  assert.equal(director.getSnapshot().objectives.find(item => item.id === 'reach-outer-compound')?.complete, true);
  assert.deepEqual(save.getState().completedObjectives, ['stop-v2-launch', 'reach-outer-compound']);
  assert.equal(save.getState().main.rocketLaunchPrevented, true);
  assert.equal(save.getState().escape.outerCompoundReached, true);
});

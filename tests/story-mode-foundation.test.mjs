import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignSaveSystem, CAMPAIGN_SAVE_STORAGE_KEY } from '../js/modules/story/campaign-save.js';
import { createObjectiveTracker } from '../js/modules/story/objective-tracker.js';
import { createEncounterDefinition } from '../js/modules/story/encounter-definition.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { createStoryRuntime } from '../js/modules/story/story-runtime.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    values,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

test('campaign save stores durable objective, destroyed-object, bridge and cutscene state', () => {
  const storage = createMemoryStorage();
  const save = createCampaignSaveSystem({ storage, now: () => new Date('2026-01-02T03:04:05.000Z') });
  assert.equal(save.markObjectiveComplete('rocket-destroyed'), true);
  assert.equal(save.markObjectiveComplete('rocket-destroyed'), false);
  assert.equal(save.markObjectDestroyed('rocket-a'), true);
  assert.equal(save.markObjectDestroyed('rocket-a'), false);
  save.commit(draft => {
    draft.bridge.mechanismActivated = true;
    draft.bridge.deckProgress = .65;
    draft.ending.kesslerSceneStarted = true;
  });
  assert.equal(storage.values.has(CAMPAIGN_SAVE_STORAGE_KEY), true);
  const restored = createCampaignSaveSystem({ storage });
  const snapshot = restored.getState();
  assert.deepEqual(snapshot.completedObjectives, ['rocket-destroyed']);
  assert.deepEqual(snapshot.destroyedObjectIds, ['rocket-a']);
  assert.equal(snapshot.bridge.mechanismActivated, true);
  assert.equal(snapshot.bridge.deckProgress, .65);
  assert.equal(snapshot.ending.kesslerSceneStarted, true);
  assert.equal(snapshot.updatedAt, '2026-01-02T03:04:05.000Z');
});


test('optional base objectives are available as soon as the facility is entered', () => {
  const storage = createMemoryStorage();
  const campaignSave = createCampaignSaveSystem({ storage });
  const director = createStoryChapterDirector({ campaignSave });
  director.updateDistance(6000, 'story');
  assert.equal(director.getSnapshot().phase, 'baseEntered');
  assert.equal(director.dispatch('tesla-generator-destroyed', { objectId: 'tesla-primary' }), true);
  assert.equal(director.dispatch('radio-centre-destroyed', { objectId: 'radio-primary' }), true);
  assert.equal(director.getSnapshot().optional.teslaGeneratorDestroyed, true);
  assert.equal(director.getSnapshot().optional.radioCentreDestroyed, true);
  assert.equal(director.getSnapshot().phase, 'baseEntered', 'optional objectives must not advance main objectives');
  assert.equal(director.dispatch('rocket-control-reached'), true);
  assert.equal(director.getSnapshot().phase, 'rocketControlReached');
});


test('river encounter cannot bypass the Outer Compound objective', () => {
  const storage = createMemoryStorage();
  const save = createCampaignSaveSystem({ storage });
  const director = createStoryChapterDirector({ campaignSave: save });
  director.updateDistance(6000, 'story');
  director.dispatch('rocket-control-reached');
  director.dispatch('rocket-self-destruct-armed');
  director.dispatch('rocket-system-destroyed');
  assert.deepEqual(director.updateDistance(7100, 'story'), []);
  assert.equal(director.getSnapshot().phase, 'evacuation');
  assert.equal(director.dispatch('base-evacuated'), false, 'distance alone cannot confirm physical evacuation');
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'service-ditch', source: 'test-exit' }), false, 'outer compound must be entered first');
  assert.equal(director.dispatch('outer-compound-entered', { physical: true, source: 'test-entry' }), true);
  assert.equal(director.dispatch('evacuation-route-selected', { physical: true, routeId: 'service-ditch' }), true);
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'service-ditch', source: 'test-exit' }), true);
  assert.deepEqual(director.updateDistance(7100, 'story'), []);
  assert.equal(director.getSnapshot().phase, 'evacuation');
  assert.equal(director.dispatch('river-approach-reached', { physical: true, distance: 7100 }), true);
  assert.equal(director.getSnapshot().phase, 'riverApproach');
  assert.ok(director.getSnapshot().encounterFlags.includes('river-and-raised-bridge'));
});

test('objective tracker accepts only declared objectives and completes each one once', () => {
  const completed = [];
  const tracker = createObjectiveTracker({
    definitions: [{ id: 'rocket', title: 'Rocket' }, { id: 'bridge', title: 'Bridge' }],
    onComplete: item => completed.push(item.id)
  });
  assert.equal(tracker.complete('missing'), false);
  assert.equal(tracker.complete('rocket', { source: 'confirmed-world-event' }), true);
  assert.equal(tracker.complete('rocket'), false);
  assert.equal(tracker.isComplete('rocket'), true);
  assert.deepEqual(completed, ['rocket']);
  assert.deepEqual(tracker.getCompleted(), ['rocket']);
  assert.throws(() => createObjectiveTracker({ definitions: [{ id: 'same' }, { id: 'same' }] }), /unique/);
});


test('changing or reselecting Story Mode never erases a saved campaign', () => {
  const storage = createMemoryStorage();
  const firstGameState = { mode: 'story', chapterId: 'chapter-1' };
  const firstRuntime = createStoryRuntime({ gameState: firstGameState, progressionSystem: null,
    documentRef: null, windowRef: null, storage });
  firstRuntime.debug.updateDistance(6000);
  firstRuntime.debug.dispatch('rocket-control-reached');
  firstRuntime.debug.dispatch('rocket-self-destruct-armed');
  firstRuntime.debug.dispatch('rocket-system-destroyed');
  firstRuntime.debug.dispatch('outer-compound-entered', { physical: true, source: 'test-entry' });
  firstRuntime.debug.dispatch('evacuation-route-selected', { routeId: 'north-wall' });
  firstRuntime.debug.dispatch('base-evacuated', { physical: true, routeId: 'north-wall', source: 'test-exit' });
  firstRuntime.dispose();

  const afterReload = { mode: 'endless', chapterId: null };
  const restoredRuntime = createStoryRuntime({ gameState: afterReload, progressionSystem: null,
    documentRef: null, windowRef: null, storage });
  assert.equal(restoredRuntime.debug.selectMode('story'), 'story');
  assert.equal(afterReload.chapterId, 'chapter-1');
  assert.equal(restoredRuntime.debug.getSnapshot().main.rocketLaunchPrevented, true);
  assert.equal(restoredRuntime.debug.getSnapshot().escape.outerCompoundReached, true);
  assert.equal(restoredRuntime.debug.getSnapshot().phase, 'evacuation');
  restoredRuntime.dispose();
});

test('encounter definitions validate and freeze exact distance bands', () => {
  const encounter = createEncounterDefinition({ id: 'river', minDistance: 7000, maxDistance: 8000, requiresPhase: 'evacuation' });
  assert.deepEqual(encounter.trigger, { kind: 'distance-band', min: 7000, max: 8000 });
  assert.equal(Object.isFrozen(encounter), true);
  assert.throws(() => createEncounterDefinition({ id: 'bad', minDistance: -1 }), RangeError);
  assert.throws(() => createEncounterDefinition({ id: 'bad', minDistance: 900, maxDistance: 100 }), RangeError);
});

test('Chapter 1 director gates encounters by Story Mode and enforces the documented transition sequence', () => {
  const storage = createMemoryStorage();
  const campaignSave = createCampaignSaveSystem({ storage });
  const achievements = [];
  const encounters = [];
  const director = createStoryChapterDirector({
    campaignSave,
    progressionSystem: { recordAction: action => (achievements.push(action), { id: action, title: action }) },
    onEncounter: encounter => encounters.push(encounter.id)
  });

  assert.deepEqual(director.updateDistance(6000, 'endless'), []);
  assert.equal(director.getSnapshot().phase, 'approach');
  assert.deepEqual(director.updateDistance(5999, 'story'), []);
  assert.deepEqual(director.updateDistance(6000, 'story'), ['totenkopf-complex']);
  assert.deepEqual(encounters, ['totenkopf-complex']);
  assert.equal(director.dispatch('rocket-self-destruct-armed'), false, 'console cannot arm before command room confirmation');
  assert.equal(director.dispatch('rocket-control-reached'), true);
  assert.equal(director.dispatch('rocket-control-reached'), false, 'control-room event is one-shot');
  assert.equal(director.dispatch('rocket-self-destruct-armed'), true);
  assert.equal(director.dispatch('rocket-system-destroyed'), true);
  assert.equal(director.dispatch('rocket-system-destroyed'), false, 'destruction transaction cannot replay');
  assert.equal(director.getSnapshot().phase, 'evacuation');
  assert.equal(director.getSnapshot().main.rocketDestroyed, true);
  assert.deepEqual(achievements, ['rocket_system_destroyed']);

  assert.equal(director.dispatch('tesla-generator-destroyed'), true);
  assert.equal(director.dispatch('tesla-generator-destroyed'), false);
  assert.equal(director.dispatch('radio-centre-destroyed'), true);
  assert.equal(director.getSnapshot().optional.teslaGeneratorDestroyed, true);
  assert.equal(director.getSnapshot().optional.radioCentreDestroyed, true);
  assert.equal(director.dispatch('base-evacuated'), false, 'exit trigger must report physical contact');
  assert.equal(director.dispatch('outer-compound-entered', { physical: true, source: 'test-entry' }), true);
  assert.equal(director.dispatch('evacuation-route-selected', { routeId: 'north-wall' }), true);
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall', source: 'test-exit', distance: 6500 }), true);

  assert.deepEqual(director.updateDistance(7100, 'story'), [], 'river approach cannot be completed by distance');
  assert.equal(director.dispatch('river-approach-reached', { physical: true, distance: 7100 }), true);
  assert.equal(director.getSnapshot().phase, 'riverApproach');
  assert.equal(director.dispatch('bridge-motor-activated'), false, 'panel must be physically reachable');
  assert.equal(director.dispatch('bridge-motor-activated', { physical: true, panelAccessible: true }), true);
  assert.equal(director.dispatch('bridge-progress', { progress: .4 }), true);
  assert.equal(director.getSnapshot().bridge.deckLowered, false);
  assert.equal(director.dispatch('bridge-progress', { progress: 1 }), true);
  assert.equal(director.getSnapshot().bridge.deckLowered, true);
  assert.equal(director.getSnapshot().phase, 'bridgePassable');
  assert.equal(director.dispatch('bridge-progress', { progress: .5 }), false, 'bridge progress cannot move backwards');

  assert.deepEqual(director.updateDistance(8500, 'story'), [], 'bridge lowered is not the same as crossing the river');
  assert.equal(director.getSnapshot().phase, 'bridgePassable');
  assert.equal(director.dispatch('river-crossed', { physical: true, route: 'bridge', distance: 8200 }), true);
  assert.deepEqual(director.updateDistance(8500, 'story'), ['sawmill-approach']);
  assert.equal(director.getSnapshot().phase, 'riverCrossed', 'distance only places the authored encounter');
  assert.equal(director.dispatch('sawmill-zone-reached'), false, 'the sawmill must be physically entered');
  assert.equal(director.dispatch('sawmill-zone-reached', { physical: true, source: 'yard-entry', distance: 8504 }), true);
  assert.equal(director.getSnapshot().phase, 'sawmillApproach');
  assert.equal(director.dispatch('kessler-scene-started'), false, 'R34 does not start the R35 blocking scene');
  assert.equal(director.dispatch('kessler-conversation-complete'), false, 'R34 does not finish the chapter');
  assert.equal(director.getSnapshot().phase, 'sawmillApproach');
  assert.equal(director.getSnapshot().ending.chapterComplete, false);
  assert.deepEqual(achievements, ['rocket_system_destroyed']);

  const restoredSave = createCampaignSaveSystem({ storage });
  const restoredDirector = createStoryChapterDirector({ campaignSave: restoredSave });
  assert.equal(restoredDirector.getSnapshot().ending.chapterComplete, false, 'R34 stops before the R35 Kessler cutscene and chapter finale');
  assert.equal(restoredDirector.getSnapshot().bridge.deckLowered, true);
  assert.deepEqual(restoredDirector.getSnapshot().encounterFlags,
    ['totenkopf-complex', 'river-and-raised-bridge', 'sawmill-approach']);
  assert.deepEqual(encounters, ['totenkopf-complex', 'river-and-raised-bridge', 'sawmill-approach']);
});


test('technical river bypass remains available when the bridge motor fails after lowering starts', () => {
  const save = createCampaignSaveSystem({ storage: createMemoryStorage() });
  const director = createStoryChapterDirector({ campaignSave: save });
  director.updateDistance(6000, 'story');
  director.dispatch('rocket-control-reached');
  director.dispatch('rocket-self-destruct-armed');
  director.dispatch('rocket-system-destroyed');
  director.dispatch('outer-compound-entered', { physical: true });
  director.dispatch('evacuation-route-selected', { routeId: 'north-wall' });
  director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall' });
  director.dispatch('river-approach-reached', { physical: true, distance: 7100 });
  assert.equal(director.dispatch('bridge-motor-activated', { physical: true, panelAccessible: true }), true);
  assert.equal(director.dispatch('bridge-progress', { progress: .35 }), true);
  assert.equal(director.dispatch('bridge-motor-disabled', { reason: 'panel-destroyed' }), true);
  assert.equal(director.dispatch('river-alternate-route-started', { physical: true, source: 'maintenance-bank-catwalk' }), true);
  assert.equal(director.getSnapshot().escape.alternateRouteStarted, true);
  assert.equal(director.dispatch('river-crossed', { physical: true, route: 'alternate' }), true);
});


test('rocket destruction alert callback is compatible with sealed game-state views', () => {
  const storage = createMemoryStorage();
  const sealedGameState = Object.seal({ mode: 'story', chapterId: null });
  const observed = [];
  const runtime = createStoryRuntime({
    gameState: sealedGameState,
    progressionSystem: null,
    documentRef: null,
    windowRef: null,
    storage,
    onAlertStateChanged: (state, previous) => observed.push([state, previous])
  });
  runtime.debug.updateDistance(6000, 'story');
  assert.equal(runtime.debug.dispatch('rocket-control-reached'), true);
  assert.equal(runtime.debug.dispatch('rocket-self-destruct-armed'), true);
  assert.doesNotThrow(() => runtime.debug.dispatch('rocket-system-destroyed'));
  assert.deepEqual(observed, [['FULL_ALERT', 'NORMAL'], ['EVACUATION', 'FULL_ALERT']]);
  assert.equal(runtime.getCampaignSave().alertState, 'EVACUATION');
  assert.equal(Object.hasOwn(sealedGameState, 'storyAlertState'), false);
  runtime.dispose();
});

test('objective tracker reset returns the cleared completion ledger without unresolved global lookups', () => {
  const tracker = createObjectiveTracker({ definitions: [{ id: 'rocket' }, { id: 'bridge' }], completed: ['rocket'] });
  assert.deepEqual(tracker.reset(['bridge']), ['bridge']);
  assert.deepEqual(tracker.getCompleted(), ['bridge']);
  assert.equal(tracker.isComplete('rocket'), false);
  assert.deepEqual(tracker.reset([]), []);
});

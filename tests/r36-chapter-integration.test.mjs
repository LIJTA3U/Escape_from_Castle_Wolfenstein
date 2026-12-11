import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignSaveSystem } from '../js/modules/story/campaign-save.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { createProgressionSystem, PROGRESSION_STORAGE_KEY } from '../js/modules/progression/progression-system.js';

function memoryStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

test('R36 full Chapter I state graph requires physical progression and commits the global Chapter I achievements once', () => {
  const storage = memoryStorage();
  const progression = createProgressionSystem(storage, () => new Date('2026-12-04T20:00:00.000Z'));
  const emitted = [];
  const director = createStoryChapterDirector({
    campaignSave: createCampaignSaveSystem({ storage }),
    progressionSystem: progression,
    onStoryEvent: (type, payload) => emitted.push({ type, payload })
  });

  // Distance is only a locator, and Endless must not advance Chapter I.
  assert.deepEqual(director.updateDistance(6000, 'endless'), []);
  assert.equal(director.getSnapshot().phase, 'approach');
  director.updateDistance(6000, 'story');
  assert.equal(director.getSnapshot().phase, 'baseEntered');
  assert.equal(director.dispatch('rocket-system-destroyed'), false, 'V2 cannot be destroyed before console discovery and arming');
  assert.equal(director.dispatch('rocket-control-reached', { physical: true }), true);

  // Optional targets persist and are kept distinct from main progression.
  assert.equal(director.dispatch('tesla-generator-destroyed', { physical: true }), true);
  assert.equal(director.dispatch('radio-centre-destroyed', { physical: true }), true);
  assert.equal(director.dispatch('rocket-self-destruct-armed', { physical: true }), true);
  assert.equal(director.dispatch('rocket-system-destroyed', { physical: true }), true);
  assert.equal(director.dispatch('rocket-system-destroyed', { physical: true }), false);
  assert.equal(director.getSnapshot().alertState, 'EVACUATION');
  assert.equal(progression.getAchievements().find(item => item.id === 'rocket_cutter')?.unlocked, true);

  // Evacuation is not complete until entry, route choice and a physical route exit.
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall' }), false);
  assert.equal(director.dispatch('outer-compound-entered', { physical: true }), true);
  assert.equal(director.dispatch('evacuation-route-selected', { routeId: 'service-ditch' }), true);
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall' }), false);
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'service-ditch' }), true);
  assert.equal(director.getSnapshot().escape.outerCompoundReached, true);

  // Use the bridge route; river crossing needs physical confirmation after safe progress.
  assert.equal(director.dispatch('river-approach-reached', { physical: true, distance: 7100 }), true);
  assert.equal(director.dispatch('river-crossed', { physical: true, route: 'bridge' }), false);
  assert.equal(director.dispatch('bridge-motor-activated', { physical: true, panelAccessible: true }), true);
  assert.equal(director.dispatch('bridge-progress', { progress: 1 }), true);
  assert.equal(director.dispatch('river-crossed', { physical: true, route: 'bridge', distance: 8200 }), true);
  assert.equal(director.getSnapshot().phase, 'riverCrossed');

  // The sawmill distance band spawns the encounter; physical entry and the NPC interaction are separate commits.
  assert.deepEqual(director.updateDistance(8500, 'story'), ['sawmill-approach']);
  assert.equal(director.dispatch('sawmill-zone-reached', { physical: true }), true);
  assert.equal(director.dispatch('sawmill-npc-spawned', {
    actorId: 'ludwig-kessler', authoredSpawn: true, floorIndex: 0, floorAnchorY: 590
  }), true);
  assert.equal(director.dispatch('kessler-encounter-available', {
    physical: true, npcPresent: true, actorId: 'ludwig-kessler'
  }), true);
  assert.equal(director.dispatch('kessler-scene-started', {
    mode: 'story', physical: true, playerSafe: true, npcSafe: true,
    actorId: 'ludwig-kessler', floorIndex: 0
  }), true);

  // Scene completion is the only commit point for chapter completion and its achievement.
  assert.equal(director.getSnapshot().phase, 'kesslerScene');
  assert.equal(director.getSnapshot().ending.chapterComplete, false);
  assert.equal(director.dispatch('kessler-scene-state-changed', {
    state: 'sceneComplete', lineIndex: 0, fastForward: true
  }), true);
  assert.equal(director.dispatch('kessler-scene-completed', {
    state: 'sceneComplete', sequenceComplete: true
  }), true);
  assert.equal(director.dispatch('kessler-scene-completed', {
    state: 'sceneComplete', sequenceComplete: true
  }), false);

  const finalSave = createCampaignSaveSystem({ storage }).getState();
  const finalAchievements = createProgressionSystem(storage).getAchievements();
  assert.equal(finalSave.ending.kesslerScenePlayed, true);
  assert.equal(finalSave.ending.chapterComplete, true);
  assert.equal(finalSave.phase, 'chapterComplete');
  assert.equal(finalSave.optional.teslaGeneratorDestroyed, true);
  assert.equal(finalSave.optional.radioCentreDestroyed, true);
  assert.equal(finalSave.escape.riverCrossed, true);
  for (const id of ['rocket_cutter', 'chapter1_complete']) {
    assert.equal(finalAchievements.find(item => item.id === id)?.unlocked, true, `${id} must be globally persisted`);
  }
  assert.equal(finalAchievements.filter(item => item.id === 'chapter1_complete' && item.unlocked).length, 1);
  assert.ok(storage.getItem(PROGRESSION_STORAGE_KEY));
  assert.equal(emitted.filter(item => item.type === 'chapter-complete').length, 1);
});

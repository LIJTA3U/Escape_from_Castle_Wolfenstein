import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidCampaignWorldSnapshot,
  restoreCampaignWorldSnapshot, captureCampaignWorldSnapshot
} from '../js/modules/story/checkpoint-world-snapshot.js';
import { createCampaignSaveSystem, DEFAULT_CAMPAIGN_SAVE } from '../js/modules/story/campaign-save.js';

function makeGame() {
  return {
    player: { x: 10, y: 20, hp: 50, maxHp: 100 },
    buildings: [{ id: 'keep-live-building' }], obstacles: [], covers: [], enemies: [], pickups: [], hazards: [], drops: [],
    bullets: [{ id: 'live-bullet' }], enemyBullets: [], particles: [], muzzleFlashes: [], visualFx: [], weapons: [], keys: { left: true }
  };
}

function memoryStorage(initial = null) {
  const values = new Map();
  if (initial != null) values.set('escape-from-castle-wolfenstein.campaign.v1', initial);
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); }
  };
}

const validSnapshot = {
  version: 1,
  player: { x: 210, y: 590, hp: 10, maxHp: 100 },
  arrays: { buildings: [{ id: 'saved-building' }], enemies: [], obstacles: [], covers: [], pickups: [], hazards: [], drops: [] },
  scalars: { distance: 6200, score: 100 }
};

test('R52 checkpoint validation rejects wrong collection types and malformed entity entries', () => {
  assert.equal(isValidCampaignWorldSnapshot(validSnapshot), true);
  assert.equal(isValidCampaignWorldSnapshot({ ...validSnapshot, arrays: { ...validSnapshot.arrays, enemies: 'not-an-array' } }), false);
  assert.equal(isValidCampaignWorldSnapshot({ ...validSnapshot, arrays: { ...validSnapshot.arrays, enemies: [null] } }), false);
  assert.equal(isValidCampaignWorldSnapshot({ ...validSnapshot, player: { x: 210, y: null } }), false);
  assert.equal(isValidCampaignWorldSnapshot({ ...validSnapshot, scalars: [] }), false);
});

test('R52 invalid checkpoint restore is rejected atomically before live state mutation', () => {
  const game = makeGame();
  const before = structuredClone(game);
  const malformed = { ...validSnapshot, arrays: { ...validSnapshot.arrays, enemies: 'corrupted-save-data' } };
  assert.equal(restoreCampaignWorldSnapshot(game, malformed), false);
  assert.deepEqual(game, before);
});

test('R52 valid partial legacy snapshots restore omitted arrays as empty collections', () => {
  const game = makeGame();
  const snapshot = { version: 1, player: { x: 300, y: 500, hp: 20, maxHp: 100 }, arrays: {}, scalars: {} };
  assert.equal(restoreCampaignWorldSnapshot(game, snapshot), true);
  assert.equal(game.player.x, 300);
  for (const field of ['buildings', 'obstacles', 'covers', 'enemies', 'pickups', 'hazards', 'drops']) {
    assert.deepEqual(game[field], []);
  }
});

test('R52 corrupt checkpoint snapshot can be cleared and the same checkpoint can receive a rebuilt snapshot', () => {
  const storage = memoryStorage();
  const saves = createCampaignSaveSystem({ storage });
  const state = structuredClone(DEFAULT_CAMPAIGN_SAVE);
  state.checkpointId = 'river-approach';
  state.checkpointState = { ...state.checkpointState, checkpointId: 'river-approach', worldSnapshot: {
    version: 1, player: { x: 210, y: 590 }, arrays: { enemies: 'bad' }
  } };
  saves.save(state);
  assert.equal(saves.clearCheckpointSnapshot(), true);
  assert.equal(saves.getState().checkpointState.worldSnapshot, null);
  assert.equal(saves.setCheckpoint('river-approach', { distance: 7100, worldSnapshot: validSnapshot }), true);
  assert.deepEqual(saves.getState().checkpointState.worldSnapshot, validSnapshot);
});


test('visible Story checkpoint beacons are persistent world entities in captured and restored snapshots', () => {
  const game = makeGame();
  const beacon = { id: 'story-checkpoint-river-opposite-bank', type: 'story_checkpoint_beacon',
    x: 304, y: 512, w: 30, h: 78, floorY: 590, floorIndex: 0, label: 'БЕРЕГ',
    storyPersistent: true, storySetPiece: true, decorative: true, dead: false };
  game.obstacles.push(beacon);
  const snapshot = captureCampaignWorldSnapshot(game, { width: 1280, seed: 77 });
  assert.ok(snapshot.arrays.obstacles.some(item => item.id === beacon.id));
  const target = makeGame();
  assert.equal(restoreCampaignWorldSnapshot(target, snapshot), true);
  const restored = target.obstacles.find(item => item.id === beacon.id);
  assert.equal(restored.type, 'story_checkpoint_beacon');
  assert.equal(restored.label, 'БЕРЕГ');
});

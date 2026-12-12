import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignSaveSystem, CAMPAIGN_SAVE_STORAGE_KEY } from '../js/modules/story/campaign-save.js';
import { captureCampaignWorldSnapshot } from '../js/modules/story/checkpoint-world-snapshot.js';
import { readFile } from 'node:fs/promises';

const BACKUP_KEY = `${CAMPAIGN_SAVE_STORAGE_KEY}.backup`;

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

test('campaign save keeps the previous valid generation as a recovery backup', () => {
  const storage = memoryStorage();
  const saves = createCampaignSaveSystem({ storage, now: () => new Date('2026-01-01T00:00:00.000Z') });
  saves.commit(draft => { draft.phase = 'baseEntered'; });
  saves.commit(draft => { draft.phase = 'rocketControlReached'; });
  const backup = JSON.parse(storage.getItem(BACKUP_KEY));
  assert.equal(backup.phase, 'baseEntered');
  assert.equal(JSON.parse(storage.getItem(CAMPAIGN_SAVE_STORAGE_KEY)).phase, 'rocketControlReached');
});

test('campaign save recovers a corrupt primary from its previous valid backup', () => {
  const storage = memoryStorage();
  const first = createCampaignSaveSystem({ storage });
  first.commit(draft => { draft.phase = 'baseEntered'; });
  first.commit(draft => { draft.phase = 'rocketControlReached'; });
  storage.setItem(CAMPAIGN_SAVE_STORAGE_KEY, '{broken-json');
  const recovered = createCampaignSaveSystem({ storage });
  assert.equal(recovered.getState().phase, 'baseEntered');
  assert.equal(JSON.parse(storage.getItem(CAMPAIGN_SAVE_STORAGE_KEY)).phase, 'baseEntered');
  assert.equal(JSON.parse(storage.getItem(BACKUP_KEY)).phase, 'baseEntered');
});

test('MP-43 bayonet is mounted to the gun muzzle in both weapon render modes', async () => {
  const renderer = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /drawMP43BayonetVector\(ctx,progress\)/);
  assert.match(renderer, /drawMP43BayonetSprite\(ctx, left, top, scaleX, scaleY, progress\)/);
  assert.match(renderer, /drawMP43BayonetSprite\(ctx, left, top, scaleX, scaleY, progress\)/);
  assert.match(renderer, /player\?\.hasMp43Bayonet/);
  const playerRenderer = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.doesNotMatch(playerRenderer, /drawBayonetOverlay/,
    'the blade must not be drawn from a guessed player-world coordinate');
});

test('oversized campaign snapshots never silently erase pickups and hazards', () => {
  const game = { player: { x: 100, y: 590, hp: 100 }, weapons: [], distance: 5000,
    pickups: Array.from({ length: 1800 }, (_, index) => ({ x: index, y: 500, w: 20, h: 20, kind: 'documents', payload: 'x'.repeat(500) })),
    hazards: [{ x: 100, y: 500, w: 30, h: 30, kind: 'mine' }], enemies: [], buildings: [], obstacles: [], covers: [], drops: [] };
  assert.equal(captureCampaignWorldSnapshot(game), null);
});

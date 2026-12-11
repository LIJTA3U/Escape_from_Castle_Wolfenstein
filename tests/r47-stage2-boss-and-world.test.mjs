import test from 'node:test';
import assert from 'node:assert/strict';
import { captureCampaignWorldSnapshot, restoreCampaignWorldSnapshot } from '../js/modules/story/checkpoint-world-snapshot.js';

test('checkpoint snapshot retains authored Totenkopf facilities outside the local viewport band', () => {
  const game = { player: { x: 120, y: 590, w: 42, h: 80 }, buildings: [
    { id: 'near', x: 400, w: 300 },
    { id: 'rocket-command', x: 3100, w: 420, storyFacilityId: 'totenkopf', storyRole: 'rocket-command' }
  ], obstacles: [], covers: [], enemies: [], pickups: [], hazards: [], drops: [], weapons: [], distance: 6200 };
  const snapshot = captureCampaignWorldSnapshot(game, { width: 1280, seed: 4 });
  assert.ok(snapshot.arrays.buildings.some(item => item.id === 'rocket-command'));
  assert.ok(snapshot.arrays.buildings.some(item => item.id === 'near'));
});

test('checkpoint restore reconstructs the serialized authored building array', () => {
  const game = { player: {}, buildings: [], obstacles: [], covers: [], enemies: [], pickups: [], hazards: [], drops: [],
    bullets: [], enemyBullets: [], particles: [], muzzleFlashes: [], visualFx: [], weapons: [], keys: {} };
  const snapshot = { version: 1, player: { x: 210, y: 590, hp: 3, maxHp: 3 }, arrays: {
    buildings: [{ id: 'saved-facility', x: 2200, w: 400, storyFacilityId: 'totenkopf' }], obstacles: [], covers: [], enemies: [], pickups: [], hazards: [], drops: [] }, scalars: {} };
  assert.equal(restoreCampaignWorldSnapshot(game, snapshot), true);
  assert.equal(game.buildings.length, 1);
  assert.equal(game.buildings[0].id, 'saved-facility');
});

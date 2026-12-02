import test from 'node:test';
import assert from 'node:assert/strict';
import { createDogWorldOverlapResolver } from '../js/modules/enemies/dog-world-overlap.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { resolveActorCoverCollision, resolveEnemyPlayerContact } from '../js/modules/world/cover-system.js';
import { isPickupPlacementClear } from '../js/modules/world/pickup-placement.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';

const GROUND = 590;

test('blocked dog overlap is detected without searching for or teleporting to a distant endpoint', () => {
  const dog = { type: 7, x: 180, y: GROUND, floorY: GROUND, w: 70, h: 64, facing: 1, dogState: 'approach' };
  let probes = 0;
  const resolver = createDogWorldOverlapResolver({
    ground: GROUND,
    isWorldBlocked: (_x1, _y1, _x2, _y2, _floor, _exclude, _ignored, halfWidth, halfHeight) => {
      probes += 1;
      assert.equal(halfWidth, 70 * .47);
      assert.equal(halfHeight, 64 * .46);
      return true;
    }
  });
  assert.equal(resolver.resolve(dog), true);
  assert.equal(dog.x, 180, 'the dog remains at its last position instead of teleporting to the far side');
  assert.equal(dog.dogState, 'search');
  assert.ok(dog.dogBlockedDoorCooldown > 0);
  const cooldown = dog.dogBlockedDoorCooldown;
  resolver.resolve(dog);
  assert.equal(dog.x, 180);
  assert.equal(dog.dogBlockedDoorCooldown, cooldown, 'repeated checks do not restart the wait every frame');
  assert.equal(probes, 2, 'one cheap position test is used per tick, not dozens of endpoint searches');
});

test('dog spawns are moved beyond solid obstacles instead of starting inside them', () => {
  const cover = { x: 1420, y: GROUND, w: 120, h: 80, blocksActors: true };
  const game = { distance: 500, player: { x: 210, w: 42 }, enemies: [], buildings: [],
    obstacles: [], covers: [cover] };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => .5, rand: (a, b) => (a + b) * .5 });
  const dog = spawner.spawnEnemy(60, 7);
  assert.ok(dog);
  assert.ok(dog.x >= cover.x + cover.w, 'the canine is placed beyond the blocking cover');
});

test('stationary turrets cannot be displaced by player contact or the generic cover solver', () => {
  const playerBox = { x: 140, y: 500, w: 42, h: 80 };
  const turret = { type: 5, x: 145, y: GROUND, floorY: GROUND, w: 100, h: 92 };
  const before = turret.x;
  assert.equal(resolveEnemyPlayerContact(turret, playerBox, { movable: false }), true);
  assert.equal(turret.x, before, 'contact damage does not move the turret anchor');
  const cover = { x: 100, y: GROUND, w: 150, h: 72, blocksActors: true };
  assert.equal(resolveActorCoverCollision(turret, [cover], { groundY: GROUND }), false);
  assert.equal(turret.x, before);
});

test('enemy drops on an upper storey are not shifted or rejected by a ground-level bypass route', () => {
  const route = { id: 'radio-mast-route', type: 'bypass_route', x: 100, y: GROUND,
    w: 600, h: 145, platformY: GROUND - 145, linkedType: 'signal_mast' };
  const game = { obstacles: [route], covers: [], pickups: [], enemies: [], visualFx: [], score: 0,
    distance: 2400, unlocked: [false, false, false, false, false, false, false] };
  const rewards = createEnemyRewardSystem({ game, enemyTypes, ground: GROUND,
    random: () => .1, rand: min => min });
  const enemy = { type: 0, x: 240, y: 400, floorY: 400, w: 56, h: 86, buildingId: null };
  assert.equal(rewards.awardDeathRewards(enemy), true);
  assert.equal(game.pickups.length, 1, 'the upper-floor grenade drop is placed instead of being tested against a shifted ramp');
  assert.equal(game.pickups[0].x, 232);
  assert.equal(game.pickups[0].y, 366);
});

test('upper-floor loot placement uses world ground for roadside bypass geometry', () => {
  const route = { id: 'searchlight-route', type: 'bypass_route', x: 100, y: GROUND,
    w: 600, h: 145, platformY: GROUND - 145, linkedType: 'searchlight' };
  const upperLoot = { x: 260, y: 366, w: 30, h: 30, kind: 'ammo', floorIndex: 1 };
  assert.equal(isPickupPlacementClear(upperLoot, { obstacles: [route], covers: [], ground: GROUND }), true,
    'loot on the upper floor is not tested against a fictitious route shifted up to that floor');
  const roadLoot = { x: 260, y: GROUND - 34, w: 30, h: 30, kind: 'ammo' };
  assert.equal(isPickupPlacementClear(roadLoot, { obstacles: [route], covers: [], ground: GROUND }), false,
    'ground loot cannot be placed inside the physical bypass gantry volume');
});

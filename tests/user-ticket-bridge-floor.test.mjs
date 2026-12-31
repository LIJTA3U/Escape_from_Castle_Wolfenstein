import test from 'node:test';
import assert from 'node:assert/strict';
import { alignEnemyToStoryBridgeFloor } from '../js/modules/enemies/enemy-bridge-floor.js';
import { getPlayerLogicalFloorY } from '../js/modules/player/player-floor-utils.js';
import { getCombatPlayerFloor } from '../js/modules/combat/combat-system-graph.js';

const GROUND = 590;

function bridge({ x = 100, w = 1100, platformY = 430 } = {}) {
  return { id: 'story-bridge', type: 'bypass_route', x, w, platformY,
    transitionRampLength: 100, storyBridgeDeck: true, active: true, dead: false };
}

test('enemies on the raised bridge are aligned to the same interpolated floor as the player', () => {
  const deck = bridge();
  const enemy = { id: 'bridge-guard', type: 0, x: 650, y: GROUND, floorY: GROUND,
    floorIndex: 0, w: 42, h: 78, dead: false };
  assert.equal(alignEnemyToStoryBridgeFloor(enemy, [deck], { ground: GROUND, scroll: 12 }), true);
  assert.equal(enemy.floorY, 430);
  assert.equal(enemy.y, 430);
  assert.equal(enemy.storyBridgeRouteId, deck.id);
  assert.equal(enemy.storyBridgeFloorApplied, true);
});

test('bridge floor identity persists through jumps and is restored after the actor returns to land', () => {
  const supported = { x: 700, y: 430, floorIndex: 0, onGround: true,
    bypassRouteId: 'story-bridge', storyRouteFloorY: 430 };
  assert.equal(getPlayerLogicalFloorY(supported, GROUND), 430);
  assert.equal(getCombatPlayerFloor(supported, GROUND), 430);

  const airborne = { ...supported, y: 356, onGround: false, bypassRouteId: null };
  assert.equal(getPlayerLogicalFloorY(airborne, GROUND), 430,
    'clearing the route ID on jump does not make projectiles target the ground below');
  assert.equal(getCombatPlayerFloor(airborne, GROUND), 430);

  const landed = { ...airborne, y: GROUND, onGround: true, storyRouteFloorY: GROUND };
  assert.equal(getPlayerLogicalFloorY(landed, GROUND), GROUND);
  assert.equal(getCombatPlayerFloor(landed, GROUND), GROUND);
});

test('enemies leave the bridge at ground level and scripted/building actors keep their authored floor', () => {
  const deck = bridge();
  const enemy = { type: 0, x: 1220, y: 430, floorY: 430, floorIndex: 0, w: 42, h: 78,
    storyBridgeFloorApplied: true, storyBridgeRouteId: deck.id, dead: false };
  assert.equal(alignEnemyToStoryBridgeFloor(enemy, [deck], { ground: GROUND }), true);
  assert.equal(enemy.floorY, GROUND);
  assert.equal(enemy.y, GROUND);
  assert.equal(enemy.storyBridgeFloorApplied, false);

  const buildingEnemy = { type: 0, x: 650, y: 430, floorY: 430, buildingId: 'b1', dead: false };
  const boss = { type: 8, x: 650, y: 430, floorY: 430, storyBossManaged: true, dead: false };
  assert.equal(alignEnemyToStoryBridgeFloor(buildingEnemy, [deck], { ground: GROUND }), false);
  assert.equal(alignEnemyToStoryBridgeFloor(boss, [deck], { ground: GROUND }), false);
  assert.equal(buildingEnemy.floorY, 430);
  assert.equal(boss.floorY, 430);
});

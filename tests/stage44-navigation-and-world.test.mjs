import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { getEnemyTargeting } from '../js/modules/enemies/enemy-targeting-system.js';
import { createBuildingNavigationGraph, advanceEnemyBuildingNavigation } from '../js/modules/enemies/enemy-navigation.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { advanceLadderTraversal, getPlayerRenderPose } from '../js/modules/player/player-controller.js';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';
import { getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { getInteriorWindowAnchors } from '../js/modules/world/building-renderer.js';

const GROUND = 590;

test('building navigation graph connects adjacent rooms and both storeys through doors and stairs', () => {
  const building = createBuildingBlueprint(1, 500, 0, GROUND, () => 0.99);
  const graph = createBuildingNavigationGraph(building);
  assert.equal(graph.nodes.length, 5);
  assert.ok([...graph.edges.values()].flat().some(edge => edge.kind === 'door'));
  assert.ok([...graph.edges.values()].flat().some(edge => edge.kind === 'stairs'));
});

test('alerted SS follows a room route, opens the door and traverses the stairs to the upper floor', () => {
  const building = createBuildingBlueprint(2, 500, 0, GROUND, () => 0.99);
  const enemy = { type: 8, x: building.x + 430 - 34, y: GROUND, floorY: GROUND,
    w: 69, h: 91, buildingId: building.id, alerted: true, stun: 0, runPhase: 0 };
  const player = { x: building.x + 690, y: building.floorYs[1], w: 42, floorIndex: 1 };
  let opened = 0;
  let usedStairs = false;
  for (let i = 0; i < 500; i += 1) {
    advanceEnemyBuildingNavigation(enemy, { dt: 0.05, player, buildings: [building], ground: GROUND,
      onDoorOpened: () => { opened += 1; } });
    if (enemy.buildingNavTransition || enemy.floorY < GROUND - 10) usedStairs = true;
    if (enemy.floorY < GROUND - 10 && Math.abs(enemy.x + enemy.w * .5 - player.x - player.w * .5) < 75) break;
  }
  assert.ok(opened >= 1, 'the actor should interact with at least one closed doorway');
  assert.ok(usedStairs, 'the actor should take the stairs between floors');
  assert.equal(enemy.floorY, building.floorYs[1]);
  assert.ok(Math.abs(enemy.x + enemy.w * .5 - (player.x + player.w * .5)) < 100);
});

test('dog tracking uses room navigation but active bite/leap states are not overridden', () => {
  const building = createBuildingBlueprint(3, 200, 0, GROUND, () => 0.99);
  const dog = { type: 7, x: building.x + 650, y: GROUND, floorY: GROUND, w: 70, h: 64,
    buildingId: building.id, dogAlerted: true, dogState: 'tracking', dogLastSeenX: building.x + 200,
    dogLastSeenY: building.floorYs[1], stun: 0 };
  const player = { x: building.x + 200, y: building.floorYs[1], w: 42, floorIndex: 1 };
  const startX = dog.x;
  advanceEnemyBuildingNavigation(dog, { dt: 0.1, player, buildings: [building], ground: GROUND,
    targetX: dog.dogLastSeenX, targetFloorY: dog.dogLastSeenY });
  assert.notEqual(dog.x, startX, 'tracking dogs should start moving along their room route');
  dog.dogState = 'leap';
  dog.buildingNavTransition = null;
  const leapX = dog.x;
  advanceEnemyBuildingNavigation(dog, { dt: 0.1, player, buildings: [building], ground: GROUND });
  assert.equal(dog.x, leapX, 'a committed leap is left to the attack runtime');
});

test('player remains visible and targetable from both floors while descending between storeys', () => {
  const player = { x: 200, y: 515, w: 42, h: 86, floorIndex: 0,
    climbTargetY: GROUND, climbBuildingId: 7, alive: true };
  const box = { x: player.x, y: player.y - player.h, w: player.w, h: player.h };
  const upper = getEnemyTargeting({ type: 8, x: 160, w: 60, floorY: 440 }, box, player, GROUND, false, 760);
  const lower = getEnemyTargeting({ type: 8, x: 160, w: 60, floorY: GROUND }, box, player, GROUND, false, 760);
  assert.equal(upper.sameLevel, true);
  assert.equal(lower.sameLevel, true);
  assert.equal(getPlayerRenderPose(player, GROUND).visible, true);
});

test('ladder descent is not snapped back to the upper floor by ordinary landing collision', () => {
  const building = createBuildingBlueprint(4, 100, 0, GROUND, () => 0.99);
  const player = { x: building.x + building.ladderOffset - 21, y: building.floorYs[1] + 26,
    w: 42, h: 86, floorIndex: 1, climbTargetY: GROUND, climbBuildingId: building.id,
    climbStartY: building.floorYs[1], onGround: false, vy: 0 };
  const game = { player, buildings: [building], obstacles: [], worldSpeed: 0, notice: '' };
  const update = createBuildingUpdateSystem({ game, ground: GROUND,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (ground, floor) => floor ? building.floorYs[1] : ground,
    updateStairTraversal: () => {} });
  const previous = player.y;
  advanceLadderTraversal(player, 0.1, 260, GROUND);
  update.update({ dt: 0.1, scroll: 0, previousPlayerY: previous });
  assert.ok(player.y > previous, 'the player continues descending');
  assert.ok(player.y > building.floorYs[1] + 1, 'upper-floor collision does not pull the player back onto the slab');
  assert.equal(getPlayerRenderPose(player, GROUND).visible, true);
});

test('vertical lift platforms animate and carry the player while preserving jump detachment', () => {
  const lift = { id: 'lift-test', type: 'vertical_platform', x: 180, w: 132, platformY: 450,
    platformBaseY: 560, platformTravel: 116, platformSpeed: .82, phase: 0 };
  const game = { player: { x: 220, y: 450, w: 42, h: 86, onGround: true, vy: 0,
    floorIndex: 1, verticalPlatformId: 'lift-test' }, buildings: [], obstacles: [lift], worldSpeed: 0 };
  const update = createBuildingUpdateSystem({ game, ground: GROUND,
    playerBox: () => ({ x: game.player.x, y: game.player.y - 86, w: 42, h: 86 }),
    getBuildingFloorY: (ground, floor) => floor ? 423 : ground,
    updateStairTraversal: () => {} });
  const spawn = createWorldSpawnSystem({ getState: () => ({ spawnTimer: 10, coverTimer: 10, distance: 0,
    healthNext: 1000, nextBuildingDistance: 2000 }), random: () => 0.5, rand: a => a,
    spawnEncounter: () => {}, spawnCover: () => {}, spawnPickup: () => {}, spawnBuilding: () => {} });
  const before = lift.platformY;
  spawn.updateObstacleAnimation(0.5, [lift]);
  assert.notEqual(lift.platformY, before);
  update.update({ dt: 0.016, scroll: 0, previousPlayerY: game.player.y });
  assert.equal(game.player.y, lift.platformY, 'the attached player follows the animated lift top');
  game.player.verticalPlatformId = null;
  game.player.onGround = false;
  assert.deepEqual(getObstacleDimensions('vertical_platform'), [132, 24]);
});


test('environment generator can spawn a vertical service lift with a valid initial height', () => {
  const game = { distance: 900, obstacles: [], covers: [], buildings: [], pickups: [], hazards: [], unlocked: [] };
  const spawn = createEnvironmentSpawnSystem({
    game,
    width: 1280,
    ground: GROUND,
    random: () => 0.5,
    rand: (a, b) => (a + b) * 0.5,
    getObstacleDimensions,
    createVerticalCover: () => null,
    spawnEnemy: () => {},
    chooseEnemyType: () => 0
  });
  assert.equal(spawn.spawnObstacle(60, 'vertical_platform'), true);
  const lift = game.obstacles.find(obstacle => obstacle.type === 'vertical_platform');
  assert.ok(lift);
  assert.ok(Number.isFinite(lift.phase));
  assert.ok(Number.isFinite(lift.platformY));
  assert.ok(lift.platformY < GROUND && lift.platformY > GROUND - 170);
  assert.equal(lift.platformBaseY, GROUND - 30);
});

test('window anchors stay inside room bays and clear of doors and the service ladder', () => {
  for (let type = 0; type <= 5; type += 1) {
    const building = createBuildingBlueprint(type + 1, 0, type, GROUND, () => 0.99);
    for (const anchor of getInteriorWindowAnchors(building)) {
      const room = building.rooms.find(item => item.name === anchor.room && item.floor === anchor.floor);
      assert.ok(anchor.center - 29 >= room.x0 + 5);
      assert.ok(anchor.center + 29 <= room.x1 - 5);
      assert.ok(!(building.doors || []).some(door => door.floor === anchor.floor &&
        Math.abs(door.x - anchor.center) < (door.width ?? 48) * 0.5 + 47));
      assert.ok(Math.abs(building.ladderOffset - anchor.center) >= 45);
    }
    const outerExit = (building.doors || []).find(door => door.outer && door.x > building.w * .75);
    assert.ok(!outerExit || Math.abs(building.ladderOffset - outerExit.x) > 70,
      'service ladder is separated from the outer exit');
  }
});

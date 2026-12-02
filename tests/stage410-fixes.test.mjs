import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDING_FLOOR_SPACING } from '../js/modules/world/building-geometry.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createRandomSystem } from '../js/modules/core/random-system.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { clampEnemyToBuildingFloor } from '../js/modules/enemies/enemy-update-system.js';
import { createEnemyMovementStage } from '../js/modules/enemies/enemy-update-movement-stage.js';
import { advanceEnemyBuildingNavigation } from '../js/modules/enemies/enemy-navigation.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';

test('Black Sun Keep keeps both top-storey defenders on floor 3 during the enemy clamp phase', () => {
  const rng = createRandomSystem({ seed: 0x4103 });
  const game = { distance: 1800, buildingSerial: 1, buildings: [], enemies: [], pickups: [], notice: '' };
  const enemySpawn = createEnemySpawnSystem({ game, enemyTypes, random: rng.next, rand: rng.range, width: 1280, ground: 590 });
  const population = createBuildingPopulationSystem({ game, random: rng.next, rand: rng.range,
    createBuildingBlueprint, chooseBuildingType: () => 6, spawnEnemy: enemySpawn.spawnEnemy });
  const building = population.spawnBuilding();
  const thirdFloor = game.enemies.filter(enemy => enemy.floorIndex === 2);
  assert.equal(thirdFloor.length, 2);
  for (const enemy of thirdFloor) {
    clampEnemyToBuildingFloor(enemy, game.buildings, 590);
    assert.equal(enemy.floorIndex, 2);
    assert.equal(enemy.floorY, 590 - BUILDING_FLOOR_SPACING * 2);
    assert.equal(enemy.y, building.floorYs[2]);
  }
});

test('Wehrmacht, scout, shield-bearer and SS soldiers can open interior doors when alerted', () => {
  for (const type of [0, 1, 2, 8, 12]) {
    const building = createBuildingBlueprint(`door-${type}`, 1000, 6, 590, () => .5);
    const door = building.doors.find(item => item.floor === 0 && !item.outer);
    const enemy = { type, x: building.x + 160, y: building.floorYs[0], floorY: building.floorYs[0],
      floorIndex: 0, w: 62, h: 91, buildingId: building.id, alerted: true, stun: 0 };
    const player = { x: building.x + 560, y: building.floorYs[0], floorIndex: 0, w: 42, h: 80 };
    for (let tick = 0; tick < 24 && !door.open; tick++) {
      advanceEnemyBuildingNavigation(enemy, { dt: .1, player, buildings: [building], ground: 590 });
    }
    assert.equal(door.open, true, `enemy type ${type} should open doors`);
  }
});

test('Sniffer displays a dedicated rising attack indicator during either melee wind-up', () => {
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 1.3, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const calls = [];
  const ctx = new Proxy({}, { get(_target, key) { if (typeof key === 'symbol') return undefined; return (...args) => calls.push([String(key), ...args]); }, set() { return true; } });
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
  const sniffer = { type: 13, x: 100, y: 590, w: 66, h: 94, sniffWindup: .16, sniffVariant: 'lungeClaw', aim: 0, dead: false, stun: 0 };
  renderer.drawAttackIndicator(sniffer);
  assert.ok(calls.some(([name]) => name === 'fillRect'), 'attack meter must render for a Sniffer');
  const fill = calls.filter(([name]) => name === 'fillRect');
  assert.ok(fill.some(call => call[4] > 0), 'wind-up progress bar must have a positive width');
});

test('new golden Black Sun seal awards its unique score and collection notice', () => {
  const game = { player: { hp: 3, maxHp: 3, grenades: 0 }, pickups: [{ x: 100, y: 100, w: 30, h: 30,
    kind: 'gold_black_sun', value: 1320, bob: 0 }], weapons: [], unlocked: [], weaponIndex: 0, score: 0, notice: '' };
  const pickups = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup: () => ({ added: 0 }),
    collectWeaponPickup: () => false, playGoldSound: () => {}, addParticles: () => {}, tone: () => {} });
  pickups.update({ dt: .016, playerBox: { x: 100, y: 100, w: 42, h: 80 } });
  assert.equal(game.score, 1320);
  assert.match(game.notice, /ЧЁРНОГО СОЛНЦА/);
  assert.equal(game.pickups.length, 0);
});

test('clockwork lift spawns as a distinct vertically moving Wolfenstein platform', () => {
  const game = { distance: 1600, obstacles: [], covers: [], buildings: [], enemies: [], pickups: [] };
  const env = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590, random: () => .5,
    rand: (a, b) => (a + b) / 2, getObstacleDimensions, createVerticalCover,
    spawnEnemy: () => false, chooseEnemyType: () => 0 });
  assert.deepEqual(getObstacleDimensions('clockwork_lift'), [148, 32]);
  assert.equal(env.spawnObstacle(90, 'clockwork_lift'), true);
  const lift = game.obstacles.find(item => item.type === 'clockwork_lift');
  assert.ok(lift);
  assert.equal(lift.platformTravel, 206);
  let current = 0;
  const state = { distance: 1600, spawnTimer: 10, coverTimer: 10, healthNext: 99999, nextBuildingDistance: 99999,
    obstacles: game.obstacles };
  const world = createWorldSpawnSystem({ getState: () => state, random: () => .5, rand: (a, b) => (a + b) / 2,
    spawnEncounter: () => false, spawnCover: () => false, spawnPickup: () => false, spawnBuilding: () => false });
  world.updateObstacleAnimation(.5, game.obstacles);
  current = lift.platformY;
  assert.notEqual(current, lift.platformBaseY);
  assert.ok(Number.isFinite(current));
});

test('gothic decor replaces vampire portrait with the General Wilhelm Strasse portrait', () => {
  for (const type of [3, 4, 6]) {
    const building = createBuildingBlueprint(`strasse-${type}`, 1400, type, 590, () => .5);
    const kinds = building.interiorLayout.decor.map(item => item.kind);
    assert.ok(kinds.includes('strasser_portrait'));
    assert.ok(!kinds.includes('vampire_portrait'));
  }
});


test('Geist keeps its hover altitude and safe blink state on internal storeys', () => {
  const building = createBuildingBlueprint('geist-upper-floor', 240, 0, 590, () => .5);
  const floorY = building.floorYs[1];
  const enemy = { type: 10, x: building.x + 300, y: floorY, floorY, floorIndex: 1,
    buildingId: building.id, w: 60, h: 90, flightPhase: 0, geistBlinkCooldown: 0,
    geistBlinkState: null, geistBlinkTimer: 0, diving: false, dead: false };
  const player = { x: building.x + 500, y: floorY, w: 42, h: 86, floorIndex: 1, facing: 1 };
  const game = { player, enemies: [enemy], buildings: [building], visualFx: [], damageCooldown: 0 };
  const stage = createEnemyMovementStage({ game, ground: 590, width: 1280, isWorldBlocked: () => false });
  const beforeX = enemy.x;
  stage.update(enemy, { dt: .1, scroll: 6, enemyWorldScroll: 6, player, buildings: [building], visualFx: [] });
  clampEnemyToBuildingFloor(enemy, [building], 590);
  assert.equal(enemy.x, beforeX - 6, 'the Geist remains attached to its scrolling building');
  assert.ok(enemy.y < floorY - 60, 'the Geist stays airborne instead of being flattened onto the floor');
  enemy.geistBlinkState = 'vanish';
  enemy.geistBlinkTimer = 0;
  const startX = enemy.x;
  stage.update(enemy, { dt: .02, scroll: 0, enemyWorldScroll: 0, player, buildings: [building], visualFx: game.visualFx });
  assert.equal(enemy.geistBlinkState, 'telegraph', 'blink timing advances on an internal storey');
  assert.ok(enemy.x >= building.x + 30 && enemy.x <= building.x + building.w - enemy.w - 30,
    'materialization remains inside the building footprint');
  assert.notEqual(enemy.x, undefined);
  assert.ok(Number.isFinite(startX));
});

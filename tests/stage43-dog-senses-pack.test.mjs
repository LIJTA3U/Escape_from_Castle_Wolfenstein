import test from 'node:test';
import assert from 'node:assert/strict';
import { createDogPerceptionSystem } from '../js/modules/enemies/dog-perception.js';
import { createDogPackSystem } from '../js/modules/enemies/dog-pack-system.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from '../js/modules/world/building-geometry.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';

const player = { x: 100, y: 590, w: 42, h: 80, floorIndex: 0 };
const dog = (x, overrides = {}) => ({ type: 7, x, y: 590, floorY: 590, w: 70, h: 64, dead: false, stun: 0, dogState: 'patrol', facing: -1, ...overrides });

test('dog hearing detects gunfire and respects wall attenuation', () => {
  const senses = createDogPerceptionSystem();
  senses.emitNoise({ x: 500, y: 550, floorY: 590, radius: 700, kind: 'gunshot' });
  const listener = dog(400);
  assert.equal(senses.sense(listener).heard.kind, 'gunshot');
  assert.equal(senses.sense(listener, { isWorldBlocked: () => true }).heard.kind, 'gunshot');
  assert.equal(senses.sense(dog(-500)).heard, null, 'distant dogs remain outside hearing radius');
});

test('dog scent trail is recorded, ages out and is reset between runs', () => {
  const senses = createDogPerceptionSystem();
  senses.update(0.3, player);
  assert.ok(senses.scentTrail.length > 0);
  assert.ok(senses.sense(dog(180)).scent);
  senses.update(12, null);
  assert.equal(senses.scentTrail.length, 0);
  senses.emitNoise({ x: 0, y: 0, radius: 100 });
  senses.clear();
  assert.equal(senses.sounds.length, 0);
});

test('dog AI investigates sound and follows scent without attacking unseen player', () => {
  const ai = createDogAISystem({ random: () => 0.5 });
  const listener = dog(400);
  let result = ai.update(listener, { dt: 0.1, player, visible: false, sameLevel: true, heard: { x: 220, y: 550, kind: 'gunshot', strength: 0.7 } });
  assert.equal(listener.dogState, 'investigate');
  assert.equal(result.targetX, 220);
  assert.equal(result.canAttack, false);
  result = ai.update(listener, { dt: 0.1, player, visible: false, sameLevel: true, scent: { x: 260, y: 580, strength: 0.5 } });
  assert.equal(listener.dogState, 'tracking');
  assert.equal(result.targetX, 260);
  assert.equal(result.canAttack, false);
});

test('dog pack assigns one pursuer and a flank target to the nearby packmate', () => {
  const pack = createDogPackSystem();
  const first = dog(260), second = dog(430);
  const roles = pack.coordinate([first, second], player);
  const values = [...roles.values()];
  assert.equal(values.filter(role => role.role === 'pursuer').length, 1);
  assert.equal(values.filter(role => role.role === 'flanker').length, 1);
  const flank = values.find(role => role.role === 'flanker');
  assert.equal(flank.canAttack, false);
  assert.notEqual(flank.targetX, player.x + player.w * 0.5);
  const visibleRoles = pack.coordinate([first, second], player, { canSee: enemy => enemy === second });
  assert.equal(visibleRoles.get(second).role, 'pursuer', 'the dog that actually sees the player receives the attack role');
});

test('door visual and collision geometry share the new 1.5x height', () => {
  assert.equal(BUILDING_DOOR_HEIGHT, 153);
  assert.equal(BUILDING_DOOR_WIDTH, 48);
  const building = createBuildingBlueprint(1, 200, 0, 590, () => 0.99);
  const game = { buildings: [building], covers: [], obstacles: [] };
  const collision = createWorldCollisionSystem({ game, ground: 590, pointBlockedByCover: () => false });
  const door = building.doors[0];
  assert.equal(door.height, BUILDING_DOOR_HEIGHT);
  assert.equal(door.width, BUILDING_DOOR_WIDTH);
  const centerX = building.x + door.x;
  assert.equal(collision.pointBlockedByClosedDoor(centerX, 590 - 140, 590), true);
  assert.equal(collision.pointBlockedByClosedDoor(centerX, 590 - 160, 590), false);
});

test('developer building population can force any existing archetype without changing default selection', () => {
  const game = { buildingSerial: 1, buildings: [], enemies: [], pickups: [], distance: 0, unlocked: [true,false,false,false,false,false,false], notice: '' };
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: 590,
    random: () => 0.2, rand: (a) => a,
    createBuildingBlueprint, chooseBuildingType: () => 0,
    spawnEnemy: (offset, type, meta) => ({ x: meta.x, y: meta.floorY, w: 50, h: 80, type, buildingId: meta.buildingId })
  });
  const building = population.spawnBuilding(3, 310);
  assert.equal(building.buildingType, 3);
  assert.equal(building.x, 1590);
  assert.equal(game.buildings.length, 1);
  assert.throws(() => population.spawnBuilding(10, 200), /unknown building archetype/);
  assert.equal(game.buildingSerial, 2, 'invalid debug requests do not consume building IDs');
});

test('enemy update coordinator passes heard stimuli into the live dog AI before attack runtime', async () => {
  const { enemyTypes } = await import('../js/modules/core/game-config.js');
  const { createEnemyAISystem } = await import('../js/modules/enemies/enemy-ai.js');
  const { createEnemyUpdateSystem } = await import('../js/modules/enemies/enemy-update-system.js');
  const senses = createDogPerceptionSystem();
  const listener = dog(400);
  const game = { player: { ...player }, enemies: [listener], buildings: [], covers: [], obstacles: [],
    enemyBullets: [], visualFx: [], meleeCooldown: 0, damageCooldown: 1, notice: '' };
  const playerBox = () => ({ x: game.player.x, y: game.player.y - 60, w: game.player.w, h: 60 });
  const hiddenBy = () => true;
  const calls = [];
  const runtime = {
    updateDog: (_enemy, options) => calls.push(options), updateHunter() {}, updateSniffer() {}, updateLooper() {},
    updateUberMutant() {}, updateRanged() {}, updateSSKnife() {}
  };
  senses.emitNoise({ x: 440, y: 550, floorY: 590, radius: 700, kind: 'gunshot' });
  const update = createEnemyUpdateSystem({ game, enemyTypes,
    aiSystem: createEnemyAISystem({ enemyTypes, hiddenBy }), attackRuntime: runtime,
    dogAISystem: createDogAISystem({ random: () => 0.5 }), dogPerceptionSystem: senses,
    isWorldBlocked: () => false, ground: 590, playerBox, hiddenBy,
    hurt: () => {}, addParticles: () => {}, sfxGeist: () => {}, tone: () => {},
    resolveActorCoverCollision: () => false, rectHit: () => false
  });
  update.update({ dt: 0.1, scroll: 0, pb: playerBox() });
  assert.equal(listener.dogState, 'investigate');
  assert.equal(listener.dogTargetSource, 'sound:gunshot');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].canAttack, false, 'hearing never authorizes a blind bite');
});

test('building windows and the alpine fortress background render through Canvas primitives', async () => {
  const { createBuildingRenderer } = await import('../js/modules/world/building-renderer.js');
  const { createWorldRendererSystems } = await import('../js/modules/world/world-renderer-systems.js');
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} });
      return (...args) => calls.push([key, ...args]);
    },
    set() { return true; }
  });
  const game = { player, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [],
    weapons: [], weaponIndex: 0, gameClock: 1, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0,
    notice: '', state: 'playing', mouseAim: null, mouseAimActive: false };
  const building = createBuildingBlueprint(1, 200, 3, 590, () => 0.99);
  game.buildings.push(building);
  const buildingRenderer = createBuildingRenderer({ ctx, game, documentRef: null, ground: 590 });
  buildingRenderer.drawBuilding(building);
  const worldRenderer = createWorldRendererSystems({ ctx, game, documentRef: null, ground: 590 });
  worldRenderer.drawCastle(160, 431, 0.9);
  worldRenderer.drawMountain([[0, 414], [54, 342], [111, 375], [176, 256],
    [232, 347], [294, 211], [352, 328], [390, 414]], '#778791', 0.018);
  assert.ok(calls.filter(([name]) => name === 'quadraticCurveTo').length > 10, 'arched windows and fortress openings use curved geometry');
  assert.ok(calls.filter(([name]) => name === 'strokeRect').length > 5, 'stone/window detailing is drawn');
  assert.ok(calls.filter(([name]) => name === 'clip').length > 0, 'mountain rock and snow facets are clipped to the ridge silhouette');
  assert.ok(calls.filter(([name]) => name === 'stroke').length > 5, 'mountain ridges and geological strata are drawn');
});

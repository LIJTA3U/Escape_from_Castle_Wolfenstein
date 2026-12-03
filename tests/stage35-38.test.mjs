import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBuildingBlueprint, validateBuildingBlueprint
} from '../js/modules/world/building-generation.js';
import { createRandomSystem, createRandomSeed, createRunSeedManager } from '../js/modules/core/random-system.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createVerticalCover, getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { createGameLifecycle } from '../js/modules/core/game-lifecycle.js';
import { createGameLoop } from '../js/modules/core/game-loop.js';
import { createWorldRenderer } from '../js/modules/world/world-renderer.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';

function getOpening(seed) {
  const rng = createRandomSystem({ seed });
  const game = {
    distance: 0, enemies: [], buildings: [], covers: [], obstacles: [], pickups: [],
    unlocked: [true, false, false, false, false, false, false]
  };
  const enemySpawn = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: 590,
    random: rng.next, rand: rng.range });
  const environment = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590,
    random: rng.next, rand: rng.range, getObstacleDimensions, createVerticalCover,
    spawnEnemy: enemySpawn.spawnEnemy, chooseEnemyType: enemySpawn.chooseEnemyType });

  for (let encounter = 0; encounter < 5; encounter += 1) {
    game.distance = encounter * 85;
    environment.spawnEncounter();
  }
  return {
    enemies: game.enemies.map(enemy => ({ type: enemy.type, x: Math.round(enemy.x * 100) / 100 })),
    obstacles: game.obstacles.map(obstacle => ({ type: obstacle.type, x: Math.round(obstacle.x * 100) / 100 }))
  };
}

test('all building archetypes validate floor, room, door, stair and roof geometry before use', () => {
  for (let type = 0; type <= 9; type += 1) {
    for (const roll of [0, 0.33, 0.5, 0.99]) {
      const building = createBuildingBlueprint(`qa-${type}-${roll}`, 1500, type, 590, () => roll);
      const validation = validateBuildingBlueprint(building);
      assert.equal(validation.valid, true, `${type}/${roll}: ${validation.errors.join(', ')}`);
      assert.ok(building.rooms.every(room => room.x0 >= 0 && room.x1 <= building.w));
      assert.ok(building.doors.every(door => door.floor < building.floorYs.length));
    }
  }
});

test('building geometry validator rejects an upper floor whose clearance no longer matches the shared geometry', () => {
  const building = createBuildingBlueprint('invalid-clearance', 0, 0, 590, () => 0.99);
  building.floorYs[1] -= 24;
  const validation = validateBuildingBlueprint(building);
  assert.equal(validation.valid, false);
  assert.ok(validation.errors.some(error => error.includes('shared floor spacing')));
});

test('generated buildings populate every archetype with valid floor-aware garrisons and guaranteed treasure', () => {
  for (let type = 0; type <= 9; type += 1) {
    const rng = createRandomSystem({ seed: 0x7000 + type });
    const game = { distance: 800, buildingSerial: 1, buildings: [], enemies: [], pickups: [], notice: '' };
    const enemySpawn = createEnemySpawnSystem({ game, enemyTypes, random: rng.next, rand: rng.range });
    const population = createBuildingPopulationSystem({ game, random: rng.next, rand: rng.range,
      createBuildingBlueprint, chooseBuildingType: () => type, spawnEnemy: enemySpawn.spawnEnemy });
    const building = population.spawnBuilding();
    const expected = [2, 5, 7, 8].includes(type) ? 3 : [6, 9].includes(type) ? 7 : type === 1 ? 6 : 5;
    assert.equal(building.remaining, expected, `building ${type} should populate its complete garrison`);
    assert.ok(game.enemies.every(enemy => enemy.buildingId === building.id));
    assert.ok(game.enemies.every(enemy => building.floorYs.includes(enemy.floorY)));
    if (type === 9) {
      assert.ok(game.enemies.length <= 7);
      assert.ok(game.enemies.filter(enemy => [3, 4, 9, 13].includes(enemy.type)).length >= 2, 'Iron Bastion always has at least two mutants');
    }
    assert.ok(game.pickups.some(item => ['gold', 'gold_idol', 'gold_watch', 'gold_reliquary', 'gold_crown', 'gold_black_sun'].includes(item.kind)),
      'each generated building keeps its guaranteed treasure');
  }
});

test('run seed manager creates a fresh seed for each ordinary run and pins explicit QA seeds', () => {
  const seeds = [101, 202, 303];
  const manager = createRunSeedManager({ createSeed: () => seeds.shift() });
  assert.equal(manager.getSeed(), 101);
  assert.equal(manager.beginRun(), 202);
  assert.equal(manager.beginRun(), 303);
  const fixed = manager.pin('replay-qa-17');
  assert.equal(manager.pinned, true);
  assert.equal(manager.beginRun(), fixed);
  assert.equal(manager.beginRun(), fixed);
});

test('random seed entropy uses Web Crypto when available and a timestamp/random fallback otherwise', () => {
  const cryptoSeed = createRandomSeed({
    cryptoRef: { getRandomValues(words) { words[0] = 0x12345678; words[1] = 0x9abcdef0; return words; } }
  });
  const fallback = createRandomSeed({ cryptoRef: null, now: () => 42, random: (() => {
    const values = [0.25, 0.75];
    return () => values.shift();
  })() });
  assert.ok(Number.isInteger(cryptoSeed) && cryptoSeed >= 0 && cryptoSeed <= 0xffffffff);
  assert.ok(Number.isInteger(fallback) && fallback >= 0 && fallback <= 0xffffffff);
  assert.notEqual(cryptoSeed, fallback);
});

test('the first five encounters are reproducible with an explicit seed and vary count, type and location across runs', () => {
  const first = getOpening(0x10203040);
  const replay = getOpening(0x10203040);
  const samples = Array.from({ length: 10 }, (_, index) => getOpening(index + 1));
  assert.deepEqual(replay, first, 'an explicit seed must reproduce encounter count, archetypes and locations');
  assert.ok(samples.some(sample => JSON.stringify(sample) !== JSON.stringify(first)),
    'a different run seed must alter the early encounter sequence');
  assert.ok(new Set(samples.map(sample => sample.enemies.length)).size > 1,
    'the number of enemies in the first encounters must vary between runs');
  assert.ok(new Set(samples.map(sample => sample.enemies.map(enemy => enemy.type).join(','))).size > 1,
    'the archetype sequence must vary between runs');
  assert.ok(new Set(samples.map(sample => sample.enemies.map(enemy => enemy.x).join(','))).size > 1,
    'the enemy positions must vary between runs');
  assert.ok(first.enemies.length > 0 && samples.every(sample => sample.enemies.length > 0));
});

test('renderer composition opens one state snapshot per frame and closes all snapshots after drawing', () => {
  const calls = [];
  const renderer = name => ({
    beginFrame() { calls.push(`${name}:begin`); },
    endFrame() { calls.push(`${name}:end`); }
  });
  const world = { ...renderer('world'), drawBackground() {}, drawDynamicShadow() {} };
  const buildings = { ...renderer('buildings'), drawBuilding() {} };
  const player = { ...renderer('player'), drawPlayer() {} };
  const weapons = { ...renderer('weapons'), drawProjectile() {}, drawEnemyProjectile() {}, drawMuzzleFlash() {} };
  let enemyDraws = 0;
  const enemies = { ...renderer('enemies'), drawSoldier() { enemyDraws += 1; } };
  const environment = { ...renderer('environment'), drawObstacle() {}, drawCover() {}, drawPickup() {}, drawEnemyHazards() {} };
  const effects = { ...renderer('effects'), drawAtmosphereFx() {}, drawSignalEffects() {}, drawEnergyEffects() {}, drawVisualFx() {} };
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  const game = {
    enemies: Array.from({ length: 8 }, (_, type) => ({ type, x: 220, y: 590, floorY: 590, w: 50, h: 80 })),
    obstacles: [], covers: [], pickups: [], bullets: [], enemyBullets: [], particles: [], muzzleFlashes: [],
    buildings: [], player: { x: 210, y: 590, w: 42, floorIndex: 0 }, shake: 0, flash: 0, state: 'playing'
  };
  const worldRenderer = createWorldRenderer({ ctx, game, world, buildings, player, weapons, enemies,
    environment, effects });
  worldRenderer.render();
  assert.equal(enemyDraws, 8);
  for (const name of ['world', 'buildings', 'player', 'weapons', 'enemies', 'environment', 'effects']) {
    assert.equal(calls.filter(call => call === `${name}:begin`).length, 1);
    assert.equal(calls.filter(call => call === `${name}:end`).length, 1);
  }
  assert.ok(calls.indexOf('world:begin') < calls.indexOf('effects:begin'));
  assert.ok(calls.indexOf('effects:end') < calls.indexOf('world:end'));
});

test('lifecycle cleanup remains exhaustive when the loop stop operation throws', () => {
  let state = 'start';
  const cleanupCalls = [];
  const lifecycle = createGameLifecycle({ getState: () => state, setState: value => { state = value; },
    resetRun() {}, loop: { stop() { throw new Error('loop stop failed'); } } });
  lifecycle.addCleanup(() => cleanupCalls.push('first'));
  lifecycle.addCleanup(() => cleanupCalls.push('second'));
  assert.equal(lifecycle.startNewGame(), true);
  assert.throws(() => lifecycle.dispose(), /cleanup operations failed/);
  assert.deepEqual(cleanupCalls, ['second', 'first']);
  assert.equal(lifecycle.dispose(), false);
});

test('game lifecycle, fixed-step loop and visibility listener operate as one restartable runtime', () => {
  let state = 'start', resets = 0, updates = 0, renders = 0, nextFrameId = 0;
  const frames = new Map();
  const listeners = new Map();
  const documentRef = {
    hidden: false,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name)
  };
  const loop = createGameLoop({
    update: () => updates++, render: () => renders++, shouldUpdate: () => state === 'playing',
    step: 1 / 60, documentRef,
    requestFrame: callback => { const id = ++nextFrameId; frames.set(id, callback); return id; },
    cancelFrame: id => frames.delete(id)
  });
  const lifecycle = createGameLifecycle({ getState: () => state, setState: value => { state = value; },
    resetRun: () => { resets += 1; }, loop });
  const frame = timestamp => {
    const entry = frames.entries().next().value;
    assert.ok(entry, 'one RAF callback is scheduled');
    frames.delete(entry[0]);
    entry[1](timestamp);
  };

  loop.start();
  loop.start();
  assert.equal(listeners.size, 1, 'starting the loop twice must not duplicate visibility handlers');
  frame(0);
  frame(17);
  assert.equal(updates, 0, 'the menu does not run gameplay updates');
  lifecycle.startNewGame();
  frame(34);
  assert.equal(updates, 1);
  lifecycle.pause();
  frame(51);
  assert.equal(updates, 1, 'paused gameplay renders without updating simulation');
  lifecycle.resume();
  frame(68);
  assert.equal(updates, 2);
  lifecycle.gameOver();
  frame(85);
  assert.equal(updates, 2, 'game-over state gates simulation updates');
  lifecycle.startNewGame();
  frame(102);
  assert.equal(updates, 3, 'restart returns to a running game');
  assert.equal(resets, 2);
  assert.ok(renders >= 7);
  lifecycle.dispose();
  assert.equal(frames.size, 0);
  assert.equal(listeners.size, 0);
});

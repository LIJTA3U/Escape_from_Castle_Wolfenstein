import test from 'node:test';
import assert from 'node:assert/strict';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { getSSRangedWindup, SS_ATTACK_WINDUP } from '../js/modules/enemies/enemy-attack-system.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createVerticalCover, getObstacleDimensions } from '../js/modules/world/world-generation.js';

const GROUND = 590;

function canvasSpy() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') {
        return (...args) => ({ addColorStop: (...stop) => calls.push(['addColorStop', ...stop]) });
      }
      if (key === 'measureText') return text => ({ width: String(text).length * 5 });
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

function makeGame(player = { x: 210, y: GROUND, w: 42, h: 82 }) {
  return {
    player, enemies: [], buildings: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0,
    meleeCooldown: 0, damageCooldown: 0, notice: '', state: 'playing'
  };
}

function makeAttackRuntime(onLaunch = () => {}) {
  return createEnemyAttackRuntime({
    hurt: () => {}, addParticles: () => {}, tone: () => {}, sweepTone: () => {}, sfxTesla: () => {},
    launchEnemyAttack: onLaunch, segmentBlockedByWorld: () => false,
    playerBox: () => ({ x: 210, y: GROUND - 82, w: 42, h: 82 })
  });
}

test('Sniffer model scale is reduced by 10% without changing its gameplay collision box', () => {
  const game = makeGame();
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => 0.5, rand: (a, b) => (a + b) / 2 });
  const sniffer = spawner.spawnEnemy(90, 13);
  assert.ok(sniffer);
  assert.equal(sniffer.w, 98);
  assert.equal(sniffer.h, 136);
  assert.equal(sniffer.size, 0.72);
  const { ctx, calls } = canvasSpy();
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
  renderer.drawSoldier({ ...sniffer, stun: 0, hit: 0, sniffPhase: 0, sniffFacing: -1 });
  assert.ok(calls.some(([name, sx, sy]) => name === 'scale' && sx === 0.72 && sy === 0.72),
    'the drawn Sniffer model must shrink with its collision dimensions');
});

test('SS suppressing fire and ordinary fire use the same wind-up thresholds as the visible indicator', () => {
  let launches = 0;
  const runtime = makeAttackRuntime(() => { launches += 1; });
  const suppressor = { type: 8, aim: 0, fireCooldown: 0, stun: 0, ssSuppressing: true, dead: false };
  assert.equal(getSSRangedWindup(suppressor), 2.25);
  runtime.updateRanged(suppressor, { dt: 2.24, visible: true, dx: 200, enemyType: { fire: 0.9 } });
  assert.equal(launches, 0, 'the shot must not happen before the suppressing tell completes');
  runtime.updateRanged(suppressor, { dt: 0.02, visible: true, dx: 200, enemyType: { fire: 0.9 } });
  assert.equal(launches, 1);
  assert.equal(suppressor.aim, 0);

  const regular = { type: 8, aim: 0, fireCooldown: 0, stun: 0, ssSuppressing: false, dead: false };
  assert.equal(getSSRangedWindup(regular), 2.8);
  runtime.updateRanged(regular, { dt: 2.79, visible: true, dx: 200, enemyType: { fire: 0.9 } });
  assert.equal(launches, 1);
  runtime.updateRanged(regular, { dt: 0.02, visible: true, dx: 200, enemyType: { fire: 0.9 } });
  assert.equal(launches, 2);
  assert.equal(SS_ATTACK_WINDUP.knife, 0.18);
});

test('SS attack HUD fills at the real suppressing and normal ranged thresholds', () => {
  for (const { suppressing, aim } of [
    { suppressing: true, aim: 1.125 },
    { suppressing: false, aim: 1.4 }
  ]) {
    const { ctx, calls } = canvasSpy();
    const renderer = createEnemyRenderer({ ctx, game: makeGame(), enemyTypes });
    renderer.drawSoldier({ type: 8, x: 100, y: GROUND, w: 69, h: 91, aim,
      ssSuppressing: suppressing, fireCooldown: 0, stun: 0, dead: false, hit: 0,
      runPhase: 0, walkBlend: 0, knifeWindup: 0, ssSignalPulse: 0 });
    const meterFill = calls.find(([name, x, y, width, height]) =>
      name === 'fillRect' && x === 111.5 && y === GROUND - 91 - 18 && height === 5);
    assert.ok(meterFill, 'expected the attack meter fill rectangle');
    assert.ok(Math.abs(meterFill[3] - 23) < 0.01,
      'half the actual wind-up time must show a half-full meter');
  }
});

test('SS knife has a distinct 0.18-second tell and does not hit early', () => {
  let damage = 0;
  const runtime = createEnemyAttackRuntime({
    hurt: () => { damage += 1; }, addParticles: () => {}, tone: () => {}, sweepTone: () => {}, sfxTesla: () => {},
    launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false,
    playerBox: () => ({ x: 20, y: GROUND - 82, w: 42, h: 82 })
  });
  const enemy = { type: 8, x: 0, y: GROUND, w: 62, alerted: true, stun: 0, knifeCooldown: 0, knifeWindup: 0 };
  const state = {};
  const visualFx = [];
  const args = { sameLevel: true, hidden: false, dx: 60,
    player: { x: 20, y: GROUND, w: 42 }, damageCooldown: 0, state, visualFx };
  runtime.updateSSKnife(enemy, { ...args, dt: 0.17 });
  assert.equal(damage, 0);
  assert.ok(enemy.knifeWindup > 0 && enemy.knifeWindup < SS_ATTACK_WINDUP.knife);
  runtime.updateSSKnife(enemy, { ...args, dt: 0.02 });
  assert.equal(damage, 1);
  assert.ok(visualFx.some(effect => effect.kind === 'knifeArc'));

  const { ctx, calls } = canvasSpy();
  const renderer = createEnemyRenderer({ ctx, game: makeGame(), enemyTypes });
  renderer.drawSoldier({ type: 8, x: 100, y: GROUND, w: 69, h: 91, aim: 0, knifeWindup: 0.09,
    ssSuppressing: false, stun: 0, dead: false, hit: 0, runPhase: 0, walkBlend: 0, ssSignalPulse: 0 });
  assert.ok(calls.some(([name, text]) => name === 'fillText' && text === 'SS-KNIFE'));
});

test('Castlevania-inspired step spawns as Wolfenstein masonry and is a valid elevated landing surface', () => {
  assert.deepEqual(getObstacleDimensions('gothic_step'), [146, 28]);
  const game = makeGame();
  const spawner = createEnvironmentSpawnSystem({
    game, width: 1280, ground: GROUND, random: () => 0.5,
    rand: (a, b) => (a + b) / 2,
    getObstacleDimensions,
    createVerticalCover,
    spawnEnemy: () => null,
    chooseEnemyType: () => 0
  });
  assert.equal(spawner.spawnObstacle(90, 'gothic_step'), true);
  const platform = game.obstacles.find(obstacle => obstacle.type === 'gothic_step');
  assert.ok(platform);
  assert.equal(platform.platformY, GROUND - 154);
  const cache = game.pickups.find(pickup => pickup.platformId === platform.id);
  assert.ok(cache, 'the upper platform must carry its own collectible cache');
  assert.equal(cache.kind, 'ammo', 'a deterministic common-roll cache should contain ammunition');
  assert.equal(cache.y, platform.platformY - 34);

  const player = { x: platform.x + 42, y: platform.platformY - 25, w: 42, h: 82,
    vy: 3, onGround: false, floorIndex: 0, verticalPlatformId: null,
    climbTargetY: null, stairBuildingId: null, bypassRouteId: null };
  game.player = player;
  const buildingUpdate = createBuildingUpdateSystem({
    game, ground: GROUND, playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (ground, floor) => ground - floor * 193,
    updateStairTraversal: () => {}, addParticles: () => {}
  });
  const previousPlayerY = player.y;
  player.y = platform.platformY + 4;
  buildingUpdate.update({ dt: 1 / 60, scroll: 0, previousPlayerY });
  assert.equal(player.y, platform.platformY);
  assert.equal(player.vy, 0);
  assert.equal(player.onGround, true);
  assert.equal(player.floorIndex, 1);

  const { ctx, calls } = canvasSpy();
  const renderer = createEnvironmentRenderer({ ctx, game, width: 1280, height: 720, ground: GROUND });
  renderer.drawObstacle(platform);
  assert.ok(calls.some(([name]) => name === 'strokeRect'), 'the platform should have a reinforced, visibly drawn top');
  assert.equal(calls.filter(([name]) => name === 'save').length,
    calls.filter(([name]) => name === 'restore').length);

  const autoGame = makeGame();
  autoGame.distance = 700;
  const autoSpawner = createEnvironmentSpawnSystem({
    game: autoGame, width: 1280, ground: GROUND, random: (() => { const rolls = [.13, .13, .13, .03]; return () => rolls.shift() ?? .5; })(),
    rand: (a, b) => (a + b) / 2,
    getObstacleDimensions, createVerticalCover,
    spawnEnemy: () => null, chooseEnemyType: () => 0
  });
  assert.equal(autoSpawner.spawnObstacle(90), true);
  const autoStep = autoGame.obstacles.find(obstacle => obstacle.type === 'gothic_step');
  assert.ok(autoStep, 'the step must also enter the procedural spawn pool after 650 m');
  assert.ok(autoGame.obstacles.some(obstacle => obstacle.type === 'bypass_route' && obstacle.linkedType === 'gothic_step'),
    'the deterministic rare route roll should add a connected sloped bypass');
  assert.ok(autoGame.pickups.some(pickup => pickup.platformId === autoStep.id && pickup.kind === 'gold_black_sun'),
    'upper route caches can expose a rare Black Sun relic');
});

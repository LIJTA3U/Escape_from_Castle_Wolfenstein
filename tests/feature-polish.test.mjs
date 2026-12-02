import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyEnemyHit, getEnemyHitboxes } from '../js/modules/combat/combat-hitboxes.js';
import { createStairTravel, advanceLadderTraversal } from '../js/modules/player/player-controller.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { isPlayerInsideEnemyBuilding, updateEnemyOffscreenLifecycle } from '../js/modules/enemies/enemy-lifecycle.js';
import { getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const GROUND = 590;
function canvasRecorder() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([String(key), ...args]);
    },
    set() { return true; }
  });
  return { ctx, calls };
}

test('light and heavy turret critical zones follow the tiny sensor above the barrels', () => {
  for (const type of [5, 6]) {
    const heavy = type === 6;
    const enemy = { type, x: 310, y: GROUND, w: heavy ? 118 : 100, h: heavy ? 110 : 92,
      turretAimAngle: 0, turretBob: 0, turretRecoil: 0 };
    for (const angle of [-.42, -.2, 0, .23, .42]) {
      enemy.turretAimAngle = angle;
      enemy.turretBob = Math.sin(angle * 10) * .8;
      enemy.turretRecoil = angle > .2 ? .15 : 0;
      const sensorOffset = heavy ? 49 : 31;
      const pivotY = enemy.y - (heavy ? 58 : 51);
      const sensor = { x: enemy.x + enemy.w * .5 + Math.sin(angle) * sensorOffset - 2,
        y: pivotY - Math.cos(angle) * sensorOffset + enemy.turretBob + enemy.turretRecoil * (heavy ? 11 : 8) - 2,
        w: 4, h: 4 };
      assert.equal(classifyEnemyHit(sensor, enemy), 'head', `type ${type} sensor at angle ${angle} is a headshot`);
      const head = getEnemyHitboxes(enemy).head;
      assert.ok(head.w <= 14 && head.h <= 14, 'critical sensor area stays compact');
    }
    const barrel = { x: enemy.x + enemy.w * .5 - 30 - 2, y: enemy.y - 66, w: 4, h: 4 };
    assert.equal(classifyEnemyHit(barrel, enemy), 'body', 'gun barrels are ordinary body hits, never critical hits');
  }
});

test('stair traversal refuses off-screen geometry and ladder movement stays inside viewport', () => {
  const player = { x: 560, y: 480, w: 44, h: 80, floorIndex: 1, onGround: true, vy: 0 };
  const building = { id: 9, x: 400, stairStart: 330, stairEnd: 420, floorYs: [GROUND, 480] };
  const travel = createStairTravel(player, building, GROUND, 1.05, 640, 12);
  assert.equal(travel, null, 'a route whose landing is outside the viewport must not be clamped onto fake geometry');
  assert.ok(player.x >= 12 && player.x + player.w <= 628, 'the player remains at the visible position');

  const ladderPlayer = { x: 900, w: 44, y: 470, floorIndex: 1, climbTargetY: GROUND,
    climbStartY: 470, climbBuildingId: 9, onGround: false, vy: 0 };
  advanceLadderTraversal(ladderPlayer, .1, 260, GROUND, 640, 12);
  assert.ok(ladderPlayer.x >= 12 && ladderPlayer.x + ladderPlayer.w <= 628);
});

test('building ladder attachment clamps against the visible viewport', () => {
  const building = { id: 3, x: -500, w: 620, ladderOffset: 610, floorYs: [GROUND, 470], doors: [] };
  const player = { x: -20, y: 470, w: 44, h: 80, climbTargetY: GROUND,
    climbBuildingId: 3, floorIndex: 1, onGround: false, vy: 0 };
  const game = { player, buildings: [building], obstacles: [], worldSpeed: 0, notice: '' };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 640, margin: 12,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (ground, floor) => floor ? 470 : ground, updateStairTraversal: () => {} });
  update.update({ dt: .016, scroll: 0, previousPlayerY: player.y });
  assert.ok(player.x >= 12 && player.x + player.w <= 628);
});

test('offscreen enemies remain while the player is in their room and receive a fair exit grace period', () => {
  const building = { id: 14, x: -240, w: 600, floorYs: [GROUND, 465] };
  const enemy = { type: 0, buildingId: 14, x: -180, y: GROUND, floorY: GROUND, w: 62, h: 91 };
  const player = { x: 80, y: GROUND, w: 42, floorIndex: 0 };
  const pb = { x: player.x, y: player.y - 80, w: player.w, h: 80 };
  assert.equal(isPlayerInsideEnemyBuilding(enemy, player, pb, [building], GROUND), true);
  assert.equal(updateEnemyOffscreenLifecycle(enemy, { dt: 1, playerInsideHome: true }), false);
  assert.equal(enemy.offscreenTime, 0);
  player.x = 500; // left the room
  const outsidePb = { ...pb, x: player.x };
  assert.equal(isPlayerInsideEnemyBuilding(enemy, player, outsidePb, [building], GROUND), false);
  for (let i = 0; i < 100; i++) assert.equal(updateEnemyOffscreenLifecycle(enemy, { dt: .05 }), false);
  assert.equal(updateEnemyOffscreenLifecycle(enemy, { dt: .81 }), true);
  const worldEnemy = { x: -140, w: 50 };
  assert.equal(updateEnemyOffscreenLifecycle(worldEnemy, { dt: 2.9 }), false);
  assert.equal(updateEnemyOffscreenLifecycle(worldEnemy, { dt: .31 }), true);
});

test('shell crater is a registered ground obstacle and can be selected by environment generation', async () => {
  assert.deepEqual(getObstacleDimensions('shell_crater'), [112, 32]);
  const game = { distance: 700, obstacles: [], covers: [], buildings: [], pickups: [], unlocked: [true] };
  const spawn = createEnvironmentSpawnSystem({ game, width: 640, ground: GROUND, random: () => .5,
    rand: (a, b) => (a + b) / 2, getObstacleDimensions, createVerticalCover: () => null,
    spawnEnemy: () => null, chooseEnemyType: () => 0 });
  assert.equal(spawn.spawnObstacle(90, 'shell_crater'), true);
  assert.equal(game.obstacles[0].type, 'shell_crater');
  const { createEnvironmentRenderer } = await import('../js/modules/world/environment-renderer.js');
  const recorder = canvasRecorder();
  const renderGame = { player: {}, enemies: [], covers: [], obstacles: game.obstacles, pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnvironmentRenderer({ ctx: recorder.ctx, game: renderGame });
  renderer.drawObstacle(game.obstacles[0]);
  assert.ok(recorder.calls.filter(([name]) => name === 'ellipse').length >= 2);
  assert.ok(recorder.calls.some(([name]) => name === 'stroke'));
});

test('Wehrmacht infantry, assault and scout render visibly different weapon silhouettes', async () => {
  const { createEnemyRenderer } = await import('../js/modules/enemies/rendering/enemy-renderer.js');
  const signatures = [];
  for (const type of [0, 1, 2]) {
    const recorder = canvasRecorder();
    const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
      hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
      weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
      spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
    const renderer = createEnemyRenderer({ ctx: recorder.ctx, game, enemyTypes });
    renderer.drawSoldier({ type, x: 100, y: GROUND, w: 62, h: 91, runPhase: .3, walkBlend: 1,
      aim: 0, stun: 0, hit: 0, fireCooldown: 1, knifeSwing: 0 });
    signatures.push(recorder.calls.filter(([name]) => ['fillRect', 'roundRect', 'moveTo', 'lineTo', 'arc'].includes(name))
      .map(call => JSON.stringify(call)).join('|'));
  }
  assert.equal(new Set(signatures).size, 3, 'Kar98k, MP40 and scoped G43 must not share one generic weapon drawing');
});

test('Ubermutant uses a redesigned human face and swept-back hair while atmosphere FX remain layered', async () => {
  const { drawUberMutantSprite } = await import('../js/modules/enemies/rendering/uber-mutant-renderer.js');
  const face = canvasRecorder();
  drawUberMutantSprite(face.ctx, { x: 100, y: GROUND, runPhase: 1 }, 1.2);
  assert.ok(face.calls.filter(([name]) => name === 'lineTo').length > 20);
  assert.ok(face.calls.filter(([name]) => name === 'arc').length >= 10);
  assert.ok(face.calls.some(([name, x, y]) => name === 'lineTo'
    && x === 170 && y === GROUND - 211), 'the swept-back hair must form a prominent silhouette above the forehead');
  assert.ok(face.calls.some(([name, x, y, w, h]) => name === 'fillRect'
    && x === 133 && y === GROUND - 183 && w === 51 && h === 43), 'the face must be a broad, square, pale human shape');

  const { createEffectsRenderer } = await import('../js/modules/rendering/effects-renderer.js');
  const atmosphere = canvasRecorder();
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 1, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEffectsRenderer({ ctx: atmosphere.ctx, game });
  renderer.drawAtmosphereFx();
  assert.ok(atmosphere.calls.filter(([name]) => name === 'stroke').length >= 3, 'layered ground haze should be stroked');
  assert.ok(atmosphere.calls.filter(([name]) => name === 'fillRect').length >= 40, 'ash and embers should remain animated');
});

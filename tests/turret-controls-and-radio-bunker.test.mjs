import test from 'node:test';
import assert from 'node:assert/strict';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createEnemyAttackProjectiles } from '../js/modules/enemies/enemy-attack-system.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { getEnemyHitboxes, classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createRandomSystem } from '../js/modules/core/random-system.js';

const GROUND = 590;

test('legacy robot slots are now stationary turret archetypes with scaled collision zones', () => {
  assert.equal(enemyTypes[5].kind, 'turret');
  assert.equal(enemyTypes[6].kind, 'turret');
  assert.match(enemyTypes[5].name, /турель/i);
  assert.match(enemyTypes[6].name, /турель/i);
  const game = { enemies: [], buildings: [], distance: 1000 };
  const spawn = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => 0.5, rand: (a, b) => (a + b) * 0.5 });
  const light = spawn.spawnEnemy(60, 5);
  const heavy = spawn.spawnEnemy(220, 6);
  assert.deepEqual([light.w, light.h], [100, 92]);
  assert.deepEqual([heavy.w, heavy.h], [118, 110]);
  assert.equal(light.turretCharge, 0);
  assert.equal(heavy.turretRecoil, 0);
  for (const enemy of [light, heavy]) {
    const zones = getEnemyHitboxes(enemy);
    assert.ok(zones.body && zones.head);
    const heavy = enemy.type === 6, offset = heavy ? 49 : 31;
    const sensor = { x: enemy.x + enemy.w * 0.5 - 3,
      y: enemy.y - (heavy ? 58 : 51) - offset - 3, w: 6, h: 6 };
    assert.equal(classifyEnemyHit(sensor, enemy), 'head', 'small sensor above the gun must match the critical hitbox');
  }
});

test('light turret preserves a three-bolt energy burst and heavy turret preserves one aimed beam', () => {
  const targetX = 420, targetY = 450;
  const light = createEnemyAttackProjectiles({ type: 5, x: 100, y: GROUND, w: 100, floorY: GROUND },
    targetX, GROUND, () => 0.5, targetY);
  assert.equal(light.projectiles.length, 3);
  assert.ok(light.projectiles.every(projectile => projectile.type === 'energy'));
  assert.ok(light.projectiles.every(projectile => projectile.vx > 0 && projectile.vy < 0));
  assert.ok(new Set(light.projectiles.map(projectile => Math.atan2(projectile.vy, projectile.vx).toFixed(3))).size > 1);

  const heavy = createEnemyAttackProjectiles({ type: 6, x: 100, y: GROUND, w: 118, floorY: GROUND },
    targetX, GROUND, () => 0.5, targetY);
  assert.equal(heavy.projectiles.length, 1);
  assert.equal(heavy.projectiles[0].type, 'beam');
  assert.ok(heavy.projectiles[0].vx > 0 && heavy.projectiles[0].vy < 0);
});

test('heavy turret winds up its original beam attack and animates its charge before firing', () => {
  const launches = [];
  const runtime = createEnemyAttackRuntime({
    hurt: () => {}, addParticles: () => {}, tone: () => {}, sweepTone: () => {}, sfxTesla: () => {},
    launchEnemyAttack: enemy => launches.push(enemy.type),
    segmentBlockedByWorld: () => false,
    playerBox: () => ({ x: 400, y: 450, w: 40, h: 80 })
  });
  const enemy = { type: 6, attackPending: true, attackTimer: 0.58, turretCharge: 0, fireCooldown: 0, aim: 0 };
  runtime.updateRanged(enemy, { dt: 0.29, visible: true, dx: 300, enemyType: enemyTypes[6] });
  assert.ok(enemy.turretCharge > 0.45 && enemy.turretCharge < 0.55);
  assert.equal(launches.length, 0);
  runtime.updateRanged(enemy, { dt: 0.30, visible: true, dx: 300, enemyType: enemyTypes[6] });
  assert.deepEqual(launches, [6]);
  assert.equal(enemy.attackPending, false);
  assert.equal(enemy.turretCharge, 0);
});

test('radio bunker is a single-storey variant with the same three-enemy mutant-led garrison rules as the field post', () => {
  const rng = createRandomSystem({ seed: 0xB00C });
  const game = { distance: 800, buildingSerial: 1, buildings: [], enemies: [], pickups: [], notice: '' };
  const enemySpawn = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: rng.next, rand: rng.range });
  const population = createBuildingPopulationSystem({ game, random: rng.next, rand: rng.range,
    createBuildingBlueprint, chooseBuildingType: () => 5, spawnEnemy: enemySpawn.spawnEnemy });
  const building = population.spawnBuilding();
  assert.equal(building.buildingType, 5);
  assert.equal(building.singleStorey, true);
  assert.equal(building.archetype, 'radio_bunker');
  assert.equal(building.remaining, 3);
  assert.equal(game.enemies.length, 3);
  assert.ok(game.enemies.some(enemy => [3, 4, 9, 13].includes(enemy.type)), 'at least one mutant guards the bunker');
  assert.ok(game.enemies.every(enemy => enemy.buildingId === building.id));
  assert.ok(game.pickups.some(item => item.kind === 'ammo'));
  assert.ok(game.pickups.some(item => ['gold', 'gold_idol', 'gold_watch', 'gold_reliquary', 'gold_crown', 'gold_black_sun'].includes(item.kind)));
});

test('turret renderer draws distinct mounted gun assemblies, optic cores and articulated barrels', async () => {
  const { createEnemyRenderer } = await import('../js/modules/enemies/rendering/enemy-renderer.js');
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([key, ...args]);
    },
    set() { return true; }
  });
  const enemies = [5, 6].map(type => ({ type, x: 100 + (type - 5) * 160, y: GROUND,
    w: type === 6 ? 118 : 100, h: type === 6 ? 110 : 92, turretFacing: type === 5 ? 1 : -1,
    turretAimAngle: -.22, turretCharge: type === 6 ? .7 : 0, turretRecoil: 0,
    turretShotFlash: 0, attackPhase: .4, attackPending: false, aim: 0, stun: 0, dead: false }));
  const game = { player: {}, enemies, covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [],
    weapons: [], weaponIndex: 0, gameClock: 1.2, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
  for (const enemy of enemies) renderer.drawSoldier(enemy);
  assert.ok(calls.some(([name]) => name === 'roundRect'));
  assert.ok(calls.filter(([name]) => name === 'arc').length >= 10);
  assert.ok(calls.some(([name]) => name === 'rotate'), 'aim angle is animated on the mounted barrel assembly');
  assert.ok(calls.some(([name]) => name === 'strokeRect'), 'armoured casing and details are drawn');
});

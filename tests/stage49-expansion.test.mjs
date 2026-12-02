import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint, validateBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createRandomSystem } from '../js/modules/core/random-system.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { chooseSnifferAttack } from '../js/modules/enemies/enemy-attack-system.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';

test('Castlevania signature props appear in gothic chapel, command crypt and Black Sun Keep layouts', () => {
  for (const type of [3, 4, 6]) {
    const building = createBuildingBlueprint(`gothic-${type}`, 1500, type, 590, () => .5);
    if (type === 6) assert.equal(building.floorYs.length, 3);
    assert.equal(validateBuildingBlueprint(building).valid, true);
    const decor = building.interiorLayout.decor.map(item => item.kind);
    for (const kind of ['gothic_organ', 'strasser_portrait', 'ornate_mirror']) {
      assert.ok(decor.includes(kind), `building ${type} is missing ${kind}`);
    }
  }
});

test('Black Sun Keep spawns seven defenders with exactly one light turret and one mutant', () => {
  const rng = createRandomSystem({ seed: 0x49C0 });
  const game = { distance: 1800, buildingSerial: 1, buildings: [], enemies: [], pickups: [], notice: '' };
  const enemySpawn = createEnemySpawnSystem({ game, enemyTypes, random: rng.next, rand: rng.range, width: 1280, ground: 590 });
  const population = createBuildingPopulationSystem({ game, random: rng.next, rand: rng.range,
    createBuildingBlueprint, chooseBuildingType: () => 6, spawnEnemy: enemySpawn.spawnEnemy });
  const building = population.spawnBuilding();
  assert.equal(building.remaining, 7);
  assert.equal(game.enemies.length, 7);
  assert.equal(game.enemies.filter(enemy => enemy.type === 5 || enemy.type === 6).length, 1);
  assert.equal(game.enemies.filter(enemy => enemy.type === 3 || enemy.type === 4).length, 1);
  assert.deepEqual([...new Set(game.enemies.map(enemy => enemy.floorIndex))].sort(), [0, 1, 2]);
});

test('Sniffer is a distinct fast melee archetype with two different claw attack selections', () => {
  assert.equal(chooseSnifferAttack(() => .1), 'rake');
  assert.equal(chooseSnifferAttack(() => .9), 'lungeClaw');
  const game = { distance: 1400, enemies: [], buildings: [], covers: [], obstacles: [] };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, random: () => .2, rand: (a,b) => (a+b)/2 });
  const sniffer = spawner.spawnEnemy(160, 13);
  assert.equal(sniffer.type, 13);
  assert.equal(sniffer.w, 98);
  assert.equal(sniffer.h, 136);
  assert.ok(sniffer.h > sniffer.w);
  assert.equal(sniffer.snifferState, 'sniff');
});

test('Sniffer melee attacks animate, deal damage and emit dedicated audiovisual events', () => {
  let damage = 0; const tones = []; const fx = [];
  const runtime = createEnemyAttackRuntime({
    hurt: () => { damage += 1; }, addParticles: () => {}, tone: (...args) => tones.push(args),
    sweepTone: () => {}, sfxTesla: () => {}, launchEnemyAttack: () => {},
    segmentBlockedByWorld: () => false, playerBox: () => ({x:100,y:510,w:42,h:80}), random: () => .9
  });
  const enemy = { type: 13, x: 130, y: 590, w: 98, h: 136, floorY: 590, hp: 4, stun: 0,
    sniffCooldown: 0, sniffRecover: 0, sniffWindup: 0, sniffPhase: 0, sniffFacing: -1,
    snifferState: 'stalk', dynamiteVariant: false };
  const player = { x: 100, y: 590, w: 42, h: 80 };
  runtime.updateSniffer(enemy, { dt: .01, player, hidden: false, sameLevel: true, damageCooldown: 0,
    state: { notice: '' }, visualFx: fx });
  assert.equal(enemy.sniffVariant, 'lungeClaw');
  assert.equal(enemy.snifferState, 'windup');
  assert.ok(fx.some(item => item.kind === 'snifferTell'));
  runtime.updateSniffer(enemy, { dt: .80, player, hidden: false, sameLevel: true, damageCooldown: 0,
    state: { notice: '' }, visualFx: fx });
  assert.equal(damage, 0, 'the Sniffer must not strike before its full 0.82-second lunge tell');
  runtime.updateSniffer(enemy, { dt: .03, player, hidden: false, sameLevel: true, damageCooldown: 0,
    state: { notice: '' }, visualFx: fx });
  assert.equal(damage, 1);
  assert.ok(fx.some(item => item.kind === 'snifferSlash'));
  assert.ok(tones.length >= 2);
});



test('Hunter melee variants render four different arm and swing poses', () => {
  const signatures = [];
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 1.3, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const durations = { powerPunch: .46, leftSwipe: .30, rightSwipe: .30, doubleClaw: .39 };
  for (const variant of Object.keys(durations)) {
    const calls = [];
    const ctx = new Proxy({}, {
      get(_target, key) {
        if (typeof key === 'symbol') return undefined;
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return (...args) => { calls.push([String(key), ...args]); return { addColorStop: (...stop) => calls.push(['addColorStop', ...stop]) }; };
        return (...args) => calls.push([String(key), ...args]);
      },
      set() { return true; }
    });
    const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
    renderer.drawSoldier({ type: 4, x: 100, y: 590, w: 80, h: 105, hit: 0, stun: 0,
      meleeVariant: variant, meleeWindup: durations[variant] * .5, meleeRecover: 0, attackPhase: 0 });
    signatures.push(calls.filter(([name]) => ['moveTo', 'lineTo', 'arc', 'stroke', 'setLineDash'].includes(name))
      .map(call => JSON.stringify(call)).join('|'));
  }
  assert.equal(new Set(signatures).size, 4);
});

test('Sniffer renderer changes its pose between stalking and claw wind-up and shows the dynamite pack', () => {
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 1.1, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const draw = snifferState => {
    const calls = [];
    const ctx = new Proxy({}, {
      get(_target, key) {
        if (typeof key === 'symbol') return undefined;
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return (...args) => { calls.push([String(key), ...args]); return { addColorStop: (...stop) => calls.push(['addColorStop', ...stop]) }; };
        return (...args) => calls.push([String(key), ...args]);
      },
      set() { return true; }
    });
    const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
    renderer.drawSoldier({ type: 13, x: 130, y: 590, w: 98, h: 136, floorY: 590, hit: 0, stun: 0,
      sniffPhase: .8, sniffFacing: -1, snifferState, sniffVariant: 'lungeClaw',
      dynamiteVariant: true, dynamiteFusing: snifferState === 'windup' });
    return calls;
  };
  const stalking = draw('stalk');
  const windup = draw('windup');
  assert.notDeepEqual(stalking, windup);
  assert.ok(windup.some(([name]) => name === 'arc'), 'wind-up draws the claw arc and fuse flare');
  assert.ok(windup.some(([name]) => name === 'fillRect'), 'the dynamite harness is drawn');
});

test('a dynamite Sniffer death triggers its dedicated blast callback once', () => {
  const game = { score: 0, pickups: [], visualFx: [], flash: 0, notice: '' };
  let blasts = 0;
  const rewards = createEnemyRewardSystem({ game, enemyTypes, random: () => .99,
    rand: (a, b) => (a + b) / 2, onDynamiteDeath: () => { blasts += 1; } });
  const sniffer = { type: 13, x: 140, y: 590, w: 66, h: 94, floorY: 590, dynamiteVariant: true };
  assert.equal(rewards.awardDeathRewards(sniffer), true);
  assert.equal(blasts, 1);
  assert.equal(sniffer.dynamiteExplosionProcessed, true);
});

test('golden crown pickup awards its full distinct value', () => {
  const game = { player: { hp: 3, maxHp: 3, grenades: 0 }, pickups: [{ x: 100, y: 100, w: 30, h: 30,
    kind: 'gold_crown', value: 980, bob: 0 }], weapons: [], unlocked: [], weaponIndex: 0, score: 0, notice: '' };
  const pickups = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup: () => ({ added: 0 }),
    collectWeaponPickup: () => false, playGoldSound: () => {}, addParticles: () => {}, tone: () => {} });
  pickups.update({ dt: .016, playerBox: { x: 100, y: 100, w: 42, h: 80 } });
  assert.equal(game.score, 980);
  assert.match(game.notice, /ЗОЛОТАЯ КОРОНА/);
  assert.equal(game.pickups.length, 0);
});

test('Wolfenstein fortress lift has a larger moving platform hitbox than the standard lift', () => {
  assert.deepEqual(getObstacleDimensions('fortress_lift'), [156, 30]);
  assert.ok(getObstacleDimensions('fortress_lift')[0] > getObstacleDimensions('vertical_platform')[0]);
});

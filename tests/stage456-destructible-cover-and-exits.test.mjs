import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCoverDestructionSystem, COVER_MATERIALS } from '../js/modules/world/cover-destruction.js';
import { createEnemyBuildingExitQueue } from '../js/modules/enemies/enemy-building-exit-queue.js';
import { createEnemyFlankPlanner } from '../js/modules/enemies/enemy-flank-planner.js';
import { createEnemyCoverMeleeController } from '../js/modules/enemies/enemy-cover-melee-controller.js';
import { createRangedAttackController } from '../js/modules/enemies/attack-controllers/ranged-attack-controller.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { segmentBlockedByCover } from '../js/modules/world/cover-system.js';

const GROUND = 590;
const quiet = () => {};

function coverAt(x = 300, material = 'wood') {
  const profile = COVER_MATERIALS[material];
  return { x, y: GROUND, w: 100, h: 90, high: true, material,
    blocksActors: true, blocksProjectiles: true, blocksSight: true,
    hp: profile.hp, maxHp: profile.hp };
}

test('wood withstands at least five direct hits and all material profiles keep five or more HP', () => {
  for (const [material, profile] of Object.entries(COVER_MATERIALS)) {
    assert.ok(profile.hp >= 5, `${material} durability must be at least five`);
  }
  const wood = coverAt();
  const game = { covers: [wood], obstacles: [wood], visualFx: [], shake: 0, notice: '' };
  const destruction = createCoverDestructionSystem({ game, addParticles: quiet, tone: quiet });
  assert.equal(wood.maxHp, 7);
  for (let hit = 0; hit < 6; hit += 1) {
    assert.equal(destruction.damageCover(wood, 1).destroyed, false);
    assert.equal(wood.hp, 6 - hit);
  }
  assert.equal(destruction.damageCover(wood, 1).destroyed, true);
  assert.equal(game.covers.includes(wood), false);
  assert.equal(game.obstacles.includes(wood), false);
});

test('material durability is initialized by cover class and blast damage respects floor and radius', () => {
  const concrete = { x: 500, y: GROUND, w: 100, h: 90, high: true };
  const stone = { x: 700, y: GROUND - 150, w: 60, h: 160, material: 'stone', floorY: GROUND - 150 };
  const game = { covers: [concrete, stone], obstacles: [], visualFx: [], shake: 0, notice: '' };
  const destruction = createCoverDestructionSystem({ game, ground: GROUND, addParticles: quiet, tone: quiet });
  assert.equal(concrete.material, 'concrete');
  assert.equal(concrete.maxHp, 16);
  assert.equal(stone.maxHp, 18);
  const results = destruction.damageCoversInBlast({ x: 520, y: GROUND - 40 }, 90,
    { damage: 6, floorY: GROUND, maxFloorDelta: 58 });
  assert.equal(results.length, 1);
  assert.ok(concrete.hp < concrete.maxHp);
  assert.equal(stone.hp, stone.maxHp, 'upper-floor cover must not take ground-floor blast damage');
});

test('flank planner abandons a newly unnecessary detour without changing the enemy world position', () => {
  const planner = createEnemyFlankPlanner({ ground: GROUND, isWorldBlocked: () => false });
  const cover = coverAt(400, 'concrete');
  const enemy = { type: 0, x: 280, y: GROUND, floorY: GROUND, w: 60, h: 90, walkBlend: 0 };
  const player = { x: 420, y: GROUND, w: 42, h: 86, crouch: true };
  const first = planner.update(enemy, { dt: .1, player, covers: [cover], obstacles: [], sameLevel: true });
  assert.equal(first, true);
  assert.ok(enemy.flankPlan);
  const beforeAbortX = enemy.x;
  player.x = 620;
  const continued = planner.update(enemy, { dt: .1, player, covers: [cover], obstacles: [], sameLevel: true });
  assert.equal(continued, false);
  assert.equal(enemy.x, beforeAbortX, 'aborting a flank must not snap the enemy near the player');
  assert.equal(enemy.flankPlan, null);
});

test('ranged enemy holds position and fires instead of flanking when its muzzle has a clear shot', () => {
  const cover = coverAt(400, 'concrete');
  const enemy = { type: 0, x: 280, y: GROUND, floorY: GROUND, w: 60, h: 90, walkBlend: 0 };
  const player = { x: 420, y: GROUND, w: 42, h: 86, crouch: true };
  const planner = createEnemyFlankPlanner({ ground: GROUND, isWorldBlocked: () => true });
  const active = planner.update(enemy, { dt: .1, player, covers: [cover], obstacles: [], sameLevel: true,
    canShootDirect: () => true });
  assert.equal(active, false);
  assert.equal(enemy.flankPlan, undefined, 'clear projectile line wins over a body-only obstruction');
});

test('building exit queue serializes a doorway and applies a global local-player pressure cap', () => {
  const building = { id: 8, x: 1000, w: 700 };
  const door = { floor: 0, x: 650, outer: true };
  const player = { x: 200, y: GROUND, w: 42 };
  const first = { x: 1500, y: GROUND, floorY: GROUND, w: 60, buildingId: 8 };
  const second = { x: 1500, y: GROUND, floorY: GROUND, w: 60, buildingId: 8 };
  const game = { player, enemies: [first, second], gameClock: 0 };
  const queue = createEnemyBuildingExitQueue({ game, maxNearExit: 2, maxNearPlayer: 4, playerPressureRadius: 640 });
  assert.equal(queue.canRelease(first, building, door, 1), true);
  first.buildingId = null; // navigation clears this after the queue grants the exit
  assert.equal(queue.canRelease(second, building, door, 1), false, 'the second actor waits behind the first');
  assert.ok(Number.isInteger(second.buildingExitQueueSlot));

  // Actors from other doors/buildings also contribute to the local player budget.
  const nearby = Array.from({ length: 4 }, (_, index) => ({
    x: player.x + 55 + index * 6, y: GROUND, w: 60, floorY: GROUND, buildingId: null, dead: false
  }));
  game.enemies.push(...nearby);
  game.gameClock = 5;
  assert.equal(queue.canRelease(second, building, door, 1), false, 'four active nearby hostiles hold the exit queue');
  game.enemies.pop();
  game.gameClock = 6;
  assert.equal(queue.canRelease(second, building, door, 1), true, 'the next garrison member may leave once local pressure drops');
  assert.equal(second.buildingExitSourceId, building.id);
});

test('Hunter and Sniffer melee against cover use 1.25x wind-up and recovery times', () => {
  for (const [type, baseWindup, baseCooldown] of [[4, .46, 1.55], [13, .34, 1.3]]) {
    const cover = coverAt(300);
    const player = { x: 330, y: GROUND, w: 42, h: 86, crouch: true };
    const enemy = { type, x: 230, y: GROUND, floorY: GROUND, w: 60, h: 90, alerted: true,
      stun: 0, coverMeleeWindup: 0, coverMeleeCooldown: 0 };
    const hits = [];
    const controller = createEnemyCoverMeleeController({
      ground: GROUND, damageCover: (target, amount) => { hits.push({ target, amount }); return { destroyed: false }; },
      addParticles: quiet, tone: quiet
    });
    const state = { notice: '' };
    assert.equal(controller.update(enemy, { dt: .01, player, covers: [cover], sameLevel: true, hasVisualKnowledge: true, state }), true);
    assert.ok(Math.abs(enemy.coverMeleeWindup - baseWindup * 1.25) < 1e-9);
    controller.update(enemy, { dt: baseWindup * 1.25, player, covers: [cover], sameLevel: true, hasVisualKnowledge: true, state });
    assert.equal(hits.length, 1);
    assert.ok(Math.abs(enemy.coverMeleeCooldown - baseCooldown * 1.25) < 1e-9);
  }
});

test('ranged attackers take 1.25x longer to start and repeat a cover attack', () => {
  let shots = 0;
  const updateRanged = createRangedAttackController({ launchEnemyAttack: () => { shots += 1; } });
  const enemy = { type: 1, x: 0, w: 60, stun: 0, aim: 0, fireCooldown: 0, attackPending: false };
  const enemyType = { fire: 1 };
  updateRanged(enemy, { dt: 1.24, visible: true, dx: -350, attackCover: true, enemyType });
  assert.equal(shots, 0);
  updateRanged(enemy, { dt: .02, visible: true, dx: -350, attackCover: true, enemyType });
  assert.equal(shots, 1);
  assert.equal(enemy.fireCooldown, 1.25);
});

function makeProjectileSystem({ ownerType, bulletType = 'bullet', targetCover }) {
  const cover = targetCover || coverAt(50);
  const game = {
    player: { x: 1000, y: GROUND, w: 42, h: 86, crouch: false, invuln: 1 },
    covers: [cover], obstacles: [], enemyBullets: [], hazards: [], visualFx: [],
    damageCooldown: 0, shake: 0, flash: 0, notice: ''
  };
  const destruction = createCoverDestructionSystem({ game, ground: GROUND, addParticles: quiet, tone: quiet });
  const bullet = bulletType === 'ssATGrenade'
    ? { type: bulletType, x: 80, y: GROUND - 30, vx: 0, vy: 0, fuse: 0, life: 4,
        floorY: GROUND, targetX: 100, targetY: GROUND - 8, targetCover: cover, ownerType: 8 }
    : { type: bulletType, x: 0, y: GROUND - 40, vx: 1000, vy: 0, life: 2,
        floorY: GROUND, r: 3, ownerType };
  game.enemyBullets.push(bullet);
  const system = createEnemyProjectileSystem({
    game, ground: GROUND, width: 1280, height: 720,
    getPlayerBox: () => ({ x: 1000, y: GROUND - 86, w: 42, h: 86 }),
    getPlayerFloor: () => GROUND,
    rectHit: () => false,
    advanceProjectile: (item, dt) => { item.x += item.vx * dt; item.y += item.vy * dt; item.life -= dt; },
    segmentBlockedByWorld: () => false,
    segmentBlockedByCover: (...args) => segmentBlockedByCover(...args),
    segmentBlockedByClosedDoor: () => false,
    hurt: quiet, addParticles: quiet, tone: quiet, applyBlast: quiet,
    visualRandom: () => 1,
    damageCover: destruction.damageCover,
    damageCoversInBlast: destruction.damageCoversInBlast,
    findCoverOnSegment: destruction.findCoverOnSegment,
    destroyCover: destruction.destroyCover
  });
  return { system, game, cover };
}

test('ordinary enemy bullets damage cover; dog, SS rifle and Geist projectiles cannot', () => {
  for (const ownerType of [0, 7, 8, 10]) {
    const { system, cover } = makeProjectileSystem({ ownerType });
    const before = cover.hp;
    system.update(.1);
    assert.equal(cover.hp, ownerType === 0 ? before - 1 : before, `owner type ${ownerType}`);
  }
});

test('SS cover grenade destroys its marked cover outright', () => {
  const { system, game, cover } = makeProjectileSystem({ bulletType: 'ssATGrenade' });
  system.update(.01);
  assert.equal(game.covers.includes(cover), false);
  assert.equal(cover.dead, true);
});

test('player cover model renders material damage and an integrity indicator', async () => {
  const source = await readFile(new URL('../js/modules/world/environment-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /Damage becomes visible on the actual material as integrity falls/);
  assert.match(source, /const barW=Math.max\(30,Math.min\(c.w-12,76\)\)/);
  assert.match(source, /if\(c.hitFlash>0\)/);
});

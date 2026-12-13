import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createEnvironmentUpdateSystem } from '../js/modules/world/environment-update-system.js';
import { createEnvironmentCollisionSystem } from '../js/modules/world/environment-collision-system.js';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function createAttackRuntime(overrides = {}) {
  const events = { hurt: 0, particles: [], tones: [], shots: [], sweeps: [], tesla: 0 };
  const runtime = createEnemyAttackRuntime({
    hurt: () => events.hurt++,
    addParticles: (...args) => events.particles.push(args),
    tone: (...args) => events.tones.push(args),
    sweepTone: (...args) => events.sweeps.push(args),
    sfxTesla: () => events.tesla++,
    launchEnemyAttack: enemy => events.shots.push(enemy.type),
    segmentBlockedByWorld: () => false,
    playerBox: () => ({ x: 100, y: 500, w: 42, h: 58 }),
    random: () => 0.25,
    ...overrides
  });
  return { runtime, events };
}

test('building update owns world scroll, door blocking and stair traversal in one phase', () => {
  const player = { x: 100, y: 590, w: 42, floorIndex: 0, climbTargetY: null,
    climbBuildingId: null, stairBuildingId: null, bypassRouteId: null, onGround: true, vy: 0 };
  const building = { id: 'b1', x: 100, w: 500, doors: [{ x: 80, floor: 0, open: false }],
    floorYs: [590, 400], ladderOffset: 130 };
  const game = { player, buildings: [building], obstacles: [], worldSpeed: 12, notice: '' };
  let stairUpdates = 0;
  const system = createBuildingUpdateSystem({
    game,
    ground: 590,
    playerBox: () => ({ x: 120, y: 530, w: 42, h: 58 }),
    getBuildingFloorY: (ground, floor) => ground - floor * 190,
    updateStairTraversal: dt => { assert.equal(dt, .02); stairUpdates++; },
    addParticles: () => {}
  });
  system.update({ dt: .02, scroll: 10, previousPlayerY: 590 });
  assert.equal(building.x, 100, 'closed entry prevents the building from scrolling through the player');
  assert.equal(game.worldSpeed, 0);
  assert.equal(game.notice, 'ДВЕРЬ ЗАКРЫТА · НАЖМИ E');
  assert.equal(stairUpdates, 1);
});

test('environment update animates, scans and compacts live collections without replacing them', () => {
  const covers = [{ x: -50, w: 10 }, { x: 20, w: 10 }, { x: -2000, w: 10 }];
  const obstacles = [{ x: 5, w: 10, dead: true }, { x: 40, w: 10, dead: false },
    { x: 200, w: 10, dead: false }];
  const pickups = [{ x: -50, w: 10 }, { x: 10, w: 10 }, { x: -2000, w: 10 }];
  const hazards = [{ x: 5, life: 1 }];
  const buildings = [{ x: 200, w: 100 }];
  const game = { covers, obstacles, pickups, hazards, buildings, gameClock: 4 };
  let animated = 0, scanned = 0;
  const system = createEnvironmentUpdateSystem({
    game,
    worldSpawnSystem: { updateObstacleAnimation(dt, current) { animated++; assert.equal(dt, .1); assert.equal(current, obstacles); } },
    scanSearchlights(args) { scanned++; assert.equal(args.clock, 4); },
    getPlayerTarget: () => ({ x: 1, y: 2 }), getSearchlightPose: () => ({}),
    pointInSearchlight: () => false, isWorldBlocked: () => false, width: 1280
  });
  system.update({ dt: .1, scroll: 10 });
  assert.equal(animated, 1);
  assert.equal(scanned, 1);
  assert.equal(game.covers, covers);
  assert.equal(game.obstacles, obstacles);
  assert.equal(game.pickups, pickups);
  assert.equal(game.hazards, hazards);
  assert.equal(game.buildings, buildings);
  assert.deepEqual(covers, [{ x: -60, w: 10 }, { x: 10, w: 10 }]);
  assert.deepEqual(obstacles, [{ x: 30, w: 10, dead: false }, { x: 190, w: 10, dead: false }]);
  assert.deepEqual(pickups, [{ x: -60, w: 10 }, { x: 0, w: 10 }]);
  assert.deepEqual(hazards, [{ x: -5, life: 1 }]);
});

test('environment collision triggers a mine once and removes dead obstacles in place', () => {
  const player = { x: 10, y: 100, w: 30, floorIndex: 0, crouch: false };
  const mine = { type: 'mine', x: 10, y: 0, w: 30, h: 100, triggered: false, dead: false };
  const obstacle = { type: 'flame', x: 10, y: 0, w: 30, h: 100, active: false, dead: false };
  const obstacles = [mine, obstacle];
  const game = { player, obstacles, damageCooldown: 0, shake: 0 };
  let hurt = 0, particles = 0, tones = 0;
  const system = createEnvironmentCollisionSystem({
    game, ground: 100, rectHit: () => true, hurt: () => hurt++, detonateBarrel: () => {},
    addParticles: () => particles++, tone: () => tones++
  });
  const playerBox = { x: 10, y: 0, w: 30, h: 100 };
  system.update({ playerBox });
  system.update({ playerBox });
  assert.equal(hurt, 1, 'mine trigger damages once, while inactive flame causes no damage');
  assert.equal(particles, 1);
  assert.equal(tones, 1);
  assert.equal(game.obstacles, obstacles);
  assert.deepEqual(obstacles, [obstacle]);
});

test('enemy AI composes target selection, perception and navigation without mixing attacks', () => {
  const enemy = { type: 0, x: 300, y: 590, w: 40, floorY: 590, guardLookDir: -1, alerted: false, stun: 0,
    runPhase: 0, walkBlend: 0 };
  const player = { x: 100, y: 590, w: 42, floorIndex: 0 };
  const playerBox = { x: 100, y: 530, w: 42, h: 58 };
  const ai = createEnemyAISystem({ enemyTypes, hiddenBy: () => false });
  const result = ai.update(enemy, { dt: .1, player, playerBox, buildings: [] });
  assert.equal(result.sameLevel, true);
  assert.equal(result.visible, false, 'one brief glimpse enters suspicion before an attack is allowed');
  assert.equal(enemy.alerted, false);
  assert.equal(enemy.awarenessState, 'suspicion');
  assert.equal(enemy.lastKnownPlayer.x, 121);
  assert.ok(enemy.x <= 300, 'suspicious infantry can orient without immediately attacking');
});

test('enemy attack runtime preserves hunter wind-up, dog latch and delayed heavy-robot fire', () => {
  const { runtime, events } = createAttackRuntime();
  const state = { notice: '', meleeCooldown: 0 };
  const player = { x: 100, y: 590, w: 42, onGround: true };
  const hunter = { type: 4, x: 150, y: 590, w: 60, floorY: 590, stun: 0, meleeCooldown: 0,
    meleeWindup: 0, aim: 0 };
  runtime.updateHunter(hunter, { dt: .01, player, hidden: false, damageCooldown: 0, state });
  assert.equal(hunter.meleeVariant, 'leftSwipe');
  assert.equal(hunter.meleeWindup, .30);
  runtime.updateHunter(hunter, { dt: .30, player, hidden: false, damageCooldown: 0, state });
  assert.equal(events.hurt, 1);
  assert.equal(player.knockbackTime, undefined, 'a swipe uses a distinct non-knockback animation');

  const dog = { type: 7, x: 125, y: 590, w: 70, floorY: 590, stun: 0, runPhase: 0,
    dogState: 'leap', dogLeap: .25, aim: 0 };
  runtime.updateDog(dog, { dt: .02, player, hidden: false, damageCooldown: 0, state });
  assert.equal(dog.dogState, 'latched');
  assert.equal(dog.dogLatch, 2);

  const robot = { type: 6, x: 300, y: 590, w: 56, floorY: 590, stun: 0, attackPending: false,
    fireCooldown: 0, aim: 1.69, facingPlayer: false };
  runtime.updateRanged(robot, { dt: .02, visible: true, dx: 160, enemyType: enemyTypes[6] });
  assert.equal(robot.attackPending, true);
  assert.equal(robot.attackTimer, .58);
  assert.equal(events.shots.length, 0, 'heavy robot keeps its existing pre-fire delay');
  runtime.updateRanged(robot, { dt: .58, visible: true, dx: 160, enemyType: enemyTypes[6] });
  assert.deepEqual(events.shots, [6]);
});

test('dead dogs and Hunters cannot complete pending attacks before cleanup', () => {
  const player = { x: 100, y: 590, w: 42, floorIndex: 0, onGround: true };
  const deadDog = { type: 7, x: 120, y: 590, w: 70, h: 42, floorY: 590, dead: true,
    stun: 0, runPhase: 0, dogState: 'latched', dogLatch: 1, dogBite: .001, aim: 1 };
  const deadHunter = { type: 4, x: 145, y: 590, w: 60, h: 88, floorY: 590, dead: true,
    stun: 0, runPhase: 0, meleeWindup: .001, meleeCooldown: 0, meleeVariant: 'powerPunch', aim: 1 };
  const enemies = [deadDog, deadHunter];
  const game = { player, enemies, buildings: [], covers: [], obstacles: [], enemyBullets: [], visualFx: [],
    meleeCooldown: 0, damageCooldown: 0, notice: '' };
  let hurt = 0;
  const noHidden = () => false;
  const playerBox = () => ({ x: 100, y: 530, w: 42, h: 58 });
  const attackDependencies = { hurt: () => { hurt++; }, addParticles: () => {}, tone: () => {},
    sweepTone: () => {}, sfxTesla: () => {}, launchEnemyAttack: () => {},
    segmentBlockedByWorld: () => false, playerBox };
  const system = createEnemyUpdateSystem({
    game, enemyTypes, aiSystem: createEnemyAISystem({ enemyTypes, hiddenBy: noHidden }),
    attackRuntime: createEnemyAttackRuntime(attackDependencies), ground: 590, playerBox,
    hiddenBy: noHidden, hurt: attackDependencies.hurt, addParticles: attackDependencies.addParticles,
    sfxGeist: () => {}, tone: attackDependencies.tone,
    resolveActorCoverCollision: () => false, rectHit
  });

  system.update({ dt: .02, scroll: 0, pb: playerBox() });
  assert.equal(hurt, 0, 'dead dog latch and Hunter wind-up must not damage the player');
  assert.equal(player.knockbackTime, undefined, 'dead Hunter must not apply its punch knockback');
  assert.equal(game.enemies, enemies, 'cleanup keeps the live collection identity');
  assert.deepEqual(enemies, []);
});

test('enemy update removes dead actors after the pass and retains the collection identity', () => {
  const player = { x: 100, y: 590, w: 42, floorIndex: 0, onGround: true };
  const dead = { type: 0, x: 300, y: 590, w: 40, h: 80, floorY: 590, dead: true,
    stun: 0, hit: 0, launchRecoil: 0, attackPhase: 0, runPhase: 0, fireCooldown: 1 };
  const live = { type: 0, x: 400, y: 590, w: 40, h: 80, floorY: 590, dead: false,
    stun: 0, hit: 0, launchRecoil: 0, attackPhase: 0, runPhase: 0, fireCooldown: 1 };
  const enemies = [dead, live];
  const game = { player, enemies, buildings: [], covers: [], obstacles: [], enemyBullets: [], visualFx: [],
    meleeCooldown: 0, damageCooldown: 1, notice: '' };
  const noHidden = () => false;
  const playerBox = () => ({ x: 100, y: 530, w: 42, h: 58 });
  const attackDependencies = { hurt: () => {}, addParticles: () => {}, tone: () => {}, sweepTone: () => {},
    sfxTesla: () => {}, launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false, playerBox };
  const system = createEnemyUpdateSystem({
    game, enemyTypes, aiSystem: createEnemyAISystem({ enemyTypes, hiddenBy: noHidden }),
    attackRuntime: createEnemyAttackRuntime(attackDependencies), ground: 590, playerBox,
    hiddenBy: noHidden, hurt: attackDependencies.hurt, addParticles: attackDependencies.addParticles,
    sfxGeist: () => {}, tone: attackDependencies.tone,
    resolveActorCoverCollision: () => false, rectHit
  });
  system.update({ dt: 1 / 60, scroll: 0, pb: playerBox() });
  assert.equal(game.enemies, enemies);
  assert.deepEqual(enemies, [live]);
});

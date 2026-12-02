import test from 'node:test';
import assert from 'node:assert/strict';
import { createDogAISystem, DOG_AI_CONFIG } from '../js/modules/enemies/dog-ai.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';

function dog(overrides = {}) {
  return {
    type: 7, x: 400, y: 590, floorY: 590, w: 70, h: 64,
    stun: 0, dead: false, facing: -1, runPhase: 0, dogState: 'patrol',
    dogAlerted: false, dogSearchTimer: 0, dogRestTimer: 0, ...overrides
  };
}

const player = { x: 100, y: 590, w: 42, onGround: true, floorIndex: 0 };

function createRuntime(events = {}) {
  return createEnemyAttackRuntime({
    hurt: events.hurt || (() => {}),
    addParticles: events.addParticles || (() => {}),
    tone: events.tone || (() => {}), sweepTone: () => {}, sfxTesla: () => {},
    launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false,
    playerBox: () => ({ x: player.x, y: player.y - 60, w: player.w, h: 60 })
  });
}

test('unalerted dog patrols a five-metre corridor and does not approach the player', () => {
  const ai = createDogAISystem({ random: () => 0.5 });
  const enemy = dog();
  const lane = ai.update(enemy, { dt: 0, player, visible: false, sameLevel: true });
  const width = enemy.dogPatrolMaxX - enemy.dogPatrolMinX;
  assert.equal(width, DOG_AI_CONFIG.patrolDistanceMeters * DOG_AI_CONFIG.worldUnitsPerMeter);
  assert.equal(lane.alerted, false);
  assert.equal(enemy.dogState, 'patrol');

  const startX = enemy.x;
  ai.update(enemy, { dt: 1, player, visible: false, sameLevel: true });
  assert.equal(enemy.x, startX - DOG_AI_CONFIG.patrolSpeed);
  assert.equal(enemy.dogState, 'patrol');
});

test('dog sits, lies down, reverses direction, then patrols back', () => {
  const ai = createDogAISystem({ random: () => 0.5 });
  const enemy = dog({ x: 400, dogPatrolMinX: 400, dogPatrolMaxX: 700,
    dogPatrolCenterX: 550, dogPatrolDirection: -1 });

  ai.update(enemy, { dt: 0.01, player, visible: false, sameLevel: true });
  assert.equal(enemy.dogState, 'sit', 'reaching the patrol edge starts a seated rest');
  assert.equal(enemy.x, 400);

  const sitDuration = enemy.dogRestTimer;
  ai.update(enemy, { dt: sitDuration + 0.01, player, visible: false, sameLevel: true });
  assert.equal(enemy.dogState, 'lie', 'the dog lies down after sitting');
  const lieDuration = enemy.dogRestTimer;
  ai.update(enemy, { dt: lieDuration + 0.01, player, visible: false, sameLevel: true });
  assert.equal(enemy.dogState, 'patrol');
  assert.equal(enemy.dogPatrolDirection, 1, 'the patrol direction reverses after resting');

  const before = enemy.x;
  ai.update(enemy, { dt: 1, player, visible: false, sameLevel: true });
  assert.ok(enemy.x > before, 'the dog walks back along the patrol lane');
});

test('dog only leaves patrol after genuine same-floor visibility', () => {
  const ai = createDogAISystem({ random: () => 0.5 });
  const enemy = dog();
  let decision = ai.update(enemy, { dt: 0.1, player, visible: false, sameLevel: true });
  assert.equal(decision.alerted, false);
  assert.equal(enemy.dogState, 'patrol');

  decision = ai.update(enemy, { dt: 0.1, player, visible: true, sameLevel: true });
  assert.equal(decision.alerted, true);
  assert.equal(decision.canAttack, true);
  assert.equal(enemy.dogState, 'approach');
  assert.equal(enemy.dogLastSeenX, player.x + player.w * 0.5);

  decision = ai.update(enemy, { dt: 0.1, player: { ...player, x: 900 }, visible: false, sameLevel: true });
  assert.equal(decision.canAttack, false);
  assert.equal(decision.targetX, player.x + player.w * 0.5, 'the dog tracks the last seen position, not the hidden current position');
});

test('dog forgets a stale target and starts a new patrol around its current position', () => {
  const ai = createDogAISystem({ random: () => 0.5 });
  const enemy = dog({ dogAlerted: true, dogLastSeenX: 120, dogSearchTimer: 0.1,
    dogState: 'approach', x: 620 });
  const result = ai.update(enemy, { dt: 0.2, player, visible: false, sameLevel: true });
  assert.equal(result.alerted, false);
  assert.equal(enemy.dogState, 'patrol');
  assert.equal(enemy.dogPatrolCenterX, 655, 'the newly assigned patrol lane is anchored where the dog lost the target');
  assert.ok(enemy.x >= enemy.dogPatrolMinX && enemy.x <= enemy.dogPatrolMaxX);
  assert.equal(enemy.dogPatrolMaxX - enemy.dogPatrolMinX, 300);
});

test('patrol anchors follow world scrolling without changing the five-metre lane', () => {
  const ai = createDogAISystem({ random: () => 0.5 });
  const enemy = dog();
  ai.update(enemy, { dt: 0, player, visible: false, sameLevel: true });
  const beforeMin = enemy.dogPatrolMinX;
  const beforeMax = enemy.dogPatrolMaxX;
  ai.update(enemy, { dt: 0, player, visible: false, sameLevel: true, scrollDelta: 42 });
  assert.equal(enemy.dogPatrolMinX, beforeMin - 42);
  assert.equal(enemy.dogPatrolMaxX, beforeMax - 42);
  assert.equal(enemy.dogPatrolMaxX - enemy.dogPatrolMinX, 300);
});

test('dog commits to its leap point during wind-up and can miss a last-moment dodge', () => {
  const runtime = createRuntime();
  const enemy = dog({ x: 125, dogState: 'windup', dogWindup: 0.001, dogAlerted: true });
  const dodgingPlayer = { ...player };
  const state = { notice: '' };
  runtime.updateDog(enemy, { dt: 0.01, player: dodgingPlayer, visible: true, canAttack: true,
    targetX: player.x + player.w * 0.5, sameLevel: true, hidden: false,
    damageCooldown: 0, state });
  assert.equal(enemy.dogState, 'leap');
  const committedTarget = enemy.dogLeapTargetX;
  dodgingPlayer.x = 350;
  runtime.updateDog(enemy, { dt: 0.27, player: dodgingPlayer, visible: true, canAttack: true,
    targetX: player.x + player.w * 0.5, sameLevel: true, hidden: false,
    damageCooldown: 0, state });
  assert.equal(enemy.dogLeapTargetX, committedTarget);
  assert.equal(enemy.dogState, 'recover');
  assert.equal(state.notice, 'ОВЧАРКА ПРОМАХНУЛАСЬ');
});

test('enemy update integration keeps a dog on patrol until sight is clear, then switches it to pursuit', async () => {
  const { enemyTypes } = await import('../js/modules/core/game-config.js');
  const { createEnemyAISystem } = await import('../js/modules/enemies/enemy-ai.js');
  const { createEnemyUpdateSystem } = await import('../js/modules/enemies/enemy-update-system.js');
  const enemy = dog({ x: 650 });
  const game = {
    player: { ...player }, enemies: [enemy], buildings: [], covers: [], obstacles: [],
    enemyBullets: [], visualFx: [], meleeCooldown: 0, damageCooldown: 1, notice: ''
  };
  const playerBox = () => ({ x: game.player.x, y: game.player.y - 60, w: game.player.w, h: 60 });
  const hiddenBy = () => false;
  const attackRuntime = createRuntime();
  const updateSystem = createEnemyUpdateSystem({
    game, enemyTypes,
    aiSystem: createEnemyAISystem({ enemyTypes, hiddenBy }),
    attackRuntime, dogAISystem: createDogAISystem({ random: () => 0.5 }),
    ground: 590, playerBox, hiddenBy, hurt: () => {}, addParticles: () => {},
    sfxGeist: () => {}, tone: () => {}, resolveActorCoverCollision: () => false,
    rectHit: () => false
  });

  updateSystem.update({ dt: 0.1, scroll: 0, pb: playerBox() });
  assert.equal(enemy.dogState, 'patrol', 'outside sight range the dog patrols, rather than walking directly at the player');
  assert.equal(enemy.dogAlerted, false);

  enemy.x = 330;
  updateSystem.update({ dt: 0.1, scroll: 0, pb: playerBox() });
  assert.equal(enemy.dogAlerted, true);
  assert.ok(['approach', 'windup'].includes(enemy.dogState));
  assert.ok(enemy.x < 330, 'after seeing the player the dog leaves its patrol and closes the distance');
});


test('Canvas dog renderer draws both resting poses without mutating AI state', () => {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([key, ...args]);
    },
    set() { return true; }
  });
  const game = {
    player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [],
    unlocked: [], weapons: [], weaponIndex: 0, gameClock: 0, distance: 0, score: 0,
    worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 0, coverTimer: 0,
    healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing'
  };
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes: [] });
  for (const state of ['sit', 'lie']) {
    const enemy = dog({ dogState: state, dogRestTimer: 1 });
    renderer.drawWarDog(enemy);
    assert.equal(enemy.dogState, state, 'rendering never advances or mutates the dog AI');
  }
  assert.ok(calls.filter(call => call[0] === 'ellipse').length >= 2, 'both resting sprites render a body silhouette');
});

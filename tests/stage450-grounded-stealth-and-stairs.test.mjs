import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { evaluateEnemyAwareness, reportEnemyUnderFire, scanSearchlights } from '../js/modules/enemies/enemy-perception.js';
import { applyPlayerDamage } from '../js/modules/player/player-damage-system.js';
import { isCoverFlankLocked } from '../js/modules/world/cover-system.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';

test('enemy perception passes through suspicion, alert and search without attacking during suspicion', () => {
  const enemy = { type: 0, x: 120, w: 48, h: 92, floorY: 590, alerted: false };
  let state = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false, dx: 180, range: 600, playerX: 300, dt: .2 });
  assert.equal(state.state, 'suspicion');
  assert.equal(state.canAttack, false);
  assert.equal(enemy.alerted, false);
  state = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false, dx: 180, range: 600, playerX: 300, dt: .2 });
  assert.equal(state.state, 'suspicion');
  state = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false, dx: 180, range: 600, playerX: 300, dt: .2 });
  assert.equal(state.state, 'alert');
  assert.equal(state.canAttack, true);
  state = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: true, dx: 180, range: 600, playerX: 300, dt: .1 });
  assert.equal(state.state, 'search');
  assert.equal(state.canAttack, false);
});

test('a hit or secondary arc searchlight immediately raises the local squad alert', () => {
  const victim = { type: 1, x: 400, w: 46, h: 92, floorY: 590 };
  reportEnemyUnderFire(victim, { x: 180, y: 590, w: 42, h: 86 }, { ground: 590 });
  assert.equal(victim.awarenessState, 'alert');
  assert.equal(victim.alerted, true);

  const guard = { type: 0, x: 500, w: 46, h: 92, floorY: 590 };
  const game = {
    obstacles: [{ type: 'searchlight_arc', x: 100, y: 360, w: 78, h: 218, dead: false, detectCooldown: 0 }],
    enemies: [guard], player: { x: 260, y: 590, w: 42, h: 86 }, notice: ''
  };
  const detected = scanSearchlights({ game, dt: .02, clock: 1, ground: 590,
    getPlayerTarget: () => ({ x: 281, y: 545 }),
    getPose: () => ({ x: 120, y: 420, angle: 0, secondaryAngle: 1.2 }),
    pointInSearchlight: (_target, pose) => pose.angle === 1.2,
    isWorldBlocked: () => false });
  assert.equal(detected, true);
  assert.equal(guard.awarenessState, 'alert');
  assert.match(game.notice, /ТРЕВОГА/);
});

test('player cannot take contact or projectile damage while a stair traversal owns the player', () => {
  for (const state of [
    { stairBuildingId: 'keep-1', stairProgress: .2 },
    { stairTravel: { buildingId: 'keep-1', time: .4, duration: 1 }, stairProgress: .4 },
    { climbTargetY: 445, climbBuildingId: 'keep-1' }
  ]) {
    const player = { hp: 5, armor: 0, invuln: 0, ...state };
    const result = applyPlayerDamage(player, { cooldown: 0 });
    assert.equal(result.applied, false);
    assert.equal(result.reason, 'traversal');
    assert.equal(player.hp, 5);
  }
});

test('enemy flank planning never locks player movement; physical collision remains separate', () => {
  const cover = { x: 200, w: 120, h: 56 };
  const player = { x: 232, y: 590, w: 42, h: 86, crouch: true };
  const enemy = { w: 62, flankPlan: { active: true, cover, sourceCenter: 370, targetCenter: 150, phase: 'approach' } };
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
  enemy.flankPlan.phase = 'sidestep-out';
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
  enemy.flankPlan.phase = 'cross';
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
});

test('building roofs use matching fill and stroke contours without a second offset gable', async () => {
  const renderer = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /Each building archetype uses one closed roof contour for both fill and stroke/);
  assert.match(renderer, /const roofPath=\(\)=>\{ctx\.beginPath\(\);ctx\.moveTo\(x-12,top\+20\)/);
  assert.doesNotMatch(renderer, /moveTo\(x\+94,top\+22\)/);
});


test('backward sprint is available from the start of a run', () => {
  const makeGame = distance => {
    const keys = { forward: false, backward: true, crouch: false, shift: true, jump: false, climb: false };
    const player = { x: 100, y: 590, w: 42, h: 86, sprintEnergy: 1, exhausted: 0, sprintCooldown: 0,
      onGround: true, vy: 0, crouch: false, facing: 1, walk: 0, climbTargetY: null,
      stairBuildingId: null, climbLatch: false };
    const game = { player, keys, gameClock: 0, runCharge: 0, worldSpeed: 0, worldOffset: 0, distance, score: 0 };
    return { game, system: createPlayerUpdateSystem({ game, keys, ground: 590 }) };
  };
  const atStart = makeGame(0);
  atStart.system.updateMotion({ dt: .5 });
  assert.equal(atStart.game.worldSpeed, -14.4, 'Shift+back sprints at the start');
  const farAway = makeGame(250);
  farAway.system.updateMotion({ dt: .5 });
  assert.equal(farAway.game.worldSpeed, -14.4, 'reverse sprint remains available at later distances');
});

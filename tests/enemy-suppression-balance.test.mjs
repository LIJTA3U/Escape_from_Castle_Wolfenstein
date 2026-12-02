import test from 'node:test';
import assert from 'node:assert/strict';
import { reportEnemyNearMiss } from '../js/modules/enemies/enemy-perception.js';
import { createRangedAttackController } from '../js/modules/enemies/attack-controllers/ranged-attack-controller.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { advanceEnemyStatus } from '../js/modules/enemies/enemy-status-system.js';
import { classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';
import { sweptRect } from '../js/modules/utils/geometry.js';

const GROUND = 590;
const quiet = () => {};

function makeProjectileSystem(game) {
  return createPlayerProjectileSystem({
    game, ground: GROUND,
    advanceProjectile(projectile, dt) {
      const previous = { x: projectile.x, y: projectile.y };
      projectile.x += projectile.vx * 60 * dt;
      projectile.y += projectile.vy * 60 * dt;
      projectile.life -= dt;
      return previous;
    },
    sweptRect,
    traceWorldImpact: () => null,
    resolveWorldImpact: quiet,
    getRailEnemyHits: () => [],
    classifyEnemyHit,
    damageEnemy: quiet,
    detonatePanzerRocket: quiet,
    canRailPenetrateWorldImpact: () => false,
    registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: hits => hits,
    registerRailEnemyHit: quiet,
    addParticles: quiet,
    emitNoise: quiet
  });
}

function makePlayerShot() {
  return { kind: 'bullet', x: 155, y: 550, vx: -12, vy: 0, w: 6, h: 4,
    floorY: GROUND, life: 1, damage: 1, color: '#fff' };
}

test('near-miss suppression no longer resets a ranged enemy aim wind-up', () => {
  const player = { x: 200, y: GROUND, w: 42, h: 86 };
  const enemy = { type: 0, x: 100, y: GROUND, w: 42, h: 78, floorY: GROUND,
    aim: 2.94, attackPending: false, fireCooldown: 0, stun: 0, alerted: true };

  reportEnemyNearMiss(enemy, player, { ground: GROUND,
    shot: { x: 120, y: 548, vx: -12, vy: 0, floorY: GROUND } });
  assert.equal(enemy.aim, 2.94, 'near miss updates awareness but preserves accumulated aim');
  assert.equal(enemy.awarenessState, 'alert');

  let launches = 0;
  const updateRanged = createRangedAttackController({ launchEnemyAttack: () => { launches += 1; } });
  updateRanged(enemy, { dt: 0.1, visible: true, dx: 200, enemyType: { fire: 1 } });
  assert.equal(launches, 1, 'enemy can complete the wind-up after a near miss');
});

test('automatic hits cannot continually pin an enemy return-fire cooldown', () => {
  const enemy = { type: 0, x: 100, y: GROUND, w: 42, h: 78, floorY: GROUND,
    hp: 100, alerted: true, awarenessState: 'alert', aim: 0.9, stun: 0,
    fireCooldown: 1.1, attackPending: false };
  const game = { player: { x: 200, y: GROUND, w: 42, h: 86 }, enemies: [enemy],
    bullets: [], enemyBullets: [], visualFx: [], score: 0, notice: '' };
  const projectiles = makeProjectileSystem(game);

  for (let shot = 0; shot < 5; shot += 1) {
    game.bullets = [makePlayerShot()];
    projectiles.update(0.05);
    // Enemy simulation advances timers between shots, just as the main update loop does.
    advanceEnemyStatus(enemy, 0.1);
    enemy.fireCooldown = Math.max(0, enemy.fireCooldown - 0.1);
  }

  assert.ok(enemy.returnFireBoostCooldown > 0, 'the burst shares one retaliation-boost window');
  assert.equal(enemy.fireCooldown, 0, 'later hits do not keep restoring the 0.18s delay');
  assert.equal(enemy.aim, 0.9, 'confirmed hits do not erase the attack wind-up');
});

test('a committed pending attack is not rewritten by a projectile hit', () => {
  const enemy = { type: 0, x: 100, y: GROUND, w: 42, h: 78, floorY: GROUND,
    hp: 100, alerted: true, awarenessState: 'alert', aim: 1.1, stun: 0,
    fireCooldown: 1.2, attackPending: true, attackTimer: 0.2 };
  const game = { player: { x: 200, y: GROUND, w: 42, h: 86 }, enemies: [enemy],
    bullets: [makePlayerShot()], enemyBullets: [], visualFx: [], score: 0, notice: '' };
  makeProjectileSystem(game).update(0.05);
  assert.equal(enemy.attackPending, true);
  assert.equal(enemy.attackTimer, 0.2);
  assert.equal(enemy.fireCooldown, 1.2);
});

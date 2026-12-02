import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { collectBlastTargets } from '../js/modules/combat/explosion-system.js';

function fixture(overrides = {}) {
  const game = {
    player: { x: 0, y: 100, w: 30, h: 60, armor: 0, hp: 5, invuln: 0, crouch: false, floorIndex: 0 },
    covers: [], enemies: [], enemyBullets: [], hazards: [], visualFx: [], damageCooldown: 0, shake: 0, flash: 0
  };
  const hits = { hurt: 0, damage: [], particles: 0, tones: 0 };
  const playerBox = { x: 0, y: 40, w: 30, h: 60 };
  const system = createEnemyProjectileSystem({
    game, ground: 100, width: 500, height: 300,
    getPlayerBox: () => playerBox, getPlayerFloor: () => 100,
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    advanceProjectile: (b, dt) => { b.x += (b.vx || 0) * 60 * dt; b.y += (b.vy || 0) * 60 * dt; if (b.gravity) b.vy += b.gravity * 60 * dt; b.life -= dt; },
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false,
    hurt: () => { hits.hurt++; }, damageEnemy: (...args) => hits.damage.push(args),
    addParticles: () => { hits.particles++; }, tone: () => { hits.tones++; },
    applyBlast: (center, options) => {
      const targets = collectBlastTargets(game.enemies, center, options);
      for (const hit of targets) {
        const amount = options.damageForTarget ? options.damageForTarget(hit) : hit.damage;
        if (amount > 0) hits.damage.push([hit.enemy, amount, options.damageType || 'explosion']);
        options.onTarget?.({ enemy: hit.enemy, x: hit.x, y: hit.y }, amount);
      }
      return targets;
    },
    visualRandom: () => 1, ...overrides
  });
  return { game, hits, system };
}

test('acid projectile landing creates a timed floor hazard', () => {
  const { game, system } = fixture();
  game.enemyBullets.push({ type: 'acid', x: 80, y: 95, vx: 0, vy: 0, r: 4, life: 2, floorY: 100 });
  system.update(1 / 60);
  assert.equal(game.hazards.length, 1);
  assert.equal(game.hazards[0].type, 'acid');
  assert.equal(game.enemyBullets.length, 0);
});

test('hostile grenade detonates on the floor and damages nearby player', () => {
  const { game, hits, system } = fixture();
  game.enemyBullets.push({ type: 'grenade', x: 20, y: 89, vx: 0, vy: 1, r: 5, life: 2, floorY: 100 });
  system.update(1 / 60);
  assert.equal(hits.hurt, 1);
  assert.equal(game.enemyBullets.length, 0);
  assert.ok(game.visualFx.some(fx => fx.kind === 'blast'));
});

test('player grenade damages enemies and does not damage its owner', () => {
  const { game, hits, system } = fixture();
  const enemy = { x: 30, y: 100, w: 30, h: 60, floorY: 100, dead: false, stun: 0, hit: 0 };
  game.enemies.push(enemy);
  game.enemyBullets.push({ type: 'playergrenade', x: 35, y: 90, vx: 0, vy: 0, life: 2, fuse: .01, floorY: 100 });
  system.update(.02);
  assert.equal(hits.hurt, 0);
  assert.equal(hits.damage.length, 1);
  assert.equal(hits.damage[0][0], enemy);
  assert.equal(game.enemyBullets.length, 0);
});

test('Tesla pulse checks same-floor line of sight and can damage once', () => {
  const { game, hits, system } = fixture();
  game.enemyBullets.push({ type: 'teslaPulse', x: -40, y: 50, age: .5, life: 1, maxLife: 1, floorY: 100, hit: false });
  system.update(.01);
  assert.equal(hits.hurt, 1);
  assert.equal(game.enemyBullets[0].hit, true);
});

test('expired hazards are removed and active hazards apply periodic damage', () => {
  const { game, hits, system } = fixture();
  game.hazards.push({ x: 5, y: 70, w: 50, h: 20, life: 1, tick: 0, floorY: 100 });
  game.hazards.push({ x: 200, y: 70, w: 20, h: 10, life: .001, tick: 0, floorY: 100 });
  system.update(.01);
  assert.equal(hits.hurt, 1);
  assert.equal(game.hazards.length, 1);
  assert.ok(game.hazards[0].tick > 0);
});


test('enemy projectile system requires the shared explosion resolver instead of a duplicate damage fallback', () => {
  assert.throws(() => fixture({ applyBlast: undefined }), /collision\/damage callbacks/);
});

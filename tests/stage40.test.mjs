import test from 'node:test';
import assert from 'node:assert/strict';
import { collectBlastTargets, createExplosionSystem } from '../js/modules/combat/explosion-system.js';

test('blast target collection respects radius, floor and blockers', () => {
  const near = { x: 10, y: 100, w: 20, h: 40, floorY: 100 };
  const far = { x: 400, y: 100, w: 20, h: 40, floorY: 100 };
  const upper = { x: 12, y: -80, w: 20, h: 40, floorY: -66 };
  const hits = collectBlastTargets([near, far, upper], { x: 20, y: 70 }, {
    radius: 100, floorY: 100, maxFloorDelta: 60,
    isBlocked: (_ax, _ay, _bx, _by, enemy) => enemy === near
  });
  assert.deepEqual(hits, []);
});

test('shared explosion system applies falloff damage and per-target effects', () => {
  const enemy = { x: 10, y: 100, w: 20, h: 40, floorY: 100, dead: false };
  const damage = [], particles = [], effects = [];
  const system = createExplosionSystem({
    getEnemies: () => [enemy],
    damageEnemy: (...args) => damage.push(args),
    addParticles: (...args) => particles.push(args)
  });
  const hits = system.applyBlast({ x: 20, y: 70 }, {
    radius: 100, floorY: 100, maxDamage: 10, minDamage: 1,
    damageType: 'barrel', onTarget: hit => effects.push(hit.enemy)
  });
  assert.equal(hits.length, 1);
  assert.equal(damage.length, 1);
  assert.equal(damage[0][0], enemy);
  assert.equal(damage[0][2], 'barrel');
  assert.deepEqual(effects, [enemy]);
  assert.equal(particles.length, 1);
});

test('explosion system rejects incomplete dependencies', () => {
  assert.throws(() => createExplosionSystem({}), /requires enemy, damage and particle callbacks/);
});

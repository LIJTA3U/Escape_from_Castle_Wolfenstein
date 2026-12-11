import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerProjectileImpactSystem } from '../js/modules/player/player-projectile-impact.js';

function makeSystem(overrides = {}) {
  const game = { score: 0, notice: '', visualFx: [] };
  const particles = [];
  const tones = [];
  const detonations = [];
  const system = createPlayerProjectileImpactSystem({
    game,
    ground: 600,
    detonatePanzerRocket: projectile => detonations.push(projectile),
    detonateBarrel: barrel => { barrel.detonated = true; },
    addParticles: (...args) => particles.push(args),
    tone: (...args) => tones.push(args),
    ...overrides
  });
  return { system, game, particles, tones, detonations };
}

test('ordinary projectile damages and destroys a searchlight through the impact system', () => {
  const { system, game, particles, tones } = makeSystem();
  const projectile = { kind: 'bullet', life: 1 };
  const light = { type: 'searchlight', x: 20, y: 30, w: 40, h: 100, hp: 1 };
  assert.equal(system.resolveWorldImpact(projectile, { x: 25, y: 35, object: light }), true);
  assert.equal(projectile.life, 0);
  assert.equal(light.dead, true);
  assert.equal(game.score, 35);
  assert.equal(game.notice, 'ПРОЖЕКТОР УНИЧТОЖЕН');
  assert.equal(game.visualFx.length, 3, 'metal object impact adds a dedicated sparks effect');
  assert.equal(particles.length, 3, 'metal impacts add a spark burst alongside the existing searchlight debris');
  assert.equal(tones.length, 1);
});

test('Panzer rocket records impact coordinates and detonates once through callback', () => {
  const { system, game, detonations } = makeSystem();
  const projectile = { kind: 'panzerRocket', x: 0, y: 0 };
  const light = { type: 'searchlight', dead: false };
  system.resolveWorldImpact(projectile, { x: 44, y: 55, object: light });
  assert.deepEqual([projectile.x, projectile.y], [44, 55]);
  assert.equal(light.dead, true);
  assert.equal(game.score, 35);
  assert.equal(detonations.length, 1);
});

test('barrel and generic cover impacts preserve their distinct effects', () => {
  const { system, particles } = makeSystem();
  const barrel = { type: 'barrel', dead: false };
  const projectile = { kind: 'bullet', life: 1 };
  system.resolveWorldImpact(projectile, { x: 8, y: 9, object: barrel });
  assert.equal(barrel.detonated, true);
  system.resolveWorldImpact({ kind: 'bullet', life: 1 }, { x: 2, y: 3, kind: 'cover' });
  assert.deepEqual(particles.at(-1), [2, 3, '#9ba6a8', 4]);
});

test('missing impact is a no-op and invalid dependencies are rejected', () => {
  const { system } = makeSystem();
  assert.equal(system.resolveWorldImpact({}, null), false);
  assert.throws(() => createPlayerProjectileImpactSystem({}), /requires game state/);
});

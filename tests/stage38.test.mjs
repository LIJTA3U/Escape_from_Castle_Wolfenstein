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
  assert.equal(game.visualFx.length, 3, 'metal impact sparks and dedicated searchlight-break animation are retained');
  assert.equal(particles.length, 4, 'metal sparks and the dedicated fixture shatter burst are emitted');
  assert.equal(tones.length, 2);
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

test('direct player impacts damage radio bunkers and Tesla generators', () => {
  const damaged = [];
  const { system } = makeSystem({
    damageTeslaGenerator: (target, projectile) => { damaged.push([target.type, projectile.kind]); return true; },
    damageRadioControlCenter: (target, projectile) => { damaged.push([target.type, projectile.kind]); return true; }
  });
  const radio = { type: 'radio_control_center', dead: false };
  const generator = { type: 'tesla_generator', dead: false };
  system.resolveWorldImpact({ kind: 'rail', life: 1, damage: 7 }, { x: 10, y: 10, object: radio, kind: 'obstacle' });
  system.resolveWorldImpact({ kind: 'rail', life: 1, damage: 7 }, { x: 20, y: 10, object: generator, kind: 'obstacle' });
  assert.deepEqual(damaged, [['radio_control_center', 'rail'], ['tesla_generator', 'rail']]);
});

test('a player can destroy the visible Totenkopf V2 and its shaft changes to the destroyed state', () => {
  const building = { id: 'rocket-hall', storyRocketSilo: { rocketDestroyed: false } };
  const game = { score: 0, notice: '', visualFx: [], buildings: [building], shake: 0, flash: 0 };
  const tones = [];
  const system = createPlayerProjectileImpactSystem({
    game, ground: 600, detonatePanzerRocket: () => {}, detonateBarrel: () => {},
    addParticles: () => {}, tone: (...args) => tones.push(args)
  });
  const rocket = { type: 'totenkopf_v2', buildingId: 'rocket-hall', x: 100, y: 120, w: 84, h: 300, destroyed: false, dead: false };
  system.resolveWorldImpact({ kind: 'bullet', life: 1 }, { x: 142, y: 310, object: rocket, kind: 'obstacle' });
  assert.equal(rocket.destroyed, true);
  assert.equal(rocket.dead, true);
  assert.equal(building.storyRocketSilo.rocketDestroyed, true);
  assert.equal(game.score, 500);
  assert.equal(game.visualFx[0].kind, 'totenkopfRocketBlast');
  assert.equal(tones.length, 2);
});

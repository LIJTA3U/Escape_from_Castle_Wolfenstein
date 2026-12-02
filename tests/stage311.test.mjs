import test from 'node:test';
import assert from 'node:assert/strict';
import { weapons as definitions } from '../js/modules/core/game-config.js';
import { createWeaponRuntime, resetWeaponRuntime } from '../js/modules/weapons/weapon-runtime.js';
import { createSimulation } from '../js/modules/core/simulation.js';
import { createWeaponAudio } from '../js/modules/weapons/weapon-audio.js';

test('weapon definitions are immutable and runtime ammo is isolated per game session', () => {
  assert.equal(Object.isFrozen(definitions), true);
  assert.equal(Object.isFrozen(definitions[5]), true);

  const firstRun = definitions.map(definition => createWeaponRuntime(definition));
  const secondRun = definitions.map(definition => createWeaponRuntime(definition));

  firstRun[5].ammo = 0;
  firstRun[5].reloads = 0;
  assert.equal(secondRun[5].ammo, 1);
  assert.equal(definitions[5].ammo, 1);

  resetWeaponRuntime(firstRun[5], definitions[5]);
  assert.equal(firstRun[5].ammo, 1);
  assert.equal(firstRun[5].reloads, 0);
});

test('weapon runtime can preserve the existing per-slot reserve policy', () => {
  const expected = [4, 2, 4, 4, 0, 0, 2];
  const runtimes = definitions.map((definition, index) => createWeaponRuntime(definition, {
    reloads: expected[index]
  }));
  assert.deepEqual(runtimes.map(weapon => weapon.reloads), expected);
});

test('weapon runtime reset supports explicit run-specific ammunition overrides', () => {
  const runtime = createWeaponRuntime(definitions[1]);
  resetWeaponRuntime(runtime, definitions[1], { ammo: 7, reloads: 1 });
  assert.equal(runtime.ammo, 7);
  assert.equal(runtime.reloads, 1);
  assert.equal(runtime.name, 'TRENCH SMG');
});

test('simulation coordinator gates inactive states and clamps delta time', () => {
  let active = true;
  const received = [];
  const simulation = createSimulation({
    update: dt => received.push(dt),
    shouldUpdate: () => active,
    maxDelta: 0.05
  });

  assert.equal(simulation.update(0.1), true);
  assert.equal(simulation.update(1 / 60), true);
  active = false;
  assert.equal(simulation.update(0.04), false);
  assert.equal(simulation.update(Number.NaN), false);
  assert.deepEqual(received, [0.05, 1 / 60]);
  assert.equal(Object.isFrozen(simulation), true);
});

test('simulation coordinator validates its construction contract', () => {
  assert.throws(() => createSimulation({ update: null }), /update function/);
  assert.throws(() => createSimulation({ update() {}, maxDelta: 0 }), /maxDelta/);
});

test('Rail Cannon has a dedicated multi-layer discharge sound', () => {
  const calls = [];
  const audio = createWeaponAudio({
    tone: (...args) => calls.push(['tone', ...args]),
    sweep: (...args) => calls.push(['sweep', ...args])
  });

  audio.railCannonShot();

  assert.equal(calls.filter(([kind]) => kind === 'sweep').length, 6);
  assert.equal(calls.filter(([kind]) => kind === 'tone').length, 2);
  assert.ok(calls.some(call => call[0] === 'sweep' && call[1] === 210 && call[2] === 1450));
  assert.ok(calls.some(call => call[0] === 'sweep' && call[3] === 0.23));
  assert.ok(calls.some(call => call[0] === 'sweep' && call[1] === 180 && call[6] === 0.235), 'the capacitor reseats after the discharge');
});

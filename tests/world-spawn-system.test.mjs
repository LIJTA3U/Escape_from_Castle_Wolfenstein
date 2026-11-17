import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldSpawnSystem } from '../js/modules/world-spawn-system.js';

function fixture(overrides = {}) {
  const state = { spawnTimer: 1, coverTimer: 1, healthNext: 500, nextBuildingDistance: 700, distance: 0 };
  const calls = [];
  const system = createWorldSpawnSystem({
    getState: () => state, random: () => .5, rand: (a,b) => (a+b)/2,
    spawnEncounter: () => calls.push('encounter'),
    spawnCover: () => calls.push('cover'),
    spawnPickup: type => calls.push(`pickup:${type}`),
    spawnBuilding: () => calls.push('building'),
    ...overrides
  });
  return { state, calls, system };
}

test('world spawning preserves encounter, cover, health and building timer cadence', () => {
  const f = fixture();
  f.state.spawnTimer = 0; f.state.coverTimer = 0; f.state.distance = 800;
  f.system.updateSpawning(.1);
  assert.deepEqual(f.calls, ['encounter', 'cover', 'pickup:health', 'building']);
  assert.equal(f.state.healthNext, 800 + 770);
  assert.equal(f.state.nextBuildingDistance, 800 + 1250);
  assert.equal(f.state.spawnTimer, 3.125 * .97 / (1 + Math.min(.28, 800 / 11000)));
});

test('world obstacle animation updates only electric and flame activity', () => {
  const f = fixture();
  const obstacles = [
    { type: 'electric', phase: 0 }, { type: 'flame', phase: 0 }, { type: 'barrel', phase: 0 }
  ];
  f.system.updateObstacleAnimation(.1, obstacles);
  assert.equal(obstacles[0].phase, .26);
  assert.equal(obstacles[0].active, Math.sin(.26) > -.18);
  assert.equal(obstacles[1].active, Math.sin(.325) > .12);
  assert.equal(obstacles[2].phase, .26);
  assert.equal(obstacles[2].active, undefined);
});

test('world spawn system requires explicit dependencies', () => {
  assert.throws(() => createWorldSpawnSystem({}), /requires state access/);
});

test('world spawning works with the same live validated state view used by the game coordinator', async () => {
  const { createGameState } = await import('../js/modules/game-state.js');
  const values = {
    state: 'playing', keys: {}, mouseAim: null, mouseAimActive: false, gameClock: 0, hudTimer: 0,
    nextBuildingDistance: 700, buildingSerial: 1, distance: 800, score: 0, worldSpeed: 0,
    worldOffset: 0, runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 500,
    flash: 0, shake: 0, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [],
    enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
    buildings: [], unlocked: [true, false, false, false, false, false, false],
    player: {}, weapons: [], weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0,
    damageCooldown: 0, notice: ''
  };
  const bindings = new Proxy({}, {
    get: (_target, key) => ({ get: () => values[key], set: value => { values[key] = value; } })
  });
  const liveState = createGameState(bindings);
  const calls = [];
  const system = createWorldSpawnSystem({
    getState: () => liveState, random: () => .5, rand: (a, b) => (a + b) / 2,
    spawnEncounter: () => calls.push('encounter'), spawnCover: () => calls.push('cover'),
    spawnPickup: kind => calls.push(`pickup:${kind}`), spawnBuilding: () => calls.push('building')
  });

  system.updateSpawning(.1);
  assert.deepEqual(calls, ['encounter', 'cover', 'pickup:health', 'building']);
  assert.ok(Number.isFinite(liveState.spawnTimer));
  assert.ok(Number.isFinite(liveState.coverTimer));
  assert.ok(Number.isFinite(liveState.healthNext));
  assert.ok(Number.isFinite(liveState.nextBuildingDistance));
});

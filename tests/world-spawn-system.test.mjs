import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';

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

test('world spawning uses denser encounter cadence and preserves guaranteed health/building triggers', () => {
  const f = fixture();
  f.state.spawnTimer = 0; f.state.coverTimer = 0; f.state.distance = 800;
  f.system.updateSpawning(.1);
  assert.deepEqual(f.calls, ['encounter', 'pickup:health', 'building']);
  assert.equal(f.state.healthNext, 800 + 770);
  assert.equal(f.state.nextBuildingDistance, 800 + 1105);
  assert.equal(f.state.spawnTimer, 2.55 * .97 / (1 + Math.min(.28, 800 / 11000)));
  assert.ok(f.state.coverTimer >= 1.85 && f.state.coverTimer <= 3.05, 'a failed cover roll waits for the next cover window');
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
  const { createGameState } = await import('../js/modules/core/game-state.js');
  const values = {
    state: 'playing', mode: 'endless', chapterId: null, keys: {}, mouseAim: null, mouseAimActive: false, exitWallBlocked: false, secretWallBlocked: false, blockedOuterDoor: null, deathSequence: null, gameClock: 0, hudTimer: 0,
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
  assert.deepEqual(calls, ['encounter', 'pickup:health', 'building']);
  assert.ok(Number.isFinite(liveState.spawnTimer));
  assert.ok(Number.isFinite(liveState.coverTimer));
  assert.ok(Number.isFinite(liveState.healthNext));
  assert.ok(Number.isFinite(liveState.nextBuildingDistance));
});


test('world spawning retries blocked encounters and supplies random roadside pickups', () => {
  const state = { spawnTimer: 0, coverTimer: 20, healthNext: 9999, nextBuildingDistance: 9999, distance: 0 };
  const calls = [];
  const system = createWorldSpawnSystem({ getState: () => state, random: () => 0.5,
    rand: (a, b) => (a + b) / 2,
    spawnEncounter: () => { calls.push('blocked-encounter'); return false; },
    spawnCover: () => false, spawnPickup: kind => { calls.push(kind || 'supply'); return true; },
    spawnBuilding: () => true });
  system.updateSpawning(7);
  assert.deepEqual(calls, ['blocked-encounter', 'supply']);
  assert.ok(state.spawnTimer >= 2.6 && state.spawnTimer < 4.0, 'a blocked encounter backs off to avoid an endless rapid retry loop');
  system.resetSpawning();
});


test('cover generation probability is 45 percent with an exact threshold', () => {
  const low = fixture({ random: () => .449 });
  low.state.coverTimer = 0; low.state.spawnTimer = 999; low.state.healthNext = 9999; low.state.nextBuildingDistance = 9999;
  low.system.updateSpawning(.01);
  assert.ok(low.calls.includes('cover'));
  const high = fixture({ random: () => .45 });
  high.state.coverTimer = 0; high.state.spawnTimer = 999; high.state.healthNext = 9999; high.state.nextBuildingDistance = 9999;
  high.system.updateSpawning(.01);
  assert.ok(!high.calls.includes('cover'));
});


test('Story Mode suppresses random world spawns inside the authored river band', () => {
  const f = fixture();
  Object.assign(f.state, { mode: 'story', spawnTimer: 0, coverTimer: 0,
    healthNext: 7000, nextBuildingDistance: 7000, distance: 7420 });
  f.system.updateSpawning(1);
  assert.deepEqual(f.calls, []);
  assert.ok(f.state.spawnTimer >= .8);
  assert.ok(f.state.coverTimer >= .8);
  assert.ok(f.state.healthNext >= 7840);
  assert.ok(f.state.nextBuildingDistance >= 7940);
});


test('sawmill authored band suppresses random spawns only in Story Mode through the full set piece', () => {
  const story = fixture();
  story.state.mode = 'story';
  for (const distance of [8400, 8500, 9150, 9800, 9900]) {
    story.state.distance = distance;
    story.state.spawnTimer = 0; story.state.coverTimer = 0;
    story.system.updateSpawning(.1);
  }
  assert.deepEqual(story.calls, []);
  const endless = fixture();
  endless.state.mode = 'endless';
  endless.state.distance = 8800;
  endless.state.spawnTimer = 0; endless.state.coverTimer = 0;
  endless.system.updateSpawning(.1);
  assert.deepEqual(endless.calls, ['encounter', 'pickup:health', 'building']);
});

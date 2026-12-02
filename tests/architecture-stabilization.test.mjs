import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_UPDATE_ORDER, createWorldUpdateSystem } from '../js/modules/world/world-update-system.js';
import { createEffectsUpdateSystem } from '../js/modules/rendering/effects-update-system.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { createGameLifecycle } from '../js/modules/core/game-lifecycle.js';
import { sweptRect } from '../js/modules/utils/geometry.js';
import { advancePlayerProjectile } from '../js/modules/combat/projectile-system.js';
import { classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';
import { getRailEnemyHits } from '../js/modules/weapons/rail-cannon.js';

function createNoopWorldSystems(overrides = {}) {
  return Object.fromEntries(WORLD_UPDATE_ORDER.map(name => [name, overrides[name] || (() => {})]));
}

test('world update pipeline runs every domain phase once in the documented order', () => {
  const calls = [];
  const systems = createNoopWorldSystems(Object.fromEntries(WORLD_UPDATE_ORDER.map(name => [
    name, frame => { calls.push([name, frame.frameId, frame.dt]); }
  ])));
  const world = createWorldUpdateSystem({ systems });

  assert.equal(world.update(1 / 60), true);
  assert.deepEqual(calls.map(([name]) => name), [...WORLD_UPDATE_ORDER]);
  assert.ok(calls.every(([, frameId, dt]) => frameId === 1 && dt === 1 / 60));
  assert.equal(world.frameCount, 1);
  assert.equal(world.update(0), false);
  assert.equal(world.update(Number.NaN), false);
  assert.equal(world.frameCount, 1);
});

test('world update pipeline rejects missing, unknown and nested phases without becoming stuck', () => {
  assert.throws(() => createWorldUpdateSystem({ systems: {} }), /missing the playerMotion phase/);
  assert.throws(() => createWorldUpdateSystem({ systems: {
    ...createNoopWorldSystems(), extra: () => {}
  } }), /Unknown WorldUpdateSystem phase/);

  let world;
  const systems = createNoopWorldSystems({
    playerMotion: () => world.update(1 / 60)
  });
  world = createWorldUpdateSystem({ systems });
  assert.throws(() => world.update(1 / 60), /nested updates/);
  systems.playerMotion = () => {};
  // The configured pipeline snapshots callbacks, so replace by recreating the coordinator.
  world = createWorldUpdateSystem({ systems });
  assert.equal(world.update(1 / 60), true);
});

test('effects update advances and compacts transient entities in-place', () => {
  const particles = [{ x: 1, y: 2, vx: 2, vy: -1, life: 1, max: 1 }];
  const muzzleFlashes = [{ x: 0, y: 0, life: .01 }];
  const visualFx = [
    { kind: 'casing', x: 0, y: 0, vx: 1, vy: -2, spin: 3, rot: 0, life: 1 },
    { kind: 'rocketSmoke', x: 0, y: 0, vx: 1, vy: 0, radius: 5, life: .01 }
  ];
  const game = { particles, muzzleFlashes, visualFx };
  const update = createEffectsUpdateSystem({ game });
  update.update(.1);

  assert.equal(game.particles, particles);
  assert.equal(game.muzzleFlashes, muzzleFlashes);
  assert.equal(game.visualFx, visualFx);
  assert.equal(particles.length, 1);
  assert.equal(particles[0].x, 13);
  assert.equal(particles[0].y, -4);
  assert.ok(Math.abs(particles[0].vy - .2) < 1e-12);
  assert.equal(muzzleFlashes.length, 0);
  assert.equal(visualFx.length, 1);
  assert.equal(visualFx[0].x, 6);
  assert.ok(Math.abs(visualFx[0].rot - .3) < 1e-12);
  assert.throws(() => update.update(-1), /non-negative/);
});

test('player projectile system resolves enemy hit through shared damage callback and removes the projectile once', () => {
  const enemy = { x: 20, y: 0, w: 30, h: 50, hp: 12, floorY: 590, type: 0, hit: 0, fireCooldown: 1 };
  const bullet = { x: 0, y: 0, vx: 12, vy: 0, w: 8, h: 4, life: 2, damage: 5, floorY: 590, color: '#fff' };
  const game = { bullets: [bullet], enemies: [enemy], visualFx: [], score: 0, notice: '' };
  let damageCalls = 0;
  const system = createPlayerProjectileSystem({
    game,
    advanceProjectile(projectile) { const previous = { x: projectile.x, y: projectile.y }; projectile.x += 12; return previous; },
    sweptRect: () => ({ x: 0, y: 0, w: 20, h: 10 }),
    traceWorldImpact: () => null,
    resolveWorldImpact: () => false,
    getRailEnemyHits: () => [],
    classifyEnemyHit: () => 'body',
    damageEnemy(target, amount, source) { damageCalls += 1; assert.equal(source, 'bullet'); target.hp -= amount; },
    detonatePanzerRocket: () => false,
    canRailPenetrateWorldImpact: () => false,
    registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: () => [],
    registerRailEnemyHit: () => false,
    addParticles: () => {}
  });

  system.update(1 / 60);
  assert.equal(damageCalls, 1);
  assert.equal(enemy.hp, 7);
  assert.equal(enemy.hit, .1);
  assert.equal(game.bullets.length, 0);
  system.update(1 / 60);
  assert.equal(damageCalls, 1);
});


test('airborne player bullets and rail shots can damage enemies when their swept hitboxes intersect', () => {
  const enemy = { x: 20, y: 590, w: 62, h: 91, type: 0, floorY: 590,
    hp: 5, hit: 0, fireCooldown: 1, dead: false };
  const bullet = { x: 0, y: 540, vx: 10, vy: 0, w: 4, h: 4, life: 1,
    damage: 1, floorY: 442, color: '#fff', kind: 'bullet' };
  const game = { bullets: [bullet], enemies: [enemy], visualFx: [], score: 0, notice: '' };
  const system = createPlayerProjectileSystem({
    game, advanceProjectile: advancePlayerProjectile, sweptRect, traceWorldImpact: () => null,
    resolveWorldImpact: () => false, getRailEnemyHits: () => [], classifyEnemyHit,
    damageEnemy(target, amount) { target.hp -= amount; }, detonatePanzerRocket: () => false,
    canRailPenetrateWorldImpact: () => false, registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: hits => hits, registerRailEnemyHit: () => false,
    addParticles: () => {}
  });

  system.update(0.1);
  assert.equal(enemy.hp, 4, 'the actual hitbox intersection wins over a stale upper-platform floor index');
  assert.equal(game.bullets.length, 0);

  const railProjectile = { kind: 'rail', x: 0, y: 540, vx: 34, vy: 0,
    previousX: 0, previousY: 540, floorY: 442, railHitEnemies: [], railEnemyHits: 0 };
  const railHits = getRailEnemyHits({ projectile: railProjectile,
    sweptBox: sweptRect(0, 540, 70, 540, 2, 2), enemies: [enemy],
    classifyEnemyHit, floorY: 590 });
  assert.equal(railHits.length, 1, 'Rail Cannon uses the same geometry-first airborne collision rule');
});


test('game lifecycle enforces valid state transitions and disposes loop and listeners once', () => {
  let state = 'start';
  let resets = 0, stops = 0, cleanups = 0;
  const lifecycle = createGameLifecycle({
    getState: () => state,
    setState: next => { state = next; },
    resetRun: () => { resets += 1; },
    loop: { stop: () => { stops += 1; } }
  });
  lifecycle.addCleanup(() => { cleanups += 1; });

  assert.equal(lifecycle.resume(), false, 'cannot resume directly from the menu');
  assert.equal(lifecycle.startNewGame(), true);
  assert.equal(state, 'playing');
  assert.equal(resets, 1);
  assert.equal(lifecycle.pause(), true);
  assert.equal(state, 'paused');
  assert.equal(lifecycle.gameOver(), false, 'paused play is not killed by a stale damage event');
  assert.equal(lifecycle.resume(), true);
  assert.equal(lifecycle.gameOver(), true);
  assert.equal(state, 'gameover');
  assert.equal(lifecycle.toMenu(), true);
  assert.equal(state, 'start');
  assert.equal(lifecycle.dispose(), true);
  assert.equal(lifecycle.dispose(), false);
  assert.equal(stops, 1);
  assert.equal(cleanups, 1);
  assert.equal(lifecycle.startNewGame(), false);
});

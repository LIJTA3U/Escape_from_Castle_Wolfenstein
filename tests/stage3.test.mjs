import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameLoop } from '../js/modules/core/game-loop.js';
import { createGameState } from '../js/modules/core/game-state.js';
import { createInputCommandBus } from '../js/modules/input/input-command-bus.js';
import { bindKeyboardInput } from '../js/modules/input/keyboard-input.js';
import { bindMouseInput } from '../js/modules/input/mouse-input.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createBuildingLootSystem } from '../js/modules/world/building-loot.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';
import { pointBlockedByCover } from '../js/modules/world/cover-system.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { getEnemyHitboxes } from '../js/modules/combat/combat-hitboxes.js';
import { GEIST_WIDTH_SCALE } from '../js/modules/enemies/geist-geometry.js';
import { weapons, enemyTypes } from '../js/modules/core/game-config.js';
import { createWorldRendererSystems } from '../js/modules/world/world-renderer-systems.js';
import { createEnemyRenderer, GEIST_BASE_RENDER_SCALE, GEIST_RENDER_SCALE } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { createWeaponRenderer } from '../js/modules/weapons/weapon-renderer.js';
import { createPlayerRenderer } from '../js/modules/player/player-renderer.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';
import { createBuildingRenderer } from '../js/modules/world/building-renderer.js';
import { createEffectsRenderer } from '../js/modules/rendering/effects-renderer.js';
import { createWorldRenderer } from '../js/modules/world/world-renderer.js';

function makeStateBindings() {
  const initial = {
    state: 'playing', mode: 'endless', chapterId: null, keys: {}, mouseAim: null, mouseAimActive: false, exitWallBlocked: false, secretWallBlocked: false, blockedOuterDoor: null, deathSequence: null,
    gameClock: 0, hudTimer: 0,
    nextBuildingDistance: 520, buildingSerial: 1, distance: 0, score: 0,
    worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 1, coverTimer: 2,
    healthNext: 520, flash: 0, shake: 0, enemies: [], covers: [], obstacles: [], pickups: [],
    bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [],
    drops: [], buildings: [], unlocked: [true, false, false, false, false, false, false],
    player: createPlayerState({ x: 210, y: 590 }), weapons: weapons.map(item => ({ ...item })),
    weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  };
  const bindings = Object.fromEntries(Object.entries(initial).map(([key, value]) => [key, {
    get: () => initial[key], set: next => { initial[key] = next; }
  }]));
  return { initial, bindings, view: createGameState(bindings) };
}

test('game state facade validates writes and provides a frozen snapshot', () => {
  const { view, initial } = makeStateBindings();
  view.score = 120;
  assert.equal(initial.score, 120);
  assert.throws(() => { view.state = 'teleporting'; }, RangeError);
  assert.throws(() => { view.score = Infinity; }, TypeError);
  assert.throws(() => { view.enemies = {}; }, TypeError);
  assert.equal(Object.isFrozen(view.snapshot()), true);
});

test('fixed-step game loop caps catch-up, renders while paused and resets after resume', () => {
  const frames = [];
  const updates = [];
  const renders = [];
  let enabled = true;
  const loop = createGameLoop({
    update: dt => updates.push(dt),
    render: info => renders.push(info),
    shouldUpdate: () => enabled,
    requestFrame: callback => (frames.push(callback), frames.length),
    cancelFrame: () => {}, documentRef: null
  });
  loop.start();
  frames.shift()(0);
  frames.shift()(1000);
  assert.ok(updates.length <= 6 && updates.length >= 5, `bounded substeps: ${updates.length}`);
  assert.ok(updates.every(dt => dt === 1 / 60));
  assert.equal(renders.length, 2);
  enabled = false;
  frames.shift()(1016);
  assert.equal(updates.length <= 6, true);
  assert.equal(renders.length, 3, 'render continues independently of simulation');
  loop.pause();
  assert.equal(loop.paused, true);
  loop.resume();
  frames.shift()(9000);
  assert.equal(updates.length <= 6, true, 'resume does not simulate the hidden duration');
  loop.stop();
  assert.equal(loop.running, false);
});

test('input command bus source-counts keyboard and touch without cancelling each other', () => {
  const keys = {};
  const bus = createInputCommandBus({ keys });
  bus.setHeld('forward', 'keyboard:ArrowLeft', true);
  bus.setHeld('forward', 'touch:stick', true);
  bus.setHeld('forward', 'keyboard:ArrowLeft', false);
  assert.equal(keys.forward, true);
  assert.equal(bus.getActiveSources('forward'), 1);
  bus.clearSource('touch:stick');
  assert.equal(keys.forward, false);
  bus.setHeld('climb', 'keyboard:KeyW', true);
  assert.equal(keys.climb, true, 'W can hold the climb action');
  bus.setHeld('climb', 'keyboard:KeyW', false);
  assert.equal(keys.climb, false);
  bus.setHeld('fire', 'touch:fire', true);
  bus.setHeld('fire', 'keyboard:KeyJ', true);
  bus.releaseAll();
  assert.equal(keys.fire, false);
});

test('death transaction awards building clearance and Ubermutant rewards only once', () => {
  const game = { score: 0, pickups: [], visualFx: [], buildings: [
    { id: 7, x: 100, w: 400, remaining: 1, rewarded: false, floorYs: [590, 445] }
  ], flash: 0, notice: '' };
  let rewardSounds = 0;
  const rewards = createEnemyRewardSystem({ game, enemyTypes, rand: () => 5,
    addParticles: () => {}, playGoldSound: () => rewardSounds++, playUberDeathSound: () => {} });
  const deaths = createEnemyDeathSystem({ awardDeathRewards: rewards.awardDeathRewards });
  const guard = { type: 0, x: 120, y: 590, w: 56, h: 86, hp: 1, buildingId: 7 };
  assert.equal(deaths.damageEnemy(guard, 2).lethal, true);
  assert.equal(deaths.killEnemy(guard), false);
  assert.equal(game.score, 515);
  assert.equal(game.buildings[0].rewarded, true);
  assert.equal(rewardSounds, 1);

  const boss = { type: 11, x: 500, y: 590, w: 112, h: 154, hp: 1 };
  assert.equal(deaths.damageEnemy(boss, 5).lethal, true);
  assert.equal(deaths.damageEnemy(boss, 5).lethal, false);
  assert.equal(game.score, 5550);
  assert.equal(game.pickups.filter(item => item.kind === 'health').length, 1);
  assert.equal(game.pickups.filter(item => item.kind === 'armor').length, 1);
});

test('Geist selection retains its original roll and one spawn event transactionally creates a spaced pair', () => {
  const game = { distance: 2000, enemies: [], buildings: [], pickups: [], unlocked: [], score: 0, visualFx: [], flash: 0, notice: '' };
  let randomCalls = 0;
  const random = () => (++randomCalls === 1 ? 0.01 : 0.5);
  const spawn = createEnemySpawnSystem({ game, enemyTypes, random });
  const geistA = spawn.spawnEnemy(80);
  assert.ok(geistA);
  assert.equal(game.enemies.filter(enemy => enemy.type === 10 && !enemy.dead).length, 2);
  const [pairA, pairB] = game.enemies;
  assert.equal(pairA.size, 1.5);
  assert.equal(pairA.w, 48);
  assert.equal(pairA.h, 54);
  assert.ok(Math.abs(pairA.x - pairB.x) >= 72, 'pair bodies and critical zones have a clear gap');
  assert.equal(randomCalls, 9, 'one original Geist-selection roll and one original spawn initialization; twin uses no extra RNG checks');
  assert.equal(spawn.spawnEnemy(80, 10), null, 'repeated pair calls cannot exceed the two-live-Geist cap');
  assert.equal(game.enemies.filter(enemy => enemy.type === 10 && !enemy.dead).length, 2);

  const rewards = createEnemyRewardSystem({ game, enemyTypes, rand: () => 0, random: () => 0.9,
    addParticles: () => {}, playGoldSound: () => {}, playUberDeathSound: () => {} });
  const deaths = createEnemyDeathSystem({ awardDeathRewards: rewards.awardDeathRewards });
  deaths.damageEnemy(pairA, 99, 'bullet');
  assert.equal(pairA.dead, true);
  assert.equal(pairB.dead, false, 'one member can die without removing its twin');
  assert.equal(game.enemies.includes(pairB), true);

  const bossA = spawn.spawnEnemy(80, 11);
  const bossB = spawn.spawnEnemy(80, 11);
  assert.ok(bossA);
  assert.equal(bossB, null, 'only one Ubermutant may exist');
});

test('Geist model scale and collision zones match the 1.5x visual model', () => {
  assert.equal(GEIST_RENDER_SCALE / GEIST_BASE_RENDER_SCALE, 1.5);
  const geist = { type: 10, x: 200, y: 500, w: 48, h: 54, size: 1.5 };
  const { head, body } = getEnemyHitboxes(geist);
  assert.ok(head.x >= geist.x && head.x + head.w <= geist.x + geist.w);
  assert.equal(body.w, 37 * GEIST_WIDTH_SCALE);
  assert.equal(body.x, geist.x + 21.5 - body.w / 2);
  assert.equal(head.w, 22 * GEIST_WIDTH_SCALE);
  assert.equal(head.x, geist.x + 21 - head.w / 2);
  assert.ok(body.x >= geist.x && body.x + body.w <= geist.x + geist.w);
  assert.ok(head.y < body.y && head.y + head.h <= body.y);
  assert.ok(body.y + body.h <= geist.y);
});

test('building population preserves garrison limits and guaranteed mutant placement', () => {
  const singleGame = { buildingSerial: 1, buildings: [], enemies: [], pickups: [], notice: '' };
  const singleSpawned = [];
  const single = createBuildingPopulationSystem({
    game: singleGame, random: () => 0.1, rand: () => 2,
    createBuildingBlueprint: (id, x) => ({ id, x, w: 600, floorYs: [590], singleStorey: true }),
    chooseBuildingType: () => 2,
    spawnEnemy: (_offset, type, meta) => { const enemy = { type, ...meta }; singleSpawned.push(enemy); return enemy; }
  });
  const singleBuilding = single.spawnBuilding();
  assert.equal(singleSpawned.length, 3);
  assert.ok(singleSpawned.some(enemy => [3, 4, 9, 13].includes(enemy.type)));
  assert.equal(singleBuilding.remaining, 3);
  assert.equal(singleGame.pickups.filter(item => item.kind === 'ammo').length, 1);

  const multiGame = { buildingSerial: 1, buildings: [], enemies: [], pickups: [], notice: '' };
  const multiSpawned = [];
  const multi = createBuildingPopulationSystem({
    game: multiGame, random: () => 0.1, rand: () => 3,
    createBuildingBlueprint, chooseBuildingType: () => 3,
    spawnEnemy: (_offset, type, meta) => { const enemy = { type, ...meta }; multiSpawned.push(enemy); return enemy; }
  });
  const multiBuilding = multi.spawnBuilding();
  assert.equal(multiSpawned.length, 5);
  assert.ok(multiSpawned.some(enemy => [3, 4, 9, 13].includes(enemy.type) && multiBuilding.floorYs.includes(enemy.floorY))); 
  assert.equal(multiBuilding.remaining, 5);
  assert.ok(multiGame.pickups.some(item => ['gold', 'gold_idol', 'gold_watch'].includes(item.kind)));
});

test('all Canvas renderers compose without mutating live game state', () => {
  const { view: game } = makeStateBindings();
  game.player = createPlayerState({ x: 210, y: 590 });
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const ctx = new Proxy({}, { get(target, key) {
    if (key in target) return target[key];
    if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
    return noop;
  }, set(target, key, value) { target[key] = value; return true; } });
  const documentRef = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const shared = { ctx, game, enemyTypes, documentRef, getAimAngle: () => 0, getSearchlightPose: () => ({ x: 0, y: 0, angle: 0 }), isHidden: () => false };
  const world = createWorldRendererSystems(shared);
  const enemies = createEnemyRenderer(shared);
  const weaponsRenderer = createWeaponRenderer(shared);
  const player = createPlayerRenderer({ ...shared, weaponRenderer: weaponsRenderer });
  const environment = createEnvironmentRenderer(shared);
  const buildings = createBuildingRenderer(shared);
  const effects = createEffectsRenderer(shared);
  const renderer = createWorldRenderer({ ctx, game, world, buildings, player, weapons: weaponsRenderer, enemies, environment, effects });
  const before = JSON.stringify(game.snapshot());
  renderer.render();
  const after = JSON.stringify(game.snapshot());
  assert.equal(after, before, 'draw passes may not mutate player, world, weapons or mission state');
});


test('building chest loot and door interaction are idempotent and floor-aware', () => {
  const game = {
    player: { x: 100, y: 590, w: 42, floorIndex: 0 },
    buildings: [{ id: 9, x: 0, floorYs: [590, 445],
      chests: [{ x: 100, floor: 0, opened: false }],
      doors: [{ x: 80, floor: 0, open: false }] }],
    pickups: [], visualFx: [], notice: ''
  };
  let soundCount = 0;
  const loot = createBuildingLootSystem({ game, ground: 590, random: () => 0,
    sfxDoor: () => soundCount++, addParticles: () => {} });
  assert.equal(loot.interactDoor(), true, 'the nearby chest is opened first');
  assert.equal(game.pickups.length, 1);
  assert.equal(game.buildings[0].chests[0].opened, true);
  assert.equal(loot.interactDoor(), true, 'once the chest is open, the nearby door is available');
  assert.equal(game.buildings[0].doors[0].open, true);
  assert.equal(game.pickups.length, 1, 'repeated interaction never duplicates chest loot');
  assert.equal(soundCount, 2);
  game.player.floorIndex = 1;
  game.player.y = 445;
  assert.equal(loot.interactDoor(), false, 'a door on another floor is not interacted with');
});


test('environment population preserves encounter templates and vertical cover classification', () => {
  const { view: game } = makeStateBindings();
  game.distance = 800;
  const spawned = [];
  const environment = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590,
    random: () => 0.99, rand: (a, b) => a,
    getObstacleDimensions, createVerticalCover,
    spawnEnemy: (...args) => (spawned.push(args), { type: args[1] ?? 0 }),
    chooseEnemyType: () => 2 });
  assert.equal(environment.spawnObstacle(0, 'gothic_column'), true);
  assert.equal(game.covers.at(-1).type, 'gothic_column');
  assert.equal(game.covers.at(-1).blocksProjectiles, true);
  assert.equal(game.obstacles.length, 0, 'vertical stone architecture is a cover, not a jump obstacle');
  environment.spawnEncounter();
  assert.deepEqual(spawned.slice(0, 2).map(args => args[1]), [9, 1]);
  assert.equal(game.obstacles.at(-1).type, 'flame');
  assert.equal(environment.spawnPickup('health'), true);
  assert.equal(game.pickups.at(-1).kind, 'health');
});


test('roadside weapon pickup chance is reduced by five percent', () => {
  const game = { distance: 900, unlocked: [true, false, false, false, false, false, false],
    obstacles: [], covers: [], buildings: [], pickups: [] };
  const rolls = [0.98, 0.5];
  const environment = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590,
    random: () => rolls.shift() ?? 0.5, rand: a => a,
    getObstacleDimensions, createVerticalCover: () => null,
    spawnEnemy: () => {}, chooseEnemyType: () => 0 });
  assert.equal(environment.spawnPickup(), true);
  assert.equal(game.pickups[0].kind, 'grenade', 'a roll of 98% falls outside the reduced weapon band');
});


test('world collision system consistently checks doors, building geometry and obstacles', () => {
  const { view: game } = makeStateBindings();
  game.buildings = [{ id: 1, x: 100, w: 220, top: 340, floorYs: [590, 445],
    geometry: { outerWall: 28 }, doors: [{ x: 50, floor: 0, open: false, outer: true }],
    lowerDividers: [100], upperDividers: [120] }];
  const collision = createWorldCollisionSystem({ game, ground: 590, pointBlockedByCover });
  assert.equal(collision.pointBlockedByClosedDoor(140, 550, 590), true);
  assert.equal(collision.segmentBlockedByClosedDoor(80, 550, 210, 550, 590), true);
  assert.equal(collision.pointBlockedByBuildingGeometry(110, 410), true);
  game.buildings[0].doors[0].open = true;
  assert.equal(collision.pointBlockedByClosedDoor(140, 550, 590), false);
  game.obstacles = [{ type: 'barrel', x: 400, y: 590, w: 37, h: 52, dead: false }];
  const impact = collision.traceWorldImpact(350, 560, 470, 560, 590);
  assert.equal(impact.kind, 'obstacle');
  assert.equal(impact.object, game.obstacles[0]);
  assert.equal(collision.segmentBlockedByWorld(350, 560, 470, 560, 590), true);
});


test('visibility suspension resets the fixed clock and does not simulate hidden time', () => {
  const listeners = new Map();
  const documentRef = { hidden: false,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name) };
  let id = 0;
  const pending = new Map();
  const updates = [];
  const loop = createGameLoop({ update: dt => updates.push(dt), render: () => {}, documentRef,
    requestFrame: callback => { const key = ++id; pending.set(key, callback); return key; },
    cancelFrame: key => pending.delete(key) });
  const flush = timestamp => {
    const entry = pending.entries().next().value;
    assert.ok(entry, 'a frame callback is scheduled');
    pending.delete(entry[0]); entry[1](timestamp);
  };
  loop.start();
  flush(0);
  documentRef.hidden = true;
  listeners.get('visibilitychange')();
  assert.equal(loop.paused, true);
  assert.equal(pending.size, 0, 'hidden tab cancels the pending frame');
  documentRef.hidden = false;
  listeners.get('visibilitychange')();
  flush(90000);
  assert.equal(updates.length, 0, 'first frame after visibility restore only resets the clock');
  flush(90017);
  assert.equal(updates.length, 1);
  assert.equal(updates[0], 1 / 60);
  loop.stop();
  assert.equal(listeners.size, 0);
});

test('keyboard and mouse adapters route discrete and held controls through the command bus', () => {
  const events = new Map();
  const windowRef = { addEventListener: (name, callback) => events.set(name, callback),
    removeEventListener: name => events.delete(name) };
  const keys = {};
  const received = [];
  const commands = createInputCommandBus({ keys, handlers: {
    interact: () => received.push('interact'), reload: () => received.push('reload'), fire: () => received.push('fire'), selectWeapon: index => received.push(`weapon:${index}`)
  } });
  const unbindKeyboard = bindKeyboardInput({ commands, windowRef });
  const emit = (name, event) => events.get(name)?.({ preventDefault() {}, repeat: false, ...event });
  emit('keydown', { code: 'KeyD', key: 'd' });
  assert.equal(keys.forward, true);
  emit('keyup', { code: 'KeyD', key: 'd' });
  assert.equal(keys.forward, false);
  emit('keydown', { code: 'ArrowRight', key: 'ArrowRight' });
  assert.equal(keys.forward, true);
  emit('keyup', { code: 'ArrowRight', key: 'ArrowRight' });
  emit('keydown', { code: 'ArrowLeft', key: 'ArrowLeft' });
  assert.equal(keys.backward, true);
  emit('keyup', { code: 'ArrowLeft', key: 'ArrowLeft' });
  emit('keydown', { code: 'Digit3', key: '3' });
  emit('keydown', { code: 'Numpad6', key: '6' });
  emit('keydown', { code: 'KeyW', key: 'w' });
  assert.equal(keys.climb, true);
  emit('keyup', { code: 'KeyW', key: 'w' });
  emit('keydown', { code: 'KeyE', key: 'e' });
  emit('keydown', { code: 'KeyR', key: 'r' });
  assert.deepEqual(received, ['weapon:2', 'weapon:5', 'interact', 'reload']);
  unbindKeyboard();
  assert.equal(events.size, 0);

  const mouseEvents = new Map();
  const canvas = { addEventListener: (name, callback) => mouseEvents.set(name, callback),
    removeEventListener: name => mouseEvents.delete(name),
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 640, height: 360 }) };
  let aim = null, aimActive = false;
  const unbindMouse = bindMouseInput({ canvas, commands, setAim: point => { aim = point; },
    setAimActive: active => { aimActive = active; }, getState: () => 'playing', width: 1280, height: 720 });
  mouseEvents.get('pointermove')({ pointerType: 'mouse', clientX: 320, clientY: 230 });
  assert.deepEqual(aim, { x: 440, y: 360 });
  assert.equal(aimActive, true);
  mouseEvents.get('pointerdown')({ pointerType: 'mouse', button: 0 });
  assert.equal(received.at(-1), 'fire');
  mouseEvents.get('pointerleave')({ pointerType: 'mouse' });
  assert.equal(aimActive, false);

  const beforeTouch = received.length;
  mouseEvents.get('pointerdown')({ pointerType: 'touch', pointerId: 7, button: 0, clientX: 420, clientY: 230, preventDefault() {} });
  assert.deepEqual(aim, { x: 640, y: 360 }, 'touch press maps screen coordinates to the game world');
  assert.equal(received.length, beforeTouch + 1);
  assert.equal(received.at(-1), 'fire', 'a touch press aims and fires');
  mouseEvents.get('pointermove')({ pointerType: 'touch', pointerId: 7, clientX: 460, clientY: 230 });
  assert.deepEqual(aim, { x: 720, y: 360 }, 'dragging the captured touch changes aim');
  mouseEvents.get('pointerleave')({ pointerType: 'touch' });
  assert.equal(aimActive, true, 'leaving the canvas does not cancel captured touch aim');
  mouseEvents.get('pointerup')({ pointerId: 7 });
  assert.equal(aimActive, false, 'releasing the finger ends active touch aim');
  unbindMouse();
  assert.equal(mouseEvents.size, 0);
});

test('validated game state defaults to Endless and exposes a checked Story mode/chapter contract', () => {
  const { view } = makeStateBindings();
  assert.equal(view.mode, 'endless');
  assert.equal(view.chapterId, null);
  view.mode = 'story';
  view.chapterId = 'chapter-1';
  assert.equal(view.mode, 'story');
  assert.equal(view.chapterId, 'chapter-1');
  assert.throws(() => { view.mode = 'arcade'; }, /Unknown game mode/);
  assert.throws(() => { view.chapterId = 12; }, /string or null/);
});

test('game state schema exposes render-facing Story state without permitting ad-hoc keys', () => {
  const { view } = makeStateBindings();
  assert.equal(view.storyRiverState, null);
  assert.equal(view.cinematicCamera, null);
  assert.equal(view.cinematicFolder, null);
  view.storyRiverState = { gapId: 'river-gap', crossingAccess: false };
  view.cinematicCamera = { active: true, offsetX: 12, zoom: 1.08 };
  view.cinematicFolder = { active: false, x: 0, y: 512, progress: 0 };
  view.storyCinematicActive = true;
  assert.equal(view.snapshot().storyRiverState.gapId, 'river-gap');
  assert.equal(view.snapshot().storyCinematicActive, true);
  assert.throws(() => { view.storyAlertState = 'FULL_ALERT'; }, TypeError);
  assert.equal(Object.isSealed(view), true);
});


test('locked cinematic input leaves Enter and Space for dialogue advance and routes only Escape to skip', () => {
  const events = new Map();
  const received = [];
  const keys = {};
  const commands = createInputCommandBus({ keys, handlers: { cinematicSkip: () => received.push('skip') } });
  const unbind = bindKeyboardInput({ commands, windowRef: {
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: name => events.delete(name)
  } });
  commands.setLocked(true);
  const emit = code => events.get('keydown')?.({ code, key: code, repeat: false, preventDefault() {} });
  emit('Enter');
  emit('Space');
  assert.deepEqual(received, [], 'dialogue keys must not fast-forward or skip the whole scene');
  emit('Escape');
  assert.deepEqual(received, ['skip']);
  unbind();
});

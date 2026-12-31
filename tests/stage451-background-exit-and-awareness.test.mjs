import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnvironmentCollisionSystem } from '../js/modules/world/environment-collision-system.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { createGameState } from '../js/modules/core/game-state.js';
import { createRunSession } from '../js/modules/core/run-session.js';

const noop = () => {};

test('the starting AUSGANG is a hard player boundary rather than a damaging decorative prop', () => {
  const exit = { id: 'starting-secret-exit', type: 'secret_exit', x: 30, y: 590,
    w: 210, h: 280, decorative: false, solidForPlayer: true, dead: false };
  const game = { player: { x: 210, y: 590, w: 42, h: 86, floorIndex: 0 },
    obstacles: [exit], buildings: [], worldSpeed: -14.4, exitWallBlocked: false, secretWallBlocked: false, blockedOuterDoor: null, damageCooldown: 0 };
  let damageCalls = 0;
  const system = createEnvironmentCollisionSystem({ game, ground: 590,
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    hurt: () => { damageCalls++; }, detonateBarrel: noop, addParticles: noop, tone: noop });

  system.update({ playerBox: { x: 210, y: 504, w: 42, h: 86 } });
  assert.equal(game.exitWallBlocked, true);
  assert.equal(game.worldSpeed, 0);
  assert.equal(exit.x + exit.w, 209, 'the gate is clamped immediately before the player');
  assert.equal(damageCalls, 0, 'solid architecture must not damage the player');
});

test('reverse movement remains stopped while the player presses into AUSGANG and unlocks on release', () => {
  const keys = { forward: false, backward: true, crouch: false, shift: true, jump: false, climb: false };
  const player = { x: 210, y: 590, w: 42, h: 86, sprintEnergy: 1, exhausted: 0, sprintCooldown: 0,
    onGround: true, vy: 0, crouch: false, facing: 1, walk: 0, climbTargetY: null,
    stairBuildingId: null, climbLatch: false };
  const game = { player, keys, gameClock: 0, runCharge: 0, worldSpeed: 0, worldOffset: 0,
    distance: 0, score: 0, exitWallBlocked: true };
  const system = createPlayerUpdateSystem({ game, keys, ground: 590 });
  system.updateMotion({ dt: .5 });
  assert.equal(game.worldSpeed, 0, 'holding backward against the wall cannot move through it');
  keys.backward = false;
  system.updateMotion({ dt: .5 });
  assert.equal(game.exitWallBlocked, false, 'the block state clears after releasing backward');
  keys.backward = true;
  system.updateMotion({ dt: .5 });
  assert.equal(game.worldSpeed, -14.4, 'reverse sprint is again available after releasing the wall');
});

test('enemy awareness badge is drawn beside the head and flips side near the viewport edge', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /const rightX=e\.x\+e\.w\+5;/);
  assert.match(source, /const x=rightX\+9<=W\?rightX:e\.x-5;/);
  assert.match(source, /const y=e\.y-e\.h\+8;/);
  assert.doesNotMatch(source, /const x=e\.x\+e\.w\*\.5,y=e\.y-e\.h-17/);
});

test('Endless retains the original distant fortress landmark while Story swaps to authored perimeter, river and sawmill backdrops', async () => {
  const source = await readFile(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  assert.match(source, /function selectStoryBackgroundZone\(gameMode, worldDistance, storyRiverState = null\)/);
  assert.match(source, /if \(gameMode !== 'story'\) return 'endless'/);
  assert.match(source, /if \(d >= 8420 && storyRiverState\?\.riverCrossed === true\) return 'sawmill'/);
  assert.match(source, /drawStoryPerimeterBackdrop/);
  assert.match(source, /drawStoryRiverBackdrop/);
  assert.match(source, /drawStorySawmillBackdrop/);
  assert.match(source, /const castleX=i\*1320\+160, castleScale=1\.08;[\s\S]*?drawCastleLandmark\(castleX,GROUND\+STORY_CASTLE_SPRITE_SINK\*castleScale,castleScale\)[\s\S]*?drawCastleSideSupport\(castleX,castleScale,1\)/,
    'the Endless castle remains the original landmark, with extended masonry side supports to the road baseline');
  assert.doesNotMatch(source, /Deep footing overlaps the ridge top/);
});

test('the initial exit is registered as a non-decorative solid player blocker', async () => {
  const source = await readFile(new URL('../js/modules/core/run-session.js', import.meta.url), 'utf8');
  assert.match(source, /decorative: false, solidForPlayer: true/);
  assert.match(source, /game\.exitWallBlocked = false/);
  assert.match(source, /game\.secretWallBlocked = false/);
});


test('starting a new run resets exitWallBlocked through the sealed game-state facade', () => {
  const values = {
    state: 'start', mode: 'endless', chapterId: null, keys: {}, mouseAim: null, mouseAimActive: false, exitWallBlocked: true, secretWallBlocked: false, blockedOuterDoor: null, deathSequence: null,
    gameClock: 12, hudTimer: 0, nextBuildingDistance: 520, buildingSerial: 1,
    distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 520, flash: 0, shake: 0,
    enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [],
    unlocked: [true, false, false, false, false, false, false], player: {}, weapons: [],
    weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  };
  const bindings = new Proxy({}, {
    get: (_target, key) => Object.prototype.hasOwnProperty.call(values, key)
      ? ({ get: () => values[key], set: value => { values[key] = value; } })
      : undefined
  });
  const game = createGameState(bindings);
  assert.equal(Object.isExtensible(game), false, 'the public state facade remains sealed');
  assert.equal(game.exitWallBlocked, true);
  assert.equal(game.secretWallBlocked, false);
  assert.equal(game.blockedOuterDoor, null);
  const blockedEntry = { buildingId: 'entry-test', floor: 0, worldX: 240 };
  assert.doesNotThrow(() => { game.blockedOuterDoor = blockedEntry; },
    'the sealed facade declares and accepts the exterior-door interaction reference');
  assert.equal(game.blockedOuterDoor, blockedEntry);
  assert.throws(() => { game.blockedOuterDoor = 'invalid'; }, /must be an object or null/);
  game.blockedOuterDoor = null;

  const session = createRunSession({
    game,
    createPlayerState: () => ({ fresh: true }),
    runSeedManager: { beginRun: () => 1234 },
    resetRandomStreams: () => {},
    progressionSystem: { reset: () => {} },
    noDamageKillStreak: { reset: () => {} },
    weapons: [], weaponDefinitions: [], resetWeaponRuntime: () => {},
    updateHud: () => {}
  });

  assert.doesNotThrow(() => session.reset());
  assert.equal(game.exitWallBlocked, false, 'the exit collision flag resets for a new run');
  assert.equal(game.secretWallBlocked, false, 'the weak-wall block flag is declared and reset on the sealed state facade');
  assert.equal(game.blockedOuterDoor, null, 'the exact exterior entry reference resets on the sealed state facade');
  assert.equal(game.player.fresh, true);
});


test('sealed game-state facade accepts secret wall collision state without mutation errors', () => {
  const values = {
    state: 'playing', mode: 'endless', chapterId: null, keys: {}, mouseAim: null, mouseAimActive: false,
    exitWallBlocked: false, secretWallBlocked: false, blockedOuterDoor: null, deathSequence: null, gameClock: 0, hudTimer: 0,
    nextBuildingDistance: 500, buildingSerial: 1, distance: 0, score: 0,
    worldSpeed: 12, worldOffset: 0, runCharge: 0, spawnTimer: 1, coverTimer: 1,
    healthNext: 500, flash: 0, shake: 0, enemies: [], covers: [],
    obstacles: [{ type: 'secret_weak_wall', x: 100, y: 500, w: 30, h: 90, floorIndex: 0, dead: false }],
    pickups: [], bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [],
    visualFx: [], drops: [], buildings: [], unlocked: [true], player: { floorIndex: 0 },
    weapons: [], weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  };
  const bindings = new Proxy({}, { get: (_target, key) => Object.prototype.hasOwnProperty.call(values, key)
    ? ({ get: () => values[key], set: value => { values[key] = value; } }) : undefined });
  const game = createGameState(bindings);
  const system = createEnvironmentCollisionSystem({ game, ground: 590,
    rectHit: (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y,
    hurt: noop, detonateBarrel: noop, addParticles: noop, tone: noop });
  assert.doesNotThrow(() => system.update({ playerBox: { x: 105, y: 510, w: 40, h: 75 } }));
  assert.equal(game.secretWallBlocked, true);
  assert.equal(game.worldSpeed, 0);
  assert.doesNotThrow(() => system.update({ playerBox: { x: 20, y: 510, w: 40, h: 75 } }));
  assert.equal(game.secretWallBlocked, false);
  assert.equal(game.blockedOuterDoor, null);
});

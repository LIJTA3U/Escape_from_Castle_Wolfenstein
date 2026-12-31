import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBypassRouteSurfaceY } from '../js/modules/world/building-update-system.js';
import { intersectsWorldViewport } from '../js/modules/world/world-renderer.js';
import { createEnvironmentCollisionSystem } from '../js/modules/world/environment-collision-system.js';
import { clampWorldSpeedToStoryBossArena, createPlayerUpdateSystem, PLAYER_RUNUP_JUMP_VELOCITY, PLAYER_NORMAL_JUMP_VELOCITY } from '../js/modules/player/player-update-system.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';
import { createCampaignSaveSystem, CAMPAIGN_SAVE_STORAGE_KEY } from '../js/modules/story/campaign-save.js';
import { traceTeslaRayEndpoint } from '../js/modules/player/player-actions.js';
import { advanceProjectileMotion, advanceEnemyProjectile } from '../js/modules/combat/projectile-system.js';
import { getStoryCastlePresentation } from '../js/modules/world/world-renderer-systems.js';
import { STORY_RIVER_BRIDGE_MIN_LENGTH_METRES, STORY_RIVER_BRIDGE_WATER_OFFSET } from '../js/modules/story/story-river-system.js';
import { STORY_CASTLE_SPRITE_SINK } from '../js/modules/world/world-renderer-systems.js';
import { selectScribeSpriteFrame } from '../js/modules/enemies/scribe-sprite-atlas.js';

const GROUND = 590;
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function makeCollisionGame({ feetY, x = 700, routeY = 430 } = {}) {
  const player = { x: 210, y: feetY, w: 42, h: 72, floorIndex: 0, hp: 5, vx: 0, riverDrowned: false };
  const gap = { id: 'chapter1-river-gap', x: 100, y: GROUND - 18, w: 16667, h: 330, dead: false, decorative: true };
  const water = { id: 'chapter1-river-water', type: 'story_river_water', x: 100, y: GROUND + STORY_RIVER_BRIDGE_WATER_OFFSET,
    w: 16667, h: 320, dead: false, decorative: true };
  const deck = { id: 'chapter1-bridge-deck', type: 'bypass_route', storyBridgeDeck: true,
    x: 100, w: 17507, platformY: routeY, transitionRampLength: 420, active: true, dead: false };
  return { player, distance: 0, worldSpeed: 10, damageCooldown: 0, deathSequence: null,
    storyRiverState: { gapId: gap.id, blockedAtBank: false }, obstacles: [gap, water, deck],
    buildings: [], covers: [], hazards: [], notice: '', shake: 0 };
}

function makeCollisionSystem(game, hurtCalls) {
  return createEnvironmentCollisionSystem({ game, ground: GROUND, rectHit: overlaps,
    hurt: (...args) => { hurtCalls.push(args); game.player.hp = 0; return true; },
    detonateBarrel() {}, destroyObstacle: () => false, addParticles() {}, tone() {} });
}

test('the rebuilt story bridge has a real 1,250 m main span and smooth, grounded approaches', () => {
  assert.equal(STORY_RIVER_BRIDGE_MIN_LENGTH_METRES, 1250);
  const route = { x: 100, w: 16667 + 840, platformY: 430, transitionRampLength: 420 };
  const leftBank = getBypassRouteSurfaceY(route, 100, GROUND).surfaceY;
  const leftMiddle = getBypassRouteSurfaceY(route, 310, GROUND).surfaceY;
  const deck = getBypassRouteSurfaceY(route, 520, GROUND).surfaceY;
  const farMiddle = getBypassRouteSurfaceY(route, route.x + route.w - 210, GROUND).surfaceY;
  const farBank = getBypassRouteSurfaceY(route, route.x + route.w, GROUND).surfaceY;
  assert.equal(leftBank, GROUND);
  assert.ok(leftMiddle < GROUND && leftMiddle > deck, 'the entrance ramps gradually above the river');
  assert.equal(deck, 430);
  assert.ok(farMiddle > deck && farMiddle < GROUND, 'the exit ramp smoothly returns to the far bank');
  assert.equal(farBank, GROUND);
  assert.ok(route.w > 16667, 'the two 420 px ramps extend beyond the 1,250 m river span');
});

test('Story castle uses the exact same x/y anchor as Endless and only recedes in scale', () => {
  const near = getStoryCastlePresentation(0, GROUND);
  const middle = getStoryCastlePresentation(6000, GROUND);
  const far = getStoryCastlePresentation(14000, GROUND);
  for (const item of [near, middle, far]) { assert.equal(item.x, 160); assert.equal(item.y, GROUND); }
  assert.equal(near.scale, 1.08);
  assert.ok(near.scale > middle.scale && middle.scale > far.scale);
  assert.equal(STORY_CASTLE_SPRITE_SINK, 50, 'the sprite is clipped at the road plane and side piers extend to ground');
  const source = readFileSync(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  assert.match(source, /ctx\.rect\(0,0,W,Math\.min\(H,GROUND\+7\)\)/);
  assert.match(source, /drawCastleBackgroundLandmark\(presentation\.x, presentation\.y \+ spriteSink, presentation\.scale\)/);
  assert.match(source, /drawCastleBackgroundLandmark\(castleX,GROUND\+STORY_CASTLE_SPRITE_SINK\*castleScale,castleScale\)/);
});

test('bridge water begins close under the truss so the moving river is visible', () => {
  const game = makeCollisionGame({ feetY: 430 });
  const water = game.obstacles.find(item => item.id === 'chapter1-river-water');
  assert.equal(water.y, GROUND + 24);
  assert.equal(STORY_RIVER_BRIDGE_WATER_OFFSET, 24);
});

test('a player above the raised bridge can run or jump without being treated as submerged', () => {
  const game = makeCollisionGame({ feetY: 380 });
  const hurtCalls = [];
  const system = makeCollisionSystem(game, hurtCalls);
  system.update({ playerBox: { x: 680, y: 308, w: 42, h: 72 } });
  assert.equal(game.worldSpeed, 10);
  assert.equal(game.storyRiverState.blockedAtBank, false);
  assert.equal(game.player.riverDrowned, false);
  assert.deepEqual(hurtCalls, []);
});

test('falling below the raised deck reaches the water and cannot land on an invisible ground plane', () => {
  const game = makeCollisionGame({ feetY: 720 });
  const hurtCalls = [];
  const system = makeCollisionSystem(game, hurtCalls);
  system.update({ playerBox: { x: 680, y: 648, w: 42, h: 72 } });
  assert.equal(game.worldSpeed, 0, 'forward motion is stopped at the unsupported river section');
  assert.equal(game.player.riverDrowned, true);
  assert.deepEqual(hurtCalls, [[5, 'drowning']]);
});

test('the Scribe arena lock clamps both forward and reverse world scroll at exact bridge bounds', () => {
  const game = { distance: 100, worldSpeed: 10,
    player: { storyBossLock: { active: true, bossId: 'chapter1-scribe-boss', minDistance: 99.7, maxDistance: 100.3 } } };
  clampWorldSpeedToStoryBossArena(game, 1 / 60);
  assert.ok(Math.abs(game.distance + game.worldSpeed * .075 - 100.3) < 1e-8);
  game.worldSpeed = -10;
  clampWorldSpeedToStoryBossArena(game, 1 / 60);
  assert.ok(Math.abs(game.distance + game.worldSpeed * .075 - 99.7) < 1e-8);
  game.player.storyBossLock = null;
  game.worldSpeed = 8;
  clampWorldSpeedToStoryBossArena(game, 1 / 60);
  assert.equal(game.worldSpeed, 8, 'movement is unrestricted outside the boss arena');
});

test('Tesla ray terminates before the first opaque blocker and does not render through it', () => {
  const hit = traceTeslaRayEndpoint(0, 0, 0, 230, x => x >= 101, 8);
  assert.equal(hit.blocked, true);
  assert.ok(hit.x < 101 && hit.x >= 97, `ray should stop immediately before the wall (x=${hit.x})`);
  const clear = traceTeslaRayEndpoint(0, 0, 0, 230, () => false, 8);
  assert.equal(clear.blocked, false);
  assert.equal(clear.x, 230);
});

test('ballistic projectile gravity is frame-size invariant and advances vertical velocity', () => {
  const oneFrame = { x: 0, y: 0, vx: 2, vy: -1, gravity: .5, life: 4 };
  const splitFrames = { ...oneFrame };
  advanceProjectileMotion(oneFrame, .2, { gravity: true });
  advanceProjectileMotion(splitFrames, .1, { gravity: true });
  advanceProjectileMotion(splitFrames, .1, { gravity: true });
  assert.ok(Math.abs(oneFrame.x - splitFrames.x) < 1e-9);
  assert.ok(Math.abs(oneFrame.y - splitFrames.y) < 1e-9);
  assert.ok(Math.abs(oneFrame.vy - splitFrames.vy) < 1e-9);
  assert.equal(oneFrame.vy, 5);
  const enemyProjectile = { x: 0, y: 0, vx: 0, vy: 0, gravity: .25, life: 1 };
  advanceEnemyProjectile(enemyProjectile, .1);
  assert.equal(enemyProjectile.vy, 1.5);
  assert.equal(enemyProjectile.y, 4.5);
});

test('Scribe sprite selection reaches idle, walk, all cast triggers, hit and defeat states', () => {
  assert.equal(selectScribeSpriteFrame({}, 0).animation, 'idle');
  assert.equal(selectScribeSpriteFrame({ walkBlend: 1 }, .2).animation, 'walk');
  assert.equal(selectScribeSpriteFrame({ scribeCastTimer: .2 }, .2).animation, 'cast');
  assert.equal(selectScribeSpriteFrame({ scribeShieldActive: true }, .2).animation, 'cast');
  assert.equal(selectScribeSpriteFrame({ scribePhaseShiftActive: true }, .2).animation, 'cast');
  assert.equal(selectScribeSpriteFrame({ scribeBlackSunAbsorbing: true }, .2).animation, 'cast');
  assert.equal(selectScribeSpriteFrame({ hit: .1 }, .2).animation, 'hit');
  assert.equal(selectScribeSpriteFrame({ hp: 0 }, .2).animation, 'defeat');
});


test('very long river and bridge entities stay rendered while any part remains in the viewport', () => {
  const bridge = { x: -17500, w: 17507 };
  const water = { x: -16600, w: 16667 };
  assert.equal(intersectsWorldViewport(bridge, 1280, 120), true,
    'the far end remains visible although the left edge has scrolled far off-screen');
  assert.equal(intersectsWorldViewport(water, 1280, 120), true);
  assert.equal(intersectsWorldViewport({ x: -2000, w: 300 }, 1280, 120), false,
    'ordinary scenery fully behind camera is still culled');
  assert.equal(intersectsWorldViewport({ x: 1300, w: 100 }, 1280, 120), true,
    'ordinary scenery just ahead of camera stays in view');
});


test('river background leaves an open air gap between the upper banks and the lower water plane', () => {
  const rendererSource = readFileSync(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  const riverBackdrop = rendererSource.slice(rendererSource.indexOf('function drawStoryRiverBackdrop'),
    rendererSource.indexOf('function drawStorySawmillBackdrop'));
  assert.doesNotMatch(riverBackdrop, /fillRect\(0,\s*GROUND,\s*W,\s*H\s*-\s*GROUND\)/,
    'the previous full-width ground slab made the player appear to run across the river');
  assert.match(riverBackdrop, /bankFill\(-Infinity,gapLeft\)/);
  assert.match(riverBackdrop, /bankFill\(gapRight,Infinity\)/);
});


test('new run-up vault wall is a tall, spawned world obstacle', () => {
  assert.deepEqual(getObstacleDimensions('runup_vault_wall'), [104, 214]);
  const game = { distance: 900, obstacles: [], covers: [], buildings: [], pickups: [] };
  const spawn = createEnvironmentSpawnSystem({ game, width: 1280, ground: GROUND,
    random: () => .5, rand: (a, b) => a + (b - a) * .5,
    getObstacleDimensions, createVerticalCover, spawnEnemy: () => null, chooseEnemyType: () => 0 });
  assert.equal(spawn.spawnObstacle(100, 'runup_vault_wall'), true);
  assert.equal(game.obstacles.at(-1).type, 'runup_vault_wall');
  assert.equal(game.obstacles.at(-1).h, 214);
});

test('only a qualified run-up jump receives the higher vault impulse', () => {
  const make = ({ forward, charge, speed }) => {
    const player = createPlayerState({ x: 210, y: GROUND });
    const keys = { forward, jump: true };
    const game = { player, keys, worldSpeed: speed, runCharge: charge, gameClock: 0,
      worldOffset: 0, distance: 0, score: 0, obstacles: [], deathSequence: null };
    const system = createPlayerUpdateSystem({ game, keys, ground: GROUND });
    system.updateMotion({ dt: 1 / 60 });
    return player;
  };
  const qualified = make({ forward: true, charge: .7, speed: 14 });
  assert.equal(qualified.runupJumping, true);
  assert.ok(Math.abs(qualified.vy - (PLAYER_RUNUP_JUMP_VELOCITY + 34 / 60)) < 1e-9);
  const ordinary = make({ forward: false, charge: 0, speed: 0 });
  assert.equal(ordinary.runupJumping, false);
  assert.ok(Math.abs(ordinary.vy - (PLAYER_NORMAL_JUMP_VELOCITY + 34 / 60)) < 1e-9);
});

test('run-up vault wall blocks a standing jump and permits a qualified running jump', () => {
  const wall = { id: 'runup-wall-test', type: 'runup_vault_wall', x: 220, y: GROUND - 214, w: 104, h: 214 };
  const create = player => {
    const game = { player, obstacles: [wall], worldSpeed: 14, damageCooldown: 0, deathSequence: null,
      notice: '', shake: 0 };
    const hurtCalls = [];
    const system = createEnvironmentCollisionSystem({ game, ground: GROUND, rectHit: overlaps,
      hurt: (...args) => { hurtCalls.push(args); return true; }, detonateBarrel() {},
      destroyObstacle: () => false, addParticles() {}, tone() {} });
    return { game, hurtCalls, system };
  };
  const ordinary = create({ runupJumping: false, runupJumpTimer: 0, runupJumpCharge: 0, runupJumpSpeed: 0, vy: -14 });
  ordinary.system.update({ playerBox: { x: 210, y: 500, w: 42, h: 86 } });
  assert.equal(ordinary.game.worldSpeed, 14, 'failed vault contact does not brake movement');
  assert.equal(ordinary.game.player.vy, 0);
  assert.deepEqual(ordinary.hurtCalls, [[1, 'obstacle-contact']], 'a failed vault attempt also hurts on physical contact');
  assert.match(ordinary.game.notice, /РАЗБЕГ И ПРЫЖОК/);

  const runner = create({ runupJumping: true, runupJumpTimer: .7, runupJumpCharge: .8, runupJumpSpeed: 14, vy: -4 });
  runner.system.update({ playerBox: { x: 210, y: 288, w: 42, h: 86 } });
  assert.equal(wall.runupPassedByPlayer, true);
  assert.equal(runner.game.worldSpeed, 14);
  runner.system.update({ playerBox: { x: 330, y: 350, w: 42, h: 86 } });
  assert.equal(wall.runupPassedByPlayer, false, 'the pass token is released after the wall is behind the player');
});

test('Thulian medallion dropped and collected flags survive campaign save reload', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const save = createCampaignSaveSystem({ storage });
  assert.equal(save.setBossState({ scribeMedallionDropped: true }), true);
  assert.equal(save.setBossState({ scribeMedallionCollected: true }), true);
  const reloaded = createCampaignSaveSystem({ storage }).getState();
  assert.equal(reloaded.boss.scribeMedallionDropped, true);
  assert.equal(reloaded.boss.scribeMedallionCollected, true);
  assert.ok(values.has(CAMPAIGN_SAVE_STORAGE_KEY));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createPlayerDamageController } from '../js/modules/player/player-damage-controller.js';
import { updatePlayerDeathSequence, updateDeadPlayerFall } from '../js/modules/player/player-death-sequence.js';
import { resolveCanvasDeathPose } from '../js/modules/player/player-renderer.js';
import { selectBlazkowiczActionSpriteFrame } from '../js/modules/player/player-sprite-atlas.js';

const GROUND = 590;
const quiet = () => {};

function makeDamageGame() {
  return {
    player: { x: 120, y: GROUND, floorY: GROUND, w: 42, hp: 100, deathPose: false },
    score: 125, distance: 80, damageCooldown: 0, notice: '', flash: 0, shake: 0,
    keys: { left: true, right: true }, visualFx: [], gameClock: 0, deathSequence: null
  };
}

function killWithCause(cause) {
  const game = makeDamageGame();
  const calls = { streak: 0, complete: 0, overlay: 0, hud: 0 };
  const particleCalls = [];
  const controller = createPlayerDamageController({
    game,
    applyDamage: () => ({ applied: true, defeated: true, armorAbsorbed: false, cooldown: 0 }),
    noDamageKillStreak: { reset: () => { calls.streak += 1; } },
    recordSystem: { save: (score, distance) => ({ score, distance }) },
    getGameLifecycle: () => ({ gameOver: () => { calls.complete += 1; } }),
    showOverlay: name => { if (name === 'gameover') calls.overlay += 1; },
    updateHud: () => { calls.hud += 1; },
    tone: quiet, addParticles: (...args) => { particleCalls.push(args); }, navigatorRef: null
  });
  controller.hurt(1, cause);
  return { game, calls, particleCalls };
}

test('deathSequence is a declared mutable slot on the sealed game-state facade', async () => {
  const { createGameState } = await import('../js/modules/core/game-state.js');
  const names = [
    'state','keys','mouseAim','mouseAimActive','exitWallBlocked','secretWallBlocked','blockedOuterDoor','deathSequence',
    'gameClock','hudTimer','nextBuildingDistance','buildingSerial','distance','score','worldSpeed','worldOffset',
    'runCharge','spawnTimer','coverTimer','healthNext','flash','shake','enemies','covers','obstacles','pickups','bullets',
    'enemyBullets','hazards','particles','muzzleFlashes','visualFx','drops','buildings','unlocked','player','weapons','mode','chapterId',
    'weaponIndex','attackCooldown','meleeCooldown','damageCooldown','notice'
  ];
  const values = Object.fromEntries(names.map(name => [name, null]));
  Object.assign(values, {
    state: 'playing', mode: 'endless', chapterId: null, keys: {}, mouseAim: null, mouseAimActive: false, exitWallBlocked: false,
    secretWallBlocked: false, blockedOuterDoor: null, deathSequence: null,
    gameClock: 0, hudTimer: 0, nextBuildingDistance: 1, buildingSerial: 1, distance: 0,
    score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 0, coverTimer: 0,
    healthNext: 1, flash: 0, shake: 0, enemies: [], covers: [], obstacles: [], pickups: [],
    bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [],
    drops: [], buildings: [], unlocked: [true], player: {}, weapons: [], weaponIndex: 0,
    attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  });
  const bindings = Object.fromEntries(names.map(name => [name, {
    get: () => values[name], set: value => { values[name] = value; }
  }]));
  const game = createGameState(bindings);
  assert.equal(Object.isExtensible(game), false);
  game.deathSequence = { elapsed: 0, remaining: 3.5, explosive: true };
  game.deathSequence.elapsed += .25;
  assert.equal(game.deathSequence.elapsed, .25);
});

test('mine and explosion deaths create an ash mound and retain the 3.5-second tableau', () => {
  for (const cause of ['mine', 'explosion', 'mine-explosion', 'grenade-impact', 'panzerfaust-impact', 'barrel-blast']) {
    const { game, particleCalls } = killWithCause(cause);
    assert.equal(game.deathSequence.remaining, 3.5);
    assert.equal(game.deathSequence.elapsed, 0);
    assert.equal(game.deathSequence.explosive, true, `${cause} is an explosive death cause`);
    assert.equal(game.shake, 2, 'death shake is one quarter of the previous 8px hit shake');
    assert.equal(game.player.deathPose, true);
    assert.equal(game.visualFx[0].kind, 'playerAshPile');
    assert.equal(game.visualFx[0].life, 3.5);
  }
});

test('explosive death sequence advances, then completes exactly once after 3.5 seconds', () => {
  const { game, calls } = killWithCause('mine');
  const sequence = game.deathSequence;
  let effectDt = 0;
  let hudUpdates = 0;
  let fallUpdates = 0;
  updatePlayerDeathSequence(game, 1, {
    updateEffects: dt => { effectDt += dt; }, updateHud: () => { hudUpdates += 1; },
    updateDeathFall: dt => { fallUpdates += dt; }
  });
  assert.equal(sequence.elapsed, 1);
  assert.equal(sequence.remaining, 2.5);
  assert.equal(calls.complete, 0);
  updatePlayerDeathSequence(game, 2.5, {
    updateEffects: dt => { effectDt += dt; }, updateHud: () => { hudUpdates += 1; },
    updateDeathFall: dt => { fallUpdates += dt; }
  });
  assert.equal(game.deathSequence, null);
  assert.equal(calls.complete, 1);
  assert.equal(calls.overlay, 1);
  assert.equal(calls.hud, 2);
  assert.equal(hudUpdates, 2);
  assert.equal(effectDt, 3.5);
  assert.equal(fallUpdates, 3.5, 'death keeps applying vertical physics throughout the death tableau');
  updatePlayerDeathSequence(game, 1, { updateEffects: quiet, updateHud: quiet });
  assert.equal(calls.complete, 1, 'completion cannot fire twice');
});

test('a player killed in mid-air keeps falling and lands on the first floor below', () => {
  const player = { x: 180, y: 418, w: 42, h: 86, vy: 8, onGround: false,
    floorIndex: 1, crouchJump: true, verticalPlatformId: null };
  const game = { player, buildings: [{ x: 100, w: 420, floorYs: [GROUND, 445] }], obstacles: [] };
  let ticks = 0;
  while (!player.onGround && ticks < 20) {
    updateDeadPlayerFall(game, .05, { ground: GROUND });
    ticks += 1;
  }
  assert.ok(ticks > 0 && ticks < 20, 'fall advances over multiple simulation steps');
  assert.equal(player.y, 445, 'the body lands on the upper floor rather than falling through it');
  assert.equal(player.floorIndex, 1);
  assert.equal(player.vy, 0);
  assert.equal(player.onGround, true);
  assert.equal(player.crouchJump, false);
});

test('airborne death during an exterior-window exit does not land back on the building facade', () => {
  const player = { x: 190, y: 380, w: 42, h: 86, vy: 5, onGround: false,
    windowExitTransit: { buildingId: 'window-building', side: 'right', floorIndex: 1 } };
  const game = { player, buildings: [{ id: 'window-building', x: 100, w: 400, floorYs: [590, 398] }], obstacles: [] };
  updateDeadPlayerFall(game, .1, { ground: GROUND });
  assert.ok(player.y > 398 && player.y < GROUND, 'the corpse continues falling past the building interior floor');
  assert.equal(player.onGround, false);
});

test('death fall does not move a player who died while already grounded', () => {
  const player = { x: 180, y: GROUND, w: 42, h: 86, vy: 0, onGround: true };
  const game = { player, buildings: [], obstacles: [] };
  assert.equal(updateDeadPlayerFall(game, .1, { ground: GROUND }), false);
  assert.equal(player.y, GROUND);
});

test('Canvas death pose eases into a final prone rotation', () => {
  const first = resolveCanvasDeathPose(0), mid = resolveCanvasDeathPose(.54), last = resolveCanvasDeathPose(1.1);
  assert.equal(first.rotation, 0);
  assert.ok(mid.rotation < 0 && mid.rotation > -1.28);
  assert.equal(last.rotation, -1.28);
  assert.equal(last.settled, true);
});

test('normal non-explosive death remains a corpse instead of converting to ash', () => {
  const { game } = killWithCause('weapon');
  assert.equal(game.deathSequence.explosive, false);
  assert.equal(game.visualFx[0].kind, 'playerDeathBlood');
});

test('death sprite animates impact and collapse before the final prone frame', () => {
  const first = selectBlazkowiczActionSpriteFrame({ player: { hp: 0 }, deathSequence: { elapsed: .15 } });
  const second = selectBlazkowiczActionSpriteFrame({ player: { hp: 0 }, deathSequence: { elapsed: .55 } });
  const final = selectBlazkowiczActionSpriteFrame({ player: { hp: 0 }, deathSequence: { elapsed: 1.1 } });
  assert.equal(first.atlasFrame, 36);
  assert.equal(second.atlasFrame, 37);
  assert.equal(final.atlasFrame, 41);
});

test('player death early-return still supplies finite building update coordinates', () => {
  const player = createPlayerState({ x: 110, y: GROUND });
  player.deathPose = true;
  const game = {
    player, deathSequence: null, gameClock: 0, worldSpeed: 18, worldOffset: 0,
    distance: 0, score: 0, buildings: [], obstacles: [], notice: '', blockedOuterDoor: null
  };
  const motion = createPlayerUpdateSystem({ game, keys: {}, ground: GROUND, tone: quiet });
  const frame = { dt: 1 / 60 };
  motion.updateMotion(frame);
  assert.equal(frame.scroll, 0);
  assert.equal(frame.previousPlayerY, GROUND);
  const buildings = createBuildingUpdateSystem({
    game, ground: GROUND, playerBox: () => ({ x: player.x, y: player.y - 86, w: 42, h: 86 }),
    getBuildingFloorY: () => GROUND, updateStairTraversal: quiet
  });
  assert.doesNotThrow(() => buildings.update(frame));
});

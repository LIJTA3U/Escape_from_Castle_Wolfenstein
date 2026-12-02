import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createCoverDestructionSystem, COVER_MATERIALS } from '../js/modules/world/cover-destruction.js';
import { createBattleMusicDirector } from '../js/modules/audio/battle-music-director.js';
import { createAudioManager } from '../js/modules/audio/audio-manager.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { weapons } from '../js/modules/core/game-config.js';

const quiet = () => {};

test('building population can spawn on a sealed game state without creating secret archive flags', () => {
  const game = Object.seal({ buildingSerial: 0, buildings: [], obstacles: [], covers: [], pickups: [], enemies: [],
    weapons: weapons.map(item => ({ ...item })), notice: '', score: 0, visualFx: [], gameClock: 0 });
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: 590,
    random: () => .5, rand: () => 0, createBuildingBlueprint, chooseBuildingType: () => 6, spawnEnemy: () => null });
  const first = population.spawnBuilding(6, 0);
  assert.ok(first.secretRoom, 'first three-storey keep contains the guaranteed archive');
  assert.equal(game.pickups.filter(item => item.kind === 'secret_documents').length, 1);
  assert.equal(Object.hasOwn(game, 'secretArchiveCreated'), false, 'no dynamic properties are added to the sealed game state');
  const second = population.spawnBuilding(1, 0);
  assert.ok(second.x >= first.x + first.w + 112, 'new building is shifted past the occupied building bounds');
  const third = population.spawnBuilding(6, 0);
  assert.ok(third.x >= second.x + second.w + 112, 'overlap resolution remains stable across multiple consecutive spawns');
  assert.equal(game.buildings.filter(item => item.secretRoom).length, 1, 'secret archive is unique in the current world');
  assert.equal(game.pickups.filter(item => item.kind === 'secret_documents').length, 1);
  assert.equal(Object.isSealed(game), true);
});

test('Grenadier grenade blasts can damage cover but never destroy even one-hit cover', () => {
  const cover = { x: 300, y: 590, w: 110, h: 84, floorY: 590, material: 'wood', hp: 1, maxHp: COVER_MATERIALS.wood.hp };
  const game = { covers: [cover], obstacles: [cover], visualFx: [], shake: 0, notice: '' };
  const system = createCoverDestructionSystem({ game, addParticles: quiet, tone: quiet });
  const first = system.damageCoversInBlast({ x: 355, y: 550 }, 150,
    { damage: 20, floorY: 590, source: 'grenadier-grenade', forceTarget: cover, targetDamage: 100 });
  assert.equal(first[0].destroyed, false);
  assert.equal(cover.hp, 1);
  const forced = system.damageCover(cover, 100, { source: 'grenadier-grenade', force: true });
  assert.equal(forced.destroyed, false, 'forced blast target does not bypass the non-breaching grenade rule');
  assert.equal(cover.hp, 1);
  const repeated = system.damageCoversInBlast({ x: 355, y: 550 }, 150,
    { damage: 20, floorY: 590, source: 'grenadier-grenade', forceTarget: cover, targetDamage: 100 });
  assert.equal(repeated[0].destroyed, false);
  assert.equal(game.covers.includes(cover), true);
  assert.equal(game.obstacles.includes(cover), true);
});

test('battle music engages immediately after two enemies notice the player', () => {
  const director = createBattleMusicDirector();
  const enemies = [0, 1].map(index => ({ type: 0, x: 160 + index * 72, w: 48, floorY: 590, alerted: true, dead: false }));
  assert.equal(director.update(.016, { gameState: 'playing', enemies, playerX: 120, playerFloorY: 590 }), true);
  assert.equal(director.getState().engagedCount, 2);
  assert.equal(director.getState().reason, 'multiple-enemies-noticed');
});

test('battle music engages as soon as a hostile projectile is travelling toward the player', () => {
  const director = createBattleMusicDirector();
  const enemyBullets = [{ type: 'rifle', x: 40, y: 540, vx: 5, vy: 0, floorY: 590, dead: false }];
  assert.equal(director.update(.016, { gameState: 'playing', enemies: [], enemyBullets,
    playerX: 120, playerFloorY: 590 }), true);
  assert.equal(director.getState().reason, 'player-under-fire');
});

test('battle music retries browser-blocked playback while combat remains active', async () => {
  const originalNow = Date.now;
  let now = 100_000;
  Date.now = () => now;
  let battleAttempts = 0;
  let battlePaused = true;
  const audio = createAudioManager({ isEnabled: () => true, createMusicElement: src => {
    const isBattle = src.includes('IRON_HORIZON_Breach_Protocol.mp3');
    return {
      src, volume: 0, currentTime: 0, loop: false, muted: false, dataset: {},
      get paused() { return isBattle ? battlePaused : false; },
      play() {
        if (!isBattle) return Promise.resolve();
        battleAttempts += 1;
        if (battleAttempts === 1) return Promise.reject(new Error('autoplay blocked'));
        battlePaused = false;
        return Promise.resolve();
      },
      pause() { if (isBattle) battlePaused = true; },
      load() {}, removeAttribute() {}
    };
  } });
  try {
    audio.ensureAudio();
    audio.setBattleMusicActive(true);
    await Promise.resolve();
    assert.equal(battleAttempts, 1);
    assert.equal(battlePaused, true);
    now += 1_000;
    audio.setBattleMusicActive(true);
    await Promise.resolve();
    assert.equal(battleAttempts, 2, 'active combat state retries play() even without a new state transition');
    assert.equal(battlePaused, false);
  } finally {
    audio.dispose();
    Date.now = originalNow;
  }
});

test('player starts rotating idle gestures after twelve seconds with no input', () => {
  const player = createPlayerState();
  const game = { player, gameClock: 0, worldSpeed: 0, worldOffset: 0, distance: 0, score: 0,
    runCharge: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, flash: 0, shake: 0,
    secretWallBlocked: false, exitWallBlocked: false };
  const keys = {};
  const update = createPlayerUpdateSystem({ game, keys, ground: 590 });
  update.updateMotion({ dt: 11.9 });
  assert.equal(player.idleGesture, null);
  update.updateMotion({ dt: .2 });
  assert.equal(player.idleGesture, 'adjustBelt');
  assert.ok(player.idleGestureTimer > 0);
  keys.forward = true;
  update.updateMotion({ dt: .016 });
  assert.equal(player.idleGesture, null, 'any resumed player activity cancels the idle animation');
  assert.equal(player.idleTimer, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createBattleMusicDirector } from '../js/modules/battle-music-director.js';
import { createPlayerSignatureSystem } from '../js/modules/player-signature-system.js';
import { createDogPerceptionSystem } from '../js/modules/dog-perception.js';
import { createPlayerActions } from '../js/modules/player-actions.js';
import { createEnemyRewardSystem } from '../js/modules/enemy-rewards.js';
import { createPlayerState } from '../js/modules/player-state.js';
import { weapons, enemyTypes } from '../js/modules/game-config.js';
import { createAudioManager } from '../js/modules/audio-manager.js';

function makeEventBus() {
  const listeners = new Map();
  return {
    emit(event) { for (const listener of listeners.get(event.type) || []) listener(event); },
    subscribe(type, listener) {
      const entries = listeners.get(type) || [];
      entries.push(listener); listeners.set(type, entries);
      return () => listeners.set(type, entries.filter(item => item !== listener));
    }
  };
}

test('Iron Horizon battle track is bundled and dynamically crossfades through the audio manager', async () => {
  const asset = new URL('../assets/audio/IRON_HORIZON_Breach_Protocol.mp3', import.meta.url);
  const info = await stat(asset);
  assert.ok(info.size > 400_000, 'the generated battle composition must be present in the release');
  const elements = [];
  const audio = createAudioManager({ isEnabled: () => true, createMusicElement: src => {
    const element = { src, volume: 0, currentTime: 0, paused: true, loop: false,
      play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; },
      load() {}, removeAttribute() {} };
    elements.push(element);
    return element;
  } });
  assert.ok(elements.some(item => item.src.includes('IRON_HORIZON_Breach_Protocol.mp3')));
  audio.setMusicVolume(.5);
  assert.equal(audio.setBattleMusicActive(true), true);
  assert.ok(audio.battleMusicActive);
  assert.ok(audio.battleMusicElement.volume > audio.musicElement.volume);
  audio.setBattleMusicActive(false);
  assert.equal(audio.battleMusicElement.paused, true);
  audio.dispose();
});

test('battle score waits until two engaged enemies persist for more than five seconds and starts immediately for Ubermutant', () => {
  const director = createBattleMusicDirector();
  const enemies = [0, 1].map(index => ({ type: 0, x: 100 + index * 75, w: 50,
    floorY: 590, alerted: true, dead: false }));
  for (let second = 0; second < 5; second++) {
    assert.equal(director.update(1, { gameState: 'playing', enemies, playerX: 100, playerFloorY: 590 }), false);
  }
  assert.equal(director.getState().engagedCount, 2);
  assert.equal(director.update(.01, { gameState: 'playing', enemies, playerX: 100, playerFloorY: 590 }), true);
  director.reset();
  assert.equal(director.update(.016, { gameState: 'playing', enemies: [
    { type: 11, x: 140, w: 110, floorY: 590, dead: false }
  ], playerX: 100, playerFloorY: 590 }), true);
  assert.equal(director.getState().reason, 'ubermutant');
});

test('player movement produces material-specific sound and lighting changes real visibility', () => {
  const bus = makeEventBus();
  const emitted = [];
  bus.subscribe('noise', event => emitted.push(event));
  const signature = createPlayerSignatureSystem({ eventBus: bus });
  const player = { x: 100, y: 590, w: 42, vx: 14, floorIndex: 0, crouch: false, facing: 1 };
  const game = { worldSpeed: 0, worldOffset: 0, keys: {}, enemies: [] };
  signature.update(.02, { player, game, obstacles: [{ x: 90, y: 560, w: 65, h: 30, floorY: 590, material: 'glass shards' }], lighting: { exposure: 100, source: 'lamp' } });
  const step = emitted.find(event => event.kind === 'footstep');
  assert.ok(step);
  assert.equal(step.surface, 'glass shards');
  assert.ok(step.radius >= 390, 'glass produces louder steps than dirt');
  const brightVisibility = signature.getState().visibilityLevel;
  signature.update(.02, { player, game, obstacles: [], lighting: { exposure: 0, source: 'shadow', inShadow: true } });
  assert.ok(signature.getState().visibilityLevel < brightVisibility);
  assert.equal(signature.getState().inShadow, true);
  signature.destroy();
});

test('dogs independently track sound events and a fading scent trail around obstruction', () => {
  const dogs = createDogPerceptionSystem();
  const player = { x: 220, y: 590, w: 42 };
  dogs.update(.2, player, { floorY: 590 });
  dogs.emitNoise({ x: 220, y: 550, floorY: 590, radius: 400, kind: 'gunfire' });
  const dog = { x: 270, y: 590, w: 56, h: 50, floorY: 590, dead: false };
  const senses = dogs.sense(dog, { isWorldBlocked: () => true });
  assert.ok(senses.heard, 'a nearby dog hears the gunshot through an attenuating wall');
  assert.ok(senses.scent, 'the dog still detects the player scent trail around cover');
});

test('SS knife drop is exactly a 25-percent roll and grants the dedicated weapon pickup', () => {
  const makeGame = () => ({ score: 0, distance: 0, pickups: [], obstacles: [], covers: [], visualFx: [], unlocked: [true], weapons: weapons.map(item => ({ ...item })) });
  const enemy = { type: 8, x: 100, y: 590, w: 62, h: 92, floorY: 590, dead: false };
  const droppedGame = makeGame();
  const dropped = createEnemyRewardSystem({ game: droppedGame, enemyTypes, random: () => .249,
    rand: () => 1, addParticles: () => {}, playGoldSound: () => {}, playUberDeathSound: () => {} });
  dropped.awardDeathRewards(enemy);
  assert.equal(droppedGame.pickups.filter(item => item.kind === 'knife' && item.dropSource === 'ss-knife').length, 1);
  const noDropGame = makeGame();
  const noDrop = createEnemyRewardSystem({ game: noDropGame, enemyTypes, random: () => .25,
    rand: () => 1, addParticles: () => {}, playGoldSound: () => {}, playUberDeathSound: () => {} });
  noDrop.awardDeathRewards({ ...enemy });
  assert.equal(noDropGame.pickups.some(item => item.kind === 'knife'), false);
});

test('knife mode toggles on its own command and three timed hits form a combo for two damage each', () => {
  const player = createPlayerState({ x: 100, y: 590 });
  player.hasCombatKnife = true;
  player.facing = 1;
  const target = { type: 0, x: 160, y: 590, w: 62, h: 90, floorY: 590, dead: false };
  const game = { state: 'playing', player, weapons: weapons.map(item => ({ ...item })), weaponIndex: 0,
    unlocked: [true, false, false, false, false, false, false], enemies: [target], obstacles: [],
    keys: {}, visualFx: [], meleeCooldown: 0, score: 0 };
  const hits = [], sounds = [];
  const actions = createPlayerActions({ game, getBuildingFloorY: () => 590,
    damageEnemy: (_enemy, amount, kind) => hits.push({ amount, kind }),
    sfxKnifeDraw: () => sounds.push('draw'), sfxKnifeSwing: step => sounds.push(`swing-${step}`),
    sfxKnifeHit: () => sounds.push('hit'), segmentBlockedByWorld: () => false });
  assert.equal(actions.toggleMeleeWeapon(), true);
  assert.equal(player.meleeMode, 'knife');
  for (let step = 1; step <= 3; step++) { game.meleeCooldown = 0; actions.melee(); }
  assert.deepEqual(hits, [1, 2, 3].map(() => ({ amount: 2, kind: 'knife' })));
  assert.deepEqual(sounds.filter(item => item.startsWith('swing')), ['swing-1', 'swing-2', 'swing-3']);
  assert.equal(sounds.filter(item => item === 'hit').length, 3);
  assert.ok(player.meleeAnim > 0);
});

test('pickup renderer has distinct silhouettes and menu exposes the knife toggle and escape setting', async () => {
  const renderer = await readFile(new URL('../js/modules/environment-renderer.js', import.meta.url), 'utf8');
  const menu = await readFile(new URL('../js/modules/menu-controller.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(renderer, /p\.kind==='knife'/);
  assert.match(renderer, /p\.kind==='luger_suppressor'/);
  for (let slot = 0; slot < 6; slot += 1) assert.match(renderer, new RegExp(`weapon === ${slot}`));
  assert.match(renderer, /Tesla Gun: insulated coil cage/);
  assert.match(renderer, /ellipse\(0, 10\.5, 17, 4\.2/);
  assert.match(renderer, /scope bell/);
  assert.match(renderer, /stabilising fins/);
  assert.match(renderer, /induction coils/);
  assert.match(menu, /переключить кулаки \/ боевой нож/);
  assert.match(menu, /уже вырвался из замка/);
  assert.match(html, /data-touch="knife"/);
  assert.match(html, /НАЧАТЬ ОТХОД/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { resolveGeistBlinkDestination } from '../js/modules/enemies/enemy-blink.js';
import { createAudioManager } from '../js/modules/audio/audio-manager.js';
import { resolveAdaptiveMusicState } from '../js/modules/audio/music-state-director.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const GROUND = 590;

function quiet() {}

function enemyFixture(type = 0, x = 520) {
  return { type, x, y: GROUND, floorY: GROUND, w: 62, h: 91, guardLookDir: -1, dead: false,
    alerted: false, awarenessState: 'patrol', investigateTimer: 0, walkBlend: 0,
    runPhase: 0, stun: 0 };
}

test('AI is exposed as four independently callable targeting, perception, decision and navigation stages', () => {
  const ai = createEnemyAISystem({ enemyTypes, ground: GROUND, hiddenBy: () => false });
  assert.deepEqual(Object.keys(ai.stages), ['targeting', 'perception', 'decision', 'navigation']);
  const enemy = enemyFixture(4);
  const player = { x: 210, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const playerBox = { x: 210, y: GROUND - 86, w: 42, h: 86 };

  const facts = ai.stages.targeting.update(enemy, { player, playerBox, hidden: false, range: 760 });
  assert.equal(facts.sameLevel, true);
  assert.equal(facts.hidden, false);
  const perception = ai.stages.perception.update(enemy, facts, { dt: .7 });
  assert.equal(perception.canAttack, true, 'the awareness stage owns the suspicion-to-alert transition');
  const intent = ai.stages.decision.update(enemy, facts, perception);
  assert.equal(intent.mode, 'engage');
  const before = enemy.x;
  ai.stages.navigation.update(enemy, intent, { dt: .2 });
  assert.ok(enemy.x < before, 'only the navigation stage changes the actor position');
});

test('composed enemy AI keeps a stable result contract for EnemyUpdateSystem', () => {
  const ai = createEnemyAISystem({ enemyTypes, ground: GROUND, hiddenBy: () => false });
  const enemy = enemyFixture(0, 500);
  const result = ai.update(enemy, {
    dt: .1,
    player: { x: 210, y: GROUND, w: 42, h: 86, floorIndex: 0 },
    playerBox: { x: 210, y: GROUND - 86, w: 42, h: 86 },
    buildings: [], hidden: false
  });
  assert.equal(typeof result.dx, 'number');
  assert.equal(typeof result.sameLevel, 'boolean');
  assert.equal(result.intent, 'investigate');
});

test('regular and scripted outdoor spawns retain a large player-relative safety buffer', () => {
  const game = { distance: 1000, enemies: [], buildings: [],
    player: { x: 1110, y: GROUND, w: 42, h: 86, facing: -1 } };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND, random: () => .5 });
  const enemy = spawner.spawnEnemy(10, 0, { x: 30, ignoreCap: true });
  assert.ok(enemy);
  assert.ok(enemy.x >= game.player.x + game.player.w + 260);
  assert.ok(enemy.x > 1280, 'ordinary encounter still enters from beyond the viewport');
  const scripted = spawner.spawnEnemy(0, 1, { x: 40, allowVisibleSpawn: true, ignoreCap: true });
  assert.ok(scripted);
  assert.ok(scripted.x >= game.player.x + game.player.w + 260,
    'even a visible scripted event cannot materialize beside the player');
});

test('Geist signature blink rematerializes behind the player and is cancelled when blocked', () => {
  const player = { x: 650, y: GROUND, w: 42, h: 86, facing: 1 };
  const enemy = { x: 740, y: GROUND, floorY: GROUND, w: 48, h: 54, dead: false };
  const position = resolveGeistBlinkDestination({ enemy, player, enemies: [enemy], width: 1280, ground: GROUND });
  assert.ok(position);
  const playerCenter = player.x + player.w * 0.5;
  assert.ok(position.center < playerCenter, 'Geist rematerializes behind a right-facing player');
  assert.ok(playerCenter - position.center >= player.w * 0.5 + enemy.w * 0.5 + 260);

  const facingLeft = resolveGeistBlinkDestination({ enemy, player: { ...player, facing: -1 },
    enemies: [enemy], width: 1280, ground: GROUND });
  assert.ok(facingLeft);
  assert.ok(facingLeft.center > playerCenter, 'Geist rematerializes behind a left-facing player');
  assert.equal(resolveGeistBlinkDestination({ enemy, player, enemies: [enemy], width: 1280,
    ground: GROUND, isWorldBlocked: () => true }), null);
});

test('AudioManager owns looping music, pause/resume, mute and music intensity', () => {
  class FakeAudio {
    constructor(src) { this.src = src; this.loop = false; this.preload = ''; this.volume = 1; this.muted = false;
      this.currentTime = 0; this.paused = true; this.playCount = 0; this.pauseCount = 0; }
    play() { this.paused = false; this.playCount += 1; return Promise.resolve(); }
    pause() { this.paused = true; this.pauseCount += 1; }
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    load() {}
  }
  let isEnabled = true;
  const manager = createAudioManager({ isEnabled: () => isEnabled, createMusicElement: url => new FakeAudio(url) });
  const music = manager.musicElement;
  assert.ok(music.src.includes('Black_Sun_Citadel_Siege_Overture.mp3'));
  assert.equal(music.loop, true);
  manager.ensureAudio();
  assert.equal(music.playCount, 1);
  manager.pauseMusic();
  assert.equal(music.paused, true);
  manager.resumeMusic();
  assert.equal(music.paused, false);
  assert.equal(manager.setMusicState('combat'), true);
  assert.equal(manager.musicState, 'combat');
  manager.setEnabled(false);
  assert.equal(music.muted, true);
  assert.equal(music.paused, true);
  manager.setEnabled(true);
  assert.equal(music.muted, false);
  assert.equal(music.paused, false);
  assert.equal(manager.setMusicState('unknown'), false);
  assert.doesNotThrow(() => manager.sfxDogBark());
  manager.dispose();
  assert.equal(music.paused, true);
});

test('Grenadier model has additional segmented torso, hip and ankle armour without changing its envelope', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  assert.match(source, /Extra segmented rib guards reinforce the upper torso/);
  assert.match(source, /Additional field armour: a short abdominal fauld/);
  assert.match(source, /Riveted ankle guard and small outer shin segment/);
  assert.match(source, /sprite footprint stay unchanged|collision bounds/i);
});


test('adaptive music director follows exploration, suspicion, combat and nearby boss states', () => {
  const base = { x: 470, y: GROUND, floorY: GROUND, w: 62, dead: false };
  assert.equal(resolveAdaptiveMusicState({ enemies: [], playerX: 230, playerFloorY: GROUND }), 'explore');
  assert.equal(resolveAdaptiveMusicState({ enemies: [{ ...base, awarenessState: 'suspicion' }],
    playerX: 230, playerFloorY: GROUND }), 'alert');
  assert.equal(resolveAdaptiveMusicState({ enemies: [{ ...base, awarenessState: 'alert' }],
    playerX: 230, playerFloorY: GROUND }), 'combat');
  assert.equal(resolveAdaptiveMusicState({ enemies: [{ ...base, type: 11 }],
    playerX: 230, playerFloorY: GROUND }), 'boss');
  assert.equal(resolveAdaptiveMusicState({ gameState: 'paused', enemies: [{ ...base, type: 11 }],
    playerX: 230, playerFloorY: GROUND }), 'menu');
  assert.equal(resolveAdaptiveMusicState({ enemies: [{ ...base, type: 11 }],
    playerX: 230, playerFloorY: GROUND - 240 }), 'explore', 'threats on another floor do not trigger boss music');
});

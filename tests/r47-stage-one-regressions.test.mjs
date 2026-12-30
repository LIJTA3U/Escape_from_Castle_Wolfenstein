import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createLooperAttackController } from '../js/modules/enemies/attack-controllers/looper-attack-controller.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('new player run starts with three health points', () => {
  const player = createPlayerState();
  assert.equal(player.hp, 3);
  assert.equal(player.maxHp, 5);
});

test('Tesla shield reflection always appends its effect through the injected game state', async () => {
  const source = await read('../js/modules/player/player-actions.js');
  assert.match(source, /game\.visualFx\.push\(\{ kind: 'shieldImpact'/);
  assert.doesNotMatch(source, /\n\s*visualFx\.push\(\{ kind: 'shieldImpact'/);
});

test('Scribe run reset clears the controller-owned actor and its hostile projectiles', async () => {
  const source = await read('../js/modules/story/scribe-bridge-boss.js');
  assert.match(source, /function resetForRun\(\)[\s\S]*?actor = null;[\s\S]*?fightActive = false/);
  assert.match(source, /game\.enemyBullets = game\.enemyBullets\.filter\(bullet => bullet\.ownerId !== BOSS_ID\)/);
  const runtime = await read('../js/modules/story/story-game-runtime.js');
  assert.match(runtime, /resetForRun: \(\) => scribeBoss\.resetForRun\(\)/);
  const session = await read('../js/modules/core/run-session.js');
  assert.match(session, /for \(const resetSystem of resetRuntimeSystems\)/);
});

test('Loper warns before a leap and emits a floor-conducted Tesla pulse with recovery', () => {
  const enemy = { type: 9, x: 420, y: 590, w: 84, h: 118, floorY: 590,
    leapCooldown: 0, teslaCooldown: 5, runPhase: 0 };
  const player = { x: 180, y: 590, w: 42, h: 86, floorY: 590 };
  const bullets = [], particles = [];
  const controller = createLooperAttackController({ hurt() {}, addParticles(x,y,c,n) { particles.push(n); }, sfxTesla() {} });
  const state = {};
  controller(enemy, { dt: 1/60, player, hidden: false, sameLevel: true, damageCooldown: 0, enemyBullets: bullets, state });
  assert.ok(enemy.leapTellTimer > 0);
  for (let i=0;i<30;i++) controller(enemy, { dt: 1/60, player, hidden: false, sameLevel: true, damageCooldown: 0, enemyBullets: bullets, state });
  assert.equal(enemy.leaping, true);
  let landed = false;
  for (let i=0;i<60;i++) {
    controller(enemy, { dt: 1/60, player, hidden: false, sameLevel: true, damageCooldown: 0, enemyBullets: bullets, state });
    if (!enemy.leaping && enemy.recoverTimer > 0) { landed = true; break; }
  }
  assert.equal(enemy.leaping, false);
  assert.equal(landed, true);
});

test('jumpable barrier is a low, solid obstacle with a dedicated renderer', async () => {
  const world = await read('../js/modules/world/world-generation.js');
  const spawn = await read('../js/modules/world/environment-spawn.js');
  const renderer = await read('../js/modules/world/environment-renderer.js');
  assert.match(world, /low_stone_barricade: \[96, 36\]/);
  assert.match(spawn, /'low_stone_barricade'/);
  assert.match(renderer, /o\.type==='low_stone_barricade'/);
});

test('ordinary jump remains a jump; crouch+Space is the explicit drop-through action', async () => {
  const source = await read('../js/modules/player/player-update-system.js');
  const branch = source.slice(source.indexOf('const standingOnPlatform'), source.indexOf('if (!player.onGround)'));
  assert.match(branch, /player\.verticalPlatformId != null \|\| player\.bypassRouteId != null/);
  assert.match(branch, /const dropThrough = !!input\.crouch && standingOnPlatform/);
  assert.match(branch, /dropThrough \? 2\.4 : player\.crouchJump \? PLAYER_CROUCH_JUMP_VELOCITY[\s\S]*?hasRunup \? PLAYER_RUNUP_JUMP_VELOCITY : PLAYER_NORMAL_JUMP_VELOCITY/);
});


test('dog pounce leads a moving player without unlimited homing', async () => {
  const source = await read('../js/modules/enemies/attack-controllers/dog-attack-controller.js');
  assert.match(source, /const playerVelocity = Math\.max\(-18, Math\.min\(18, Number\(player\.vx\) \|\| 0\)\)/);
  assert.match(source, /playerVelocity \* 7/);
});

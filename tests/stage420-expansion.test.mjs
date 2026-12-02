import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgressionSystem, ACHIEVEMENT_DEFINITIONS } from '../js/modules/progression/progression-system.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { isPickupPlacementClear, findPickupPlacement } from '../js/modules/world/pickup-placement.js';
import { createEnvironmentCollisionSystem } from '../js/modules/world/environment-collision-system.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createDogPerceptionSystem, DOG_SENSE_CONFIG } from '../js/modules/enemies/dog-perception.js';

const quiet = () => {};

test('shield soldier action unlocks the new dedicated achievement once', () => {
  const storage = { value: null, getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
  const progression = createProgressionSystem(storage, () => new Date('2026-11-24T12:00:00.000Z'));
  const definition = ACHIEVEMENT_DEFINITIONS.find(item => item.action === 'shield_kill');
  assert.equal(definition?.id, 'shield_breaker');
  assert.equal(progression.recordAction('shield_kill')?.id, 'shield_breaker');
  assert.equal(progression.recordAction('shield_kill'), null);
  assert.equal(progression.getProgress().unlockedCount, 1);
});

test('secret documents are collectable for 6000 points, more than the Ubermutant bonus', () => {
  const game = { player: { hp: 3, maxHp: 3, grenades: 0, armor: 0 }, pickups: [
    { x: 100, y: 100, w: 30, h: 30, kind: 'secret_documents', value: 6000, bob: 0 }
  ], weapons: [], unlocked: [], weaponIndex: 0, score: 0, notice: '' };
  const pickupSystem = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup: () => ({ added: 0 }),
    collectWeaponPickup: () => false, playGoldSound: quiet, addParticles: quiet, tone: quiet });
  pickupSystem.update({ dt: .016, playerBox: { x: 100, y: 100, w: 42, h: 80 } });
  assert.equal(game.score, 6000);
  assert.match(game.notice, /СЕКРЕТНЫЕ ДОКУМЕНТЫ/);
  assert.equal(game.pickups.length, 0);
  assert.ok(game.score > 5000, 'documents exceed the Ubermutant 5000-point kill bonus');
});

test('pickup placement rejects obstacles, covers and the full radio-mast/searchlight bypass envelope', () => {
  const obstacles = [
    { id: 'mast-ramp', type: 'bypass_route', x: 100, y: 445, w: 220, h: 145 },
    { id: 'crate', type: 'crate', x: 400, y: 530, w: 70, h: 60 }
  ];
  const covers = [{ x: 550, w: 90, h: 100, blocksActors: true }];
  const options = { obstacles, covers, ground: 590, searchRadius: 120, searchStep: 12 };
  assert.equal(isPickupPlacementClear({ x: 150, y: 520, w: 30, h: 30 }, options), false,
    'the pickup cannot be placed inside the bypass-ramp volume');
  assert.equal(isPickupPlacementClear({ x: 410, y: 540, w: 30, h: 30 }, options), false,
    'the pickup cannot overlap a solid obstacle');
  assert.equal(isPickupPlacementClear({ x: 570, y: 520, w: 30, h: 30 }, options), false,
    'the pickup cannot overlap actor-blocking cover');
  const placed = findPickupPlacement({ x: 150, y: 520, w: 30, h: 30, kind: 'ammo' }, options);
  assert.ok(placed);
  assert.equal(isPickupPlacementClear(placed, options), true);
});

test('player collision damages the player without moving static obstacles', () => {
  const obstacle = { type: 'crate', x: 120, w: 70, h: 60 };
  const game = { player: { x: 120, y: 590, floorIndex: 0, crouch: false }, obstacles: [obstacle], damageCooldown: 0 };
  let damage = 0;
  const collision = createEnvironmentCollisionSystem({ game, ground: 590,
    rectHit: () => true, hurt: () => { damage++; }, detonateBarrel: quiet,
    addParticles: quiet, tone: quiet });
  collision.update({ playerBox: { x: 120, y: 530, w: 42, h: 60 } });
  assert.equal(damage, 1);
  assert.equal(obstacle.x, 120);
  assert.equal(obstacle.contactFlash, .12);
});

test('dog leap and latch are cancelled when a cover blocks its attack line', () => {
  let damage = 0;
  const runtime = createEnemyAttackRuntime({ hurt: () => { damage++; }, addParticles: quiet,
    tone: quiet, sweepTone: quiet, sfxTesla: quiet, launchEnemyAttack: quiet,
    segmentBlockedByWorld: () => true, playerBox: () => ({ x: 20, y: 510, w: 42, h: 80 }) });
  const player = { x: 20, y: 590, w: 42, h: 80, onGround: true };
  const state = { notice: '' };
  for (const dogState of ['leap', 'latched']) {
    const dog = { type: 7, x: 0, y: 590, floorY: 590, w: 70, h: 64,
      dogState, dogAlerted: true, dogLatch: 1, dogBite: 0, dogLeap: .1, dogWindup: 0,
      dogRecover: 0, aim: 1, stun: 0 };
    runtime.updateDog(dog, { dt: .1, player, hidden: true, visible: false, canAttack: false,
      targetX: 41, sameLevel: true, damageCooldown: 0, state });
    assert.equal(dog.dogState, 'recover');
    assert.equal(dog.dogLatch, 0);
    assert.equal(dog.dogLeapTargetX, null);
  }
  assert.equal(damage, 0, 'a dog behind cover must not damage the player through it');
});

test('dog senses retain short-lived gunfire and scent trails with increased detection range', () => {
  const senses = createDogPerceptionSystem();
  const player = { x: 100, y: 590, w: 42 };
  senses.update(.2, player, { floorY: 590 });
  const gunfire = senses.emitNoise({ x: 180, y: 550, floorY: 590, radius: 620, kind: 'gunfire' });
  const dog = { x: 210, y: 590, w: 70, h: 64, floorY: 590 };
  const perception = senses.sense(dog);
  assert.equal(perception.heard?.kind, 'gunfire');
  assert.ok(perception.scent);
  assert.ok(gunfire.life > 0);
  assert.ok(DOG_SENSE_CONFIG.scentDetectionRange >= 350);
  assert.ok(DOG_SENSE_CONFIG.soundLifetime >= 3);
});

test('runtime split is active and the bootstrap entry follows DOM readiness', async () => {
  const { readFile } = await import('node:fs/promises');
  const names = ['core/game-runtime.js', 'rendering/render-runtime.js', 'audio/audio-runtime.js', 'input/input-runtime.js', '../game-bootstrap.js'];
  const contents = await Promise.all(names.map(name => readFile(new URL(`../js/modules/${name}`, import.meta.url), 'utf8')));
  for (const source of contents.slice(0, 4)) assert.match(source, /export function create/);
  const bootstrap = contents[4];
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const game = await readFile(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.match(bootstrap, /DOMContentLoaded/);
  assert.match(html, /\.\/js\/game-bootstrap\.js/);
  for (const path of ['core/game-runtime.js', 'rendering/render-runtime.js', 'audio/audio-runtime.js', 'input/input-runtime.js']) {
    assert.ok(game.includes(`from './modules/${path}'`), `composition root imports ${path}`);
  }
});

test('war dog preserves the original angular ear silhouette from Main', async () => {
  const { createEnemyRenderer } = await import('../js/modules/enemies/rendering/enemy-renderer.js');
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) { return (...args) => calls.push([key, ...args]); },
    set(_target, key, value) { calls.push(['set', key, value]); return true; }
  });
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes: [] });
  renderer.drawWarDog({ type: 7, x: 100, y: 590, w: 70, h: 64, facing: 1, dogState: 'approach', runPhase: 0 });
  assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === 153 && call[2] === 550), 'original left ear base');
  assert.ok(calls.some(call => call[0] === 'lineTo' && call[1] === 155 && call[2] === 530), 'original left ear tip');
  assert.ok(calls.some(call => call[0] === 'lineTo' && call[1] === 176 && call[2] === 534), 'original right ear tip');
});

test('Looper renderer uses the RtCW necroborg palette and retains the original model envelope', async () => {
  const { createEnemyRenderer } = await import('../js/modules/enemies/rendering/enemy-renderer.js');
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} });
      return (...args) => calls.push([key, ...args]);
    },
    set(_target, key, value) { calls.push(['set', key, value]); return true; }
  });
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes: [], rand: () => 0 });
  renderer.drawLooper({ type: 9, x: 100, y: 590, w: 104, h: 140, floorY: 590, attackPhase: 0, charging: true });
  const palette = calls.filter(call => call[0] === 'set' && call[1] === 'fillStyle').map(call => call[2]);
  for (const color of ['#303733', '#777b70', '#9a9d8e', '#202c33', '#4a5a61', '#76d8ff', '#756057', '#62665a']) {
    assert.ok(palette.includes(color), `RtCW-inspired palette includes ${color}`);
  }
  assert.ok(calls.some(call => call[0] === 'ellipse' && call[3] === 33 && call[4] === 18),
    'original lower Tesla disc retains its 33x18 outer silhouette');
  assert.ok(calls.some(call => call[0] === 'ellipse' && call[3] === 18 && call[4] === 16),
    'face ellipse keeps its original center and dimensions');
  assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === 141 && call[2] === 509),
    'the mouth uses the wider, asymmetric snarling silhouette inside the same head envelope');
});

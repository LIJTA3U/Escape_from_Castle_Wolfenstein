import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerDamageController } from '../js/modules/player/player-damage-controller.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { drawPlayerDamageFeedback } from '../js/modules/player/player-damage-feedback-renderer.js';

const noop = () => {};

test('damage controller marks armor and health impacts separately without altering HUD flash state', () => {
  const player = createPlayerState({ x: 10, y: 590 });
  player.hp = 5;
  player.armor = 50;
  const game = { player, damageCooldown: 0, score: 0, distance: 0, flash: 0, shake: 0, notice: '' };
  const controller = createPlayerDamageController({ game,
    noDamageKillStreak: { reset: noop }, recordSystem: { save: () => ({}) },
    navigatorRef: null, tone: noop, addParticles: noop, updateHud: noop, showOverlay: noop
  });

  assert.equal(controller.hurt(1), true);
  assert.equal(player.damagePulse, 0.62);
  assert.equal(player.damagePulseKind, 'armor');
  assert.equal(game.flash, 0.24, 'portrait retains its existing hurt-flash signal');

  player.invuln = 0;
  game.damageCooldown = 0;
  player.armor = 0;
  assert.equal(controller.hurt(1), true);
  assert.equal(player.damagePulseKind, 'health');
});

test('damage feedback draws balanced edge gradients and differentiates armor from health hits', () => {
  const operations = [];
  const gradient = { addColorStop: (...args) => operations.push(['stop', ...args]) };
  const ctx = {
    save() {}, restore() {}, fillRect: (...args) => operations.push(['fillRect', ...args]),
    createLinearGradient: (...args) => { operations.push(['gradient', ...args]); return gradient; },
    set fillStyle(value) { operations.push(['fillStyle', value]); },
    set globalAlpha(value) { operations.push(['alpha', value]); }
  };
  const player = { hp: 4, maxHp: 5, damagePulse: 0.62, damagePulseKind: 'armor' };
  assert.equal(drawPlayerDamageFeedback(ctx, player, 1280, 720, 1), true);
  assert.equal(operations.filter(op => op[0] === 'gradient').length, 4, 'each edge gets its own fading gradient');
  assert.ok(operations.some(op => op[0] === 'fillRect'));
  assert.ok(operations.some(op => op[0] === 'stop' && String(op[2]).includes('207,157,83')));
  operations.length = 0;
  player.damagePulseKind = 'health';
  assert.equal(drawPlayerDamageFeedback(ctx, player, 1280, 720, 1), true);
  assert.ok(operations.some(op => op[0] === 'stop' && String(op[2]).includes('173,36,34')));
});

test('damage feedback fades with simulation time and clears its impact kind', () => {
  const player = createPlayerState();
  player.damagePulse = 0.4;
  player.damagePulseKind = 'health';
  const game = { player, weaponIndex: 0, weapons: [], attackCooldown: 0, meleeCooldown: 0,
    damageCooldown: 0, flash: 0, shake: 0, notice: '', gameClock: 0 };
  const system = createPlayerUpdateSystem({ game });
  system.updateActionTimers(0.25);
  assert.ok(Math.abs(player.damagePulse - 0.15) < 1e-12);
  assert.equal(player.damagePulseKind, 'health');
  system.updateActionTimers(0.2);
  assert.equal(player.damagePulse, 0);
  assert.equal(player.damagePulseKind, null);
});

test('SS readability accents preserve its established body scale and do not alter its combat data', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /ctx\.scale\(ss\?\.8316:\.74844,\.6666\)/);
  assert.match(source, /Cool, low-intensity edge accents keep the black tunic readable/);
  assert.match(source, /ctx\.strokeStyle='#87949a'/);
  assert.match(source, /ctx\.globalAlpha=\.34/);
  assert.doesNotMatch(source, /ss\.speed\s*=|ss\.damage\s*=|ss\.hp\s*=/);
});

test('headshot confirmation has a compact focal spark and a separate restrained ring', async () => {
  const source = await readFile(new URL('../js/modules/rendering/effects-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /Compact, bright confirmation at the hit point/);
  assert.match(source, /for\(let i=0;i<8;i\+\+\)/);
  assert.match(source, /ctx\.globalAlpha=k\*\.18/);
});

test('critical-health pulse is subtle and is not shown for a defeated player', () => {
  const operations = [];
  const gradient = { addColorStop: (...args) => operations.push(['stop', ...args]) };
  const ctx = {
    save() {}, restore() {}, fillRect() {},
    createLinearGradient: () => gradient,
    set fillStyle(value) { operations.push(['fillStyle', value]); },
    set globalAlpha(value) { operations.push(['alpha', value]); }
  };
  const player = { hp: 1, maxHp: 5, damagePulse: 0, damagePulseKind: null };
  assert.equal(drawPlayerDamageFeedback(ctx, player, 1280, 720, 1), true);
  assert.ok(operations.filter(op => op[0] === 'stop').every(op => !String(op[2]).includes(',0.2)')));
  operations.length = 0;
  player.hp = 0;
  assert.equal(drawPlayerDamageFeedback(ctx, player, 1280, 720, 1), false);
  assert.equal(operations.length, 0);
});

test('world renderer invokes the presentation-only damage cue after the existing flash pass', async () => {
  const source = await readFile(new URL('../js/modules/world/world-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /import \{ drawPlayerDamageFeedback \} from '\.\.\/player\/player-damage-feedback-renderer\.js'/);
  assert.match(source, /if \(flash > 0\)[\s\S]*?drawPlayerDamageFeedback\(ctx, currentPlayer, W, H, game\.gameClock\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { applyAmmoPickup, collectWeaponPickup } from '../js/modules/weapons/weapon-inventory.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('full health, armor and grenade pickups remain until they can benefit the player', () => {
  const player = { hp: 5, maxHp: 5, armor: 100, maxArmor: 100, grenades: 2, weaponThrown: false };
  const weapon = { kind: 'bullet', mag: 12, ammo: 0, reloads: 5 };
  const game = { player, weapons: [weapon], unlocked: [true], weaponIndex: 0, score: 0, notice: '', pickups: [
    ...['health', 'armor', 'grenade'].map(kind => ({ kind, x: 0, y: 0, w: 20, h: 20, bob: 0 }))
  ] };
  const system = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup, collectWeaponPickup });
  system.update({ dt: 0.016, playerBox: { x: 0, y: 0, w: 20, h: 20 } });
  assert.equal(game.pickups.length, 3);
  assert.equal(player.hp, 5);
  assert.equal(player.armor, 100);
  assert.equal(player.grenades, 2);
  assert.equal(weapon.reloads, 5);

  player.hp = 2;
  player.armor = 70;
  player.grenades = 1;
  weapon.reloads = 1;
  system.update({ dt: 0.016, playerBox: { x: 0, y: 0, w: 20, h: 20 } });
  assert.equal(game.pickups.length, 0);
  assert.equal(player.hp, 3);
  assert.equal(player.armor, 100);
  assert.equal(player.grenades, 2);
  assert.equal(weapon.reloads, 1);
});

test('ammo pickup remains when no usable weapon is selected or ammo capacity is full', () => {
  const player = { hp: 3, maxHp: 5, armor: 0, maxArmor: 100, grenades: 0, weaponThrown: true };
  const weapon = { kind: 'rocket', mag: 1, ammo: 1 };
  const game = { player, weapons: [weapon], unlocked: [true], weaponIndex: 0, score: 0, notice: '',
    pickups: [{ kind: 'ammo', x: 0, y: 0, w: 20, h: 20, bob: 0 }] };
  const system = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup, collectWeaponPickup });
  system.update({ dt: 0.016, playerBox: { x: 0, y: 0, w: 20, h: 20 } });
  assert.equal(game.pickups.length, 1);
  player.weaponThrown = false;
  system.update({ dt: 0.016, playerBox: { x: 0, y: 0, w: 20, h: 20 } });
  assert.equal(game.pickups.length, 1);
});

test('mobile viewport keeps accessibility zoom and touch layouts define both orientations', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(html, /viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.match(css, /pointer:coarse\) and \(orientation:landscape\)/);
  assert.match(css, /pointer:coarse\) and \(max-height:420px\)/);
  assert.match(css, /safe-area-inset-bottom/);
});

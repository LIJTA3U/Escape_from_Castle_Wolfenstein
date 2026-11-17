import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPlayerDamage } from '../js/modules/player-damage-system.js';

test('armor absorbs one hit before health is reduced', () => {
  const player = { hp: 5, armor: 40, invuln: 0 };
  const result = applyPlayerDamage(player, { cooldownDuration: 1.1, armorDamage: 25 });
  assert.equal(result.applied, true);
  assert.equal(result.armorAbsorbed, true);
  assert.equal(player.armor, 15);
  assert.equal(player.hp, 5);
  assert.equal(player.invuln, 1.2);
  assert.equal(result.cooldown, 1.1);
});

test('health is reduced when no armor remains and defeat is reported', () => {
  const player = { hp: 1, armor: 0, invuln: 0 };
  const result = applyPlayerDamage(player);
  assert.equal(player.hp, 0);
  assert.equal(result.defeated, true);
});

test('damage is blocked by cooldown or invulnerability without mutation', () => {
  const cooldownPlayer = { hp: 3, armor: 10, invuln: 0 };
  const invulnerablePlayer = { hp: 3, armor: 10, invuln: 0.5 };
  assert.equal(applyPlayerDamage(cooldownPlayer, { cooldown: 1 }).applied, false);
  assert.equal(applyPlayerDamage(invulnerablePlayer).applied, false);
  assert.equal(cooldownPlayer.hp, 3);
  assert.equal(cooldownPlayer.armor, 10);
  assert.equal(invulnerablePlayer.hp, 3);
});

test('missing or invalid player state is handled without throwing', () => {
  assert.equal(applyPlayerDamage(null).applied, false);
  const player = { hp: 0, armor: 0 };
  assert.equal(applyPlayerDamage(player).defeated, true);
});

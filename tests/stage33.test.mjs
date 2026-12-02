import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemyAttackProjectiles, chooseHunterMeleeVariant } from '../js/modules/enemies/enemy-attack-system.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';

test('hunter fires exactly two acid projectiles in one attack event', () => {
  const result = createEnemyAttackProjectiles({ type: 4, x: 100, y: 590, w: 60, floorY: 590 }, 300, 590, () => .5);
  assert.equal(result.projectiles.length, 2);
  assert.ok(result.projectiles.every(projectile => projectile.type === 'acid'));
  assert.equal(result.projectiles[0].vx, result.projectiles[1].vx);
  assert.notEqual(result.projectiles[0].y, result.projectiles[1].y);
});

test('hunter melee selection distributes four distinct attack animations evenly', () => {
  assert.equal(chooseHunterMeleeVariant(() => 0.00), 'powerPunch');
  assert.equal(chooseHunterMeleeVariant(() => 0.25), 'leftSwipe');
  assert.equal(chooseHunterMeleeVariant(() => 0.50), 'rightSwipe');
  assert.equal(chooseHunterMeleeVariant(() => 0.75), 'doubleClaw');
  assert.equal(chooseHunterMeleeVariant(() => 0.99), 'doubleClaw');
});

test('two-storey building floor spacing retains the Stage 3.3 increase', () => {
  const building = createBuildingBlueprint('floor-gap', 0, 0, 590, () => 0.99);
  assert.equal(590 - building.floorYs[1], 191.7625);
  assert.ok(Math.abs((191.7625 / 145) - 1.3225) < 1e-9);
});

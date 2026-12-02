import test from 'node:test';
import assert from 'node:assert/strict';
import { isCoverFlankLocked } from '../js/modules/world/cover-system.js';

test('enemy flanking never freezes player input; actor collision is resolved independently', () => {
  const cover = { x: 100, w: 70, h: 52 };
  const player = { x: 115, w: 30, y: 538, h: 52, crouch: true };
  const enemy = { w: 50, flankPlan: { active: true, cover, phase: 'vault', sourceCenter: 70, targetCenter: 230 } };
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
  enemy.flankPlan.phase = 'approach';
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
  enemy.flankPlan = null;
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { isCoverFlankLocked } from '../js/modules/cover-system.js';

test('player peek is locked only while an active flank maneuver crosses their cover lane', () => {
  const cover = { x: 100, w: 70, h: 52 };
  const player = { x: 115, w: 30, y: 538, h: 52, crouch: true };
  const enemy = { w: 50, flankPlan: { active: true, cover, phase: 'vault', sourceCenter: 70, targetCenter: 230 } };
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), true);
  enemy.flankPlan.phase = 'approach';
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
  enemy.flankPlan = null;
  assert.equal(isCoverFlankLocked(player, [enemy], [cover]), false);
});

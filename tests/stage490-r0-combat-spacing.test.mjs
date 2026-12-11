import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceEnemyNavigation } from '../js/modules/enemies/enemy-navigation.js';
import { createEnemyNavigationStage } from '../js/modules/enemies/enemy-ai-navigation-stage.js';
import { resolveEnemySeparation } from '../js/modules/enemies/enemy-separation.js';

const GROUND = 590;

test('R0: ranged enemy holds a firing position instead of pursuing while it has a clear shot', () => {
  const enemy = { type: 0, x: 700, y: GROUND, w: 60, h: 96, floorY: GROUND, walkBlend: 1 };
  advanceEnemyNavigation(enemy, { dt: 1 / 60, sameLevel: true, visible: true, playerX: 210, holdFirePosition: true });
  assert.equal(enemy.x, 700);
  assert.equal(enemy.walkBlend, 1 - (1 / 60) * 4);
});

test('R0: navigation stage suppresses locomotion for a visible ranged attacker', () => {
  const enemy = { type: 1, x: 700, y: GROUND, w: 60, h: 96, floorY: GROUND, walkBlend: 1 };
  const stage = createEnemyNavigationStage();
  stage.update(enemy, { mode: 'engage', visible: true, canAttack: true, sameLevel: true, targetX: 210 }, { dt: 1 / 60 });
  assert.equal(enemy.x, 700);
});

test('R0: enemy separation resolves a grounded soldier stack without moving either actor into the player', () => {
  const enemies = [
    { type: 0, x: 500, y: GROUND, floorY: GROUND, w: 60, h: 96 },
    { type: 1, x: 530, y: GROUND, floorY: GROUND, w: 60, h: 96 }
  ];
  const corrections = resolveEnemySeparation(enemies, {
    ground: GROUND,
    player: { x: 700, y: GROUND, w: 42, h: 86 },
    isWorldBlocked: () => false
  });
  assert.ok(corrections > 0);
  assert.ok(Math.abs((enemies[0].x + 30) - (enemies[1].x + 30)) >= 68);
});

test('R0: enemy separation does not disturb committed flank crossings', () => {
  const enemies = [
    { type: 0, x: 500, y: GROUND, floorY: GROUND, w: 60, h: 96, flankPlan: { active: true, phase: 'cross' } },
    { type: 1, x: 530, y: GROUND, floorY: GROUND, w: 60, h: 96 }
  ];
  resolveEnemySeparation(enemies, { ground: GROUND, isWorldBlocked: () => false });
  assert.equal(enemies[0].x, 500);
});


test('R39: ordinary enemies keep a readable silhouette gap around Ubermutant and heavy turrets', () => {
  const boss = { type: 11, x: 530, y: GROUND, floorY: GROUND, w: 112, h: 154 };
  const soldier = { type: 0, x: 500, y: GROUND, floorY: GROUND, w: 60, h: 96 };
  const turret = { type: 6, x: 860, y: GROUND, floorY: GROUND, w: 118, h: 110 };
  const secondSoldier = { type: 1, x: 900, y: GROUND, floorY: GROUND, w: 60, h: 96 };
  const enemies = [boss, soldier, turret, secondSoldier];
  const corrections = resolveEnemySeparation(enemies, {
    ground: GROUND, player: { x: 1100, y: GROUND, w: 42, h: 86 }, isWorldBlocked: () => false
  });
  assert.ok(corrections >= 2);
  assert.ok(soldier.x + soldier.w <= boss.x - 14 || soldier.x >= boss.x + boss.w + 14,
    'ordinary soldier is displaced from the Ubermutant silhouette');
  assert.ok(secondSoldier.x + secondSoldier.w <= turret.x - 14 || secondSoldier.x >= turret.x + turret.w + 14,
    'ordinary soldier is displaced from the heavy turret silhouette');
  assert.equal(boss.x, 530, 'boss movement remains with its own controller');
  assert.equal(turret.x, 860, 'turret is never moved by the crowding solver');
});

test('R39: heavy actor clearance respects walls and the player safe box', () => {
  const boss = { type: 11, x: 530, y: GROUND, floorY: GROUND, w: 112, h: 154 };
  const soldier = { type: 0, x: 500, y: GROUND, floorY: GROUND, w: 60, h: 96 };
  const original = soldier.x;
  resolveEnemySeparation([boss, soldier], {
    ground: GROUND, player: { x: 450, y: GROUND, w: 42, h: 86 }, isWorldBlocked: () => true
  });
  assert.equal(soldier.x, original, 'blocked separation does not push an actor through a wall or into the player');
});

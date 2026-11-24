import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnemyFlankPlanner, FLANK_ELIGIBLE_TYPES, FLANK_MAX_VAULT_HEIGHT } from '../js/modules/enemy-flank-planner.js';
import { advanceEnemyNavigation } from '../js/modules/enemy-navigation.js';
import { isCoveredFromEnemy } from '../js/modules/cover-system.js';
import { createBuildingBlueprint } from '../js/modules/building-generation.js';
import { createExteriorWindowObjects, createExteriorWindowSystem } from '../js/modules/exterior-window-system.js';
import { createWorldCollisionSystem } from '../js/modules/world-collision.js';
import { createEnvironmentSpawnSystem } from '../js/modules/environment-spawn.js';

const GROUND = 590;
function flankFixture(blocked = () => false) {
  const cover = { x: 400, w: 100, h: 50, blocksSight: true };
  const player = { x: 430, y: GROUND, w: 42, h: 86, crouch: true };
  const playerBox = { x: 430, y: GROUND - 44, w: 42, h: 44 };
  const enemy = { type: 0, x: 600, y: GROUND, w: 62, h: 100, floorY: GROUND, walkBlend: 0 };
  const planner = createEnemyFlankPlanner({ ground: GROUND, isWorldBlocked: blocked });
  return { cover, player, playerBox, enemy, planner };
}

test('cover planner completes a short, low, validated vault and landing without intersecting cover', () => {
  const { cover, player, playerBox, enemy, planner } = flankFixture();
  let sawTakeoff = false, sawVault = false, sawLanding = false;
  for (let frame = 0; frame < 240; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
    sawTakeoff ||= enemy.flankPlan?.phase === 'takeoff';
    sawVault ||= enemy.flankPlan?.phase === 'vault';
    sawLanding ||= enemy.flankPlan?.phase === 'landing';
    if (!enemy.flankPlan) break;
  }
  assert.equal(sawTakeoff, true);
  assert.ok(FLANK_MAX_VAULT_HEIGHT <= 96, 'the AI hop is capped to prevent high airborne launches');
  assert.equal(sawVault, true);
  assert.equal(sawLanding, true);
  assert.equal(enemy.flankPlan, null);
  assert.equal(enemy.y, GROUND);
  assert.equal(enemy.flankClearedCover, cover);
  assert.ok(enemy.x + enemy.w < cover.x, 'enemy ends on the far side, not embedded in the obstacle');
  assert.equal(isCoveredFromEnemy(player, [cover], enemy.x + enemy.w / 2, { ignoreCover: enemy.flankClearedCover }), false);
});


test('flank waypoints remain attached to a scrolling cover during the manoeuvre', () => {
  const { cover, player, playerBox, enemy, planner } = flankFixture();
  for (let frame = 0; frame < 240; frame += 1) {
    // Simulate the world scrolling left while the player remains at screen X.
    cover.x -= 0.08;
    enemy.x -= 0.08;
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
    if (!enemy.flankPlan) break;
  }
  assert.equal(enemy.flankPlan, null);
  assert.ok(enemy.x + enemy.w < cover.x, 'enemy lands beyond the same moving cover');
  assert.equal(enemy.y, GROUND, 'the enemy finishes on the ground, not suspended in the air');
});

test('an overhead blocker stops the bypass at a safe standoff instead of endless forward collision', () => {
  const blocked = (_x1, y1, _x2, y2, floor) => Math.min(y1, y2) < floor - 82;
  const { cover, player, playerBox, enemy, planner } = flankFixture(blocked);
  for (let frame = 0; frame < 360; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
  }
  const stoppedX = enemy.x;
  for (let frame = 0; frame < 240; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
    advanceEnemyNavigation(enemy, { dt: 1 / 60, sameLevel: true, visible: true, playerX: 451 });
  }
  assert.ok(['yield', undefined].includes(enemy.flankPlan?.phase));
  assert.equal(enemy.x, stoppedX, 'failed route does not repeatedly ram the same cover');
  assert.ok(enemy.x >= cover.x + cover.w, 'enemy stays outside the solid cover');
});

test('player entering the flank lane makes the enemy yield without overlapping the player', () => {
  const { cover, player, playerBox, enemy, planner } = flankFixture();
  for (let frame = 0; frame < 90; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
    if (enemy.flankPlan?.phase === 'vault' && enemy.flankPlan.progress > 0.3) break;
  }
  player.x = 430;
  player.crouch = false;
  const standingBox = { x: 430, y: GROUND - 86, w: 42, h: 86 };
  let sawYield = false;
  for (let frame = 0; frame < 120; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox: standingBox, covers: [cover], sameLevel: true });
    sawYield ||= enemy.flankPlan?.phase === 'yield';
    const enemyBox = { x: enemy.x, y: enemy.y - enemy.h, w: enemy.w, h: enemy.h };
    const playerRect = { x: standingBox.x - 10, y: standingBox.y, w: standingBox.w + 20, h: standingBox.h };
    const intersects = enemyBox.x < playerRect.x + playerRect.w && enemyBox.x + enemyBox.w > playerRect.x
      && enemyBox.y < playerRect.y + playerRect.h && enemyBox.y + enemyBox.h > playerRect.y;
    assert.equal(intersects, false, 'enemy and standing player never occupy the same space');
  }
  assert.equal(sawYield, true);
  assert.ok(enemy.flankPlan?.phase === 'yield' || enemy.flankPlan === null);
});

test('navigation tolerates a cover hold when its plan is null', () => {
  const enemy = { type: 0, flankHoldCover: { x: 400, w: 100, h: 50 }, flankPlan: null, walkBlend: 1 };
  assert.doesNotThrow(() => advanceEnemyNavigation(enemy, { dt: 1 / 60, sameLevel: true, visible: true, playerX: 450 }));
  assert.equal(enemy.walkBlend, 0);
});

test('dogs and SS squad specialists remain on their existing AI paths', () => {
  for (const type of [7, 8, 9, 10, 11, 13]) {
    const enemy = { type, x: 600, y: GROUND, w: 60, h: 90, floorY: GROUND };
    const { cover, player, playerBox, planner } = flankFixture();
    assert.equal(planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true }), false);
    assert.equal(enemy.flankPlan, undefined);
  }
  assert.deepEqual(FLANK_ELIGIBLE_TYPES, [0, 1, 2, 3, 12]);
});

test('flanked enemy no longer treats the crossed cover as concealment until player leaves it', () => {
  const { cover, player, playerBox, enemy, planner } = flankFixture();
  for (let frame = 0; frame < 240 && enemy.flankPlan !== null; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
  }
  assert.equal(enemy.flankClearedCover, cover);
  assert.equal(isCoveredFromEnemy(player, [cover], enemy.x + enemy.w / 2,
    { groundY: GROUND, ignoreCover: enemy.flankClearedCover }), false);
  player.x = 700;
  planner.update(enemy, { dt: 1 / 60, player, playerBox: { x: 700, y: 504, w: 42, h: 86 }, covers: [cover], sameLevel: true });
  assert.equal(enemy.flankClearedCover, null);
});

test('all nine building archetypes create distinct exterior glass-window anchors', () => {
  for (let type = 0; type <= 8; type += 1) {
    const building = createBuildingBlueprint(100 + type, 100, type, GROUND, () => 0.4);
    const windows = createExteriorWindowObjects(building);
    assert.ok(windows.length > 0, `${building.archetype} must have façade windows`);
    assert.ok(windows.every(item => item.type === 'exterior_window' && item.external));
    assert.ok(windows.every(item => item.w <= 30 && item.h === 92 && item.hp === 2));
    assert.ok(windows.every(item => item.wallSide === 'left' || item.wallSide === 'right'));
    assert.ok(windows.every(item => item.y === building.floorYs[item.floorIndex] - item.h - 50));
    assert.ok(windows.some(item => item.x < building.x + 12), 'left window sits on the narrow exterior wall');
    assert.ok(windows.some(item => item.x > building.x + building.w - 42), 'right window sits on the opposite exterior wall');
    assert.ok(windows.every(item => item.floorIndex >= 0 && item.floorIndex < building.floorYs.length));
    assert.ok(windows.every(item => item.y === building.floorYs[item.floorIndex] - item.h - 50));
    assert.ok(new Set(windows.map(item => item.id)).size === windows.length);
  }
});

test('exterior glass breaks after two normal hits and rewards the player', () => {
  const game = { obstacles: [], visualFx: [], score: 0, notice: '' };
  let particleCount = 0;
  const system = createExteriorWindowSystem({ game, addParticles: () => { particleCount += 1; }, tone() {} });
  const glass = { type: 'exterior_window', x: 100, y: 300, w: 66, h: 60, hp: 2, maxHp: 2, dead: false };
  assert.equal(system.damageExteriorWindow(glass, { damage: 1 }, { x: 130, y: 330 }), true);
  assert.equal(glass.hp, 1);
  assert.equal(glass.dead, false);
  assert.equal(system.damageExteriorWindow(glass, { damage: 1 }, { x: 130, y: 330 }), true);
  assert.equal(glass.dead, true);
  assert.equal(glass.deadTimer, 0.48);
  assert.equal(game.score, 25);
  assert.equal(particleCount, 4);
});

test('broken exterior window remains a projectile blocker only while intact', () => {
  const glass = { type: 'exterior_window', x: 100, y: 300, w: 66, h: 60, hp: 2, maxHp: 2, dead: false };
  const game = { obstacles: [glass], buildings: [], covers: [] };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  assert.equal(collision.traceWorldImpact(0, 330, 200, 330, GROUND)?.object, glass);
  glass.dead = true;
  assert.equal(collision.traceWorldImpact(0, 330, 200, 330, GROUND), null);
});


test('roadside pickup generation can never create secret documents', () => {
  const game = { distance: 0, obstacles: [], covers: [], buildings: [], pickups: [], unlocked: [true] };
  const spawn = createEnvironmentSpawnSystem({
    game, width: 1280, ground: GROUND, random: () => 0,
    rand: min => min,
    getObstacleDimensions: () => [30, 30],
    createVerticalCover: () => null,
    spawnEnemy: () => null,
    chooseEnemyType: () => 0
  });
  assert.equal(spawn.spawnPickup(), true);
  assert.equal(game.pickups.at(-1).kind, 'health');
  assert.equal(spawn.spawnPickup('secret_documents'), false);
  assert.equal(game.pickups.some(item => item.kind === 'secret_documents'), false);
});

test('destroying a façade window opens only its wall aperture for world collision', () => {
  const building = createBuildingBlueprint(902, 100, 1, GROUND, () => 0.4);
  const [windowObject] = createExteriorWindowObjects(building);
  const game = { buildings: [building], obstacles: [windowObject], covers: [], visualFx: [], score: 0, notice: '' };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  const system = createExteriorWindowSystem({ game, addParticles() {}, tone() {} });
  const centerX = windowObject.x + windowObject.w * 0.5;
  const centerY = windowObject.y + windowObject.h * 0.5;
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, centerY), true,
    'intact façade glass is still part of the wall');
  system.damageExteriorWindow(windowObject, { damage: 1 }, { x: centerX, y: centerY });
  system.damageExteriorWindow(windowObject, { damage: 1 }, { x: centerX, y: centerY });
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, centerY), false,
    'the wall opening persists after the broken glass obstacle is removed');
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, windowObject.y - 6), true,
    'the wall remains solid immediately above the broken opening');
});

test('developer console exposes sidewall windows and only permits documents inside top-floor rooms', async () => {
  const source = await readFile(new URL('../js/modules/developer-console.js', import.meta.url), 'utf8');
  const gameSource = await readFile(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.match(source, /api\.spawnCover/);
  assert.match(source, /api\.spawnWindow/);
  assert.match(source, /exteriorWindows:/);
  assert.match(source, /wallSide/);
  assert.match(source, /api\.spawnSecretDocuments/);
  assert.match(source, /top-floor room only/);
  assert.match(gameSource, /createDeveloperConsole/);
  assert.match(gameSource, /developer-console\.js/);
});

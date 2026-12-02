import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnemyFlankPlanner, FLANK_ELIGIBLE_TYPES, FLANK_MAX_VAULT_HEIGHT } from '../js/modules/enemies/enemy-flank-planner.js';
import { advanceEnemyNavigation } from '../js/modules/enemies/enemy-navigation.js';
import { isCoveredFromEnemy, resolveActorCoverCollision } from '../js/modules/world/cover-system.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createExteriorWindowObjects, createExteriorWindowSystem } from '../js/modules/world/exterior-window-system.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { getStairFlightTreads } from '../js/modules/world/stair-geometry.js';

const GROUND = 590;
function flankFixture(blocked = () => false) {
  const cover = { x: 400, w: 100, h: 50, blocksSight: true };
  const player = { x: 430, y: GROUND, w: 42, h: 86, crouch: true };
  const playerBox = { x: 430, y: GROUND - 44, w: 42, h: 44 };
  const enemy = { type: 0, x: 600, y: GROUND, w: 62, h: 100, floorY: GROUND, walkBlend: 0 };
  const planner = createEnemyFlankPlanner({ ground: GROUND, isWorldBlocked: blocked });
  return { cover, player, playerBox, enemy, planner };
}

test('cover flank uses a grounded horizontal sidestep and returns to the far-side lane', () => {
  const { cover, player, playerBox, enemy, planner } = flankFixture();
  const phases = new Set();
  for (let frame = 0; frame < 240; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
    if (enemy.flankPlan?.phase) phases.add(enemy.flankPlan.phase);
    assert.equal(enemy.y, GROUND, 'enemy feet stay on the floor throughout the manoeuvre');
    assert.ok((enemy.flankDepthOffset || 0) >= 0 && (enemy.flankDepthOffset || 0) <= 20, 'foreground lane stays bounded');
    if (!enemy.flankPlan) break;
  }
  assert.ok(phases.has('approach'), 'enemy walks to a safe launch point');
  for (const phase of ['sidestep-out', 'cross', 'sidestep-in']) assert.ok(phases.has(phase), `the bypass includes ${phase}`);
  assert.equal(FLANK_MAX_VAULT_HEIGHT, 0, 'the planner never uses a vertical vault');
  assert.equal(enemy.flankPlan, null, 'the finite crossing route completes');
  assert.equal(enemy.y, GROUND, 'enemy lands back on the original floor');
  assert.ok(enemy.x + enemy.w < cover.x, 'enemy reaches the far side instead of crowding the original edge');
  assert.equal(enemy.flankHoldCover, null, 'a successful flank does not leave the actor parked at cover');
  assert.equal(enemy.flankClearedCover, cover, 'the flanking enemy can pressure the player from the new angle');
});

test('multiple enemies use staggered far-side landing positions around the same cover', () => {
  const { cover, player, playerBox, planner } = flankFixture();
  const first = { type: 0, x: 600, y: GROUND, w: 62, h: 100, floorY: GROUND };
  const second = { type: 1, x: 680, y: GROUND, w: 62, h: 100, floorY: GROUND };
  for (let frame = 0; frame < 360; frame += 1) {
    planner.update(first, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
    planner.update(second, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
  }
  assert.equal(first.y, GROUND);
  assert.equal(second.y, GROUND);
  assert.ok(first.x + first.w < cover.x && second.x + second.w < cover.x,
    'both actors have crossed to the opposite side of cover');
  assert.ok(Math.abs(first.x - second.x) >= 40, 'the enemies do not stack at one landing waypoint');
});

test('if the player leaves cover into the flank lane, the enemy physically yields without teleporting or becoming airborne', () => {
  const { cover, player, playerBox, enemy, planner } = flankFixture();
  for (let frame = 0; frame < 20; frame += 1) planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true });
  player.x = enemy.x + enemy.w * .5 - player.w * .5;
  player.crouch = false;
  const liveBox = { x: player.x, y: player.y - player.h, w: player.w, h: player.h };
  let separated = false;
  let previousX = enemy.x;
  for (let frame = 0; frame < 120; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox: liveBox, covers: [cover], sameLevel: true });
    assert.equal(enemy.y, GROUND, 'the enemy stays on the floor while yielding');
    assert.ok(Math.abs(enemy.x - previousX) <= 96 / 60 + .01,
      'the enemy walks out at normal approach speed instead of snapping beside the player');
    previousX = enemy.x;
    if (enemy.x + enemy.w <= liveBox.x || enemy.x >= liveBox.x + liveBox.w) { separated = true; break; }
  }
  assert.equal(separated, true, 'the enemy eventually clears the player body');
});

test('an active flank plan bypasses only its selected cover during a grounded foreground crossing', () => {
  const cover = { x: 200, w: 100, h: 50, blocksActors: true };
  const grounded = {
    x: 240, y: GROUND, w: 40, h: 80, floorY: GROUND,
    flankPlan: { active: true, cover, phase: 'approach' }
  };
  assert.equal(resolveActorCoverCollision(grounded, [cover], { groundY: GROUND }), true);
  assert.ok(grounded.x + grounded.w <= cover.x || grounded.x >= cover.x + cover.w,
    'a grounded approach cannot pass through the cover');

  const crossing = {
    x: 240, y: GROUND, w: 40, h: 80, floorY: GROUND, flankDepthOffset: 20,
    flankPlan: { active: true, cover, passThroughCover: cover, phase: 'cross' }
  };
  assert.equal(resolveActorCoverCollision(crossing, [cover], { groundY: GROUND }), false);
  assert.equal(crossing.x, 240, 'a grounded foreground crossing can pass the selected cover');

  const tooLow = {
    x: 240, y: GROUND, w: 40, h: 80, floorY: GROUND, flankDepthOffset: 0,
    flankPlan: { active: true, cover, passThroughCover: cover, phase: 'sidestep-in' }
  };
  assert.equal(resolveActorCoverCollision(tooLow, [cover], { groundY: GROUND }), true,
    'recovery cannot clip through the cover before reaching safe clearance');
});


test('a second solid wall safely forces a blocked flank to retreat to its origin', () => {
  const wall = { x: 455, y: GROUND - 70, w: 34, h: 70, type: 'stone_wall', blocksActors: true, dead: false };
  const blocked = (x1, _y1, x2, _y2, _floor, _exclude, ignored, halfWidth = 0) =>
    !(ignored instanceof Set && ignored.has(wall)) && Math.min(x1, x2) - halfWidth < wall.x + wall.w && Math.max(x1, x2) + halfWidth > wall.x;
  const { cover, player, playerBox, enemy, planner } = flankFixture(blocked);
  let returned = false, completedReturn = false;
  for (let frame = 0; frame < 360; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], obstacles: [wall], sameLevel: true });
    returned ||= enemy.flankPlan?.phase === 'return';
    assert.equal(enemy.y, GROUND, 'a blocked horizontal route never makes the enemy airborne');
    assert.ok(enemy.x + enemy.w <= wall.x + 0.01 || enemy.x >= wall.x + wall.w - 0.01,
      'the enemy body never clips into the second wall');
    if (returned && !enemy.flankPlan) { completedReturn = true; break; }
  }
  assert.equal(returned, true, 'the planner explicitly enters its safe retreat state when the second wall blocks the route');
  assert.equal(completedReturn, true, 'the retreat completes rather than repeatedly restarting the blocked manoeuvre');
  assert.equal(enemy.flankPlan, null, 'the blocked manoeuvre is cleaned up after retreating');
  assert.equal(enemy.x, 600, 'the enemy returns to the x-coordinate it occupied before starting the flank');
});

test('ground infantry sidestep a blocking world obstacle instead of forming a pile on its near side', () => {
  const barrier = { x: 400, y: GROUND - 52, w: 82, h: 52, type: 'concrete', blocksActors: true, dead: false };
  const player = { x: 200, y: GROUND, w: 42, h: 86, crouch: false };
  const playerBox = { x: player.x, y: GROUND - 86, w: player.w, h: 86 };
  const enemy = { type: 0, x: 600, y: GROUND, w: 62, h: 100, floorY: GROUND, walkBlend: 0 };
  const blocked = (x1, _y1, x2, _y2, _floor, _exclude, ignoredObjects) => {
    if (ignoredObjects instanceof Set && ignoredObjects.has(barrier)) return false;
    return Math.min(x1, x2) < barrier.x + barrier.w && Math.max(x1, x2) > barrier.x;
  };
  const planner = createEnemyFlankPlanner({ ground: GROUND, isWorldBlocked: blocked });
  for (let frame = 0; frame < 360; frame += 1) {
    planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [], obstacles: [barrier], sameLevel: true });
    if (!enemy.flankPlan) break;
  }
  assert.ok(enemy.x + enemy.w < barrier.x, 'enemy lands on the opposite side of the obstacle');
  assert.equal(enemy.flankPlan, null, 'the crossing route completes without clipping through the obstacle');
  assert.equal(enemy.y, GROUND, 'the enemy keeps its feet on the original floor while sidestepping');
});

test('navigation tolerates a cover hold when its plan is null', () => {
  const enemy = { type: 0, flankHoldCover: { x: 400, w: 100, h: 50 }, flankPlan: null, walkBlend: 1 };
  assert.doesNotThrow(() => advanceEnemyNavigation(enemy, { dt: 1 / 60, sameLevel: true, visible: true, playerX: 450 }));
  assert.equal(enemy.walkBlend, 0);
});

test('dogs and mobile infantry can flank cover; only the SS squad-designated flanker joins the shared route', () => {
  for (const type of [7, 9, 12, 13]) {
    const enemy = { type, x: 600, y: GROUND, w: 60, h: 90, floorY: GROUND };
    const { cover, player, playerBox, planner } = flankFixture();
    assert.equal(planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true }), true);
    assert.ok(enemy.flankPlan, `type ${type} receives a safe cover route`);
  }
  const ssCommander = { type: 8, ssRole: 'commander-suppressor', x: 600, y: GROUND, w: 60, h: 90, floorY: GROUND };
  const ssFlanker = { type: 8, ssRole: 'flanker', x: 600, y: GROUND, w: 60, h: 90, floorY: GROUND };
  for (const enemy of [ssCommander, { type: 10, x: 600, y: GROUND, w: 60, h: 90, floorY: GROUND },
    { type: 11, x: 600, y: GROUND, w: 60, h: 90, floorY: GROUND }]) {
    const { cover, player, playerBox, planner } = flankFixture();
    assert.equal(planner.update(enemy, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true }), false);
    assert.equal(enemy.flankPlan, undefined);
  }
  {
    const { cover, player, playerBox, planner } = flankFixture();
    assert.equal(planner.update(ssFlanker, { dt: 1 / 60, player, playerBox, covers: [cover], sameLevel: true }), true);
    assert.ok(ssFlanker.flankPlan, 'only the squad-designated flanker gets a shared obstacle route');
  }
  assert.deepEqual(FLANK_ELIGIBLE_TYPES, [0, 1, 2, 3, 4, 7, 8, 9, 12, 13]);
});

test('interior stair treads and architectural objects keep clear of every doorway', () => {
  for (let type = 0; type <= 8; type += 1) {
    const building = createBuildingBlueprint(300 + type, 0, type, GROUND, () => 0.5);
    for (const link of building.stairLinks || []) {
      const treads = getStairFlightTreads({ link, floorYs: building.floorYs, steps: 12, minimumWidth: 14 });
      for (const door of building.doors || []) {
        if (door.floor !== link.fromFloor) continue;
        const doorLeft = door.x - (door.width ?? 48) * 0.5;
        const doorRight = door.x + (door.width ?? 48) * 0.5;
        assert.ok(treads.every(tread => tread.x + tread.width <= doorLeft || tread.x >= doorRight),
          `${building.archetype}: stair tread overlaps door at ${door.x}`);
      }
    }
    const layout = building.interiorLayout;
    for (const door of building.doors || []) {
      const half = (door.width ?? 48) * 0.5 + 18;
      for (const item of [...(layout.furniture || []), ...(layout.decor || [])]) {
        if (item.floor !== door.floor) continue;
        assert.ok(Math.abs(item.center - door.x) >= half + (item.width || 68) * 0.5,
          `${building.archetype}: interior object overlaps door at ${door.x}`);
      }
    }
  }
});

test('all nine building archetypes create distinct exterior glass-window anchors', () => {
  for (let type = 0; type <= 8; type += 1) {
    const building = createBuildingBlueprint(100 + type, 100, type, GROUND, () => 0.4);
    const windows = createExteriorWindowObjects(building);
    if (building.floorYs.length < 2) {
      assert.equal(windows.length, 0, `${building.archetype} is single-storey and has no exterior windows`);
      continue;
    }
    assert.ok(windows.length > 0, `${building.archetype} must have upper-floor façade windows`);
    assert.ok(windows.every(item => item.type === 'exterior_window' && item.external));
    assert.ok(windows.every(item => item.w <= 30 && item.h === 108 && item.hp === 2));
    assert.ok(windows.every(item => item.wallSide === 'left' || item.wallSide === 'right'));
    assert.ok(windows.every(item => item.y >= (item.floorIndex < building.floorYs.length - 1
      ? building.floorYs[item.floorIndex + 1] + 21 : (building.top ?? item.floorY - 160) + 24)));
    assert.ok(windows.every(item => item.y + item.h <= item.floorY - 4));
    assert.ok(windows.some(item => item.x < building.x + 12), 'left window sits on the narrow exterior wall');
    assert.ok(windows.some(item => item.x > building.x + building.w - 42), 'right window sits on the opposite exterior wall');
    assert.ok(windows.every(item => item.floorIndex >= 1 && item.floorIndex < building.floorYs.length));
    assert.ok(windows.every(item => item.y >= (item.floorIndex < building.floorYs.length - 1
      ? building.floorYs[item.floorIndex + 1] + 21 : (building.top ?? item.floorY - 160) + 24)));
    assert.ok(windows.every(item => item.y + item.h <= item.floorY - 4));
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

test('intact façade glass blocks actor passage; breaking it creates a body-width opening', () => {
  const building = createBuildingBlueprint(902, 100, 1, GROUND, () => 0.4);
  const [windowObject] = createExteriorWindowObjects(building);
  const game = { buildings: [building], obstacles: [windowObject], covers: [], visualFx: [], score: 0, notice: '' };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  const system = createExteriorWindowSystem({ game, addParticles() {}, tone() {} });
  const centerX = windowObject.x + windowObject.w * 0.5;
  const centerY = windowObject.y + windowObject.h * 0.5;
  const openingY = windowObject.floorY;
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, centerY, 21, 22), false,
    'the wall behind the pane is clear so projectile traces can hit the glass object');
  assert.equal(collision.traceWorldImpact(0, centerY, 200, centerY, windowObject.floorY)?.object, windowObject,
    'intact glass remains a damageable projectile target');
  system.damageExteriorWindow(windowObject, { damage: 1 }, { x: centerX, y: centerY });
  system.damageExteriorWindow(windowObject, { damage: 1 }, { x: centerX, y: centerY });
  const opening = building.brokenExteriorWindows[0];
  assert.equal(opening.localX, windowObject.x - building.x);
  assert.equal(opening.y, windowObject.y);
  assert.equal(opening.w, windowObject.w);
  assert.equal(opening.h, windowObject.h);
  assert.ok(opening.passageWidth >= 42, 'the broken opening is wide enough for the character');
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, centerY, 21, 22), false,
    'the broken pane becomes a pass-through portal');
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, windowObject.y - 12, 21, 4), true,
    'the wall remains solid immediately above the pane');
  assert.equal(collision.pointBlockedByBuildingGeometry(centerX, openingY, 0, 0), true,
    'the floor sill remains solid immediately below the opening');
});

test('developer console exposes sidewall windows and only permits documents inside top-floor rooms', async () => {
  const source = await readFile(new URL('../js/modules/ui/developer-console.js', import.meta.url), 'utf8');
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

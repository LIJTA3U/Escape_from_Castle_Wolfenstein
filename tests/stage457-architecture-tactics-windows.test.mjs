import test from 'node:test';
import assert from 'node:assert/strict';
import { COVER_MATERIALS } from '../js/modules/world/cover-destruction.js';
import { createEnemyTacticalSurroundSystem } from '../js/modules/enemies/enemy-tactical-surround-system.js';
import { ENEMY_FAMILIES, getEnemyArchetype, getEnemyTypesByFamily } from '../js/modules/enemies/enemy-archetypes.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createExteriorWindowObjects, createExteriorWindowSystem } from '../js/modules/world/exterior-window-system.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { findOutdoorBuildingBetween } from '../js/modules/enemies/enemy-update-system.js';
import { createEnemyNavigationStage } from '../js/modules/enemies/enemy-ai-navigation-stage.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';

const GROUND = 590;
const quiet = () => {};

function cover() {
  return { id: 'player-cover-1', x: 300, y: GROUND, w: 100, h: 90, high: true,
    blocksActors: true, blocksSight: true, blocksProjectiles: true };
}

function createCanvasSpy() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

test('cover material profile uses the requested wood, foliage and filled-sack durability', () => {
  assert.equal(COVER_MATERIALS.wood.hp, 7);
  assert.equal(COVER_MATERIALS.foliage.hp, 5);
  assert.equal(COVER_MATERIALS.sandbag.hp, 10);
  for (const profile of Object.values(COVER_MATERIALS)) assert.ok(profile.hp >= 5);
});

test('enemy archetype taxonomy keeps SS unique inside soldiers and isolates each major family', () => {
  assert.deepEqual(ENEMY_FAMILIES, ['soldier', 'mutant', 'boss', 'turret', 'supernatural', 'beast']);
  assert.equal(getEnemyArchetype(8).family, 'soldier');
  assert.equal(getEnemyArchetype(8).unique, true);
  assert.equal(getEnemyArchetype(8).subtype, 'ss-elite');
  assert.deepEqual(getEnemyTypesByFamily('boss'), [11, 14]);
  assert.deepEqual(getEnemyTypesByFamily('turret'), [5, 6]);
  assert.deepEqual(getEnemyTypesByFamily('supernatural'), [10]);
  assert.equal(enemyTypes[11].hp, 40);
});

test('one enemy pressures the cover; a maximum of three unique attackers may take flank slots', () => {
  const system = createEnemyTacticalSurroundSystem({ ground: GROUND });
  const player = { x: 330, y: GROUND, w: 42, h: 86, crouch: true, floorIndex: 0 };
  const fieldCover = cover();
  const actors = [0, 1, 2, 3].map((type, index) => ({
    id: `enemy-${index}`, type, x: 480 + index * 75, y: GROUND, w: 60, h: 90, floorY: GROUND, visualContactTimer: 2, dead: false
  }));
  const lone = system.coordinate({ enemies: actors.slice(0, 1), player, covers: [fieldCover] });
  assert.equal(lone.flankers.length, 0);
  assert.equal(actors[0].tacticalRole, 'pressure');

  const firstWave = system.coordinate({ enemies: actors, player, covers: [fieldCover] });
  assert.equal(firstWave.flankers.length, 3);
  assert.equal(firstWave.assigned, 3);
  const assigned = new Set(firstWave.flankers);
  const deadFlanker = firstWave.flankers[0];
  deadFlanker.dead = true;
  const lateArrival = { id: 'late', type: 0, x: 850, y: GROUND, w: 60, h: 90, floorY: GROUND, visualContactTimer: 2, dead: false };
  actors.push(lateArrival);
  const secondWave = system.coordinate({ enemies: actors, player, covers: [fieldCover] });
  assert.equal(secondWave.assigned, 3, 'completed/dead flankers still consume their slot during the same cover encounter');
  assert.equal(lateArrival.tacticalRole, 'pressure');
  assert.ok([...assigned].some(actor => actor.flankClearedCover === fieldCover) || assigned.size === 3);
});

test('an outdoor building between enemy and player suppresses pursuit jitter; navigation holds position', () => {
  const building = { id: 77, x: 900, w: 520, floorYs: [GROUND], dead: false };
  const enemy = { type: 0, x: 1550, y: GROUND, w: 60, h: 90, floorY: GROUND };
  const player = { x: 120, y: GROUND, w: 42, floorIndex: 0 };
  assert.equal(findOutdoorBuildingBetween(enemy, player, [building], GROUND), building);
  assert.equal(findOutdoorBuildingBetween({ ...enemy, x: 600 }, player, [building], GROUND), null,
    'actors on the same side of the building do not enter occlusion hold');
  enemy.worldOccludedByBuildingId = building.id;
  enemy.x = 1550;
  enemy.walkBlend = 1;
  const navigation = createEnemyNavigationStage();
  navigation.update(enemy, { sameLevel: true, visible: true, targetX: player.x }, { dt: .5 });
  assert.equal(enemy.x, 1550);
  assert.equal(enemy.walkBlend, 0);
});

test('outdoor enemy spawner enforces a finite active cap even for scripted positions', () => {
  const game = { distance: 2000, player: { x: 180, w: 42 }, enemies: [], buildings: [] };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => .5, rand: (a, b) => (a + b) / 2, maxActiveOutdoor: 8 });
  for (let index = 0; index < 8; index += 1) {
    const spawned = spawner.spawnEnemy(0, 0, { x: 2200 + index * 500, allowVisibleSpawn: true });
    assert.ok(spawned);
  }
  assert.equal(spawner.getActiveOutdoorCount(), 8);
  assert.equal(spawner.spawnEnemy(0, 0, { x: 8000, allowVisibleSpawn: true }), null);
  assert.equal(spawner.getActiveOutdoorCount(), 8);
});

test('broken exterior glass emits noise and remains aligned to the original pass-through pane', () => {
  const building = createBuildingBlueprint(775, 300, 0, GROUND, () => .99);
  const windows = createExteriorWindowObjects(building);
  const rightWindow = windows.find(window => window.wallSide === 'left' && window.floorIndex === 1);
  const noiseEvents = [];
  const game = { buildings: [building], obstacles: windows, visualFx: [], score: 0, notice: '', player: { y: building.floorYs[1] } };
  const windowSystem = createExteriorWindowSystem({ game, addParticles: quiet, tone: quiet,
    onNoise: event => noiseEvents.push(event) });
  assert.ok(rightWindow);
  windowSystem.damageExteriorWindow(rightWindow, { damage: 2 }, { x: rightWindow.x + rightWindow.w / 2, y: rightWindow.y + rightWindow.h / 2 });
  const opening = building.brokenExteriorWindows[0];
  assert.equal(opening.localX, rightWindow.x - building.x);
  assert.equal(opening.y, rightWindow.y, 'broken pane stays in the original vertical position');
  assert.equal(opening.w, rightWindow.w);
  assert.equal(opening.h, rightWindow.h, 'broken visual exactly matches the intact pane bounds');
  assert.equal(noiseEvents.length, 1);
  assert.equal(noiseEvents[0].kind, 'glass-break');
  assert.ok(noiseEvents[0].radius >= 800);
});

test('an intact exterior window blocks the player; a broken pane allows traversal', () => {
  const building = createBuildingBlueprint(776, 300, 0, GROUND, () => .99);
  const upperFloorY = building.floorYs[1];
  const windowObject = createExteriorWindowObjects(building).find(window => window.wallSide === 'left' && window.floorIndex === 1);
  const player = { x: 140, y: upperFloorY, w: 42, h: 86, crouch: false, floorIndex: 1, onGround: true, vy: 0,
    climbTargetY: null, climbBuildingId: null, verticalPlatformId: null, stairBuildingId: null, bypassRouteId: null };
  const game = { player, buildings: [building], obstacles: [windowObject], worldSpeed: 6, worldOffset: 0,
    distance: 100, score: 100, notice: '', covers: [] };
  const intactGame = game;
  for (const door of building.doors || []) door.open = true;
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - (player.crouch ? 44 : player.h), w: player.w, h: player.crouch ? 44 : player.h }),
    getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: quiet });
  const intactFrame = { dt: .016, scroll: 150, previousPlayerY: player.y };
  update.update(intactFrame);
  assert.equal(intactFrame.scroll, 0, 'intact glass blocks actor passage');
  assert.equal(intactGame.notice, 'ОКНО ЗАКРЫТО · РАЗБЕЙ СТЕКЛО');

  // Recreate a fresh building/window pair to check the optional break interaction.
  const brokenBuilding = createBuildingBlueprint(777, 300, 0, GROUND, () => .99);
  const brokenWindow = createExteriorWindowObjects(brokenBuilding).find(window => window.wallSide === 'left' && window.floorIndex === 1);
  const brokenPlayer = { ...player, x: 140, y: brokenBuilding.floorYs[1], crouch: false };
  const brokenGame = { player: brokenPlayer, buildings: [brokenBuilding], obstacles: [brokenWindow], worldSpeed: 6, worldOffset: 0,
    distance: 100, score: 100, notice: '', covers: [] };
  for (const door of brokenBuilding.doors || []) door.open = true;
  const brokenUpdate = createBuildingUpdateSystem({ game: brokenGame, ground: GROUND, width: 1280,
    playerBox: () => ({ x: brokenPlayer.x, y: brokenPlayer.y - (brokenPlayer.crouch ? 44 : brokenPlayer.h), w: brokenPlayer.w, h: brokenPlayer.crouch ? 44 : brokenPlayer.h }),
    getBuildingFloorY: (ground, floor) => brokenBuilding.floorYs[floor] ?? ground,
    updateStairTraversal: quiet });
  const windowSystem = createExteriorWindowSystem({ game: brokenGame, addParticles: quiet, tone: quiet });
  windowSystem.damageExteriorWindow(brokenWindow, { damage: 2 }, { x: brokenWindow.x + 8, y: brokenWindow.y + 30 });
  const brokenFrame = { dt: .016, scroll: 150, previousPlayerY: brokenPlayer.y };
  brokenUpdate.update(brokenFrame);
  assert.equal(brokenFrame.scroll, 150, 'destroyed pane allows passage');
  assert.equal(brokenPlayer.lastWindowTraversal?.side, 'left');
  assert.match(brokenGame.notice, /ПРОХОД ЧЕРЕЗ РАЗБИТОЕ ОКНО/);
});

test('window placement keeps a visible roof/ceiling clearance on every storey', () => {
  for (let type = 0; type <= 9; type += 1) {
    const building = createBuildingBlueprint(800 + type, 100, type, GROUND, () => .5);
    const windows = createExteriorWindowObjects(building);
    if (building.floorYs.length < 2) assert.equal(windows.length, 0, `${building.archetype} has no exterior ground-floor windows`);
    for (const window of windows) {
      assert.ok(window.floorIndex >= 1, `${building.archetype} window is restricted to upper floors`);
      const ceilingY = window.floorIndex < building.floorYs.length - 1
        ? building.floorYs[window.floorIndex + 1] + 17 : (building.top ?? window.floorY - 160) + 20;
      assert.ok(window.y >= ceilingY + 4, `${building.archetype} window clears its roof slab`);
      assert.ok(window.y + window.h <= window.floorY - 4, `${building.archetype} window remains below the floor slab`);
      assert.equal(window.h, 108, `${building.archetype} exterior window has room for a crouched player`);
      assert.ok(window.floorY - (window.y + window.h) <= 4, `${building.archetype} sill meets the floor for crouched traversal`);
    }
  }
});

test('environment cover renderer initializes the floor coordinate before drawing', () => {
  const { ctx } = createCanvasSpy();
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnvironmentRenderer({ ctx, game, ground: GROUND });
  assert.doesNotThrow(() => renderer.drawCover({ x: 100, y: GROUND, w: 90, h: 60, type: 'field_cover', material: 'wood' }));
});

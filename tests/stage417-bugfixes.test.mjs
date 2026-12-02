import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { isPlayerHiddenFromEnemy } from '../js/modules/enemies/enemy-perception.js';
import { advanceEnemyBuildingNavigation, createBuildingNavigationGraph } from '../js/modules/enemies/enemy-navigation.js';
import { applyAmmoPickup } from '../js/modules/weapons/weapon-inventory.js';
import { weapons as weaponDefinitions } from '../js/modules/core/game-config.js';
import { createWeaponRuntime } from '../js/modules/weapons/weapon-runtime.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';
import { findPlayerCover, isCoveredFromEnemy } from '../js/modules/world/cover-system.js';
import { createProgressionSystem, ACHIEVEMENT_DEFINITIONS } from '../js/modules/progression/progression-system.js';

const GROUND = 590;

function noCoverBlock() { return false; }

test('three-storey floor decks block projectile paths, including projectile thickness', () => {
  const building = createBuildingBlueprint('keep-floor-collision', 400, 6, GROUND, () => .5);
  const game = { buildings: [building], covers: [], obstacles: [] };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: noCoverBlock });
  const x = building.x + 450;
  const deckY = building.floorYs[1] + 9;
  assert.equal(collision.pointBlockedByBuildingGeometry(x, deckY), true);
  assert.equal(collision.pointBlockedByBuildingGeometry(x, building.floorYs[1] - 6, 0, 8), true,
    'the projectile bounding box must collide even if its centre is just above the slab');
  const hit = collision.traceWorldImpact(x, building.floorYs[1] - 28, x, building.floorYs[1] + 35,
    building.floorYs[0], 3, 3);
  assert.equal(hit?.kind, 'building');
});

test('mounted turrets lose line of sight when an outdoor building wall blocks the ray', () => {
  const building = createBuildingBlueprint('turret-wall-occlusion', 400, 0, GROUND, () => .5);
  const player = { x: building.x + 360, y: GROUND, w: 42, h: 80, crouch: false };
  const playerBox = { x: player.x, y: player.y - player.h, w: player.w, h: player.h };
  const turret = { type: 5, x: building.x - 100, y: GROUND, w: 100, h: 92, floorY: GROUND };
  const collision = createWorldCollisionSystem({ game: { buildings: [building], covers: [], obstacles: [] },
    ground: GROUND, pointBlockedByCover: noCoverBlock });
  let called = false;
  const hidden = isPlayerHiddenFromEnemy({ player, enemy: turret, covers: [], playerBox,
    isWorldBlocked: (...args) => { called = true; return collision.segmentBlockedByWorld(...args); } });
  assert.equal(called, true);
  assert.equal(hidden, true);
});

test('Black Sun Keep top floor has a navigable door into the Bell Tower', () => {
  const building = createBuildingBlueprint('keep-third-floor-door', 500, 6, GROUND, () => .5);
  const topDoor = building.doors.find(door => door.floor === 2 && door.x === 797);
  assert.ok(topDoor, 'a door should connect the Throne Chamber and Bell Tower');
  const graph = createBuildingNavigationGraph(building);
  assert.ok([...graph.edges.values()].flat().some(edge => edge.kind === 'door' && edge.door === topDoor));

  const enemy = { type: 0, x: building.x + 650, y: building.floorYs[2], floorY: building.floorYs[2],
    w: 62, h: 91, floorIndex: 2, buildingId: building.id, alerted: true, stun: 0 };
  const player = { x: building.x + 930, y: building.floorYs[2], w: 42, floorIndex: 2 };
  for (let tick = 0; tick < 120 && enemy.x + enemy.w * .5 < building.x + 900; tick++) {
    advanceEnemyBuildingNavigation(enemy, { dt: .1, player, buildings: [building], ground: GROUND });
  }
  assert.equal(topDoor.open, true, 'soldiers should operate the new third-floor doorway');
  assert.ok(enemy.x + enemy.w * .5 > building.x + topDoor.x, 'soldier should traverse into the Bell Tower');
});

test('dogs wait at a closed door instead of opening it or switching into the next room', () => {
  const building = createBuildingBlueprint('dog-door-boundary', 500, 6, GROUND, () => .5);
  const door = building.doors.find(item => item.floor === 2 && item.x === 797);
  const dog = { type: 7, x: building.x + 680, y: building.floorYs[2], floorY: building.floorYs[2],
    w: 70, h: 64, floorIndex: 2, buildingId: building.id, dogAlerted: true,
    dogState: 'tracking', stun: 0, walkBlend: 1 };
  const player = { x: building.x + 930, y: building.floorYs[2], w: 42, floorIndex: 2 };
  for (let tick = 0; tick < 80; tick++) {
    advanceEnemyBuildingNavigation(dog, { dt: .1, player, buildings: [building], ground: GROUND });
  }
  assert.equal(door.open, false, 'dogs do not use door handles');
  assert.ok(dog.x + dog.w * .5 < building.x + door.x,
    'dog must remain on its original side rather than stepping through the door gap');
  assert.ok(building.x + door.x - (dog.x + dog.w * .5) >=
    (door.width ?? 72) * .5 + dog.w * .5 + 5,
    'the complete dog hitbox stops before the closed door leaf, not halfway inside it');
  door.open = true;
  advanceEnemyBuildingNavigation(dog, { dt: .1, player, buildings: [building], ground: GROUND });
  assert.equal(dog.buildingNavBlockedDoor, null, 'the route should resume once the door is open');
});

test('all weapons enforce balanced reserve or charge caps', () => {
  const expectedReserve = new Map([[0, 4], [1, 3], [2, 4], [3, 3], [6, 3]]);
  for (const [index, cap] of expectedReserve) {
    const weapon = createWeaponRuntime(weaponDefinitions[index]);
    let totalAdded = 0;
    for (let i = 0; i < cap + 3; i++) totalAdded += applyAmmoPickup(weapon).added;
    assert.equal(weapon.reloads, cap, `${weapon.name} reserve magazine cap`);
    assert.equal(totalAdded, cap - weaponDefinitions[index].reloads);
    assert.equal(applyAmmoPickup(weapon).added, 0, `${weapon.name} stays capped`);
  }
  for (const index of [4, 5]) {
    const weapon = createWeaponRuntime(weaponDefinitions[index]);
    let totalAdded = 0;
    for (let i = 0; i < 8; i++) totalAdded += applyAmmoPickup(weapon).added;
    assert.equal(weapon.ammo, 4, `${weapon.name} total charge cap`);
    assert.equal(totalAdded, 4 - weaponDefinitions[index].ammo);
    assert.equal(applyAmmoPickup(weapon).added, 0, `${weapon.name} stays capped`);
  }
  assert.equal(weaponDefinitions[0].maxReserve, 4, 'Luger holds one loaded magazine plus four spare magazines');
});

test('new half-track wreck spawns as usable high cover and hides a crouched player', () => {
  const game = { distance: 900, obstacles: [], covers: [], buildings: [], enemies: [], pickups: [] };
  const env = createEnvironmentSpawnSystem({ game, width: 1280, ground: GROUND, random: () => .99,
    rand: (a, b) => (a + b) / 2, getObstacleDimensions, createVerticalCover,
    spawnEnemy: () => false, chooseEnemyType: () => 0 });
  assert.equal(env.spawnCover(70), true);
  const cover = game.covers[0];
  assert.equal(cover.armouredWreck, true);
  assert.equal(cover.high, true);
  assert.equal(cover.blocksActors, true);
  assert.equal(cover.blocksProjectiles, true);
  const player = { x: cover.x + 45, y: GROUND, w: 42, h: 80, crouch: true };
  assert.equal(findPlayerCover(player, game.covers), cover);
  assert.equal(isCoveredFromEnemy(player, game.covers, cover.x + cover.w + 200), true);
});

test('five additional achievements can be unlocked through distinct gameplay actions', () => {
  const storage = { value: null, getItem() { return this.value; }, setItem(_key, value) { this.value = value; }, removeItem() { this.value = null; } };
  const progression = createProgressionSystem(storage, () => new Date('2026-11-23T12:00:00.000Z'));
  const actions = ['dog_kill', 'turret_kill', 'full_arsenal', 'clean_streak', 'third_floor_relic'];
  const ids = ['dogcatcher', 'turret_silencer', 'full_arsenal', 'untouchable', 'keep_treasure'];
  for (let index = 0; index < actions.length; index++) assert.equal(progression.recordAction(actions[index]).id, ids[index]);
  assert.equal(ACHIEVEMENT_DEFINITIONS.length, 20);
  assert.equal(progression.getProgress().unlockedCount, 5);
});

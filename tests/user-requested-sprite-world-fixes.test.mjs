import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerState } from '../js/modules/player-state.js';
import { createPlayerUpdateSystem } from '../js/modules/player-update-system.js';
import { BLAZKOWICZ_SPRITE_LAYOUT, selectBlazkowiczSpriteFrame } from '../js/modules/player-sprite-atlas.js';
import { createBuildingBlueprint } from '../js/modules/building-generation.js';
import { createExteriorWindowObjects, createExteriorWindowSystem, findExteriorWindowCrossing } from '../js/modules/exterior-window-system.js';
import { createBuildingUpdateSystem } from '../js/modules/building-update-system.js';
import { createBuildingLootSystem } from '../js/modules/building-loot.js';
import { createBuildingPopulationSystem } from '../js/modules/building-population.js';
import { createPickupSystem } from '../js/modules/pickup-system.js';
import { drawSecretArchivePortalFrame } from '../js/modules/building-renderer.js';

const GROUND = 590;
const quiet = () => {};

function makeMotion(keys, player = createPlayerState({ y: GROUND })) {
  const game = { player, keys, gameClock: 0, worldSpeed: 0, secretWallBlocked: false,
    exitWallBlocked: false, runCharge: 0, worldOffset: 0, distance: 0, score: 0 };
  return { game, system: createPlayerUpdateSystem({ game, keys, ground: GROUND, tone: quiet }) };
}

test('sprite atlas exposes a per-frame sole anchor rather than anchoring transparent tile padding', () => {
  for (const [animation, descriptor] of Object.entries(BLAZKOWICZ_SPRITE_LAYOUT.animations)) {
    assert.equal(descriptor.groundAnchors.length, descriptor.frames, `${animation} has an anchor for every frame`);
    descriptor.groundAnchors.forEach((anchor, index) => {
      assert.ok(anchor > 0 && anchor < BLAZKOWICZ_SPRITE_LAYOUT.frameHeight,
        `${animation} frame ${index} has a calibrated visible-sole anchor`);
    });
  }
  const crouched = selectBlazkowiczSpriteFrame({ player: { crouch: true }, worldSpeed: 0, gameClock: 0 });
  assert.equal(crouched.frame, 0);
  assert.equal(crouched.groundAnchorY, BLAZKOWICZ_SPRITE_LAYOUT.animations.crouch.groundAnchors[0]);
  assert.equal(selectBlazkowiczSpriteFrame({ player: { crouch: true }, worldSpeed: 0 }).groundAnchorY, 108,
    'all frames in the new atlas share the same sole baseline');
});

test('crouch jump is a low hop, preserves the crouch hitbox in air, and normal jump remains higher', () => {
  const crouchKeys = { crouch: true, jump: true };
  const crouch = makeMotion(crouchKeys);
  crouch.system.updateMotion({ dt: 1 / 60 });
  assert.equal(crouch.game.player.crouchJump, true);
  assert.equal(crouch.game.player.crouch, true);
  assert.equal(crouch.game.player.onGround, false);
  const launchVy = crouch.game.player.vy;
  assert.ok(launchVy > -8 && launchVy < -7, `low jump velocity is compact (${launchVy})`);
  crouchKeys.crouch = false;
  let highestY = crouch.game.player.y;
  for (let frame = 0; frame < 10; frame += 1) {
    crouch.system.updateMotion({ dt: 1 / 60 });
    highestY = Math.min(highestY, crouch.game.player.y);
    assert.equal(crouch.game.player.crouch, true, 'low-hop body remains compact after key release');
  }
  assert.ok(GROUND - highestY >= 35 && GROUND - highestY <= 65,
    `crouch hop reaches a low window-level arc (${GROUND - highestY}px)`);

  const normalKeys = { crouch: false, jump: true };
  const normal = makeMotion(normalKeys);
  normal.system.updateMotion({ dt: 1 / 60 });
  assert.equal(normal.game.player.crouchJump, false);
  assert.ok(normal.game.player.vy < launchVy, 'standing jump keeps its stronger launch velocity');
});

test('exterior windows stay inside their owning facade even when a blueprint anchor is malformed', () => {
  for (let type = 0; type <= 8; type += 1) {
    const building = createBuildingBlueprint(`window-owner-${type}`, 180, type, GROUND, () => .5);
    for (const window of createExteriorWindowObjects(building)) {
      assert.ok(window.x >= building.x + 1, `${building.archetype} pane starts inside building bounds`);
      assert.ok(window.x + window.w <= building.x + building.w - 1,
        `${building.archetype} pane ends inside building bounds`);
      const left = window.wallSide === 'left';
      if (left) assert.ok(window.localX + window.w <= (building.geometry?.outerWall ?? 28) - 1);
      else assert.ok(window.localX >= building.w - (building.geometry?.outerWall ?? 28) + 1);
    }
  }
  const malformed = createBuildingBlueprint('window-clamp', 300, 7, GROUND, () => .5);
  malformed.exteriorWindowAnchors = [
    { floor: 0, side: 'left', center: -900, width: 12, height: 92, index: 0 },
    { floor: 0, side: 'right', center: malformed.w + 900, width: 12, height: 92, index: 1 }
  ];
  const clamped = createExteriorWindowObjects(malformed);
  assert.equal(clamped.length, 2);
  assert.ok(clamped.every(window => window.x >= malformed.x && window.x + window.w <= malformed.x + malformed.w));
});

test('a low crouch-hop can pass through a broken pane but not intact glass', () => {
  const building = createBuildingBlueprint('crouch-window-exit', 250, 7, GROUND, () => .99);
  const pane = createExteriorWindowObjects(building).find(item => item.wallSide === 'left' && item.floorIndex === 0);
  const box = { x: 210, y: GROUND - 103, w: 42, h: 44 };
  const crossing = { building, floorIndex: 0, playerBox: box, scroll: 50 };
  assert.equal(findExteriorWindowCrossing({ ...crossing, obstacles: [pane] }), null,
    'crouched body does not ghost through unbroken glass during its low hop');
  const game = { buildings: [building], obstacles: [pane], visualFx: [], score: 0, notice: '', player: { y: GROUND } };
  const windows = createExteriorWindowSystem({ game, addParticles: quiet, tone: quiet });
  assert.equal(windows.damageExteriorWindow(pane, { damage: 2 }), true);
  const opened = findExteriorWindowCrossing({ ...crossing, obstacles: [pane] });
  assert.equal(opened?.broken, true);
  assert.equal(opened?.side, 'left');
  assert.ok(opened?.passageWidth >= box.w, 'the broken aperture fits the full crouched player box');
});

test('closed interior room doors stop world scroll and E opens the exact door that blocked the player', () => {
  const building = createBuildingBlueprint('interior-door-collision', 80, 7, GROUND, () => .99);
  const interiorDoor = building.doors.find(door => !door.outer && door.x === 294);
  assert.ok(interiorDoor);
  for (const door of building.doors) if (door.outer) door.open = true;
  const player = createPlayerState({ x: 329, y: GROUND, width: 42, height: 86 });
  const game = { player, buildings: [building], obstacles: [], covers: [], pickups: [], visualFx: [],
    worldSpeed: 8, worldOffset: 0, distance: 0, score: 0, notice: '' };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (_ground, floor) => building.floorYs[floor] ?? GROUND,
    updateStairTraversal: quiet });
  const frame = { dt: 1 / 60, scroll: 20, previousPlayerY: player.y };
  update.update(frame);
  assert.equal(frame.scroll, 0, 'interior closed-door collision cancels the shared world scroll');
  assert.equal(game.blockedOuterDoor.floor, 0);
  assert.equal(game.blockedOuterDoor.worldX, building.x + interiorDoor.x);
  const loot = createBuildingLootSystem({ game, ground: GROUND });
  assert.equal(loot.interactDoor(), true);
  assert.equal(interiorDoor.open, true);
  assert.equal(game.blockedOuterDoor, null);
});

test('the archive documents are fixed on the centre lectern tabletop', () => {
  const game = { buildingSerial: 0, buildings: [], obstacles: [], covers: [], pickups: [], enemies: [],
    weapons: [], unlocked: [], player: createPlayerState({ y: GROUND }), notice: '' };
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: GROUND,
    random: () => .5, createBuildingBlueprint, chooseBuildingType: () => 6, spawnEnemy: () => null, rand: () => 0 });
  population.spawnBuilding(6, 0);
  const building = game.buildings[0];
  const reward = game.pickups.find(item => item.kind === 'secret_documents');
  const floorY = building.floorYs[2];
  assert.ok(reward);
  assert.equal(reward.x, building.x + 115);
  assert.equal(reward.y, floorY - 84);
  assert.equal(reward.onTable, true);
  assert.equal(reward.stayOnSurface, true);

  const pickupSystem = createPickupSystem({ game, rectHit: () => false,
    applyAmmoPickup: () => ({ added: 0 }), collectWeaponPickup: () => false });
  pickupSystem.update({ dt: 1, playerBox: { x: 0, y: 0, w: 1, h: 1 } });
  assert.equal(reward.bob, 0, 'documents do not bob through the tabletop');
});

test('the secret archive foreground frame adds only a visible outline, never an opaque doorway fill', () => {
  const calls = { stroke: 0, fillRect: [] };
  const ctx = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    stroke() { calls.stroke++; }, fillRect(...args) { calls.fillRect.push(args); }
  };
  const building = { x: 100, secretRoom: { wallDestroyed: true, wallX: 179, portalWidth: 46, top: 300, bottom: 430 } };
  const frame = drawSecretArchivePortalFrame(ctx, building);
  assert.equal(frame.x, 279);
  assert.equal(frame.open, true);
  assert.ok(calls.stroke >= 2);
  assert.equal(calls.fillRect.length, 1, 'only the small apex glint is filled; player and room remain visible');
});


test('a crouched player exits through a broken upper-storey window and is released to fall outside', () => {
  const building = createBuildingBlueprint('upper-window-exit', 250, 0, GROUND, () => .99);
  const pane = createExteriorWindowObjects(building).find(item => item.wallSide === 'right' && item.floorIndex === 1);
  assert.ok(pane, 'the upper storey has a facade window');
  const floorY = building.floorYs[1];
  const player = { x: 190, y: floorY, w: 42, h: 86, crouch: true, floorIndex: 1,
    onGround: true, vy: 0, climbTargetY: null, climbBuildingId: null, verticalPlatformId: null,
    stairBuildingId: null, bypassRouteId: null };
  const playerBox = () => ({ x: player.x, y: player.y - 44, w: player.w, h: 44 });
  const playerCenter = player.x + player.w * .5;
  // Place the right facade portal just ahead of the player so a 10px scroll
  // sweeps its centre across the crouched body.
  building.x = playerCenter + 10 - (pane.passageLocalX + pane.passageWidth * .5);
  pane.x = building.x + pane.localX;
  pane.dead = true;
  building.brokenExteriorWindows = [{ id: pane.id, wallSide: 'right', floorIndex: 1,
    localX: pane.localX, passageLocalX: pane.passageLocalX, passageWidth: pane.passageWidth,
    y: pane.y, w: pane.w, h: pane.h }];
  const game = { player, buildings: [building], obstacles: [pane], worldSpeed: 6, worldOffset: 0,
    distance: 0, score: 0, notice: '', covers: [] };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox, getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: quiet });
  const firstFrame = { dt: 1 / 60, scroll: 10, previousPlayerY: player.y };
  update.update(firstFrame);
  assert.equal(firstFrame.scroll, 10);
  assert.equal(player.windowExitTransit?.side, 'right');
  assert.equal(player.onGround, false, 'the upper-floor support is detached after the window crossing');
  for (let i = 0; i < 4 && player.windowExitTransit; i += 1) {
    const frame = { dt: 1 / 60, scroll: 10, previousPlayerY: player.y };
    update.update(frame);
  }
  assert.equal(player.windowExitTransit, null, 'the whole body clears the facade before transit ends');
  assert.equal(player.floorIndex, 0, 'outside traversal returns the actor to the outdoor floor');
  assert.equal(player.onGround, false, 'the player is falling rather than being snapped back to the upper slab');
});

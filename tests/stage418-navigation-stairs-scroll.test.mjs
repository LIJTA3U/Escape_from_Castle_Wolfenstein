import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { advanceEnemyBuildingNavigation } from '../js/modules/enemies/enemy-navigation.js';
import { clampEnemyToBuildingFloor } from '../js/modules/enemies/enemy-update-system.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerTraversalSystem } from '../js/modules/player/player-traversal-system.js';
import { createStairTravel, advanceStairTraversal } from '../js/modules/player/player-controller.js';
import { interpolateStairFlight, getStairFlightTreads } from '../js/modules/world/stair-geometry.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';

const GROUND = 590;
const noOp = () => {};

test('soldiers open both outer portals and can leave every building archetype', () => {
  for (const buildingType of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    for (const side of ['left', 'right']) {
      const building = createBuildingBlueprint(`outer-exit-${buildingType}-${side}`, 500, buildingType, GROUND, () => 0.99);
      const door = building.doors.find(item => item.outer &&
        (side === 'left' ? item.x < building.w * 0.5 : item.x >= building.w * 0.5));
      assert.ok(door, `building type ${buildingType} should have a ${side} outside door`);
      const enemy = {
        type: 0,
        x: side === 'left' ? building.x + 160 : building.x + building.w - 160,
        y: GROUND, floorY: GROUND, w: 62, h: 91, floorIndex: 0,
        buildingId: building.id, alerted: true, stun: 0, walkBlend: 0
      };
      const player = {
        x: side === 'left' ? building.x - 220 : building.x + building.w + 160,
        y: GROUND, w: 42, floorIndex: 0
      };

      for (let tick = 0; tick < 600 && enemy.buildingId; tick += 1) {
        advanceEnemyBuildingNavigation(enemy, { dt: 0.05, player, buildings: [building], ground: GROUND });
        clampEnemyToBuildingFloor(enemy, [building], GROUND);
      }

      assert.equal(door.open, true, `building ${buildingType} ${side} door should be opened by a soldier`);
      assert.equal(enemy.buildingId, null, `building ${buildingType} ${side} soldier should be released from the building clamp`);
    }
  }
});

test('dogs still wait at a closed exterior door instead of opening it', () => {
  const building = createBuildingBlueprint('dog-exterior-door', 400, 0, GROUND, () => 0.99);
  const door = building.doors.find(item => item.outer && item.x < building.w * 0.5);
  for (const item of building.doors) if (!item.outer) item.open = true;
  const dog = {
    type: 7, x: building.x + 120, y: GROUND, floorY: GROUND, w: 70, h: 64,
    floorIndex: 0, buildingId: building.id, dogAlerted: true, dogState: 'tracking', stun: 0
  };
  const player = { x: building.x - 120, y: GROUND, w: 42, floorIndex: 0 };
  for (let tick = 0; tick < 100; tick += 1) {
    advanceEnemyBuildingNavigation(dog, { dt: 0.05, player, buildings: [building], ground: GROUND });
    clampEnemyToBuildingFloor(dog, [building], GROUND);
  }
  assert.equal(door.open, false);
  assert.equal(dog.buildingNavBlockedDoor, door);
});

test('dog navigation chooses an open alternate portal instead of waiting at a nearer closed door', () => {
  const building = {
    id: 'alternate-dog-portal', x: 0, w: 300, singleStorey: true,
    floorYs: [GROUND], top: GROUND - 140,
    rooms: [{ floor: 0, x0: 20, x1: 100 }, { floor: 0, x0: 135, x1: 270 }],
    doors: [
      { x: 115, width: 72, floor: 0, open: false, outer: false },
      { x: 116, width: 72, floor: 0, open: true, outer: false }
    ], stairLinks: []
  };
  const dog = { type: 7, x: 30, y: GROUND, floorY: GROUND, w: 70, h: 64,
    floorIndex: 0, buildingId: building.id, dogAlerted: true, dogState: 'approach', stun: 0 };
  const player = { x: 210, y: GROUND, w: 42, floorIndex: 0 };
  advanceEnemyBuildingNavigation(dog, { dt: .2, player, buildings: [building], ground: GROUND });
  assert.ok(dog.x > 30, 'the dog moves toward the open route instead of backing up to the closed door');
  assert.ok(!dog.buildingNavBlockedDoor);
});

test('stair links match rendered runs for all multi-storey building blueprints', () => {
  for (const type of [0, 1, 3, 4, 6]) {
    const building = createBuildingBlueprint(`stairs-${type}`, 120, type, GROUND, () => 0.99);
    assert.equal(building.stairLinks.length, building.floorYs.length - 1);
    for (const link of building.stairLinks) {
      assert.ok(Number.isFinite(link.fromX) && Number.isFinite(link.toX));
      assert.ok(link.fromX < link.toX);
      const player = createPlayerState({
        x: building.x + link.fromX - 21,
        y: building.floorYs[link.fromFloor],
        width: 42,
        height: 86
      });
      player.floorIndex = link.fromFloor;
      const travel = createStairTravel(player, building, GROUND, 1.05, 1280, 16, 1);
      assert.ok(travel, `type ${type} floor ${link.fromFloor} should have an ascending stair route`);
      assert.equal(travel.fromX, building.x + link.fromX - 21);
      assert.equal(travel.toX, building.x + link.toX - 21);

      const descendingPlayer = createPlayerState({
        x: building.x + link.toX - 21,
        y: building.floorYs[link.toFloor],
        width: 42,
        height: 86
      });
      descendingPlayer.floorIndex = link.toFloor;
      const descending = createStairTravel(descendingPlayer, building, GROUND, 1.05, 1280, 16, -1);
      assert.ok(descending, `type ${type} floor ${link.toFloor} should have a descending stair route`);
      assert.equal(descending.fromX, building.x + link.toX - 21);
      assert.equal(descending.toX, building.x + link.fromX - 21);
    }
  }
});

test('player begins at the lower stair tread and follows the actual flight without leaving the viewport', () => {
  const building = createBuildingBlueprint('player-stair-flight', 100, 0, GROUND, () => 0.99);
  const player = createPlayerState({
    x: building.x + building.stairStart - 21,
    y: GROUND, width: 42, height: 86
  });
  const game = { player, buildings: [building], worldSpeed: 0, notice: '' };
  const traversal = createPlayerTraversalSystem({ game, ground: GROUND, width: 640 });

  traversal.tryClimb();
  assert.equal(player.stairBuildingId, building.id);
  assert.equal(player.x, building.x + building.stairStart - 21);
  assert.equal(player.stairTravel.toX, building.x + building.stairEnd - 21);

  for (let tick = 0; tick < 80 && player.stairBuildingId; tick += 1) {
    traversal.updateStairTraversal(1 / 60);
    assert.ok(player.x >= 16);
    assert.ok(player.x + player.w <= 624);
  }
  assert.equal(player.stairBuildingId, null);
  assert.equal(player.floorIndex, 1);
  assert.equal(player.x, building.x + building.stairEnd - 21);
  assert.equal(player.y, building.floorYs[1]);
});


test('stair traversal stays on the straight rendered centerline and refuses off-screen endpoints', () => {
  const building = createBuildingBlueprint('stair-linearity', 100, 0, GROUND, () => 0.99);
  const link = building.stairLinks[0];
  const player = createPlayerState({
    x: building.x + link.fromX - 21,
    y: building.floorYs[link.fromFloor], width: 42, height: 86
  });
  player.floorIndex = link.fromFloor;
  const travel = createStairTravel(player, building, GROUND, 1, 1280, 16, 1);
  assert.ok(travel);
  player.stairBuildingId = building.id;
  player.stairTravel = travel;

  for (const progress of [0.1, 0.25, 0.5, 0.75, 0.9]) {
    const point = interpolateStairFlight(travel.fromX, travel.toX, travel.from, travel.to, progress);
    travel.time = progress * travel.duration;
    advanceStairTraversal(player, building, 0, GROUND, 1280, 16);
    assert.ok(Math.abs(player.x - point.x) < 1e-7);
    assert.ok(Math.abs(player.y - point.y) < 1e-7);
    assert.ok(player.x >= 16 && player.x + player.w <= 1264);
  }

  const treads = getStairFlightTreads({ worldX: building.x, link, floorYs: building.floorYs });
  assert.ok(treads.length > 0);
  for (const tread of treads) {
    const centerX = tread.x + tread.width * 0.5;
    const centerY = tread.y + tread.height;
    const progress = tread.progress;
    const expected = interpolateStairFlight(
      building.x + link.fromX, building.x + link.toX,
      building.floorYs[link.fromFloor], building.floorYs[link.toFloor], progress
    );
    assert.ok(Math.abs(centerX - expected.x) < 1e-7);
    assert.ok(Math.abs(centerY - expected.y) < 1e-7);
  }

  const nearRightEdge = createBuildingBlueprint('offscreen-stair', 1100, 0, GROUND, () => 0.99);
  const edgePlayer = createPlayerState({
    x: 1100 + nearRightEdge.stairStart - 21,
    y: GROUND, width: 42, height: 86
  });
  assert.equal(createStairTravel(edgePlayer, nearRightEdge, GROUND, 1, 1280, 16, 1), null);
});


test('enemy stair navigation follows the same straight flight geometry as the player and render treads', () => {
  const building = createBuildingBlueprint('enemy-stair-linearity', 180, 0, GROUND, () => 0.99);
  const link = building.stairLinks[0];
  const enemy = {
    type: 0, x: building.x + link.fromX - 31, y: GROUND,
    floorY: GROUND, w: 62, h: 91, floorIndex: link.fromFloor,
    buildingId: building.id, alerted: true, stun: 0, walkBlend: 0
  };
  const player = {
    x: building.x + link.toX - 21, y: building.floorYs[link.toFloor],
    w: 42, floorIndex: link.toFloor
  };
  advanceEnemyBuildingNavigation(enemy, {
    dt: 0.46, player, buildings: [building], ground: GROUND
  });
  assert.ok(enemy.buildingNavTransition);
  const progress = enemy.buildingNavTransition.time / enemy.buildingNavTransition.duration;
  const expected = interpolateStairFlight(
    building.x + link.fromX,
    building.x + link.toX,
    building.floorYs[link.fromFloor],
    building.floorYs[link.toFloor],
    progress
  );
  assert.ok(Math.abs(enemy.x + enemy.w * 0.5 - expected.x) < 1e-7);
  assert.ok(Math.abs(enemy.y - expected.y) < 1e-7);
});

test('player cannot snap onto stairs from the middle of a flight or descend from a remote room position', () => {
  const building = createBuildingBlueprint('stair-landing-only', 100, 0, GROUND, () => 0.99);
  const midX = (building.stairStart + building.stairEnd) * 0.5;
  const player = createPlayerState({
    x: building.x + midX - 21,
    y: GROUND, width: 42, height: 86
  });
  const game = { player, buildings: [building], worldSpeed: 0, notice: '' };
  const traversal = createPlayerTraversalSystem({ game, ground: GROUND, width: 1280 });
  traversal.tryClimb();
  assert.equal(player.stairBuildingId, null);
  assert.match(game.notice, /ПОДОЙДИ К ЛЕСТНИЦЕ/);

  player.floorIndex = 1;
  player.y = building.floorYs[1];
  player.x = building.x + building.w - 100;
  traversal.tryDescend();
  assert.equal(player.stairBuildingId, null);
  assert.match(game.notice, /ВЕРХНЕЙ ПЛОЩАДКЕ/);

  player.x = building.x + building.stairEnd - 21;
  traversal.tryDescend();
  assert.equal(player.stairBuildingId, building.id);
  assert.equal(player.stairTravel.toX, building.x + building.stairStart - 21);
});

test('closed-door collision cancels the proposed world scroll instead of moving the world around the player', () => {
  const building = createBuildingBlueprint('door-scroll-block', 250, 0, GROUND, () => 0.99);
  const player = createPlayerState({ x: 210, y: GROUND, width: 42, height: 86 });
  const game = {
    player, buildings: [building], obstacles: [], worldSpeed: 0,
    worldOffset: 0, distance: 0, score: 0, gameClock: 0, runCharge: 0
  };
  const keys = { forward: true };
  const motion = createPlayerUpdateSystem({ game, keys, ground: GROUND, tone: noOp });
  const buildingUpdate = createBuildingUpdateSystem({
    game, ground: GROUND, width: 1280, playerBox: () => ({
      x: player.x, y: player.y - player.h, w: player.w, h: player.h
    }),
    getBuildingFloorY: (ground, floor) => ground - floor * 145,
    updateStairTraversal: noOp
  });
  const frame = { dt: 0.05 };
  const originalBuildingX = building.x;

  motion.updateMotion(frame);
  assert.ok(frame.scroll > 0);
  buildingUpdate.update(frame);

  assert.equal(frame.scroll, 0);
  assert.equal(building.x, originalBuildingX);
  assert.equal(game.worldSpeed, 0);
  assert.equal(game.worldOffset, 0);
  assert.equal(game.distance, 0);
  assert.equal(game.score, 0);
  assert.match(game.notice, /ДВЕРЬ ЗАКРЫТА/);

  // Opening the same door lets the complete world resume as one transaction.
  building.doors[0].open = true;
  const nextFrame = { dt: 0.1 };
  motion.updateMotion(nextFrame);
  buildingUpdate.update(nextFrame);
  assert.ok(nextFrame.scroll > 0);
  assert.equal(building.x, originalBuildingX - nextFrame.scroll);
  assert.ok(game.worldOffset > 0);
});



test('a closed door already touching the player cannot slide through during a fast forward frame', () => {
  const building = createBuildingBlueprint('door-scroll-swept-contact', 210, 0, GROUND, () => 0.99);
  const player = createPlayerState({ x: 210, y: GROUND, width: 42, height: 86 });
  const game = {
    player, buildings: [building], obstacles: [], worldSpeed: 0,
    worldOffset: 0, distance: 0, score: 0, gameClock: 0, runCharge: 0
  };
  const motion = createPlayerUpdateSystem({ game, keys: { forward: true }, ground: GROUND, tone: noOp });
  const buildingUpdate = createBuildingUpdateSystem({
    game, ground: GROUND, width: 1280, playerBox: () => ({
      x: player.x, y: player.y - player.h, w: player.w, h: player.h
    }),
    getBuildingFloorY: (ground, floor) => ground - floor * 145,
    updateStairTraversal: noOp
  });
  const frame = { dt: 0.05 };
  motion.updateMotion(frame);
  assert.ok(frame.scroll > 0);
  buildingUpdate.update(frame);
  assert.equal(frame.scroll, 0);
  assert.equal(building.x, 210);
  assert.equal(game.worldOffset, 0);
});

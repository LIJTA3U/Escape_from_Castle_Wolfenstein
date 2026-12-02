import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createPlayerTraversalSystem } from '../js/modules/player/player-traversal-system.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { advanceLadderTraversal } from '../js/modules/player/player-controller.js';
import { createDogWorldOverlapResolver } from '../js/modules/enemies/dog-world-overlap.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { drawRetroBlazkowiczFace } from '../js/modules/ui/wolfenstein-retro-hud.js';
import { resolveCanvasDeathPose } from '../js/modules/player/player-renderer.js';

const GROUND = 590;
const quiet = () => {};

test('ladder climb owns vertical motion and is not overridden by a lift or bypass platform', () => {
  const building = createBuildingBlueprint('r21-ladder-ownership', 100, 0, GROUND, () => .5);
  const player = createPlayerState({ x: building.x + building.ladderOffset - 21, y: GROUND });
  player.verticalPlatformId = 'overlapping-lift';
  const lift = { id: 'overlapping-lift', type: 'vertical_platform', x: player.x - 20,
    w: player.w + 40, platformY: 505, platformBaseY: 505, platformTravel: 0 };
  const bypass = { id: 'ramp-under-ladder', type: 'bypass_route', x: player.x - 40,
    w: player.w + 80, h: 120, platformY: 470 };
  const game = { player, buildings: [building], obstacles: [lift, bypass], worldSpeed: 0,
    worldOffset: 0, distance: 0, score: 0, gameClock: 0, runCharge: 0,
    exitWallBlocked: false, secretWallBlocked: false, notice: '' };
  const keys = { climb: true, forward: false, backward: false, crouch: false, shift: false, jump: false };
  const traversal = createPlayerTraversalSystem({ game, ground: GROUND, width: 1280 });
  const motion = createPlayerUpdateSystem({ game, keys, ground: GROUND, tryClimb: traversal.tryClimb,
    advanceLadderTraversal: (actor, dt, speed, floor) =>
      advanceLadderTraversal(actor, dt, speed, floor, 1280, 16, building.floorYs), tone: quiet });
  const buildingUpdate = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: traversal.updateStairTraversal });

  for (let frameIndex = 0; frameIndex < 60; frameIndex += 1) {
    const frame = { dt: 1 / 60 };
    motion.updateMotion(frame);
    buildingUpdate.update(frame);
    if (frameIndex === 0) {
      assert.equal(player.climbTargetY, building.floorYs[1]);
      assert.equal(player.verticalPlatformId, null, 'starting the climb detaches from the lift');
      assert.equal(player.bypassRouteId, null);
    }
    if (frameIndex === 10) assert.ok(player.y < GROUND - 30, 'the player continues ascending instead of dropping');
  }
  assert.equal(player.y, building.floorYs[1]);
  assert.equal(player.floorIndex, 1);
  assert.equal(player.onGround, true);
  assert.equal(player.climbTargetY, null);
});

test('closed doors block both approach directions and stationary overlap is not treated as an open passage', () => {
  for (let type = 0; type <= 8; type += 1) {
    const blueprint = createBuildingBlueprint(`r21-doors-${type}`, 100, type, GROUND, () => .5);
    for (const door of blueprint.doors || []) {
      if (door.open) continue;
      for (const direction of [-1, 1]) {
        const floorY = blueprint.floorYs?.[door.floor] ?? GROUND;
        const doorWidth = door.width ?? 48;
        const left = blueprint.x + door.x - doorWidth / 2;
        const right = left + doorWidth;
        const x = direction > 0 ? left - 42 : right;
        const player = { x, y: floorY, w: 42, h: 86, floorIndex: door.floor,
          climbTargetY: null, climbBuildingId: null, stairBuildingId: null, onGround: true, vy: 0 };
        const building = { ...blueprint, doors: blueprint.doors.map(item => ({ ...item, open: false })) };
        const game = { player, buildings: [building], obstacles: [], worldSpeed: direction * 10,
          worldOffset: 0, distance: 0, score: 0, blockedOuterDoor: null, notice: '' };
        const update = createBuildingUpdateSystem({ game, ground: GROUND,
          playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
          getBuildingFloorY: (ground, floor) => building.floorYs?.[floor] ?? ground,
          updateStairTraversal: quiet });
        const frame = { dt: 1 / 60, scroll: direction, previousPlayerY: floorY };
        update.update(frame);
        assert.equal(frame.scroll, 0, `building ${type}, door ${door.x}, direction ${direction}`);
        assert.match(game.notice, /ДВЕРЬ ЗАКРЫТА/);
      }

      const floorY = blueprint.floorYs?.[door.floor] ?? GROUND;
      const doorWidth = door.width ?? 48;
      const doorCenter = blueprint.x + door.x;
      const player = { x: doorCenter - 12, y: floorY, w: 42, h: 86, floorIndex: door.floor,
        climbTargetY: null, climbBuildingId: null, stairBuildingId: null, onGround: true, vy: 0 };
      const building = { ...blueprint, doors: blueprint.doors.map(item => ({ ...item, open: false })) };
      const game = { player, buildings: [building], obstacles: [], worldSpeed: 0, worldOffset: 0,
        distance: 0, score: 0, blockedOuterDoor: null, notice: '' };
      const update = createBuildingUpdateSystem({ game, ground: GROUND,
        playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
        getBuildingFloorY: (ground, floor) => building.floorYs?.[floor] ?? ground,
        updateStairTraversal: quiet });
      const frame = { dt: 1 / 60, scroll: 0, previousPlayerY: floorY };
      update.update(frame);
      assert.ok(game.blockedOuterDoor, `stationary door contact remains classified as closed for building ${type}`);
    }
  }
});

test('a dog already inside a field cover walks through the nearest safe exit instead of freezing', () => {
  const cover = { id: 'r21-cover', x: 100, y: GROUND, w: 140, h: 75, blocksActors: true };
  const dog = { type: 7, x: 190, y: GROUND, floorY: GROUND, w: 70, h: 64,
    facing: -1, dogState: 'approach', dogAlerted: true, walkBlend: 0, runPhase: 0 };
  const blocked = (x1, _y1, _x2, _y2, _floor, _exclude, ignored, halfWidth = 0) => {
    if (ignored?.has(cover)) return false;
    return x1 + halfWidth > cover.x && x1 - halfWidth < cover.x + cover.w;
  };
  const resolver = createDogWorldOverlapResolver({ ground: GROUND, getCovers: () => [cover], isWorldBlocked: blocked });
  let ticks = 0;
  while (ticks < 20 && resolver.resolve(dog, .1)) ticks += 1;
  assert.ok(ticks > 0 && ticks < 20);
  assert.ok(dog.x >= cover.x + cover.w - 2, 'the whole canine body clears the cover boundary');
  assert.equal(dog.dogWorldBlocked, false);
  assert.equal(dog.dogEscapeCover, null);
  assert.ok(dog.dogState === 'search' || dog.dogState === 'patrol');
});

test('a blocked dog still registers hearing and remembers the source while its movement is paused', () => {
  const ai = createDogAISystem({ random: () => .5 });
  const dog = { type: 7, x: 300, y: GROUND, floorY: GROUND, w: 70, h: 64,
    facing: -1, dogState: 'search', dogBlockedDoorCooldown: .35, dogSearchTimer: 0 };
  const result = ai.update(dog, { dt: .05, player: { x: 600, y: GROUND, w: 42 },
    visible: false, sameLevel: true, heard: { x: 455, y: GROUND, kind: 'gunshot', strength: .9 } });
  assert.equal(result.blockedWait, true);
  assert.equal(result.heard, true);
  assert.equal(dog.dogAlerted, true);
  assert.equal(dog.dogTargetSource, 'sound:gunshot');
  assert.equal(dog.dogLastSeenX, 455);
  assert.equal(result.targetX, 455);
  assert.equal(result.canAttack, false);
});

test('Canvas HUD portrait is frontal and paints progressively stronger facial wounds without an atlas image', () => {
  const render = health => {
    const calls = [];
    const ctx = new Proxy({}, {
      get(_target, key) {
        if (typeof key === 'symbol') return undefined;
        return (...args) => calls.push([String(key), ...args]);
      },
      set() { return true; }
    });
    const canvas = { width: 64, height: 64, getContext: () => ctx };
    assert.equal(drawRetroBlazkowiczFace(canvas, { health, time: 0 }), true);
    return calls;
  };
  const healthy = render(100), injured = render(80), hurt = render(60), severe = render(40), critical = render(20);
  assert.equal(healthy.some(call => call[0] === 'drawImage'), false,
    'the HUD face never uses the full-body sprite atlas');
  assert.ok(healthy.some(call => call[0] === 'fillRect' && call[1] === 15 && call[2] === 17));
  assert.ok(healthy.some(call => call[0] === 'fillRect' && call[1] === 26 && call[2] === 17));
  const woundPixels = calls => calls.filter(call => call[0] === 'fillRect').length;
  assert.ok(woundPixels(injured) > woundPixels(healthy));
  assert.ok(woundPixels(hurt) > woundPixels(injured));
  assert.ok(woundPixels(severe) > woundPixels(hurt));
  assert.ok(woundPixels(critical) > woundPixels(severe));
});

test('Canvas corpse posture transitions smoothly from upright impact to a settled prone position', () => {
  const start = resolveCanvasDeathPose(0);
  const middle = resolveCanvasDeathPose(.54);
  const end = resolveCanvasDeathPose(1.1);
  assert.equal(start.rotation, 0);
  assert.ok(middle.rotation < 0 && middle.rotation > -1.28);
  assert.equal(end.rotation, -1.28);
  assert.equal(end.settled, true);
  assert.ok(end.offsetY > 0);
});

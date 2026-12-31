import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BLAZKOWICZ_RENDER_SCALE } from '../js/modules/player/player-renderer.js';
import { PLAYER_WEAPON_HAND_RIG, PLAYER_WEAPON_CANVAS_BOUNDS } from '../js/modules/weapons/weapon-sprite-atlas.js';
import {
  WORLD_PLATFORM_TYPES, WORLD_MOVING_PLATFORM_TYPES, VERTICAL_COVER_TYPES,
  getObstacleDimensions, createVerticalCover, isWorldPlatformType, isMovingWorldPlatformType
} from '../js/modules/world/world-generation.js';
import {
  createSecretArchiveDocumentPickup, shouldRetainSecretArchiveBuilding,
  shouldRetainSecretArchivePickup, syncSecretArchiveDocuments
} from '../js/modules/world/secret-archive-state.js';
import { selectProceduralObstacleType, SPECIAL_OBSTACLE_SPAWN_BANDS } from '../js/modules/world/environment-spawn.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Blazkowicz Sprite silhouette is approximately five-percent taller than Kessler and weapon scales with body', async () => {
  assert.equal(BLAZKOWICZ_RENDER_SCALE, 1.15);
  const generator = await read('../scripts/generate-player-full-atlas.py');
  assert.match(generator, /UNIFORM_SOURCE_SCALE = 0\.50/);
  const renderer = await read('../js/modules/player/player-renderer.js');
  assert.equal((renderer.match(/ctx\.scale\(BLAZKOWICZ_RENDER_SCALE, BLAZKOWICZ_RENDER_SCALE\)/g) || []).length, 2);
});

test('MP-43, Panzerfaust and Rail Cannon sprite bounds are reduced without moving hand pivots', () => {
  assert.deepEqual(PLAYER_WEAPON_CANVAS_BOUNDS[3], { width: 44, height: 18 });
  assert.deepEqual(PLAYER_WEAPON_CANVAS_BOUNDS[4], { width: 42, height: 17 });
  assert.deepEqual(PLAYER_WEAPON_CANVAS_BOUNDS[5], { width: 44, height: 18 });
  for (const index of [3, 4, 5]) {
    const rig = PLAYER_WEAPON_HAND_RIG.weapons[index];
    const supportX = rig.pivot.x + (rig.secondaryGrip.x - rig.grip.x) * rig.scaleX;
    const supportY = rig.pivot.y + (rig.secondaryGrip.y - rig.grip.y) * rig.scaleY;
    assert.ok(Math.abs(rig.pivot.x - PLAYER_WEAPON_HAND_RIG.bodyHand.x) < .001);
    assert.ok(Math.abs(supportX - PLAYER_WEAPON_HAND_RIG.supportHand.x) < .02);
    assert.ok(Math.abs(supportY - PLAYER_WEAPON_HAND_RIG.supportHand.y) < .02);
  }
});

test('Luger silhouette is smaller and its grip pivot sits on the measured trigger hand', () => {
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.bodyHand, { x: 86, y: 45 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.handOverlay.primary, { sx: 79, sy: 38, sw: 15, sh: 14 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.weapons[0].grip, { x: 121, y: 50 });
  assert.equal(PLAYER_WEAPON_CANVAS_BOUNDS[0].width, 24);
  assert.equal(PLAYER_WEAPON_HAND_RIG.weapons[0].canvasBounds.width, 24);
  assert.ok(PLAYER_WEAPON_HAND_RIG.weapons[0].scaleX < .36);
  const canvasRig = PLAYER_WEAPON_HAND_RIG.canvasPistol;
  assert.equal(canvasRig.weaponScale, .34);
  const triggerError = {
    x: canvasRig.weaponOrigin.x + canvasRig.triggerHand.x * canvasRig.weaponScale -
      (canvasRig.armPivot.x + canvasRig.triggerWrist.x * canvasRig.armScale),
    y: canvasRig.weaponOrigin.y + canvasRig.triggerHand.y * canvasRig.weaponScale -
      (canvasRig.armPivot.y + canvasRig.triggerWrist.y * canvasRig.armScale)
  };
  const supportError = {
    x: canvasRig.weaponOrigin.x + canvasRig.supportHand.x * canvasRig.weaponScale -
      (canvasRig.armPivot.x + canvasRig.supportWrist.x * canvasRig.armScale),
    y: canvasRig.weaponOrigin.y + canvasRig.supportHand.y * canvasRig.weaponScale -
      (canvasRig.armPivot.y + canvasRig.supportWrist.y * canvasRig.armScale)
  };
  assert.ok(Math.hypot(triggerError.x, triggerError.y) < .2);
  assert.ok(Math.hypot(supportError.x, supportError.y) < .3);
});

test('secret archive reward is rebuilt and re-anchored to its owner across camera and floor changes', () => {
  const building = { id: 8, x: -4200, w: 1160, floorYs: [590, 445, 300], secretRoom: {
    id: 'black-sun-archive-8', floor: 2, wallId: 'secret-wall-8', wallDestroyed: true
  } };
  const initial = createSecretArchiveDocumentPickup(building);
  assert.equal(initial.x, -4085);
  assert.equal(initial.y, 216);
  const pickups = [{ ...initial, x: 1900, y: 480 }, { ...initial, id: 'legacy-duplicate' }];
  assert.equal(shouldRetainSecretArchiveBuilding(building), true);
  assert.equal(shouldRetainSecretArchivePickup(pickups[0], [building]), true);
  assert.equal(syncSecretArchiveDocuments([building], pickups), 1);
  assert.equal(pickups.length, 1, 'old duplicate archive folders are collapsed');
  assert.equal(pickups[0].x, building.x + 115);
  assert.equal(pickups[0].y, building.floorYs[2] - 84);
  building.x = -4700;
  syncSecretArchiveDocuments([building], pickups);
  assert.equal(pickups[0].x, -4585, 'folder follows the building when the world scrolls out of view');
  pickups.length = 0;
  syncSecretArchiveDocuments([building], pickups);
  assert.equal(pickups.length, 1, 'missing quest reward is recreated while uncollected');
  building.secretRoom.documentsCollected = true;
  assert.equal(shouldRetainSecretArchiveBuilding(building), false);
  assert.equal(shouldRetainSecretArchivePickup(pickups[0], [building]), false);
});

test('new Iron bunker pylon is a destructible vertical cover with explicit geometry', () => {
  assert.ok(VERTICAL_COVER_TYPES.includes('iron_bunker_pylon'));
  assert.deepEqual(getObstacleDimensions('iron_bunker_pylon'), [76, 218]);
  const cover = createVerticalCover('iron_bunker_pylon', 320, getObstacleDimensions('iron_bunker_pylon'));
  assert.equal(cover.material, 'concrete');
  assert.equal(cover.hp, 22);
  assert.equal(cover.blocksActors, true);
  assert.equal(cover.blocksProjectiles, true);
  assert.equal(cover.blocksSight, true);
});

test('armoured lift is registered as a moving platform across world support and landing systems', () => {
  assert.ok(WORLD_PLATFORM_TYPES.includes('armoured_lift_platform'));
  assert.ok(WORLD_MOVING_PLATFORM_TYPES.includes('armoured_lift_platform'));
  assert.equal(isWorldPlatformType('armoured_lift_platform'), true);
  assert.equal(isMovingWorldPlatformType('armoured_lift_platform'), true);
  assert.deepEqual(getObstacleDimensions('armoured_lift_platform'), [176, 34]);
});

test('special set-piece spawn probabilities use non-overlapping bands; earlier tests cannot shadow later lifts', () => {
  assert.equal(SPECIAL_OBSTACLE_SPAWN_BANDS.length, 7);
  assert.equal(selectProceduralObstacleType(1300, .01), 'clockwork_lift');
  assert.equal(selectProceduralObstacleType(1100, .04), 'armoured_lift_platform');
  assert.equal(selectProceduralObstacleType(900, .06), 'fortress_lift');
  assert.equal(selectProceduralObstacleType(900, .10), 'mg42_nest');
  assert.equal(selectProceduralObstacleType(700, .13), 'gothic_step');
  assert.equal(selectProceduralObstacleType(600, .18), 'vertical_platform');
  assert.equal(selectProceduralObstacleType(500, .25), 'bonus_platform');
  assert.equal(selectProceduralObstacleType(1300, .03), 'armoured_lift_platform');
  assert.equal(selectProceduralObstacleType(600, .10), null, 'the MG42 band is unavailable below its distance gate');
});

test('new cover/platform have dedicated Wolfenstein render paths and developer spawn entries', async () => {
  const renderer = await read('../js/modules/world/environment-renderer.js');
  const consoleSource = await read('../js/modules/ui/developer-console.js');
  assert.match(renderer, /c\.type==='iron_bunker_pylon'/);
  assert.match(renderer, /o\.type==='armoured_lift_platform'/);
  assert.match(consoleSource, /'iron_bunker_pylon'.*'armoured_lift_platform'/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { BLAZKOWICZ_SPRITE_LAYOUT, selectBlazkowiczSpriteFrame, selectBlazkowiczActionSpriteFrame } from '../js/modules/player/player-sprite-atlas.js';
import { PLAYER_WEAPON_SPRITE_COUNT, PLAYER_WEAPON_SPRITE_LAYOUT, createWeaponSpriteAtlas, selectPlayerWeaponSpriteFrame } from '../js/modules/weapons/weapon-sprite-atlas.js';
import { createWeaponRenderer } from '../js/modules/weapons/weapon-renderer.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createExteriorWindowObjects, createExteriorWindowSystem, findExteriorWindowCrossing } from '../js/modules/world/exterior-window-system.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createBuildingLootSystem } from '../js/modules/world/building-loot.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { drawSecretArchivePortalFrame } from '../js/modules/world/building-renderer.js';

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

test('sprite actions keep a stable body, avoid idle crouch-jump, climb without a painted ladder, and show the equipped weapon', () => {
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { crouch: true, onGround: true }, gameClock: 1 }), null,
    'stationary crouch does not select a jump/action pose');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { crouch: true, onGround: false, crouchJump: false, vy: -4 } }), null,
    'an airborne crouch without an actual crouch-jump flag does not animate a jump');
  const crouchHop = selectBlazkowiczActionSpriteFrame({ player: { crouch: true, onGround: false, crouchJump: true, vy: -4 } });
  assert.equal(crouchHop.animation, 'crouchJump');
  const climb = selectBlazkowiczActionSpriteFrame({ player: { onGround: false, climbTargetY: 400 }, gameClock: .2 });
  assert.equal(climb.animation, 'climb');
  assert.ok([39, 38, 40].includes(climb.atlasFrame), 'climbing uses dedicated full-body climb cells with the painted ladder removed');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { fireAnim: .12, onGround: true } }).animation, 'fire',
    'the unified body has a firing pose while the selected weapon PNG is drawn on top');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { reloadAnim: .5, onGround: true } }).animation, 'reload',
    'the unified body has a reload pose while the selected weapon PNG is drawn on top');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { grenadeThrowAnim: .2 } }).atlasFrame, 35,
    'the release pose is selected once the throw animation passes its wind-up phase');
  assert.equal(PLAYER_WEAPON_SPRITE_COUNT, 7);
  for (let weaponIndex = 0; weaponIndex < PLAYER_WEAPON_SPRITE_COUNT; weaponIndex += 1) {
    assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex }).weaponIndex, weaponIndex,
      `the live weapon sprite follows equipped slot ${weaponIndex}`);
  }
  assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex: 2, player: { fireAnim: .18 } }).animation, 'fire');
  assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex: 2, player: { reloadAnim: .8, reloadTarget: 2 } }).animation, 'reload');
  assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex: 4, player: { panzerLoadTimer: .3 } }).animation, 'panzerLoad');
  assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex: 4, player: { weaponAmmo: 0 } }).animation, 'empty',
    'an empty Panzerfaust has a dedicated unloaded-launcher state');
  assert.equal(PLAYER_WEAPON_SPRITE_LAYOUT.weapons[3], 'STORM RIFLE',
    'the restored slot is the Storm Rifle, not an unimplemented Venom Gun');
});

test('Sprite mode draws all seven weapons from a real transparent PNG atlas, while Canvas remains vector-based', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const assetUrl = new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url);
  const metadataUrl = new URL('../assets/sprites/weapons/weapons-atlas.json', import.meta.url);
  const png = await readFile(assetUrl);
  const metadata = JSON.parse(await readFile(metadataUrl, 'utf8'));
  assert.ok((await stat(assetUrl)).size > 30000, 'the project contains a real weapon image atlas');
  assert.deepEqual([metadata.columns, metadata.rows, metadata.cellWidth, metadata.cellHeight], [5, 7, 192, 96]);
  assert.deepEqual(metadata.weaponOrder, PLAYER_WEAPON_SPRITE_LAYOUT.weapons.map(name => name.toLowerCase().replaceAll(' ', '-'))
    .map(name => name === 'luger-p08' ? name : name));
  assert.equal(png.readUInt32BE(0), 0x89504e47, 'the weapon asset is a PNG, not a generated Canvas buffer');

  const calls = [];
  const context = () => {
    const methods = {
      save: quiet, restore: quiet, translate: quiet, rotate: quiet, scale: quiet,
      clearRect: quiet, fillRect: quiet, strokeRect: quiet, beginPath: quiet, moveTo: quiet,
      lineTo: quiet, quadraticCurveTo: quiet, bezierCurveTo: quiet, closePath: quiet,
      fill: quiet, stroke: quiet, arc: quiet, ellipse: quiet, rect: quiet,
      drawImage: (...args) => calls.push(args),
      createLinearGradient: () => ({ addColorStop: quiet }),
      createRadialGradient: () => ({ addColorStop: quiet })
    };
    return new Proxy(methods, { get(target, key) { return key in target ? target[key] : quiet; },
      set(target, key, value) { target[key] = value; return true; } });
  };
  const fakeImage = { src: '', onload: null, onerror: null };
  const documentRef = { createElement: tag => tag === 'img' ? fakeImage : null };
  const weapons = Array.from({ length: PLAYER_WEAPON_SPRITE_COUNT }, (_, index) => ({
    ammo: index === 4 ? 2 : 12, suppressed: false
  }));
  const game = { player: { facing: 1, weaponThrown: false, fireAnim: 0, reloadAnim: 0,
    reloadTarget: -1, panzerLoadTimer: 0 }, weapons, weaponIndex: 0 };
  const renderer = createWeaponRenderer({ ctx: context(), game, documentRef });
  assert.equal(renderer.getWeaponSpriteStatus(), 'loading');
  fakeImage.onload();
  assert.equal(renderer.getWeaponSpriteStatus(), 'ready');

  for (let index = 0; index < PLAYER_WEAPON_SPRITE_COUNT; index += 1) {
    game.weaponIndex = index;
    renderer.beginFrame();
    renderer.drawHeldWeapon(210, 590, -9, { spriteArms: true });
    renderer.endFrame();
    const call = calls.at(-1);
    assert.equal(call[0], fakeImage, `slot ${index} draws the loaded PNG image itself`);
    assert.deepEqual(call.slice(1, 5), [0, index * 96, 192, 96], `slot ${index} selects its own atlas row`);
  }

  game.weaponIndex = 2;
  game.player.fireAnim = .18;
  renderer.drawHeldWeapon(210, 590, -9, { spriteArms: true });
  assert.equal(calls.at(-1)[1], 2 * 192, 'shotgun fire selects the fire column');
  game.player.fireAnim = 0; game.player.reloadAnim = .8; game.player.reloadTarget = 2;
  renderer.drawHeldWeapon(210, 590, -9, { spriteArms: true });
  assert.equal(calls.at(-1)[1], 3 * 192, 'reload uses the reload column of the equipped row');
  game.weaponIndex = 4; game.player.reloadAnim = 0; game.player.reloadTarget = 4; game.player.panzerLoadTimer = .3;
  renderer.drawHeldWeapon(210, 590, -9, { spriteArms: true });
  assert.equal(calls.at(-1)[1], 3 * 192, 'Panzerfaust loading uses the Panzerfaust reload sprite');

  const beforeCanvas = calls.length;
  const canvasRenderer = createWeaponRenderer({ ctx: context(), game, documentRef });
  canvasRenderer.drawHeldWeapon(210, 590, -9);
  assert.equal(calls.length, beforeCanvas, 'Canvas mode continues to draw the original vector weapon model');
});

test('weapon atlas restores Storm Rifle and keeps distinct Rail Cannon/Tesla silhouettes', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const metadata = JSON.parse(await readFile(new URL('../assets/sprites/weapons/weapons-atlas.json', import.meta.url), 'utf8'));
  const png = await readFile(new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url));
  assert.ok((await stat(new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url))).size > 30000);
  assert.equal(png.readUInt32BE(0), 0x89504e47);
  assert.deepEqual(metadata.weaponOrder, ['luger-p08','trench-smg','breach-shotgun','storm-rifle','panzerfaust','rail-cannon','tesla-gun']);
  assert.equal(metadata.weapons[5].weapon, 'rail-cannon');
  assert.equal(metadata.weapons[6].weapon, 'tesla-gun');
  const renderer = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /ctx\.translate\(x\+\(options\.spriteArms && options\.spriteAnchor !== 'canvas'\?\(selectedWeaponIndex===0\?30:20\):39\),y-50\+offsetY\)/);
  assert.match(renderer, /weaponSpriteAtlas\.draw\(ctx, pose, left, top, 192, 96\)/);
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
  for (let type = 0; type <= 8; type += 1) {
    const building = createBuildingBlueprint(`window-floor-${type}`, 180, type, GROUND, () => .5);
    const windows = createExteriorWindowObjects(building);
    if (building.floorYs.length < 2) assert.equal(windows.length, 0, `${building.archetype} has no ground-floor exterior windows`);
    else assert.ok(windows.every(window => window.floorIndex >= 1), `${building.archetype} only has upper-floor exterior windows`);
  }
  const malformed = createBuildingBlueprint('window-clamp', 300, 0, GROUND, () => .5);
  malformed.exteriorWindowAnchors = [
    { floor: 1, side: 'left', center: -900, width: 12, height: 92, index: 0 },
    { floor: 1, side: 'right', center: malformed.w + 900, width: 12, height: 92, index: 1 }
  ];
  const clamped = createExteriorWindowObjects(malformed);
  assert.equal(clamped.length, 2);
  assert.ok(clamped.every(window => window.x >= malformed.x && window.x + window.w <= malformed.x + malformed.w));
});

test('a low crouch-hop can pass through a broken pane but not intact glass', () => {
  const building = createBuildingBlueprint('crouch-window-exit', 250, 0, GROUND, () => .99);
  const floorIndex = 1;
  const floorY = building.floorYs[floorIndex];
  const pane = createExteriorWindowObjects(building).find(item => item.wallSide === 'left' && item.floorIndex === floorIndex);
  const box = { x: 210, y: floorY - 103, w: 42, h: 44 };
  const crossing = { building, floorIndex, playerBox: box, scroll: 50 };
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

test('broken upper-floor window portal still resolves when the floor index lags the player support height', () => {
  const building = createBuildingBlueprint('window-floor-lag', 250, 0, GROUND, () => .99);
  const pane = createExteriorWindowObjects(building).find(item => item.wallSide === 'left' && item.floorIndex === 1);
  pane.dead = true;
  const floorY = building.floorYs[1];
  const crossing = findExteriorWindowCrossing({ building, obstacles: [pane], floorIndex: 0,
    playerBox: { x: 230, y: floorY - 86, w: 42, h: 86 }, scroll: 18 });
  assert.ok(crossing, 'actual player height takes precedence over a one-frame stale floorIndex');
  assert.equal(crossing.floorIndex, 1);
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
  const player = { x: 190, y: floorY, w: 42, h: 86, crouch: true, floorIndex: 0,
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
  assert.equal(player.lastWindowTraversal?.floorIndex, 1, 'window traversal resolves the actual upper storey even if floorIndex is one tick stale');
  assert.equal(player.onGround, false, 'the upper-floor support is detached after the window crossing');
  for (let i = 0; i < 4 && player.windowExitTransit; i += 1) {
    const frame = { dt: 1 / 60, scroll: 10, previousPlayerY: player.y };
    update.update(frame);
  }
  assert.equal(player.windowExitTransit, null, 'the whole body clears the facade before transit ends');
  assert.equal(player.floorIndex, 0, 'outside traversal returns the actor to the outdoor floor');
  assert.equal(player.onGround, false, 'the player is falling rather than being snapped back to the upper slab');
});

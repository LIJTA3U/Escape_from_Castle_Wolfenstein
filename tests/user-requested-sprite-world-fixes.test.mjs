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
import { drawSecretArchivePortalFrame, drawSecretArchiveEntryHint } from '../js/modules/world/building-renderer.js';
import { createEnvironmentCollisionSystem } from '../js/modules/world/environment-collision-system.js';
import { createEnvironmentDestructionSystem } from '../js/modules/world/environment-destruction.js';
import { START_MENU_TIPS } from '../js/modules/ui/menu-controller.js';
import { createViewportController } from '../js/modules/rendering/viewport-controller.js';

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
  assert.ok([39, 38, 40].includes(climb.atlasFrame), 'actual ladder traversal uses dedicated full-body climb cells');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { climbTargetY: null, stairBuildingId: 'stair-1', onGround: true } }), null,
    'ordinary diagonal stair travel does not show the player-painted ladder pose');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { fireAnim: .12, onGround: true } }), null,
    'body frames with a baked generic gun are not layered over the selected weapon');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { reloadAnim: .5, onGround: true } }), null,
    'reload is animated by the selected weapon atlas, not a second baked rifle');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { peekState: { active: true }, onGround: true }, aiming: true }), null,
    'aiming keeps the body free of the generic rifle so only the equipped model is visible');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { grenadeThrowAnim: .2 } }).atlasFrame, 35,
    'the release pose is selected once the throw animation passes its wind-up phase');
  assert.equal(PLAYER_WEAPON_SPRITE_COUNT, 7);
  for (let weaponIndex = 0; weaponIndex < PLAYER_WEAPON_SPRITE_COUNT; weaponIndex += 1) {
    assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex }).weaponIndex, weaponIndex,
      `the live weapon sprite follows equipped slot ${weaponIndex}`);
  }
  const firingPose = selectPlayerWeaponSpriteFrame({ weaponIndex: 2, player: { fireAnim: .18 } });
  const reloadingPose = selectPlayerWeaponSpriteFrame({ weaponIndex: 2, player: { reloadAnim: .8, reloadTarget: 2 } });
  assert.equal(firingPose.animation, 'fire');
  assert.equal(reloadingPose.animation, 'reload');
  assert.equal(firingPose.angle, 0, 'firing recoil shifts the sprite locally but never cants the barrel');
  assert.equal(reloadingPose.angle, 0, 'reload motion does not tilt the full weapon artwork');
  assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex: 4, player: { panzerLoadTimer: .3 } }).animation, 'panzerLoad');
  assert.equal(selectPlayerWeaponSpriteFrame({ weaponIndex: 4, player: { weaponAmmo: 0 } }).animation, 'empty',
    'an empty Panzerfaust has a dedicated unloaded-launcher state');
  assert.equal(PLAYER_WEAPON_SPRITE_LAYOUT.weapons[3], 'MP-43',
    'the restored slot is the MP-43, not an unimplemented Venom Gun');
});

test('Sprite mode uses the seven-weapon PNG atlas while Canvas keeps its own procedural model', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const assetUrl = new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url);
  const metadataUrl = new URL('../assets/sprites/weapons/weapons-atlas.json', import.meta.url);
  const png = await readFile(assetUrl);
  const metadata = JSON.parse(await readFile(metadataUrl, 'utf8'));
  const playerRenderer = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const spriteBlock = playerRenderer.slice(playerRenderer.indexOf('function drawExperimentalSpritePlayer'), playerRenderer.indexOf('function drawPlayer'));
  assert.match(spriteBlock, /if\(playerRenderMode!==\'sprite\'\)return false/);
  assert.match(playerRenderer, /function drawPlayer\(\)[\s\S]*?drawExperimentalSpritePlayer\(x,y\)/);
  assert.match(playerRenderer, /drawWeaponArms\(x,y/);
  assert.ok((await stat(assetUrl)).size > 10000, 'the project contains a real weapon image atlas');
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
  let imageRequests = 0;
  const documentRef = { createElement: tag => { if (tag !== 'img') return null; imageRequests += 1; return fakeImage; } };
  const weapons = Array.from({ length: PLAYER_WEAPON_SPRITE_COUNT }, (_, index) => ({
    ammo: index === 4 ? 2 : 12, suppressed: false
  }));
  const game = { player: { facing: 1, weaponThrown: false, fireAnim: 0, reloadAnim: 0,
    reloadTarget: -1, panzerLoadTimer: 0 }, weapons, weaponIndex: 0 };
  const renderer = createWeaponRenderer({ ctx: context(), game, documentRef });
  assert.equal(renderer.getWeaponSpriteStatus(), 'idle');
  assert.equal(imageRequests, 0, 'Canvas renderer construction does not request the PNG weapon atlas');
  renderer.drawHeldWeapon(210, 590, -9);
  assert.equal(imageRequests, 0, 'Canvas drawing remains independent of all supplied weapon sprites');
  renderer.loadWeaponSpriteAtlas();
  assert.equal(renderer.getWeaponSpriteStatus(), 'loading');
  assert.equal(imageRequests, 1, 'the PNG atlas is requested only after Sprite mode explicitly loads it');
  fakeImage.onload();
  assert.equal(renderer.getWeaponSpriteStatus(), 'ready');

  for (let index = 0; index < PLAYER_WEAPON_SPRITE_COUNT; index += 1) {
    game.weaponIndex = index;
    renderer.beginFrame();
    renderer.drawHeldWeapon(210, 590, -9, { spriteAtlas: true });
    renderer.endFrame();
    const call = calls.at(-1);
    assert.equal(call[0], fakeImage, `slot ${index} draws the loaded PNG image itself`);
    assert.deepEqual(call.slice(1, 5), [0, index * 96, 192, 96], `slot ${index} selects its own atlas row`);
  }

  game.weaponIndex = 2;
  game.player.fireAnim = .18;
  renderer.drawHeldWeapon(210, 590, -9, { spriteAtlas: true });
  assert.equal(calls.at(-1)[1], 2 * 192, 'shotgun fire selects the fire column');
  game.player.fireAnim = 0; game.player.reloadAnim = .8; game.player.reloadTarget = 2;
  renderer.drawHeldWeapon(210, 590, -9, { spriteAtlas: true });
  assert.equal(calls.at(-1)[1], 3 * 192, 'reload uses the reload column of the equipped row');
  game.weaponIndex = 4; game.player.reloadAnim = 0; game.player.reloadTarget = 4; game.player.panzerLoadTimer = .3;
  renderer.drawHeldWeapon(210, 590, -9, { spriteAtlas: true });
  assert.equal(calls.at(-1)[1], 3 * 192, 'Panzerfaust loading uses the Panzerfaust reload sprite');

  const beforeCanvas = calls.length;
  const canvasRenderer = createWeaponRenderer({ ctx: context(), game, documentRef });
  const requestsBeforeCanvas = imageRequests;
  canvasRenderer.drawHeldWeapon(210, 590, -9);
  assert.equal(calls.length, beforeCanvas, 'Canvas mode continues to draw the original vector weapon model');
  assert.equal(imageRequests, requestsBeforeCanvas, 'a separate Canvas renderer instance never requests weapon PNGs');
});

test('weapon atlas restores MP-43 and keeps distinct Rail Cannon/Tesla silhouettes', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const metadata = JSON.parse(await readFile(new URL('../assets/sprites/weapons/weapons-atlas.json', import.meta.url), 'utf8'));
  const png = await readFile(new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url));
  assert.ok((await stat(new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url))).size > 10000);
  assert.equal(png.readUInt32BE(0), 0x89504e47);
  assert.deepEqual(metadata.weaponOrder, ['luger-p08','mp40','breach-shotgun','mp-43','panzerfaust','rail-cannon','tesla-gun']);
  assert.equal(metadata.weapons[5].weapon, 'rail-cannon');
  assert.equal(metadata.weapons[6].weapon, 'tesla-gun');
  const renderer = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /PLAYER_WEAPON_HAND_RIG\.bodyFrameOrigin/);
  assert.match(renderer, /rig\.pivot\.x/);
  assert.match(renderer, /PLAYER_WEAPON_HAND_RIG\.(pistol|longGun)/);
  assert.match(renderer, /weaponSpriteAtlas\.draw\(ctx, pose, left, top,/);
  const generator = await readFile(new URL('../scripts/generate-weapon-sprite-atlas.py', import.meta.url), 'utf8');
  assert.doesNotMatch(generator, /draw_arms|draw_grip_overlay|def glove|def sleeve/);
  assert.match(generator, /firearm geometry only/);
  assert.match(renderer, /PLAYER_WEAPON_SPRITE_LAYOUT\.cellWidth \* scale/);
});

test('reverse movement advances the same walk cycle without a reverse-only animation', () => {
  const keys = { backward: true };
  const player = createPlayerState({ y: GROUND });
  player.onGround = false; // even if the support flag lags, moving backward must not freeze the legs
  const motion = makeMotion(keys, player);
  for (let frame = 0; frame < 5; frame += 1) motion.system.updateMotion({ dt: 1 / 60 });
  assert.ok(motion.game.worldSpeed < 0, 'backward input still scrolls the world in reverse');
  assert.ok(player.spriteWalkPhase > 0, 'the regular walk phase continues while moving backward');
  const gait = selectBlazkowiczSpriteFrame({ player, worldSpeed: motion.game.worldSpeed });
  assert.equal(gait.animation, 'walk', 'backward movement reuses the ordinary walk animation');
});

test('all broken exterior-window openings remain discoverable after their pane objects are removed', () => {
  for (let type = 0; type <= 9; type += 1) {
    const building = createBuildingBlueprint(`all-window-passages-${type}`, 180, type, GROUND, () => .5);
    const panes = createExteriorWindowObjects(building);
    for (const pane of panes) {
      pane.dead = true;
      building.brokenExteriorWindows ||= [];
      building.brokenExteriorWindows.push({ id: pane.id, wallSide: pane.wallSide, localX: pane.localX,
        passageLocalX: pane.passageLocalX, passageWidth: pane.passageWidth, y: pane.y, w: pane.w, h: pane.h,
        floorIndex: pane.floorIndex, floorY: pane.floorY });
      const center = building.x + pane.passageLocalX + pane.passageWidth / 2;
      const box = { x: center - 21, y: pane.y + pane.h - 86, w: 42, h: 86 };
      for (const scroll of [-18, 18]) {
        const crossing = findExteriorWindowCrossing({ building, obstacles: [], floorIndex: pane.floorIndex,
          playerBox: box, scroll });
        assert.ok(crossing, `${building.archetype} ${pane.wallSide} floor ${pane.floorIndex} remains traversable`);
        assert.equal(crossing.side, pane.wallSide);
        assert.equal(crossing.broken, true);
      }
    }
  }
});

test('every generated upper-floor broken window enters its matching exterior transit', () => {
  for (let type = 0; type <= 9; type += 1) {
    const blueprint = createBuildingBlueprint(`all-window-transit-${type}`, 180, type, GROUND, () => .5);
    for (const originalPane of createExteriorWindowObjects(blueprint)) {
      const building = createBuildingBlueprint(`all-window-transit-${type}-${originalPane.wallSide}-${originalPane.floorIndex}-${originalPane.id}`, 180, type, GROUND, () => .5);
      const pane = createExteriorWindowObjects(building).find(item => item.wallSide === originalPane.wallSide &&
        item.floorIndex === originalPane.floorIndex && item.anchorIndex === originalPane.anchorIndex);
      assert.ok(pane, `pane recreated for ${building.archetype}`);
      const direction = pane.wallSide === 'right' ? 1 : -1;
      const scroll = direction * 10;
      const player = { x: 190, y: building.floorYs[pane.floorIndex], w: 42, h: 86, crouch: true,
        floorIndex: pane.floorIndex, facing: direction, onGround: true, vy: 0, climbTargetY: null,
        climbBuildingId: null, climbStartY: null, stairBuildingId: null, verticalPlatformId: null,
        bypassRouteId: null, windowExitTransit: null };
      const playerBox = () => ({ x: player.x, y: player.y - 44, w: player.w, h: 44 });
      const playerCenter = player.x + player.w * .5;
      const portalCenter = playerCenter + direction * 10;
      building.x = portalCenter - (pane.passageLocalX + pane.passageWidth * .5);
      pane.x = building.x + pane.localX;
      pane.dead = true;
      building.brokenExteriorWindows = [{ id: pane.id, wallSide: pane.wallSide,
        localX: pane.localX, passageLocalX: pane.passageLocalX, passageWidth: pane.passageWidth,
        y: pane.y, w: pane.w, h: pane.h, floorIndex: pane.floorIndex, floorY: pane.floorY }];
      for (const door of building.doors || []) door.open = true;
      const game = { player, buildings: [building], obstacles: [pane], covers: [], pickups: [],
        worldSpeed: scroll, worldOffset: 0, distance: 0, score: 0, notice: '' };
      const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280, playerBox,
        getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
        updateStairTraversal: quiet });
      const frame = { dt: 1 / 60, scroll, previousPlayerY: player.y };
      update.update(frame);
      assert.equal(player.lastWindowTraversal?.side, pane.wallSide,
        `${building.archetype} ${pane.wallSide} floor ${pane.floorIndex} is detected in the full collision pipeline`);
      assert.equal(player.lastWindowTraversal?.floorIndex, pane.floorIndex);
      assert.equal(player.windowExitTransit?.side, pane.wallSide,
        `${building.archetype} ${pane.wallSide} starts the correct outward transit`);
    }
  }
});

test('a contact mine uses the full explosion pipeline and damages the player', () => {
  const player = { x: 10, y: 100, floorY: 100, w: 30, h: 100, floorIndex: 0 };
  const mine = { type: 'mine', x: 10, y: 76, w: 30, h: 24, floorY: 100, dead: false, triggered: false };
  const game = { player, obstacles: [mine], visualFx: [], shake: 0, flash: 0, damageCooldown: 0 };
  const damage = [];
  const destruction = createEnvironmentDestructionSystem({ game, ground: 100,
    hurt: (amount, cause) => damage.push([amount, cause]), applyBlast: () => {},
    addParticles: () => {}, tone: () => {} });
  const collision = createEnvironmentCollisionSystem({ game, ground: 100, rectHit: () => true,
    hurt: () => assert.fail('the compatibility fallback must not run when full destruction is wired'),
    detonateBarrel: () => {}, destroyObstacle: destruction.destroyObstacle,
    addParticles: () => {}, tone: () => {} });
  collision.update({ playerBox: { x: 10, y: 0, w: 30, h: 100 } });
  collision.update({ playerBox: { x: 10, y: 0, w: 30, h: 100 } });
  assert.equal(mine.dead, true);
  assert.ok(game.visualFx.some(effect => effect.kind === 'blast'));
  assert.ok(game.visualFx.some(effect => effect.kind === 'mineExplosion'));
  assert.deepEqual(damage, [[2, 'mine-explosion']], 'contact only detonates and damages once');
});

test('archive hint remains visible at the view edge until the player leaves its building', () => {
  const calls = [];
  const ctx = { save: quiet, restore: quiet, fillRect: (...args) => calls.push(['fillRect', ...args]),
    strokeRect: (...args) => calls.push(['strokeRect', ...args]), fillText: (...args) => calls.push(['fillText', ...args]),
    beginPath: quiet, moveTo: quiet, lineTo: quiet, stroke: quiet };
  const building = { x: -220, w: 1160, secretRoom: { wallDestroyed: true, wallX: 179, top: 210, bottom: 354 } };
  const hint = drawSecretArchiveEntryHint(ctx, building, { x: 200, w: 42 }, 1280, 720);
  assert.ok(hint && hint.visible, 'discovered portal is represented even though its actual x is outside the viewport');
  assert.ok(calls.some(call => call[0] === 'fillText'));
  assert.equal(drawSecretArchiveEntryHint(ctx, building, { x: 980, w: 42 }, 1280, 720), false,
    'the hint disappears after the player has exited the building');
});

test('menu tip rotation covers enemy behavior and gameplay mechanics beyond SS tactics', () => {
  assert.ok(START_MENU_TIPS.length >= 8);
  assert.ok(START_MENU_TIPS.some(tip => tip.includes('шум')));
  assert.ok(START_MENU_TIPS.some(tip => tip.includes('Мины')));
  assert.ok(START_MENU_TIPS.some(tip => tip.includes('Собаки')));
  assert.ok(START_MENU_TIPS.some(tip => tip.includes('Генераторы Теслы')));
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
  for (let type = 0; type <= 9; type += 1) {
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
  for (let type = 0; type <= 9; type += 1) {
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

test('Tesla laboratory chest and its loot are kept out of generator collision boxes', () => {
  const blueprint = createBuildingBlueprint('tesla-safe-chest', 250, 8, GROUND, () => .5);
  assert.equal(blueprint.chestSlots[0].x, 655, 'the chest anchor is in the clear span between generator banks');
  const game = { buildingSerial: 0, buildings: [], obstacles: [], covers: [], pickups: [], enemies: [],
    weapons: [], unlocked: [], player: createPlayerState({ y: GROUND }), notice: '', visualFx: [] };
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: GROUND,
    random: () => .5, createBuildingBlueprint, chooseBuildingType: () => 8, spawnEnemy: () => null, rand: () => 0 });
  population.spawnBuilding(8, 0);
  const generators = game.obstacles.filter(item => item.type === 'tesla_generator');
  const chestLoot = createBuildingLootSystem({ game, ground: GROUND, random: () => .1 });
  chestLoot.openChest(game.buildings[0], game.buildings[0].chests[0]);
  for (const pickup of game.pickups) {
    for (const generator of generators) {
      const generatorBox = { x: generator.x, y: GROUND - generator.h, w: generator.w, h: generator.h };
      assert.equal(pickup.x < generatorBox.x + generatorBox.w && pickup.x + pickup.w > generatorBox.x &&
        pickup.y < generatorBox.y + generatorBox.h && pickup.y + pickup.h > generatorBox.y, false,
        `${pickup.kind} does not overlap a Tesla generator`);
    }
  }
  const chestLeft = blueprint.chestSlots[0].x - 24;
  assert.ok(chestLeft > generators[1].x - game.buildings[0].x + generators[1].w);
  assert.ok(chestLeft + 48 < generators[2].x - game.buildings[0].x);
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


test('aiming behind the player updates body and gun facing, while explosive Canvas/Sprite deaths reveal ash', async () => {
  const { readFile } = await import('node:fs/promises');
  const playerRenderer = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const weaponRenderer = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(playerRenderer, /Math\.cos\(Number\(aimAngle\) \|\| 0\)/,
    'horizontal aim decides which way the player sprite faces');
  assert.match(playerRenderer, /Math\.abs\(horizontal\) > \.22/,
    'near-vertical aim preserves the previous facing instead of flickering');
  assert.match(playerRenderer, /drawHeldWeapon\(x,y,0,\{spriteAtlas:true,facing,aimAngle(?:,rigOverride:motionRig,bodyFrameOrigin)?\}\)/,
    'the equipped sprite weapon receives the same resolved facing as the body');
  assert.match(weaponRenderer, /const facing = options\.facing \?\? \(player\.facing \|\| 1\)/,
    'the weapon renderer uses the body-facing override');
  assert.match(playerRenderer, /if \(deathSequence\?\.explosive\) return true;/,
    'Sprite renderer immediately hides the body when the explosive death state is committed');
  assert.match(playerRenderer, /if \(game\.deathSequence\?\.explosive\) return;/,
    'Canvas renderer uses the same immediate ash transition');
});

test('secret archive portal is redrawn from live floor state outside cached building bitmaps', async () => {
  const { readFile } = await import('node:fs/promises');
  const worldRenderer = await readFile(new URL('../js/modules/world/world-renderer.js', import.meta.url), 'utf8');
  const buildingRenderer = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  const cachedBuildings = worldRenderer.indexOf('buildings.drawBuilding(building)');
  const dynamicPortal = worldRenderer.indexOf('buildings.drawSecretArchivePortal?.(building)');
  const shadows = worldRenderer.indexOf('world.drawDynamicShadow');
  assert.ok(cachedBuildings >= 0 && dynamicPortal > cachedBuildings && dynamicPortal < shadows,
    'the destroyed-wall aperture is redrawn immediately after the building cache and before actor shadows');
  assert.ok(buildingRenderer.includes('drawSecretArchivePortal( ...args ) { sync(); return drawSecretArchivePortal(ctx,...args); }'),
    'the dynamic portal call uses the live building renderer facade');
});


test('mobile viewport resize keeps portrait screens upright and blocks gameplay until landscape', () => {
  let writes = 0;
  const styleValues = {};
  const style = new Proxy(styleValues, {
    set(target, property, value) { writes += 1; target[property] = value; return true; }
  });
  const listeners = new Map();
  const mediaListeners = new Map();
  const makeEvents = store => ({
    addEventListener(type, callback) { store.set(type, callback); },
    removeEventListener(type) { store.delete(type); }
  });
  const classes = new Set();
  const shell = { style, classList: {
    toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); }
  } };
  const viewport = { ...makeEvents(listeners), width: 390.4, height: 844.4 };
  const windowRef = {
    ...makeEvents(listeners), innerWidth: 390, innerHeight: 844, visualViewport: viewport,
    matchMedia: () => ({ matches: true, ...makeEvents(mediaListeners) })
  };
  const controller = createViewportController({ shell, windowRef });
  const dispose = controller.bind();
  const initialWrites = writes;
  assert.ok(initialWrites > 0);
  assert.equal(style.width, '390px');
  assert.equal(style.height, '844px');
  assert.equal(style.transform, 'none');
  assert.ok(classes.has('game-portrait-blocked'));

  controller.resize();
  viewport.width = 390.49;
  viewport.height = 844.49;
  controller.resize();
  assert.equal(writes, initialWrites, 'duplicate and sub-pixel resize notifications do not rewrite CSS');

  viewport.width = 412;
  viewport.height = 915;
  controller.resize();
  assert.ok(writes > initialWrites, 'a real viewport-size change updates the mobile shell');
  dispose();
  dispose();
  assert.equal(listeners.size, 0, 'event listeners are disposed once without leaks');
  assert.equal(mediaListeners.size, 0, 'pointer capability listener is disposed');
});

test('mobile viewport stays upright in every app state and unlocks only in landscape', () => {
  const listeners = new Map();
  const resizeEvents = new Map();
  const mediaListeners = new Map();
  const classes = new Set(['pcMenuOverlay']);
  const style = {};
  const shell = { style, classList: {
    toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); }
  } };
  const viewport = {
    width: 390, height: 844,
    addEventListener(type, callback) { resizeEvents.set(type, callback); },
    removeEventListener(type) { resizeEvents.delete(type); }
  };
  const windowRef = {
    innerWidth: 390, innerHeight: 844, visualViewport: viewport,
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type) { listeners.delete(type); },
    matchMedia: () => ({ matches: true,
      addEventListener(type, callback) { mediaListeners.set(type, callback); },
      removeEventListener(type) { mediaListeners.delete(type); }
    })
  };
  const controller = createViewportController({ shell, windowRef });
  const dispose = controller.bind();
  assert.equal(style.transform, 'none', 'title screen stays upright in portrait');
  assert.ok(classes.has('game-portrait-blocked'));
  classes.add('archiveOverlay');
  controller.resize();
  assert.ok(classes.has('game-portrait-blocked'), 'archive stays blocked in portrait too');
  classes.delete('pcMenuOverlay');
  classes.delete('archiveOverlay');
  viewport.width = 844;
  viewport.height = 390;
  controller.resize();
  assert.equal(style.transform, 'none', 'landscape uses the native viewport without rotation');
  assert.ok(!classes.has('game-portrait-blocked'), 'landscape removes the rotation gate');
  dispose();
  assert.equal(listeners.size, 0);
  assert.equal(resizeEvents.size, 0);
  assert.equal(mediaListeners.size, 0);
});

test('castle sprites and supports are clipped behind the grass lip and road in both modes', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  const helper = source.slice(source.indexOf('function drawCastleBackgroundLandmark'), source.indexOf('function drawStoryCastleLandmark'));
  assert.match(helper, /ctx\.rect\(0,0,W,Math\.min\(H,GROUND\+7\)\)/);
  assert.match(helper, /drawCastleLandmark\(x,baseY,scale\)/);
  assert.match(helper, /drawCastleSideSupport\(x,scale,1\)/);
  assert.match(helper, /function drawCastleForegroundGrassLip\(opacity = 1\)[\s\S]*?getWorldRenderMode\(\)!=='sprite'/);
  assert.match(helper, /globalAlpha \*= grassOpacity/);
  assert.match(source, /drawCastleBackgroundLandmark\(presentation\.x,\s*presentation\.y\s*\+\s*spriteSink,\s*presentation\.scale\)/);
  assert.match(source, /drawCastleBackgroundLandmark\(castleX,GROUND\+STORY_CASTLE_SPRITE_SINK\*castleScale,castleScale\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createEnemyMovementStage } from '../js/modules/enemies/enemy-update-movement-stage.js';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { createGeistAttackController } from '../js/modules/enemies/attack-controllers/geist-attack-controller.js';
import { PLAYER_DEATH_PRESENTATION_DURATION } from '../js/modules/player/player-death-sequence.js';
import { PLAYER_WEAPON_HAND_RIG, PLAYER_WEAPON_CANVAS_BOUNDS, PLAYER_WEAPON_SPRITE_ALPHA_BOUNDS } from '../js/modules/weapons/weapon-sprite-atlas.js';
import { drawPlayerSpriteComposition } from '../js/modules/player/rendering/player-sprite-compositor.js';

const intersects = (a, b) => !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const makePlayerBox = x => ({ x, y: 504, w: 42, h: 86 });
const makeGeist = extra => ({ type: 10, x: 100, y: 514, w: 48, h: 54, floorY: 590,
  stun: 0, diving: false, diveTime: 0, diveCooldown: 0, diveHit: false,
  geistBlinkState: null, geistAttackCooldown: 0, geistAttackState: null,
  flightPhase: 0, aim: 0, ...extra });
const makePlayer = () => ({ x: 200, y: 590, w: 42, h: 86, floorY: 590, hp: 100 });

function makeAttackController({ blocked = false, onHurt = () => {} } = {}) {
  const player = makePlayer();
  const box = makePlayerBox(200);
  const controller = createGeistAttackController({
    hurt: onHurt, addParticles: () => {}, tone: () => {}, sfxGeist: () => {},
    segmentBlockedByWorld: () => blocked, playerBox: () => box
  });
  return { player, box, controller };
}

function advanceToGeistStrike(controller, enemy, player, box) {
  const base = { player, playerBox: box, sameLevel: true, hidden: false,
    canAttack: true, dx: -100, damageCooldown: 0, visualFx: [], ground: 590 };
  controller.updateGeist(enemy, { ...base, dt: .1 });
  assert.equal(enemy.geistAttackState, 'windup');
  controller.updateGeist(enemy, { ...base, dt: .2 });
  controller.updateGeist(enemy, { ...base, dt: .2 });
  assert.equal(enemy.geistAttackState, 'strike');
  assert.equal(enemy.diving, true);
}

test('R37 sprite rig maps both hands and each of seven independent weapon sprites to Canvas bounds', () => {
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.bodyHand, { x: 95, y: 33 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.supportHand, { x: 72, y: 36 });
  const primaryPatch = PLAYER_WEAPON_HAND_RIG.handOverlay.primary;
  const supportPatch = PLAYER_WEAPON_HAND_RIG.handOverlay.support;
  assert.ok(Math.abs(primaryPatch.sx + primaryPatch.sw / 2 - PLAYER_WEAPON_HAND_RIG.bodyHand.x) < 2);
  assert.ok(Math.abs(primaryPatch.sy + primaryPatch.sh / 2 - PLAYER_WEAPON_HAND_RIG.bodyHand.y) < 2);
  assert.ok(Math.abs(supportPatch.sx + supportPatch.sw / 2 - PLAYER_WEAPON_HAND_RIG.supportHand.x) < 2);
  assert.ok(Math.abs(supportPatch.sy + supportPatch.sh / 2 - PLAYER_WEAPON_HAND_RIG.supportHand.y) < 2);
  assert.equal(PLAYER_WEAPON_HAND_RIG.weapons.length, 7);
  assert.equal(PLAYER_WEAPON_HAND_RIG.weapons[0].showSupportHandOverlay, false, 'pistol uses its primary grip without a floating support fist');
  assert.ok(PLAYER_WEAPON_HAND_RIG.weapons.slice(1).every(rig => rig.showSupportHandOverlay === true));
  for (let i = 0; i < 7; i += 1) {
    const rig = PLAYER_WEAPON_HAND_RIG.weapons[i];
    const sprite = PLAYER_WEAPON_SPRITE_ALPHA_BOUNDS[i];
    const canvas = PLAYER_WEAPON_CANVAS_BOUNDS[i];
    assert.ok(Math.abs(sprite.width * rig.scaleX - canvas.width) < 1e-8);
    assert.ok(Math.abs(sprite.height * rig.scaleY - canvas.height) < 1e-8);
    assert.ok(Math.abs(rig.pivot.x + (rig.secondaryGrip.x - rig.grip.x) * rig.scaleX - rig.supportPivot.x) < .02);
    assert.ok(Math.abs(rig.pivot.y + (rig.secondaryGrip.y - rig.grip.y) * rig.scaleY - rig.supportPivot.y) < .02);
  }
});

test('R53 armed sprite compositor keeps the full body cell and restores hands after the rotating weapon layer', () => {
  const calls = [];
  const atlas = { draw: (_ctx, frame, _x, _y, _w, _h) => calls.push(frame.sh === 40 ? 'lower' : 'upper') };
  const result = drawPlayerSpriteComposition({
    ctx: {}, atlas, frame: { sx: 0, sy: 0, sw: 128, sh: 112, groundAnchorY: 108 },
    weaponReadyFrame: { sx: 0, sy: 448, sw: 128, sh: 112 }, armed: true, x: 10, top: 20,
    drawWeapon: () => { calls.push('weapon'); return { pivotX: 60, pivotY: 30, rotation: .2 }; },
    drawHands: ({ weaponPose }) => { assert.equal(weaponPose.rotation, .2); calls.push('hands'); }
  });
  assert.equal(result, true);
  assert.deepEqual(calls, ['upper', 'weapon', 'hands']);
});

test('R37 explosion death hides the body in the same render tick and uses one 3500ms presentation duration', async () => {
  assert.equal(PLAYER_DEATH_PRESENTATION_DURATION, 3.5);
  const renderer = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const damage = await readFile(new URL('../js/modules/player/player-damage-controller.js', import.meta.url), 'utf8');
  assert.match(renderer, /if\s*\(\s*deathSequence\?\.explosive\s*\)\s*return true;/);
  assert.match(renderer, /if\s*\(\s*deathSequence\?\.explosive\s*\)\s*return;/);
  assert.match(renderer, /if \(game\.deathSequence\?\.explosive\) return;/);
  assert.match(damage, /remaining: PLAYER_DEATH_PRESENTATION_DURATION/);
  assert.match(damage, /kind: explosive \? 'playerAshPile' : 'playerDeathBlood'/);
  assert.match(damage, /if \(explosive\) addParticles\(cx, floorY - 38, '#a6aaa2', 24\)/);
  assert.doesNotMatch(damage, /remaining: 5\b|life: 5, max: 5/);
});

test('R37 death portrait keeps all maximal injury tiers on top of the dead expression', async () => {
  const hud = await readFile(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8');
  assert.match(hud, /const damageHealth = faceState === 'dead' \? 0 : health/);
  assert.match(hud, /const showHealthDamage = health > 0 \|\| faceState === 'dead'/);
  for (const colour of ['#a84e48', '#9d4541', '#71313a']) assert.ok(hud.includes(colour));
});

test('Geist enters a wind-up and committed strike only with same-floor perception and line of sight', () => {
  const visible = makeAttackController();
  const enemy = makeGeist();
  const base = { player: visible.player, playerBox: visible.box, sameLevel: true, hidden: false,
    canAttack: false, dx: -100, damageCooldown: 0, visualFx: [], ground: 590 };
  visible.controller.updateGeist(enemy, { ...base, dt: .1 });
  assert.equal(enemy.geistAttackState, 'windup', 'visible supernatural targets do not wait on human guard suspicion gating');
  visible.controller.updateGeist(enemy, { ...base, dt: .2 });
  visible.controller.updateGeist(enemy, { ...base, dt: .2 });
  assert.equal(enemy.geistAttackState, 'strike');
  assert.equal(enemy.diving, true);

  const blocked = makeAttackController({ blocked: true });
  const blockedEnemy = makeGeist();
  blocked.controller.updateGeist(blockedEnemy, { dt: .1, player: blocked.player, playerBox: blocked.box,
    sameLevel: true, hidden: false, canAttack: true, dx: -100, damageCooldown: 0, visualFx: [] });
  assert.notEqual(blockedEnemy.geistAttackState, 'windup');
});


test('Geist can still begin a warned attack when the player is already at point-blank range', () => {
  const { player, box, controller } = makeAttackController();
  player.x = 102; box.x = 102;
  const enemy = makeGeist();
  controller.updateGeist(enemy, { dt: .1, player, playerBox: box, sameLevel: true,
    hidden: false, canAttack: false, dx: 4, damageCooldown: 0, visualFx: [] });
  assert.equal(enemy.geistAttackState, 'windup');
});

test('Geist lunge uses the shared hitbox/damage path and hits only after an unobstructed overlap', () => {
  let hits = 0;
  const { player, box, controller } = makeAttackController({ onHurt: () => { hits += 1; } });
  const enemy = makeGeist();
  advanceToGeistStrike(controller, enemy, player, box);
  const stage = createEnemyMovementStage({
    game: { player, enemies: [enemy], buildings: [], visualFx: [] }, ground: 590,
    isWorldBlocked: () => false, hurt: () => { hits += 1; }, addParticles: () => {},
    sfxGeist: () => {}, tone: () => {}, playerBox: () => box, rectHit: intersects
  });
  stage.update(enemy, { dt: .08, scroll: 0, player, playerBox: box, buildings: [], visualFx: [], damageCooldown: 0 });
  assert.equal(hits, 1);
  assert.equal(enemy.diveHit, true);
});

test('Geist cannot damage through a wall or a missed attack volume', () => {
  let hits = 0;
  const { player, box, controller } = makeAttackController({ onHurt: () => { hits += 1; } });
  const enemy = makeGeist();
  advanceToGeistStrike(controller, enemy, player, box);
  const blockedStage = createEnemyMovementStage({
    game: { player, enemies: [enemy], buildings: [], visualFx: [] }, ground: 590,
    isWorldBlocked: () => true, hurt: () => { hits += 1; }, addParticles: () => {},
    sfxGeist: () => {}, tone: () => {}, playerBox: () => box, rectHit: intersects
  });
  blockedStage.update(enemy, { dt: .08, scroll: 0, player, playerBox: box, buildings: [], visualFx: [], damageCooldown: 0 });
  assert.equal(hits, 0);

  const missed = makeGeist({ diving: true, diveTime: 0, facingPlayer: true });
  const farBox = makePlayerBox(420);
  const missStage = createEnemyMovementStage({
    game: { player, enemies: [missed], buildings: [], visualFx: [] }, ground: 590,
    isWorldBlocked: () => false, hurt: () => { hits += 1; }, addParticles: () => {},
    sfxGeist: () => {}, tone: () => {}, playerBox: () => farBox, rectHit: intersects
  });
  missStage.update(missed, { dt: .08, scroll: 0, player, playerBox: farBox, buildings: [], visualFx: [], damageCooldown: 0 });
  assert.equal(hits, 0);
});

test('Geist does not have its committed dive canceled merely because it is inside a building', () => {
  const player = makePlayer();
  const enemy = makeGeist({ buildingId: 'totenkopf-warehouse', diving: true, diveTime: .05, facingPlayer: true });
  const farBox = { x: 420, y: 504, w: 42, h: 86 };
  const stage = createEnemyMovementStage({
    game: { player, enemies: [enemy], buildings: [{ id: 'totenkopf-warehouse' }], visualFx: [] },
    ground: 590, isWorldBlocked: () => false, hurt: () => {}, addParticles: () => {},
    sfxGeist: () => {}, tone: () => {}, playerBox: () => farBox, rectHit: intersects
  });
  stage.update(enemy, { dt: .1, scroll: 0, player, playerBox: farBox,
    buildings: [{ id: 'totenkopf-warehouse' }], visualFx: [], damageCooldown: 0 });
  assert.equal(enemy.diving, true);
  assert.ok(enemy.diveTime > .05);
});

test('EnemyUpdateSystem routes live Geist updates into the supernatural attack controller', async () => {
  const player = makePlayer();
  const box = makePlayerBox(200);
  const enemy = makeGeist();
  const game = { player, enemies: [enemy], buildings: [], covers: [], obstacles: [], enemyBullets: [], visualFx: [],
    bullets: [], pickups: [], particles: [], muzzleFlashes: [], damageCooldown: 0, meleeCooldown: 0, notice: '', worldSpeed: 0 };
  const attackRuntime = createEnemyAttackRuntime({
    hurt: () => {}, addParticles: () => {}, tone: () => {}, sweepTone: () => {}, sfxTesla: () => {},
    sfxGeist: () => {}, launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false,
    playerBox: () => box, ground: 590
  });
  const aiSystem = {
    update: actor => ({ dx: (actor.x + actor.w * .5) - (player.x + player.w * .5), sameLevel: true,
      hidden: false, canAttack: true, recentVisualContact: true, state: 'alert', range: 780 }),
    updateBuildingNavigation: () => {}
  };
  const update = createEnemyUpdateSystem({
    game, enemyTypes: Array.from({ length: 14 }, () => ({ range: 780 })), aiSystem, attackRuntime,
    playerBox: () => box, hiddenBy: () => false, hurt: () => {}, addParticles: () => {},
    sfxGeist: () => {}, tone: () => {}, resolveActorCoverCollision: () => {}, rectHit: intersects,
    dogAISystem: { update: () => null }, dogPackSystem: { coordinate: () => new Map() },
    isWorldBlocked: () => false, sfxDogBark: () => {}, sfxDogGrowl: () => {}, sfxDogBite: () => {}
  });
  update.update({ dt: .1, scroll: 0, pb: box });
  assert.equal(enemy.geistAttackState, 'windup');
});

test('R37 sprite assets retain valid transparent PNG contracts and no legacy armed frame bank', async () => {
  const { readFile: readBytes, readdir } = await import('node:fs/promises');
  const png = async path => {
    const bytes = await readBytes(new URL(path, import.meta.url));
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(bytes.readUInt32BE(8), 13, 'first chunk is IHDR');
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bitDepth: bytes[24], colorType: bytes[25] };
  };
  const specs = [
    ['../assets/sprites/blazkowicz/blazkowicz-full-atlas.png', 768, 784],
    ['../assets/sprites/blazkowicz/blazkowicz-action-atlas.png', 512, 448],
    ['../assets/sprites/weapons/weapons-atlas.png', 960, 672],
    ['../assets/sprites/geist/geist-atlas.png', 640, 448],
    ['../assets/sprites/kessler/kessler-old-blood-atlas.png', 384, 864]
  ];
  for (const [path, width, height] of specs) {
    const header = await png(path);
    assert.deepEqual([header.width, header.height], [width, height], `${path} dimensions`);
    assert.equal(header.bitDepth, 8);
    assert.equal(header.colorType, 6, `${path} must retain RGBA alpha`);
  }
  const frames = JSON.parse(await readBytes(new URL('../assets/sprites/blazkowicz/blazkowicz-full-atlas.frames.json', import.meta.url), 'utf8'));
  assert.equal(frames.frames.length, 42);
  assert.ok(frames.frames.every(frame => frame.groundAnchorY === 108 && frame.weaponEmbedded === false && frame.environmentEmbedded === false));
  const action = JSON.parse(await readBytes(new URL('../assets/sprites/blazkowicz/sprite-atlas-actions.json', import.meta.url), 'utf8'));
  assert.equal(action.frames.length, 16);
  assert.equal(action.weaponEmbedded, false);
  assert.equal(action.environmentEmbedded, false);
  const retired = JSON.parse(await readBytes(new URL('../assets/sprites/blazkowicz/sprite-atlas-armed.json', import.meta.url), 'utf8'));
  assert.equal(retired.runtimeEnabled, false);
  assert.equal(retired.frames.length, 0);
  // The R47 source archive intentionally ships packed atlases only; the old extracted frame directory is not required.
  const activeAtlas = await readBytes(new URL('../js/modules/player/player-sprite-atlas.js', import.meta.url), 'utf8');
  assert.doesNotMatch(activeAtlas, /frames\/armed-/);
  const sourceFiles = await readdir(new URL('../assets/sprites/blazkowicz/source/', import.meta.url));
  assert.deepEqual(sourceFiles, ['blazkowicz-r37-clean-atlas-source.png']);
});

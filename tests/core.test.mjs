import test from 'node:test';
import assert from 'node:assert/strict';
import { weapons } from '../js/modules/core/game-config.js';
import { createBuildingBlueprint, chooseBuildingType, isLocalPointInsideRoom } from '../js/modules/world/building-generation.js';
import { collectBlastTargets } from '../js/modules/combat/explosion-system.js';
import { findPlayerCover, getPeekState, getPlayerCombatBox, isCoveredFromEnemy, resolveActorCoverCollision, isMuzzleOutsideCover, pointBlockedByCover, rectBlockedByCover, segmentBlockedByCover } from '../js/modules/world/cover-system.js';
import { getSearchlightPose, pointInSearchlight } from '../js/modules/world/spotlight-system.js';
import { getObstacleDimensions, createVerticalCover, VERTICAL_COVER_TYPES } from '../js/modules/world/world-generation.js';
import { specialHeadHitbox, getEnemyHitboxes, classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createStairTravel, advanceStairTraversal, advanceLadderTraversal, getPlayerRenderPose } from '../js/modules/player/player-controller.js';
import { applyDamage, claimDeath } from '../js/modules/combat/damage-system.js';
import { getPlayerMuzzlePose, createPlayerProjectiles } from '../js/modules/player/player-combat.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { buildHudSnapshot } from '../js/modules/ui/hud-system.js';
import { bindTouchInput } from '../js/modules/input/touch-input.js';
import { evaluateEnemyAwareness } from '../js/modules/enemies/enemy-perception.js';
import { advanceEnemyInvestigation } from '../js/modules/enemies/enemy-navigation.js';

test('PANZERFAUST, RAIL CANNON and TESLA GUN have stable independent slots', () => {
  assert.equal(weapons.length, 7);
  assert.equal(weapons[4].name, 'PANZERFAUST');
  assert.equal(weapons[5].name, 'RAIL CANNON');
  assert.equal(weapons[6].name, 'TESLA GUN');
  assert.equal(weapons[4].kind, 'rocket');
  assert.equal(weapons[4].mag, 2);
  assert.equal(weapons[4].ammo, 2);
  assert.equal(weapons[4].reloads, 0);
  assert.notEqual(weapons[4].kind, weapons[5].kind);
  assert.notEqual(weapons[4].kind, weapons[6].kind);
});

test('all ten building archetypes have valid geometry and room-contained chest anchors', () => {
  const seen = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => chooseBuildingType(() => (n + 0.1) / 10));
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const type of seen) {
    const building = createBuildingBlueprint(type + 1, 1000, type, 590);
    assert.ok(building.w > 0 && building.top < 590);
    assert.ok(building.rooms.length >= 3);
    assert.ok(building.doors.length >= 3);
    assert.ok(building.chests.length >= 1);
    for (const chest of building.chests) {
      assert.equal(isLocalPointInsideRoom(building, chest.x, chest.floor, 8), true, `chest outside room for archetype ${type}`);
    }
    assert.ok(building.geometry.outerWall > 0);
    assert.ok(building.decor.length >= 1);
  }
  assert.equal(createBuildingBlueprint(99, 0, 2, 590).singleStorey, true);
});

test('Panzerfaust blast query applies radius, floor and line-of-sight filtering once', () => {
  const close = { x: 40, y: 500, w: 40, h: 90, floorY: 590, hp: 10 };
  const behindWall = { x: 90, y: 500, w: 40, h: 90, floorY: 590, hp: 10 };
  const upper = { x: 45, y: 355, w: 40, h: 90, floorY: 445, hp: 10 };
  const dead = { x: 30, y: 500, w: 40, h: 90, floorY: 590, dead: true };
  const targets = collectBlastTargets([close, behindWall, upper, dead], { x: 0, y: 550 }, {
    radius: 146,
    floorY: 590,
    maxDamage: 99,
    isBlocked: (_x1, _y1, _x2, _y2, target) => target === behindWall
  });
  assert.deepEqual(targets.map(hit => hit.enemy), [close]);
  assert.ok(targets[0].damage >= 1 && targets[0].damage <= 99);
});

test('cover peek exposes the combat box and makes the player detectable', () => {
  const player = { x: 80, y: 590, w: 42, h: 86, crouch: true, facing: 1 };
  const covers = [{ x: 60, y: 590, w: 90, h: 70, high: true, blocksActors: true, blocksProjectiles: true, blocksSight: true }];
  assert.ok(findPlayerCover(player, covers));
  assert.equal(isCoveredFromEnemy(player, covers, 260), true);
  const peek = getPeekState(player, covers, true);
  assert.equal(peek.active, true);
  assert.equal(peek.exposed, true);
  assert.equal(isCoveredFromEnemy(player, covers, 260, { peeking: true }), false);
  const combatBox = getPlayerCombatBox(player, peek);
  assert.equal(combatBox.x, player.x + peek.offsetX);
  assert.equal(combatBox.h, 66);
  assert.ok(combatBox.x + combatBox.w * 0.5 > covers[0].x + covers[0].w, 'peek exposes the player around the cover edge');
  const muzzle = { x: combatBox.x + 39 + 70, y: player.y - 49 };
  assert.equal(isMuzzleOutsideCover(muzzle, covers), true, 'muzzle clears the cover before firing');
  assert.equal(getPeekState({ ...player, crouch: false }, covers, true).active, false);
});

test('searchlight detection spans a 180-degree forward sector', () => {
  const pose = getSearchlightPose({ x: 0, w: 20, h: 100, phase: 0 }, 0, 590);
  pose.angle = 0;
  assert.equal(pointInSearchlight({ x: 0, y: 700 }, pose, 520, Math.PI / 2), true);
  assert.equal(pointInSearchlight({ x: 300, y: 700 }, pose, 520, Math.PI / 2), true);
  assert.equal(pointInSearchlight({ x: -300, y: 700 }, pose, 520, Math.PI / 2), true);
  assert.equal(pointInSearchlight({ x: 0, y: 300 }, pose, 520, Math.PI / 2), false);
  assert.equal(pointInSearchlight({ x: 0, y: 40 }, pose, 520, Math.PI / 2), false);
});

test('new vertical set pieces have explicit collision dimensions', () => {
  for (const type of ['gothic_column', 'reliquary_arch']) {
    const [width, height] = getObstacleDimensions(type);
    assert.ok(width > 0 && height > 0);
  }
});

test('gothic column and reliquary arch are cover, not jump obstacles', () => {
  assert.deepEqual(VERTICAL_COVER_TYPES, ['gothic_column', 'reliquary_arch', 'iron_bunker_pylon']);
  for (const type of VERTICAL_COVER_TYPES) {
    const dimensions = getObstacleDimensions(type);
    const cover = createVerticalCover(type, 240, dimensions, 0.5);
    assert.ok(cover, `${type} is classified as cover`);
    assert.equal(cover.type, type);
    assert.equal(cover.blocksActors, true);
    assert.equal(cover.blocksProjectiles, true);
    assert.equal(cover.blocksSight, true);
    assert.equal(cover.high, true);
    assert.equal(createVerticalCover(type, 240, dimensions)?.kind, type === 'iron_bunker_pylon' ? 'reinforced-bunker-cover' : 'vertical-stone-cover');
  }
  assert.equal(createVerticalCover('barrel', 240, [37, 52]), null);
});

test('vertical stone cover blocks enemy movement and projectiles without becoming a jump obstacle', async () => {
  const cover = createVerticalCover('gothic_column', 100, getObstacleDimensions('gothic_column'));
  assert.equal(pointBlockedByCover(120, 500, [cover], { groundY: 590 }), true);
  const actor = { x: 110, y: 590, w: 40, h: 80, floorY: 590 };
  assert.equal(resolveActorCoverCollision(actor, [cover], { groundY: 590 }), true);
  assert.ok(actor.x + actor.w <= cover.x || actor.x >= cover.x + cover.w);
});

test('airborne dog collision does not snap it back down into a low field cover', () => {
  const cover = { x: 100, y: 590, w: 70, h: 48, blocksActors: true, blocksProjectiles: true };
  const dog = { type: 7, x: 112, y: 500, w: 70, h: 64, floorY: 590 };
  assert.equal(resolveActorCoverCollision(dog, [cover], { groundY: 590 }), false);
  assert.equal(dog.y, 500, 'the dog remains airborne above the cover surface');
});

test('dog headshots follow the visible muzzle and skull, with back, torso and legs remaining body hits', () => {
  const hunter = { type: 4, x: 100, y: 590, w: 62, h: 91 };
  assert.ok(specialHeadHitbox(hunter).x > hunter.x);
  assert.equal(specialHeadHitbox(hunter).y, hunter.y - 133, 'Hunter critical zone follows its rendered skull');

  const shotAt = (x, y) => ({ x, y, w: 4, h: 4 });
  for (const facing of [-1, 1]) {
    for (const state of ['approach', 'leap', 'latched', 'recover']) {
      const dog = { type: 7, x: 100, y: state === 'leap' ? 548 : 590, w: 70, h: 64, facing, dogState: state };
      const head = specialHeadHitbox(dog);
      const frontShot = shotAt(head.x + head.w * .5 - 2, head.y + head.h * .5 - 2);
      const rearShot = facing < 0 ? shotAt(dog.x + 58, dog.y - 38) : shotAt(dog.x + 8, dog.y - 38);
      const torsoShot = shotAt(dog.x + 35, dog.y - 36);
      const legShot = shotAt(dog.x + 35, dog.y - 10);
      assert.equal(classifyEnemyHit(frontShot, dog), 'head', `${state}: muzzle/skull at facing ${facing}`);
      assert.equal(classifyEnemyHit(rearShot, dog), 'body', `${state}: rear at facing ${facing}`);
      assert.equal(classifyEnemyHit(torsoShot, dog), 'body', `${state}: torso at facing ${facing}`);
      assert.equal(classifyEnemyHit(legShot, dog), 'body', `${state}: legs at facing ${facing}`);
    }
  }
});

test('enemy AI awareness and investigation use stateless module helpers', () => {
  const enemy = { type: 0, x: 100, alerted: false, investigateTimer: 1.0, investigateX: 200 };
  const visible = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false, dx: 150, range: 500, playerX: 250, investigateDuration: 1 });
  assert.equal(visible.visible, true);
  assert.equal(enemy.alerted, true);
  assert.equal(enemy.investigateX, 250);
  advanceEnemyInvestigation(enemy, { dt: 0.25, sameLevel: true, visible: false, playerX: 250 });
  assert.equal(enemy.investigateTimer, 0.75);
  assert.ok(enemy.x > 100);
  advanceEnemyInvestigation(enemy, { dt: 0.8, sameLevel: true, visible: false, playerX: 250 });
  assert.equal(enemy.alerted, false);
});


test('Grenadier head hitbox matches the visible skull and does not classify its hand as a headshot', () => {
  const grenadier = { type: 3, x: 100, y: 590, w: 56, h: 105, attackPhase: 0.35 };
  const { head, body } = getEnemyHitboxes(grenadier);
  const headShot = { x: head.x + head.w * 0.5 - 2, y: head.y + head.h * 0.5 - 2, w: 4, h: 4 };
  const handShot = { x: grenadier.x + 75, y: grenadier.y - 52, w: 5, h: 5 };
  assert.equal(classifyEnemyHit(headShot, grenadier), 'head');
  assert.equal(classifyEnemyHit(handShot, grenadier), 'body');
  assert.ok(head.y < grenadier.y - 145 && head.y + head.h > grenadier.y - 95);
  assert.ok(body.y > head.y + head.h - 5);
});

test('field cover blocks enemy movement and opaque projectiles but supports firing after a real peek', () => {
  const cover = { x: 200, y: 590, w: 136, h: 68, high: true, blocksActors: true, blocksProjectiles: true, blocksSight: true };
  const enemyFromRight = { x: 320, y: 590, w: 56, h: 105, floorY: 590, type: 3 };
  enemyFromRight.x = 328;
  assert.equal(resolveActorCoverCollision(enemyFromRight, [cover], { playerCenterX: 270 }), true);
  assert.equal(enemyFromRight.x, cover.x + cover.w + 2);

  const enemyFromLeft = { x: 205, y: 590, w: 40, h: 70, floorY: 590, type: 0 };
  assert.equal(resolveActorCoverCollision(enemyFromLeft, [cover], { playerCenterX: 270 }), true);
  assert.equal(enemyFromLeft.x + enemyFromLeft.w, cover.x - 2);

  assert.equal(pointBlockedByCover(250, 550, [cover]), true);
  assert.equal(rectBlockedByCover({ x: 240, y: 535, w: 14, h: 14 }, [cover]), true);
  assert.equal(pointBlockedByCover(250, 550, [cover], { floorY: 445 }), false, 'ground cover does not block upper-floor shots');

  const player = { x: 245, y: 590, w: 42, h: 86, crouch: true, facing: 1 };
  const peek = getPeekState(player, [cover], true);
  const box = getPlayerCombatBox(player, peek);
  const muzzle = { x: box.x + 39 + 70, y: player.y - 49 };
  assert.equal(isMuzzleOutsideCover(muzzle, [cover]), true);
  assert.equal(isCoveredFromEnemy(player, [cover], 420, { peeking: true }), false, 'peeking makes the exposed player targetable');
  assert.equal(pointBlockedByCover(muzzle.x, muzzle.y, [cover]), false, 'outgoing shot begins beyond the cover');
});

test('stair descent keeps a finite visible player pose and completes on the ground floor', () => {
  const building = { id: 77, x: 400, floorYs: [590, 445], stairStart: 92, stairEnd: 236 };
  const player = createPlayerState({ x: building.x + building.stairEnd - 21, y: 445 });
  player.floorIndex = 1;
  player.stairBuildingId = building.id;
  player.stairTravel = createStairTravel(player, building, 590, 1.05);
  assert.ok(player.stairTravel);
  assert.equal(player.stairTravel.to, 590);

  let previousY = player.y;
  let result;
  for (let i = 0; i < 30; i++) {
    result = advanceStairTraversal(player, building, 0.05, 590);
    const pose = getPlayerRenderPose(player, 590);
    assert.equal(pose.visible, true);
    assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.y));
    assert.ok(pose.y >= previousY - 0.001, 'descent moves monotonically toward the ground');
    previousY = pose.y;
    if (result.completed) break;
  }
  assert.equal(result.completed, true);
  assert.equal(player.y, 590);
  assert.equal(player.floorIndex, 0);
  assert.equal(player.stairBuildingId, null);
  assert.equal(player.stairTravel, null);
});

test('ladder traversal uses one bounded controller and completes in both vertical directions', () => {
  const down = createPlayerState({ x: 100, y: 445 });
  down.floorIndex = 1;
  down.climbTargetY = 590;
  for (let i = 0; i < 20 && down.climbTargetY != null; i++) advanceLadderTraversal(down, 0.05, 260, 590);
  assert.equal(down.y, 590);
  assert.equal(down.floorIndex, 0);
  assert.equal(down.climbTargetY, null);

  const up = createPlayerState({ x: 100, y: 590 });
  up.climbTargetY = 445;
  for (let i = 0; i < 20 && up.climbTargetY != null; i++) advanceLadderTraversal(up, 0.05, 260, 590);
  assert.equal(up.y, 445);
  assert.equal(up.floorIndex, 1);
});

test('central damage/death state can be claimed only once', () => {
  const enemy = { hp: 3, dead: false, deathProcessed: false };
  const first = applyDamage(enemy, 2);
  assert.equal(first.lethal, false);
  assert.equal(enemy.hp, 1);
  const lethal = applyDamage(enemy, 4);
  assert.equal(lethal.lethal, true);
  assert.equal(enemy.hp, 0);
  assert.equal(claimDeath(enemy), true);
  assert.equal(claimDeath(enemy), false);
  assert.equal(applyDamage(enemy, 10).applied, 0);
});


test('cover segments stop bullets that cross the field position but leave peek shots unobstructed', () => {
  const cover = { x: 200, y: 590, w: 136, h: 68, high: true, blocksActors: true, blocksProjectiles: true, blocksSight: true };
  assert.equal(segmentBlockedByCover(150, 550, 390, 550, [cover]), true, 'a shot aimed through the bunker is blocked');
  assert.equal(segmentBlockedByCover(350, 550, 450, 550, [cover]), false, 'a shot fired after peeking beyond the edge is clear');
  assert.equal(segmentBlockedByCover(150, 550, 390, 550, [cover], { floorY: 445 }), false, 'ground cover does not block shots on the upper floor');
  assert.equal(segmentBlockedByCover(150, 556, 266, 556, [cover], { halfWidth: 8, halfHeight: 8 }), true, 'the Tesla pulse path to a crouched player is blocked by the bunker');
  assert.equal(segmentBlockedByCover(150, 500, 390, 500, [cover]), false, 'a shot over the cover is not blocked');
});

test('player combat module preserves distinct Panzerfaust and Rail Cannon projectile identities', () => {
  const player = createPlayerState({ x: 100, y: 590 });
  player.peekState = { active: true, offsetX: 80 };
  const pose = getPlayerMuzzlePose(player, 0, 4);
  assert.equal(pose.pivotX, player.x + 80 + 39);
  const panzer = createPlayerProjectiles({
    weapon: { pellets: 1, spread: 0, speed: 14, damage: 9, color: '#ff9b4a' },
    weaponIndex: 4, player, angle: 0, randomRange: () => 0
  });
  const rail = createPlayerProjectiles({
    weapon: { pellets: 1, spread: 0, speed: 25, damage: 16, color: '#bdefff' },
    weaponIndex: 5, player, angle: 0, randomRange: () => 0
  });
  assert.equal(panzer.length, 1);
  assert.equal(panzer[0].kind, 'panzerRocket');
  assert.equal(panzer[0].type, 4);
  assert.equal(panzer[0].vx, 14);
  assert.equal(rail[0].kind, 'rail');
  assert.equal(rail[0].type, 5);
  assert.equal(rail[0].vx, 25);
  assert.equal(panzer[0].floorY, 590);
});

test('Panzerfaust only arms a rocket-jump for near-vertical downward fire while airborne', () => {
  const player = createPlayerState({ x: 100, y: 450 });
  player.onGround = false;
  const weapon = { pellets: 1, spread: 0, speed: 10, damage: 9, color: '#ff9b4a' };
  const down = createPlayerProjectiles({ weapon, weaponIndex: 4, player, angle: Math.PI / 2, randomRange: () => 0 })[0];
  assert.equal(down.rocketJumpEligible, true);
  assert.equal(createPlayerProjectiles({ weapon, weaponIndex: 4, player, angle: 0, randomRange: () => 0 })[0].rocketJumpEligible, false,
    'horizontal rockets must not propel the player');
  player.onGround = true;
  assert.equal(createPlayerProjectiles({ weapon, weaponIndex: 4, player, angle: Math.PI / 2, randomRange: () => 0 })[0].rocketJumpEligible, false,
    'grounded firing must not enable rocket jump');
});

test('downward Panzerfaust ground detonation gives the airborne player a small rocket jump', () => {
  const player = createPlayerState({ x: 100, y: 450 });
  player.onGround = false;
  player.vy = 2.5;
  const projectile = { kind: 'panzerRocket', x: 121, y: 565, vx: 0, vy: 5,
    w: 12, h: 20, damage: 9, life: 1, floorY: 590, rocketJumpEligible: true };
  const game = { player, bullets: [projectile], enemies: [], obstacles: [], covers: [],
    buildings: [], enemyBullets: [], pickups: [], visualFx: [], score: 0, notice: '' };
  let detonations = 0;
  const quiet = () => {};
  const system = createPlayerProjectileSystem({ game, ground: 590,
    advanceProjectile(item, dt) { const previous = { x: item.x, y: item.y }; item.y += item.vy * 60 * dt; return previous; },
    sweptRect: (x1, y1, x2, y2, w, h) => ({ x: Math.min(x1, x2)-w/2, y: Math.min(y1, y2)-h/2,
      w: Math.abs(x2-x1)+w, h: Math.abs(y2-y1)+h }),
    traceWorldImpact: () => null, resolveWorldImpact: quiet, getRailEnemyHits: () => [],
    classifyEnemyHit: () => null, damageEnemy: quiet, detonatePanzerRocket: () => { detonations += 1; },
    canRailPenetrateWorldImpact: () => false, registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: () => [], registerRailEnemyHit: () => false, addParticles: quiet });
  system.update(.1);
  assert.equal(detonations, 1, 'a rocket crossing its logical floor detonates on the ground');
  assert.equal(player.onGround, false);
  assert.ok(player.vy <= -9.8 && player.vy >= -17.2, `a small upward impulse is applied (vy=${player.vy})`);
  assert.equal(player.jumpAnimPhase, 'up');
  assert.ok(player.rocketJumpCooldown > 0);
  assert.equal(game.bullets.length, 0);
});

test('HUD snapshot shows independent two-rocket ammunition and cover exposure state', () => {
  const player = createPlayerState({ x: 100, y: 590 });
  player.crouch = true;
  player.peekState = { active: true, offsetX: 80 };
  const hud = buildHudSnapshot({
    distance: 12.8, score: 245, player,
    weapon: { name: 'PANZERFAUST', color: '#d38a45', ammo: 1, reloads: 0 },
    weaponIndex: 4, hidden: false
  });
  assert.equal(hud.ammo, '1 РАКЕТА');
  assert.equal(hud.mode, 'PEEKING');
  assert.equal(hud.weapon, 'PANZERFAUST');
  assert.equal(hud.distance, '0012 m');
  player.floorIndex = 2;
  assert.equal(buildHudSnapshot({ player, weapon: { name: 'LUGER' } }).mode, '3RD FLOOR');
});


test('touch input keeps independent actions held until their own pointer is released', () => {
  class FakeElement {
    constructor() { this.listeners = new Map(); this.style = {}; this.dataset = {}; this.classList = { add() {}, remove() {} }; }
    addEventListener(type, callback) { const list = this.listeners.get(type) || []; list.push(callback); this.listeners.set(type, list); }
    removeEventListener(type, callback) { this.listeners.set(type, (this.listeners.get(type) || []).filter(item => item !== callback)); }
    setPointerCapture() {}
    getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; }
    emit(type, event) { for (const callback of this.listeners.get(type) || []) callback(event); }
    querySelectorAll() { return []; }
  }
  const previousWindow = globalThis.window;
  globalThis.window = new FakeElement();
  try {
    const actionPad = new FakeElement();
    const touchActions = new FakeElement();
    const moveStick = new FakeElement();
    const moveKnob = new FakeElement();
    const keys = {};
    let fires = 0;
    let stoneThrows = 0;
    const controller = bindTouchInput({
      actionPad, touchActions, moveStick, moveKnob, keys,
      handlers: { fire: () => fires++, throwStone: () => stoneThrows++ }
    });
    const touchButton = action => ({ dataset: { touch: action }, classList: { add() {}, remove() {} }, setPointerCapture() {} });
    const button = action => ({ dataset: { action }, classList: { add() {}, remove() {} }, setPointerCapture() {} });
    const pointer = (pointerId, target, extra = {}) => ({ pointerId, target, preventDefault() {}, ...extra });

    touchActions.emit('pointerdown', pointer(1, { closest: () => touchButton('fire') }));
    actionPad.emit('pointerdown', pointer(2, { closest: () => button('fire') }));
    assert.equal(keys.fire, true);
    assert.equal(fires, 2);
    touchActions.emit('pointerdown', pointer(7, { closest: () => touchButton('stone') }));
    actionPad.emit('pointerdown', pointer(8, { closest: () => button('stone') }));
    assert.equal(stoneThrows, 2, 'the stone has its own one-shot touch action on both control surfaces');
    touchActions.emit('pointerup', pointer(7, { closest: () => touchButton('stone') }));
    actionPad.emit('pointerup', pointer(8, { closest: () => button('stone') }));
    touchActions.emit('pointerup', pointer(1, { closest: () => touchButton('fire') }));
    assert.equal(keys.fire, true, 'second pointer still owns the held fire action');
    actionPad.emit('pointerup', pointer(2, { closest: () => button('fire') }));
    assert.equal(keys.fire, false);

    moveStick.emit('pointerdown', pointer(3, moveStick, { clientX: 82, clientY: 50 }));
    assert.equal(keys.forward, true);
    touchActions.emit('pointerdown', pointer(4, { closest: () => touchButton('jump') }));
    assert.equal(keys.jump, true);
    touchActions.emit('pointercancel', pointer(4, { closest: () => touchButton('jump') }));
    assert.equal(keys.jump, false);
    assert.equal(keys.forward, true, 'releasing the jump pointer does not release movement');
    moveStick.emit('pointercancel', pointer(3, moveStick));
    assert.equal(keys.forward, false);
    controller();
    for (const element of [actionPad, touchActions, moveStick, globalThis.window]) {
      assert.ok([...element.listeners.values()].every(list => list.length === 0), 'touch cleanup removes every registered pointer/blur listener');
    }
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

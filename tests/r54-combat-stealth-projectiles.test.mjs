import test from 'node:test';
import assert from 'node:assert/strict';
import { findVisibleGeistThreat, shouldCommanderRaiseGeistAlarm } from '../js/modules/enemies/geist-threat-system.js';
import { createEnemyCombatController } from '../js/modules/enemies/enemy-combat-controller.js';
import { createEnemyDogUpdateStage } from '../js/modules/enemies/enemy-update-dog-stage.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { advanceEnemyProjectile, advancePlayerProjectile } from '../js/modules/combat/projectile-system.js';
import { createInteriorLightSystem } from '../js/modules/world/interior-light-system.js';
import { createStealthLightingSystem } from '../js/modules/world/stealth-lighting-system.js';
import { createPlayerProjectileImpactSystem } from '../js/modules/player/player-projectile-impact.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { validateInteriorLayout } from '../js/modules/world/building-interior-layout.js';
import { createWorldSystemGraph } from '../js/modules/world/world-system-graph.js';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { reportEnemiesToNoise } from '../js/modules/enemies/enemy-perception.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createPlayerTraversalSystem } from '../js/modules/player/player-traversal-system.js';
import { canRailPenetrateWorldImpact } from '../js/modules/weapons/rail-cannon.js';

const GROUND = 590;
const quiet = () => {};
const playerBox = player => ({ x: player.x, y: player.y - (player.h || 86), w: player.w || 42, h: player.h || 86 });

function projectileHarness({ player, bullets, traceWorldImpact = () => null, findCoverOnSegment = null,
  segmentBlockedByCover = () => false, damageCover = () => {}, damageEnemy = () => {}, hurt = () => {} }) {
  const game = { player, enemyBullets: bullets, enemies: [], hazards: [], covers: [], obstacles: [], visualFx: [],
    damageCooldown: 0, shake: 0, flash: 0, notice: '' };
  return { game, system: createEnemyProjectileSystem({ game, ground: GROUND,
    getPlayerBox: () => playerBox(player), getPlayerFloor: () => player.y,
    rectHit: () => false, advanceProjectile: (bullet, dt) => {
      if (bullet.advance) bullet.advance(bullet, dt); else advanceEnemyProjectile(bullet, dt);
    },
    segmentBlockedByWorld: () => false, traceWorldImpact,
    segmentBlockedByCover, findCoverOnSegment, damageCover,
    segmentBlockedByClosedDoor: () => false, damageEnemy, hurt,
    addParticles: quiet, tone: quiet, applyBlast: quiet }) };
}

test('soldiers acquire visible Geist, while mounted turrets neither react nor become Geist melee targets', () => {
  const geist = { type: 10, x: 250, y: GROUND, w: 48, h: 72, floorY: GROUND };
  const soldier = { type: 0, x: 100, y: GROUND, w: 42, h: 64, floorY: GROUND };
  const turret = { type: 5, x: 160, y: GROUND, w: 54, h: 50, floorY: GROUND };
  const enemies = [soldier, turret, geist];
  assert.equal(findVisibleGeistThreat(soldier, enemies, { ground: GROUND }), geist);
  assert.equal(findVisibleGeistThreat(turret, enemies, { ground: GROUND }), null);
  assert.equal(findVisibleGeistThreat(soldier, enemies, { ground: GROUND, isBlocked: () => true }), null);
});

test('enemy rifles aim at the Geist actor, but turret fire remains locked to the player', () => {
  const player = { x: 820, y: GROUND, w: 42, h: 86 };
  const geist = { type: 10, x: 260, y: GROUND, w: 48, h: 72, floorY: GROUND, dead: false };
  const game = { enemyBullets: [], visualFx: [] };
  let lastAim = null;
  const createProjectiles = (_enemy, targetX, _ground, _randomRange, targetY) => {
    lastAim = { targetX, targetY };
    const dx = targetX - 110, dy = targetY - 520;
    const frames = Math.max(1, Math.abs(dx) / 10);
    const dir = Math.sign(dx) || -1;
    return { dir, projectiles: [{ type: 'bullet', x: 110, y: 520, vx: dir * 10, vy: dy / frames, gravity: 0, life: 1 }] };
  };
  const controller = createEnemyCombatController({ game, ground: GROUND,
    getPlayerBox: () => playerBox(player), randomRange: (a, b) => a + (b - a) * .5,
    createProjectiles, addParticles: quiet, tone: quiet, sweepTone: quiet });
  const soldier = { type: 0, x: 100, y: GROUND, w: 42, h: 64, hostileGeistTarget: geist };
  controller.launchEnemyAttack(soldier);
  assert.equal(game.enemyBullets.length, 1);
  assert.equal(game.enemyBullets[0].targetActorRef, geist);
  assert.ok(lastAim.targetX < player.x, 'rifle aim is aimed at the nearby Geist, not the distant player');
  const geistAimVy = game.enemyBullets[0].vy;
  assert.ok(geistAimVy > 0, 'rifle trajectory is corrected toward the Geist vertical centre');

  game.enemyBullets.length = 0;
  const turret = { type: 5, x: 100, y: GROUND, w: 54, h: 50, hostileGeistTarget: geist,
    turretAttackTarget: null };
  controller.launchEnemyAttack(turret);
  assert.equal(game.enemyBullets[0].targetActorRef, undefined);
  assert.ok(lastAim.targetX > player.x, 'turret retains the ordinary player target box');
  assert.ok(game.enemyBullets[0].vy > 0, 'turret retains the ordinary player target box');
  assert.notEqual(game.enemyBullets[0].vy, geistAimVy, 'turret aim is independent of the nearby Geist');
});

test('dogs retreat from a visible Geist instead of starting their bite/leap sequence', () => {
  const dog = { type: 7, x: 200, y: GROUND, floorY: GROUND, w: 68, h: 58, dogState: 'tracking',
    dogWindup: .3, dogLeap: 0, dogLatch: 0, stun: 0 };
  const geist = { type: 10, x: 100, y: GROUND, w: 48, h: 72, floorY: GROUND };
  const game = { player: { x: 600, y: GROUND, w: 42, h: 86 }, buildings: [], covers: [], obstacles: [] };
  const stage = createEnemyDogUpdateStage({ game, ground: GROUND,
    aiSystem: { update: () => ({ hidden: false, sameLevel: true }) },
    dogAISystem: { update: () => ({}) }, isWorldBlocked: () => false,
    attack: () => { throw new Error('retreating dog must not attack'); } });
  dog.hostileGeistTarget = geist;
  const startX = dog.x;
  const result = stage.update(dog, { dt: .1, player: game.player, buildings: [], covers: [], obstacles: [],
    pb: playerBox(game.player), hiddenByEnemy: () => false });
  assert.equal(result.retreating, true);
  assert.equal(dog.dogState, 'retreat');
  assert.ok(dog.x > startX, 'dog moves away from Geist positioned to its left');
  assert.equal(dog.dogWindup, 0);
});

test('only the SS commander raises an alarm when Geist is sighted, with a cooldown', () => {
  const commander = { type: 8, ssRole: 'commander-suppressor' };
  const support = { type: 8, ssRole: 'support' };
  const geist = { x: 10, y: GROUND, w: 48, h: 72, floorY: GROUND };
  assert.equal(shouldCommanderRaiseGeistAlarm(commander, geist, .016), true);
  assert.equal(shouldCommanderRaiseGeistAlarm(commander, geist, .1), false);
  assert.equal(shouldCommanderRaiseGeistAlarm(support, geist, .016), false);
});

test('Geist reacts to Ubermutant as a hostile actor and boss knife damage is credited to the boss', async () => {
  const source = await import('../js/modules/enemies/attack-controllers/uber-mutant-attack-controller.js');
  let hits = 0;
  const controller = source.createUberMutantAttackController({ ground: GROUND,
    playerBox: () => ({ x: 800, y: 504, w: 42, h: 86 }), segmentBlockedByWorld: () => false,
    hurt: () => { throw new Error('boss must not damage the player when attacking Geist'); },
    damageEnemy: (actor, amount, sourceName) => { hits += amount; actor.hp -= amount; return { applied: amount }; },
    addParticles: quiet, sweepTone: quiet, tone: quiet, launchEnemyAttack: quiet });
  const geist = { x: 190, y: GROUND, w: 48, h: 72, floorY: GROUND, hp: 5, onGround: true };
  const proxy = { x: geist.x, y: geist.floorY, w: geist.w, h: geist.h, floorY: GROUND, onGround: true, actorRef: geist };
  const boss = { type: 11, x: 100, y: GROUND, w: 110, h: 150, floorY: GROUND, hp: 40, maxHp: 40,
    stun: 0, aim: 0, uberMeleeCooldown: 0, uberMeleeTimer: 0, uberMeleeDuration: .76,
    uberLowerSlashTimer: 0, uberLowerSlashCooldown: 0, uberOverheadTimer: 0, uberBreakTimer: 0,
    uberKnifeCooldown: 10, uberKnifeThrowCooldown: 10, uberKnifeRestoreTimer: 0,
    uberRage: false, uberMeleeHit: false, lookDir: 1, fireCooldown: 10 };
  const context = { dt: .1, player: proxy, hidden: false, damageCooldown: 0, dx: -114,
    sameLevel: true, covers: [], obstacles: [], enemyBullets: [], visualFx: [], state: { notice: '' },
    hasVisualKnowledge: true, isCurrentlyHidden: () => false };
  for (let i = 0; i < 12 && hits === 0; i += 1) controller(boss, context);
  assert.ok(hits > 0);
  assert.equal(geist.hp, 5 - hits);
});

test('a fast hostile projectile swept through the Geist damages the actor instead of tunnelling past', () => {
  const player = { x: 820, y: GROUND, w: 42, h: 86, invuln: 0 };
  const geist = { x: 190, y: GROUND, floorY: GROUND, w: 48, h: 72, hp: 5, dead: false };
  const bullet = { x: 100, y: 550, vx: 0, vy: 0, r: 4, floorY: GROUND, life: 1,
    targetActorRef: geist, advance: item => { item.x = 280; item.life -= .016; } };
  let damage = 0;
  const { system, game } = projectileHarness({ player, bullets: [bullet], damageEnemy: (actor, amount) => {
    assert.equal(actor, geist); damage += amount; actor.hp -= amount;
  } });
  system.update(.016);
  assert.equal(damage, 1);
  assert.equal(geist.hp, 4);
  assert.equal(bullet.dead, true);
  assert.equal(game.enemyBullets.length, 0);
});

test('swept world collision stops a projectile before the player, and cover hits still damage cover durability', () => {
  const player = { x: 220, y: GROUND, w: 42, h: 86, invuln: 0 };
  const blockedBullet = { x: 100, y: 550, vx: 0, vy: 0, r: 4, floorY: GROUND, life: 1,
    advance: item => { item.x = 300; item.life -= .016; } };
  let playerHits = 0;
  const { system } = projectileHarness({ player, bullets: [blockedBullet],
    traceWorldImpact: () => ({ x: 150, y: 550, kind: 'building', object: null }),
    hurt: () => { playerHits++; } });
  system.update(.016);
  assert.equal(blockedBullet.dead, true);
  assert.equal(playerHits, 0);

  const cover = { x: 145, y: GROUND - 50, w: 50, h: 50, hp: 3 };
  const coverBullet = { x: 100, y: 550, vx: 0, vy: 0, r: 4, floorY: GROUND, life: 1,
    advance: item => { item.x = 300; item.life -= .016; } };
  let coverDamage = 0;
  const harness = projectileHarness({ player, bullets: [coverBullet],
    traceWorldImpact: () => ({ x: 150, y: 550, kind: 'cover', object: cover }),
    findCoverOnSegment: () => ({ cover, x: 150, y: 550 }),
    segmentBlockedByCover: () => true, damageCover: item => { assert.equal(item, cover); coverDamage++; } });
  harness.game.covers.push(cover);
  harness.system.update(.016);
  assert.equal(coverDamage, 1);
  assert.equal(coverBullet.dead, true);
});


test('player collision is resolved before a farther wall impact on a swept enemy projectile', () => {
  const player = { x: 220, y: GROUND, w: 42, h: 86, invuln: 0 };
  const bullet = { x: 100, y: 550, vx: 0, vy: 0, r: 4, floorY: GROUND, life: 1,
    advance: item => { item.x = 340; item.life -= .016; } };
  let hits = 0;
  const { system } = projectileHarness({ player, bullets: [bullet],
    traceWorldImpact: () => ({ x: 300, y: 550, kind: 'building', object: null }),
    hurt: () => { hits++; } });
  system.update(.016);
  assert.equal(hits, 1, 'a wall farther along the segment must not swallow a hit that already crossed the player');
  assert.equal(bullet.dead, true);
});

test('grenades detonate and acid projectiles leave hazards at solid wall contact instead of passing through', () => {
  const player = { x: 700, y: GROUND, w: 42, h: 86, invuln: 0 };
  const grenade = { type: 'grenade', x: 100, y: 550, vx: 0, vy: 0, r: 8, floorY: GROUND, life: 1,
    advance: item => { item.x = 300; item.life -= .016; } };
  const acid = { type: 'acid', x: 100, y: 520, vx: 0, vy: 0, r: 7, floorY: GROUND, life: 1,
    advance: item => { item.x = 300; item.life -= .016; } };
  let playerHits = 0;
  const { system, game } = projectileHarness({ player, bullets: [grenade, acid],
    traceWorldImpact: (_x1, _y1, _x2, _y2) => ({ x: 150, y: 535, kind: 'building', object: null }),
    hurt: () => { playerHits++; } });
  system.update(.016);
  assert.equal(grenade.dead, true);
  assert.equal(grenade.x, 150);
  assert.ok(game.visualFx.some(effect => effect.kind === 'blast' && effect.x === 150), 'grenade detonates on the wall face');
  assert.equal(acid.dead, true);
  assert.ok(game.hazards.some(hazard => hazard.type === 'acid' && hazard.x === 128), 'acid splashes at the wall instead of flying through it');
  assert.equal(playerHits, 0, 'distant player behind the contact point is not hit');
});

test('turning off a room fixture materially reduces stealth exposure inside that building', () => {
  const building = createBuildingBlueprint('r54-light-exposure', 200, 4, GROUND, () => .51);
  const fixture = building.interiorLayout.decor.find(item => item.fixtureId);
  assert.ok(fixture);
  const player = { x: building.x + fixture.center - 21, y: building.floorYs[fixture.floor], w: 42, floorIndex: fixture.floor };
  const lighting = createStealthLightingSystem({ ground: GROUND });
  const lit = lighting.update({ player, buildings: [building] });
  fixture.active = false;
  const dark = lighting.update({ player, buildings: [building] });
  assert.ok(lit.exposure > dark.exposure, `expected switched-off room to be darker (${lit.exposure} > ${dark.exposure})`);
  assert.equal(dark.inBuilding, true);
});

test('ballistic projectile integration matches its aim equation and is invariant to frame subdivision', () => {
  const single = { x: 10, y: 20, vx: 3, vy: 2, gravity: .5, life: 2 };
  const split = { ...single };
  advanceEnemyProjectile(single, .5);
  advanceEnemyProjectile(split, .25);
  advanceEnemyProjectile(split, .25);
  assert.ok(Math.abs(single.x - split.x) < 1e-10);
  assert.ok(Math.abs(single.y - split.y) < 1e-10);
  assert.ok(Math.abs(single.vy - split.vy) < 1e-10);
  assert.ok(Math.abs(single.life - split.life) < 1e-10);
});

test('player-thrown weapons use the same frame-invariant ballistic integration as hostile grenades', () => {
  const single = { x: 10, y: 20, vx: 3, vy: -2, gravity: .28, life: 3 };
  const split = { ...single };
  advancePlayerProjectile(single, .5, { gravity: true });
  advancePlayerProjectile(split, .25, { gravity: true });
  advancePlayerProjectile(split, .25, { gravity: true });
  assert.ok(Math.abs(single.y - split.y) < 1e-10);
  assert.ok(Math.abs(single.vy - split.vy) < 1e-10);
  assert.ok(single.y > 20, 'gravity bends the thrown weapon downward after the upward launch');
});

test('building blueprints receive lit stealth fixtures and E toggles them without publishing a noise event', () => {
  const building = createBuildingBlueprint('r54-interior-lights', 200, 4, GROUND, () => .51);
  assert.equal(validateInteriorLayout(building).valid, true);
  const fixtures = building.interiorLayout.decor.filter(item => item.fixtureId);
  assert.ok(fixtures.length >= 1);
  assert.ok(fixtures.every(item => item.active && item.silentlySwitchable && !item.broken));
  const fixture = fixtures[0];
  const player = { x: building.x + fixture.center - 21, y: building.floorYs[fixture.floor], w: 42, floorIndex: fixture.floor };
  const game = { player, buildings: [building], visualFx: [], notice: '' };
  let toneCalls = 0;
  const system = createInteriorLightSystem({ game, getPlayer: () => player, tone: () => toneCalls++ });
  assert.equal(system.interact(), true);
  assert.equal(fixture.active, false);
  assert.match(game.notice, /ВЫКЛЮЧЕНО/);
  assert.equal(toneCalls, 1);
  assert.equal(system.interact(), true);
  assert.equal(fixture.active, true);
});

test('shooting an interior fixture destroys its light and disables its illumination state', () => {
  const fixture = { type: 'interior_light', kind: 'wall_torch', active: true, broken: false, worldX: 120, worldY: 470 };
  const game = { visualFx: [], notice: '', score: 0 };
  const impact = createPlayerProjectileImpactSystem({ game, ground: GROUND,
    detonatePanzerRocket: quiet, detonateBarrel: quiet, addParticles: quiet, tone: quiet });
  assert.equal(impact.resolveWorldImpact({ kind: 'bullet', type: 0, vx: 5, vy: 0 },
    { kind: 'obstacle', object: fixture, x: 120, y: 470 }), true);
  assert.equal(fixture.active, false);
  assert.equal(fixture.broken, true);
  assert.ok(game.visualFx.some(effect => effect.kind === 'wallTorchExtinguish'), 'wall torches use their own burning-out debris animation');
});

test('Tesla generator is transparent to sight and sound but remains physically solid', () => {
  const player = { x: 120, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const generator = { type: 'tesla_generator', x: 205, y: 500, w: 56, h: 90, dead: false };
  const game = { player, enemies: [], buildings: [], obstacles: [generator], covers: [], pickups: [], bullets: [],
    enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], unlocked: [], weapons: [],
    notice: '', distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, spawnTimer: 1, coverTimer: 1,
    gameClock: 0, runCharge: 0, nextBuildingDistance: 1000, buildingSerial: 1 };
  const world = createWorldSystemGraph({ game, rectHit: () => false,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    perceptionEventBus: createPerceptionEventBus(), keys: {}, enemyTypes });
  assert.equal(world.segmentBlockedByWorld(160, 540, 300, 540, GROUND), true);
  assert.equal(world.segmentBlockedByPerception(160, 540, 300, 540, GROUND), false);
  const enemy = { type: 0, x: 270, y: GROUND, floorY: GROUND, w: 42, h: 64, buildingId: 'same-room' };
  const listeners = reportEnemiesToNoise([enemy], { x: 120, y: 540, floorY: GROUND, radius: 400,
    sequence: 1, buildingId: 'same-room', kind: 'gunshot' }, { ground: GROUND, isWorldBlocked: world.segmentBlockedByPerception });
  assert.equal(listeners, 1, 'same-building noise is no longer suppressed and Tesla does not attenuate it');
  assert.ok(enemy.heardNoise);
});


test('starting stair or ladder traversal immediately cancels stale broken-window exit transit', () => {
  const building = { id: 'r54-stair-window', x: 100, w: 420, floorYs: [GROUND, 445], ladderOffset: 300,
    stairStart: 80, stairEnd: 190, stairLinks: [{ fromFloor: 0, toFloor: 1, fromX: 80, toX: 190 }] };
  const stairPlayer = { x: building.x + building.stairStart - 21, y: GROUND, w: 42, h: 86,
    floorIndex: 0, onGround: true, vy: 0, climbTargetY: null, climbBuildingId: null,
    stairBuildingId: null, stairTravel: null, windowExitTransit: { buildingId: building.id, side: 'right', floorIndex: 0 } };
  const stairGame = { player: stairPlayer, buildings: [building], worldSpeed: 0, notice: '' };
  const stair = createPlayerTraversalSystem({ game: stairGame, ground: GROUND, width: 1280 });
  stair.tryClimb();
  assert.equal(stairPlayer.stairBuildingId, building.id);
  assert.equal(stairPlayer.windowExitTransit, null);

  const ladderPlayer = { x: building.x + building.ladderOffset - 21, y: GROUND, w: 42, h: 86,
    floorIndex: 0, onGround: true, vy: 0, climbTargetY: null, climbBuildingId: null,
    stairBuildingId: null, stairTravel: null, windowExitTransit: { buildingId: building.id, side: 'left', floorIndex: 0 } };
  const ladderGame = { player: ladderPlayer, buildings: [building], worldSpeed: 0, notice: '' };
  const ladder = createPlayerTraversalSystem({ game: ladderGame, ground: GROUND, width: 1280 });
  ladder.tryClimb();
  assert.equal(ladderPlayer.climbTargetY, building.floorYs[1]);
  assert.equal(ladderPlayer.windowExitTransit, null);
});

test('broken-window exit state is discarded when a stair/ladder traversal owns the player', () => {
  const building = createBuildingBlueprint('r54-window-stair-ownership', 100, 0, GROUND, () => .99);
  const player = createPlayerState({ x: building.x + building.w + 20, y: building.floorYs[1], width: 42, height: 86 });
  player.floorIndex = 1;
  player.onGround = true;
  player.stairBuildingId = building.id;
  player.stairTravel = { buildingId: building.id, time: .4, duration: 1, from: GROUND, to: building.floorYs[1] };
  player.windowExitTransit = { buildingId: building.id, side: 'right', floorIndex: 1 };
  const game = { player, buildings: [building], obstacles: [], worldSpeed: 0, worldOffset: 0, distance: 0, score: 0, notice: '' };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => playerBox(player), getBuildingFloorY: (ground, floor) => ground - floor * 145,
    updateStairTraversal: quiet });
  update.update({ dt: .016, scroll: 0, previousPlayerY: player.y });
  assert.equal(player.y, building.floorYs[1]);
  assert.equal(player.floorIndex, 1);
  assert.equal(player.onGround, true);
  assert.equal(player.windowExitTransit, null);
  assert.equal(player.stairBuildingId, building.id);
});


test('Rail Cannon stops on radio bunkers and Tesla generators so the impact resolver can damage them', () => {
  const projectile = { kind: 'rail', railObstaclePenetrations: 2, railPiercedObjects: [] };
  for (const type of ['radio_control_center', 'tesla_generator']) {
    assert.equal(canRailPenetrateWorldImpact({ kind: 'obstacle', object: { type } }, projectile), false, `${type} must receive the rail impact`);
  }
  assert.equal(canRailPenetrateWorldImpact({ kind: 'obstacle', object: { type: 'barrel' } }, projectile), true,
    'ordinary destructible obstacles retain the existing rail penetration behavior');
});


test('touch controls release only the matching pointer source while preserving another finger', async () => {
  const { bindTouchInput } = await import('../js/modules/input/touch-input.js');
  const makeTarget = () => {
    const listeners = new Map();
    return { addEventListener(type, fn) { listeners.set(type, fn); }, removeEventListener(type) { listeners.delete(type); },
      fire(type, event) { listeners.get(type)?.(event); }, setPointerCapture() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; } };
  };
  const button = action => ({ ...makeTarget(), dataset: { touch: action }, classList: { add() {}, remove() {} }, closest() { return this; } });
  const stick = makeTarget(), actions = makeTarget(), fireButton = button('fire');
  actions.querySelectorAll = () => ({ forEach() {} });
  const keys = Object.create(null), sources = new Map();
  const commands = { setHeld(key, source, active) { let owners=sources.get(key)||new Set(); if(active)owners.add(source);else owners.delete(source); if(owners.size)sources.set(key,owners);else sources.delete(key); keys[key]=owners.size>0; }, trigger() {}, setAim() {}, setAimActive() {} };
  const system = bindTouchInput({ moveStick: stick, touchActions: actions, keys, commands, windowRef: makeTarget() });
  const event = (pointerId, clientX=82, target=stick) => ({ pointerId, clientX, clientY: 50, target, preventDefault() {} });
  stick.fire('pointerdown', event(1));
  actions.fire('pointerdown', event(2,50,fireButton));
  assert.equal(keys.forward,true); assert.equal(keys.fire,true);
  stick.fire('pointerup', event(1));
  assert.equal(keys.forward,false); assert.equal(keys.fire,true,'releasing movement cannot cancel the fire finger');
  actions.fire('pointerup', event(2,50,fireButton));
  assert.equal(keys.fire,false,'the final finger release clears the held fire state');
  system();
});

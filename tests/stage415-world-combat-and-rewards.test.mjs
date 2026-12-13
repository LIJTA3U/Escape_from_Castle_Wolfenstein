import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createBuildingBlueprint, validateBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';
import { createNoDamageKillStreakSystem, getNoDamageKillMultiplier, isNoDamageKillMilestone } from '../js/modules/progression/no-damage-kill-streak.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { isMeleeTargetReachable } from '../js/modules/combat/melee-targeting.js';
import { createEnemyRenderer, HUNTER_VISUAL_PALETTE } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';
import { createWeaponRenderer } from '../js/modules/weapons/weapon-renderer.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { applyAmmoPickup } from '../js/modules/weapons/weapon-inventory.js';

function canvasSpy() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} });
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

function emptyGame() {
  return { player: { x: 0, y: 590, w: 42, h: 86 }, enemies: [], covers: [], obstacles: [], pickups: [],
    bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
    buildings: [], unlocked: [true, false, false, false, false, false, false], weapons: [], weaponIndex: 0,
    gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, state: 'playing', buildingSerial: 1 };
}

test('third-floor citadel room doors are internal only; all exterior exits remain on ground floor', () => {
  for (let type = 0; type <= 9; type += 1) {
    const building = createBuildingBlueprint(type + 1, 100, type, 590);
    assert.ok((building.doors || []).filter(door => door.outer).every(door => door.floor === 0), `building ${type} has no upper exterior exit`);
  }
  const keep = createBuildingBlueprint(1, 100, 6, 590);
  assert.ok(keep.doors.some(door => door.floor === 2 && !door.outer), 'third-floor door is an internal room connection');
  const invalid = { ...keep, doors: keep.doors.map((door, index) => index === 5 ? { ...door, outer: true } : { ...door }) };
  assert.equal(validateBuildingBlueprint(invalid).valid, false, 'blueprint validation rejects a third-floor exterior exit');
});

test('Iron Foundry is a distinct one-storey building with the shared three-guard garrison rules', () => {
  const game = emptyGame();
  const spawned = [];
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: 590, random: () => 0,
    rand: a => a, createBuildingBlueprint, chooseBuildingType: () => 7,
    spawnEnemy: (_offset, type, meta) => { const enemy = { type, ...meta }; spawned.push(enemy); game.enemies.push(enemy); return enemy; } });
  const result = population.spawnBuilding(7, 220);
  assert.equal(result.remaining, 3);
  assert.equal(game.buildings[0].singleStorey, true);
  assert.equal(game.buildings[0].floorYs.length, 1);
  assert.deepEqual(game.buildings[0].rooms.map(room => room.name), ['FURNACE BAY', 'ARMOURY', 'FREIGHT LOCKER']);
  assert.equal(spawned.length, 3);
  assert.ok(spawned.some(enemy => enemy.type === 3 || enemy.type === 4), 'one mutant is guaranteed');
  assert.ok(spawned.every(enemy => enemy.garrison && enemy.floorY === 590 && enemy.buildingId === game.buildings[0].id));
});



test('developer console registers Tesla Laboratory and accepts archetype 8', async () => {
  const source = await readFile(new URL('../js/modules/ui/developer-console.js', import.meta.url), 'utf8');
  assert.match(source, /tesla_lab\s*:\s*8/);
  assert.match(source, /type\s*>\s*9/);
  assert.match(source, /'tesla_lab'/);
  assert.match(source, /tesla_lab'\|'gothic_chapel/);
});
test('Tesla Laboratory is a new single-storey archetype with the same three-guard garrison rules', () => {
  const game = emptyGame();
  const spawned = [];
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: 590, random: () => 0,
    rand: a => a, createBuildingBlueprint, chooseBuildingType: () => 8,
    spawnEnemy: (_offset, type, meta) => { const enemy = { type, ...meta }; spawned.push(enemy); game.enemies.push(enemy); return enemy; } });
  const result = population.spawnBuilding(8, 220);
  assert.equal(result.archetype, 'tesla_lab');
  assert.equal(result.singleStorey, true);
  assert.equal(result.floorYs.length, 1);
  assert.deepEqual(result.rooms.map(room => room.name), ['COIL HALL', 'CONTROL GALLERY', 'CAPACITOR VAULT']);
  assert.equal(result.remaining, 3);
  assert.ok(spawned.some(enemy => enemy.type === 3 || enemy.type === 4), 'one mutant is guaranteed');
  assert.ok(spawned.every(enemy => enemy.garrison && enemy.floorY === 590 && enemy.buildingId === result.id));
  assert.ok(result.decor.includes('cable_tray') && result.decor.includes('radar_console'));
});

test('Hunter exposed skin uses the same base colour for the head, torso and arms', () => {
  assert.equal(HUNTER_VISUAL_PALETTE.skin, '#bfa99d');
  const game = emptyGame();
  const { ctx, calls } = canvasSpy();
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes, rand: () => 0 });
  renderer.drawMutant({ type: 4, x: 100, y: 590, w: 78, h: 150, floorY: 590,
    dead: false, stun: 0, aim: 0, attackPhase: 0, runPhase: 0, walkBlend: 0 });
  assert.ok(calls.some(call => call[0] === 'set' && call[1] === 'fillStyle' && call[2] === HUNTER_VISUAL_PALETTE.skin),
    'the exposed torso and face base use the shared palette skin value');
  assert.ok(calls.some(call => call[0] === 'set' && call[1] === 'strokeStyle' && call[2] === HUNTER_VISUAL_PALETTE.skin),
    'the exposed arms use that same base skin colour');
});

test('vertical lift spawn chance is 7.5 percent above 520 units and staircase share is 42 percent', () => {
  const makeSpawner = (distance, roll) => {
    const game = emptyGame();
    game.distance = distance;
    const spawner = createEnvironmentSpawnSystem({ game, width: 640, ground: 590,
      random: () => roll, rand: a => a, getObstacleDimensions, createVerticalCover,
      spawnEnemy() {}, chooseEnemyType: () => 0 });
    return { game, spawner };
  };

  const increasedLiftBand = makeSpawner(600, .18);
  assert.equal(increasedLiftBand.spawner.spawnObstacle(90), true);
  assert.ok(increasedLiftBand.game.obstacles.some(obstacle => obstacle.type === 'vertical_platform'),
    'an 18% roll enters the isolated vertical-platform probability band');

  const stairAtNewThreshold = makeSpawner(900, .41);
  assert.equal(stairAtNewThreshold.spawner.spawnObstacle(90, 'vertical_platform'), true);
  assert.ok(stairAtNewThreshold.game.obstacles.some(obstacle => obstacle.staircase),
    'a 41% roll selects a staircase under the new 42% threshold');

  const platformAtOutsideThreshold = makeSpawner(900, .43);
  assert.equal(platformAtOutsideThreshold.spawner.spawnObstacle(90, 'vertical_platform'), true);
  assert.equal(platformAtOutsideThreshold.game.obstacles.some(obstacle => obstacle.staircase), false,
    'a 43% roll remains a single moving lift');
});

test('vertical platform encounter can create a stable three-step staircase with an attached secret cache', () => {
  const game = emptyGame();
  game.distance = 900;
  const spawner = createEnvironmentSpawnSystem({ game, width: 640, ground: 590, random: () => .1, rand: a => a,
    getObstacleDimensions, createVerticalCover, spawnEnemy() {}, chooseEnemyType: () => 0 });
  assert.equal(spawner.spawnObstacle(90, 'vertical_platform'), true);
  const steps = game.obstacles.filter(obstacle => obstacle.staircase);
  assert.equal(steps.length, 3);
  assert.ok(steps.every(step => step.staircaseId === steps[0].staircaseId));
  assert.deepEqual(steps.map(step => step.x), [730, 826, 922]);
  assert.deepEqual(steps.map(step => step.platformY), [522, 484, 446]);
  assert.ok(game.pickups.some(pickup => pickup.platformId === steps[2].id && pickup.secretCache), 'top step always carries a cache');

  const state = { pickups: game.pickups, obstacles: [] };
  const world = createWorldSpawnSystem({ getState: () => state, random: () => .5, rand: (a, b) => (a + b) / 2,
    spawnEncounter() {}, spawnCover() {}, spawnPickup() {}, spawnBuilding() {} });
  const platformY = steps[0].platformY;
  world.updateObstacleAnimation(.6, steps);
  assert.equal(steps[0].platformY, platformY, 'staircase treads must not be animated like lifts');
});


test('fourth staircase tread remains within a normal jump envelope', () => {
  const game = emptyGame(); game.distance = 900;
  const rolls = [.1, .9];
  const spawner = createEnvironmentSpawnSystem({ game, width: 640, ground: 590,
    random: () => rolls.shift() ?? .9, rand: a => a, getObstacleDimensions,
    createVerticalCover, spawnEnemy() {}, chooseEnemyType: () => 0 });
  assert.equal(spawner.spawnObstacle(90, 'vertical_platform'), true);
  const steps = game.obstacles.filter(item => item.staircase);
  assert.equal(steps.length, 4);
  assert.deepEqual(steps.map(item => item.platformY), [522, 484, 446, 408]);
  assert.ok(steps[3].x - steps[2].x <= 100, 'final tread must not require an excessive horizontal jump');
  assert.ok(steps[2].platformY - steps[3].platformY <= 40, 'final tread rise must remain jumpable');
});

test('Tesla Gun participates in random weapon drops from the beginning, without a distance unlock', () => {
  const game = emptyGame();
  game.distance = 120;
  const rolls = [.7, .999]; // supply roll selects a weapon; weighted weapon roll selects rare Tesla
  const spawner = createEnvironmentSpawnSystem({ game, width: 640, ground: 590, random: () => rolls.shift() ?? .999, rand: a => a,
    getObstacleDimensions, createVerticalCover, spawnEnemy() {}, chooseEnemyType: () => 0 });
  assert.equal(spawner.spawnPickup(), true);
  const tesla = game.pickups.find(pickup => pickup.weapon === 6);
  assert.ok(tesla, 'Tesla is a valid rare weapon drop without waiting for a distance threshold');
  assert.equal(tesla.kind, 'weapon');
  assert.equal(tesla.unique, true);
  assert.equal(tesla.source, undefined, 'no special guaranteed-unlock path is used');
});

test('ammo belt is rarer than ordinary ammo and restores two reserve pickups', () => {
  const makeSpawner = roll => {
    const game = emptyGame();
    const spawner = createEnvironmentSpawnSystem({ game, width: 640, ground: 590, random: () => roll, rand: a => a,
      getObstacleDimensions, createVerticalCover, spawnEnemy() {}, chooseEnemyType: () => 0 });
    return { game, spawner };
  };
  const ordinary = makeSpawner(.44);
  assert.equal(ordinary.spawner.spawnPickup(), true);
  assert.equal(ordinary.game.pickups[0].kind, 'ammo');
  const reducedAmmoBand = makeSpawner(.455);
  assert.equal(reducedAmmoBand.spawner.spawnPickup(), true);
  assert.equal(reducedAmmoBand.game.pickups[0].kind, 'ammo_belt',
    'a roll that previously produced ordinary ammo now falls outside its reduced 30.8% band');
  const belt = makeSpawner(.46);
  assert.equal(belt.spawner.spawnPickup(), true);
  assert.equal(belt.game.pickups[0].kind, 'ammo_belt');

  const game = emptyGame();
  game.weaponIndex = 0;
  game.unlocked = [true, false, false, false, false, false, false];
  game.weapons = [{ name: 'LUGER P08', mag: 12, ammo: 12, reloads: 1, kind: 'bullet' }];
  game.pickups = [{ x: 10, y: 10, w: 30, h: 30, kind: 'ammo_belt', bob: 0 }];
  const pickupSystem = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup,
    collectWeaponPickup: () => false });
  pickupSystem.update({ dt: 0, playerBox: { x: 10, y: 10, w: 42, h: 86 } });
  assert.equal(game.weapons[0].reloads, 3, 'one belt supplies two reserve magazines');
  assert.match(game.notice, /ПАТРОННАЯ ЛЕНТА/);
  assert.equal(game.pickups.length, 0);
});

test('Tesla muzzle flash has a valid palette and cannot interrupt the renderer', () => {
  const game = emptyGame();
  const { ctx, calls } = canvasSpy();
  const renderer = createWeaponRenderer({ ctx, game });
  assert.doesNotThrow(() => renderer.drawMuzzleFlash({ x: 24, y: 32, angle: 0, weapon: 6, life: .13, max: .13 }));
  assert.ok(calls.some(call => call[0] === 'set' && call[1] === 'fillStyle' && call[2] === '#57dff7'));
});

test('closed doors and walls block melee target selection; an opened exit allows a strike', () => {
  const player = { x: 100, y: 590, w: 42, h: 86, facing: 1 };
  const enemy = { type: 0, x: 185, y: 590, w: 60, h: 90, floorY: 590 };
  const door = { x: 34, floor: 0, outer: true, open: false, width: 60, height: 153 };
  const building = { x: 140, w: 300, top: 350, floorYs: [590], doors: [door], geometry: { outerWall: 28 } };
  const game = { buildings: [building], covers: [], obstacles: [] };
  const collision = createWorldCollisionSystem({ game, ground: 590, pointBlockedByCover: () => false });
  assert.equal(isMeleeTargetReachable({ player, enemy, playerFloor: 590, segmentBlockedByWorld: collision.segmentBlockedByWorld }), false);
  door.open = true;
  assert.equal(isMeleeTargetReachable({ player, enemy, playerFloor: 590, segmentBlockedByWorld: collision.segmentBlockedByWorld }), true);
});

test('no-damage kill streak applies the requested increasing multiplier milestones and resets after damage', () => {
  const milestones = [[3, 1.05], [5, 1.10], [10, 1.15], [15, 1.20], [20, 1.25], [25, 1.30]];
  for (const [kills, multiplier] of milestones) {
    assert.equal(getNoDamageKillMultiplier(kills), multiplier);
    assert.equal(isNoDamageKillMilestone(kills), true);
  }
  assert.equal(getNoDamageKillMultiplier(4), 1.05);
  assert.equal(getNoDamageKillMultiplier(9), 1.10);
  const streak = createNoDamageKillStreakSystem();
  const game = { score: 0, pickups: [], visualFx: [], buildings: [], unlocked: [true], distance: 0, notice: '', flash: 0 };
  const rewards = createEnemyRewardSystem({ game, enemyTypes, random: () => .99, rand: a => a,
    addParticles() {}, noDamageKillStreak: streak });
  for (let kill = 0; kill < 10; kill += 1) rewards.awardDeathRewards({ type: 0, x: 100, y: 590, w: 60, h: 90 });
  assert.equal(streak.getState().kills, 10);
  assert.equal(streak.getState().multiplier, 1.15);
  assert.equal(game.score, 164, 'each kill reward is multiplied by the current no-damage streak tier');
  assert.match(game.notice, /СЕРИЯ БЕЗ УРОНА/);
  const beforeReset = streak.getState();
  assert.equal(beforeReset.kills, 10);
  streak.reset(); // same transition used by the damage callback after actual HP/armour loss
  assert.deepEqual(streak.getState(), { kills: 0, multiplier: 1 });
});

test('Sniffer renderer uses a squat low-running pose and displays a separate attack tell', () => {
  const recorder = canvasSpy();
  const game = emptyGame();
  const renderer = createEnemyRenderer({ ctx: recorder.ctx, game, enemyTypes });
  const runner = { type: 13, x: 200, y: 590, w: 98, h: 136, floorY: 590,
    sniffPhase: 2.1, snifferState: 'charge', quadrupedRun: true, sniffFacing: -1, sniffWindup: 0, hit: 0, stun: 0 };
  renderer.drawSoldier(runner);
  assert.ok(recorder.calls.some(([name, sx, sy]) => name === 'scale' && sx === .72 && sy === .621), 'running body is compressed into a low quadruped silhouette');
  assert.ok(recorder.calls.some(([name, dx]) => name === 'translate' && dx === 0), 'run pose includes its floor-level body transform');
  const warning = canvasSpy();
  const warningRenderer = createEnemyRenderer({ ctx: warning.ctx, game, enemyTypes });
  warningRenderer.drawSoldier({ ...runner, quadrupedRun: false, snifferState: 'windup', sniffVariant: 'lungeClaw', sniffWindup: .4 });
  assert.ok(warning.calls.filter(([name]) => name === 'stroke').length > 3, 'windup draws a clear attack arc/indicator');
});

test('gold rewards render as distinct physical artifacts without a yellow square tile', () => {
  const recorder = canvasSpy();
  const game = emptyGame();
  const renderer = createEnvironmentRenderer({ ctx: recorder.ctx, game });
  for (const kind of ['gold', 'gold_idol', 'gold_watch', 'gold_reliquary', 'gold_crown', 'gold_black_sun']) {
    const item = { x: 30, y: 40, w: 30, h: 30, kind, bob: 0 };
    const before = recorder.calls.length;
    renderer.drawPickup(item);
    const calls = recorder.calls.slice(before);
    assert.ok(calls.some(([name]) => name === 'ellipse' || name === 'arc' || name === 'lineTo'), `${kind} has a physical silhouette`);
    assert.ok(!calls.some(([name, x, y, w, h]) => name === 'fillRect' && x === item.x && y === item.y && w === item.w && h === item.h), `${kind} has no yellow square backing`);
  }
});

test('Ubermutant has a high-contrast swept-back hair crest and classic uniform silhouette', async () => {
  const { drawUberMutantSprite } = await import('../js/modules/enemies/rendering/uber-mutant-renderer.js');
  const recorder = canvasSpy();
  drawUberMutantSprite(recorder.ctx, { x: 100, y: 590, runPhase: .4 }, 0);
  assert.ok(recorder.calls.some(([name, x, y]) => name === 'lineTo' && x === 157 && y === 374), 'new swept-back crest extends above the face');
  assert.ok(recorder.calls.some(([name, x, y, w, h]) => name === 'fillRect' && x === 133 && y === 407 && w === 51 && h === 43), 'square face remains broad and pale');
  assert.ok(recorder.calls.filter(([name]) => name === 'arc').length >= 14, 'the chest rotary gun and facial details remain visible');
});

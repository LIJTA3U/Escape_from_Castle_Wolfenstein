import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createExteriorWindowObjects } from '../js/modules/world/exterior-window-system.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';
import { sweptRect } from '../js/modules/utils/geometry.js';
import { reportEnemyNearMiss } from '../js/modules/enemies/enemy-perception.js';
import { drawSecretArchivePortal } from '../js/modules/world/building-renderer.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';

const quiet = () => {};
const ground = 590;

function makeBuildingUpdate(game, building, player) {
  return createBuildingUpdateSystem({
    game, ground, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (_ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: quiet
  });
}

test('closed exterior door no longer masks an aligned exterior-window passage', () => {
  const building = createBuildingBlueprint(9901, 300, 0, ground, () => .99);
  const upperFloorY = building.floorYs[1];
  const windowObject = createExteriorWindowObjects(building).find(item => item.wallSide === 'left' && item.floorIndex === 1);
  const player = { x: 140, y: upperFloorY, w: 42, h: 86, floorIndex: 1, onGround: true,
    vy: 0, climbTargetY: null, climbBuildingId: null, verticalPlatformId: null, stairBuildingId: null };
  windowObject.dead = true; // the pane, not the nearby door, is the intended portal
  const game = { player, buildings: [building], obstacles: [windowObject], covers: [], worldSpeed: 6,
    worldOffset: 0, distance: 0, score: 0, notice: '' };
  const frame = { dt: .016, scroll: 150, previousPlayerY: player.y };
  makeBuildingUpdate(game, building, player).update(frame);
  assert.equal(frame.scroll, 150, 'the exact pane crossing takes priority over the adjacent closed facade door');
  assert.equal(game.worldSpeed, 6);
});

test('an unrelated window on a facade does not make a distant wall segment passable', () => {
  const building = createBuildingBlueprint(9902, 300, 0, ground, () => .99);
  const upperFloorY = building.floorYs[1];
  const leftWindow = createExteriorWindowObjects(building).find(item => item.wallSide === 'left' && item.floorIndex === 1);
  const player = { x: 1030, y: upperFloorY, w: 42, h: 86, floorIndex: 1, onGround: true,
    vy: 0, climbTargetY: null, climbBuildingId: null, verticalPlatformId: null, stairBuildingId: null };
  const game = { player, buildings: [building], obstacles: [leftWindow], covers: [], worldSpeed: 6,
    worldOffset: 0, distance: 0, score: 0, notice: '' };
  const frame = { dt: .016, scroll: 200, previousPlayerY: player.y };
  makeBuildingUpdate(game, building, player).update(frame);
  assert.equal(frame.scroll, 0, 'right facade remains solid because its own pane did not cross the player');
  assert.match(game.notice, /СТЕНА|ДВЕРЬ/);
});

test('a direct hit does not get reclassified as a near miss that cancels an enemy attack', () => {
  const player = { x: 210, y: ground, w: 42, h: 86 };
  const target = { type: 0, x: 100, y: ground, w: 42, h: 78, floorY: ground, hp: 4,
    aim: .82, attackPending: true, attackPhase: 'windup', alerted: true };
  const nearbyWitness = { type: 0, x: 156, y: ground, w: 42, h: 78, floorY: ground, hp: 4, aim: .1 };
  const projectile = { kind: 'bullet', x: 80, y: 550, vx: 12, vy: 0, w: 6, h: 4,
    floorY: ground, life: 2, damage: 1 };
  const game = { player, enemies: [target, nearbyWitness], bullets: [projectile], enemyBullets: [], visualFx: [] };
  const system = createPlayerProjectileSystem({
    game, ground,
    advanceProjectile: (shot, dt) => {
      const previous = { x: shot.x, y: shot.y };
      shot.x += shot.vx * 60 * dt; shot.y += shot.vy * 60 * dt; shot.life -= dt;
      return previous;
    },
    sweptRect, traceWorldImpact: () => null, resolveWorldImpact: quiet,
    getRailEnemyHits: () => [], classifyEnemyHit,
    damageEnemy: (enemy, damage) => { enemy.hp -= damage; }, detonatePanzerRocket: quiet,
    canRailPenetrateWorldImpact: () => false, registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: hits => hits, registerRailEnemyHit: quiet, addParticles: quiet,
    emitNoise: quiet
  });
  system.update(.1);
  assert.equal(target.hp, 3, 'direct projectile damage still resolves');
  assert.equal(target.aim, .82, 'direct-hit target retains its current aim/wind-up progress');
  assert.equal(target.attackPending, true, 'the hit does not cancel its scheduled attack');
  assert.equal(nearbyWitness.awarenessState, 'alert', 'a genuinely nearby bystander can still react to the bullet whizz');
  assert.ok(['alert', 'search'].includes(nearbyWitness.awarenessState), 'the bystander still receives a nearby-fire or near-miss reaction');
});

test('archive portal is drawn at the archive floor and aligns with the full-width weak wall', () => {
  const calls = [];
  const values = {};
  const ctx = new Proxy({}, {
    get(_target, key) { if (key in values) return values[key]; return (...args) => calls.push([String(key), ...args]); },
    set(_target, key, value) { values[key] = value; return true; }
  });
  const building = { x: 240, secretRoom: { wallX: 179, portalWidth: 46,
    top: 210 - 126, bottom: 210, wallDestroyed: true } };
  const geometry = drawSecretArchivePortal(ctx, building);
  assert.deepEqual(geometry, { x: 419, top: 100, bottom: 202, width: 46, open: true });
  assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === 396 && call[2] === 202),
    'the threshold is anchored to room.bottom, not the ground-floor Y');
  assert.ok(calls.some(call => call[0] === 'lineTo' && call[1] === 442 && call[2] === 202));
});

test('Black Sun archive has a player-width opening and never loses its guaranteed document reward', () => {
  const game = { buildingSerial: 0, buildings: [], obstacles: [], covers: [], pickups: [], enemies: [], weapons: [], notice: '' };
  const population = createBuildingPopulationSystem({ game, width: 1280, ground,
    random: () => .5, createBuildingBlueprint, chooseBuildingType: () => 6, spawnEnemy: () => null, rand: () => 0 });
  population.spawnBuilding(6, 0);
  const building = game.buildings[0];
  const wall = game.obstacles.find(item => item.type === 'secret_weak_wall');
  const documents = game.pickups.filter(item => item.kind === 'secret_documents');
  assert.equal(wall.w, 46);
  assert.ok(wall.w >= 42, 'opening is wide enough for the player collision box');
  assert.equal(building.secretRoom.portalWidth, wall.w);
  assert.equal(documents.length, 1);
  assert.equal(documents[0].guaranteed, true);
  assert.equal(documents[0].floorIndex, 2);
});

test('launcher-side Grenadier arm has no hand while the opposite biological claw remains', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  const from = source.indexOf('The launcher arm terminates in the integrated cannon receiver');
  const to = source.indexOf('// Massive, broad mutant pelvis', from);
  const launcherArm = source.slice(from, to);
  assert.match(launcherArm, /no\s+separate hand or exposed pink skin/);
  assert.doesNotMatch(launcherArm, /roundRect\(x\+7[3-9],y-3[0-9]/);
  assert.match(source, /Left arm is a heavy claw/);
});

test('game.js delegates domain-system composition to a dedicated graph module', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.match(source, /createGameSystemGraph/);
  assert.ok(source.split('\n').length < 450, `game.js should remain a lean runtime coordinator, got ${source.split('\n').length} lines`);
});

test('domain system graph initializes with explicit live gameplay dependencies', async () => {
  const { createGameSystemGraph } = await import('../js/modules/core/game-system-graph.js');
  const { enemyTypes } = await import('../js/modules/core/game-config.js');
  const arrays = () => [];
  const game = {
    state: 'start', keys: {}, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 1, coverTimer: 1, healthNext: 500, gameClock: 0,
    hudTimer: 0, nextBuildingDistance: 500, buildingSerial: 1, flash: 0, shake: 0,
    enemies: arrays(), covers: arrays(), obstacles: arrays(), pickups: arrays(), bullets: arrays(),
    enemyBullets: arrays(), hazards: arrays(), particles: arrays(), muzzleFlashes: arrays(),
    visualFx: arrays(), drops: arrays(), buildings: arrays(), unlocked: [true, false, false, false, false, false, false],
    player: { x: 200, y: ground, w: 42, h: 86, crouch: false, floorIndex: 0, climbTargetY: null, stairBuildingId: null },
    weapons: [], weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  };
  const graph = createGameSystemGraph({
    game, width: 1280, height: 720, ground, enemyTypes,
    progressionSystem: { recordAction: () => null, updateDistance: () => [] },
    random: () => .5, rand: (min, max) => (min + max) / 2,
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    playerBox: () => ({ x: 200, y: ground - 86, w: 42, h: 86 }), playerRenderX: () => 200,
    getPlayer: () => game.player, keys: {}, sweptRect: () => ({}),
    addParticles: () => {}, tone: () => {}, sweepTone: () => {},
    dogPerceptionSystem: { emitNoise() {}, emitScent() {}, update() {}, sense: () => ({}) },
    perceptionEventBus: { emit() {} }, setNotice: () => {}
  });
  assert.equal(typeof graph.enemyUpdateSystem.update, 'function');
  assert.equal(typeof graph.playerProjectileSystem.update, 'function');
  assert.equal(typeof graph.worldSpawnSystem.updateSpawning, 'function');
  assert.equal(typeof graph.buildingUpdateSystem.update, 'function');
  assert.equal(typeof graph.graphs.world.worldCollisionSystem.segmentBlockedByWorld, 'function');
  assert.equal(typeof graph.graphs.combat.playerProjectileSystem.update, 'function');
  assert.equal(typeof graph.graphs.ai.enemyUpdateSystem.update, 'function');
  assert.notEqual(graph.graphs.world, graph.graphs.combat);
  assert.notEqual(graph.graphs.combat, graph.graphs.ai);
});

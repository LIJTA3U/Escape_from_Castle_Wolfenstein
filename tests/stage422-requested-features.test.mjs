import test from 'node:test';
import { createEnvironmentUpdateSystem } from '../js/modules/world/environment-update-system.js';
import assert from 'node:assert/strict';
import { weapons } from '../js/modules/core/game-config.js';
import { RAIL_CANNON_DAMAGE } from '../js/modules/weapons/rail-cannon.js';
import { PANZER_BLAST_RADIUS } from '../js/modules/world/environment-destruction.js';
import { createPlayerProjectiles } from '../js/modules/player/player-combat.js';
import { createBuildingBlueprint, chooseBuildingType } from '../js/modules/world/building-generation.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createTeslaGeneratorSystem } from '../js/modules/weapons/tesla-generator-system.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { createRunSession } from '../js/modules/core/run-session.js';
import { getEnemyHitboxes, classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';

const GROUND = 590;

test('Stage 4.2.2 weapon balance values are consistent from definitions to projectiles', () => {
  assert.equal(weapons[2].name, 'BREACH SHOTGUN');
  assert.equal(weapons[2].damage, 1.5);
  assert.equal(weapons[2].pellets, 5);
  const player = { x: 100, y: GROUND, w: 42, h: 86, facing: 1 };
  const shotgun = createPlayerProjectiles({ weapon: weapons[2], weaponIndex: 2, player, angle: 0,
    randomRange: () => 0, groundY: GROUND });
  assert.equal(shotgun.length, 5);
  assert.ok(shotgun.every(projectile => projectile.damage === 1.5));

  assert.equal(weapons[5].damage, 7);
  assert.equal(RAIL_CANNON_DAMAGE, 7);
  const rail = createPlayerProjectiles({ weapon: weapons[5], weaponIndex: 5, player, angle: 0,
    randomRange: () => 0, groundY: GROUND });
  assert.equal(rail[0].damage, 7);
  assert.equal(PANZER_BLAST_RADIUS, 160.6);
  assert.ok(Math.abs(PANZER_BLAST_RADIUS / 146 - 1.1) < 1e-12);
});

test('Tesla laboratory population spawns three destructible generators inside the building', () => {
  const game = { buildingSerial: 1, buildings: [], obstacles: [], pickups: [] };
  const population = createBuildingPopulationSystem({
    game, width: 1280, ground: GROUND, random: () => .4, rand: (a) => a,
    createBuildingBlueprint, chooseBuildingType,
    spawnEnemy: (_offset, type, options) => ({ type, ...options })
  });
  const building = population.spawnBuilding(8, 0);
  const generators = game.obstacles.filter(item => item.type === 'tesla_generator');
  assert.equal(generators.length, 3);
  assert.ok(generators.every(item => item.buildingId === building.id && item.hp === 8 && item.maxHp === 8));
  assert.ok(generators.every(item => item.x >= building.x && item.x + item.w <= building.x + building.w));
});

test('destroyed Tesla generators remain as harmless wreckage until they scroll offscreen', () => {
  const wreck = { type: 'tesla_generator', x: 100, w: 70, dead: true };
  const game = { covers: [], obstacles: [wreck], pickups: [], hazards: [], buildings: [] };
  const update = createEnvironmentUpdateSystem({
    game,
    worldSpawnSystem: { updateObstacleAnimation() {} },
    scanSearchlights() {}, getPlayerTarget() {}, getSearchlightPose() {},
    pointInSearchlight() {}, isWorldBlocked() {}, ground: GROUND
  });
  update.update({ dt: 1 / 60, scroll: 0 });
  assert.equal(game.obstacles.includes(wreck), true);
  update.update({ dt: 1 / 60, scroll: 1800 });
  assert.equal(game.obstacles.includes(wreck), false);
});

test('destroying a Tesla generator scores points, unlocks its achievement and blasts both sides', () => {
  const generator = { type: 'tesla_generator', x: 100, y: GROUND, w: 70, h: 112, hp: 2, maxHp: 8, floorY: GROUND };
  const game = { obstacles: [generator], player: { x: 100, y: GROUND, w: 42, h: 86, floorIndex: 0 },
    score: 0, visualFx: [], shake: 0, flash: 0, notice: '' };
  let enemyBlastCount = 0, hurtCount = 0, achievements = [];
  const system = createTeslaGeneratorSystem({ game, ground: GROUND,
    applyBlast: (_center, options) => { enemyBlastCount++; assert.equal(options.damageType, 'tesla_generator'); },
    segmentBlockedByWorld: () => false, addParticles: () => {}, hurt: () => { hurtCount++; },
    trackAchievement: action => achievements.push(action), tone: () => {} });
  assert.equal(system.damageTeslaGenerator(generator, { damage: 1 }), true);
  assert.equal(generator.hp, 1);
  assert.equal(game.score, 0);
  assert.equal(system.damageTeslaGenerator(generator, { damage: 2 }), true);
  assert.equal(generator.dead, true);
  assert.equal(game.score, 300);
  assert.equal(enemyBlastCount, 1);
  assert.equal(hurtCount, 1);
  assert.deepEqual(achievements, ['tesla_generator']);
  assert.ok(game.visualFx.some(effect => effect.kind === 'teslaGeneratorBlast'));
});

test('Tesla Gun can overload a generator when it is the first target in the firing ray', () => {
  const generator = { type: 'tesla_generator', x: 300, y: GROUND, w: 70, h: 112, hp: 8, maxHp: 8, floorY: GROUND };
  const game = { player: { x: 100, y: GROUND, w: 42, h: 86, facing: 1, floorIndex: 0 },
    enemies: [], obstacles: [generator], visualFx: [], weapons: weapons.map(item => ({ ...item })),
    weaponIndex: 6, keys: {}, muzzleFlashes: [], state: 'playing', attackCooldown: 0, damageCooldown: 0 };
  let hitCount = 0;
  const actions = createPlayerActions({ game, ground: GROUND, width: 1280,
    getPlayerBox: () => ({ x: 100, y: GROUND - 86, w: 42, h: 86 }),
    getBuildingFloorY: () => GROUND, segmentBlockedByWorld: () => false,
    damageTeslaGenerator: target => { assert.equal(target, generator); hitCount++; },
    randomRange: () => 0, visualRandomRange: () => 0 });
  actions.shoot();
  assert.equal(hitCount, 1);
});

test('fists and knife can damage Tesla laboratory generators at melee range', () => {
  const generator = { type: 'tesla_generator', x: 150, y: GROUND, w: 70, h: 112, hp: 8, maxHp: 8, floorY: GROUND };
  const player = { x: 100, y: GROUND, w: 42, h: 86, facing: 1, floorIndex: 0,
    onGround: true, meleeMode: 'fist', meleeCooldownAnim: 0, knifeComboTimer: 0,
    hasCombatKnife: true, grenades: 2 };
  const game = { state: 'playing', player, weapons: weapons.map(item => ({ ...item })), weaponIndex: 0,
    obstacles: [generator], enemies: [], bullets: [], enemyBullets: [], visualFx: [], keys: {},
    meleeCooldown: 0, score: 0, notice: '' };
  const hits = [];
  const actions = createPlayerActions({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: () => GROUND, segmentBlockedByWorld: () => false,
    damageTeslaGenerator: (target, hit) => { hits.push({ target, hit }); return true; } });
  actions.melee();
  assert.equal(hits[0].target, generator);
  assert.deepEqual(hits[0].hit, { kind: 'melee', damage: 1.25 });
  player.meleeCooldownAnim = 0;
  player.meleeMode = 'knife';
  player.hasCombatKnife = true;
  game.meleeCooldown = 0;
  actions.melee();
  assert.equal(hits[1].target, generator);
  assert.equal(hits[1].hit.damage, 1.8);
});

test('player grenade blast damages Tesla generators on the same floor', () => {
  const generator = { type: 'tesla_generator', x: 120, y: GROUND, w: 70, h: 112, hp: 8, maxHp: 8, floorY: GROUND };
  const grenade = { type: 'playergrenade', x: 155, y: GROUND - 10, vx: 0, vy: 0,
    fuse: 0, life: 1, floorY: GROUND, touchedGround: true, bounces: 1 };
  const player = { x: 1000, y: GROUND, w: 42, h: 86, floorIndex: 0, crouch: false, invuln: 0 };
  const game = { player, enemyBullets: [grenade], covers: [], obstacles: [generator], hazards: [],
    visualFx: [], enemies: [], damageCooldown: 0, score: 0, notice: '', shake: 0, flash: 0 };
  const generatorSystem = createTeslaGeneratorSystem({ game, ground: GROUND,
    applyBlast() {}, segmentBlockedByWorld: () => false, addParticles() {}, hurt() {},
    trackAchievement() {}, tone() {} });
  const projectiles = createEnemyProjectileSystem({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getPlayerFloor: () => GROUND, rectHit: () => false, advanceProjectile() {},
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false, hurt() {}, addParticles() {}, tone() {},
    applyBlast() {}, damageTeslaGeneratorsInBlast: generatorSystem.damageTeslaGeneratorsInBlast });
  projectiles.update(.016);
  assert.ok(generator.hp < 8, 'blast applies durability damage to the nearby laboratory coil');
  assert.notEqual(generator.dead, true, 'one grenade damages but does not instantly destroy an intact generator');
});

test('the start-of-run escape arch is spawned behind the player as a solid movement boundary', () => {
  const game = { player: null, keys: {}, obstacles: [], enemies: [], covers: [], pickups: [], bullets: [],
    enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [],
    unlocked: [], weapons: [], weaponIndex: 0, notice: '', state: 'start' };
  const run = createRunSession({ game, createPlayerState: () => ({ x: 210, y: GROUND }),
    runSeedManager: { beginRun: () => 1 }, resetRandomStreams: () => {},
    progressionSystem: { reset() {} }, noDamageKillStreak: { reset() {} }, weapons: [], weaponDefinitions: [],
    resetWeaponRuntime() {}, updateHud() {} });
  run.reset();
  assert.equal(game.obstacles.length, 1);
  assert.equal(game.obstacles[0].type, 'secret_exit');
  assert.equal(game.obstacles[0].decorative, false);
  assert.equal(game.obstacles[0].solidForPlayer, true);
  assert.ok(game.obstacles[0].x + game.obstacles[0].w < game.player.x);
  assert.ok(game.obstacles[0].w >= 205 && game.obstacles[0].h >= 275, 'starting passage has been enlarged in both dimensions');
});

test('secret exit does not block shots; Tesla generators remain projectile obstacles', () => {
  const exit = { type: 'secret_exit', x: 40, y: GROUND, w: 130, h: 176 };
  const game = { obstacles: [exit], buildings: [], covers: [] };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  assert.equal(collision.traceWorldImpact(0, 500, 200, 500, GROUND), null);
  const generator = { type: 'tesla_generator', x: 80, y: GROUND, w: 70, h: 112 };
  game.obstacles.push(generator);
  const impact = collision.traceWorldImpact(0, 500, 200, 500, GROUND);
  assert.equal(impact?.object, generator);
});

test('turret headshot boxes are compact sensors above the gun, not the cannon barrels', () => {
  for (const type of [5, 6]) {
    const enemy = { type, x: 310, y: GROUND, w: type === 6 ? 118 : 100, h: type === 6 ? 110 : 92,
      turretAimAngle: .3, turretBob: .2, turretRecoil: .1 };
    const { head } = getEnemyHitboxes(enemy);
    assert.deepEqual([head.w, head.h], [12, 12]);
    assert.equal(classifyEnemyHit({ x: head.x + 3, y: head.y + 3, w: 3, h: 3 }, enemy), 'head');
    assert.equal(classifyEnemyHit({ x: enemy.x + enemy.w * .5 - 30, y: enemy.y - 65, w: 3, h: 3 }, enemy), 'body');
  }
});

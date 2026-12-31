import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { createPlayerProjectileImpactSystem } from '../js/modules/player/player-projectile-impact.js';
import { advancePlayerProjectile } from '../js/modules/combat/projectile-system.js';
import { sweptRect } from '../js/modules/utils/geometry.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { weapons } from '../js/modules/core/game-config.js';
import { createEnvironmentCollisionSystem } from '../js/modules/world/environment-collision-system.js';

const GROUND = 590;
const quiet = () => {};

function makeFacility(target) {
  const building = { id: 'target-facility', x: 100, w: 500, top: 300,
    floorYs: [GROUND], doors: [], lowerDividers: [], upperDividers: [] };
  target.buildingId = building.id;
  const game = { buildings: [building], covers: [], obstacles: [target], bullets: [],
    enemies: [], enemyBullets: [], visualFx: [], score: 0, notice: '', shake: 0, flash: 0,
    player: { x: 0, y: GROUND, w: 42, h: 86 } };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  return { game, collision };
}

function hitObjectiveWithProjectile(target, kind) {
  const { game, collision } = makeFacility(target);
  const y = target.type === 'radio_control_center' ? target.y + target.h / 2 : GROUND - target.h / 2;
  const projectile = { x: 50, y, vx: 55, vy: 0, w: 12, h: 10, life: 1,
    floorY: GROUND, damage: 7, color: '#b8f5ff', kind,
    type: kind === 'rail' ? 5 : 4, railObstaclePenetrations: 1,
    railPiercedObjects: [], railHitEnemies: [] };
  game.bullets.push(projectile);
  let objectiveDamage = 0;
  let rocketDetonations = 0;
  const impacts = createPlayerProjectileImpactSystem({
    game, ground: GROUND,
    detonatePanzerRocket: () => { rocketDetonations += 1; },
    detonateBarrel: quiet, addParticles: quiet, tone: quiet,
    damageTeslaGenerator: (object, shot) => {
      assert.equal(object, target);
      objectiveDamage += shot.damage || 1;
      return true;
    },
    damageRadioControlCenter: (object, shot) => {
      assert.equal(object, target);
      objectiveDamage += shot.damage || 1;
      return true;
    }
  });
  const system = createPlayerProjectileSystem({
    game, ground: GROUND, width: 1280,
    advanceProjectile: advancePlayerProjectile, sweptRect,
    traceWorldImpact: (...args) => collision.traceWorldImpact(...args),
    resolveWorldImpact: impacts.resolveWorldImpact,
    getRailEnemyHits: () => [], classifyEnemyHit: () => null,
    damageEnemy: quiet, detonatePanzerRocket: quiet,
    canRailPenetrateWorldImpact: () => false,
    registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: hits => hits,
    registerRailEnemyHit: () => false,
    addParticles: quiet,
    visualRandom: () => .5
  });
  system.update(.1);
  return { objectiveDamage, rocketDetonations };
}

test('RailCannon and Panzerfaust reach Tesla generators and radio centres behind their own facility shell', () => {
  for (const kind of ['rail', 'panzerRocket']) {
    for (const target of [
      { type: 'tesla_generator', x: 280, y: GROUND, w: 70, h: 112, floorY: GROUND, hp: 8 },
      { type: 'radio_control_center', x: 280, y: 384, w: 124, h: 54, floorY: GROUND, hp: 6 }
    ]) {
      const result = hitObjectiveWithProjectile(target, kind);
      assert.ok(result.objectiveDamage > 0, `${kind} damages ${target.type}`);
      if (kind === 'panzerRocket') assert.equal(result.rocketDetonations, 1);
    }
  }
});

test('Tesla Gun can target generators and radio centres through their own exterior wall', () => {
  for (const target of [
    { type: 'tesla_generator', x: 280, y: GROUND, w: 70, h: 112, floorY: GROUND, hp: 8 },
    { type: 'radio_control_center', x: 280, y: 384, w: 124, h: 54, floorY: GROUND, hp: 6 }
  ]) {
    const { game, collision } = makeFacility(target);
    const targetY = target.type === 'radio_control_center' ? target.y + target.h / 2 : GROUND - target.h * .54;
    game.state = 'playing';
    game.weaponIndex = 6;
    game.weapons = weapons.map(item => ({ ...item }));
    game.keys = {};
    game.mouseAimActive = true;
    game.mouseAim = { x: target.x + target.w / 2, y: targetY };
    game.attackCooldown = 0;
    game.damageCooldown = 0;
    game.muzzleFlashes = [];
    let hit = null;
    const actions = createPlayerActions({
      game, ground: GROUND,
      getPlayerBox: () => ({ x: 0, y: GROUND - 86, w: 42, h: 86 }),
      getBuildingFloorY: () => GROUND,
      getPlayerMuzzlePose: () => ({ pivotX: 50, pivotY: targetY, originX: 50, originY: targetY }),
      segmentBlockedByWorld: (...args) => collision.segmentBlockedByWorld(...args),
      damageTeslaGenerator: object => { hit = object; return true; },
      damageRadioControlCenter: object => { hit = object; return true; },
      randomRange: () => 0, visualRandomRange: () => 0
    });
    actions.shoot();
    assert.equal(hit, target, `Tesla Gun hits ${target.type}`);
  }
});

function makeEnvironmentCollision(obstacle, player, playerBox) {
  const game = { player, obstacles: [obstacle], buildings: [], worldSpeed: 14,
    damageCooldown: 0, secretWallBlocked: false, shake: 0 };
  const hurtCalls = [];
  const system = createEnvironmentCollisionSystem({
    game, ground: GROUND,
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    hurt: (...args) => { hurtCalls.push(args); }, detonateBarrel: quiet,
    addParticles: quiet, tone: quiet
  });
  system.update({ playerBox });
  return { game, hurtCount: hurtCalls.length, hurtCalls };
}

test('solid obstacles damage the player without braking movement, while a clean jump clears a low barrier', () => {
  const ground = makeEnvironmentCollision(
    { type: 'jump_barrier', x: 100, w: 76, h: 62, floorY: GROUND },
    { x: 100, y: GROUND, vx: 7, vy: 0, floorIndex: 0 },
    { x: 100, y: 520, w: 42, h: 70 }
  );
  assert.equal(ground.game.worldSpeed, 14, 'ground obstacles do not slow world scroll');
  assert.equal(ground.game.player.vx, 7, 'ground obstacles preserve player momentum');
  assert.equal(ground.hurtCount, 1, 'a field barrier damages the player on contact');
  assert.deepEqual(ground.hurtCalls, [[1, 'field-barrier']]);
  assert.match(ground.game.notice, /ЭЛЕКТРИЧЕСКИМ ПОЛЕМ/);

  const upper = makeEnvironmentCollision(
    { type: 'low_stone_barricade', x: 100, w: 76, h: 62, floorY: 430 },
    { x: 100, y: 430, vx: 7, vy: 0, floorIndex: 1 },
    { x: 100, y: 360, w: 42, h: 70 }
  );
  assert.equal(upper.game.worldSpeed, 14, 'upper-floor obstacles damage without slowing movement');
  assert.equal(upper.hurtCount, 1, 'solid barricades damage on contact just like field barriers');
  assert.deepEqual(upper.hurtCalls, [[1, 'obstacle-contact']]);

  const jumped = makeEnvironmentCollision(
    { type: 'jump_barrier', x: 100, w: 76, h: 62, floorY: GROUND },
    { x: 100, y: 510, vx: 7, vy: -4, floorIndex: 0 },
    { x: 100, y: 450, w: 42, h: 60 }
  );
  assert.equal(jumped.game.worldSpeed, 14, 'the collision box remains below an airborne player who cleared it');
});


test('obstacle contact policy centralizes damage and allows authored harmless scenery', async () => {
  const { resolveObstacleContactPolicy } = await import('../js/modules/world/obstacle-contact-policy.js');
  assert.deepEqual(resolveObstacleContactPolicy({ type: 'jump_barrier', contactDamage: 2 }),
    { damaging: true, damage: 2, cause: 'field-barrier', barrier: true });
  assert.deepEqual(resolveObstacleContactPolicy({ type: 'low_stone_barricade' }),
    { damaging: true, damage: 1, cause: 'obstacle-contact', barrier: false });
  assert.equal(resolveObstacleContactPolicy({ type: 'decorative_crate', damageOnContact: false }).damaging, false);
});

test('player projectiles pass through open exterior and interior door portals', () => {
  const building = { id: 'open-door-test', x: 100, w: 360, top: 300, floorYs: [GROUND],
    doors: [{ x: 14, floor: 0, outer: true, open: true, width: 64, height: 120 },
      { x: 180, floor: 0, outer: false, open: true, width: 72, height: 120 }],
    lowerDividers: [180], upperDividers: [] };
  const game = { buildings: [building], covers: [], obstacles: [], player: { x: 0, y: GROUND, w: 42, h: 86 } };
  const world = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  assert.equal(world.segmentBlockedByWorld(88, 520, 132, 520, GROUND), false,
    'an open exterior doorway is a projectile portal');
  assert.equal(world.segmentBlockedByWorld(260, 520, 300, 520, GROUND), false,
    'an open interior doorway cuts a gap in its divider');
  building.doors[1].open = false;
  assert.equal(world.segmentBlockedByWorld(260, 520, 300, 520, GROUND), true,
    'closed interior doors continue to block shots');
});

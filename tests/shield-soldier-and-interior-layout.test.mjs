import test from 'node:test';
import assert from 'node:assert/strict';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createEnemyAttackProjectiles } from '../js/modules/enemies/enemy-attack-system.js';
import { createShieldRicochet, isShieldFrontProjectile, isShieldFrontSource, updateShieldFacing } from '../js/modules/enemies/shield-soldier.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { advancePlayerProjectile } from '../js/modules/combat/projectile-system.js';
import { sweptRect } from '../js/modules/utils/geometry.js';
import { classifyEnemyHit, getEnemyHitboxes, getEnemyShieldHitbox, rectanglesIntersect } from '../js/modules/combat/combat-hitboxes.js';
import { getRailEnemyHits, filterRailHitsBeforeImpact, registerRailEnemyHit } from '../js/modules/weapons/rail-cannon.js';
import { createExplosionSystem } from '../js/modules/combat/explosion-system.js';
import { createBuildingBlueprint, validateBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { validateInteriorLayout } from '../js/modules/world/building-interior-layout.js';

const GROUND = 590;

function createProjectileSystemForShield(enemy, projectile, random = () => 0) {
  const game = {
    bullets: [projectile], enemyBullets: [], enemies: [enemy], visualFx: [], score: 0,
    notice: '', player: { x: 10, y: GROUND, w: 42, h: 86, crouch: false }
  };
  const damage = [];
  const system = createPlayerProjectileSystem({
    game, ground: GROUND,
    advanceProjectile: advancePlayerProjectile,
    sweptRect,
    traceWorldImpact: () => null,
    resolveWorldImpact: () => false,
    getRailEnemyHits,
    classifyEnemyHit,
    damageEnemy(target, amount, type) { target.hp -= amount; damage.push({ target, amount, type }); },
    detonatePanzerRocket: () => false,
    canRailPenetrateWorldImpact: () => false,
    registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact,
    registerRailEnemyHit,
    addParticles: () => {},
    random
  });
  return { game, system, damage };
}

test('shield soldier is a registered armoured Wehrmacht archetype with a safe spawn record', () => {
  assert.equal(enemyTypes[12].kind, 'shield');
  assert.equal(enemyTypes[12].hp, 7);
  const game = { enemies: [], buildings: [], distance: 1500 };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => 0.5, rand: (min, max) => (min + max) * 0.5 });
  const enemy = spawner.spawnEnemy(80, 12);
  assert.ok(enemy);
  assert.equal(enemy.type, 12);
  assert.equal(enemy.w, 82);
  assert.equal(enemy.h, 126);
  assert.equal(enemy.shieldVisualScale, 0.8);
  assert.equal(enemy.hp, 7);
  assert.equal(enemy.lookDir, -1);
  assert.equal(enemy.shieldFlash, 0);
});

test('shield waits four full seconds behind the soldier before rotating toward the player', () => {
  const enemy = { type: 12, x: 100, w: 82, lookDir: -1, shieldTurnTimer: 0 };
  updateShieldFacing(enemy, 180, 3.99);
  assert.equal(enemy.lookDir, -1);
  assert.equal(enemy.shieldTurning, false);
  assert.equal(enemy.shieldTurnTimer, 3.99);
  updateShieldFacing(enemy, 180, 0.01);
  assert.equal(enemy.lookDir, -1);
  assert.equal(enemy.shieldTurning, true);
  updateShieldFacing(enemy, 180, 0.21);
  assert.equal(enemy.lookDir, -1, 'rotation is animated rather than instantaneous');
  updateShieldFacing(enemy, 180, 0.22);
  assert.equal(enemy.lookDir, 1);
  assert.equal(enemy.shieldTurning, false);
  assert.equal(isShieldFrontSource(enemy, 180), true);
  assert.equal(isShieldFrontSource(enemy, 80), false);
});

test('front projectile strikes the shield plate beyond the body and ricochets without damage', () => {
  const enemy = { x: 100, y: GROUND, w: 82, h: 126, type: 12, floorY: GROUND, shieldVisualScale: 0.8,
    hp: 7, maxHp: 7, lookDir: -1, dead: false, fireCooldown: 1 };
  const plate = getEnemyShieldHitbox(enemy);
  assert.ok(plate.x < enemy.x, 'the shield extends forward beyond the soldier body');
  assert.equal(rectanglesIntersect({ x: 88, y: 535, w: 8, h: 8 }, plate), true);
  const bullet = { x: 90, y: 540, vx: 12, vy: 0, w: 8, h: 4, life: 1,
    damage: 2, floorY: GROUND, color: '#fff', kind: 'bullet' };
  const { game, system, damage } = createProjectileSystemForShield(enemy, bullet, () => 0);
  system.update(0.1);
  assert.equal(enemy.hp, 7);
  assert.equal(damage.length, 0);
  assert.equal(game.bullets.length, 0);
  assert.equal(game.enemyBullets.length, 1);
  assert.equal(game.enemyBullets[0].type, 'shieldRicochet');
  assert.equal(game.enemyBullets[0].returnedToPlayer, true);
});

test('empowered Scribe reflects front-facing player bullets after returning from Black Sun', () => {
  const boss = { id: 'scribe-reflection-test', storyBossManaged: true, storyBossId: 'chapter1-scribe-boss',
    type: 14, x: 100, y: GROUND, w: 88, h: 166, floorY: GROUND, hp: 30, maxHp: 60,
    dead: false, facingPlayer: true, scribeEmpowered: true, scribeShieldActive: true,
    scribeReflectiveShield: true, shieldFlash: 0 };
  const bullet = { x: 90, y: GROUND - 74, vx: 12, vy: 0, w: 8, h: 4, life: 1,
    damage: 2, floorY: GROUND, color: '#fff', kind: 'bullet' };
  const { game, system, damage } = createProjectileSystemForShield(boss, bullet, () => 0);
  system.update(.1);
  assert.equal(damage.length, 0, 'a frontal bullet is not applied to the empowered boss');
  assert.equal(game.bullets.length, 0);
  assert.equal(game.enemyBullets.length, 1);
  assert.equal(game.enemyBullets[0].type, 'shieldRicochet');
  assert.equal(game.enemyBullets[0].returnedToPlayer, true);
  assert.ok(game.visualFx.some(effect => effect.kind === 'scribeShieldRicochet'));
});

test('a precise frontal headshot damages a shield soldier above its frontal plate', () => {
  const enemy = { x: 100, y: GROUND, w: 82, h: 126, type: 12, floorY: GROUND, shieldVisualScale: 0.8,
    hp: 7, maxHp: 7, lookDir: -1, shieldFacingVisual: -1, runPhase: 0.85, dead: false, fireCooldown: 1 };
  const headZone = getEnemyHitboxes(enemy).head;
  const head = { x: headZone.x + headZone.w * .5 - 4, y: headZone.y + headZone.h * .5 - 2, w: 8, h: 4 };
  assert.equal(classifyEnemyHit(head, enemy), 'head');
  assert.equal(rectanglesIntersect(head, getEnemyShieldHitbox(enemy)), false,
    'the animated exposed head remains above and separate from the animated shield plate');
  const bullet = { x: head.x - 3, y: head.y, vx: 30, vy: 0, w: 8, h: 4, life: 1,
    damage: 2, floorY: GROUND, color: '#fff', kind: 'bullet' };
  const { game, system, damage } = createProjectileSystemForShield(enemy, bullet, () => 0);
  system.update(0.1);
  assert.equal(enemy.hp, 3, 'a precise headshot deals double damage despite frontal shield facing');
  assert.equal(damage.length, 1);
  assert.equal(damage[0].amount, 4);
  assert.match(game.notice, /ГОЛОВУ/);
  assert.equal(game.enemyBullets.length, 0, 'a headshot does not ricochet from the shield');
});

test('a projectile from the soldier back damages it instead of being deflected', () => {
  const enemy = { x: 100, y: GROUND, w: 82, h: 126, type: 12, floorY: GROUND, shieldVisualScale: 0.8,
    hp: 7, maxHp: 7, lookDir: -1, dead: false, fireCooldown: 1 };
  const bullet = { x: 180, y: 540, vx: -12, vy: 0, w: 8, h: 4, life: 1,
    damage: 2, floorY: GROUND, color: '#fff', kind: 'bullet' };
  const { game, system, damage } = createProjectileSystemForShield(enemy, bullet);
  system.update(0.1);
  assert.equal(enemy.hp, 5);
  assert.equal(damage.length, 1);
  assert.equal(damage[0].type, 'bullet');
  assert.equal(game.enemyBullets.length, 0);
});

test('Rail Cannon collides with the extended frontal shield and ricochets', () => {
  const enemy = { x: 100, y: GROUND, w: 82, h: 126, type: 12, floorY: GROUND, shieldVisualScale: 0.8,
    hp: 7, maxHp: 7, lookDir: -1, dead: false };
  const bullet = { x: 90, y: 540, vx: 34, vy: 0, previousX: 90, previousY: 540,
    w: 2, h: 2, kind: 'rail', life: 1, floorY: GROUND,
    railHitEnemies: [], railEnemyHits: 0, railObstaclePenetrations: 0, railPiercedObjects: [] };
  const { game, system, damage } = createProjectileSystemForShield(enemy, bullet, () => 0.1);
  system.update(0.1);
  assert.equal(enemy.hp, 7);
  assert.equal(damage.length, 0);
  assert.equal(game.enemyBullets.length, 1);
  assert.equal(game.enemyBullets[0].type, 'shieldRicochet');
});

test('ricochet has a deliberate return chance and otherwise scatters at an angle', () => {
  const enemy = { type: 12, x: 100, y: GROUND, w: 82, floorY: GROUND, lookDir: -1 };
  const projectile = { vx: 15, vy: 0 };
  const player = { x: 0, y: GROUND, w: 42, crouch: false };
  const returned = createShieldRicochet({ enemy, projectile, x: 115, y: 540, player, random: () => 0.1 });
  assert.equal(returned.returnedToPlayer, true);
  assert.ok(returned.vx < 0, 'return ricochet travels back towards the player');
  const scatteredValues = [0.9, 0.1, 0.2];
  const scattered = createShieldRicochet({ enemy, projectile, x: 115, y: 540, player,
    random: () => scatteredValues.shift() ?? 0.5 });
  assert.equal(scattered.returnedToPlayer, false);
  assert.ok(scattered.vx < 0);
  assert.notEqual(scattered.vy, 0, 'non-returning ricochets are deflected away from the shield at an angle');
});

test('shield shotgun launches a five-pellet spread with a muzzle-effect-ready direction', () => {
  const enemy = { x: 160, y: GROUND, w: 82, type: 12, floorY: GROUND };
  const attack = createEnemyAttackProjectiles(enemy, 25, GROUND, () => 0.5, GROUND - 48);
  assert.equal(attack.dir, -1);
  assert.equal(attack.projectiles.length, 5);
  assert.ok(attack.projectiles.every(projectile => projectile.type === 'shotgunPellet'));
  assert.ok(attack.projectiles.every(projectile => projectile.vx < 0));
  assert.ok(new Set(attack.projectiles.map(projectile => projectile.vy.toFixed(3))).size > 1);
});

test('explosions damage a shield soldier only when they originate behind the shield', () => {
  const enemy = { x: 100, y: GROUND, w: 82, h: 126, type: 12, floorY: GROUND, shieldVisualScale: 0.8, hp: 7, lookDir: -1 };
  const hits = [];
  const blast = createExplosionSystem({ getEnemies: () => [enemy], damageEnemy: (target, amount) => {
    target.hp -= amount; hits.push(amount);
  }, addParticles: () => {} });
  assert.equal(blast.applyBlast({ x: 75, y: 540 }, { radius: 140, floorY: GROUND }).length, 0);
  assert.equal(enemy.hp, 7);
  assert.equal(blast.applyBlast({ x: 230, y: 540 }, { radius: 140, floorY: GROUND }).length, 1);
  assert.ok(enemy.hp < 7);
  assert.equal(hits.length, 1);
});

test('every building archetype creates an interior layout with no overlapping prop anchors', () => {
  for (let type = 0; type <= 5; type += 1) {
    for (const seed of [0.01, 0.27, 0.51, 0.83, 0.99]) {
      const building = createBuildingBlueprint(`${type}-${seed}`, 300, type, GROUND, () => seed);
      const validation = validateBuildingBlueprint(building);
      assert.equal(validation.valid, true, validation.errors.join('; '));
      const layout = validateInteriorLayout(building);
      assert.equal(layout.valid, true, layout.errors.join('; '));
      const mountedLights = new Set(['wall_torch', 'wall_lamp', 'ceiling_lamp', 'industrial_lamp', 'signal_lamp']);
      const entries = [
        ...(building.interiorLayout.windows || []).map(entry => ({ ...entry, kind: 'window' })),
        ...(building.interiorLayout.furniture || []).map(entry => ({ ...entry, kind: 'furniture' })),
        ...(building.interiorLayout.decor || []).map(entry => ({ ...entry, kind: 'decor', decorKind: entry.kind }))
      ];
      for (let left = 0; left < entries.length; left += 1) {
        for (let right = left + 1; right < entries.length; right += 1) {
          if (entries[left].floor !== entries[right].floor) continue;
          const a = entries[left], b = entries[right];
          // Wall/ceiling fixtures occupy the upper wall/ceiling plane, not the
          // floor footprint; their x-projection may overlap a bunk below.
          if (a.kind === 'furniture' && b.kind === 'decor' && mountedLights.has(b.decorKind)) continue;
          if (b.kind === 'furniture' && a.kind === 'decor' && mountedLights.has(a.decorKind)) continue;
          const aw = a.width ?? (a.kind === 'window' ? 58 : 60);
          const bw = b.width ?? (b.kind === 'window' ? 58 : 60);
          assert.ok(a.center + aw / 2 <= b.center - bw / 2 ||
            b.center + bw / 2 <= a.center - aw / 2,
          `building ${type}, ${seed}: ${a.kind} intersects ${b.kind}`);
        }
      }
    }
  }
});

test('Canvas shield soldier renderer composes the armoured sprite and interpolated turn pose', async () => {
  const { createEnemyRenderer } = await import('../js/modules/enemies/rendering/enemy-renderer.js');
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([key, ...args]);
    },
    set() { return true; }
  });
  const enemy = { type: 12, x: 100, y: GROUND, w: 82, h: 101, lookDir: -1,
    shieldFacingVisual: 0.4, shieldFlash: 0.1, shieldShotPhase: 0.5, runPhase: 1, walkBlend: 1 };
  const game = { player: {}, enemies: [enemy], covers: [], obstacles: [], pickups: [], bullets: [],
    enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
    buildings: [], unlocked: [], weapons: [], weaponIndex: 0, gameClock: 0.5, distance: 0,
    score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 0,
    coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes: [] });
  renderer.drawSoldier(enemy);
  assert.ok(calls.some(([name, x, y]) => name === 'scale' && x === 0.4 && y === 1),
    'the sprite follows the interpolated shield-turn angle');
  assert.ok(calls.some(([name]) => name === 'roundRect'), 'the respirator mask is drawn');
  assert.ok(calls.filter(([name]) => name === 'arc').length >= 8, 'the shield rivets and mask details are drawn');
  assert.ok(calls.some(([name]) => name === 'strokeRect'), 'the armoured chest plate is drawn');
});

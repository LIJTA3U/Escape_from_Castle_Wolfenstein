import { createShieldRicochet, isShieldFrontProjectile, SHIELD_SOLDIER_TYPE } from './shield-soldier.js';
import { getEnemyShieldHitbox, rectanglesIntersect } from './combat-hitboxes.js';
import { reportEnemyUnderFire, reportEnemyNearMiss, reportNearbyEnemyFire } from './enemy-perception.js';

function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared)) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/**
 * Player projectile simulation, collision arbitration and enemy-hit resolution.
 * Damage/death/rewards remain delegated to the shared enemy-death transaction;
 * world-object impacts remain delegated to player-projectile-impact-system.
 */
export function createPlayerProjectileSystem({
  game, ground = 590, width = 1280, height = 720,
  advanceProjectile, sweptRect, traceWorldImpact, resolveWorldImpact,
  getRailEnemyHits, classifyEnemyHit, damageEnemy, detonatePanzerRocket,
  canRailPenetrateWorldImpact, registerRailObstaclePenetration,
  filterRailHitsBeforeImpact, registerRailEnemyHit, railDamage = 7,
  addParticles, onHeadshot = () => {}, onShieldRicochet = () => {}, visualRandom = Math.random, random = Math.random
} = {}) {
  const required = {
    advanceProjectile, sweptRect, traceWorldImpact, resolveWorldImpact,
    getRailEnemyHits, classifyEnemyHit, damageEnemy, detonatePanzerRocket,
    canRailPenetrateWorldImpact, registerRailObstaclePenetration,
    filterRailHitsBeforeImpact, registerRailEnemyHit, addParticles
  };
  if (!game || !Array.isArray(game.bullets) || !Array.isArray(game.enemies) ||
      Object.entries(required).some(([, value]) => typeof value !== 'function')) {
    throw new TypeError('PlayerProjectileSystem requires game state and collision/combat dependencies');
  }

  function deflectFromShield(enemy, projectile, x = projectile.x, y = projectile.y) {
    const ricochet = createShieldRicochet({ enemy, projectile, x, y, player: game.player,
      floorY: projectile.floorY ?? enemy.floorY ?? ground, random });
    if (!ricochet) return false;
    game.enemyBullets.push(ricochet);
    projectile.life = 0;
    enemy.shieldFlash = 0.28;
    addParticles(x, y, '#fff0ad', 8);
    addParticles(x, y, '#9ba9a5', 5);
    onShieldRicochet({ enemy, projectile, x, y, returnedToPlayer: ricochet.returnedToPlayer, angle: Math.atan2(ricochet.vy, ricochet.vx) });
    return true;
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('PlayerProjectileSystem dt must be non-negative');
    const bullets = game.bullets;
    const enemies = game.enemies;

    for (const projectile of bullets) {
      const previous = advanceProjectile(projectile, dt);
      const previousX = previous.x, previousY = previous.y;

      if (projectile.kind === 'panzerRocket') {
        projectile.angle = Math.atan2(projectile.vy, projectile.vx);
        projectile.trailTimer = (projectile.trailTimer || 0) - dt;
        if (projectile.trailTimer <= 0) {
          projectile.trailTimer = .026;
          const backX = projectile.x - Math.cos(projectile.angle) * 26;
          const backY = projectile.y - Math.sin(projectile.angle) * 26;
          game.visualFx.push(
            { kind: 'rocketSmoke', x: backX, y: backY,
              vx: -Math.cos(projectile.angle) * .5 + visualRandom(-.35, .35),
              vy: -Math.sin(projectile.angle) * .5 + visualRandom(-.35, .35),
              life: visualRandom(.42, .7), max: .7, radius: visualRandom(5, 10) },
            { kind: 'rocketFlame', x: backX, y: backY,
              vx: -Math.cos(projectile.angle) * .7, vy: -Math.sin(projectile.angle) * .7,
              life: .12, max: .12, radius: visualRandom(5, 9) }
          );
          addParticles(backX, backY, visualRandom(0, 1) < .55 ? '#d1cec4' : '#ed843d', 2);
        }
      }

      const sweptBox = sweptRect(previousX, previousY, projectile.x, projectile.y, projectile.w, projectile.h);
      if (projectile.kind === 'rail') {
        projectile.previousX = previousX;
        projectile.previousY = previousY;
      }
      const railHits = projectile.kind === 'rail'
        ? getRailEnemyHits({ projectile, sweptBox, enemies, classifyEnemyHit, floorY: ground })
        : [];
      let worldHit = traceWorldImpact(previousX, previousY, projectile.x, projectile.y,
        projectile.floorY ?? ground, projectile.w * .5, projectile.h * .5,
        null, projectile.kind === 'rail' ? (projectile.railPiercedObjects || []) : null);
      let blockedByWorld = false;

      while (worldHit) {
        if (projectile.kind === 'rail' && canRailPenetrateWorldImpact(worldHit, projectile) &&
            registerRailObstaclePenetration(projectile, worldHit.object)) {
          addParticles(worldHit.x, worldHit.y, '#a8f3ff', 6);
          game.visualFx.push({ kind: 'railPierce', x: worldHit.x, y: worldHit.y, life: .16, max: .16 });
          worldHit = traceWorldImpact(worldHit.x, worldHit.y, projectile.x, projectile.y,
            projectile.floorY ?? ground, projectile.w * .5, projectile.h * .5,
            null, projectile.railPiercedObjects);
          continue;
        }
        resolveWorldImpact(projectile, worldHit);
        blockedByWorld = true;
        break;
      }

      if (!blockedByWorld && ['bullet', 'rail'].includes(projectile.kind)) {
        const nearMissed = projectile.nearMissedEnemies || (projectile.nearMissedEnemies = new Set());
        for (const enemy of enemies) {
          if (!enemy || enemy.dead || nearMissed.has(enemy)) continue;
          if (Math.abs((enemy.floorY ?? ground) - (projectile.floorY ?? ground)) > 76) continue;
          const headX = enemy.x + enemy.w * .5;
          const headY = enemy.y - enemy.h * .82;
          const bodyY = enemy.y - enemy.h * .52;
          const distance = Math.min(
            pointSegmentDistance(headX, headY, previousX, previousY, projectile.x, projectile.y),
            pointSegmentDistance(headX, bodyY, previousX, previousY, projectile.x, projectile.y)
          );
          if (distance > Math.max(30, enemy.w * .62)) continue;
          nearMissed.add(enemy);
          reportEnemyNearMiss(enemy, game.player, { duration: 3.5, ground });
          reportNearbyEnemyFire(enemies, enemy, game.player, { radius: 300, duration: 3.2, ground });
        }
      }

      if (projectile.kind === 'rail') {
        const hittable = filterRailHitsBeforeImpact(railHits, projectile, blockedByWorld ? worldHit : null);
        for (const hit of hittable) {
          const enemy = hit.enemy;
          if (enemy.type === SHIELD_SOLDIER_TYPE && (hit.hitPart === 'shield' || isShieldFrontProjectile(enemy, projectile.vx, projectile.previousX))) {
            deflectFromShield(enemy, projectile, projectile.x, projectile.y);
            break;
          }
          reportEnemyUnderFire(enemy, game.player, { duration: 5.2, ground });
          reportNearbyEnemyFire(enemies, enemy, game.player, { radius: 460, duration: 4.4, ground });
          damageEnemy(enemy, railDamage, 'rail');
          enemy.hit = .14;
          if (projectile.x < enemy.x + enemy.w * .5) {
            enemy.alerted = true;
            enemy.facingPlayer = true;
            enemy.fireCooldown = Math.min(enemy.fireCooldown, .18);
          }
          registerRailEnemyHit(projectile, enemy);
          addParticles(projectile.x, projectile.y, '#c8f5ff', 8);
          game.visualFx.push({ kind: 'railHit', x: projectile.x, y: projectile.y, life: .2, max: .2 });
          if (projectile.life <= 0) break;
        }
        continue;
      }
      if (blockedByWorld) continue;

      let struck = false;
      for (const enemy of enemies) {
        // The projectile's live swept box is the source of truth for enemy
        // collisions. A player's floorIndex can be stale while jumping off a
        // bonus platform or lift, so floor-only filtering silently discarded
        // otherwise valid hits in the air.
        if (enemy.dead) continue;
        const hitPart = classifyEnemyHit(sweptBox, enemy);
        const shieldSurfaceHit = enemy.type === SHIELD_SOLDIER_TYPE &&
          isShieldFrontProjectile(enemy, projectile.vx, previousX) &&
          rectanglesIntersect(sweptBox, getEnemyShieldHitbox(enemy));
        if (!hitPart && !shieldSurfaceHit) continue;

        if (enemy.type === SHIELD_SOLDIER_TYPE && isShieldFrontProjectile(enemy, projectile.vx, previousX)) {
          deflectFromShield(enemy, projectile, projectile.x, projectile.y);
          struck = true;
          break;
        }
        if (!hitPart) continue;

        if (projectile.kind === 'panzerRocket') {
          detonatePanzerRocket(projectile);
          struck = true;
          break;
        }

        const headshot = hitPart === 'head';
        const shotSide = Math.sign(projectile.x - (enemy.x + enemy.w * .5)) || 1;
        const uberBackstab = enemy.type === 11 && shotSide !== Math.sign(enemy.lookDir || 1);
        const dealt = projectile.damage * (headshot ? 2 : 1) * (uberBackstab ? 2 : 1);
        reportEnemyUnderFire(enemy, game.player, { duration: 4.8, ground });
        reportNearbyEnemyFire(enemies, enemy, game.player, { radius: 460, duration: 4.4, ground });
        damageEnemy(enemy, dealt, 'bullet');
        enemy.hit = .1;

        if (uberBackstab) {
          game.notice = 'УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН';
          game.visualFx.push({ kind: 'uberBackstab', x: projectile.x, y: projectile.y, life: .3, max: .3 });
        }
        if (headshot) {
          game.score += 8;
          game.notice = 'КРИТИЧЕСКОЕ ПОПАДАНИЕ В ГОЛОВУ';
          addParticles(projectile.x, projectile.y, '#ffe1a0', 13);
          game.visualFx.push(
            { kind: 'headshot', x: projectile.x, y: projectile.y, life: .52, max: .52 },
            { kind: 'headshotRing', x: projectile.x, y: projectile.y, life: .28, max: .28 }
          );
          onHeadshot({ projectile, enemy, x: projectile.x, y: projectile.y });
        }
        if (projectile.x < enemy.x + enemy.w * .5) {
          enemy.alerted = true;
          enemy.facingPlayer = true;
          enemy.fireCooldown = Math.min(enemy.fireCooldown, .18);
        }
        if (projectile.thrown) enemy.stun = Math.max(enemy.stun, .3);
        addParticles(projectile.x, projectile.y, projectile.color, 4);
        projectile.life = 0;
        struck = true;
        break;
      }
      if (struck) continue;
    }

    // Compact the active list in-place; projectile collection identity stays stable.
    let write = 0;
    for (let read = 0; read < bullets.length; read += 1) {
      const projectile = bullets[read];
      if (projectile.life > 0 && projectile.x > -80 && projectile.x < width + 80 &&
          projectile.y > -80 && projectile.y < height + 80) {
        bullets[write] = projectile;
        write += 1;
      }
    }
    bullets.length = write;
  }

  return Object.freeze({ update });
}

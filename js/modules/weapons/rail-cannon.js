import { getEnemyShieldHitbox, rectanglesIntersect } from '../combat/combat-hitboxes.js';
import { isShieldFrontProjectile, SHIELD_SOLDIER_TYPE } from '../enemies/shield-soldier.js';

/** Rail Cannon penetration rules shared by the game loop and focused unit tests. */
export const RAIL_CANNON_DAMAGE = 7;
export const RAIL_CANNON_MAX_ENEMIES = 3;
export const RAIL_CANNON_MAX_OBSTACLES = 1;

/** Building geometry (walls/floors/ceilings) and closed doors are never penetrable. */
export function canRailPenetrateWorldImpact(impact, projectile) {
  if (!impact || projectile?.kind !== 'rail') return false;
  if ((projectile.railObstaclePenetrations ?? 0) <= 0 || !impact.object) return false;
  if (impact.kind !== 'cover' && impact.kind !== 'obstacle') return false;
  if (impact.object.type === 'tesla_generator' || impact.object.type === 'radio_control_center' || impact.object.type === 'secret_exit' || impact.object.type === 'exterior_window') return false;
  return !(projectile.railPiercedObjects || []).includes(impact.object);
}

/** Project a world point onto the projectile's forward movement vector. */
export function getRailPathProjection(projectile, x, y) {
  const dx = Number(projectile?.vx) || 0;
  const dy = Number(projectile?.vy) || 0;
  return (x - (Number(projectile?.previousX) || 0)) * dx
    + (y - (Number(projectile?.previousY) || 0)) * dy;
}

/** Keep only enemy intersections reached before a blocking world impact. */
export function filterRailHitsBeforeImpact(hits, projectile, impact) {
  if (!Array.isArray(hits)) return [];
  if (!impact || !Number.isFinite(impact.x) || !Number.isFinite(impact.y)) return hits;
  const impactProjection = getRailPathProjection(projectile, impact.x, impact.y);
  return hits.filter(hit => Number.isFinite(hit.projection) && hit.projection <= impactProjection);
}

/** Return intersected, not-yet-hit enemies in the order the rail slug reaches them. */
export function getRailEnemyHits({
  projectile,
  sweptBox,
  enemies,
  classifyEnemyHit,
  floorY
} = {}) {
  if (projectile?.kind !== 'rail' || !sweptBox || !Array.isArray(enemies)
    || typeof classifyEnemyHit !== 'function') return [];

  const alreadyHit = projectile.railHitEnemies || [];
  const remaining = Math.max(0, RAIL_CANNON_MAX_ENEMIES - (projectile.railEnemyHits || 0));
  if (remaining === 0) return [];

  const dx = Number(projectile.vx) || 0;
  const dy = Number(projectile.vy) || 0;
  return enemies
    // As with ordinary rounds, actual swept geometry decides whether a hit
    // is possible. floorY may describe a temporary platform rather than the
    // enemy's physical level while the player is airborne.
    .filter(enemy => !enemy.dead && !alreadyHit.includes(enemy))
    .map(enemy => {
      const hitPart = classifyEnemyHit(sweptBox, enemy);
      const shieldPart = enemy.type === SHIELD_SOLDIER_TYPE &&
        isShieldFrontProjectile(enemy, dx, projectile.previousX) &&
        rectanglesIntersect(sweptBox, getEnemyShieldHitbox(enemy));
      if (!hitPart && !shieldPart) return null;
      // Use the leading edge of the target, not its center, so a target whose
      // front edge is before a wall is still hit even when its center is behind it.
      const leadingX = dx >= 0 ? enemy.x : enemy.x + enemy.w;
      const enemyTop = enemy.y - enemy.h;
      const leadingY = dy >= 0 ? enemyTop : enemy.y;
      const projection = (leadingX - projectile.previousX) * dx
        + (leadingY - projectile.previousY) * dy;
      return { enemy, hitPart: shieldPart ? 'shield' : hitPart, projection };
    })
    .filter(Boolean)
    .sort((left, right) => left.projection - right.projection)
    .slice(0, remaining);
}

export function registerRailEnemyHit(projectile, enemy) {
  if (!projectile || projectile.kind !== 'rail' || !enemy) return false;
  projectile.railHitEnemies ||= [];
  if (projectile.railHitEnemies.includes(enemy)) return false;
  projectile.railHitEnemies.push(enemy);
  projectile.railEnemyHits = (projectile.railEnemyHits || 0) + 1;
  if (projectile.railEnemyHits >= RAIL_CANNON_MAX_ENEMIES) projectile.life = 0;
  return true;
}

export function registerRailObstaclePenetration(projectile, obstacle) {
  if (!projectile || projectile.kind !== 'rail' || !obstacle
    || (projectile.railObstaclePenetrations ?? 0) <= 0) return false;
  projectile.railPiercedObjects ||= [];
  if (projectile.railPiercedObjects.includes(obstacle)) return false;
  projectile.railPiercedObjects.push(obstacle);
  projectile.railObstaclePenetrations -= 1;
  return true;
}

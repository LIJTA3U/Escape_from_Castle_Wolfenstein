import { isShieldFrontSource } from '../enemies/shield-soldier.js';

/** Pure radial blast target selection; damage and death rewards are delegated to their systems. */
export function collectBlastTargets(enemies, center, {
  radius,
  floorY,
  maxFloorDelta = 68,
  maxDamage = 6,
  minDamage = 1,
  isBlocked = () => false
} = {}) {
  if (!Array.isArray(enemies) || !Number.isFinite(radius) || radius <= 0) return [];
  const blastX = Number(center?.x);
  const blastY = Number(center?.y);
  if (!Number.isFinite(blastX) || !Number.isFinite(blastY)) return [];

  const targets = [];
  for (const enemy of enemies) {
    if (!enemy || enemy.dead || enemy.deathProcessed) continue;
    const enemyFloor = enemy.floorY ?? floorY;
    if (Number.isFinite(floorY) && Number.isFinite(enemyFloor) && Math.abs(enemyFloor - floorY) > maxFloorDelta) continue;
    const x = enemy.x + enemy.w * 0.5;
    const y = enemy.y - enemy.h * 0.48;
    const distance = Math.hypot(x - blastX, y - blastY);
    if (distance > radius || isBlocked(blastX, blastY, x, y, enemy)) continue;
    const falloff = Math.max(0, 1 - distance / radius);
    const damage = Math.max(minDamage, Math.ceil(maxDamage * falloff));
    targets.push({ enemy, x, y, distance, falloff, damage });
  }
  return targets;
}

/**
 * Shared explosion damage resolver. Visual/audio presentation remains with the
 * caller so each weapon keeps its characteristic feedback and balance.
 */
export function createExplosionSystem({ getEnemies, damageEnemy, addParticles }) {
  if (typeof getEnemies !== 'function' || typeof damageEnemy !== 'function' ||
      typeof addParticles !== 'function') {
    throw new TypeError('Explosion system requires enemy, damage and particle callbacks');
  }

  function applyBlast(center, options = {}) {
    const {
      damageType = 'explosion',
      damageForTarget,
      onTarget,
      particleColor = '#e7a75d',
      particleCount = 8,
      ...selection
    } = options;
    const worldBlocked = selection.isBlocked || (() => false);
    const targets = collectBlastTargets(getEnemies(), center, {
      ...selection,
      isBlocked: (ax, ay, bx, by, enemy) => worldBlocked(ax, ay, bx, by, enemy) ||
        isShieldFrontSource(enemy, center.x)
    });
    for (const hit of targets) {
      const amount = typeof damageForTarget === 'function'
        ? damageForTarget(hit)
        : hit.damage;
      if (amount > 0) damageEnemy(hit.enemy, amount, damageType);
      if (typeof onTarget === 'function') onTarget(hit, amount);
      if (particleCount > 0) addParticles(hit.x, hit.y, particleColor, particleCount);
    }
    return targets;
  }

  return Object.freeze({ applyBlast });
}

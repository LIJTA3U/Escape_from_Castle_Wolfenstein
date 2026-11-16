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

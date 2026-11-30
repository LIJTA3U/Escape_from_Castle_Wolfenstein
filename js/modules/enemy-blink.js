/** Resolve Geist's signature rear-side materialization point at a safe distance. */
export function resolveGeistBlinkDestination({
  enemy, player, enemies = [], width = 1280, ground = 590,
  isWorldBlocked = () => false, minimumGap = 260, bounds = null
} = {}) {
  if (!enemy || !player || !Array.isArray(enemies) || typeof isWorldBlocked !== 'function') return null;
  const playerCenter = player.x + (player.w || 0) * 0.5;
  const enemyHalf = (enemy.w || 48) * 0.5;
  const playerHalf = (player.w || 0) * 0.5;
  // Geist intentionally rematerializes behind the direction the player faces.
  const behind = (player.facing || 1) >= 0 ? -1 : 1;
  const center = playerCenter + behind * (playerHalf + enemyHalf + minimumGap);
  const left = Math.max(36 + enemyHalf, Number.isFinite(bounds?.left) ? bounds.left + enemyHalf : 36 + enemyHalf);
  const right = Math.min(width - 36 - enemyHalf, Number.isFinite(bounds?.right) ? bounds.right - enemyHalf : width - 36 - enemyHalf);
  if (center < left || center > right) return null;

  const floorY = enemy.floorY ?? ground;
  const blocked = isWorldBlocked(
    center, floorY - 58, center, floorY - 18,
    floorY, null, null, enemy.w * .27, enemy.h * .34
  );
  if (blocked) return null;

  const occupied = enemies.some(other => other !== enemy && !other.dead &&
    Math.abs((other.floorY ?? ground) - floorY) < 60 &&
    Math.abs((other.x + other.w * .5) - center) < (enemy.w + other.w) * .5 + 18);
  if (occupied) return null;
  return Object.freeze({ x: center - enemyHalf, center, side: behind });
}

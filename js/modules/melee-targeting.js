/** World-aware melee reach policy. A closed doorway is a hard combat barrier. */
export function isMeleeTargetReachable({
  player, enemy, playerFloor, facing = player?.facing ?? 1,
  segmentBlockedByWorld = () => false
} = {}) {
  if (!player || !enemy || enemy.dead || typeof segmentBlockedByWorld !== 'function') return false;
  if (Math.abs((enemy.floorY ?? playerFloor) - playerFloor) >= 55) return false;

  const playerCenter = player.x + player.w * 0.5;
  const enemyCenter = enemy.x + enemy.w * 0.5;
  const direction = facing >= 0 ? 1 : -1;
  const horizontalGap = (enemyCenter - playerCenter) * direction;
  if (horizontalGap < 0 || horizontalGap > 132) return false;

  // Probe chest, shoulder and lower-torso height. Testing only one point lets
  // angled melee rays slip past the visible edge of a closed door.
  const heights = [30, 48, 66];
  return !heights.some(height => segmentBlockedByWorld(
    playerCenter, player.y - height,
    enemyCenter, enemy.y - height,
    playerFloor
  ));
}

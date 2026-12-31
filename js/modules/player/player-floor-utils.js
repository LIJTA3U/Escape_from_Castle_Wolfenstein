import { BUILDING_FLOOR_SPACING } from '../world/building-geometry.js';

/**
 * Resolve the player's logical storey without treating a normal jump as a floor
 * transition. Only an explicit stair/ladder traversal uses the interpolated Y.
 */
export function getPlayerLogicalFloorY(player, ground = 590) {
  if (!player) return ground;
  const traversing = player.climbTargetY != null || !!player.stairBuildingId || !!player.climbBuildingId;
  if (traversing && Number.isFinite(player.y)) return player.y;
  // Bypass routes (notably the raised story bridge) are not building storeys:
  // floorIndex remains zero there, so preserve the authored support surface.
  // Keep it while airborne after a jump until the next real landing is resolved.
  if (Number.isFinite(player.storyRouteFloorY) &&
      (player.bypassRouteId != null || player.verticalPlatformId != null || !player.onGround)) {
    return player.storyRouteFloorY;
  }
  const floorIndex = Number.isFinite(Number(player.floorIndex))
    ? Math.max(0, Math.floor(Number(player.floorIndex))) : 0;
  return ground - floorIndex * BUILDING_FLOOR_SPACING;
}

/** True when an enemy occupies the player's logical floor (or stair transition). */
export function isEnemyOnPlayerFloor(enemy, player, ground = 590, tolerance = 72) {
  if (!enemy || !player) return false;
  const enemyFloorY = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
  return Math.abs(enemyFloorY - getPlayerLogicalFloorY(player, ground)) < tolerance;
}

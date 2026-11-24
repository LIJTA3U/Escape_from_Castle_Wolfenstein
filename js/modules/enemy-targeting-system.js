import { getPlayerLogicalFloorY } from './player-floor-utils.js';
/**
 * Pure targeting facts for enemy decision systems. No world state is mutated.
 */
export function getEnemyTargeting(enemy, playerBox, player, ground = 590, hidden = false, range = 760) {
  if (!enemy || !playerBox || !player) throw new TypeError('enemy targeting requires enemy, player box and player');
  const playerCenterX = playerBox.x + playerBox.w * 0.5;
  const dx = (enemy.x + enemy.w * 0.5) - playerCenterX;
  const enemyFloor = enemy.floorY ?? ground;
  const enemyUpper = enemyFloor < ground - 10;
  const traversing = player.climbTargetY != null || !!player.stairBuildingId || !!player.climbBuildingId;
  // During a ladder/stair transition the discrete floor index is not enough:
  // keep the actor targetable from either adjacent floor while their body is
  // physically within reach of that storey.
  const playerFloorY = getPlayerLogicalFloorY(player, ground);
  const sameLevel = traversing
    ? Math.abs(enemyFloor - playerFloorY) < 112
    : Math.abs(enemyFloor - playerFloorY) < 72;
  const visible = sameLevel && !hidden && Math.abs(dx) < range && Math.abs(dx) > 40;
  return Object.freeze({ playerCenterX, dx, enemyFloor, enemyUpper, sameLevel, hidden: !!hidden, visible });
}

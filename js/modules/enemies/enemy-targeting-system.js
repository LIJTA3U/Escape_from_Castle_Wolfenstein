import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';

const DIRECTIONAL_GUARD_TYPES = new Set([0, 1, 2, 3, 8]);
/**
 * Pure targeting facts for enemy decision systems. No world state is mutated.
 */
export function getEnemyTargeting(enemy, playerBox, player, ground = 590, hidden = false, range = 760, worldBlocked = () => false) {
  if (!enemy || !playerBox || !player) throw new TypeError('enemy targeting requires enemy, player box and player');
  const playerCenterX = playerBox.x + playerBox.w * 0.5;
  const playerCenterY = playerBox.y + playerBox.h * 0.46;
  const enemyEyeY = enemy.y - enemy.h * 0.78;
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
  const inRange = Math.abs(dx) < range && Math.abs(dx) > 40;
  const eyeToTargetBlocked = DIRECTIONAL_GUARD_TYPES.has(enemy.type) && typeof worldBlocked === 'function'
    ? !!worldBlocked(enemy.x + enemy.w * .5, enemyEyeY, playerCenterX, playerCenterY, enemyFloor)
    : false;
  const visible = sameLevel && !hidden && inRange && !eyeToTargetBlocked;
  return Object.freeze({ playerCenterX, playerCenterY, enemyEyeY, dx, enemyFloor, enemyUpper, sameLevel, hidden: !!hidden, visible, eyeToTargetBlocked });
}

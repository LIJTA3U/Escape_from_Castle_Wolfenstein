import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';

/** Off-screen enemy retention so room encounters remain alive while the player explores. */
export function isPlayerInsideEnemyBuilding(enemy, player, playerBox, buildings = [], ground = 590) {
  if (!enemy?.buildingId || !player) return false;
  const building = buildings.find(item => item.id === enemy.buildingId);
  if (!building) return false;
  if (player.stairBuildingId === building.id || player.climbBuildingId === building.id) return true;

  const box = playerBox || { x: player.x || 0, w: player.w || 0 };
  const leftBoundary = building.x - 24;
  const rightBoundary = building.x + building.w + 24;
  // Retain the complete garrison until the player's entire collision body has
  // cleared the facade plus its exterior threshold. Centre-point checks culled
  // guards while the player was still halfway through a window/door.
  return box.x + box.w > leftBoundary && box.x < rightBoundary;
}

/** Returns true when an enemy has remained outside its retention area long enough to cull. */
export function updateEnemyOffscreenLifecycle(enemy, {
  dt = 0, playerInsideHome = false, leftEdge = -72,
  worldGrace = 3.2, buildingGrace = 5.8
} = {}) {
  if (!enemy) return true;
  if (playerInsideHome) {
    enemy.offscreenTime = 0;
    return false;
  }
  if (enemy.x + enemy.w >= leftEdge) {
    enemy.offscreenTime = 0;
    return false;
  }
  enemy.offscreenTime = Math.max(0, Number(enemy.offscreenTime) || 0) + Math.max(0, Number(dt) || 0);
  return enemy.offscreenTime >= (enemy.buildingId ? buildingGrace : worldGrace);
}

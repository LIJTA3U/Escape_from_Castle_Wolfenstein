/** Off-screen enemy retention so room encounters remain alive while the player explores. */
export function isPlayerInsideEnemyBuilding(enemy, player, playerBox, buildings = [], ground = 590) {
  if (!enemy?.buildingId || !player) return false;
  const building = buildings.find(item => item.id === enemy.buildingId);
  if (!building) return false;
  if (player.stairBuildingId === building.id || player.climbBuildingId === building.id) return true;

  const box = playerBox || { x: player.x || 0, w: player.w || 0 };
  const centerX = box.x + box.w * 0.5;
  if (centerX < building.x + 18 || centerX > building.x + building.w - 18) return false;
  const playerFloorY = Number.isFinite(player.climbTargetY) ? player.climbTargetY
    : Number.isFinite(player.y) ? player.y : ground;
  const enemyFloorY = Number.isFinite(enemy.floorY) ? enemy.floorY
    : building.floorYs?.[Math.max(0, Math.min((building.floorYs?.length || 1) - 1, Number.isInteger(enemy.floorIndex) ? enemy.floorIndex : 0))] ?? ground;
  return Math.abs(playerFloorY - enemyFloorY) <= 86;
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

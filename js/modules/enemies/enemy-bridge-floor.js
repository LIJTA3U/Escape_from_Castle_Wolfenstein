import { getBypassRouteSurfaceY } from '../world/building-update-system.js';

/**
 * Story bridge enemies must share the exact ramp/deck floor used by the player.
 * Building occupants and scripted bosses retain their own scene-owned anchors.
 */
export function alignEnemyToStoryBridgeFloor(enemy, obstacles, {
  ground = 590, scroll = 0
} = {}) {
  if (!enemy || enemy.dead || enemy.storyBossManaged === true || enemy.buildingId != null) return false;
  const projectedX = (Number(enemy.x) || 0) + (Number(enemy.w) || 0) * .5 - scroll;
  const routes = Array.isArray(obstacles) ? obstacles : [];
  const route = routes.find(item => item && item.type === 'bypass_route' &&
    item.active !== false && !item.dead && (item.storyBridgeDeck || item.storyAlternateDeck) &&
    projectedX >= item.x - 4 && projectedX <= item.x + item.w + 4);

  if (route) {
    const currentFloor = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    // Do not pull enemies down from unrelated elevated platforms into the river.
    if (!enemy.storyBridgeFloorApplied && Math.abs(currentFloor - ground) > 76) return false;
    const surfaceY = getBypassRouteSurfaceY(route, projectedX, ground).surfaceY;
    const delta = surfaceY - currentFloor;
    if (Number.isFinite(enemy.y)) enemy.y += delta;
    else enemy.y = surfaceY;
    enemy.floorY = surfaceY;
    enemy.floorIndex = 0;
    enemy.storyBridgeFloorApplied = true;
    enemy.storyBridgeRouteId = route.id;
    return Math.abs(delta) > .001;
  }

  if (!enemy.storyBridgeFloorApplied) return false;
  const currentFloor = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
  const delta = ground - currentFloor;
  if (Number.isFinite(enemy.y)) enemy.y += delta;
  else enemy.y = ground;
  enemy.floorY = ground;
  enemy.floorIndex = 0;
  enemy.storyBridgeFloorApplied = false;
  enemy.storyBridgeRouteId = null;
  return Math.abs(delta) > .001;
}

export function alignEnemiesToStoryBridgeFloor(enemies, obstacles, options = {}) {
  let aligned = 0;
  for (const enemy of enemies || []) {
    if (alignEnemyToStoryBridgeFloor(enemy, obstacles, options)) aligned += 1;
  }
  return aligned;
}

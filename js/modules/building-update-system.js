import { BUILDING_FLOOR_SPACING, BUILDING_DOOR_WIDTH } from './building-geometry.js';
/** Building motion, player support and vertical traversal integration for one world step. */
export function createBuildingUpdateSystem({
  game,
  ground = 590,
  width = 1280,
  margin = 16,
  playerBox,
  getBuildingFloorY,
  updateStairTraversal,
  addParticles = () => {},
  onPlatformLand = () => {}
} = {}) {
  if (!game || typeof playerBox !== 'function' || typeof getBuildingFloorY !== 'function' ||
      typeof updateStairTraversal !== 'function') {
    throw new TypeError('Building update system requires game state and traversal/geometry callbacks');
  }

  function update({ dt, scroll, previousPlayerY } = {}) {
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll) || !Number.isFinite(previousPlayerY)) {
      throw new RangeError('Building update requires finite dt, scroll and previousPlayerY');
    }
    const player = game.player;
    const buildings = game.buildings;
    const obstacles = game.obstacles;

    // A moving lift carries a standing player with its top surface. Jumping
    // clears the attachment in PlayerUpdateSystem before this phase executes.
    if (player.verticalPlatformId) {
      const lift = obstacles.find(obstacle => obstacle.id === player.verticalPlatformId &&
        (obstacle.type === 'vertical_platform' || obstacle.type === 'fortress_lift' || obstacle.type === 'clockwork_lift') && !obstacle.dead);
      const overlapsLift = lift && player.x + player.w > lift.x + 7 && player.x < lift.x + lift.w - 7;
      if (overlapsLift) {
        player.y = lift.platformY;
        player.onGround = true;
        player.vy = 0;
        player.floorIndex = Math.max(0, Math.round((ground - lift.platformY) / BUILDING_FLOOR_SPACING));
      } else {
        player.verticalPlatformId = null;
      }
    }

    for (const building of buildings) {
      building.x -= scroll;
      for (const door of building.doors || []) {
        if (door.open || door.floor !== player.floorIndex) continue;
        const doorWidth = door.width ?? BUILDING_DOOR_WIDTH;
        const doorX = building.x + door.x - doorWidth * 0.5;
        const box = playerBox();
        if (doorX < box.x + box.w && doorX + doorWidth > box.x &&
            Math.abs(player.y - (building.floorYs?.[door.floor] ?? getBuildingFloorY(ground, door.floor))) < 52) {
          building.x += scroll;
          game.worldSpeed = 0;
          game.notice = 'ДВЕРЬ ЗАКРЫТА · НАЖМИ E';
        }
      }
    }

    // Keep the player attached to the ladder while climbing; scrolling must not
    // slide the ladder away before the vertical traversal finishes.
    if (player.climbTargetY !== null && player.climbBuildingId) {
      const ladderBuilding = buildings.find(building => building.id === player.climbBuildingId);
      if (ladderBuilding) {
        const maxX = Math.max(margin, width - player.w - margin);
        player.x = Math.max(margin, Math.min(maxX, ladderBuilding.x + ladderBuilding.ladderOffset - player.w * 0.5));
      } else {
        player.y = player.climbTargetY;
        const floors = ladderBuilding?.floorYs || [ground, getBuildingFloorY(ground, 1)];
        player.floorIndex = floors.reduce((best, value, index) => Math.abs(value - player.y) < Math.abs(floors[best] - player.y) ? index : best, 0);
        player.climbTargetY = null;
        player.climbBuildingId = null;
        player.climbStartY = null;
        player.onGround = true;
        player.vy = 0;
      }
    }

    // Elevated service gantries provide a traversable route around searchlights and masts.
    const bypass = obstacles.find(obstacle => obstacle.type === 'bypass_route' &&
      obstacle.x < player.x + player.w && obstacle.x + obstacle.w > player.x);
    if (bypass && !player.stairBuildingId && !( !player.onGround && player.vy < 0 )) {
      if (player.bypassRouteId !== bypass.id) onPlatformLand(bypass);
      const along = player.x + player.w * 0.5 - bypass.x;
      const ramp = 118;
      const span = bypass.w;
      let lift = 1;
      if (along < ramp) {
        const t = Math.max(0, Math.min(1, along / ramp));
        lift = t * t * (3 - 2 * t);
      } else if (along > span - ramp) {
        const t = Math.max(0, Math.min(1, (span - along) / ramp));
        lift = t * t * (3 - 2 * t);
      }
      player.y = ground - lift * (ground - bypass.platformY);
      player.onGround = true;
      player.vy = 0;
      player.floorIndex = lift > 0.45 ? Math.max(1, Math.round((ground - player.y) / BUILDING_FLOOR_SPACING)) : 0;
      player.bypassRouteId = bypass.id;
    } else if (player.bypassRouteId && !bypass) {
      player.y = ground;
      player.onGround = true;
      player.vy = 0;
      player.floorIndex = 0;
      player.bypassRouteId = null;
    }

    updateStairTraversal(dt);

    // A falling player lands on the first crossed floor, otherwise on the road.
    // Ladder traversal owns the player's vertical coordinate until it reaches
    // the target landing. Ordinary floor collision must not snap a descending
    // player back onto the upper slab midway through the climb.
    if (player.climbTargetY === null && !player.stairBuildingId && !player.onGround && player.vy >= 0) {
      let landing = ground;
      let landingPlatformId = null;
      let landingObstacle = null;
      for (const building of buildings) {
        if (player.x + player.w > building.x + 24 && player.x < building.x + building.w - 24) {
          for (const floorY of building.floorYs || []) {
            if (previousPlayerY <= floorY && player.y >= floorY) landing = Math.min(landing, floorY);
          }
        }
      }
      for (const obstacle of obstacles) {
        if ((obstacle.type === 'bonus_platform' || obstacle.type === 'gothic_step' || obstacle.type === 'vertical_platform' || obstacle.type === 'fortress_lift' || obstacle.type === 'clockwork_lift') &&
            player.x + player.w > obstacle.x + 8 && player.x < obstacle.x + obstacle.w - 8 &&
            previousPlayerY <= obstacle.platformY && player.y >= obstacle.platformY &&
            obstacle.platformY < landing) {
          landing = obstacle.platformY;
          landingObstacle = obstacle;
          landingPlatformId = (obstacle.type === 'vertical_platform' || obstacle.type === 'fortress_lift' || obstacle.type === 'clockwork_lift') ? obstacle.id : null;
        }
      }
      if (player.y >= landing) {
        player.y = landing;
        player.vy = 0;
        player.onGround = true;
        player.floorIndex = Math.max(0, Math.round((ground - landing) / BUILDING_FLOOR_SPACING));
        player.verticalPlatformId = landingPlatformId;
        if (landingObstacle) onPlatformLand(landingObstacle);
        addParticles(player.x + 20, player.y - 3, '#c3b58e', 5);
      }
    } else if (player.climbTargetY === null && !player.stairBuildingId && player.onGround && player.y < ground - 10) {
      const supported = buildings.some(building => player.x + player.w > building.x + 24 &&
        player.x < building.x + building.w - 24 && (building.floorYs || []).some(floorY => Math.abs(player.y - floorY) < 3)) ||
        obstacles.some(obstacle => (obstacle.type === 'bonus_platform' || obstacle.type === 'gothic_step' || obstacle.type === 'bypass_route' || obstacle.type === 'vertical_platform' || obstacle.type === 'fortress_lift' || obstacle.type === 'clockwork_lift') &&
          player.x + player.w > obstacle.x + 8 && player.x < obstacle.x + obstacle.w - 8 &&
          Math.abs(player.y - obstacle.platformY) < 3) || player.stairBuildingId !== null ||
        player.bypassRouteId !== null || !!player.verticalPlatformId;
      if (!supported) {
        player.onGround = false;
        player.vy = 0;
      }
    }
  }

  return Object.freeze({ update });
}

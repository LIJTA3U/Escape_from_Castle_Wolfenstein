import { BUILDING_FLOOR_SPACING, BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from './building-geometry.js';
import { findExteriorWindowCrossing } from './exterior-window-system.js';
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

  function update(frame = {}) {
    let { dt, scroll, previousPlayerY } = frame;
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll) || !Number.isFinite(previousPlayerY)) {
      throw new RangeError('Building update requires finite dt, scroll and previousPlayerY');
    }
    const player = game.player;
    const buildings = game.buildings;
    const obstacles = game.obstacles;
    let usedBrokenWindow = null;
    // Keep an explicit reference to whichever portal stopped the player. The
    // same reference is used for exterior entry doors and interior room doors,
    // so E always opens the barrier the player is actually standing against.
    if (game.blockedOuterDoor) {
      const blockedBuilding = buildings.find(item => item.id === game.blockedOuterDoor.buildingId);
      const blockedDoor = blockedBuilding?.doors?.find(door => door.floor === game.blockedOuterDoor.floor &&
        (Number.isFinite(game.blockedOuterDoor.doorX) ? Math.abs(door.x - game.blockedOuterDoor.doorX) < 1
          : Math.abs((blockedBuilding.x + door.x) - game.blockedOuterDoor.worldX) < 1));
      const playerCenter = player.x + player.w * .5;
      if (!blockedBuilding || !blockedDoor || blockedDoor.floor !== player.floorIndex ||
          Math.abs(blockedBuilding.x + blockedDoor.x - playerCenter) > 150) game.blockedOuterDoor = null;
      else if (blockedDoor.open && blockedDoor.outer) {
        game.blockedOuterDoor.opened = true;
        game.blockedOuterDoor.doorX = blockedDoor.x;
        game.blockedOuterDoor.worldX = blockedBuilding.x + blockedDoor.x;
      } else if (blockedDoor.open) {
        game.blockedOuterDoor = null;
      }
    }

    // Resolve a closed-door collision before committing any world scroll. The
    // player, background, buildings and all other actors must share one scroll
    // result; undoing only the building made the rest of the world drift.
    const proposedScroll = scroll;
    if (Math.abs(proposedScroll) > 1e-6) {
      const box = playerBox();
      const playerRight = box.x + box.w;
      const playerBottom = box.y + box.h;
      let blockingDoor = null;
      let blockingDoorDistance = Infinity;
      let blockingWall = null;
      const windowCrossings = new Map();
      for (const building of buildings) {
        if (player.windowExitTransit?.buildingId === building.id) continue;
        let windowFloorIndex = player.floorIndex;
        // Stair traversal can finish a frame before floorIndex is committed.
        // Prefer the actual support Y when it is close to a real storey so the
        // facade window on that floor is not accidentally treated as a wall.
        if (Array.isArray(building.floorYs) && Number.isFinite(player.y) &&
            player.climbTargetY == null && !player.stairBuildingId && !player.climbBuildingId) {
          let nearest = 0, nearestDelta = Infinity;
          for (let index = 0; index < building.floorYs.length; index += 1) {
            const delta = Math.abs(building.floorYs[index] - player.y);
            if (delta < nearestDelta) { nearest = index; nearestDelta = delta; }
          }
          if (nearest > 0 && nearestDelta <= 52) windowFloorIndex = nearest;
        }
        const crossing = findExteriorWindowCrossing({ building, obstacles,
          floorIndex: windowFloorIndex, playerBox: box, scroll: proposedScroll });
        if (crossing) windowCrossings.set(building.id, crossing);
      }
      const overlapWidth = (left, right) =>
        Math.max(0, Math.min(playerRight, right) - Math.max(box.x, left));
      for (const building of buildings) {
        if (player.windowExitTransit?.buildingId === building.id) continue;
        for (const door of building.doors || []) {
          const isOuterDoor = door.outer === true || (door.outer !== false &&
            (door.x < 100 || door.x > building.w - 100));
          if (door.open || door.floor !== player.floorIndex) continue;
          const doorSide = door.x < building.w * .5 ? 'left' : 'right';
          // A window can replace only the exterior facade wall; it never
          // bypasses a closed door between two rooms.
          if (isOuterDoor && windowCrossings.get(building.id)?.side === doorSide) continue;
          const floorY = building.floorYs?.[door.floor] ?? getBuildingFloorY(ground, door.floor);
          if (Math.abs(player.y - floorY) >= 52 || playerBottom < floorY - (door.height ?? 102) ||
              box.y > floorY + 8) continue;
          const doorWidth = (door.width ?? BUILDING_DOOR_WIDTH) + 8;
          const left = building.x + door.x - doorWidth * 0.5;
          const movedLeft = left - proposedScroll;
          const sweptLeft = Math.min(left, movedLeft);
          const sweptRight = Math.max(left + doorWidth, movedLeft + doorWidth);
          const playerCenter = box.x + box.w * 0.5;
          const doorCenter = left + doorWidth * 0.5;
          const doorIsAhead = proposedScroll > 0
            ? doorCenter >= playerCenter - 0.01
            : doorCenter <= playerCenter + 0.01;
          // Test the whole movement segment. Endpoint-only overlap checks can
          // miss a door that crosses the player in one fast frame, or let an
          // already-contacting door slide through once overlap starts shrinking.
          if (doorIsAhead && overlapWidth(sweptLeft, sweptRight) > 0.01) {
            const distance = Math.abs(doorCenter - playerCenter);
            if (distance < blockingDoorDistance) {
              blockingDoor = door;
              blockingDoorDistance = distance;
              game.blockedOuterDoor = { buildingId: building.id, floor: door.floor, doorX: door.x, worldX: doorCenter, opened: false };
            }
          }
        }
      }
      if (!blockingDoor) {
        const bodyTop = box.y;
        const bodyBottom = box.y + box.h;
        for (const building of buildings) {
          if (player.windowExitTransit?.buildingId === building.id) continue;
          const wall = building.geometry?.outerWall ?? 28;
          for (const side of ['left', 'right']) {
            const localX = side === 'left' ? 0 : Math.max(0, building.w - wall);
            const wallLeft = building.x + localX;
            const wallCenter = wallLeft + wall * .5;
            const playerCenter = box.x + box.w * .5;
            const wallAhead = proposedScroll > 0 ? wallCenter >= playerCenter - .01 : wallCenter <= playerCenter + .01;
            const movedLeft = wallLeft - proposedScroll;
            const sweptLeft = Math.min(wallLeft, movedLeft);
            const sweptRight = Math.max(wallLeft + wall, movedLeft + wall);
            if (!wallAhead || overlapWidth(sweptLeft, sweptRight) <= .01) continue;
            // Outer door portals are governed by the door collision above. A wall
            // without a door can only be crossed through a destroyed exterior pane.
            const sideOuterDoor = (building.doors || []).find(door => door.outer &&
              door.floor === player.floorIndex &&
              (side === 'left' ? door.x < building.w * .5 : door.x >= building.w * .5));
            let canUseOpenDoor = false;
            if (sideOuterDoor?.open) {
              const doorFloor = building.floorYs?.[sideOuterDoor.floor] ?? getBuildingFloorY(ground, sideOuterDoor.floor);
              const doorHeight = sideOuterDoor.height ?? BUILDING_DOOR_HEIGHT;
              const doorWidth = sideOuterDoor.width ?? BUILDING_DOOR_WIDTH;
              const doorCenter = building.x + sideOuterDoor.x;
              const oldDoorLeft = doorCenter - doorWidth * .5;
              const nextDoorLeft = oldDoorLeft - proposedScroll;
              const sweptDoorLeft = Math.min(oldDoorLeft, nextDoorLeft);
              const sweptDoorRight = Math.max(oldDoorLeft + doorWidth, nextDoorLeft + doorWidth);
              const verticalFit = bodyTop >= doorFloor - doorHeight - 1 && bodyBottom <= doorFloor + 5;
              // An open door must not make an unrelated window on the same
              // facade passable. Require nearly the whole player box to cross
              // the actual door's swept horizontal opening.
              const horizontalFit = Math.abs(playerCenter - doorCenter) <= doorWidth * .5 + box.w * .5 - 2;
              const isTheOpenedEntryDoor = game.blockedOuterDoor?.opened === true &&
                game.blockedOuterDoor.buildingId === building.id && game.blockedOuterDoor.floor === player.floorIndex &&
                Math.abs(Number(game.blockedOuterDoor.doorX) - sideOuterDoor.x) < 1;
              canUseOpenDoor = verticalFit && (horizontalFit || isTheOpenedEntryDoor);
            }
            if (canUseOpenDoor) {
              continue;
            }
            const windowCrossing = windowCrossings.get(building.id);
            // A destroyed pane creates a body-width passage only when the exact
            // aperture crosses the player on the same storey and the crouched or
            // standing body fits vertically. Intact glass always blocks passage.
            if (windowCrossing?.side === side && windowCrossing.broken) {
              usedBrokenWindow = { buildingId: building.id, side, floorIndex: windowCrossing.floorIndex, direction: Math.sign(proposedScroll) };
              // Keep the portal open for the entire swept crossing, not just
              // the single tick in which the pane centre crosses the player.
              continue;
            }
            const intactPaneCrossing = obstacles.some(pane => {
              if (!pane || pane.type !== 'exterior_window' || pane.buildingId !== building.id || pane.dead ||
                  pane.floorIndex !== player.floorIndex || pane.wallSide !== side) return false;
              const paneCenter = building.x + (Number.isFinite(pane.localX) ? pane.localX : pane.x - building.x) + pane.w * .5;
              const paneNext = paneCenter - proposedScroll;
              const paneLeft = Math.min(paneCenter, paneNext) - pane.w * .5;
              const paneRight = Math.max(paneCenter, paneNext) + pane.w * .5;
              const sweptOverlap = paneRight >= box.x - .5 && paneLeft <= playerRight + .5;
              const verticalOverlap = bodyTop >= pane.y - 8 && bodyBottom <= pane.y + pane.h + 8;
              return sweptOverlap && verticalOverlap;
            });
            blockingWall = { building, side, noWindow: !intactPaneCrossing, door: sideOuterDoor && !sideOuterDoor.open ? sideOuterDoor : null };
            if (blockingWall.door) {
              game.blockedOuterDoor = { buildingId: building.id, floor: blockingWall.door.floor,
                doorX: blockingWall.door.x, worldX: building.x + blockingWall.door.x, opened: !!blockingWall.door.open };
            }
            break;
          }
          if (blockingWall) break;
        }
      }
      if (blockingDoor || blockingWall) {
        scroll = 0;
        frame.scroll = 0;
        game.worldSpeed = 0;
        game.worldOffset -= proposedScroll * 0.075;
        if (proposedScroll > 0) {
          game.distance = Math.max(0, game.distance - proposedScroll * 0.075);
          game.score = Math.max(0, game.score - proposedScroll * 0.11);
        }
        game.notice = blockingDoor || blockingWall?.door ? 'ДВЕРЬ ЗАКРЫТА · НАЖМИ E'
          : blockingWall?.tooShort ? 'ПРОЁМ ОКНА СЛИШКОМ УЗКИЙ ДЛЯ ПРОХОДА'
            : blockingWall?.noWindow ? 'КАМЕННАЯ СТЕНА · НУЖЕН ПРОХОД' : 'ОКНО ЗАКРЫТО · РАЗБЕЙ СТЕКЛО';
      }
    }

    if (usedBrokenWindow) {
      player.lastWindowTraversal = usedBrokenWindow;
      // Moving scenery left means the player travels right; the right facade
      // is therefore an exit. The converse applies to reverse movement.
      const exiting = (usedBrokenWindow.direction > 0 && usedBrokenWindow.side === 'right') ||
        (usedBrokenWindow.direction < 0 && usedBrokenWindow.side === 'left');
      if (exiting) {
        player.windowExitTransit = { buildingId: usedBrokenWindow.buildingId, side: usedBrokenWindow.side, floorIndex: usedBrokenWindow.floorIndex };
        player.onGround = false;
        player.vy = Math.max(0, Number(player.vy) || 0);
        player.verticalPlatformId = null;
        player.bypassRouteId = null;
        player.stairBuildingId = null;
        player.climbTargetY = null;
        player.climbBuildingId = null;
      }
      game.notice = 'ПРОХОД ЧЕРЕЗ РАЗБИТОЕ ОКНО';
    }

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
    }

    if (player.windowExitTransit) {
      const transitBuilding = buildings.find(building => building.id === player.windowExitTransit.buildingId);
      if (!transitBuilding) {
        player.windowExitTransit = null;
        player.floorIndex = 0;
        player.onGround = false;
      } else {
        const side = player.windowExitTransit.side;
        const bodyCleared = side === 'right'
          ? player.x >= transitBuilding.x + transitBuilding.w + 2
          : player.x + player.w <= transitBuilding.x - 2;
        if (bodyCleared) {
          player.windowExitTransit = null;
          player.floorIndex = 0;
          player.onGround = false;
          player.vy = Math.max(0, Number(player.vy) || 0);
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
        if (player.windowExitTransit?.buildingId === building.id) continue;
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
      const supported = buildings.some(building => player.windowExitTransit?.buildingId !== building.id && player.x + player.w > building.x + 24 &&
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

    // End the forced low stance only after the actual floor/platform landing.
    if (player.onGround) player.crouchJump = false;
  }

  return Object.freeze({ update });
}

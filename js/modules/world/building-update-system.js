import { BUILDING_FLOOR_SPACING, BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from './building-geometry.js';
import { findExteriorWindowCrossing } from './exterior-window-system.js';
import { WORLD_PLATFORM_TYPES, isMovingWorldPlatformType } from './world-generation.js';

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const smoothStep = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };

/** Shared bridge/catwalk surface function used by player support and route tests. */
export function getBypassRouteSurfaceY(route, worldX, ground = 590) {
  const platformY = Number.isFinite(route?.platformY) ? route.platformY : ground;
  const ramp = Math.max(1, Number(route?.transitionRampLength) || 118);
  const along = Number(worldX) - (Number(route?.x) || 0);
  const span = Math.max(0, Number(route?.w) || 0);
  let lift = 1;
  if (along < ramp) lift = smoothStep(along / ramp);
  else if (along > span - ramp) lift = smoothStep((span - along) / ramp);
  return { surfaceY: ground + (platformY - ground) * lift, lift };
}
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
    // Ladder/stair interpolation owns vertical position until its landing is
    // committed. An exterior aperture must never steal that ownership.
    const traversalOwnsPlayer = player.climbTargetY != null || !!player.stairBuildingId || !!player.climbBuildingId || !!player.stairTravel;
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
    const box = playerBox();
    const playerRight = box.x + box.w;
    const playerBottom = box.y + box.h;
    const overlapWidth = (left, right) =>
      Math.max(0, Math.min(playerRight, right) - Math.max(box.x, left));
    const resolvePhysicalFloorIndex = building => {
      let best = Number.isInteger(player.floorIndex) ? player.floorIndex : 0;
      if (!Array.isArray(building.floorYs) || !Number.isFinite(player.y) ||
          player.climbTargetY != null || player.stairBuildingId || player.climbBuildingId || player.stairTravel) return best;
      let nearest = best, nearestDelta = Infinity;
      for (let index = 0; index < building.floorYs.length; index += 1) {
        const delta = Math.abs(building.floorYs[index] - player.y);
        if (delta < nearestDelta) { nearest = index; nearestDelta = delta; }
      }
      return nearestDelta <= 76 ? nearest : best;
    };
    // Portal candidates are resolved even in a zero-scroll contact frame. A
    // blocked first attempt used to set worldSpeed=0 and then fail to detect the
    // broken aperture on the following frame, permanently pinning the player.
    const windowCrossings = new Map();
    if (!traversalOwnsPlayer) for (const building of buildings) {
      if (player.windowExitTransit?.buildingId === building.id) continue;
      // Keep each facade portal independent. A crossing found on one side must
      // never mask a second aperture on the opposite side of the same building.
      for (const side of ['left', 'right']) {
        const crossing = findExteriorWindowCrossing({ building, obstacles, side,
          floorIndex: resolvePhysicalFloorIndex(building), playerBox: box, scroll: proposedScroll });
        if (crossing) windowCrossings.set(`${building.id}:${side}`, crossing);
      }
    }
    const hasClosedDoorContact = buildings.some(building => (building.doors || []).some(door => {
      if (door.open || door.floor !== resolvePhysicalFloorIndex(building)) return false;
      const doorFloor = building.floorYs?.[door.floor] ?? getBuildingFloorY(ground, door.floor);
      if (box.y > doorFloor + 8 || playerBottom < doorFloor - (door.height ?? BUILDING_DOOR_HEIGHT) - 14) return false;
      const doorWidth = (door.width ?? BUILDING_DOOR_WIDTH) + 8;
      const doorLeft = building.x + door.x - doorWidth * .5;
      return overlapWidth(doorLeft, doorLeft + doorWidth) > .01;
    }));
    if (Math.abs(proposedScroll) > 1e-6 || windowCrossings.size > 0 || hasClosedDoorContact) {
      let blockingDoor = null;
      let blockingDoorDistance = Infinity;
      let blockingWall = null;
      for (const building of buildings) {
        if (player.windowExitTransit?.buildingId === building.id) continue;
        for (const door of building.doors || []) {
          const isOuterDoor = door.outer === true || (door.outer !== false &&
            (door.x < 100 || door.x > building.w - 100));
          if (door.open || door.floor !== resolvePhysicalFloorIndex(building)) continue;
          const doorSide = door.x < building.w * .5 ? 'left' : 'right';
          // A window can replace only the exterior facade wall; it never
          // bypasses a closed door between two rooms.
          const windowPortal = windowCrossings.get(`${building.id}:${doorSide}`);
          const doorWidthForPortal = door.width ?? BUILDING_DOOR_WIDTH;
          const doorLeftForPortal = door.x - doorWidthForPortal * .5;
          const portalSharesDoorAperture = windowPortal && windowPortal.side === doorSide &&
            windowPortal.passageLocalX + windowPortal.passageWidth >= doorLeftForPortal - 6 &&
            windowPortal.passageLocalX <= doorLeftForPortal + doorWidthForPortal + 6;
          if (isOuterDoor && portalSharesDoorAperture) continue;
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
          const beforeOverlap = overlapWidth(left, left + doorWidth);
          const afterOverlap = overlapWidth(movedLeft, movedLeft + doorWidth);
          const startSide = doorCenter - playerCenter;
          const endSide = startSide - proposedScroll;
          const movingTowardDoor = proposedScroll > 0 ? startSide > 0.01 : startSide < -0.01;
          const crossesPlayerCenter = startSide * endSide <= 0;
          // A closed leaf blocks a new approach and any sweep that increases
          // existing body overlap. Retreating away from a door the player was
          // already touching remains possible; the previous centre-only test
          // missed some of these edge/corner contacts on short frames.
          const enteringDoor = beforeOverlap <= 0.01
            ? movingTowardDoor
            : afterOverlap >= beforeOverlap - 0.01 || crossesPlayerCenter;
          if (enteringDoor && overlapWidth(sweptLeft, sweptRight) > 0.01) {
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
            const movedLeft = wallLeft - proposedScroll;
            const sweptLeft = Math.min(wallLeft, movedLeft);
            const sweptRight = Math.max(wallLeft + wall, movedLeft + wall);
            const windowCrossing = traversalOwnsPlayer ? null : (windowCrossings.get(`${building.id}:${side}`) || (() => {
              const pane = obstacles.find(item => item?.type === 'exterior_window' && item.buildingId === building.id &&
                item.dead && item.floorIndex === resolvePhysicalFloorIndex(building) && item.wallSide === side &&
                box.y >= item.y - 8 && box.y + box.h <= item.y + item.h + 8 &&
                playerRight > item.x - 12 && box.x < item.x + item.w + 12);
              return pane ? { side, broken: true, floorIndex: pane.floorIndex,
                passageLocalX: Number.isFinite(pane.localX) ? pane.localX : pane.x - building.x,
                passageWidth: pane.w } : null;
            })());
            const intendedDirection = Math.sign(proposedScroll) || (Math.sign(player.facing) || 1);
            const sideFacingDirection = side === 'right' ? 1 : -1;
            // With actual world motion, a broken window is bidirectional (the
            // player may enter or leave). On a zero-scroll contact frame, use
            // facing as the intent signal so the player only starts a portal
            // transit when deliberately turning toward the exterior.
            const facingIntoThisFacade = Math.abs(proposedScroll) > 1e-6 || intendedDirection === sideFacingDirection;
            if (windowCrossing?.side === side && windowCrossing.broken && facingIntoThisFacade) {
              usedBrokenWindow = { buildingId: building.id, side,
                floorIndex: windowCrossing.floorIndex, direction: intendedDirection };
              // Bypass the wall before testing its centre direction; at a
              // zero-scroll jamb contact the wall centre may already be behind.
              continue;
            }
            const wallAhead = proposedScroll > 0 ? wallCenter >= playerCenter - .01 : wallCenter <= playerCenter + .01;
            if (!wallAhead || overlapWidth(sweptLeft, sweptRight) <= .01) continue;
            // Outer door portals are governed by the door collision above. A wall
            // without a door can only be crossed through a destroyed exterior pane.
            const physicalFloor = resolvePhysicalFloorIndex(building);
            const sideOuterDoor = (building.doors || []).find(door => {
              const isOuter = door.outer === true || (door.outer !== false &&
                (door.x < 100 || door.x > building.w - 100));
              return isOuter && door.floor === physicalFloor &&
                (side === 'left' ? door.x < building.w * .5 : door.x >= building.w * .5);
            });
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
              const verticalFit = bodyTop >= doorFloor - doorHeight - 14 && bodyBottom <= doorFloor + 12;
              // A doorway is a clearance volume, not a centre-point trigger.
              // Allow the complete 42px player box to overlap its aperture with
              // 10px of jamb tolerance so movement does not stick at the sill.
              const horizontalFit = playerRight >= sweptDoorLeft - 10 && box.x <= sweptDoorRight + 10;
              const isTheOpenedEntryDoor = game.blockedOuterDoor?.opened === true &&
                game.blockedOuterDoor.buildingId === building.id && game.blockedOuterDoor.floor === physicalFloor &&
                Math.abs(Number(game.blockedOuterDoor.doorX) - sideOuterDoor.x) < 1;
              const jambLane = Math.abs(playerCenter - doorCenter) <= doorWidth * .5 + box.w * .5 + 34;
              canUseOpenDoor = verticalFit && (horizontalFit || isTheOpenedEntryDoor || jambLane);
            }
            if (canUseOpenDoor) {
              continue;
            }
            const intactPaneCrossing = obstacles.some(pane => {
              if (!pane || pane.type !== 'exterior_window' || pane.buildingId !== building.id || pane.dead ||
                  pane.floorIndex !== physicalFloor || pane.wallSide !== side) return false;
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

    if (usedBrokenWindow && !traversalOwnsPlayer) {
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
    const playerTraversing = player.climbTargetY != null || !!player.stairBuildingId || !!player.climbBuildingId || !!player.stairTravel;
    if (playerTraversing && player.windowExitTransit) player.windowExitTransit = null;
    if (player.verticalPlatformId && !playerTraversing) {
      const lift = obstacles.find(obstacle => obstacle.id === player.verticalPlatformId &&
        isMovingWorldPlatformType(obstacle.type) && !obstacle.dead);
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

    if (player.windowExitTransit && !playerTraversing) {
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
    const standingOnBuildingFloor = player.onGround && buildings.some(building =>
      player.x + player.w > building.x + 24 && player.x < building.x + building.w - 24 &&
      (building.floorYs || []).some(floorY => Math.abs(player.y - floorY) < 3));
    const routeOverlap = obstacle => obstacle.type === 'bypass_route' && obstacle.active !== false && !obstacle.dead &&
      obstacle.x < player.x + player.w && obstacle.x + obstacle.w > player.x;
    const routeCandidates = playerTraversing || standingOnBuildingFloor || (Number(player.dropThroughTimer) || 0) > 0 ? [] : obstacles.filter(obstacle =>
      routeOverlap(obstacle) && obstacle.storyEvacuationRoute === true);
    let bypass = null;
    if (routeCandidates.length > 1) {
      const prefersUpper = Number(player.y) < ground - 42 || (player.floorIndex || 0) > 0;
      bypass = routeCandidates.find(item => (item.storyRouteLevel === 'upper') === prefersUpper) || routeCandidates[0];
    } else if (routeCandidates.length === 1) bypass = routeCandidates[0];
    if (!bypass && !playerTraversing && !standingOnBuildingFloor) {
      // Story bridge/maintenance decks take priority over generic world routes.
      bypass = obstacles.find(obstacle => routeOverlap(obstacle) && obstacle.storyBridgeDeck) ||
        obstacles.find(obstacle => routeOverlap(obstacle) && obstacle.storyAlternateDeck) ||
        obstacles.find(obstacle => routeOverlap(obstacle) && obstacle.storyEvacuationRoute !== true) || null;
    }
    const riverGap = obstacles.find(item => item?.id === game.storyRiverState?.gapId && !item.dead);
    const inRiverGap = !!riverGap && (player.x + player.w * .5) >= riverGap.x &&
      (player.x + player.w * .5) <= riverGap.x + riverGap.w;
    let supportedByBridge = false;
    if (bypass && !playerTraversing) {
      const route = getBypassRouteSurfaceY(bypass, player.x + player.w * .5, ground);
      const surfaceY = route.surfaceY;
      const sameRoute = player.onGround && player.bypassRouteId === bypass.id && Math.abs(player.y - surfaceY) <= 22;
      const enteringFromBank = player.onGround && Math.abs(player.y - surfaceY) <= 17;
      const landingFromJump = !player.onGround && player.vy >= 0 && previousPlayerY <= surfaceY && player.y >= surfaceY;
      // Rising jumps never attach to a platform. A falling actor lands only
      // after crossing the actual interpolated ramp/deck top, not its bounding box.
      if (sameRoute || enteringFromBank || landingFromJump) {
        if (player.bypassRouteId !== bypass.id) onPlatformLand(bypass);
        if (bypass.storyEvacuationRoute) player.storyEvacRouteId = bypass.storyEvacRouteId;
        player.y = surfaceY;
        player.onGround = true;
        player.vy = 0;
        player.floorIndex = (bypass.storyBridgeDeck || bypass.storyAlternateDeck) ? 0
          : route.lift > 0.45 ? Math.max(1, Math.round((ground - player.y) / BUILDING_FLOOR_SPACING)) : 0;
        player.bypassRouteId = bypass.id;
        player.storyRouteFloorY = surfaceY;
        supportedByBridge = true;
      }
    }
    // The river gap is a real absence of terrain. If no raised route supports
    // the player, remove ground contact so gravity carries them into the water.
    if (inRiverGap && !supportedByBridge && player.onGround && !playerTraversing) {
      player.onGround = false;
      player.vy = Math.max(1.2, Number(player.vy) || 0);
      player.bypassRouteId = null;
      player.verticalPlatformId = null;
    }
    if (!playerTraversing && player.bypassRouteId && !bypass && !inRiverGap) {
      player.y = ground;
      player.onGround = true;
      player.vy = 0;
      player.floorIndex = 0;
      player.bypassRouteId = null;
      player.storyRouteFloorY = ground;
    }

    updateStairTraversal(dt);

    // A falling player lands on the first crossed floor, otherwise on the road.
    // Ladder traversal owns the player's vertical coordinate until it reaches
    // the target landing. Ordinary floor collision must not snap a descending
    // player back onto the upper slab midway through the climb.
    if (player.climbTargetY === null && !player.stairBuildingId && !player.climbBuildingId && !player.stairTravel && !player.onGround && player.vy >= 0) {
      let landing = inRiverGap ? Number.POSITIVE_INFINITY : ground;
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
        if ((Number(player.dropThroughTimer) || 0) <= 0 && obstacle.active !== false && (WORLD_PLATFORM_TYPES.includes(obstacle.type)) &&
            player.x + player.w > obstacle.x + 8 && player.x < obstacle.x + obstacle.w - 8 &&
            previousPlayerY <= obstacle.platformY && player.y >= obstacle.platformY &&
            obstacle.platformY < landing) {
          landing = obstacle.platformY;
          landingObstacle = obstacle;
          landingPlatformId = isMovingWorldPlatformType(obstacle.type) ? obstacle.id : null;
        }
      }
      if (player.y >= landing) {
        player.y = landing;
        player.vy = 0;
        player.onGround = true;
        player.floorIndex = Math.max(0, Math.round((ground - landing) / BUILDING_FLOOR_SPACING));
        player.verticalPlatformId = landingPlatformId;
        player.storyRouteFloorY = landing;
        if (landingObstacle) onPlatformLand(landingObstacle);
        addParticles(player.x + 20, player.y - 3, '#c3b58e', 5);
      }
    } else if (player.climbTargetY === null && !player.stairBuildingId && !player.climbBuildingId && !player.stairTravel && player.onGround && player.y < ground - 10) {
      const supported = buildings.some(building => player.windowExitTransit?.buildingId !== building.id && player.x + player.w > building.x + 24 &&
        player.x < building.x + building.w - 24 && (building.floorYs || []).some(floorY => Math.abs(player.y - floorY) < 3)) ||
        obstacles.some(obstacle => obstacle.active !== false && (WORLD_PLATFORM_TYPES.includes(obstacle.type) || obstacle.type === 'bypass_route') &&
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

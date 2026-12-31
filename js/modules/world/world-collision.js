import { INTERIOR_LIGHT_KIND_SET, getInteriorLightWorldPosition } from './interior-light-fixtures.js';
import { BUILDING_FLOOR_SPACING, BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from './building-geometry.js';
import { WORLD_PLATFORM_TYPES } from './world-generation.js';

const EMPTY_SET = new Set();
const EMPTY_LIST = Object.freeze([]);
const NON_BLOCKING_OBSTACLES = new Set([
  'bypass_route', ...WORLD_PLATFORM_TYPES, 'secret_exit', 'rocket_control_console', 'totenkopf_v2', 'totenkopf_outer_exit',
  'story_river_water', 'story_river_gap', 'story_river_approach_trigger', 'story_bridge_panel',
  'story_outer_wall', 'story_outer_tower', 'story_outer_compound_gate', 'story_alarm_beacon',
  'story_sawmill_workshop', 'story_checkpoint_beacon'
]);

function overlapsBounds(a, b) {
  return a.right >= b.left && a.left <= b.right && a.bottom >= b.top && a.top <= b.bottom;
}

function getObstacleBounds(obstacle, ground) {
  if (obstacle.type === 'overhang') return { left: obstacle.x, right: obstacle.x + obstacle.w, top: ground - 148, bottom: ground - 94 };
  if (obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall' || obstacle.worldY) return { left: obstacle.x, right: obstacle.x + obstacle.w, top: obstacle.y, bottom: obstacle.y + obstacle.h };
  if (Number.isFinite(obstacle.floorY)) return { left: obstacle.x, right: obstacle.x + obstacle.w, top: obstacle.floorY - obstacle.h, bottom: obstacle.floorY };
  return { left: obstacle.x, right: obstacle.x + obstacle.w, top: ground - obstacle.h, bottom: ground };
}

/** World-space line/point collision policy for cover, doors, architecture and obstacles. */
export function createWorldCollisionSystem({ game, ground = 590, pointBlockedByCover } = {}) {
  if (!game || typeof pointBlockedByCover !== 'function') {
    throw new TypeError('world collision requires game state and cover collision policy');
  }

  let objectChecks = 0;
  function pointBlockedByClosedDoor(x, y, floorY, buildings = game.buildings) {
    objectChecks++;
    for (const building of buildings) {
      // Most buildings are irrelevant to a point query; reject them before walking their doors.
      if (x < building.x - BUILDING_DOOR_WIDTH || x > building.x + building.w + BUILDING_DOOR_WIDTH) continue;
      if (y < (building.top ?? ground - 250) - 8 || y > ground + 8) continue;
      for (const door of building.doors || []) {
        if (door.open) continue;
        const doorFloor = building.floorYs?.[door.floor] ?? ground - BUILDING_FLOOR_SPACING * door.floor;
        if (Math.abs(doorFloor - floorY) > 54) continue;
        const doorWidth = door.width ?? BUILDING_DOOR_WIDTH, doorHeight = door.height ?? BUILDING_DOOR_HEIGHT;
        const dx = building.x + door.x - doorWidth * 0.5;
        if (x >= dx && x <= dx + doorWidth && y >= doorFloor - doorHeight && y <= doorFloor + 4) return true;
      }
    }
    return false;
  }

  function segmentBlockedByClosedDoor(x1, y1, x2, y2, floorY) {
    const steps = Math.max(2, Math.ceil(Math.abs(x2 - x1) / 8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (pointBlockedByClosedDoor(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, floorY)) return true;
    }
    return false;
  }

  function pointBlockedByBuildingGeometry(x, y, halfWidth = 0, halfHeight = 0, buildings = game.buildings, windowsByBuilding = null, ignoreExteriorShellId = null) {
    objectChecks++;
    for (const building of buildings) {
      const top = building.top ?? ground - 250, upper = building.floorYs?.[1];
      if (y < top || y > ground || x + halfWidth < building.x - 1 || x - halfWidth > building.x + building.w + 1) continue;
      const ignoreExteriorShell = ignoreExteriorShellId != null && building.id === ignoreExteriorShellId;
      const wall = building.geometry?.outerWall ?? 28;
      // Match the visible horizontal roof slab; projectiles and sight rays cannot pass through it.
      const insideRoofSpan = x + halfWidth >= building.x + 16 && x - halfWidth <= building.x + building.w - 16;
      if (!ignoreExteriorShell && insideRoofSpan && y + halfHeight >= top + 18 && y - halfHeight <= top + 30) return true;
      if (y >= top + 8) {
        const atLeftWall = x + halfWidth >= building.x && x - halfWidth <= building.x + wall;
        const atRightWall = x + halfWidth >= building.x + building.w - wall && x - halfWidth <= building.x + building.w;
        if (atLeftWall || atRightWall) {
          const inOpenOuterDoor = (building.doors || []).some(door => {
            if (!door.open) return false;
            const doorFloor = building.floorYs?.[door.floor] ?? ground - BUILDING_FLOOR_SPACING * door.floor;
            const doorHeight = door.height ?? BUILDING_DOOR_HEIGHT;
            const doorWidth = door.width ?? BUILDING_DOOR_WIDTH;
            // Give the actor collision volume a small jamb allowance. The
            // rendered opening is still unchanged; this only removes the
            // invisible snag when a body touches the door frame at an angle.
            return y >= doorFloor - doorHeight - 14 && y <= doorFloor + 12 &&
              Math.abs(x - (building.x + door.x)) <= doorWidth * .5 + halfWidth + 12;
          });
          const facadeWindows = windowsByBuilding
            ? (windowsByBuilding.get(building.id) || EMPTY_LIST) : (game.obstacles || EMPTY_LIST);
          const inExteriorWindowPortal = facadeWindows.some(windowObject => {
            if (!windowObject || windowObject.type !== 'exterior_window' || windowObject.buildingId !== building.id) return false;
            const sideMatches = windowObject.wallSide === 'left' ? atLeftWall : atRightWall;
            const passageX = windowObject.dead
              ? building.x + (Number(windowObject.passageLocalX) || 0) : windowObject.x;
            const passageWidth = windowObject.dead ? (Number(windowObject.passageWidth) || windowObject.w) : windowObject.w;
            const horizontalOverlap = x + halfWidth >= passageX - 2 &&
              x - halfWidth <= passageX + passageWidth + 2;
            const verticalOverlap = y + halfHeight >= windowObject.y - 2 &&
              y - halfHeight <= windowObject.y + windowObject.h + 2;
            return sideMatches && horizontalOverlap && verticalOverlap;
          }) || (building.brokenExteriorWindows || []).some(opening => {
            const openingX = building.x + (Number.isFinite(opening.passageLocalX)
              ? opening.passageLocalX : (Number(opening.localX) || 0));
            const openingWidth = Number(opening.passageWidth) || opening.w;
            const horizontalOverlap = x + halfWidth >= openingX - 2 && x - halfWidth <= openingX + openingWidth + 2;
            const verticalOverlap = y + halfHeight >= opening.y - 2 && y - halfHeight <= opening.y + opening.h + 2;
            return horizontalOverlap && verticalOverlap;
          });
          if (!ignoreExteriorShell && !inOpenOuterDoor && !inExteriorWindowPortal) return true;
        }
      }
      if (upper != null) {
        for (let floor = 1; floor < (building.floorYs?.length || 2); floor++) {
          const floorY = building.floorYs[floor];
          // Black Sun Keep renders a 13px deck plus a 6px underside; the
          // other multi-storey shells use a 12px deck plus a 5px lintel.
          const sideInset = building.buildingType === 6 ? 18 : 26;
          const slabThickness = building.buildingType === 6 ? 19 : 17;
          const overlapsSlabX = x + halfWidth >= building.x + sideInset
            && x - halfWidth <= building.x + building.w - sideInset;
          const overlapsSlabY = y + halfHeight >= floorY && y - halfHeight <= floorY + slabThickness;
          if (overlapsSlabX && overlapsSlabY) return true;
        }
        for (let floor = 0; floor < (building.floorYs?.length || 2) - 1; floor++) {
          const slabY = building.floorYs[floor + 1];
          for (const local of (floor === 0 ? building.lowerDividers : building.upperDividers) || []) {
            const dividerX = building.x + local;
            const openPortal = (building.doors || []).some(door => door.open && door.floor === floor
              && Math.abs(door.x - local) <= (door.width ?? BUILDING_DOOR_WIDTH) * .5 + halfWidth + 4
              && y >= (building.floorYs?.[door.floor] ?? ground) - (door.height ?? BUILDING_DOOR_HEIGHT) - halfHeight
              && y <= (building.floorYs?.[door.floor] ?? ground) + halfHeight + 4);
            if (!openPortal && Math.abs(x - dividerX) <= 6 + halfWidth && y >= slabY + 17 && y <= building.floorYs[floor] - 96) return true;
          }
        }
      }
    }
    return false;
  }

  function traceWorldImpact(x1, y1, x2, y2, floorY = ground, halfWidth = 0, halfHeight = 0,
    excludeObstacle = null, ignoredObjects = null, ignoreBuildingId = null) {
    const length = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(2, Math.ceil(length / 5));
    const ignored = ignoredObjects instanceof Set ? ignoredObjects
      : Array.isArray(ignoredObjects) && ignoredObjects.length ? new Set(ignoredObjects) : EMPTY_SET;
    // Broad phase once per ray: the old implementation rescanned every cover,
    // obstacle, door and building for every 5px sample along the same segment.
    const queryBounds = {
      left: Math.min(x1, x2) - halfWidth,
      right: Math.max(x1, x2) + halfWidth,
      top: Math.min(y1, y2) - halfHeight,
      bottom: Math.max(y1, y2) + halfHeight
    };
    const activeCovers = [];
    for (const cover of game.covers) {
      if (!cover || cover.blocksProjectiles === false || ignored.has(cover)) continue;
      const bounds = { left: cover.x, right: cover.x + cover.w,
        top: ground - cover.h, bottom: ground };
      if (overlapsBounds(queryBounds, bounds)) activeCovers.push(cover);
    }
    const activeObstacles = [];
    const windowsByBuilding = new Map();
    for (const obstacle of game.obstacles) {
      if (!obstacle || ignored.has(obstacle)) continue;
      if (obstacle.type === 'exterior_window' && obstacle.buildingId != null) {
        const windowBounds = { left: obstacle.x, right: obstacle.x + obstacle.w,
          top: obstacle.y, bottom: obstacle.y + obstacle.h };
        if (overlapsBounds(queryBounds, windowBounds)) {
          let list = windowsByBuilding.get(obstacle.buildingId);
          if (!list) windowsByBuilding.set(obstacle.buildingId, list = []);
          list.push(obstacle);
        }
      }
      if (obstacle === excludeObstacle || obstacle.dead || NON_BLOCKING_OBSTACLES.has(obstacle.type)) continue;
      const bounds = getObstacleBounds(obstacle, ground);
      if (overlapsBounds(queryBounds, bounds)) activeObstacles.push({ obstacle, bounds });
    }
    const activeBuildings = [];
    for (const building of game.buildings) {
      if (queryBounds.right >= building.x - 2 && queryBounds.left <= building.x + building.w + 2
          && queryBounds.bottom >= (building.top ?? ground - 250) && queryBounds.top <= ground) {
        activeBuildings.push(building);
      }
    }
    // Interior fixtures are real projectile targets, but remain non-solid for
    // player movement. Their local anchor follows the owning building/floor.
    for (const building of activeBuildings) {
      for (const fixture of building.interiorLayout?.decor || []) {
        if (!fixture || fixture.broken || !INTERIOR_LIGHT_KIND_SET.has(fixture.kind)) continue;
        const anchor = getInteriorLightWorldPosition(building, fixture, ground);
        if (!anchor) continue;
        const centerY = anchor.y;
        const halfHeight = fixture.kind === 'ceiling_lamp' || fixture.kind === 'chandelier' ? 14
          : fixture.kind === 'candelabra' ? 10 : 17;
        const worldX = anchor.x;
        fixture.type = 'interior_light';
        fixture.buildingId = building.id ?? null;
        fixture.worldX = worldX;
        fixture.worldY = centerY;
        const bounds = { left: worldX - 13, right: worldX + 13, top: centerY - halfHeight, bottom: centerY + halfHeight };
        if (overlapsBounds(queryBounds, bounds)) activeObstacles.push({ obstacle: fixture, bounds });
      }
    }

    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      const left = x - halfWidth, right = x + halfWidth, top = y - halfHeight, bottom = y + halfHeight;
      objectChecks += activeCovers.length + activeObstacles.length + activeBuildings.length;
      const coverBlocked = activeCovers.length > 0 && pointBlockedByCover(x, y, activeCovers,
        { groundY: ground, floorY, halfWidth, halfHeight });
      if (coverBlocked) {
        const cover = activeCovers.find(c => right >= c.x && left <= c.x + c.w
          && bottom >= ground - c.h && top <= ground) || null;
        return { x, y, kind: 'cover', object: cover };
      }
      for (const candidate of activeObstacles) {
        const bounds = candidate.bounds;
        if (right >= bounds.left && left <= bounds.right && bottom >= bounds.top && top <= bounds.bottom) {
          return { x, y, kind: 'obstacle', object: candidate.obstacle };
        }
      }
      if (activeBuildings.length && pointBlockedByClosedDoor(x, y, floorY, activeBuildings)) {
        return { x, y, kind: 'door', object: null };
      }
      if (activeBuildings.length && pointBlockedByBuildingGeometry(x, y, halfWidth, halfHeight, activeBuildings, windowsByBuilding, ignoreBuildingId)) {
        return { x, y, kind: 'building', object: null };
      }
    }
    return null;
  }

  const segmentBlockedByWorld = (x1, y1, x2, y2, floorY, excludeObstacle = null, ignoredObjects = null, halfWidth = 0, halfHeight = 0, ignoreBuildingId = null) =>
    !!traceWorldImpact(x1, y1, x2, y2, floorY, halfWidth, halfHeight, excludeObstacle, ignoredObjects, ignoreBuildingId);

  return Object.freeze({ pointBlockedByClosedDoor, segmentBlockedByClosedDoor,
    pointBlockedByBuildingGeometry, traceWorldImpact, segmentBlockedByWorld,
    getObjectChecks: () => objectChecks, resetObjectChecks: () => { objectChecks = 0; } });
}

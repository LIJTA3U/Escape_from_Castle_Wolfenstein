import { BUILDING_FLOOR_SPACING, BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from './building-geometry.js';
/** World-space line/point collision policy for cover, doors, architecture and obstacles. */
export function createWorldCollisionSystem({ game, ground = 590, pointBlockedByCover } = {}) {
  if (!game || typeof pointBlockedByCover !== 'function') {
    throw new TypeError('world collision requires game state and cover collision policy');
  }

  function pointBlockedByClosedDoor(x, y, floorY) {
    for (const building of game.buildings) {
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

  function pointBlockedByBuildingGeometry(x, y, halfWidth = 0, halfHeight = 0) {
    for (const building of game.buildings) {
      const top = building.top ?? ground - 250, upper = building.floorYs?.[1];
      if (y < top || y > ground) continue;
      const wall = building.geometry?.outerWall ?? 28;
      // Match the visible horizontal roof slab; projectiles and sight rays cannot pass through it.
      const insideRoofSpan = x + halfWidth >= building.x + 16 && x - halfWidth <= building.x + building.w - 16;
      if (insideRoofSpan && y + halfHeight >= top + 18 && y - halfHeight <= top + 30) return true;
      if (y >= top + 8) {
        const atLeftWall = x + halfWidth >= building.x && x - halfWidth <= building.x + wall;
        const atRightWall = x + halfWidth >= building.x + building.w - wall && x - halfWidth <= building.x + building.w;
        if (atLeftWall || atRightWall) {
          const inOpenOuterDoor = (building.doors || []).some(door => door.outer && door.open
            && y >= (building.floorYs?.[door.floor] ?? ground - BUILDING_FLOOR_SPACING * door.floor) - (door.height ?? BUILDING_DOOR_HEIGHT)
            && y <= (building.floorYs?.[door.floor] ?? ground - BUILDING_FLOOR_SPACING * door.floor) + 5
            && Math.abs(x - (building.x + door.x)) <= (door.width ?? BUILDING_DOOR_WIDTH) + 18);
          const inBrokenExteriorWindow = (building.brokenExteriorWindows || []).some(opening => {
            const openingX = building.x + (Number(opening.localX) || 0);
            return x + halfWidth >= openingX && x - halfWidth <= openingX + opening.w
              && y + halfHeight >= opening.y && y - halfHeight <= opening.y + opening.h;
          });
          if (!inOpenOuterDoor && !inBrokenExteriorWindow) return true;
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
            if (Math.abs(x - (building.x + local)) <= 6 && y >= slabY + 17 && y <= building.floorYs[floor] - 96) return true;
          }
        }
      }
    }
    return false;
  }

  function traceWorldImpact(x1, y1, x2, y2, floorY = ground, halfWidth = 0, halfHeight = 0,
    excludeObstacle = null, ignoredObjects = null) {
    const length = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(2, Math.ceil(length / 5));
    const ignored = ignoredObjects instanceof Set ? ignoredObjects : new Set(ignoredObjects || []);
    const activeCovers = ignored.size ? game.covers.filter(cover => !ignored.has(cover)) : game.covers;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      const left = x - halfWidth, right = x + halfWidth, top = y - halfHeight, bottom = y + halfHeight;
      const coverBlocked = pointBlockedByCover(x, y, activeCovers,
        { groundY: ground, floorY, halfWidth, halfHeight });
      if (coverBlocked) {
        return { x, y, kind: 'cover', object: activeCovers.find(c => c.blocksProjectiles !== false
          && right >= c.x && left <= c.x + c.w && bottom >= ground - c.h && top <= ground) || null };
      }
      const obstacle = game.obstacles.find(o => {
        if (o === excludeObstacle || ignored.has(o) || o.dead || ['bypass_route', 'bonus_platform', 'gothic_step', 'vertical_platform', 'fortress_lift', 'clockwork_lift', 'secret_exit'].includes(o.type)) return false;
        const bounds = o.type === 'overhang' ? { x: o.x, y: ground - 148, w: o.w, h: 54 }
          : o.type === 'exterior_window' ? { x: o.x, y: o.y, w: o.w, h: o.h }
            : { x: o.x, y: ground - o.h, w: o.w, h: o.h };
        return right >= bounds.x && left <= bounds.x + bounds.w && bottom >= bounds.y && top <= bounds.y + bounds.h;
      });
      if (obstacle) return { x, y, kind: 'obstacle', object: obstacle };
      if (pointBlockedByClosedDoor(x, y, floorY)) return { x, y, kind: 'door', object: null };
      if (pointBlockedByBuildingGeometry(x, y, halfWidth, halfHeight)) return { x, y, kind: 'building', object: null };
    }
    return null;
  }

  const segmentBlockedByWorld = (x1, y1, x2, y2, floorY, excludeObstacle = null, ignoredObjects = null, halfWidth = 0, halfHeight = 0) =>
    !!traceWorldImpact(x1, y1, x2, y2, floorY, halfWidth, halfHeight, excludeObstacle, ignoredObjects);

  return Object.freeze({ pointBlockedByClosedDoor, segmentBlockedByClosedDoor,
    pointBlockedByBuildingGeometry, traceWorldImpact, segmentBlockedByWorld });
}

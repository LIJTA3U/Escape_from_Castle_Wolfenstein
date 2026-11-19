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
        const doorFloor = door.floor === 0 ? ground : ground - BUILDING_FLOOR_SPACING;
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

  function pointBlockedByBuildingGeometry(x, y) {
    for (const building of game.buildings) {
      const top = building.top ?? ground - 250, upper = building.floorYs?.[1];
      if (y < top || y > ground) continue;
      const wall = building.geometry?.outerWall ?? 28;
      // Match the visible horizontal roof slab; projectiles and sight rays cannot pass through it.
      const insideRoofSpan = x >= building.x + 16 && x <= building.x + building.w - 16;
      if (insideRoofSpan && y >= top + 18 && y <= top + 30) return true;
      if (y >= top + 8) {
        const atLeftWall = x >= building.x && x <= building.x + wall;
        const atRightWall = x >= building.x + building.w - wall && x <= building.x + building.w;
        if (atLeftWall || atRightWall) {
          const inOpenOuterDoor = (building.doors || []).some(door => door.outer && door.open
            && y >= (door.floor === 1 ? (building.floorYs[1] ?? ground) : ground) - (door.height ?? BUILDING_DOOR_HEIGHT)
            && y <= (door.floor === 1 ? (building.floorYs[1] ?? ground) : ground) + 5
            && Math.abs(x - (building.x + door.x)) <= (door.width ?? BUILDING_DOOR_WIDTH) + 18);
          if (!inOpenOuterDoor) return true;
        }
      }
      if (upper != null) {
        if (x >= building.x + 26 && x <= building.x + building.w - 26 && y >= upper && y <= upper + 12) return true;
        for (const local of building.lowerDividers || []) {
          if (Math.abs(x - (building.x + local)) <= 6 && y >= upper + 17 && y <= ground - 96) return true;
        }
        for (const local of building.upperDividers || []) {
          if (Math.abs(x - (building.x + local)) <= 6 && y >= top + 18 && y <= upper - 94) return true;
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
        if (o === excludeObstacle || ignored.has(o) || o.dead || ['bypass_route', 'bonus_platform', 'vertical_platform'].includes(o.type)) return false;
        const bounds = o.type === 'overhang' ? { x: o.x, y: ground - 148, w: o.w, h: 54 }
          : { x: o.x, y: ground - o.h, w: o.w, h: o.h };
        return right >= bounds.x && left <= bounds.x + bounds.w && bottom >= bounds.y && top <= bounds.y + bounds.h;
      });
      if (obstacle) return { x, y, kind: 'obstacle', object: obstacle };
      if (pointBlockedByClosedDoor(x, y, floorY)) return { x, y, kind: 'door', object: null };
      if (pointBlockedByBuildingGeometry(x, y)) return { x, y, kind: 'building', object: null };
    }
    return null;
  }

  const segmentBlockedByWorld = (x1, y1, x2, y2, floorY, excludeObstacle = null) =>
    !!traceWorldImpact(x1, y1, x2, y2, floorY, 0, 0, excludeObstacle);

  return Object.freeze({ pointBlockedByClosedDoor, segmentBlockedByClosedDoor,
    pointBlockedByBuildingGeometry, traceWorldImpact, segmentBlockedByWorld });
}

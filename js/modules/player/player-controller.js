import { interpolateStairFlight } from '../world/stair-geometry.js';

/** Pure player traversal helpers. No DOM, canvas, or game-global dependencies. */
export function createStairTravel(player, building, groundY, duration = 1.05, screenWidth = 1280, margin = 16, direction = 0) {
  if (!player || !building || !Number.isFinite(groundY)) return null;
  const floorYs = Array.isArray(building.floorYs) && building.floorYs.length
    ? building.floorYs : [groundY, groundY - 145];
  const nearestFloor = y => floorYs.reduce((best, value, index) =>
    Math.abs(value - y) < Math.abs(floorYs[best] - y) ? index : best, 0);
  const currentY = Number.isFinite(player.y) ? player.y : groundY;
  const fromFloor = Math.max(0, Math.min(floorYs.length - 1,
    Number.isInteger(player.floorIndex) ? player.floorIndex : nearestFloor(currentY)));
  const step = direction === 0 ? (fromFloor > 0 ? -1 : 1) : Math.sign(direction);
  const toFloor = Math.max(0, Math.min(floorYs.length - 1, fromFloor + step));
  if (toFloor === fromFloor) return null;
  const from = floorYs[fromFloor];
  const to = floorYs[toFloor];
  const maxX = Math.max(margin, (Number(screenWidth) || 1280) - (Number(player.w) || 0) - margin);
  const link = (building.stairLinks || []).find(item =>
    (item.fromFloor === fromFloor && item.toFloor === toFloor) ||
    (item.fromFloor === toFloor && item.toFloor === fromFloor));
  let fromLocalX, toLocalX;
  if (link) {
    fromLocalX = link.fromFloor === fromFloor ? link.fromX : link.toX;
    toLocalX = link.fromFloor === toFloor ? link.fromX : link.toX;
  } else {
    fromLocalX = fromFloor < toFloor ? building.stairStart : building.stairEnd;
    toLocalX = fromFloor < toFloor ? building.stairEnd : building.stairStart;
  }
  const halfWidth = (Number(player.w) || 0) * .5;
  const fromX = Number.isFinite(building.x) && Number.isFinite(fromLocalX)
    ? building.x + fromLocalX - halfWidth : Number(player.x) || margin;
  const toX = Number.isFinite(building.x) && Number.isFinite(toLocalX)
    ? building.x + toLocalX - halfWidth : fromX;
  // Do not clamp a stair route onto the screen: that changes its geometry and
  // can pull the player off the visible treads. Refuse the transition instead.
  if (![fromX, toX].every(Number.isFinite) || fromX < margin || toX < margin ||
      fromX > maxX || toX > maxX) return null;
  return {
    buildingId: building.id, from, to, fromX, toX, fromFloor, toFloor,
    time: 0, duration: Math.max(0.1, Number(duration) || 1.05)
  };
}

/** Advance a stair transition and keep the player on a renderable, finite world position. */
export function advanceStairTraversal(player, building, dt = 0, groundY = 590, screenWidth = 1280, margin = 16) {
  if (!player?.stairBuildingId) return { active: false, completed: false, progress: 0 };
  if (!building) {
    player.stairBuildingId = null;
    player.stairTravel = null;
    player.stairProgress = 0;
    const maxX = Math.max(margin, (Number(screenWidth) || 1280) - (Number(player.w) || 0) - margin);
    player.x = Math.max(margin, Math.min(maxX, Number(player.x) || margin));
    player.y = groundY;
    player.floorIndex = 0;
    player.onGround = true;
    player.vy = 0;
    return { active: false, completed: true, recovered: true, progress: 1 };
  }

  let travel = player.stairTravel;
  if (!travel || travel.buildingId !== building.id) {
    travel = createStairTravel(player, building, groundY, 1.05, screenWidth, margin);
    player.stairTravel = travel;
  }
  if (!travel) return { active: false, completed: false, progress: 0 };

  travel.time = Math.max(0, Number(travel.time) || 0) + Math.max(0, Number(dt) || 0);
  const progress = Math.max(0, Math.min(1, travel.time / travel.duration));
  const point = interpolateStairFlight(travel.fromX, travel.toX, travel.from, travel.to, progress);
  const maxX = Math.max(margin, (Number(screenWidth) || 1280) - (Number(player.w) || 0) - margin);
  const nextX = Number.isFinite(point.x) ? Math.max(margin, Math.min(maxX, point.x)) : margin;
  player.y = Number.isFinite(point.y) ? Math.max(0, Math.min(groundY, point.y)) : groundY;
  player.x = nextX;
  player.floorIndex = progress < 0.5 ? travel.fromFloor : travel.toFloor;
  player.stairProgress = progress;
  player.onGround = true;
  player.vy = 0;

  if (progress >= 1) {
    player.y = travel.to;
    player.floorIndex = travel.toFloor;
    player.stairBuildingId = null;
    player.stairTravel = null;
    player.stairProgress = 0;
    return { active: false, completed: true, progress: 1, floorIndex: player.floorIndex };
  }
  return { active: true, completed: false, progress, floorIndex: player.floorIndex };
}

/** Advance ladder movement without changing its target or the building attachment. */
export function advanceLadderTraversal(player, dt = 0, speed = 260, groundY = 590, screenWidth = 1280, margin = 16, floorYs = null) {
  if (!player || player.climbTargetY == null) return { active: false, completed: false };
  const maxX = Math.max(margin, (Number(screenWidth) || 1280) - (Number(player.w) || 0) - margin);
  player.x = Math.max(margin, Math.min(maxX, Number(player.x) || margin));
  const target = Number(player.climbTargetY);
  if (!Number.isFinite(target)) {
    player.climbTargetY = null;
    player.climbBuildingId = null;
    player.climbStartY = null;
    player.onGround = true;
    player.vy = 0;
    return { active: false, completed: true, recovered: true };
  }
  const current = Number.isFinite(player.y) ? player.y : groundY;
  const step = Math.max(0, Number(dt) || 0) * Math.max(1, Number(speed) || 260);
  const difference = target - current;
  const start = Number.isFinite(player.climbStartY) ? player.climbStartY : current;
  if (!Number.isFinite(player.climbStartY)) player.climbStartY = start;
  if (Math.abs(difference) <= step || step === 0 && Math.abs(difference) < 0.001) {
    player.y = target;
    const floors = Array.isArray(floorYs) && floorYs.length ? floorYs : [groundY, groundY - 145];
    player.floorIndex = floors.reduce((best, value, index) => Math.abs(value - target) < Math.abs(floors[best] - target) ? index : best, 0);
    player.climbTargetY = null;
    player.climbBuildingId = null;
    player.climbStartY = null;
    player.onGround = true;
    player.vy = 0;
    return { active: false, completed: true, floorIndex: player.floorIndex };
  }
  player.y = current + Math.sign(difference) * step;
  const total = target - start;
  const progress = Math.abs(total) < 0.001 ? 1 : Math.abs(player.y - start) / Math.abs(total);
  const floors = Array.isArray(floorYs) && floorYs.length ? floorYs : [groundY, groundY - 145];
  const nearest = y => floors.reduce((best, value, index) => Math.abs(value - y) < Math.abs(floors[best] - y) ? index : best, 0);
  const startFloor = nearest(start);
  const targetFloor = nearest(target);
  player.floorIndex = progress < .5 ? startFloor : targetFloor;
  player.onGround = false;
  player.vy = 0;
  return { active: true, completed: false, floorIndex: player.floorIndex };
}

/** The renderer always receives a finite pose, including while crossing floors. */
export function getPlayerRenderPose(player, groundY = 590) {
  if (!player) return { x: 0, y: groundY, visible: false, traversing: false };
  const x = Number(player.x) + (Number(player.peekState?.offsetX) || 0);
  const y = Number(player.y);
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? Math.max(0, Math.min(groundY, y)) : groundY,
    visible: player.visible !== false && player.alive !== false,
    traversing: !!player.stairBuildingId || !!player.stairTravel || !!player.climbBuildingId || player.climbTargetY != null,
    floorIndex: Number.isInteger(player.floorIndex) ? Math.max(0, player.floorIndex) : 0
  };
}

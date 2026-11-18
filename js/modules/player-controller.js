/** Pure player traversal helpers. No DOM, canvas, or game-global dependencies. */
export function createStairTravel(player, building, groundY, duration = 1.05) {
  if (!player || !building || !Number.isFinite(groundY)) return null;
  const upperY = Number(building.floorYs?.[1]);
  if (!Number.isFinite(upperY)) return null;
  const currentY = Number.isFinite(player.y) ? player.y : (player.floorIndex === 1 ? upperY : groundY);
  const fromUpper = player.floorIndex === 1 || currentY < groundY - 55;
  const from = Math.max(0, Math.min(groundY, currentY));
  const to = fromUpper ? groundY : upperY;
  const fromX = Number.isFinite(player.x) ? player.x : building.x;
  const stairEdge = fromUpper ? building.stairStart : building.stairEnd;
  const toX = Number.isFinite(building.x) && Number.isFinite(stairEdge)
    ? building.x + stairEdge - (Number(player.w) || 0) * 0.5
    : fromX;
  return {
    buildingId: building.id,
    from,
    to,
    fromX,
    toX,
    fromFloor: fromUpper ? 1 : 0,
    toFloor: fromUpper ? 0 : 1,
    time: 0,
    duration: Math.max(0.1, Number(duration) || 1.05)
  };
}

/** Advance a stair transition and keep the player on a renderable, finite world position. */
export function advanceStairTraversal(player, building, dt = 0, groundY = 590) {
  if (!player?.stairBuildingId) return { active: false, completed: false, progress: 0 };
  if (!building) {
    player.stairBuildingId = null;
    player.stairTravel = null;
    player.stairProgress = 0;
    player.y = groundY;
    player.floorIndex = 0;
    player.onGround = true;
    player.vy = 0;
    return { active: false, completed: true, recovered: true, progress: 1 };
  }

  let travel = player.stairTravel;
  if (!travel || travel.buildingId !== building.id) {
    travel = createStairTravel(player, building, groundY);
    player.stairTravel = travel;
  }
  if (!travel) return { active: false, completed: false, progress: 0 };

  travel.time = Math.max(0, Number(travel.time) || 0) + Math.max(0, Number(dt) || 0);
  const progress = Math.max(0, Math.min(1, travel.time / travel.duration));
  const eased = progress * progress * (3 - 2 * progress);
  const nextY = travel.from + (travel.to - travel.from) * eased;
  const nextX = Number.isFinite(travel.fromX) && Number.isFinite(travel.toX)
    ? travel.fromX + (travel.toX - travel.fromX) * eased
    : player.x;
  player.y = Number.isFinite(nextY) ? Math.max(0, Math.min(groundY, nextY)) : groundY;
  if (Number.isFinite(nextX)) player.x = nextX;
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
export function advanceLadderTraversal(player, dt = 0, speed = 260, groundY = 590) {
  if (!player || player.climbTargetY == null) return { active: false, completed: false };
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
    player.floorIndex = target < groundY - 10 ? 1 : 0;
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
  const startFloor = start < groundY - 10 ? 1 : 0;
  const targetFloor = target < groundY - 10 ? 1 : 0;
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
    traversing: !!player.stairBuildingId || player.climbTargetY != null,
    floorIndex: player.floorIndex === 1 ? 1 : 0
  };
}

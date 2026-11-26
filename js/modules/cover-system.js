/** Cover geometry and concealment helpers. All coordinates use world-space pixels. */
export function getCoverBounds(cover, groundY = 590) {
  if (!cover) return null;
  const x = Number(cover.x), width = Number(cover.w), height = Number(cover.h);
  if (![x, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  return { x, y: groundY - height, w: width, h: height, right: x + width, bottom: groundY };
}

export function pointBlockedByCover(x, y, covers, {
  groundY = 590,
  floorY = groundY,
  halfWidth = 0,
  halfHeight = 0
} = {}) {
  if (!Array.isArray(covers) || Math.abs(Number(floorY) - groundY) > 58) return false;
  const left = Number(x) - Math.max(0, Number(halfWidth) || 0);
  const right = Number(x) + Math.max(0, Number(halfWidth) || 0);
  const top = Number(y) - Math.max(0, Number(halfHeight) || 0);
  const bottom = Number(y) + Math.max(0, Number(halfHeight) || 0);
  return covers.some(cover => {
    if (cover?.blocksProjectiles === false) return false;
    const bounds = getCoverBounds(cover, groundY);
    return bounds && right >= bounds.x && left <= bounds.right && bottom >= bounds.y && top <= bounds.bottom;
  });
}

export function segmentBlockedByCover(x1, y1, x2, y2, covers, {
  groundY = 590,
  floorY = groundY,
  halfWidth = 0,
  halfHeight = 0,
  stepSize = 5
} = {}) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(length / Math.max(1, stepSize)));
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    if (pointBlockedByCover(
      x1 + (x2 - x1) * t,
      y1 + (y2 - y1) * t,
      covers,
      { groundY, floorY, halfWidth, halfHeight }
    )) return true;
  }
  return false;
}

export function rectBlockedByCover(rect, covers, { groundY = 590, floorY = groundY } = {}) {
  if (!rect || !Array.isArray(covers) || Math.abs(Number(floorY) - groundY) > 58) return false;
  return covers.some(cover => {
    if (cover?.blocksProjectiles === false) return false;
    const bounds = getCoverBounds(cover, groundY);
    return bounds && rect.x < bounds.right && rect.x + rect.w > bounds.x
      && rect.y < bounds.bottom && rect.y + rect.h > bounds.y;
  });
}

export function findPlayerCover(player, covers) {
  if (!player || !Array.isArray(covers)) return null;
  const center = player.x + player.w * 0.5;
  return covers.find(cover => center >= cover.x - 16 && center <= cover.x + cover.w + 16) ?? null;
}

export function getPeekState(player, covers, requested = false) {
  const cover = findPlayerCover(player, covers);
  if (!cover || !player.crouch || !requested) {
    return { cover, active: false, side: 0, offsetX: 0, exposed: false, muzzleClearance: 0 };
  }
  const side = player.facing < 0 ? -1 : 1;
  const center = player.x + player.w * 0.5;
  const bodyClearance = Math.max(8, player.w * 0.24);
  const desired = side > 0
    ? cover.x + cover.w + bodyClearance - center
    : cover.x - bodyClearance - center;
  const limit = Math.min(92, Math.max(48, cover.w * 0.72));
  const offsetX = side > 0
    ? Math.max(0, Math.min(limit, desired))
    : Math.min(0, Math.max(-limit, desired));
  return {
    cover,
    active: true,
    side,
    offsetX,
    exposed: Math.abs(offsetX) > 0 || (side > 0 ? center >= cover.x + cover.w : center <= cover.x),
    muzzleClearance: Math.max(0, Math.abs(offsetX) + player.w * 0.5)
  };
}


/** Prevent peeking while an enemy is actively sidestepping the same cover lane. */
export function isCoverFlankLocked(player, enemies = [], covers = []) {
  const cover = findPlayerCover(player, covers);
  if (!cover || !Array.isArray(enemies)) return false;
  const playerCenter = player.x + player.w * 0.5;
  return enemies.some(enemy => {
    const plan = enemy?.flankPlan;
    if (!plan?.active || plan.cover !== cover || ['approach', 'recover'].includes(plan.phase)) return false;
    const left = Math.min(plan.sourceCenter, plan.targetCenter) - enemy.w * 0.5;
    const right = Math.max(plan.sourceCenter, plan.targetCenter) + enemy.w * 0.5;
    return playerCenter >= left - 12 && playerCenter <= right + 12;
  });
}

export function isCoveredFromEnemy(player, covers, enemyX, { peeking = false, groundY = 590, ignoreCover = null } = {}) {
  if (!player || !Array.isArray(covers) || peeking) return false;
  const center = player.x + player.w * 0.5;
  const target = Number(enemyX);
  if (!Number.isFinite(target)) return false;
  return covers.some(cover => {
    if (cover === ignoreCover) return false;
    const bounds = getCoverBounds(cover, groundY);
    if (!bounds) return false;
    const containsPlayer = center >= bounds.x - 8 && center <= bounds.right + 8;
    const between = target > center
      ? bounds.x < target && bounds.right > center
      : bounds.x < center && bounds.right > target;
    if (!containsPlayer || !between) return false;
    return cover.blocksSight !== false && (!!cover.high || (!!player.crouch && (cover.bush || cover.h >= 42)));
  });
}

/** Keep ground-based enemies outside solid field cover so they cannot walk through it. */
export function resolveActorCoverCollision(actor, covers, {
  groundY = 590,
  playerCenterX = null,
  floorTolerance = 58,
  padding = 2
} = {}) {
  if (!actor || actor.dead || actor.buildingId || actor.type === 10 || !Array.isArray(covers)) return false;
  const floorY = Number(actor.floorY ?? actor.y ?? groundY);
  if (!Number.isFinite(floorY) || Math.abs(floorY - groundY) > floorTolerance) return false;
  const width = Math.max(1, Number(actor.w) || 1);
  let collided = false;
  for (const cover of covers) {
    if (cover?.blocksActors === false) continue;
    const bounds = getCoverBounds(cover, groundY);
    if (!bounds || actor.x >= bounds.right || actor.x + width <= bounds.x) continue;
    // A grounded side-step may pass only the explicitly selected barrier while
    // crossing the foreground lane. Vertical position stays on the floor plane.
    const plan = actor.flankPlan;
    const passingInForegroundLane = plan?.active
      && (plan.phase === 'cross' || plan.phase === 'return')
      && plan.passThroughCover === cover
      && (actor.flankDepthOffset || 0) > 0;
    const escapingSelectedCover = plan?.active && plan.phase === 'approach'
      && plan.passThroughCover === cover
      && (plan.fromRight ? plan.sourceCenter > actor.x + width * .5 : plan.sourceCenter < actor.x + width * .5);
    if (passingInForegroundLane || escapingSelectedCover) continue;
    const center = actor.x + width * 0.5;
    let side = center < bounds.x + bounds.w * 0.5 ? -1 : 1;
    if (Math.abs(center - (bounds.x + bounds.w * 0.5)) < 0.001 && Number.isFinite(playerCenterX)) {
      side = playerCenterX < center ? 1 : -1;
    }
    actor.x = side < 0 ? bounds.x - width - padding : bounds.right + padding;
    collided = true;
  }
  return collided;
}

export function getPlayerCombatBox(player, peekState = { active: false, offsetX: 0 }) {
  const peeking = !!peekState.active;
  const height = player.crouch ? (peeking ? 66 : 44) : player.h;
  const offsetX = peeking ? peekState.offsetX : 0;
  return {
    x: player.x + offsetX,
    y: player.y - height,
    w: player.w,
    h: height
  };
}

/** A projectile origin is usable only if it is not embedded inside opaque cover. */
export function isMuzzleOutsideCover(origin, covers, groundY = 590, margin = 1) {
  if (!origin || !Array.isArray(covers)) return false;
  return !covers.some(cover => {
    if (cover?.blocksProjectiles === false) return false;
    const bounds = getCoverBounds(cover, groundY);
    return bounds && origin.x >= bounds.x - margin && origin.x <= bounds.right + margin
      && origin.y >= bounds.y - margin && origin.y <= bounds.bottom + margin;
  });
}

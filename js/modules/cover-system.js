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


/** Flanking is an enemy navigation action and must never freeze player input.
 * Real collision checks are handled by the player/enemy and actor/cover solvers. */
export function isCoverFlankLocked() { return false; }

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
  padding = 2,
  isPositionOccupied = () => false
} = {}) {
  if (!actor || actor.dead || actor.buildingId || actor.type === 7 || actor.type === 5 || actor.type === 6 || actor.type === 10 || !Array.isArray(covers)) return false;
  const floorY = Number(actor.floorY ?? actor.y ?? groundY);
  if (!Number.isFinite(floorY) || Math.abs(floorY - groundY) > floorTolerance) return false;
  const width = Math.max(1, Number(actor.w) || 1);
  const actorBottom = Number.isFinite(actor.y) ? actor.y : floorY;
  const actorTop = actorBottom - (Number(actor.h) || 70);
  let collided = false;
  for (const cover of covers) {
    if (cover?.blocksActors === false) continue;
    const bounds = getCoverBounds(cover, groundY);
    // A jumping canine can clear low field cover. Horizontal overlap alone is
    // not enough to push it back to the floor while its body is above the
    // obstacle's top surface.
    if (bounds && (actorBottom <= bounds.y + 1 || actorTop >= bounds.bottom - 1)) continue;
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
    const coverCenter = bounds.x + bounds.w * 0.5;
    let preferred = center < coverCenter ? -1 : 1;
    if (Math.abs(center - coverCenter) < 0.001 && Number.isFinite(playerCenterX)) preferred = playerCenterX < center ? 1 : -1;
    const candidates = [
      preferred < 0 ? bounds.x - width - padding : bounds.right + padding,
      preferred < 0 ? bounds.right + padding : bounds.x - width - padding
    ];
    // Never push an enemy through another enemy or the player. If both immediate
    // exits are occupied, search farther along the cover edge instead of leaving
    // the actor embedded in the obstacle.
    let safeX = candidates.find(candidate => {
      const actorBox = { x: candidate, y: floorY - (Number(actor.h) || 70), w: width, h: Number(actor.h) || 70 };
      if (isPositionOccupied(actorBox, actor)) return false;
      return !covers.some(other => {
        if (!other || other === cover || other.blocksActors === false) return false;
        const otherBounds = getCoverBounds(other, groundY);
        return otherBounds && actorBox.x < otherBounds.right && actorBox.x + width > otherBounds.x;
      });
    });
    if (!Number.isFinite(safeX)) {
      for (let distance = 18; distance <= 480 && !Number.isFinite(safeX); distance += 18) {
        for (const direction of [preferred, -preferred]) {
          const candidate = direction < 0 ? bounds.x - width - padding - distance : bounds.right + padding + distance;
          const actorBox = { x: candidate, y: floorY - (Number(actor.h) || 70), w: width, h: Number(actor.h) || 70 };
          if (isPositionOccupied(actorBox, actor)) continue;
          if (covers.some(other => { if (!other || other === cover || other.blocksActors === false) return false; const b=getCoverBounds(other,groundY); return b && actorBox.x < b.right && actorBox.x+width > b.x; })) continue;
          safeX = candidate; break;
        }
      }
    }
    if (Number.isFinite(safeX)) { actor.x = safeX; collided = true; }
  }
  return collided;
}


/**
 * Resolve a ground-level enemy/player overlap without constraining player input.
 * Returns true when contact occurred (so the caller can still apply contact damage),
 * while moving the enemy to the nearest free side whenever a legal position exists.
 */
export function resolveEnemyPlayerContact(enemy, playerBox, {
  covers = [], enemies = [], groundY = 590, padding = 8, maxSearch = 480, movable = true, isPositionOccupied = null
} = {}) {
  if (!enemy || enemy.dead || !playerBox || ![enemy.x, enemy.w, enemy.h, playerBox.x,
    playerBox.y, playerBox.w, playerBox.h].every(Number.isFinite)) return false;
  const floorY = Number(enemy.floorY ?? enemy.y ?? groundY);
  if (!Number.isFinite(floorY) || Math.abs(floorY - groundY) > 58) return false;
  const height = Math.max(1, Number(enemy.h) || 1);
  const width = Math.max(1, Number(enemy.w) || 1);
  const current = { x: enemy.x, y: floorY - height, w: width, h: height };
  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x
    && a.y < b.y + b.h && a.y + a.h > b.y;
  if (!overlaps(current, playerBox)) return false;
  // Fixed gun emplacements may hurt the player on contact, but the player
  // collision solver must never translate their world-space anchor.
  if (!movable) return true;

  const playerCenter = playerBox.x + playerBox.w * .5;
  const enemyCenter = enemy.x + width * .5;
  const preferred = enemyCenter <= playerCenter ? -1 : 1;
  const isFree = x => {
    const box = { ...current, x };
    if (overlaps(box, playerBox)) return false;
    if (typeof isPositionOccupied === 'function') {
      if (isPositionOccupied(box, enemy)) return false;
    } else if ((Array.isArray(enemies) ? enemies : []).some(other => other && other !== enemy && !other.dead
      && Math.abs(Number(other.floorY ?? other.y ?? groundY) - floorY) < 44
      && overlaps(box, { x: other.x, y: (Number(other.floorY ?? other.y ?? groundY) - (Number(other.h) || 1)),
        w: Number(other.w) || 1, h: Number(other.h) || 1 }))) return false;
    if ((Array.isArray(covers) ? covers : []).some(cover => cover?.blocksActors !== false
      && overlaps(box, getCoverBounds(cover, groundY) || { x: Infinity, y: Infinity, w: 0, h: 0 }))) return false;
    return true;
  };

  const candidates = [
    playerBox.x - width - padding,
    playerBox.x + playerBox.w + padding
  ].sort((a, b) => Math.abs(a - enemy.x) - Math.abs(b - enemy.x));
  let safeX = candidates.find(isFree);
  for (let distance = 16; !Number.isFinite(safeX) && distance <= maxSearch; distance += 16) {
    for (const direction of [preferred, -preferred]) {
      const candidate = direction < 0
        ? playerBox.x - width - padding - distance
        : playerBox.x + playerBox.w + padding + distance;
      if (isFree(candidate)) { safeX = candidate; break; }
    }
  }
  if (Number.isFinite(safeX)) {
    enemy.x = safeX;
    enemy.contactSeparationCooldown = .12;
  } else if (enemy.flankPlan?.active) {
    // Do not keep retrying a route through an occupied lane indefinitely.
    enemy.flankPlan.active = false;
    enemy.flankPlan.phase = 'recover';
    enemy.flankPlan.passThroughCover = null;
    enemy.flankPlan.recoverTimer = .35;
  }
  return true;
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

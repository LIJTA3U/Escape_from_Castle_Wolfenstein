import { getCoverBounds, findPlayerCover, isCoveredFromEnemy } from './cover-system.js';

/** Ground infantry and Hunters may bypass field cover; dogs, SS squad tactics and other specialist movement stay untouched. */
export const FLANK_ELIGIBLE_TYPES = Object.freeze([0, 1, 2, 3, 4, 12]);
export const FLANK_MAX_VAULT_HEIGHT = 96;
const APPROACH_SPEED = 92;
const TAKEOFF_DURATION = 0.18;
const VAULT_DURATION = 0.42;
const LANDING_DURATION = 0.18;
const RECOVERY_SPEED = 240;
const YIELD_TIMEOUT = 0.38;
const MAX_ROUTE_ATTEMPTS = 2;
const PLAYER_CLEARANCE_X = 10;
const BODY_WIDTH_FACTOR = 0.36;
const BODY_HEIGHT_FACTOR = 0.44;

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function safePlayerBox(rect) {
  return { x: rect.x - PLAYER_CLEARANCE_X, y: rect.y, w: rect.w + PLAYER_CLEARANCE_X * 2, h: rect.h };
}

function bodyBox(enemy, centerX, feetY) {
  return { x: centerX - enemy.w * 0.5, y: feetY - enemy.h, w: enemy.w, h: enemy.h };
}

function bodyTrace(enemy, centerX, feetY) {
  return {
    x: centerX,
    y: feetY - enemy.h * 0.5,
    halfWidth: Math.max(8, enemy.w * BODY_WIDTH_FACTOR),
    halfHeight: Math.max(12, enemy.h * BODY_HEIGHT_FACTOR)
  };
}

function easing(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

const NON_FLANKABLE_OBSTACLES = new Set([
  'bypass_route', 'bonus_platform', 'gothic_step', 'vertical_platform',
  'fortress_lift', 'clockwork_lift', 'secret_exit', 'exterior_window'
]);

function actorsOnOppositeSides(enemyCenter, playerCenter, bounds) {
  return (enemyCenter < bounds.x - 2 && playerCenter > bounds.right + 2) ||
    (enemyCenter > bounds.right + 2 && playerCenter < bounds.x - 2);
}

function findBlockingBarrier(enemy, playerRect, covers, obstacles, floorY, ground, isWorldBlocked) {
  const enemyCenter = enemy.x + enemy.w * 0.5;
  const playerCenter = playerRect.x + playerRect.w * 0.5;
  const trace = bodyTrace(enemy, enemyCenter, floorY);
  if (!isWorldBlocked(trace.x, trace.y, playerCenter, playerRect.y + playerRect.h * 0.5,
    floorY, null, null, trace.halfWidth, trace.halfHeight)) return null;
  const left = Math.min(enemyCenter, playerCenter), right = Math.max(enemyCenter, playerCenter);
  let nearest = null, nearestDistance = Infinity;
  const consider = (item, kind) => {
    const bounds = getCoverBounds(item, ground);
    if (!bounds || bounds.x >= right || bounds.right <= left ||
        trace.y + trace.halfHeight < bounds.y || trace.y - trace.halfHeight > bounds.bottom ||
        !actorsOnOppositeSides(enemyCenter, playerCenter, bounds)) return;
    const distance = Math.abs((item.x + item.w * 0.5) - enemyCenter);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = { item, kind };
    }
  };
  // Select the nearest relevant barrier in one pass instead of allocating, mapping,
  // filtering and sorting a fresh candidate list for every enemy on every tick.
  for (const cover of covers) {
    if (cover && cover.blocksActors !== false) consider(cover, 'cover');
  }
  for (const obstacle of obstacles) {
    if (obstacle && !obstacle.dead && !obstacle.buildingId &&
        !NON_FLANKABLE_OBSTACLES.has(obstacle.type) && obstacle.blocksActors !== false) {
      consider(obstacle, 'obstacle');
    }
  }
  return nearest;
}

/**
 * Collision-tested cover flank. Infantry approach a safe edge, perform a short
 * vault only when the complete arc clears the cover, then land on the far side.
 * High or blocked cover is held at a safe standoff rather than rammed forever.
 */
export function createEnemyFlankPlanner({ ground = 590, isWorldBlocked = () => false } = {}) {
  if (typeof isWorldBlocked !== 'function') throw new TypeError('EnemyFlankPlanner requires a world-block test');

  const coverSlots = new WeakMap();

  function clearPlan(enemy, cooldown = 0.9) {
    enemy.flankPlan = null;
    enemy.flankCooldown = Math.max(enemy.flankCooldown || 0, cooldown);
    enemy.y = enemy.floorY ?? ground;
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - 0.2);
  }

  function sampleVault(enemy, plan, progress, floorY, playerRect) {
    // Ease horizontal travel so the soldier accelerates into the jump and
    // settles before landing, rather than gliding at a constant speed.
    const travel = easing(progress);
    const center = plan.sourceCenter + (plan.targetCenter - plan.sourceCenter) * travel;
    // The baseline lift clears the cover at both edges. A modest extra arc at
    // the midpoint gives the manoeuvre a readable jump apex instead of a flat
    // hover, without changing the maximum height allowed by route selection.
    const availableArc = Math.max(0, FLANK_MAX_VAULT_HEIGHT - plan.jumpHeight);
    const arcHeight = Math.min(24, plan.jumpHeight * 0.4, availableArc);
    const lift = plan.jumpHeight + arcHeight * Math.sin(Math.PI * progress);
    const feetY = floorY - lift;
    const box = bodyBox(enemy, center, feetY);
    const trace = bodyTrace(enemy, center, feetY);
    const coverBounds = plan.bounds;
    const horizontallyOverCover = box.x < coverBounds.right && box.x + box.w > coverBounds.x;
    const clearsCoverTop = feetY <= coverBounds.y - 4;
    const coverBlocked = horizontallyOverCover && !clearsCoverTop;
    const playerBlocked = overlaps(box, safePlayerBox(playerRect));
    const worldBlocked = isWorldBlocked(trace.x, trace.y, trace.x, trace.y, floorY, null,
      new Set([plan.cover]), trace.halfWidth, trace.halfHeight);
    return { center, feetY, box, trace, playerBlocked, blocked: coverBlocked || worldBlocked };
  }

  function worldSegmentClear(enemy, from, to, floorY, ignoredCover = null) {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / 6));
    const ignored = ignoredCover ? new Set([ignoredCover]) : null;
    const fromTrace = bodyTrace(enemy, from.x, from.y);
    const toTrace = bodyTrace(enemy, to.x, to.y);
    for (let index = 1; index <= steps; index += 1) {
      const t = index / steps;
      const centerX = from.x + (to.x - from.x) * t;
      const feetY = from.y + (to.y - from.y) * t;
      const trace = bodyTrace(enemy, centerX, feetY);
      if (isWorldBlocked(trace.x, trace.y, trace.x, trace.y, floorY, null, ignored,
        trace.halfWidth, trace.halfHeight)) return false;
    }
    return !isWorldBlocked(fromTrace.x, fromTrace.y, toTrace.x, toTrace.y, floorY, null, ignored,
      Math.max(fromTrace.halfWidth, toTrace.halfWidth),
      Math.max(fromTrace.halfHeight, toTrace.halfHeight));
  }

  function segmentClear(enemy, from, to, floorY, playerRect, ignoredCover = null) {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / 6));
    const ignored = ignoredCover ? new Set([ignoredCover]) : null;
    for (let index = 1; index <= steps; index += 1) {
      const t = index / steps;
      const centerX = from.x + (to.x - from.x) * t;
      const feetY = from.y + (to.y - from.y) * t;
      const box = bodyBox(enemy, centerX, feetY);
      if (overlaps(box, safePlayerBox(playerRect))) return false;
      const trace = bodyTrace(enemy, centerX, feetY);
      if (isWorldBlocked(trace.x, trace.y, trace.x, trace.y, floorY, null, ignored,
        trace.halfWidth, trace.halfHeight)) return false;
    }
    const fromTrace = bodyTrace(enemy, from.x, from.y);
    const toTrace = bodyTrace(enemy, to.x, to.y);
    return !isWorldBlocked(fromTrace.x, fromTrace.y, toTrace.x, toTrace.y, floorY, null, ignored,
      Math.max(fromTrace.halfWidth, toTrace.halfWidth),
      Math.max(fromTrace.halfHeight, toTrace.halfHeight));
  }

  function chooseJumpHeight(enemy, bounds) {
    // Six pixels of foot clearance are enough for the collision margin. Keep
    // the complete jump (including its apex) below the same 96 px route cap.
    const height = bounds.h + 6;
    return height <= FLANK_MAX_VAULT_HEIGHT ? height : null;
  }

  function isPlayerStillAtCover(player, cover) {
    return findPlayerCover(player, [cover]) === cover;
  }

  function setHold(enemy, cover) {
    enemy.y = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    enemy.flankHoldCover = cover;
    enemy.flankFailedCover = cover;
    enemy.flankPlan = null;
    enemy.walkBlend = 0;
  }

  function beginRecovery(enemy, plan, floorY) {
    if (enemy.y >= floorY - 1) {
      setHold(enemy, plan.cover);
      return;
    }
    const center = enemy.x + enemy.w * 0.5;
    const sourceDistance = Math.abs(center - plan.sourceCenter);
    const targetDistance = Math.abs(center - plan.targetCenter);
    plan.phase = 'recover';
    plan.recoverStage = 'retreat';
    plan.recoverTargetCenter = sourceDistance <= targetDistance ? plan.sourceCenter : plan.targetCenter;
    plan.unsafeTime = 0;
    plan.reason = plan.reason || 'safe-recovery';
    enemy.walkBlend = 0;
  }

  function startYield(plan, reason) {
    if (plan.phase !== 'yield') plan.resumePhase = plan.phase;
    plan.phase = 'yield';
    plan.reason = reason;
    plan.unsafeTime = 0;
  }

  function update(enemy, { dt, player, playerBox = null, covers = [], obstacles = [], sameLevel = true } = {}) {
    if (!enemy || !player || !Number.isFinite(dt) || dt < 0) return false;
    if (enemy.flankCooldown > 0) enemy.flankCooldown = Math.max(0, enemy.flankCooldown - dt);
    const eligible = FLANK_ELIGIBLE_TYPES.includes(enemy.type) && !enemy.buildingId
      && !enemy.dead && (enemy.stun || 0) <= 0;
    if (!eligible) {
      if (enemy.flankPlan && enemy.flankPlan.phase === 'approach') clearPlan(enemy, 0.8);
      enemy.flankHoldCover = null;
      enemy.flankFailedCover = null;
      return false;
    }
    if (!sameLevel && !enemy.flankPlan) return false;

    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    const playerRect = playerBox || { x: player.x, y: player.y - player.h, w: player.w, h: player.h };
    const playerCenter = playerRect.x + playerRect.w * 0.5;
    const enemyCenter = enemy.x + enemy.w * 0.5;
    let plan = enemy.flankPlan;
    const playerCover = findPlayerCover(player, covers);
    if (enemy.flankClearedCover && playerCover !== enemy.flankClearedCover) enemy.flankClearedCover = null;
    const pathBarrier = !plan && !playerCover
      ? findBlockingBarrier(enemy, playerRect, covers, obstacles, floorY, ground, isWorldBlocked) : null;
    const barrier = plan?.cover || playerCover || pathBarrier?.item;
    const barrierKind = plan?.barrierKind || (barrier && covers.includes(barrier) ? 'cover' : pathBarrier?.kind || null);
    const barrierExists = barrierKind === 'cover' ? covers.includes(barrier) : obstacles.includes(barrier);

    if (!plan && enemy.flankHoldCover) {
      const held = enemy.flankHoldCover;
      const heldKind = covers.includes(held) ? 'cover' : 'obstacle';
      const heldBounds = getCoverBounds(held, ground);
      const stillSeparated = heldBounds && (heldKind === 'cover'
        ? playerCenter >= heldBounds.x - 8 && playerCenter <= heldBounds.right + 8 &&
          (enemyCenter < heldBounds.x || enemyCenter > heldBounds.right)
        : actorsOnOppositeSides(enemyCenter, playerCenter, heldBounds));
      if (!stillSeparated && heldBounds && overlaps(bodyBox(enemy, enemyCenter, floorY), safePlayerBox(playerRect))) {
        const direction = Math.sign(enemyCenter - playerCenter || (enemy.flankSide || 1));
        const escapeCenter = playerCenter + direction * (enemy.w * .5 + playerRect.w * .5 + PLAYER_CLEARANCE_X + 8);
        if (!overlaps(bodyBox(enemy, escapeCenter, floorY), safePlayerBox(playerRect)) &&
            worldSegmentClear(enemy, { x: enemyCenter, y: floorY }, { x: escapeCenter, y: floorY }, floorY, held)) {
          enemy.x = escapeCenter - enemy.w * .5;
        }
        enemy.y = floorY;
        enemy.walkBlend = 0;
        enemy.flankHoldCover = null;
        enemy.flankFailedCover = null;
        enemy.flankCooldown = Math.max(enemy.flankCooldown || 0, .45);
        return true;
      }
      if (!heldBounds || (heldKind === 'cover' ? !covers.includes(held) : !obstacles.includes(held)) || !stillSeparated) {
        enemy.flankHoldCover = null;
        enemy.flankFailedCover = null;
      }
    }

    const bounds = barrier ? getCoverBounds(barrier, ground) : null;
    const coveredByThisCover = barrierKind === 'cover' && !!barrier && covers.includes(barrier)
      && isCoveredFromEnemy(player, covers, enemyCenter, {
        peeking: !!player.peekState?.active, groundY: ground,
        ignoreCover: enemy.flankClearedCover || null
      });
    // When the player is crouched directly behind the cover, their centre is
    // intentionally within its horizontal footprint. That is the classic
    // cover-flank case and must not require the actors to be on opposite sides.
    // For ordinary world obstacles, both actors must be on opposite sides.
    const coverSeparatesActors = !!bounds && (barrierKind === 'cover'
      ? playerCenter >= bounds.x - 8 && playerCenter <= bounds.right + 8 &&
        ((enemyCenter < bounds.x && playerCenter > enemyCenter) ||
         (enemyCenter > bounds.right && playerCenter < enemyCenter))
      : actorsOnOppositeSides(enemyCenter, playerCenter, bounds));
    const routeBlockedByBarrier = !!pathBarrier && pathBarrier.item === barrier && coverSeparatesActors;

    // A previous failed route waits safely until the player leaves or the barrier
    // moves. A newly encountered world obstacle gets the same finite bypass plan
    // even when the player is standing in the open rather than crouching in cover.
    if (!plan && enemy.flankHoldCover === barrier && coverSeparatesActors) return true;
    if (!plan && ((!coveredByThisCover && !routeBlockedByBarrier) || !coverSeparatesActors || enemy.flankCooldown > 0)) return false;

    if (!plan) {
      if (!bounds) return false;
      const fromRight = enemyCenter > bounds.right;
      // Allocate staggered positions along the near-side edge. The actors walk
      // around the end of cover and take a grounded firing angle; they never
      // vault over it or suspend themselves in mid-air.
      const slot = coverSlots.get(barrier) || 0;
      coverSlots.set(barrier, (slot + 1) % 5);
      const sideOffset = 10 + slot * Math.max(46, enemy.w * 0.82);
      const sourceCenter = fromRight
        ? bounds.right + enemy.w * 0.5 + sideOffset
        : bounds.x - enemy.w * 0.5 - sideOffset;
      plan = enemy.flankPlan = {
        active: true, cover: barrier, barrierKind, bounds, fromRight,
        phase: 'approach', progress: 0, attempts: 0, slot,
        sourceCenter, targetCenter: sourceCenter, jumpHeight: 0,
        unsafeTime: 0, reason: null, resumePhase: null, lastBounds: bounds,
        recoverStage: null, recoverTargetCenter: null
      };
    }

    plan.active = true;
    const previousBounds = plan.lastBounds || plan.bounds;
    const currentBounds = getCoverBounds(plan.cover, ground);
    if (currentBounds) {
      // World geometry scrolls independently of the player. Keep all planned
      // waypoints attached to the moving cover instead of chasing stale X values.
      const scrollDeltaX = previousBounds ? currentBounds.x - previousBounds.x : 0;
      if (Math.abs(scrollDeltaX) > 0.001) {
        plan.sourceCenter += scrollDeltaX;
        plan.targetCenter += scrollDeltaX;
        if (Number.isFinite(plan.recoverTargetCenter)) plan.recoverTargetCenter += scrollDeltaX;
      }
      plan.lastBounds = currentBounds;
    }
    plan.bounds = currentBounds || plan.lastBounds;

    const currentCenter = enemy.x + enemy.w * 0.5;
    const currentFeet = enemy.y;
    const currentBox = bodyBox(enemy, currentCenter, currentFeet);
    const planBarrierExists = plan.barrierKind === 'cover' ? covers.includes(plan.cover) : obstacles.includes(plan.cover);
    // Once an obstacle bypass has started, the enemy naturally passes through
    // the barrier's X interval while airborne. Do not mistake that planned
    // crossing for the player leaving the obstacle and abort the route mid-hop.
    const playerStillAtCover = !!plan.bounds && (plan.barrierKind === 'cover'
      ? isPlayerStillAtCover(player, plan.cover)
      : planBarrierExists && sameLevel);
    if (overlaps(currentBox, safePlayerBox(playerRect))) {
      const direction = Math.sign(currentCenter - playerCenter || (plan.fromRight ? 1 : -1));
      const escapeCenter = playerCenter + direction * (enemy.w * 0.5 + playerRect.w * 0.5 + PLAYER_CLEARANCE_X + 8);
      const escape = { x: escapeCenter, y: floorY };
      if (!overlaps(bodyBox(enemy, escapeCenter, floorY), safePlayerBox(playerRect)) &&
          worldSegmentClear(enemy, { x: currentCenter, y: currentFeet }, escape, floorY, plan.cover)) {
        enemy.x = escapeCenter - enemy.w * 0.5;
      }
      enemy.y = floorY;
      enemy.walkBlend = 0;
      clearPlan(enemy, 0.45);
      enemy.flankHoldCover = plan.cover;
      return true;
    }

    if ((!plan.bounds || !playerStillAtCover || !planBarrierExists)
      && plan.phase !== 'recover') {
      if (currentFeet >= floorY - 1 || plan.phase === 'approach') {
        clearPlan(enemy, 0.6);
        enemy.flankHoldCover = null;
        enemy.flankFailedCover = null;
        return false;
      }
      beginRecovery(enemy, plan, floorY);
    }

    if (plan.phase === 'approach') {
      const delta = plan.sourceCenter - currentCenter;
      if (Math.abs(delta) > 3) {
        const approachSpeed = enemy.type === 4 ? APPROACH_SPEED / 1.5 : APPROACH_SPEED;
        const step = Math.sign(delta) * Math.min(Math.abs(delta), approachSpeed * dt);
        const nextCenter = currentCenter + step;
        if (!segmentClear(enemy, { x: currentCenter, y: floorY }, { x: nextCenter, y: floorY },
          floorY, playerRect)) {
          plan.attempts += 1;
          if (plan.attempts >= MAX_ROUTE_ATTEMPTS) setHold(enemy, plan.cover);
          else startYield(plan, 'approach-blocked');
          return true;
        }
        enemy.x += step;
        enemy.y = floorY;
        enemy.facingPlayer = step < 0;
        enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 4);
        enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.type === 3 || enemy.type === 8 ? 10 : enemy.type === 4 ? 6.67 : 7);
        return true;
      }
      enemy.x = plan.sourceCenter - enemy.w * 0.5;
      enemy.y = floorY;
      // Reaching the edge completes the side-flank attempt. Treat the cover as
      // flanked for this enemy so it can pressure the player from the exposed
      // angle, while keeping its feet on the ground.
      if (plan.barrierKind === 'cover') enemy.flankClearedCover = plan.cover;
      setHold(enemy, plan.cover);
      return true;
    }

    if (plan.phase === 'takeoff') {
      const previous = { x: plan.sourceCenter, y: enemy.y };
      const nextProgress = Math.min(1, plan.progress + dt / TAKEOFF_DURATION);
      const nextFeet = floorY - plan.jumpHeight * easing(nextProgress);
      if (!segmentClear(enemy, previous, { x: plan.sourceCenter, y: nextFeet }, floorY, playerRect, plan.cover)) {
        startYield(plan, 'takeoff-blocked');
        return true;
      }
      plan.progress = nextProgress;
      enemy.y = nextFeet;
      enemy.x = plan.sourceCenter - enemy.w * 0.5;
      enemy.walkBlend = 0;
      if (nextProgress >= 1) { plan.phase = 'vault'; plan.progress = 0; }
      return true;
    }

    if (plan.phase === 'vault') {
      const nextProgress = Math.min(1, plan.progress + dt / VAULT_DURATION);
      const candidate = sampleVault(enemy, plan, nextProgress, floorY, playerRect);
      const current = { x: currentCenter, y: currentFeet };
      const next = { x: candidate.center, y: candidate.feetY };
      if (candidate.playerBlocked || candidate.blocked
        || !segmentClear(enemy, current, next, floorY, playerRect, plan.cover)) {
        startYield(plan, candidate.playerBlocked ? 'player-entered-flank-lane' : 'vault-route-blocked');
        return true;
      }
      plan.progress = nextProgress;
      enemy.x = candidate.center - enemy.w * 0.5;
      enemy.y = candidate.feetY;
      enemy.facingPlayer = plan.fromRight;
      enemy.walkBlend = 0;
      if (nextProgress >= 1) { plan.phase = 'landing'; plan.progress = 0; }
      return true;
    }

    if (plan.phase === 'landing') {
      const nextProgress = Math.min(1, plan.progress + dt / LANDING_DURATION);
      const nextFeet = floorY - plan.jumpHeight * (1 - easing(nextProgress));
      if (!segmentClear(enemy, { x: currentCenter, y: currentFeet },
        { x: plan.targetCenter, y: nextFeet }, floorY, playerRect, plan.cover)) {
        startYield(plan, 'landing-blocked');
        return true;
      }
      plan.progress = nextProgress;
      enemy.x = plan.targetCenter - enemy.w * 0.5;
      enemy.y = nextFeet;
      enemy.walkBlend = 0;
      if (nextProgress >= 1) {
        if (plan.barrierKind === 'cover') enemy.flankClearedCover = plan.cover;
        enemy.flankHoldCover = null;
        clearPlan(enemy, 1.15);
      }
      return true;
    }

    if (plan.phase === 'recover') {
      enemy.walkBlend = 0;
      plan.unsafeTime = (plan.unsafeTime || 0) + dt;
      if (plan.recoverStage === 'retreat') {
        const target = Number.isFinite(plan.recoverTargetCenter) ? plan.recoverTargetCenter : plan.sourceCenter;
        const delta = target - currentCenter;
        const step = Math.sign(delta) * Math.min(Math.abs(delta), RECOVERY_SPEED * dt);
        const nextCenter = currentCenter + step;
        const nextBox = bodyBox(enemy, nextCenter, currentFeet);
        if (overlaps(nextBox, safePlayerBox(playerRect))) return true;
        if (segmentClear(enemy, { x: currentCenter, y: currentFeet }, { x: nextCenter, y: currentFeet },
          floorY, playerRect, plan.cover)) {
          enemy.x += step;
          const atSide = plan.recoverTargetCenter === plan.sourceCenter
            ? nextCenter <= (plan.bounds?.x ?? plan.lastBounds?.x ?? nextCenter) - enemy.w * 0.5 - 2
            : nextCenter >= (plan.bounds?.right ?? plan.lastBounds?.right ?? nextCenter) + enemy.w * 0.5 + 2;
          if (Math.abs(delta) <= 2 || atSide) plan.recoverStage = 'drop';
        } else if (plan.unsafeTime > 1.2) {
          // A blocked retreat is not retried forever: reverse to the other side
          // only if its first segment is clear, otherwise remain safely airborne
          // until the obstruction leaves, then continue the descent.
          const alternate = target === plan.sourceCenter ? plan.targetCenter : plan.sourceCenter;
          const alternateStep = Math.sign(alternate - currentCenter) * Math.min(Math.abs(alternate - currentCenter), RECOVERY_SPEED * dt);
          if (segmentClear(enemy, { x: currentCenter, y: currentFeet }, { x: currentCenter + alternateStep, y: currentFeet }, floorY, playerRect, plan.cover)) {
            plan.recoverTargetCenter = alternate;
            plan.unsafeTime = 0;
          }
        }
        return true;
      }
      const nextFeet = Math.min(floorY, currentFeet + RECOVERY_SPEED * dt);
      if (overlaps(bodyBox(enemy, currentCenter, nextFeet), safePlayerBox(playerRect))) return true;
      if (!segmentClear(enemy, { x: currentCenter, y: currentFeet }, { x: currentCenter, y: nextFeet }, floorY, playerRect)) return true;
      enemy.y = nextFeet;
      if (nextFeet >= floorY - 0.5) setHold(enemy, plan.cover);
      return true;
    }

    if (plan.phase === 'yield') {
      plan.unsafeTime += dt;
      enemy.walkBlend = 0;
      // Do not push forward while the player occupies the route. Once clear,
      // resume the exact interrupted phase; otherwise wait rather than collide.
      const resume = plan.resumePhase || 'vault';
      let candidate = null;
      if (resume === 'vault') {
        const progress = Math.min(1, plan.progress + dt / VAULT_DURATION);
        const sample = sampleVault(enemy, plan, progress, floorY, playerRect);
        candidate = sample.playerBlocked || sample.blocked ? null : { x: sample.center, y: sample.feetY };
      } else if (resume === 'landing') {
        const progress = Math.min(1, plan.progress + dt / LANDING_DURATION);
        const feet = floorY - plan.jumpHeight * (1 - easing(progress));
        candidate = { x: plan.targetCenter, y: feet };
        if (!segmentClear(enemy, { x: currentCenter, y: currentFeet }, candidate, floorY, playerRect, plan.cover)) candidate = null;
      } else if (resume === 'takeoff') {
        const progress = Math.min(1, plan.progress + dt / TAKEOFF_DURATION);
        candidate = { x: plan.sourceCenter, y: floorY - plan.jumpHeight * easing(progress) };
        if (!segmentClear(enemy, { x: currentCenter, y: currentFeet }, candidate, floorY, playerRect, plan.cover)) candidate = null;
      } else if (resume === 'approach') {
        const delta = plan.sourceCenter - currentCenter;
        const approachSpeed = enemy.type === 4 ? APPROACH_SPEED / 1.5 : APPROACH_SPEED;
        const step = Math.sign(delta) * Math.min(Math.abs(delta), approachSpeed * dt);
        candidate = { x: currentCenter + step, y: floorY };
        if (!segmentClear(enemy, { x: currentCenter, y: floorY }, candidate, floorY, playerRect)) candidate = null;
      }
      if (candidate && segmentClear(enemy, { x: currentCenter, y: currentFeet }, candidate, floorY, playerRect, plan.cover)) {
        plan.phase = resume;
        plan.unsafeTime = 0;
      } else if (plan.unsafeTime >= YIELD_TIMEOUT) {
        beginRecovery(enemy, plan, floorY);
      }
      return true;
    }

    clearPlan(enemy, 0.8);
    return false;
  }

  return Object.freeze({ update });
}

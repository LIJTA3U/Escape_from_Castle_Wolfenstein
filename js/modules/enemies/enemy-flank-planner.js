import { getCoverBounds, findPlayerCover, isCoveredFromEnemy } from '../world/cover-system.js';
import { getEnemyMovementScale } from './enemy-status-system.js';
import { WORLD_PLATFORM_TYPES } from '../world/world-generation.js';

/** Infantry and Hunters use a grounded foreground sidestep to pass field cover. */
export const FLANK_ELIGIBLE_TYPES = Object.freeze([0, 1, 2, 3, 4, 7, 8, 9, 12, 13]);
/** Kept for old tools that import the former constant; the new manoeuvre never jumps. */
export const FLANK_MAX_VAULT_HEIGHT = 0;
const APPROACH_SPEED = 96;
const CROSS_SPEED = 148;
const LANE_OFFSET = 20;
const PLAYER_CLEARANCE_X = 13;
const BODY_WIDTH_FACTOR = 0.50;
const BODY_HEIGHT_FACTOR = 0.44;
const NON_FLANKABLE_OBSTACLES = new Set([
  'bypass_route', ...WORLD_PLATFORM_TYPES, 'secret_exit', 'exterior_window'
]);

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function bodyBox(enemy, centerX, feetY) {
  return { x: centerX - enemy.w * .5, y: feetY - enemy.h, w: enemy.w, h: enemy.h };
}
function bodyTrace(enemy, centerX, feetY) {
  return { x: centerX, y: feetY - enemy.h * .5,
    halfWidth: Math.max(8, enemy.w * BODY_WIDTH_FACTOR),
    halfHeight: Math.max(12, enemy.h * BODY_HEIGHT_FACTOR) };
}
function safePlayerBox(rect) {
  return { x: rect.x - PLAYER_CLEARANCE_X, y: rect.y, w: rect.w + PLAYER_CLEARANCE_X * 2, h: rect.h };
}
function actorsOnOppositeSides(enemyCenter, playerCenter, bounds) {
  return (enemyCenter < bounds.x - 2 && playerCenter > bounds.right + 2) ||
    (enemyCenter > bounds.right + 2 && playerCenter < bounds.x - 2);
}

function findBlockingBarrier(enemy, playerRect, covers, obstacles, floorY, ground, isWorldBlocked) {
  const enemyCenter = enemy.x + enemy.w * .5;
  const playerCenter = playerRect.x + playerRect.w * .5;
  const trace = bodyTrace(enemy, enemyCenter, floorY);
  if (!isWorldBlocked(trace.x, trace.y, playerCenter, playerRect.y + playerRect.h * .5,
    floorY, null, null, trace.halfWidth, trace.halfHeight)) return null;
  const left = Math.min(enemyCenter, playerCenter), right = Math.max(enemyCenter, playerCenter);
  let nearest = null, nearestDistance = Infinity;
  const consider = (item, kind) => {
    const bounds = getCoverBounds(item, ground);
    if (!bounds || bounds.x >= right || bounds.right <= left ||
        trace.y + trace.halfHeight < bounds.y || trace.y - trace.halfHeight > bounds.bottom ||
        !actorsOnOppositeSides(enemyCenter, playerCenter, bounds)) return;
    const distance = Math.abs(item.x + item.w * .5 - enemyCenter);
    if (distance < nearestDistance) { nearestDistance = distance; nearest = { item, kind }; }
  };
  for (const cover of covers) if (cover?.blocksActors !== false) consider(cover, 'cover');
  for (const obstacle of obstacles) {
    if (obstacle && !obstacle.dead && !obstacle.buildingId &&
        !NON_FLANKABLE_OBSTACLES.has(obstacle.type) && obstacle.blocksActors !== false) consider(obstacle, 'obstacle');
  }
  return nearest;
}

/**
 * Natural 2.5D side-step: the actor remains on its floor plane, steps into a
 * foreground lane, crosses the barrier horizontally, then returns to the normal
 * lane. Only the selected barrier is ignored during the crossing; all other
 * collision and player-clearance checks remain active.
 */
export function createEnemyFlankPlanner({ ground = 590, isWorldBlocked = () => false } = {}) {
  if (typeof isWorldBlocked !== 'function') throw new TypeError('EnemyFlankPlanner requires a world-block test');
  const coverSlots = new WeakMap();
  const ignoredSets = new WeakMap();
  const ignoredSet = item => {
    if (!item || (typeof item !== 'object' && typeof item !== 'function')) return null;
    let set = ignoredSets.get(item);
    if (!set) { set = new Set([item]); ignoredSets.set(item, set); }
    return set;
  };
  const clearPlan = (enemy, cooldown = .8) => {
    enemy.flankPlan = null;
    enemy.flankDepthOffset = 0;
    enemy.flankCooldown = Math.max(enemy.flankCooldown || 0, cooldown);
    enemy.y = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - .2);
  };
  const segmentClear = (enemy, fromX, toX, floorY, playerRect, ignored = null, allowPlayerOverlap = false) => {
    const distance = Math.abs(toX - fromX);
    const steps = Math.max(1, Math.ceil(distance / 6));
    const ignore = ignoredSet(ignored);
    const safePlayer = safePlayerBox(playerRect);
    for (let i = 1; i <= steps; i++) {
      const cx = fromX + (toX - fromX) * (i / steps);
      if (!allowPlayerOverlap && overlaps(bodyBox(enemy, cx, floorY), safePlayer)) return false;
      const trace = bodyTrace(enemy, cx, floorY);
      if (isWorldBlocked(trace.x, trace.y, trace.x, trace.y, floorY, null, ignore,
        trace.halfWidth, trace.halfHeight)) return false;
    }
    const a = bodyTrace(enemy, fromX, floorY), b = bodyTrace(enemy, toX, floorY);
    return !isWorldBlocked(a.x, a.y, b.x, b.y, floorY, null, ignore,
      Math.max(a.halfWidth, b.halfWidth), Math.max(a.halfHeight, b.halfHeight));
  };

  function update(enemy, { dt, player, playerBox = null, covers = [], obstacles = [], sameLevel = true, canShootDirect = null } = {}) {
    if (!enemy || !player || !Number.isFinite(dt) || dt < 0) return false;
    const movementScale = getEnemyMovementScale(enemy);
    if (enemy.flankCooldown > 0) enemy.flankCooldown = Math.max(0, enemy.flankCooldown - dt);
    const eligible = FLANK_ELIGIBLE_TYPES.includes(enemy.type) &&
      (enemy.type !== 8 || enemy.ssRole === 'flanker') &&
      !enemy.buildingId && !enemy.worldOccludedByBuildingId && enemy.tacticalFlankAllowed !== false && !enemy.dead && (enemy.stun || 0) <= 0;
    if (!eligible) { if (enemy.flankPlan) clearPlan(enemy, .7); return false; }
    if (!sameLevel && !enemy.flankPlan) return false;

    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    const playerRect = playerBox || { x: player.x, y: player.y - player.h, w: player.w, h: player.h };
    const playerCenter = playerRect.x + playerRect.w * .5;
    const enemyCenter = enemy.x + enemy.w * .5;
    let plan = enemy.flankPlan;
    const playerCover = findPlayerCover(player, covers);
    if (enemy.flankClearedCover && playerCover !== enemy.flankClearedCover) enemy.flankClearedCover = null;
    const pathBarrier = !plan && !playerCover
      ? findBlockingBarrier(enemy, playerRect, covers, obstacles, floorY, ground, isWorldBlocked) : null;
    const barrier = plan?.cover || playerCover || pathBarrier?.item;
    const barrierKind = plan?.barrierKind || (barrier && covers.includes(barrier) ? 'cover' : pathBarrier?.kind || null);
    const barrierExists = barrierKind === 'cover' ? covers.includes(barrier) : obstacles.includes(barrier);
    const bounds = barrier ? getCoverBounds(barrier, ground) : null;
    const coveredByBarrier = barrierKind === 'cover' && !!barrier && covers.includes(barrier) &&
      isCoveredFromEnemy(player, covers, enemyCenter, {
        peeking: !!player.peekState?.active, groundY: ground, ignoreCover: enemy.flankClearedCover || null
      });
    const separates = !!bounds && (barrierKind === 'cover'
      ? playerCenter >= bounds.x - 8 && playerCenter <= bounds.right + 8 &&
        ((enemyCenter < bounds.x && playerCenter > enemyCenter) ||
         (enemyCenter > bounds.right && playerCenter < enemyCenter))
      : actorsOnOppositeSides(enemyCenter, playerCenter, bounds));
    const blockedByBarrier = !!pathBarrier && pathBarrier.item === barrier && separates;
    // Ranged enemies should not waste time circling an obstacle that blocks
    // their body trace but leaves a clear projectile lane. Prefer firing from
    // the current position whenever the actual muzzle-to-player ray is open.
    const directFireType = [0, 1, 2, 3, 5, 6, 8, 12].includes(enemy.type) &&
      !(enemy.type === 8 && enemy.ssRole === 'flanker');
    const directShotOpen = directFireType && typeof canShootDirect === 'function' &&
      canShootDirect(enemy, player, playerRect) === true;
    if (directShotOpen) {
      if (plan) clearPlan(enemy, .35);
      return false;
    }

    if (!plan && ((!coveredByBarrier && !blockedByBarrier) || !separates || enemy.flankCooldown > 0)) return false;
    if (!plan) {
      if (!bounds) return false;
      const fromRight = enemyCenter > bounds.right;
      const slot = coverSlots.get(barrier) || 0;
      coverSlots.set(barrier, (slot + 1) % 6);
      const sideOffset = 20 + slot * Math.max(26, enemy.w * .65);
      const sourceCenter = fromRight
        ? bounds.right + enemy.w * .5 + 5 + sideOffset
        : bounds.x - enemy.w * .5 - 5 - sideOffset;
      const targetCenter = fromRight
        ? bounds.x - enemy.w * .5 - 5 - sideOffset
        : bounds.right + enemy.w * .5 + 5 + sideOffset;
      plan = enemy.flankPlan = { active: true, cover: barrier, barrierKind, bounds,
        fromRight, phase: 'approach', progress: 0, slot, sourceCenter, targetCenter,
        // Remember the exact position before any approach movement. If a new
        // obstacle closes the route midway through the manoeuvre, the actor can
        // retreat instead of idling at the blocked waypoint.
        originCenter: enemyCenter, returnDepthOffset: 0,
        unsafeTime: 0, lastBounds: bounds, passThroughCover: barrier };
    }

    plan.active = true;
    const currentBounds = getCoverBounds(plan.cover, ground);
    if (currentBounds) {
      const shift = currentBounds.x - (plan.lastBounds?.x ?? currentBounds.x);
      if (Math.abs(shift) > .001) {
        plan.sourceCenter += shift;
        plan.targetCenter += shift;
        plan.originCenter += shift;
      }
      plan.lastBounds = currentBounds;
      plan.bounds = currentBounds;
    }
    const currentX = enemy.x + enemy.w * .5;
    const stillPresent = plan.barrierKind === 'cover' ? covers.includes(plan.cover) : obstacles.includes(plan.cover);
    const playerStillCovered = plan.barrierKind === 'cover'
      ? findPlayerCover(player, covers) === plan.cover : sameLevel;
    if (!plan.bounds || !stillPresent) {
      clearPlan(enemy, .55);
      return false;
    }
    // The player has left the barrier: abandon the flank without snapping to a
    // guessed destination. If the bodies now overlap, enter a short physical
    // yield and walk out of the player's clearance box at normal movement speed.
    if (!playerStillCovered && plan.phase !== 'yield') {
      enemy.flankDepthOffset = 0;
      enemy.walkBlend = 0;
      if (overlaps(bodyBox(enemy, currentX, floorY), safePlayerBox(playerRect))) {
        plan.phase = 'yield';
        plan.unsafeTime = 0;
        plan.yieldDirection = plan.fromRight ? 1 : -1;
      } else {
        clearPlan(enemy, .65);
        return false;
      }
    }
    if (!['cross', 'yield'].includes(plan.phase) && overlaps(bodyBox(enemy, currentX, floorY), safePlayerBox(playerRect))) {
      plan.phase = 'yield'; plan.unsafeTime = 0;
      enemy.flankDepthOffset = 0; enemy.walkBlend = 0;
      return true;
    }

    const finish = () => {
      if (plan.barrierKind === 'cover') enemy.flankClearedCover = plan.cover;
      enemy.flankHoldCover = null;
      clearPlan(enemy, 1.05);
      return true;
    };
    const beginReturn = reason => {
      plan.phase = 'return';
      plan.returnReason = reason;
      plan.returnDepthOffset = Math.max(0, Number(enemy.flankDepthOffset) || 0);
      plan.progress = 0;
      plan.unsafeTime = 0;
      enemy.walkBlend = 0;
      return true;
    };
    if (plan.phase === 'yield') {
      const safe = safePlayerBox(playerRect);
      if (!overlaps(bodyBox(enemy, currentX, floorY), safe)) {
        clearPlan(enemy, .65);
        return false;
      }
      plan.unsafeTime += dt;
      const moveAway = direction => {
        const edge = direction > 0 ? safe.x + safe.w : safe.x;
        const target = direction > 0 ? edge + enemy.w * .5 + 2 : edge - enemy.w * .5 - 2;
        const delta = target - currentX;
        const step = Math.sign(delta) * Math.min(Math.abs(delta), APPROACH_SPEED * movementScale * dt);
        if (!step || !segmentClear(enemy, currentX, currentX + step, floorY, playerRect, null, true)) return false;
        enemy.x += step;
        enemy.y = floorY;
        enemy.facingPlayer = step < 0;
        if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(step) || enemy.guardLookDir;
        enemy.walkBlend = Math.min(.72, (enemy.walkBlend || 0) + dt * 3.2);
        enemy.runPhase = (enemy.runPhase || 0) + dt * 5.2;
        return true;
      };
      if (!moveAway(plan.yieldDirection || (plan.fromRight ? 1 : -1))) {
        const otherDirection = -(plan.yieldDirection || (plan.fromRight ? 1 : -1));
        if (moveAway(otherDirection)) plan.yieldDirection = otherDirection;
      }
      if (plan.unsafeTime > 1.8) { clearPlan(enemy, .7); return false; }
      return true;
    }
    if (plan.phase === 'return') {
      const delta = plan.originCenter - currentX;
      if (Math.abs(delta) <= 1.5) {
        enemy.x = plan.originCenter - enemy.w * .5;
        enemy.y = floorY;
        enemy.flankHoldCover = null;
        clearPlan(enemy, .8);
        return true;
      }
      const step = Math.sign(delta) * Math.min(Math.abs(delta), CROSS_SPEED * movementScale * dt);
      // The selected barrier is ignored only while retracing a foreground
      // crossing. Other obstacles and the player's clearance box remain solid.
      const ignoredBarrier = plan.returnDepthOffset > 0 ? plan.cover : null;
      if (!segmentClear(enemy, currentX, currentX + step, floorY, playerRect,
        ignoredBarrier, plan.returnDepthOffset > 0)) {
        // No safe retreat corridor remains (for example, another wall appeared
        // behind the actor). Drop the temporary plan at the last legal point so
        // normal navigation can take over rather than pinning the enemy in AI.
        clearPlan(enemy, .8);
        return false;
      }
      enemy.x += step;
      enemy.y = floorY;
      enemy.flankDepthOffset = plan.returnDepthOffset;
      enemy.facingPlayer = step < 0;
      if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(step) || enemy.guardLookDir;
      enemy.walkBlend = .56;
      enemy.runPhase = (enemy.runPhase || 0) + dt * 6.4;
      return true;
    }
    if (plan.phase === 'approach') {
      const delta = plan.sourceCenter - currentX;
      if (Math.abs(delta) <= 2) {
        enemy.x = plan.sourceCenter - enemy.w * .5;
        plan.phase = 'sidestep-out'; plan.progress = 0; enemy.walkBlend = 0;
        return true;
      }
      const step = Math.sign(delta) * Math.min(Math.abs(delta), APPROACH_SPEED * movementScale * dt);
      // An actor may already be touching/overlapping the selected barrier when
      // the planner starts. During approach it only moves away from that barrier,
      // so ignore that one collider until the body has cleared its near edge.
      const movingAwayFromBarrier = plan.fromRight ? step > 0 : step < 0;
      const approachIgnore = movingAwayFromBarrier ? plan.cover : null;
      if (!segmentClear(enemy, currentX, currentX + step, floorY, playerRect, approachIgnore)) {
        return beginReturn('approach-blocked');
      }
      enemy.x += step; enemy.y = floorY; enemy.facingPlayer = step < 0;
      if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(step) || enemy.guardLookDir;
      enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 3.2);
      enemy.runPhase = (enemy.runPhase || 0) + dt * 6.4;
      return true;
    }
    if (plan.phase === 'sidestep-out') {
      plan.progress = Math.min(1, plan.progress + dt / .18);
      enemy.flankDepthOffset = LANE_OFFSET * (plan.progress * plan.progress * (3 - 2 * plan.progress));
      enemy.y = floorY; enemy.walkBlend = .18;
      if (plan.progress >= 1) { plan.phase = 'cross'; plan.progress = 0; }
      return true;
    }
    if (plan.phase === 'cross') {
      const delta = plan.targetCenter - currentX;
      const step = Math.sign(delta) * Math.min(Math.abs(delta), CROSS_SPEED * movementScale * dt);
      if (!segmentClear(enemy, currentX, currentX + step, floorY, playerRect, plan.cover, true)) {
        return beginReturn('crossing-blocked');
      }
      enemy.x += step; enemy.y = floorY; enemy.facingPlayer = step < 0;
      if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(step) || enemy.guardLookDir;
      enemy.walkBlend = .72; enemy.runPhase = (enemy.runPhase || 0) + dt * 7.1;
      if (Math.abs(delta) <= Math.abs(step) + .01) {
        enemy.x = plan.targetCenter - enemy.w * .5;
        plan.phase = 'sidestep-in'; plan.progress = 0; enemy.walkBlend = 0;
      }
      return true;
    }
    if (plan.phase === 'sidestep-in') {
      plan.progress = Math.min(1, plan.progress + dt / .18);
      enemy.flankDepthOffset = LANE_OFFSET * (1 - plan.progress * plan.progress * (3 - 2 * plan.progress));
      enemy.y = floorY;
      if (plan.progress >= 1) return finish();
      return true;
    }
    clearPlan(enemy, .6);
    return false;
  }

  return Object.freeze({ update });
}

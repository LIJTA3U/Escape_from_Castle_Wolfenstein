import { getEnemyArchetype } from './enemy-archetypes.js';

// R0: keep ordinary combatants from collapsing into a single visual/physical stack.
// Dogs, turrets, Geist and the boss have their own spacing rules and are excluded.
const SEPARATION_TYPES = new Set([0, 1, 2, 3, 4, 8, 9, 12, 13]);
const MIN_GAP = 12;
const FLOOR_TOLERANCE = 42;
const PLAYER_CLEARANCE = 6;
const DOG_MIN_GAP = 7;
const DOG_FLOOR_TOLERANCE = 44;
const HEAVY_ACTOR_TYPES = new Set([5, 6, 11]);
const HEAVY_ACTOR_CLEARANCE = 14;

function center(enemy) { return enemy.x + enemy.w * .5; }
function floorOf(enemy, ground) { return Number.isFinite(enemy.floorY) ? enemy.floorY : ground; }
function bodyOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x;
}
function playerOverlap(enemy, player) {
  if (!player) return false;
  const box = { x: player.x - PLAYER_CLEARANCE, w: player.w + PLAYER_CLEARANCE * 2 };
  return bodyOverlap(enemy, box);
}

/**
 * Dogs are a separate actor family, but they still need physical spacing from
 * one another. Keep the correction small and collision-tested so pack AI can
 * retain its assigned target lanes without allowing sprites to interpenetrate.
 */
export function resolveDogSeparation(enemies, {
  ground = 590,
  isWorldBlocked = () => false,
  maxIterations = 4
} = {}) {
  if (!Array.isArray(enemies)) return 0;
  let corrections = 0;
  for (let iteration = 0; iteration < Math.max(1, maxIterations); iteration += 1) {
    // Sweep-and-prune: after sorting by floor/building/x, only adjacent dogs in
    // the same local lane can overlap. The previous all-pairs loop was O(n²)
    // even when a large world had dogs hundreds of pixels apart.
    const dogs = enemies.filter(enemy => enemy && !enemy.dead && enemy.type === 7 &&
      !enemy.dogObstacleHop && enemy.dogState !== 'leap' && enemy.dogState !== 'latched' &&
      !enemy.buildingNavTransition && enemy.flankPlan?.phase !== 'cross')
      .sort((a, b) => String(a.buildingId ?? '').localeCompare(String(b.buildingId ?? '')) ||
        floorOf(a, ground) - floorOf(b, ground) || center(a) - center(b));
    if (dogs.length < 2) break;
    const maxWidth = dogs.reduce((max, dog) => Math.max(max, Number(dog.w) || 64), 64);
    let changed = false;
    for (let i = 0; i < dogs.length; i += 1) {
      const a = dogs[i];
      for (let j = i + 1; j < dogs.length; j += 1) {
        const b = dogs[j];
        if (a.buildingId !== b.buildingId) break;
        const floorDelta = floorOf(b, ground) - floorOf(a, ground);
        if (floorDelta > DOG_FLOOR_TOLERANCE) break;
        if (Math.abs(floorDelta) > DOG_FLOOR_TOLERANCE) continue;
        const signedGap = center(b) - center(a);
        if (signedGap > (Number(a.w) + maxWidth) * .5 + DOG_MIN_GAP) break;
        const aTop = (Number(a.y) || floorOf(a, ground)) - (Number(a.h) || 64);
        const bTop = (Number(b.y) || floorOf(b, ground)) - (Number(b.h) || 64);
        const aBottom = Number(a.y) || floorOf(a, ground);
        const bBottom = Number(b.y) || floorOf(b, ground);
        if (aTop >= bBottom || bTop >= aBottom) continue;
        const wanted = (a.w + b.w) * .5 + DOG_MIN_GAP;
        if (signedGap >= wanted) continue;
        const side = signedGap > .01 ? 1 : (i % 2 === 0 ? 1 : -1);
        const overlap = wanted - Math.abs(signedGap);
        const halfShift = overlap * .5;
        const targets = [
          { actor: a, x: a.x - side * halfShift },
          { actor: b, x: b.x + side * halfShift }
        ];
        const canMove = ({ actor, x }) => {
          const from = center(actor);
          const to = x + actor.w * .5;
          const y = (Number(actor.y) || floorOf(actor, ground)) - (Number(actor.h) || 64) * .48;
          return Math.abs(to - from) < .01 || !isWorldBlocked(
            from, y, to, y, floorOf(actor, ground), null, null,
            Math.max(8, actor.w * .47), Math.max(9, actor.h * .46)
          );
        };
        const moveA = canMove(targets[0]);
        const moveB = canMove(targets[1]);
        if (moveA && moveB) {
          a.x = targets[0].x; b.x = targets[1].x;
        } else if (moveA) a.x -= side * overlap;
        else if (moveB) b.x += side * overlap;
        else continue;
        corrections += 1;
        changed = true;
        for (const actor of [a, b]) {
          actor.dogSeparationCooldown = Math.max(actor.dogSeparationCooldown || 0, .08);
          actor.walkBlend = 0;
        }
      }
    }
    if (!changed) break;
  }
  return corrections;
}


function bodyVerticalOverlap(a, b) {
  const aBottom = Number.isFinite(a.floorY) ? a.floorY : Number(a.y) || 0;
  const bBottom = Number.isFinite(b.floorY) ? b.floorY : Number(b.y) || 0;
  const aTop = aBottom - (Number(a.h) || 64);
  const bTop = bBottom - (Number(b.h) || 64);
  return aTop < bBottom && bTop < aBottom;
}

/**
 * Large machinery and the Ubermutant keep their own movement/attack solvers,
 * so the ordinary pair solver must not move them. Instead, move only a normal
 * grounded combatant out of a heavy silhouette when a free side exists.
 */
function resolveHeavyActorClearance(enemies, { ground, player, isWorldBlocked }) {
  const anchors = enemies.filter(enemy => enemy && !enemy.dead && HEAVY_ACTOR_TYPES.has(enemy.type));
  if (!anchors.length) return 0;
  const movable = enemies.filter(enemy => enemy && !enemy.dead && SEPARATION_TYPES.has(enemy.type) &&
    !enemy.buildingNavTransition && enemy.flankPlan?.phase !== 'cross' && !enemy.flankPlan?.active && !enemy.flankHoldCover);
  let corrections = 0;
  for (const anchor of anchors) {
    const anchorFloor = floorOf(anchor, ground);
    for (const actor of movable) {
      if (actor === anchor || actor.buildingId !== anchor.buildingId) continue;
      if (Math.abs(floorOf(actor, ground) - anchorFloor) > FLOOR_TOLERANCE || !bodyVerticalOverlap(actor, anchor)) continue;
      if (!bodyOverlap(actor, anchor)) continue;
      const actorCenter = center(actor);
      const anchorCenter = center(anchor);
      const gap = Math.abs(actorCenter - anchorCenter);
      const wanted = (actor.w + anchor.w) * .5 + HEAVY_ACTOR_CLEARANCE;
      if (gap >= wanted) continue;
      const left = { x: anchor.x - actor.w - HEAVY_ACTOR_CLEARANCE, y: actor.y, w: actor.w, h: actor.h, floorY: floorOf(actor, ground) };
      const right = { x: anchor.x + anchor.w + HEAVY_ACTOR_CLEARANCE, y: actor.y, w: actor.w, h: actor.h, floorY: floorOf(actor, ground) };
      const preferred = actorCenter <= anchorCenter ? [left, right] : [right, left];
      let target = null;
      for (const candidate of preferred) {
        if (playerOverlap(candidate, player)) continue;
        const from = center(actor), to = candidate.x + candidate.w * .5;
        if (Math.abs(to - from) > .01 && isWorldBlocked(from, actor.y - actor.h * .5, to,
          actor.y - actor.h * .5, floorOf(actor, ground), null, null, actor.w * .5, actor.h * .45)) continue;
        if (enemies.some(other => other !== actor && other !== anchor && !other.dead &&
          other.buildingId === actor.buildingId && Math.abs(floorOf(other, ground) - anchorFloor) <= FLOOR_TOLERANCE &&
          bodyOverlap(candidate, other) && bodyVerticalOverlap(candidate, other))) continue;
        target = candidate;
        break;
      }
      if (!target) continue;
      actor.x = target.x;
      actor.separationImpulse = Math.min(.12, (actor.separationImpulse || 0) + .03);
      corrections += 1;
    }
  }
  return corrections;
}

/**
 * Resolve small horizontal overlaps between grounded combatants after their
 * individual AI decisions. A sorted sweep tests only neighbours in the same
 * building/floor lane, rather than all pairs in the full enemy roster.
 */
export function resolveEnemySeparation(enemies, {
  ground = 590,
  player = null,
  isWorldBlocked = () => false,
  maxIterations = 3
} = {}) {
  if (!Array.isArray(enemies)) return 0;
  let corrections = resolveDogSeparation(enemies, { ground, isWorldBlocked });
  corrections += resolveHeavyActorClearance(enemies, { ground, player, isWorldBlocked });
  for (let iteration = 0; iteration < Math.max(1, maxIterations); iteration += 1) {
    const candidates = enemies.filter(enemy => enemy && !enemy.dead && SEPARATION_TYPES.has(enemy.type) &&
      !enemy.buildingNavTransition && enemy.flankPlan?.phase !== 'cross')
      .sort((a, b) => String(a.buildingId ?? '').localeCompare(String(b.buildingId ?? '')) ||
        floorOf(a, ground) - floorOf(b, ground) || center(a) - center(b));
    if (candidates.length < 2) break;
    const maxWidth = candidates.reduce((max, actor) => Math.max(max, Number(actor.w) || 64), 64);
    let changed = false;
    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i];
      for (let j = i + 1; j < candidates.length; j += 1) {
        const b = candidates[j];
        if (a.buildingId !== b.buildingId) break;
        const floorDelta = floorOf(b, ground) - floorOf(a, ground);
        if (floorDelta > FLOOR_TOLERANCE) break;
        if (Math.abs(floorDelta) > FLOOR_TOLERANCE) continue;
        const signedGap = center(b) - center(a);
        if (signedGap > (Number(a.w) + maxWidth) * .5 + MIN_GAP) break;
        const gap = Math.abs(signedGap);
        const wanted = (a.w + b.w) * .5 + MIN_GAP;
        if (gap >= wanted) continue;
        const direction = signedGap >= 0 ? -1 : 1;
        const overlap = wanted - gap;
        const aLocked = !!a.flankPlan?.active || !!a.flankHoldCover;
        const bLocked = !!b.flankPlan?.active || !!b.flankHoldCover;
        const aShare = aLocked && !bLocked ? 0 : bLocked && !aLocked ? overlap : overlap * .5;
        const bShare = overlap - aShare;
        const aTarget = a.x + direction * aShare;
        const bTarget = b.x - direction * bShare;
        const aCandidate = { x: aTarget, y: a.y, w: a.w };
        const bCandidate = { x: bTarget, y: b.y, w: b.w };
        const canMove = (actor, target) => {
          if (playerOverlap(target, player)) return false;
          const from = center(actor), to = target.x + target.w * .5;
          if (Math.abs(to - from) < .01) return true;
          return !isWorldBlocked(from, actor.y - actor.h * .5, to, actor.y - actor.h * .5,
            floorOf(actor, ground), null, null, actor.w * .5, actor.h * .45);
        };
        const moveA = !aLocked && canMove(a, aCandidate);
        const moveB = !bLocked && canMove(b, bCandidate);
        if (!moveA && !moveB) continue;
        if (moveA) a.x = aTarget;
        if (moveB) b.x = bTarget;
        corrections += 1;
        changed = true;
        a.separationImpulse = Math.min(.12, (a.separationImpulse || 0) + .03);
        b.separationImpulse = Math.min(.12, (b.separationImpulse || 0) + .03);
      }
    }
    if (!changed) break;
  }
  return corrections;
}

export const ENEMY_SEPARATION_TYPES = Object.freeze([...SEPARATION_TYPES]);

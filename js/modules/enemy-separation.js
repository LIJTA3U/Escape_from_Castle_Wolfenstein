import { getEnemyArchetype } from './enemy-archetypes.js';

// R0: keep ordinary combatants from collapsing into a single visual/physical stack.
// Dogs, turrets, Geist and the boss have their own spacing rules and are excluded.
const SEPARATION_TYPES = new Set([0, 1, 2, 3, 4, 8, 9, 12, 13]);
const MIN_GAP = 12;
const FLOOR_TOLERANCE = 42;
const PLAYER_CLEARANCE = 6;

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
 * Resolve small horizontal overlaps between grounded combatants after their
 * individual AI decisions. This is intentionally a post-step correction:
 * attack, flank and navigation state remain authoritative, while the final
 * presentation never leaves two soldiers occupying the same lane.
 */
export function resolveEnemySeparation(enemies, {
  ground = 590,
  player = null,
  isWorldBlocked = () => false,
  maxIterations = 3
} = {}) {
  if (!Array.isArray(enemies)) return 0;
  let corrections = 0;
  for (let iteration = 0; iteration < Math.max(1, maxIterations); iteration += 1) {
    let changed = false;
    for (let i = 0; i < enemies.length; i += 1) {
      const a = enemies[i];
      if (!a || a.dead || !SEPARATION_TYPES.has(a.type) || a.buildingNavTransition || a.flankPlan?.phase === 'cross') continue;
      for (let j = i + 1; j < enemies.length; j += 1) {
        const b = enemies[j];
        if (!b || b.dead || !SEPARATION_TYPES.has(b.type) || b.buildingNavTransition || b.flankPlan?.phase === 'cross') continue;
        if (Math.abs(floorOf(a, ground) - floorOf(b, ground)) > FLOOR_TOLERANCE) continue;
        if (a.buildingId !== b.buildingId) continue;

        const gap = Math.abs(center(a) - center(b));
        const wanted = (a.w + b.w) * .5 + MIN_GAP;
        if (gap >= wanted) continue;

        const direction = center(a) <= center(b) ? -1 : 1;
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
          const half = actor.w * .5;
          return !isWorldBlocked(from, actor.y - actor.h * .5, to, actor.y - actor.h * .5,
            floorOf(actor, ground), null, null, half, actor.h * .45);
        };

        const moveA = !aLocked && canMove(a, aCandidate);
        const moveB = !bLocked && canMove(b, bCandidate);
        if (!moveA && !moveB) continue;
        if (moveA) a.x = aTarget;
        if (moveB) b.x = bTarget;
        if (moveA || moveB) {
          corrections += 1;
          changed = true;
          // Preserve the actor's current combat lane; only the minimum x
          // correction is applied, so a firing stance is not interrupted.
          a.separationImpulse = Math.min(.12, (a.separationImpulse || 0) + .03);
          b.separationImpulse = Math.min(.12, (b.separationImpulse || 0) + .03);
        }
      }
    }
    if (!changed) break;
  }
  return corrections;
}

export const ENEMY_SEPARATION_TYPES = Object.freeze([...SEPARATION_TYPES]);

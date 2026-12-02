/**
 * Guard-dog patrol, rest and target-memory state machine.
 * World scale is gameplay-relative: 60 world units are treated as one metre,
 * so the complete patrol corridor is five metres (300 world units) wide.
 */
import { getEnemyMovementScale } from './enemy-status-system.js';

export const DOG_AI_CONFIG = Object.freeze({
  worldUnitsPerMeter: 60,
  patrolDistanceMeters: 5,
  patrolSpeed: 58,
  trackSpeed: 92,
  sightRange: 430,
  targetMemorySeconds: 5.5,
  soundInvestigateSeconds: 3.2,
  scentTrackSeconds: 4.6,
  sitSeconds: Object.freeze([1.0, 1.8]),
  lieSeconds: Object.freeze([2.0, 3.8]),
  patrolEdgePadding: 8
});

const ACTIVE_ATTACK_STATES = new Set(['windup', 'leap', 'latched', 'recover', 'obstacle-hop']);

export function createDogAISystem({ random = Math.random, config = DOG_AI_CONFIG } = {}) {
  if (typeof random !== 'function') throw new TypeError('Dog AI requires a random function');
  const rand = (min, max) => min + Math.max(0, Math.min(1, random())) * (max - min);
  const patrolWidth = config.worldUnitsPerMeter * config.patrolDistanceMeters;

  function initializePatrol(enemy) {
    if (Number.isFinite(enemy.dogPatrolMinX) && Number.isFinite(enemy.dogPatrolMaxX)) return;
    const center = enemy.x + enemy.w * 0.5;
    enemy.dogPatrolCenterX = center;
    enemy.dogPatrolMinX = center - patrolWidth * 0.5;
    enemy.dogPatrolMaxX = center + patrolWidth * 0.5;
    enemy.dogPatrolDirection = enemy.dogPatrolDirection || -1;
    enemy.dogState = enemy.dogState || 'patrol';
    enemy.dogRestTimer = enemy.dogRestTimer || 0;
  }

  function moveIntoRest(enemy) {
    enemy.dogState = 'sit';
    enemy.dogRestTimer = rand(...config.sitSeconds);
    enemy.dogRestStage = 'sit';
    enemy.aim = 0;
  }

  function updatePatrol(enemy, dt) {
    if (enemy.dogState === 'sit') {
      enemy.dogRestTimer = Math.max(0, (enemy.dogRestTimer || 0) - dt);
      if (enemy.dogRestTimer === 0) {
        enemy.dogState = 'lie';
        enemy.dogRestStage = 'lie';
        enemy.dogRestTimer = rand(...config.lieSeconds);
      }
      return;
    }

    if (enemy.dogState === 'lie') {
      enemy.dogRestTimer = Math.max(0, (enemy.dogRestTimer || 0) - dt);
      if (enemy.dogRestTimer === 0) {
        enemy.dogPatrolDirection *= -1;
        enemy.facing = enemy.dogPatrolDirection;
        enemy.dogState = 'patrol';
        enemy.dogRestStage = null;
      }
      return;
    }

    if (enemy.dogState !== 'patrol') enemy.dogState = 'patrol';
    const direction = enemy.dogPatrolDirection < 0 ? -1 : 1;
    const edge = direction < 0 ? enemy.dogPatrolMinX : enemy.dogPatrolMaxX;
    const dx = edge - enemy.x;
    const step = config.patrolSpeed * getEnemyMovementScale(enemy) * dt;
    enemy.facing = direction;
    if (Math.abs(dx) <= step + config.patrolEdgePadding) {
      enemy.x = edge;
      moveIntoRest(enemy);
      return;
    }
    enemy.x += direction * step;
    enemy.runPhase = (enemy.runPhase || 0) + dt * 7.2;
  }

  function update(enemy, {
    dt, player, visible = false, sameLevel = true, scrollDelta = 0, patrolBounds = null,
    heard = null, scent = null, packRole = 'solo', packTargetX = null, packCanAttack = true
  } = {}) {
    if (!enemy || enemy.dead || enemy.type !== 7) return Object.freeze({ alerted: false, visible: false, targetX: null, canAttack: false });
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scrollDelta)) {
      throw new RangeError('Dog AI requires a non-negative dt and finite world scroll');
    }
    initializePatrol(enemy);

    // Patrol anchors follow the scrolling world so the dog stays inside its
    // five-metre lane relative to the building/ground instead of drifting away.
    if (scrollDelta !== 0) {
      enemy.dogPatrolCenterX -= scrollDelta;
      enemy.dogPatrolMinX -= scrollDelta;
      enemy.dogPatrolMaxX -= scrollDelta;
    }
    if (patrolBounds && Number.isFinite(patrolBounds.minX) && Number.isFinite(patrolBounds.maxX)) {
      enemy.dogPatrolMinX = Math.max(enemy.dogPatrolMinX, patrolBounds.minX);
      enemy.dogPatrolMaxX = Math.min(enemy.dogPatrolMaxX, patrolBounds.maxX);
      if (enemy.dogPatrolMinX > enemy.dogPatrolMaxX) {
        const midpoint = (patrolBounds.minX + patrolBounds.maxX) * 0.5;
        enemy.dogPatrolMinX = midpoint;
        enemy.dogPatrolMaxX = midpoint;
      }
    }

    enemy.dogBlockedWait = Math.max(0, (enemy.dogBlockedWait || 0) - dt);
    if (enemy.dogBlockedWait > 0 && !enemy.dogAlerted && enemy.dogState === 'patrol') {
      enemy.y = enemy.floorY ?? 590;
      return Object.freeze({ alerted: false, visible: false, heard: false, scent: false,
        targetX: null, canAttack: false, packRole: 'solo', blockedWait: true });
    }

    if (enemy.stun > 0) {
      enemy.dogState = 'stunned';
      enemy.dogWindup = 0;
      enemy.dogLatch = 0;
      enemy.aim = 0;
      return Object.freeze({ alerted: !!enemy.dogAlerted, visible: false,
        targetX: enemy.dogLastSeenX ?? null, canAttack: false });
    }

    const playerCenterX = player ? player.x + player.w * 0.5 : null;
    const canSee = !!(visible && sameLevel && Number.isFinite(playerCenterX));
    const heardTarget = heard && Number.isFinite(heard.x) ? heard : null;
    const scentTarget = scent && Number.isFinite(scent.x) ? scent : null;
    if (canSee) {
      enemy.dogAlerted = true;
      enemy.dogLastSeenX = playerCenterX;
      enemy.dogLastSeenY = player.y;
      enemy.dogTargetSource = 'sight';
      enemy.dogSearchTimer = config.targetMemorySeconds;
      if (!ACTIVE_ATTACK_STATES.has(enemy.dogState)) enemy.dogState = 'approach';
    } else if (heardTarget || scentTarget) {
      const signal = heardTarget && (!scentTarget || heardTarget.strength >= scentTarget.strength)
        ? heardTarget : scentTarget;
      enemy.dogAlerted = true;
      enemy.dogLastSeenX = signal.x;
      enemy.dogLastSeenY = Number.isFinite(signal.y) ? signal.y : (enemy.floorY ?? 590);
      enemy.dogTargetSource = heardTarget && signal === heardTarget ? `sound:${heardTarget.kind}` : 'scent';
      enemy.dogSearchTimer = Math.max(enemy.dogSearchTimer || 0,
        heardTarget && signal === heardTarget ? config.soundInvestigateSeconds : config.scentTrackSeconds);
      if (!ACTIVE_ATTACK_STATES.has(enemy.dogState)) enemy.dogState = signal === heardTarget ? 'investigate' : 'tracking';
    } else if (enemy.dogAlerted) {
      // A blast can interrupt an incoming-fire investigation; resume it once the stun ends.
      if (enemy.dogState === 'stunned' && Number.isFinite(enemy.dogLastSeenX)) {
        enemy.dogState = 'investigate';
      }
      enemy.dogSearchTimer = Math.max(0, (enemy.dogSearchTimer || 0) - dt);
      if (enemy.dogSearchTimer === 0 && !ACTIVE_ATTACK_STATES.has(enemy.dogState)) {
        enemy.dogAlerted = false;
        enemy.dogLastSeenX = null;
        enemy.dogLastSeenY = null;
        enemy.dogTargetSource = null;
        enemy.dogState = 'patrol';
        const center = enemy.x + enemy.w * 0.5;
        enemy.dogPatrolCenterX = center;
        enemy.dogPatrolMinX = center - patrolWidth * 0.5;
        enemy.dogPatrolMaxX = center + patrolWidth * 0.5;
        enemy.dogPatrolDirection = enemy.facing || -1;
      }
    }

    // Collision recovery may pause movement, but sound and scent must still
    // update the dog's memory during the pause. Otherwise a blocked dog ignores
    // gunshots, footsteps and nearby movement until the retry timer expires.
    if ((enemy.dogBlockedDoorCooldown || 0) > 0) {
      enemy.facing = enemy.dogBlockedFacing || enemy.facing || -1;
      enemy.dogState = 'search';
      enemy.dogWindup = 0; enemy.dogLeap = 0; enemy.dogLatch = 0;
      enemy.dogObstacleHop = null;
      enemy.aim = 0;
      enemy.y = enemy.floorY ?? 590;
      return Object.freeze({ alerted: !!enemy.dogAlerted, visible: false,
        heard: !!heardTarget, scent: !!scentTarget, targetX: enemy.dogLastSeenX ?? null,
        targetSource: enemy.dogTargetSource ?? null, canAttack: false, blockedWait: true });
    }

    if (!enemy.dogAlerted) {
      updatePatrol(enemy, dt);
      enemy.y = enemy.floorY ?? 590;
      return Object.freeze({ alerted: false, visible: false, heard: false, scent: false,
        targetX: null, canAttack: false, packRole: 'solo' });
    }

    const sensoryTarget = canSee ? playerCenterX : enemy.dogLastSeenX;
    const targetX = canSee && Number.isFinite(packTargetX) ? packTargetX : sensoryTarget;
    if (!ACTIVE_ATTACK_STATES.has(enemy.dogState) && canSee) enemy.dogState = 'approach';
    return Object.freeze({ alerted: true, visible: canSee, heard: !!heardTarget, scent: !!scentTarget,
      targetX: Number.isFinite(targetX) ? targetX : null,
      canAttack: canSee && packCanAttack !== false, packRole,
      targetSource: enemy.dogTargetSource || null });
  }

  return Object.freeze({ update, initializePatrol });
}

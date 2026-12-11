const DEFAULT_WINDUP = 0.38;
const ATTACK_RANGE = 148;
const ATTACK_MIN_RANGE = 0;
const RECOVER_DURATION = 0.42;

function blockedByWorld(segmentBlockedByWorld, enemy, targetBox, floorY) {
  const sourceX = enemy.x + (Number(enemy.w) || 48) * 0.5;
  const sourceY = enemy.y - (Number(enemy.h) || 54) * 0.72;
  const targetX = targetBox.x + targetBox.w * 0.5;
  const targetY = targetBox.y + targetBox.h * 0.5;
  return segmentBlockedByWorld(sourceX, sourceY, targetX, targetY, floorY) === true;
}

/**
 * Geist's committed close-range attack controller. It only starts after the
 * existing perception system confirms same-floor visibility; a clean world ray
 * is checked again here so generic guard suspicion timers cannot deadlock Geist. The
 * movement stage owns the actual lunge; its swept contact check owns the hit.
 */
export function createGeistAttackController({
  hurt = () => {}, addParticles = () => {}, tone = () => {}, sfxGeist = () => {},
  segmentBlockedByWorld = () => false, playerBox = () => null
} = {}) {
  if (typeof hurt !== 'function' || typeof addParticles !== 'function' ||
      typeof segmentBlockedByWorld !== 'function' || typeof playerBox !== 'function') {
    throw new TypeError('Geist attack controller requires shared damage, targeting and collision dependencies');
  }

  function updateGeist(enemy, {
    dt, player, playerBox: currentPlayerBox = playerBox(), sameLevel = false,
    hidden = true, canAttack = false, dx = Infinity, damageCooldown = 0,
    hostileTarget = null, visualFx = null, ground = 590
  } = {}) {
    if (!enemy || enemy.type !== 10 || enemy.dead || !Number.isFinite(dt) || dt < 0 || !player) return false;
    const step = Math.max(0, dt);
    enemy.geistAttackCooldown = Math.max(0, (Number(enemy.geistAttackCooldown) || 0) - step);
    enemy.diveCooldown = Math.max(0, (Number(enemy.diveCooldown) || 0) - step);
    const fx = Array.isArray(visualFx) ? visualFx : [];
    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    // Once a wind-up starts, keep its original target. A dead/missing enemy
    // must cancel the attack rather than silently retargeting the player.
    const targetKind = hostileTarget?.kind === 'enemy' || enemy.geistTargetKind === 'enemy' ? 'enemy' : 'player';
    const committedActor = targetKind === 'enemy'
      ? (hostileTarget?.actor ?? enemy._geistTargetActor ?? null) : null;
    const targetActor = committedActor && !committedActor.dead ? committedActor : null;
    const target = targetKind === 'enemy'
      ? (targetActor ? (hostileTarget?.box ?? {
          x: targetActor.x, y: (targetActor.floorY ?? targetActor.y ?? ground) - (Number(targetActor.h) || 54),
          w: Number(targetActor.w) || 42, h: Number(targetActor.h) || 54
        }) : null)
      : currentPlayerBox;
    const targetFloorY = targetKind === 'enemy'
      ? (Number.isFinite(hostileTarget?.floorY) ? hostileTarget.floorY
        : Number.isFinite(targetActor?.floorY) ? targetActor.floorY : NaN)
      : (Number.isFinite(hostileTarget?.floorY) ? hostileTarget.floorY
        : Number.isFinite(player.floorY) ? player.floorY : ground);
    const targetCenter = target && Number.isFinite(target.x) && Number.isFinite(target.w)
      ? target.x + target.w * 0.5
      : targetKind === 'player' ? player.x + (Number(player.w) || 42) * 0.5 : enemy.x;
    enemy.facingPlayer = targetCenter > enemy.x + (Number(enemy.w) || 48) * 0.5;
    const hasLine = !!target && Number.isFinite(targetFloorY) && Math.abs(targetFloorY - floorY) < 72 &&
      !blockedByWorld(segmentBlockedByWorld, enemy, target, floorY);
    const targetDx = targetCenter - (enemy.x + (Number(enemy.w) || 48) * 0.5);

    if (enemy.geistBlinkState) {
      enemy.attackPending = false;
      if (enemy.geistAttackState === 'windup') {
        enemy.geistAttackState = null;
        enemy.geistAttackTimer = 0;
        enemy.aim = 0;
      }
      return false;
    }

    if (enemy.geistAttackState === 'windup') {
      enemy.geistAttackTimer = Math.max(0, (Number(enemy.geistAttackTimer) || 0) - step);
      enemy.attackPending = true;
      enemy.aim = Math.max(Number(enemy.aim) || 0, .24);
      const targetSameLevel = targetKind === 'enemy' ? !!targetActor && Math.abs(targetFloorY - floorY) < 72 : sameLevel;
      const targetHidden = targetKind === 'enemy' ? false : hidden;
      if (!targetSameLevel || targetHidden || Math.abs(targetDx) > ATTACK_RANGE || !hasLine || (targetActor && targetActor.dead)) {
        enemy.geistAttackState = 'recover';
        enemy.geistAttackTimer = RECOVER_DURATION;
        enemy.attackPending = false;
        enemy.aim = 0;
        enemy._geistTargetActor = null;
        enemy.geistTargetKind = null;
        return false;
      }
      if (enemy.geistAttackTimer <= 0) {
        enemy.geistAttackState = 'strike';
        enemy.geistAttackTimer = .72;
        enemy.attackPending = false;
        enemy.aim = 0;
        enemy.diving = true;
        enemy.diveTime = 0;
        enemy.diveHit = false;
        enemy.geistAttackSequence = (Number(enemy.geistAttackSequence) || 0) + 1;
        fx.push({ kind: 'geistDistortion', x: enemy.x + enemy.w * .5,
          y: enemy.y - 42, life: .24, max: .24, radius: 42 });
        sfxGeist();
        tone(155, .11, 'sawtooth', .035);
        return true;
      }
      return true;
    }

    if (enemy.geistAttackState === 'strike') {
      if (!enemy.diving) {
        enemy.geistAttackState = 'recover';
        enemy.geistAttackTimer = RECOVER_DURATION;
        enemy.geistAttackCooldown = Math.max(Number(enemy.geistAttackCooldown) || 0, 2.7);
        enemy.attackPending = false;
        enemy.aim = 0;
      }
      return true;
    }

    if (enemy.geistAttackState === 'recover') {
      enemy.geistAttackTimer = Math.max(0, (Number(enemy.geistAttackTimer) || 0) - step);
      enemy.attackPending = false;
      enemy.aim = 0;
      if (enemy.geistAttackTimer <= 0) {
        enemy.geistAttackState = null;
        enemy.geistTargetKind = null;
        enemy._geistTargetActor = null;
      }
      return true;
    }

    const distance = Math.abs(targetDx);
    const targetSameLevel = targetKind === 'enemy' ? !!targetActor && Math.abs(targetFloorY - floorY) < 72 : sameLevel;
    const targetHidden = targetKind === 'enemy' ? false : hidden;
    const ready = targetSameLevel && !targetHidden && hasLine &&
      distance >= ATTACK_MIN_RANGE && distance <= ATTACK_RANGE &&
      (Number(enemy.stun) || 0) <= 0 && !enemy.diving &&
      enemy.geistAttackCooldown <= 0 && enemy.diveCooldown <= 0;
    if (!ready) {
      if (!targetSameLevel || targetHidden) {
        enemy.attackPending = false;
        enemy.aim = Math.max(0, (Number(enemy.aim) || 0) - step * 2.5);
      }
      return false;
    }

    enemy.geistAttackState = 'windup';
    enemy.geistTargetKind = targetKind;
    try {
      Object.defineProperty(enemy, '_geistTargetActor', { value: targetActor, writable: true, configurable: true, enumerable: false });
    } catch { enemy._geistTargetActor = targetActor; }
    enemy.geistAttackTimer = DEFAULT_WINDUP;
    enemy.attackPending = true;
    enemy.aim = .28;
    enemy.lookDir = enemy.facingPlayer ? 1 : -1;
    fx.push({ kind: 'geistDistortion', x: enemy.x + enemy.w * .5,
      y: enemy.y - 42, life: DEFAULT_WINDUP, max: DEFAULT_WINDUP, radius: 34 });
    sfxGeist();
    tone(225, .12, 'triangle', .025);
    return true;
  }

  return Object.freeze({ updateGeist });
}

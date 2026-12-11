const NON_REACTORS = new Set([5, 6, 10, 14]);

/** Resolve a visible, same-floor Geist threat for a non-turret enemy. */
export function findVisibleGeistThreat(enemy, enemies, {
  ground = 590, maxDistance = 620, floorTolerance = 78, isBlocked = () => false
} = {}) {
  if (!enemy || enemy.dead || NON_REACTORS.has(enemy.type) || !Array.isArray(enemies)) return null;
  const floor = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
  const x = enemy.x + (enemy.w || 0) * .5;
  const y = (enemy.y ?? floor) - (enemy.h || 60) * .58;
  let best = null;
  for (const geist of enemies) {
    if (!geist || geist.dead || geist.type !== 10 || geist.storyBossManaged === true) continue;
    const geistFloor = Number.isFinite(geist.floorY) ? geist.floorY : Number.isFinite(geist.y) ? geist.y : ground;
    if (Math.abs(geistFloor - floor) > floorTolerance) continue;
    const targetX = geist.x + (geist.w || 0) * .5;
    const targetY = (geist.y ?? geistFloor) - (geist.h || 72) * .5;
    const distance = Math.hypot(targetX - x, (targetY - y) * .65);
    if (distance > maxDistance || (best && distance >= best.distance)) continue;
    if (isBlocked(x, y, targetX, targetY, floor)) continue;
    best = { actor: geist, distance, x: targetX, y: targetY, floorY: geistFloor };
  }
  return best?.actor ?? null;
}

/** A stable target proxy lets legacy archetype controllers aim at a Geist actor. */
export function createActorTargetProxy(actor, ground = 590) {
  if (!actor) return null;
  const floorY = Number.isFinite(actor.floorY) ? actor.floorY : Number.isFinite(actor.y) ? actor.y : ground;
  const h = Math.max(24, Number(actor.h) || 54);
  return {
    x: Number(actor.x) || 0,
    y: floorY,
    w: Math.max(18, Number(actor.w) || 42),
    h,
    floorY,
    crouch: false,
    onGround: true,
    invuln: 0,
    knockbackVelocity: 0,
    knockbackTime: 0,
    actorRef: actor
  };
}

export function shouldCommanderRaiseGeistAlarm(enemy, threat, dt = 0) {
  if (!enemy || enemy.type !== 8 || enemy.ssRole !== 'commander-suppressor' || !threat) return false;
  enemy.geistAlarmCooldown = Math.max(0, (Number(enemy.geistAlarmCooldown) || 0) - Math.max(0, dt));
  if (enemy.geistAlarmCooldown > 0) return false;
  enemy.geistAlarmCooldown = 9.5;
  return true;
}

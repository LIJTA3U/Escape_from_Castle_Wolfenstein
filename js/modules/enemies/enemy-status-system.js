/**
 * Small deterministic status/timer updates shared by enemy archetypes.
 * Attack decisions and movement remain in enemy-update-system.
 */
export function advanceEnemyStatus(enemy, dt) {
  if (!enemy || !Number.isFinite(dt) || dt < 0) throw new TypeError('enemy status requires an enemy and non-negative dt');
  enemy.stun = Math.max(0, (enemy.stun || 0) - dt);
  enemy.teslaSlowTimer = Math.max(0, (enemy.teslaSlowTimer || 0) - dt);
  enemy.hit = Math.max(0, (enemy.hit || 0) - dt);
  enemy.returnFireBoostCooldown = Math.max(0, (enemy.returnFireBoostCooldown || 0) - dt);
  enemy.launchRecoil = Math.max(0, (enemy.launchRecoil || 0) - dt * 60);
  enemy.shieldFlash = Math.max(0, (enemy.shieldFlash || 0) - dt);
  enemy.shieldShotPhase = Math.max(0, (enemy.shieldShotPhase || 0) - dt * 3.8);
  enemy.turretRecoil = Math.max(0, (enemy.turretRecoil || 0) - dt * 3.8);
  enemy.turretShotFlash = Math.max(0, (enemy.turretShotFlash || 0) - dt);
  enemy.turretCharge = Math.max(0, (enemy.turretCharge || 0) - dt * 2.4);
  enemy.attackPhase = (enemy.attackPhase || 0) + dt;
  if ([0, 1, 2, 8, 12].includes(enemy.type)) {
    enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.alerted ? 7.2 : 3.8);
    enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 2.4);
  }
  return enemy;
}

/** Tesla exposure slows movement without freezing attack timers or animation. */
export function getEnemyMovementScale(enemy) {
  return enemy && (Number(enemy.teslaSlowTimer) || 0) > 0 ? 0.56 : 1;
}

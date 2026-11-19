/**
 * Small deterministic status/timer updates shared by enemy archetypes.
 * Attack decisions and movement remain in enemy-update-system.
 */
export function advanceEnemyStatus(enemy, dt) {
  if (!enemy || !Number.isFinite(dt) || dt < 0) throw new TypeError('enemy status requires an enemy and non-negative dt');
  enemy.stun = Math.max(0, (enemy.stun || 0) - dt);
  enemy.hit = Math.max(0, (enemy.hit || 0) - dt);
  enemy.launchRecoil = Math.max(0, (enemy.launchRecoil || 0) - dt * 60);
  enemy.attackPhase = (enemy.attackPhase || 0) + dt;
  if ([0, 1, 2, 8].includes(enemy.type)) {
    enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.alerted ? 7.2 : 3.8);
    enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 2.4);
  }
  return enemy;
}

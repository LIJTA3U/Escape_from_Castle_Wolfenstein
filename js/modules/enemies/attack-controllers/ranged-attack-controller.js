import { getSSRangedWindup } from '../enemy-attack-system.js';

/** Dedicated controller for ranged combat. */
export function createRangedAttackController(options = {}) {
  const { launchEnemyAttack } = options;
  function updateRanged(enemy, { dt, visible, dx, attackCover = false, launchEnemyAttack: launch = launchEnemyAttack, enemyType }) {
      if (!enemy || enemy.dead || !enemyType) return;
      if (enemy.attackPending) {
        if ((enemy.type === 5 || enemy.type === 6) && !visible) {
          // A remembered turret shot is cancelled if the line becomes obstructed
          // during its tell/charge rather than firing blindly through cover.
          enemy.attackPending = false;
          enemy.attackTimer = 0;
          enemy.turretCharge = 0;
          enemy.aim = 0;
          return;
        }
        enemy.attackTimer -= dt;
        if (enemy.type === 6) enemy.turretCharge = Math.max(0, Math.min(1, 1 - Math.max(0, enemy.attackTimer) / .58));
        if (enemy.attackTimer <= 0) {
          launch(enemy);
          enemy.attackPending = false;
          enemy.turretCharge = 0;
          enemy.fireCooldown = enemyType.fire * (enemy.type === 8 && enemy.ssSuppressing ? .68 : 1) * (enemy.attackCoverPending ? 1.25 : 1);
          enemy.attackCoverPending = false;
          enemy.aim = 0;
        }
      } else if (visible && enemy.stun <= 0 && !(enemy.type === 4 && Math.abs(dx) < 112)) {
        enemy.aim += dt;
        const baseAimTime = enemy.type === 11 ? 3.5 : enemy.type === 12 ? 1.05 : enemy.type === 10 ? 1.9 : enemy.type === 8 ? getSSRangedWindup(enemy) :
          enemy.type === 6 ? 1.7 : enemy.type === 3 ? 1.7 : enemy.type === 1 ? 1.0 : 3;
        const aimTime = baseAimTime * (attackCover ? 1.25 : 1);
        if (enemy.aim >= aimTime && enemy.fireCooldown <= 0 && !(enemy.type === 12 && enemy.shieldTurning)) {
          enemy.facingPlayer = true;
          if (enemy.type === 6 || enemy.type === 12) {
            enemy.attackPending = true;
            enemy.attackCoverPending = attackCover;
            enemy.attackTimer = (enemy.type === 12 ? .22 : .58) * (attackCover ? 1.25 : 1);
            enemy.aim = 0;
          } else {
            launch(enemy);
            enemy.fireCooldown = enemyType.fire * (enemy.type === 8 && enemy.ssSuppressing ? .68 : 1) * (attackCover ? 1.25 : 1);
            enemy.attackCoverPending = false;
            enemy.aim = 0;
          }
        }
      } else if (!enemy.attackPending && enemy.type !== 11) {
        enemy.aim = 0;
      }
    }
  return updateRanged;
}

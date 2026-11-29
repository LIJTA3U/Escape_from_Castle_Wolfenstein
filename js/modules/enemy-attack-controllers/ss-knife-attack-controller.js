import { SS_ATTACK_WINDUP } from '../enemy-attack-system.js';

/** Dedicated controller for ssknife combat. */
export function createSSKnifeAttackController(options = {}) {
  const { hurt, addParticles, tone } = options;
  function updateSSKnife(enemy, { dt, sameLevel, hidden, dx, player, damageCooldown, state, visualFx }) {
      if (!enemy || enemy.dead || enemy.type !== 8) return;
      if (sameLevel && !hidden && enemy.alerted && enemy.stun <= 0 && Math.abs(dx) < 86) {
        enemy.knifeCooldown = Math.max(0, (enemy.knifeCooldown || 0) - dt);
        if (enemy.knifeCooldown <= 0) {
          enemy.knifeWindup = (enemy.knifeWindup || 0) + dt;
          enemy.knifeSwing = Math.min(1, enemy.knifeWindup / SS_ATTACK_WINDUP.knife);
          if (enemy.knifeWindup >= SS_ATTACK_WINDUP.knife) {
            tone(360, .045, 'sawtooth', .035);
            visualFx.push({ kind: 'knifeArc', x: enemy.x + enemy.w * .5, y: enemy.y - 54, life: .2, max: .2 });
            if (damageCooldown <= 0 && Math.abs(dx) < 72) {
              hurt(); state.notice = 'УДАР НОЖОМ БОЙЦА СС';
              addParticles(player.x + player.w * .5, player.y - 38, '#d75b4d', 8);
              tone(105, .08, 'sawtooth', .035);
            }
            enemy.knifeWindup = 0;
            enemy.knifeSwing = 0;
            enemy.knifeCooldown = .82;
          }
        }
      } else {
        enemy.knifeWindup = 0;
        enemy.knifeSwing = 0;
      }
    }
  return updateSSKnife;
}

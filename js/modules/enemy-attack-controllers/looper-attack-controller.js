
import { getEnemyMovementScale } from '../enemy-status-system.js';

/** Dedicated controller for looper combat. */
export function createLooperAttackController(options = {}) {
  const { ground = 590, hurt, addParticles, sfxTesla } = options;
  function updateLooper(enemy, { dt, player, hidden, sameLevel, damageCooldown, enemyBullets, state }) {
      if (enemy.type !== 9 || enemy.dead || enemy.stun > 0) return;
      enemy.leapCooldown -= dt;
      enemy.teslaCooldown -= dt;
      const gap = enemy.x - player.x;
      const onSameLevel = typeof sameLevel === 'boolean' ? sameLevel : isEnemyOnPlayerFloor(enemy, player, ground, 62);
      if (enemy.charging) {
        enemy.chargeTimer -= dt;
        if (enemy.chargeTimer <= 0) {
          enemyBullets.push({ type: 'teslaPulse', x: enemy.x + enemy.w * .48, y: enemy.y - 7,
            vx: 0, vy: 0, life: .46, maxLife: .46, age: 0, hit: false, floorY: enemy.floorY ?? 590 });
          enemy.charging = false;
          enemy.teslaCooldown = 2.65;
          sfxTesla();
          addParticles(enemy.x + enemy.w * .5, enemy.y - 8, '#7ceaff', 16);
        }
      } else if (!enemy.leaping && onSameLevel && !hidden && gap > 56 && gap < 205 && enemy.teslaCooldown <= 0) {
        enemy.charging = true; enemy.chargeTimer = .62; enemy.aim = .01;
        state.notice = 'ЛОПЕР ЗАРЯЖАЕТ ТЕСЛА-ДИСК';
      }
      if (enemy.charging) enemy.aim = Math.max(.01, 1 - enemy.chargeTimer / .62);
      if (!enemy.charging && !enemy.leaping && onSameLevel && !hidden && gap > 205 && gap < 390 && enemy.leapCooldown <= 0) {
        enemy.leaping = true; enemy.leapTime = 0; enemy.aim = 0; sfxTesla();
      }
      if (enemy.leaping) {
        enemy.leapTime += dt;
        const t = Math.min(1, enemy.leapTime / .72);
        enemy.x -= 205 * getEnemyMovementScale(enemy) * dt;
        enemy.y = (enemy.floorY ?? 590) - Math.sin(t * Math.PI) * 150;
        if (t >= 1) {
          if (Math.abs(enemy.x - player.x) < 112 && onSameLevel && !hidden && damageCooldown <= 0) {
            hurt(); addParticles(player.x + 20, player.y - 20, '#a7f0ee', 12);
          } else if (Math.abs(enemy.x - player.x) < 145) {
            state.meleeCooldown = Math.max(state.meleeCooldown, .2);
          }
          enemy.y = enemy.floorY ?? 590;
          enemy.leaping = false;
          enemy.leapCooldown = 2.35;
          enemy.teslaCooldown = Math.max(enemy.teslaCooldown, .7);
        }
      }
    }
  return updateLooper;
}

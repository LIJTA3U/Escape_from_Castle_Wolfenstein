import { evaluateEnemyAwareness } from './enemy-perception.js';

/** Stage 2: update awareness from targeting facts; this stage never moves actors. */
export function createEnemyPerceptionStage() {
  return Object.freeze({
    update(enemy, targeting, { dt, detectionRate = 1 } = {}) {
      if (!enemy || !targeting || !Number.isFinite(dt) || dt < 0) {
        throw new TypeError('Enemy perception stage requires enemy, targeting facts and dt');
      }
      return evaluateEnemyAwareness(enemy, {
        sameLevel: targeting.sameLevel,
        hidden: targeting.hidden,
        dx: targeting.dx,
        range: targeting.range,
        playerX: targeting.playerCenterX,
        playerY: targeting.playerCenterY,
        enemyEyeY: targeting.enemyEyeY,
        dt,
        detectionRate
      });
    }
  });
}

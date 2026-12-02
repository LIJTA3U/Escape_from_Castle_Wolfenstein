import { advanceEnemyNavigation, advanceEnemyBuildingNavigation } from './enemy-navigation.js';

const RANGED_HOLD_TYPES = new Set([0, 1, 2, 3, 5, 6, 8, 12]);

/** Stage 4: consume an intent and perform locomotion/path traversal only. */
export function createEnemyNavigationStage() {
  return Object.freeze({
    update(enemy, intent, { dt } = {}) {
      if (!enemy || !intent || !Number.isFinite(dt) || dt < 0) {
        throw new TypeError('Enemy navigation stage requires enemy, intent and dt');
      }
      if (enemy.worldOccludedByBuildingId) {
        enemy.walkBlend = 0;
        enemy.aim = Math.max(0, (enemy.aim || 0) - dt * 2.4);
        return intent;
      }
      const holdFirePosition = intent.canAttack && intent.visible && RANGED_HOLD_TYPES.has(enemy.type);
      if (!holdFirePosition) {
        advanceEnemyNavigation(enemy, {
          dt,
          sameLevel: intent.sameLevel,
          visible: intent.visible,
          playerX: intent.targetX,
          holdFirePosition: false
        });
      } else {
        enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 4);
        enemy.facingPlayer = intent.targetX < enemy.x + enemy.w * .5;
      }
      return intent;
    },
    updateBuilding(enemy, options = {}) {
      if (enemy?.worldOccludedByBuildingId) return;
      advanceEnemyBuildingNavigation(enemy, options);
    }
  });
}

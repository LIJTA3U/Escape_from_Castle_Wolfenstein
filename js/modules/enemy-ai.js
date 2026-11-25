import { evaluateEnemyAwareness } from './enemy-perception.js';
import { getEnemyTargeting } from './enemy-targeting-system.js';
import { advanceEnemyNavigation, advanceEnemyBuildingNavigation } from './enemy-navigation.js';

/**
 * Enemy decision coordinator: derives target facts, updates awareness and steers
 * patrol/investigation state. It deliberately does not mutate attacks or health.
 */
export function createEnemyAISystem({ enemyTypes, ground = 590, hiddenBy } = {}) {
  if (!Array.isArray(enemyTypes) || typeof hiddenBy !== 'function') {
    throw new TypeError('Enemy AI requires enemy definitions and a concealment resolver');
  }

  function update(enemy, { dt, player, playerBox, buildings, hidden: hiddenOverride } = {}) {
    if (!enemy || !player || !playerBox || !Array.isArray(buildings) || !Number.isFinite(dt) || dt < 0) {
      throw new TypeError('Enemy AI update requires enemy, player, player box, buildings and dt');
    }
    const hidden = typeof hiddenOverride === 'boolean' ? hiddenOverride : !!hiddenBy(enemy, playerBox);
    const range = enemyTypes[enemy.type]?.range || 760;
    const targeting = getEnemyTargeting(enemy, playerBox, player, ground, hidden, range);
    const awareness = evaluateEnemyAwareness(enemy, {
      sameLevel: targeting.sameLevel,
      hidden,
      dx: targeting.dx,
      range,
      playerX: targeting.playerCenterX,
      dt
    });
    advanceEnemyNavigation(enemy, {
      dt,
      sameLevel: targeting.sameLevel,
      visible: awareness.visible,
      playerX: targeting.playerCenterX,
      player,
      buildings
    });
    return Object.freeze({
      ...targeting,
      visible: awareness.visible,
      alerted: awareness.alerted,
      canAttack: awareness.canAttack,
      awarenessState: awareness.state
    });
  }

  function updateBuildingNavigation(enemy, options = {}) {
    advanceEnemyBuildingNavigation(enemy, options);
  }

  return Object.freeze({ update, updateBuildingNavigation });
}

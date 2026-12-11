import { createEnemyTargetingStage } from './enemy-ai-targeting-stage.js';
import { createEnemyPerceptionStage } from './enemy-ai-perception-stage.js';
import { createEnemyDecisionStage } from './enemy-ai-decision-stage.js';
import { createEnemyNavigationStage } from './enemy-ai-navigation-stage.js';
import { triggerPlayerPortraitReaction } from '../player/player-state.js';

/**
 * Composition root for the four independent enemy-AI stages. The public update
 * method stays backwards compatible with EnemyUpdateSystem while the individual
 * stages are exposed for tests, profiling and future archetype-specific policies.
 */
export function createEnemyAISystem({ enemyTypes, ground = 590, hiddenBy, worldBlocked = () => false } = {}) {
  if (!Array.isArray(enemyTypes) || typeof hiddenBy !== 'function') {
    throw new TypeError('Enemy AI requires enemy definitions and a concealment resolver');
  }

  const targetingStage = createEnemyTargetingStage({ ground });
  const perceptionStage = createEnemyPerceptionStage();
  const decisionStage = createEnemyDecisionStage();
  const navigationStage = createEnemyNavigationStage();
  const stages = Object.freeze({
    targeting: targetingStage,
    perception: perceptionStage,
    decision: decisionStage,
    navigation: navigationStage
  });

  function update(enemy, { dt, player, playerBox, buildings, hidden: hiddenOverride, sightRangeScale = 1, detectionRate = 1 } = {}) {
    if (!enemy || !player || !playerBox || !Array.isArray(buildings) || !Number.isFinite(dt) || dt < 0) {
      throw new TypeError('Enemy AI update requires enemy, player, player box, buildings and dt');
    }
    const hidden = typeof hiddenOverride === 'boolean' ? hiddenOverride : !!hiddenBy(enemy, playerBox);
    const baseRange = enemyTypes[enemy.type]?.range || 760;
    // Dogs rely on scent/sound and Geist on its supernatural pulse; ordinary
    // visual perception is modulated by the player's live visibility signature.
    const scale = enemy.type === 7 || enemy.type === 10 ? 1
      : Math.max(0.7, Math.min(1.4, Number(sightRangeScale) || 1));
    const range = baseRange * scale;
    const targeting = targetingStage.update(enemy, { player, playerBox, hidden, range, worldBlocked });
    const perception = perceptionStage.update(enemy, targeting, { dt, detectionRate });
    if (perception.visualContact && perception.state === 'alert' && !enemy.playerPortraitSpottedReported) {
      if (!(player.portraitReaction === 'spotted' && (player.portraitReactionTimer || 0) > 0)) {
        triggerPlayerPortraitReaction(player, 'spotted', .68);
      }
      enemy.playerPortraitSpottedReported = true;
    } else if (!perception.recentVisualContact) {
      enemy.playerPortraitSpottedReported = false;
    }
    const intent = decisionStage.update(enemy, targeting, perception);
    // Canines have a dedicated patrol/chase/leap movement controller. Running
    // generic navigation here moved them a second time before their attack
    // controller, causing jitter and occasional jumps through thin blockers.
    if (enemy.type !== 7 && (enemy.navBlockedCooldown || 0) <= 0) navigationStage.update(enemy, intent, { dt });
    else if ((enemy.navBlockedCooldown || 0) > 0) enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 5);
    return Object.freeze({ ...targeting, ...perception, intent: intent.mode, targetX: intent.targetX });
  }

  function updateBuildingNavigation(enemy, options = {}) {
    navigationStage.updateBuilding(enemy, options);
  }

  return Object.freeze({ update, updateBuildingNavigation, stages });
}

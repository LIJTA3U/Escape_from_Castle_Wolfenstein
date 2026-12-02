import { getEnemyTargeting } from './enemy-targeting-system.js';

/** Stage 1: transform actor/world state into immutable target geometry facts. */
export function createEnemyTargetingStage({ ground = 590 } = {}) {
  return Object.freeze({
    update(enemy, { player, playerBox, hidden = false, range = 760 } = {}) {
      if (!enemy || !player || !playerBox) {
        throw new TypeError('Enemy targeting stage requires enemy, player and player box');
      }
      const facts = getEnemyTargeting(enemy, playerBox, player, ground, hidden, range);
      return Object.freeze({ ...facts, range });
    }
  });
}

import { applyDamage, claimDeath } from '../combat/damage-system.js';

/** Idempotent death transition; reward policy is delegated to enemy-rewards.js. */
export function createEnemyDeathSystem({ awardDeathRewards, onEvent = () => {}, onEnemyKilled = () => {} } = {}) {
  if (typeof awardDeathRewards !== 'function') {
    throw new TypeError('Enemy death system requires an enemy reward transaction');
  }

  function killEnemy(enemy, source = 'weapon') {
    if (!claimDeath(enemy)) return false;
    enemy.deathSource = source;
    if (enemy.storyBossManaged) onEvent('story-boss-defeated', { bossId: enemy.storyBossId, source });
    else awardDeathRewards(enemy, source);
    onEnemyKilled(enemy, source);
    return true;
  }

  function damageEnemy(enemy, amount, source = 'weapon') {
    const result = applyDamage(enemy, amount, source);
    if (result.applied > 0) onEvent('damage', { targetType: enemy?.type, amount: result.applied, source, hpAfter: result.hpAfter });
    // Ubermutant's upper knife is a damage reaction, not a free timed attack.
    // Queue one response only when the hit occurs during rage or crosses its threshold.
    if (enemy?.type === 11 && result.applied > 0 &&
        (enemy.uberRage || result.hpAfter <= Math.max(5, (enemy.maxHp || 34) * .28))) {
      enemy.uberDamageKnifePending = true;
    }
    if (result.lethal) killEnemy(enemy, source);
    return result;
  }

  return Object.freeze({ killEnemy, damageEnemy });
}

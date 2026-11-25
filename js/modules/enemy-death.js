import { applyDamage, claimDeath } from './damage-system.js';

/** Idempotent death transition; reward policy is delegated to enemy-rewards.js. */
export function createEnemyDeathSystem({ awardDeathRewards } = {}) {
  if (typeof awardDeathRewards !== 'function') {
    throw new TypeError('Enemy death system requires an enemy reward transaction');
  }

  function killEnemy(enemy, source = 'weapon') {
    if (!claimDeath(enemy)) return false;
    enemy.deathSource = source;
    awardDeathRewards(enemy, source);
    return true;
  }

  function damageEnemy(enemy, amount, source = 'weapon') {
    const result = applyDamage(enemy, amount, source);
    if (result.lethal) killEnemy(enemy, source);
    return result;
  }

  return Object.freeze({ killEnemy, damageEnemy });
}

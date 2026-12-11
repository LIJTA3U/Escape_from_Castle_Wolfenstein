/** Apply the explicit post-discharge / missed-leap Loper punish window. */
export function applyLooperCounterWindowDamage(enemy, amount, applyDamage, onCounterHit = () => {}) {
  if (typeof applyDamage !== 'function') throw new TypeError('Loper counter window requires the shared damage transaction');
  const counterOpen = enemy?.type === 9 && enemy.looperCounterWindowOpen === true &&
    (Number(enemy.looperCounterWindowTimer) || 0) > 0;
  const result = applyDamage(enemy, counterOpen ? amount * 1.5 : amount);
  if (counterOpen && result?.applied > 0) {
    enemy.looperCounterWindowOpen = false;
    enemy.looperCounterWindowTimer = 0;
    enemy.stun = Math.max(Number(enemy.stun) || 0, .78);
    enemy.recoverTimer = Math.max(Number(enemy.recoverTimer) || 0, .48);
    onCounterHit(enemy, result);
  }
  return result;
}

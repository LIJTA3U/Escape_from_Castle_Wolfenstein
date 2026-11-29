/** Wehrmacht soldiers share ranged combat; the SS elite retains a unique knife/squad path. */
export function createSoldierFamilyController(controllers = {}) {
  return Object.freeze({
    updateRanged: (...args) => controllers.updateRanged?.(...args),
    updateSSKnife: (...args) => controllers.updateSSKnife?.(...args),
    isUniqueSS: enemy => enemy?.type === 8
  });
}

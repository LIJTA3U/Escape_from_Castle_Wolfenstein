/** Turrets reuse projectile resolution but never receive mobile-infantry navigation. */
export function createTurretFamilyController(controllers = {}) {
  return Object.freeze({ updateRanged: (...args) => controllers.updateRanged?.(...args), mobile: false });
}

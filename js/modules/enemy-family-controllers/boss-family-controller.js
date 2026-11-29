/** Boss family owns heavyweight encounter attacks, independent of ordinary mutants. */
export function createBossFamilyController(controllers = {}) {
  return Object.freeze({ updateUbermutant: (...args) => controllers.updateUberMutant?.(...args) });
}

/** Mutant combat is split into its own family while each archetype keeps a dedicated controller. */
export function createMutantFamilyController(controllers = {}) {
  return Object.freeze({
    updateGrenadier: (...args) => controllers.updateGrenadierCoverGrenade?.(...args),
    updateHunter: (...args) => controllers.updateHunter?.(...args),
    updateSniffer: (...args) => controllers.updateSniffer?.(...args),
    updateLooper: (...args) => controllers.updateLooper?.(...args)
  });
}

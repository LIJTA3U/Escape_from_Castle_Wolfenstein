/** Beasts have sensory/pack locomotion and a dedicated attack state machine. */
export function createBeastFamilyController(controllers = {}) {
  return Object.freeze({ updateDog: (...args) => controllers.updateDog?.(...args), usesPackAI: true });
}

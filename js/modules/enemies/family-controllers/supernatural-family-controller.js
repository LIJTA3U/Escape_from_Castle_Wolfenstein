/** Geist locomotion, blink and melee pressure share the supernatural family. */
export function createSupernaturalFamilyController({ resolveBlink = null, updateGeist = null } = {}) {
  return Object.freeze({
    resolveBlink: (...args) => typeof resolveBlink === 'function' ? resolveBlink(...args) : null,
    updateGeist: (...args) => typeof updateGeist === 'function' ? updateGeist(...args) : false,
    mayIgnoreOrdinaryFlankCap: true,
    usesDedicatedLocomotion: true
  });
}

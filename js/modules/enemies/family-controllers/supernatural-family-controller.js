/** Geist movement and blink are a supernatural ability, not a soldier navigation policy. */
export function createSupernaturalFamilyController({ resolveBlink = null } = {}) {
  return Object.freeze({
    resolveBlink: (...args) => typeof resolveBlink === 'function' ? resolveBlink(...args) : null,
    mayIgnoreOrdinaryFlankCap: true,
    usesDedicatedLocomotion: true
  });
}

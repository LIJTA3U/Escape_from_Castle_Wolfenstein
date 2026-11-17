/**
 * Distinctive synthesized weapon sounds built on the shared Web Audio facade.
 * Call only after the game's normal user-gesture audio initialization.
 */
export function createWeaponAudio({ tone, sweep } = {}) {
  if (typeof tone !== 'function' || typeof sweep !== 'function') {
    throw new TypeError('Weapon audio requires tone and sweep callbacks');
  }

  function railCannonShot() {
    // Short capacitor charge, hard electrical discharge, then a low rail thump.
    sweep(210, 1450, 0.075, 'sine', 0.032);
    sweep(1850, 260, 0.155, 'sawtooth', 0.047, 0.045);
    sweep(115, 34, 0.23, 'triangle', 0.058, 0.052);
    sweep(2600, 620, 0.085, 'square', 0.012, 0.04);
    tone(58, 0.12, 'sine', 0.018);
  }

  return Object.freeze({ railCannonShot });
}

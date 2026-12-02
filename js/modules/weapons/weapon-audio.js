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
    // The energy cell re-seats after the discharge; this is the Rail Cannon's
    // own capacitor-cycle cue rather than a conventional detachable magazine.
    magazineSwap(5, 0.235);
  }

  // Per-weapon Foley profiles: Luger, SMG, shotgun, Storm Rifle, Panzerfaust,
  // Rail Cannon and Tesla Gun each have different mechanical pitch/texture.
  const profiles = [
    { load: [370, 175, 0.085], seat: [540, 790], click: [1180, 0.024] },
    { load: [260, 125, 0.115], seat: [390, 610], click: [920, 0.031] },
    { load: [190, 92, 0.14], seat: [290, 430], click: [670, 0.038] },
    { load: [315, 145, 0.105], seat: [450, 700], click: [1040, 0.027] },
    { load: [145, 68, 0.19], seat: [220, 360], click: [510, 0.045] },
    { load: [225, 58, 0.17], seat: [180, 1280], click: [1450, 0.022] },
    { load: [680, 240, 0.13], seat: [880, 1480], click: [1720, 0.026] }
  ];
  const profileFor = index => profiles[Math.max(0, Math.min(profiles.length - 1, Math.floor(Number(index) || 0)))];

  function reloadStart(index = 0) {
    const p = profileFor(index);
    sweep(p.load[0], p.load[1], p.load[2], index === 6 ? 'sine' : 'triangle', 0.031);
    tone(p.load[0] * 1.65, 0.035, 'square', 0.013, 0.055);
    if (index === 2 || index === 4) sweep(p.load[1] * 0.72, p.load[0] * 0.7, 0.075, 'sawtooth', 0.018, 0.08);
  }

  function magazineSwap(index = 0, delay = 0) {
    const p = profileFor(index);
    sweep(p.seat[0], p.seat[1], 0.055, index === 6 ? 'sine' : 'square', 0.022, delay);
    tone(p.seat[1] * 0.72, 0.032, 'triangle', 0.018, delay + 0.052);
    sweep(p.seat[1] * 1.28, p.seat[0] * 0.84, 0.045, 'triangle', 0.012, delay + 0.09);
  }

  function emptyClick(index = 0) {
    const p = profileFor(index);
    tone(p.click[0], p.click[1], 'square', 0.024);
    tone(p.click[0] * 0.63, 0.018, 'triangle', 0.012, 0.026);
  }

  return Object.freeze({ railCannonShot, reloadStart, magazineSwap, emptyClick });
}

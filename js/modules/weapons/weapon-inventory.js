/** Small inventory rules shared by pickups, weapon drops and weapon cycling. */
export function applyAmmoPickup(weapon, fraction = 0.45) {
  if (!weapon || !Number.isFinite(weapon.mag) || weapon.mag <= 0) {
    return { added: 0, ammo: weapon?.ammo ?? 0, reloads: weapon?.reloads ?? 0, reserve: false };
  }

  // Standard firearms and the Tesla Gun keep spare magazines in `reloads`.
  // Ammo pickups must not top up the magazine that is currently loaded.
  // Panzerfaust and Rail Cannon use single-shot charges and have no reload
  // action, so their pickups continue to restore charge directly.
  const usesReserveMagazines = Number.isFinite(weapon.reloads)
    && weapon.kind !== 'rocket' && weapon.kind !== 'rail';
  if (usesReserveMagazines) {
    const previous = Math.max(0, Math.floor(Number(weapon.reloads) || 0));
    const cap = Number.isFinite(weapon.maxReserve) ? Math.max(0, Math.floor(weapon.maxReserve)) : Infinity;
    weapon.reloads = Math.min(cap, previous + 1);
    return { added: weapon.reloads - previous, ammo: Math.max(0, Number(weapon.ammo) || 0), reloads: weapon.reloads, reserve: true };
  }

  const previous = Math.max(0, Number(weapon.ammo) || 0);
  const amount = Math.max(1, Math.ceil(weapon.mag * fraction));
  const cap = Number.isFinite(weapon.maxAmmo) ? Math.max(0, Math.floor(weapon.maxAmmo)) : weapon.mag;
  weapon.ammo = Math.min(cap, previous + amount);
  return { added: weapon.ammo - previous, ammo: weapon.ammo, reloads: weapon.reloads ?? 0, reserve: false };
}


/** Drop any unlocked weapon and preserve its loaded/reserve ammunition in the world pickup. */
export function dropWeapon({ weapon, weaponIndex, unlocked, player, allowDrop = true } = {}) {
  if (!allowDrop || !weapon || !Array.isArray(unlocked) || !player ||
      !Number.isInteger(weaponIndex) || weaponIndex < 0 || weaponIndex >= unlocked.length ||
      !unlocked[weaponIndex] || player.throwAnim > 0 || player.weaponThrown) return false;
  const payload = { ammo: Math.max(0, Math.floor(Number(weapon.ammo) || 0)),
    reloads: Math.max(0, Math.floor(Number(weapon.reloads) || 0)) };
  weapon.ammo = 0;
  weapon.reloads = 0;
  unlocked[weaponIndex] = false;
  player.weaponThrown = true;
  return payload;
}

/** Drop an empty selected weapon. Rail Cannon remains intentionally non-droppable. */
export function dropEmptyWeapon({ weapon, weaponIndex, unlocked, player, allowDrop = true } = {}) {
  if (!allowDrop || !weapon || weapon.ammo > 0 || !Array.isArray(unlocked) || !player
    || player.throwAnim > 0 || player.weaponThrown) return false;
  weapon.ammo = 0;
  weapon.reloads = 0;
  unlocked[weaponIndex] = false;
  player.weaponThrown = true;
  return true;
}

export function findNextUnlockedWeapon(currentIndex, direction, unlocked) {
  if (!Array.isArray(unlocked) || !unlocked.some(Boolean)) return -1;
  const step = direction < 0 ? -1 : 1;
  for (let offset = 1; offset <= unlocked.length; offset++) {
    const index = (currentIndex + step * offset + unlocked.length * 2) % unlocked.length;
    if (unlocked[index]) return index;
  }
  return -1;
}

export function collectWeaponPickup({ weaponIndex, weapons, unlocked, player, ammo, reloads } = {}) {
  const weapon = weapons?.[weaponIndex];
  if (!weapon || !Array.isArray(unlocked) || unlocked[weaponIndex]) return false;
  unlocked[weaponIndex] = true;
  const ammoCap = Number.isFinite(weapon.maxAmmo) ? Math.max(0, weapon.maxAmmo) : (weapon.kind === 'rail' ? 2 : weapon.mag);
  const pickupAmmo = weapon.kind === 'rail' ? 2 : weapon.mag;
  weapon.ammo = Math.min(ammoCap, Number.isFinite(ammo) ? Math.max(0, Math.floor(ammo)) : pickupAmmo);
  if (Number.isFinite(reloads) && Number.isFinite(weapon.reloads)) {
    const reserveCap = Number.isFinite(weapon.maxReserve) ? weapon.maxReserve : Infinity;
    weapon.reloads = Math.min(reserveCap, Math.max(0, Math.floor(reloads)));
  }
  player && (player.weaponThrown = false);
  if (player) {
    player.reloadTimer = 0;
    player.reloadTarget = -1;
    player.panzerLoadTimer = 0;
  }
  return true;
}

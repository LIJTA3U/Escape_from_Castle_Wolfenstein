/** Small inventory rules shared by pickups, weapon drops and weapon cycling. */
export function applyAmmoPickup(weapon, fraction = 0.45) {
  if (!weapon || !Number.isFinite(weapon.mag) || weapon.mag <= 0) {
    return { added: 0, ammo: weapon?.ammo ?? 0 };
  }
  const previous = Math.max(0, Number(weapon.ammo) || 0);
  const amount = Math.max(1, Math.ceil(weapon.mag * fraction));
  weapon.ammo = Math.min(weapon.mag, previous + amount);
  return { added: weapon.ammo - previous, ammo: weapon.ammo };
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

export function collectWeaponPickup({ weaponIndex, weapons, unlocked, player } = {}) {
  const weapon = weapons?.[weaponIndex];
  if (!weapon || !Array.isArray(unlocked)) return false;
  unlocked[weaponIndex] = true;
  weapon.ammo = weapon.mag;
  player && (player.weaponThrown = false);
  if (player) {
    player.reloadTimer = 0;
    player.reloadTarget = -1;
    player.panzerLoadTimer = 0;
  }
  return true;
}

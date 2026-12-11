/** Weapon-mass and velocity model for physical weapon throws. Speeds are game units/s. */
export const PLAYER_MAX_SPRINT_SPEED = 28.8;
export const THROWN_WEAPON_MASS = Object.freeze([0.96, 1.05, 1.22, 1.14, 1.42, 1.35, 1.30]);
export function calculateThrownWeaponDamage(weaponIndex, playerSpeed, { maxSpeed = PLAYER_MAX_SPRINT_SPEED } = {}) {
  if (!Number.isInteger(weaponIndex) || weaponIndex < 0 || weaponIndex >= THROWN_WEAPON_MASS.length) {
    throw new RangeError('weaponIndex must refer to one of the seven player weapons');
  }
  if (!Number.isFinite(playerSpeed) || !Number.isFinite(maxSpeed) || maxSpeed <= 0) {
    throw new TypeError('Thrown-weapon speed inputs must be finite and maxSpeed must be positive');
  }
  const speedRatio = Math.max(0, Math.min(1, Math.abs(playerSpeed) / maxSpeed));
  // At sprint speed even the lightest pistol delivers 5.42 damage: enough to
  // defeat a standard 5 HP SS soldier on a clean direct hit.
  const kineticFactor = 1.05 + 4.6 * speedRatio * speedRatio;
  return Number((THROWN_WEAPON_MASS[weaponIndex] * kineticFactor).toFixed(3));
}
export function calculateThrownWeaponVelocity(playerSpeed, facing = 1) {
  const ratio = Math.max(0, Math.min(1, Math.abs(Number(playerSpeed) || 0) / PLAYER_MAX_SPRINT_SPEED));
  const direction = facing < 0 ? -1 : 1;
  return { vx: direction * (4.8 + ratio * 5.2), vy: -1.65 - ratio * 0.35, speedRatio: ratio };
}

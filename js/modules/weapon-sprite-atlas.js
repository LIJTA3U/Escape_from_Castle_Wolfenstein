/**
 * Runtime sprite-sheet animation descriptors for the player's seven weapons.
 * The pixel frames are rasterized from the existing weapon-renderer vector
 * models, so the Canvas artwork remains the single source of visual truth.
 */
export const PLAYER_WEAPON_SPRITE_COUNT = 7;
export const PLAYER_WEAPON_SPRITE_ANIMATIONS = Object.freeze({
  idle: Object.freeze([
    Object.freeze({ x: 0, y: 0, angle: 0 })
  ]),
  aim: Object.freeze([
    Object.freeze({ x: 0, y: -1, angle: 0 })
  ]),
  fire: Object.freeze([
    Object.freeze({ x: -7, y: -1, angle: -0.085 }),
    Object.freeze({ x: -4, y: 0, angle: -0.045 }),
    Object.freeze({ x: 0, y: 0, angle: 0 })
  ]),
  reload: Object.freeze([
    Object.freeze({ x: -1, y: 2, angle: -0.16 }),
    Object.freeze({ x: -2, y: 5, angle: -0.32 }),
    Object.freeze({ x: -1, y: 6, angle: -0.28 }),
    Object.freeze({ x: 0, y: 2, angle: -0.08 })
  ]),
  panzerLoad: Object.freeze([
    Object.freeze({ x: -1, y: 2, angle: -0.12 }),
    Object.freeze({ x: -2, y: 5, angle: -0.24 }),
    Object.freeze({ x: 0, y: 2, angle: -0.08 })
  ])
});

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));

/** Select an individual pre-rasterized weapon frame from live player state. */
export function selectPlayerWeaponSpriteFrame({
  weaponIndex = 0, player = {}, aimAngle = 0
} = {}) {
  const index = Number.isInteger(weaponIndex) ? Math.max(0, Math.min(6, weaponIndex)) : 0;
  const panzerLoad = index === 4 ? Math.max(0, Number(player.panzerLoadTimer) || 0) : 0;
  const reload = Math.max(0, Number(player.reloadAnim) || 0);
  const fire = Math.max(0, Number(player.fireAnim) || 0);
  let animation = 'idle';
  let progress = 0;
  if (panzerLoad > 0) {
    animation = 'panzerLoad';
    progress = 1 - clamp01(panzerLoad / 0.46);
  } else if (reload > 0 && (player.reloadTarget == null || player.reloadTarget === index)) {
    animation = 'reload';
    progress = 1 - clamp01(reload / 0.82);
  } else if (fire > 0) {
    animation = 'fire';
    progress = 1 - clamp01(fire / 0.18);
  } else if (Math.abs(Number(aimAngle) || 0) > 0.08 || player.peekState?.active) {
    animation = 'aim';
  }
  const frames = PLAYER_WEAPON_SPRITE_ANIMATIONS[animation];
  const frame = animation === 'idle' || animation === 'aim'
    ? 0 : Math.min(frames.length - 1, Math.floor(progress * frames.length));
  return Object.freeze({ weaponIndex: index, animation, frame, ...frames[frame] });
}

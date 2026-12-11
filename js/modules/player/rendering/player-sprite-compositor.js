/**
 * Whole-cell presentation helper for the Blazkowicz Sprite renderer.
 * Body, hips and legs always come from one atlas cell with one 128x112 scale;
 * the equipped weapon and same-pose hand patches are independent overlays.
 */
export const PLAYER_SPRITE_CELL = Object.freeze({ width: 128, height: 112 });

export function drawPlayerSpriteComposition({
  ctx, atlas, frame, armed = false, drawWeapon = null, drawHands = null, x, top
} = {}) {
  if (!ctx || !atlas || !frame || !Number.isFinite(x) || !Number.isFinite(top)) return false;
  const { width, height } = PLAYER_SPRITE_CELL;
  atlas.draw(ctx, frame, x, top, width, height);
  if (armed) {
    const weaponPose = typeof drawWeapon === 'function' ? drawWeapon() : null;
    if (typeof drawHands === 'function') drawHands({ x, top, frame, weaponPose });
  }
  return true;
}

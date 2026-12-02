/**
 * Pure presentation helper for the Blazkowicz Sprite renderer.
 *
 * The equipped-weapon pose and locomotion cells share the canonical atlas and
 * the same 128x112 coordinate system. The upper portion is replaced at the
 * belt seam, then the selected weapon is drawn at the authored grip. Keeping
 * this composition out of player-renderer.js makes the rig independently
 * testable and prevents Canvas model code from sharing Sprite-specific state.
 */
export const PLAYER_SPRITE_CELL = Object.freeze({ width: 128, height: 112, armedSeamY: 80 });

export function drawPlayerSpriteComposition({
  ctx,
  atlas,
  frame,
  weaponReadyFrame,
  armed = false,
  drawWeapon = null,
  x,
  top
} = {}) {
  if (!ctx || !atlas || !frame || !Number.isFinite(x) || !Number.isFinite(top)) return false;

  const { width, height, armedSeamY } = PLAYER_SPRITE_CELL;
  if (armed && weaponReadyFrame) {
    const lowerFrame = { ...frame, sy: frame.sy + armedSeamY, sh: height - armedSeamY };
    const upperFrame = { ...weaponReadyFrame, sh: armedSeamY };
    atlas.draw(ctx, lowerFrame, x, top + armedSeamY, width, height - armedSeamY);
    atlas.draw(ctx, upperFrame, x, top, width, armedSeamY);
    if (typeof drawWeapon === 'function') drawWeapon();
    return true;
  }

  atlas.draw(ctx, frame, x, top, width, height);
  return true;
}

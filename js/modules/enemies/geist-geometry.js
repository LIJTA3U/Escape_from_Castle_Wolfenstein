/** Shared proportions for the current Geist renderer and its world-space hit zones. */
export const GEIST_WIDTH_SCALE = 1.1;
export const GEIST_SOURCE_CENTER_X = 56;

/**
 * Hit areas follow the current 0.375-scale Geist silhouette. The new width
 * multiplier is applied around the same visual centre as the renderer, leaving
 * hover height and attack length unchanged.
 */
export function getGeistHitboxes(enemy) {
  const x = Number(enemy?.x) || 0;
  const y = Number(enemy?.y) || 0;
  const actorWidth = Math.max(1, Number(enemy?.w) || 1);
  const baseBodyWidth = Math.min(37, Math.max(1, actorWidth - 3));
  const baseBodyCenter = 3 + baseBodyWidth / 2;
  const bodyWidth = baseBodyWidth * GEIST_WIDTH_SCALE;
  const body = {
    x: x + baseBodyCenter - bodyWidth / 2,
    y: y - 35,
    w: bodyWidth,
    h: 33
  };

  const baseHeadWidth = Math.max(1, actorWidth - 26);
  const baseHeadCenter = 10 + baseHeadWidth / 2;
  const headWidth = baseHeadWidth * GEIST_WIDTH_SCALE;
  const head = {
    x: x + baseHeadCenter - headWidth / 2,
    y: y - 54,
    w: headWidth,
    h: 19
  };
  return { body, head };
}

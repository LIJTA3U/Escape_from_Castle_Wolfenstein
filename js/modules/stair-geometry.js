/** Shared stair-flight geometry for rendering and actor traversal. */
export function interpolateStairFlight(fromX, toX, fromY, toY, progress) {
  const t = Math.max(0, Math.min(1, Number(progress) || 0));
  return {
    x: fromX + (toX - fromX) * t,
    y: fromY + (toY - fromY) * t,
    progress: t
  };
}

/**
 * Build visual tread rectangles around the same centerline followed by actors.
 * Coordinates are world-space when worldX is supplied, local-space otherwise.
 */
export function getStairFlightTreads({
  worldX = 0,
  link,
  floorYs,
  steps,
  treadHeight = 8,
  minimumWidth = 12
} = {}) {
  if (!link || !Array.isArray(floorYs)) return [];
  const fromY = floorYs[link.fromFloor];
  const toY = floorYs[link.toFloor];
  if (![worldX, link.fromX, link.toX, fromY, toY].every(Number.isFinite)) return [];
  const count = Math.max(1, Math.floor(Number(steps) || Math.ceil(Math.abs(toY - fromY) / 16)));
  const treadWidth = Math.max(minimumWidth, Math.abs(link.toX - link.fromX) / count + 6);
  return Array.from({ length: count }, (_, index) => {
    const progress = (index + 0.5) / count;
    const point = interpolateStairFlight(link.fromX, link.toX, fromY, toY, progress);
    return {
      x: worldX + point.x - treadWidth * 0.5,
      y: point.y - treadHeight,
      width: treadWidth,
      height: treadHeight,
      progress
    };
  });
}

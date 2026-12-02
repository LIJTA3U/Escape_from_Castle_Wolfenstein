/** Shared 2D placement guard for collectibles and enemy loot. */
const PLATFORM_TYPES = new Set([
  'bonus_platform', 'gothic_step', 'vertical_platform', 'fortress_lift', 'clockwork_lift'
]);

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isPickupPlacementClear(pickup, {
  obstacles = [], covers = [], ground = 590,
  allowSupportPlatformId = pickup?.platformId ?? null
} = {}) {
  if (!pickup || ![pickup.x, pickup.y, pickup.w, pickup.h, ground].every(Number.isFinite)
    || pickup.w <= 0 || pickup.h <= 0) return false;
  const box = { x: pickup.x, y: pickup.y, w: pickup.w, h: pickup.h };
  for (const obstacle of obstacles) {
    if (!obstacle || obstacle.dead || ![obstacle.x, obstacle.w, obstacle.h].every(Number.isFinite)) continue;
    if (obstacle.id != null && obstacle.id === allowSupportPlatformId
      && PLATFORM_TYPES.has(obstacle.type) && Number.isFinite(obstacle.platformY)
      && box.y + box.h <= obstacle.platformY - 2) continue;

    let bounds;
    if (obstacle.type === 'exterior_window' || obstacle.type === 'secret_weak_wall') {
      bounds = { x: obstacle.x, y: obstacle.y, w: obstacle.w, h: obstacle.h };
    } else if (obstacle.type === 'bypass_route') {
      // A bypass is an occupied sloped gantry envelope; reserve the whole volume.
      const routeTop = Number.isFinite(obstacle.platformY)
        ? Math.min(ground - obstacle.h, obstacle.platformY) : ground - obstacle.h;
      bounds = { x: obstacle.x, y: routeTop, w: obstacle.w, h: ground - routeTop };
    } else if (PLATFORM_TYPES.has(obstacle.type)) {
      const deckY = Number.isFinite(obstacle.platformY)
        ? obstacle.platformY : ground - obstacle.h;
      bounds = { x: obstacle.x, y: deckY - 5, w: obstacle.w, h: Math.max(10, obstacle.h + 5) };
    } else if (obstacle.type === 'tesla_generator') {
      // Generator coordinates store the floor baseline, not its top edge.
      bounds = { x: obstacle.x, y: ground - obstacle.h, w: obstacle.w, h: obstacle.h };
    } else if (obstacle.type === 'overhang') {
      bounds = { x: obstacle.x, y: ground - 148, w: obstacle.w, h: 54 };
    } else {
      const routeTop = Number.isFinite(obstacle.platformY)
        ? Math.min(ground - obstacle.h, obstacle.platformY) : ground - obstacle.h;
      bounds = { x: obstacle.x, y: routeTop, w: obstacle.w, h: ground - routeTop };
    }
    if (overlaps(box, bounds)) return false;
  }
  for (const cover of covers) {
    if (!cover || cover.blocksActors === false) continue;
    if (!Number.isFinite(cover.x) || !Number.isFinite(cover.w) || !Number.isFinite(cover.h)) continue;
    if (overlaps(box, { x: cover.x, y: ground - cover.h, w: cover.w, h: cover.h })) return false;
  }
  return true;
}

/** Try small horizontal offsets rather than dropping loot inside an obstacle. */
export function findPickupPlacement(pickup, options = {}) {
  if (isPickupPlacementClear(pickup, options)) return { ...pickup };
  const searchRadius = Math.max(0, Math.floor(options.searchRadius ?? 96));
  const step = Math.max(4, Math.floor(options.searchStep ?? 12));
  for (let distance = step; distance <= searchRadius; distance += step) {
    for (const direction of [1, -1]) {
      const candidate = { ...pickup, x: pickup.x + distance * direction };
      if (isPickupPlacementClear(candidate, options)) return candidate;
    }
  }
  return null;
}

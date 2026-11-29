/** Resolve a proposed building origin against buildings and blocking street covers. */
export function resolveBuildingSpawnX(proposedX, buildingWidth, buildings = [], gap = 96, blockers = []) {
  if (!Number.isFinite(proposedX) || !Number.isFinite(buildingWidth) || buildingWidth <= 0 ||
      !Number.isFinite(gap) || gap < 0 || !Array.isArray(buildings) || !Array.isArray(blockers)) {
    throw new TypeError('building placement requires finite bounds and a building list');
  }
  const occupied = [...buildings, ...blockers]
    .filter(item => item && Number.isFinite(item.x) && Number.isFinite(item.w) && item.w > 0)
    .sort((a, b) => a.x - b.x);
  let x = proposedX;
  // Buildings are intentionally placed to the right of the player. Move the
  // candidate beyond every occupied interval it intersects, including cases
  // where several debug/forced spawns happen in the same frame.
  for (let pass = 0; pass <= occupied.length; pass += 1) {
    const conflict = occupied.find(item =>
      x < item.x + item.w + gap && x + buildingWidth > item.x - gap);
    if (!conflict) return x;
    x = conflict.x + conflict.w + gap;
  }
  throw new Error('unable to resolve non-overlapping building placement');
}

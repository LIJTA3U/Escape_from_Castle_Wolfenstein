/**
 * Gate for new roadside obstacles, covers and long bypass set-pieces.
 * Existing actors and drops reserve their lane so a newly-created ramp cannot
 * appear around a dog or on top of a pickup after it has already spawned.
 */
export function isSpawnAreaClear({ game, ground = 590, left, right, ignore = null } = {}) {
  if (!game || !Number.isFinite(left) || !Number.isFinite(right) || right <= left) return false;
  if ((game.obstacles || []).some(obstacle => obstacle && obstacle !== ignore &&
      obstacle.x < right && obstacle.x + obstacle.w > left)) return false;
  if ((game.covers || []).some(cover => cover && cover.x < right && cover.x + cover.w > left)) return false;
  if ((game.buildings || []).some(building => left < building.x + building.w + 45 && right > building.x - 45)) return false;

  // These reservations are needed for long ramps/gantries only; small cover
  // pieces retain their previous density and do not unnecessarily suppress
  // unrelated spawns elsewhere in the level.
  if (right - left < 180) return true;
  const actorInLane = (game.enemies || []).some(actor => {
    if (!actor || actor.dead || !Number.isFinite(actor.x) || !Number.isFinite(actor.w)) return false;
    if (Math.abs((Number(actor.floorY) || Number(actor.y) || ground) - ground) > 72) return false;
    return actor.x < right && actor.x + actor.w > left;
  });
  if (actorInLane) return false;

  const pickupInLane = (game.pickups || []).some(item => {
    if (!item || item.collected || !Number.isFinite(item.x) || !Number.isFinite(item.w)) return false;
    if (Number(item.floorIndex) > 0) return false;
    const bottom = (Number(item.y) || ground) + (Number(item.h) || 30);
    if (bottom < ground - 190) return false;
    return item.x < right && item.x + item.w > left;
  });
  return !pickupInLane;
}

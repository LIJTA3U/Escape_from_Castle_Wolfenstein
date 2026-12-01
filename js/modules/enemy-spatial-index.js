/**
 * Per-simulation-step broad phase for enemy bodies.
 * A uniform horizontal grid plus floor bands keeps projectile, contact and
 * cover queries local instead of scanning the full enemy list for every hit.
 */
export function createEnemySpatialIndex(enemies = [], {
  cellSize = 160, floorBandSize = 80, ground = 590
} = {}) {
  const buckets = new Map();
  const memberships = new WeakMap();
  const insertionOrder = new WeakMap();
  let nextOrder = 0;
  const keyOf = (floorBand, cell) => `${floorBand}:${cell}`;

  function remove(actor) {
    const keys = memberships.get(actor);
    if (!keys) return;
    for (const key of keys) {
      const bucket = buckets.get(key);
      bucket?.delete(actor);
      if (bucket?.size === 0) buckets.delete(key);
    }
    memberships.delete(actor);
  }

  function update(actor) {
    if (!actor || typeof actor !== 'object') return;
    remove(actor);
    if (actor.dead || !Number.isFinite(actor.x) || !(Number(actor.w) > 0)) return;
    if (!insertionOrder.has(actor)) insertionOrder.set(actor, nextOrder++);
    const floorY = Number.isFinite(actor.floorY) ? actor.floorY : Number(actor.y) || ground;
    const floorBand = Math.floor(floorY / floorBandSize);
    const firstCell = Math.floor(actor.x / cellSize);
    const lastCell = Math.floor((actor.x + actor.w) / cellSize);
    const keys = [];
    for (let cell = firstCell; cell <= lastCell; cell += 1) {
      const key = keyOf(floorBand, cell);
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, bucket = new Set());
      bucket.add(actor);
      keys.push(key);
    }
    memberships.set(actor, keys);
  }

  function queryAabb(bounds, {
    floorY = ground, floorTolerance = 90, exclude = null
  } = {}) {
    if (!bounds || !Number.isFinite(bounds.left) || !Number.isFinite(bounds.right)) return [];
    const firstCell = Math.floor(bounds.left / cellSize);
    const lastCell = Math.floor(bounds.right / cellSize);
    const minBand = Math.floor((floorY - floorTolerance) / floorBandSize);
    const maxBand = Math.floor((floorY + floorTolerance) / floorBandSize);
    const found = new Set();
    for (let band = minBand; band <= maxBand; band += 1) {
      for (let cell = firstCell; cell <= lastCell; cell += 1) {
        const bucket = buckets.get(keyOf(band, cell));
        if (!bucket) continue;
        for (const actor of bucket) {
          if (actor !== exclude && !actor.dead && actor.x < bounds.right && actor.x + actor.w > bounds.left) {
            found.add(actor);
          }
        }
      }
    }
    return [...found].sort((a, b) => insertionOrder.get(a) - insertionOrder.get(b));
  }

  function isOccupied(box, source = null, floorTolerance = 44) {
    if (!box || !Number.isFinite(box.x) || !(box.w > 0)) return false;
    const floorY = Number.isFinite(source?.floorY) ? source.floorY : Number(source?.y) || ground;
    return queryAabb({ left: box.x, right: box.x + box.w }, {
      floorY, floorTolerance, exclude: source
    }).some(other => box.x < other.x + other.w - 3 && box.x + box.w > other.x + 3);
  }

  for (const actor of enemies) update(actor);
  return Object.freeze({ update, queryAabb, isOccupied });
}

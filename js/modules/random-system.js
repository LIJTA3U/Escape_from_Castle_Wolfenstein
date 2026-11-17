/**
 * Seedable deterministic pseudo-random generator (Mulberry32).
 * Separate instances can be used for simulation and cosmetic effects so rendering
 * frequency never changes gameplay outcomes.
 */
const DEFAULT_SEED = 0x5eed1234;
const UINT32_RANGE = 0x100000000;

export function normalizeSeed(seed = DEFAULT_SEED) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  if (typeof seed === 'bigint') return Number(seed & 0xffffffffn) >>> 0;

  const value = String(seed ?? DEFAULT_SEED);
  if (/^-?\d+$/.test(value.trim())) return Number(value) >>> 0;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRandomSystem({ seed = DEFAULT_SEED } = {}) {
  let initialSeed = normalizeSeed(seed);
  let state = initialSeed;

  function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
  }

  function range(min = 0, max = 1) {
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      throw new TypeError('random range bounds must be finite numbers');
    }
    return min + next() * (max - min);
  }

  function int(min, max) {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError('random integer range requires integers with max >= min');
    }
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new TypeError('random pick requires a non-empty array');
    }
    return items[int(0, items.length - 1)];
  }

  function chance(probability = 0.5) {
    if (!Number.isFinite(probability)) throw new TypeError('probability must be finite');
    return next() < Math.max(0, Math.min(1, probability));
  }

  function setSeed(value = DEFAULT_SEED) {
    initialSeed = normalizeSeed(value);
    state = initialSeed;
    return initialSeed;
  }

  function restoreState(value) {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
      throw new RangeError('random state must be an unsigned 32-bit integer');
    }
    state = value >>> 0;
    return state;
  }

  function fork(label) {
    return createRandomSystem({ seed: normalizeSeed(`${initialSeed}:${String(label)}`) });
  }

  return Object.freeze({
    next,
    range,
    int,
    pick,
    chance,
    setSeed,
    getSeed: () => initialSeed,
    getState: () => state,
    restoreState,
    fork
  });
}

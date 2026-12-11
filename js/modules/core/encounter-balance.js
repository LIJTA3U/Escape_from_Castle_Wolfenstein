/** Small, explicit encounter-frequency adjustments shared by world spawners. */
export const DOG_SPAWN_CHANCE_REDUCTION = 0.005;

/** Subtracts percentage points (not a relative percentage) from a probability. */
export function reduceSpawnChanceByPercentagePoints(probability, points = DOG_SPAWN_CHANCE_REDUCTION) {
  const value = Number(probability);
  const reduction = Number(points);
  if (!Number.isFinite(value) || !Number.isFinite(reduction) || value < 0 || value > 1 || reduction < 0) {
    throw new RangeError('Spawn probability and percentage-point reduction must be finite probabilities');
  }
  return Math.max(0, value - reduction);
}

/** One-roll Bernoulli test with the requested reduction; RNG consumption stays deterministic. */
export function rollReducedSpawnChance(random, probability, points = DOG_SPAWN_CHANCE_REDUCTION) {
  if (typeof random !== 'function') throw new TypeError('Spawn chance roll requires an RNG');
  return random() < reduceSpawnChanceByPercentagePoints(probability, points);
}

/**
 * Select uniformly from candidates while reducing only the preferred candidate's
 * original share by `points`; all other candidates retain their relative weights.
 * Uses one RNG sample, so deterministic seeded runs retain their consumption cadence.
 */
export function chooseWithReducedSpawnShare(candidates, preferred, random,
  points = DOG_SPAWN_CHANCE_REDUCTION) {
  if (!Array.isArray(candidates) || candidates.length < 2 || typeof random !== 'function') {
    throw new TypeError('Weighted encounter selection requires at least two candidates and an RNG');
  }
  const preferredCount = candidates.reduce((count, item) => count + (item === preferred ? 1 : 0), 0);
  if (!preferredCount || preferredCount === candidates.length) {
    return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
  }
  const preferredChance = reduceSpawnChanceByPercentagePoints(preferredCount / candidates.length, points);
  const roll = Math.max(0, Math.min(0.9999999999999999, Number(random()) || 0));
  if (roll < preferredChance) return preferred;
  const alternatives = candidates.filter(item => item !== preferred);
  const alternativeRoll = (roll - preferredChance) / (1 - preferredChance);
  const index = Math.min(alternatives.length - 1, Math.floor(alternativeRoll * alternatives.length));
  return alternatives[index];
}

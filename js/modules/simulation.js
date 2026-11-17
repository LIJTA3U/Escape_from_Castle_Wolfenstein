/**
 * Transitional simulation coordinator.
 *
 * Stage 3.1.1 deliberately wraps the existing world-update transaction rather
 * than splitting interdependent gameplay phases prematurely. The coordinator
 * owns the active-state gate and delta-time contract. Later stages can replace
 * the single update callback with ordered systems without changing game-loop.
 */
export function createSimulation({
  update,
  shouldUpdate = () => true,
  maxDelta = 0.05
} = {}) {
  if (typeof update !== 'function') {
    throw new TypeError('Simulation requires an update function');
  }
  if (typeof shouldUpdate !== 'function') {
    throw new TypeError('shouldUpdate must be a function');
  }
  if (!Number.isFinite(maxDelta) || maxDelta <= 0) {
    throw new RangeError('maxDelta must be a positive finite number');
  }

  function step(dt) {
    if (!shouldUpdate() || !Number.isFinite(dt) || dt <= 0) return false;
    update(Math.min(dt, maxDelta));
    return true;
  }

  return Object.freeze({ update: step });
}

/**
 * Simulation boundary between the fixed-step game loop and the world pipeline.
 * It owns the active-state gate and delta-time contract; ordered gameplay phases
 * are composed by WorldUpdateSystem so the browser loop stays domain-agnostic.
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

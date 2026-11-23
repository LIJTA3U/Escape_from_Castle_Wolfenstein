/** Fixed-step browser loop with bounded catch-up and visibility-aware suspension. */
export function createGameLoop({
  update,
  render,
  shouldUpdate = () => true,
  step = 1 / 60,
  maxFrameDelta = 0.1,
  maxSubSteps = 6,
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
  now = () => performance.now(),
  documentRef = typeof document === 'undefined' ? null : document
} = {}) {
  if (typeof update !== 'function' || typeof render !== 'function') {
    throw new TypeError('createGameLoop requires update and render callbacks');
  }
  if (!(step > 0) || !(maxFrameDelta >= step) || !(maxSubSteps >= 1)) {
    throw new RangeError('Invalid fixed-step game loop configuration');
  }

  let frameId = null;
  let running = false;
  let suspended = false;
  let previousTime = null;
  let accumulator = 0;
  let frameCount = 0;
  let simulatedTime = 0;

  const resetClock = () => { previousTime = null; accumulator = 0; };
  const tick = timestamp => {
    if (!running || suspended) return;
    const current = Number.isFinite(timestamp) ? timestamp : now();
    const rawDelta = previousTime === null ? 0 : Math.max(0, (current - previousTime) / 1000);
    previousTime = current;
    accumulator += Math.min(rawDelta, maxFrameDelta);

    if (shouldUpdate()) {
      let steps = 0;
      while (accumulator >= step && steps < maxSubSteps) {
        update(step);
        accumulator -= step;
        steps += 1;
        simulatedTime += step;
      }
      // Never carry a spiral-of-death backlog into the next frame.
      if (steps === maxSubSteps && accumulator >= step) accumulator = accumulator % step;
    } else {
      accumulator = 0;
    }

    render({ alpha: Math.max(0, Math.min(1, accumulator / step)), delta: Math.min(rawDelta, maxFrameDelta) });
    frameCount += 1;
    frameId = requestFrame(tick);
  };

  const onVisibilityChange = () => {
    if (!documentRef) return;
    if (documentRef.hidden) {
      suspended = true;
      if (frameId !== null) cancelFrame(frameId);
      frameId = null;
      resetClock();
    } else if (running) {
      suspended = false;
      resetClock();
      frameId = requestFrame(tick);
    }
  };

  function start() {
    if (running) return;
    running = true;
    suspended = !!documentRef?.hidden;
    resetClock();
    if (documentRef?.addEventListener) documentRef.addEventListener('visibilitychange', onVisibilityChange);
    if (!suspended) frameId = requestFrame(tick);
  }
  function stop() {
    if (!running) return;
    running = false;
    if (frameId !== null) cancelFrame(frameId);
    frameId = null;
    if (documentRef?.removeEventListener) documentRef.removeEventListener('visibilitychange', onVisibilityChange);
    resetClock();
  }
  function pause() {
    if (!running || suspended) return;
    suspended = true;
    if (frameId !== null) cancelFrame(frameId);
    frameId = null;
    resetClock();
  }
  function resume() {
    if (!running || !suspended || documentRef?.hidden) return;
    suspended = false;
    resetClock();
    frameId = requestFrame(tick);
  }

  return Object.freeze({ start, stop, pause, resume, get running() { return running; },
    get paused() { return suspended; }, get frameCount() { return frameCount; },
    get simulatedTime() { return simulatedTime; }, get accumulator() { return accumulator; } });
}

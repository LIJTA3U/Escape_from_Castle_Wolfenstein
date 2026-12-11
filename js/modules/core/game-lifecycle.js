/** Explicit game-state transitions and one-shot runtime disposal. */
const TRANSITIONS = Object.freeze({
  start: new Set(['playing']),
  playing: new Set(['paused', 'gameover', 'start']),
  paused: new Set(['playing', 'start']),
  gameover: new Set(['playing', 'start'])
});

export function createGameLifecycle({ getState, setState, resetRun, loop } = {}) {
  if (typeof getState !== 'function' || typeof setState !== 'function' ||
      typeof resetRun !== 'function' || !loop || typeof loop.stop !== 'function') {
    throw new TypeError('GameLifecycle requires state access, run reset and a game loop');
  }

  let disposed = false;
  const cleanups = new Set();

  function transition(next) {
    if (disposed) return false;
    const current = getState();
    if (current === next) return true;
    if (!TRANSITIONS[current]?.has(next)) return false;
    setState(next);
    return true;
  }

  let startInProgress = false;

  function startNewGame({ beforeTransition } = {}) {
    if (disposed || startInProgress) return false;
    const current = getState();
    // A second click while already playing must never reset a live run.
    if (current === 'playing' || !TRANSITIONS[current]?.has('playing')) return false;
    startInProgress = true;
    try {
      resetRun();
      if (typeof beforeTransition === 'function') beforeTransition();
      return transition('playing');
    } finally {
      startInProgress = false;
    }
  }

  function pause() { return transition('paused'); }
  function resume() { return getState() === 'paused' && transition('playing'); }
  function toMenu() { return transition('start'); }
  function gameOver() { return transition('gameover'); }

  function addCleanup(cleanup) {
    if (typeof cleanup !== 'function') throw new TypeError('Lifecycle cleanup must be a function');
    if (disposed) {
      cleanup();
      return () => {};
    }
    cleanups.add(cleanup);
    return () => cleanups.delete(cleanup);
  }

  function dispose() {
    if (disposed) return false;
    disposed = true;
    const errors = [];
    try { loop.stop(); } catch (error) { errors.push(error); }
    for (const cleanup of [...cleanups].reverse()) {
      try { cleanup(); } catch (error) { errors.push(error); }
    }
    cleanups.clear();
    if (errors.length) throw new AggregateError(errors, 'One or more game cleanup operations failed');
    return true;
  }

  return Object.freeze({
    startNewGame, pause, resume, toMenu, gameOver, addCleanup, dispose,
    get disposed() { return disposed; },
    get state() { return getState(); }
  });
}

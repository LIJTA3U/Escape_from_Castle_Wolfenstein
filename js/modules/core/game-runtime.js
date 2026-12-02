import { createSimulation } from './simulation.js';
import { createGameLoop } from './game-loop.js';
import { createGameLifecycle } from './game-lifecycle.js';
import { createRunSession } from './run-session.js';
import { createMenuController } from '../ui/menu-controller.js';

/** Final runtime composition: simulation, fixed-step loop, run lifecycle and menu. */
export function createGameRuntime({
  update, draw, getState, setState, gameState, runSessionOptions = {},
  menuOptions = {}, cleanups = [], performanceProfiler, getPerformanceSnapshot = () => ({}),
  windowRef = globalThis.window
} = {}) {
  if ([update, draw, getState, setState].some(callback => typeof callback !== 'function') || !gameState) {
    throw new TypeError('GameRuntime requires update/draw/state callbacks and game state');
  }
  const isPlaying = () => getState() === 'playing';
  const simulation = createSimulation({ update, shouldUpdate: isPlaying, maxDelta: .05 });
  const gameLoop = createGameLoop({
    update: dt => simulation.update(dt), render: draw, shouldUpdate: isPlaying,
    step: 1 / 60, maxFrameDelta: .1, maxSubSteps: 6,
    onFrameTiming: timing => {
      performanceProfiler?.record('loop.update', timing.updateMs);
      performanceProfiler?.record('loop.render', timing.renderMs);
      performanceProfiler?.record('loop.frame', timing.frameMs);
      performanceProfiler?.recordSlowFrame({ totalMs: timing.frameMs, updateMs: timing.updateMs, renderMs: timing.renderMs, ...getPerformanceSnapshot() });
    },
    shouldMeasureFrameTiming: () => !!performanceProfiler?.enabled
  });
  const runSession = createRunSession(runSessionOptions);
  const gameLifecycle = createGameLifecycle({ getState, setState, resetRun: runSession.reset, loop: gameLoop });
  const menuController = createMenuController({
    ...menuOptions,
    getGameLifecycle: () => gameLifecycle,
    draw
  });
  menuController.showOverlay('start');
  menuOptions.updateHud?.();
  cleanups.forEach(cleanup => gameLifecycle.addCleanup(cleanup));
  if (windowRef) windowRef.WolfGame = windowRef.WolfGame || {};
  if (windowRef?.WolfGame) windowRef.WolfGame.dispose = () => gameLifecycle.dispose();
  gameLoop.start();
  return Object.freeze({ simulation, gameLoop, runSession, gameLifecycle, menuController,
    dispose: () => gameLifecycle.dispose() });
}

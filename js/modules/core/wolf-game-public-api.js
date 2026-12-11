/** Exposes the supported developer-facing game controls without bloating bootstrap. */
export function attachWolfGamePublicApi(windowRef, { menuController, replayController, gameState, gameLifecycle, audioManager } = {}) {
  const api = windowRef.WolfGame || {};
  api.reportRuntimeError = detail => menuController?.showDiagnostic?.(detail || {});
  api.beginReplayRecording = (...args) => replayController?.beginReplayRecording?.(...args);
  api.stopReplayRecording = (...args) => replayController?.stopReplayRecording?.(...args);
  api.playReplay = (...args) => replayController?.playReplay?.(...args);
  api.stopReplay = (...args) => replayController?.stopReplay?.(...args);
  api.getReplayStatus = () => replayController?.getReplayStatus?.() || { recording: false, playing: false, tick: 0, lastReplayCommands: 0 };
  api.showMainMenu = () => {
    if (gameState?.state === 'playing') gameLifecycle?.pause?.();
    gameLifecycle?.toMenu?.();
    audioManager?.pauseMusic?.();
    menuController?.showOverlay?.('start');
  };
  windowRef.WolfGame = api;
  return api;
}

import { createDeterministicReplay } from './deterministic-replay.js';

/** Coordinates run-boundary input history and deterministic playback. */
export function createReplayController({
  getSeed = () => 0, applySeed = () => {}, getState = () => 'start', getTick = () => 0,
  getInputBus = () => null, getLifecycle = () => null, getMenuController = () => null,
  setNotice = () => {}, runtimeVersion = '4.75.0',
} = {}) {
  let inputHistory = [], inputHistorySeed = null, inputHistoryMode = 'endless';
  let playbackSession = null, playbackActive = false, lastLog = null;
  const clone = value => JSON.parse(JSON.stringify(value ?? {}));
  const replay = createDeterministicReplay({
    getSeed: () => inputHistorySeed ?? getSeed(),
    applySeed,
    dispatch: (command, payload = {}) => {
      const bus = getInputBus();
      if (command !== 'input' || !bus) return;
      if (payload.type === 'held') bus.setHeld(payload.control, 'replay', !!payload.active);
      else if (payload.type === 'trigger') bus.triggerReplay(payload.command, ...(Array.isArray(payload.args) ? payload.args : []));
      else if (payload.type === 'aim') bus.setAim(payload, { replay: true });
      else if (payload.type === 'aimActive') bus.setAimActive(!!payload.active, { replay: true });
    },
  });

  function onRunStart(mode = 'endless') {
    inputHistory = [];
    inputHistorySeed = getSeed();
    inputHistoryMode = mode === 'story' ? 'story' : 'endless';
  }
  function onCommand(type, payload = {}) {
    if (getState() !== 'playing' || playbackActive) return false;
    if (type === 'trigger' && ['pause', 'restart', 'cinematicSkip'].includes(payload?.command)) return false;
    const tick = Math.max(0, Math.round(getTick() * 60));
    const safePayload = clone(payload);
    inputHistory.push({ tick, type, payload: safePayload });
    if (inputHistory.length > 120000) inputHistory.splice(0, inputHistory.length - 120000);
    if (replay.recording) replay.record('input', { type, ...safePayload }, tick);
    return true;
  }
  function beginReplayRecording(metadata = {}) {
    if (getState() !== 'playing') throw new Error('Replay recording can only begin during gameplay');
    playbackSession = null;
    playbackActive = false;
    getInputBus()?.setReplayOnly?.(false);
    const log = replay.begin({
      runtimeVersion, mode: inputHistoryMode,
      initialHeld: {}, initialAim: { point: null, active: false }, ...metadata,
    });
    for (const entry of inputHistory) replay.record('input', { type: entry.type, ...entry.payload }, entry.tick);
    return log;
  }
  function stopReplayRecording() {
    lastLog = replay.stop();
    return lastLog;
  }
  function playReplay(log) {
    if (!log || log.version !== 1 || !Array.isArray(log.commands)) throw new TypeError('Invalid replay log');
    if (replay.recording) lastLog = replay.stop();
    playbackSession = null;
    playbackActive = true;
    getInputBus()?.setReplayOnly?.(true);
    try {
      playbackSession = replay.replay(log, { reset: () => {
        const lifecycle = getLifecycle();
        if (getState() === 'playing') lifecycle?.pause?.();
        if (getState() === 'paused' || getState() === 'gameover') lifecycle?.toMenu?.();
        if (getState() !== 'start') throw new Error(`Cannot start replay from state: ${getState()}`);
        const mode = log.metadata?.mode === 'story' ? 'story' : 'endless';
        if (!getMenuController()?.startGame?.(mode, { continueCampaign: true })) {
          throw new Error('The game could not start the replay session');
        }
        const bus = getInputBus();
        bus?.releaseAll?.();
        for (const [control, active] of Object.entries(log.metadata?.initialHeld || {})) {
          if (active) bus?.setHeld?.(control, 'replay', true);
        }
        const aim = log.metadata?.initialAim;
        if (aim?.point) bus?.setAim?.(aim.point, { replay: true });
        bus?.setAimActive?.(!!aim?.active, { replay: true });
      }});
      setNotice(`REPLAY · ${log.commands.length} КОМАНД`, 2.5);
      return { ok: true, commands: log.commands.length, seed: log.seed };
    } catch (error) {
      playbackSession = null;
      playbackActive = false;
      getInputBus()?.releaseAll?.();
      getInputBus()?.setReplayOnly?.(false);
      throw error;
    }
  }
  function stopReplay() {
    const active = !!playbackSession;
    playbackSession = null;
    playbackActive = false;
    getInputBus()?.releaseAll?.();
    getInputBus()?.setReplayOnly?.(false);
    if (active) setNotice('REPLAY ОСТАНОВЛЕН', 1.8);
    return active;
  }
  function step() {
    if (!playbackSession) return false;
    playbackSession.step();
    if (playbackSession.complete) {
      playbackSession = null;
      playbackActive = false;
      getInputBus()?.releaseAll?.();
      getInputBus()?.setReplayOnly?.(false);
      setNotice('REPLAY ЗАВЕРШЁН', 2.4);
    }
    return true;
  }
  function getReplayStatus() {
    return { recording: replay.recording, playing: !!playbackSession,
      tick: playbackSession?.tick ?? 0, lastReplayCommands: lastLog?.commands?.length ?? 0 };
  }
  return Object.freeze({ onRunStart, onCommand, beginReplayRecording, stopReplayRecording, playReplay,
    stopReplay, step, getReplayStatus });
}

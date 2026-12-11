/** Seeded input recording/replay helper. Inputs are commands, never frame-rate-dependent key events. */
export function createDeterministicReplay({ getSeed = () => 0, applySeed = () => {}, dispatch = () => {} } = {}) {
  if (typeof getSeed !== 'function' || typeof applySeed !== 'function' || typeof dispatch !== 'function') {
    throw new TypeError('DeterministicReplay requires seed and command callbacks');
  }
  let recording = null;
  function begin(metadata = {}) {
    recording = { version: 1, seed: getSeed(), metadata: structuredCloneSafe(metadata), commands: [] };
    return recording;
  }
  function record(command, payload = {}, tick = 0) {
    if (!recording) return false;
    if (typeof command !== 'string' || !command || !Number.isInteger(tick) || tick < 0) return false;
    recording.commands.push(Object.freeze({ tick, command, payload: structuredCloneSafe(payload) }));
    return true;
  }
  function stop() {
    const result = recording ? structuredCloneSafe(recording) : null;
    recording = null;
    if (result) result.commands.sort((a,b) => a.tick - b.tick);
    return result;
  }
  function replay(log, { reset = () => {} } = {}) {
    if (!log || log.version !== 1 || !Array.isArray(log.commands)) throw new TypeError('Unsupported replay log');
    reset(); applySeed(log.seed);
    const commands = [...log.commands].sort((a,b) => a.tick - b.tick);
    let index = 0, tick = 0;
    return Object.freeze({
      step() { while (index < commands.length && commands[index].tick <= tick) { const item = commands[index++]; dispatch(item.command, structuredCloneSafe(item.payload)); } tick++; return index < commands.length; },
      get tick() { return tick; }, get complete() { return index >= commands.length; },
      run(maxTicks = 100000) { let count = 0; while (index < commands.length && count++ < maxTicks) this.step(); return { ticks: tick, commands: index, complete: index >= commands.length }; }
    });
  }
  function structuredCloneSafe(value) { return JSON.parse(JSON.stringify(value ?? null)); }
  return Object.freeze({ begin, record, stop, replay, get recording() { return !!recording; } });
}

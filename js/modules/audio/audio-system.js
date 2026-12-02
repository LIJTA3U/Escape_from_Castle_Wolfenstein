/** Low-level Web Audio output for effects; lifecycle and music are owned by AudioManager. */
export function createAudioSystem(isEnabled = () => true) {
  let context = null;
  let masterBus = null;
  let effectsBus = null;
  let enabledOverride = null;
  let masterVolume = 1;
  let effectsVolume = 0.9;

  const enabled = () => enabledOverride == null ? !!isEnabled() : enabledOverride;
  const setParam = (param, value, ctx) => {
    if (!param) return;
    const next = Math.max(0, Math.min(1, Number(value) || 0));
    if (typeof param.setTargetAtTime === 'function' && ctx) {
      param.setTargetAtTime(next, ctx.currentTime, 0.025);
    } else {
      param.value = next;
    }
  };

  function ensure() {
    if (!context) {
      const host = globalThis.window || globalThis;
      const AudioContextCtor = host.AudioContext || host.webkitAudioContext;
      if (typeof AudioContextCtor !== 'function') return null;
      context = new AudioContextCtor();
      masterBus = context.createGain();
      effectsBus = context.createGain();
      effectsBus.connect(masterBus);
      masterBus.connect(context.destination);
      setParam(masterBus.gain, masterVolume, context);
      setParam(effectsBus.gain, enabled() ? effectsVolume : 0, context);
    }
    if (context.state === 'suspended') {
      const resumed = context.resume?.();
      resumed?.catch?.(() => {});
    }
    return context;
  }

  function tone(frequency = 220, duration = .08, type = 'square', volume = .035) {
    if (!enabled()) return;
    const ctx = ensure();
    if (!ctx || !Number.isFinite(duration) || duration <= 0) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const allowed = ['sine', 'square', 'sawtooth', 'triangle'];
    oscillator.type = allowed.includes(type) ? type : 'square';
    oscillator.frequency.value = Math.max(1, Number(frequency) || 1);
    const now = ctx.currentTime;
    const peak = Math.max(.0001, Math.min(1, Number(volume) || .0001));
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(gain).connect(effectsBus);
    oscillator.start(now);
    oscillator.stop(now + duration + .01);
  }

  function sweep(from, to, duration, type = 'sawtooth', volume = .025, delay = 0) {
    if (!enabled()) return;
    const ctx = ensure();
    if (!ctx || !Number.isFinite(duration) || duration <= 0) return;
    const now = ctx.currentTime + Math.max(0, Number(delay) || 0);
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const allowed = ['sine', 'square', 'sawtooth', 'triangle'];
    oscillator.type = allowed.includes(type) ? type : 'sawtooth';
    oscillator.frequency.setValueAtTime(Math.max(1, Number(from) || 1), now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, Number(to) || 1), now + duration);
    const peak = Math.max(.0001, Math.min(1, Number(volume) || .0001));
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(gain).connect(effectsBus);
    oscillator.start(now);
    oscillator.stop(now + duration + .01);
  }

  function setEnabled(value) {
    enabledOverride = !!value;
    if (context) setParam(effectsBus?.gain, enabled() ? effectsVolume : 0, context);
  }

  function setEffectsVolume(value) {
    effectsVolume = Math.max(0, Math.min(1, Number(value) || 0));
    if (context) setParam(effectsBus?.gain, enabled() ? effectsVolume : 0, context);
  }

  function setMasterVolume(value) {
    masterVolume = Math.max(0, Math.min(1, Number(value) || 0));
    if (context) setParam(masterBus?.gain, masterVolume, context);
  }

  function dispose() {
    const current = context;
    context = null;
    masterBus = null;
    effectsBus = null;
    if (current && typeof current.close === 'function') {
      const closed = current.close();
      closed?.catch?.(() => {});
    }
  }

  return Object.freeze({ ensure, tone, sweep, setEnabled, setEffectsVolume, setMasterVolume, dispose });
}

/** Low-level Web Audio output for effects; lifecycle and music are owned by AudioManager. */
export function createAudioSystem(isEnabled = () => true) {
  let context = null;
  let masterBus = null;
  let effectsBus = null;
  let enabledOverride = null;
  let masterVolume = 1;
  let effectsVolume = 0.9;
  const maxVoices = 32;
  const activeVoices = new Set();
  function reserveVoice(node, priority = 0) {
    if (activeVoices.size >= maxVoices) {
      let weakest = null;
      for (const voice of activeVoices) if (!weakest || voice.priority < weakest.priority ||
        (voice.priority === weakest.priority && voice.startedAt < weakest.startedAt)) weakest = voice;
      if (!weakest || weakest.priority > priority) return false;
      try { weakest.node.stop(); } catch {}
      activeVoices.delete(weakest);
    }
    const voice = { node, priority: Number(priority) || 0, startedAt: context?.currentTime || 0 };
    activeVoices.add(voice);
    node.addEventListener?.('ended', () => activeVoices.delete(voice), { once: true });
    if (!node.addEventListener) node.onended = () => activeVoices.delete(voice);
    return true;
  }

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

  function tone(frequency = 220, duration = .08, type = 'square', volume = .035, priority = 0) {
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
    if (!reserveVoice(oscillator, priority)) return;
    oscillator.start(now);
    oscillator.stop(now + duration + .01);
  }

  function noise(duration = .22, volume = .014, cutoff = 1450, priority = 0) {
    if (!enabled()) return;
    const ctx = ensure();
    if (!ctx || !Number.isFinite(duration) || duration <= 0 || typeof ctx.createBuffer !== 'function') return;
    const safeDuration = Math.max(.035, Math.min(.8, duration));
    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * safeDuration));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      const fade = Math.pow(1 - index / frameCount, 1.6);
      channel[index] = (Math.random() * 2 - 1) * fade;
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.value = Math.max(180, Math.min(6000, Number(cutoff) || 1450));
    filter.Q.value = .72;
    const peak = Math.max(.0001, Math.min(.2, Number(volume) || .0001));
    gain.gain.setValueAtTime(.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(peak, ctx.currentTime + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + safeDuration);
    source.buffer = buffer;
    source.connect(filter).connect(gain).connect(effectsBus);
    if (!reserveVoice(source, priority)) return;
    source.start(ctx.currentTime);
    source.stop(ctx.currentTime + safeDuration + .01);
  }

  function sweep(from, to, duration, type = 'sawtooth', volume = .025, delay = 0, priority = 0) {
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
    if (!reserveVoice(oscillator, priority)) return;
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

  function suspend() {
    if (!context || context.state !== 'running' || typeof context.suspend !== 'function') return false;
    const pending = context.suspend();
    pending?.catch?.(() => {});
    return true;
  }

  function resume() {
    if (!context || context.state !== 'suspended' || typeof context.resume !== 'function') return false;
    const pending = context.resume();
    pending?.catch?.(() => {});
    return true;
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

  return Object.freeze({ ensure, tone, sweep, noise, setEnabled, setEffectsVolume, setMasterVolume, suspend, resume, dispose });
}

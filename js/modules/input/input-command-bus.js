/**
 * One input command boundary for keyboard, mouse and touch.
 * Held values are source-counted so overlapping devices/pointers cannot cancel
 * each other when only one source is released.
 */
const HELD_CONTROLS = new Set([
  'forward', 'backward', 'shift', 'crouch', 'peek', 'jump', 'climb', 'fire',
  'aimUp', 'aimDown', 'aimUpDiag', 'aimDownDiag', 'climb'
]);

export function createInputCommandBus({ keys, handlers = {}, onCommand = () => {}, onAim = () => {}, onAimActive = () => {} } = {}) {
  if (!keys || typeof keys !== 'object') throw new TypeError('input command bus requires shared key state');
  const sources = new Map();
  let locked = false;
  let replayOnly = false;
  let aimPoint = null;
  let aimActive = false;
  const publish = (name, payload) => { try { onCommand(name, payload); } catch { /* telemetry must never break input */ } };
  const actions = Object.freeze({
    move: (direction, source, active) => setHeld(direction === 'backward' ? 'backward' : 'forward', source, active),
    jump: (source, active) => setHeld('jump', source, active),
    crouch: (source, active) => setHeld('crouch', source, active),
    aim: (direction, source, active) => setHeld(direction, source, active),
    fire: (source, active) => setHeld('fire', source, active),
    peek: (source, active) => setHeld('peek', source, active),
    reload: () => trigger('reload'),
    interact: () => trigger('interact'),
    switchWeapon: direction => trigger('switchWeapon', direction),
    grenade: () => trigger('grenade'),
    throwStone: () => trigger('throwStone'),
    melee: () => trigger('melee'),
    toggleMeleeWeapon: () => trigger('toggleMeleeWeapon')
  });

  function setHeld(control, source, active) {
    if (locked || (replayOnly && source !== 'replay') || !HELD_CONTROLS.has(control) || source == null) return false;
    let owners = sources.get(control);
    if (!owners) sources.set(control, owners = new Set());
    const wasActive = owners.size > 0;
    if (active) owners.add(source); else owners.delete(source);
    const isActive = owners.size > 0;
    keys[control] = isActive;
    if (!owners.size) sources.delete(control);
    if (wasActive !== isActive) publish('held', { control, active: isActive });
    return true;
  }
  function clearSource(source) {
    for (const [control, owners] of sources) {
      const wasActive = owners.size > 0;
      if (owners.delete(source)) keys[control] = owners.size > 0;
      if (wasActive && !owners.size) publish('held', { control, active: false });
      if (!owners.size) sources.delete(control);
    }
  }
  function triggerInternal(command, args, fromReplay = false) {
    if ((locked && command !== 'cinematicSkip') || (replayOnly && !fromReplay)) return false;
    const handler = handlers[command];
    if (typeof handler !== 'function') return false;
    handler(...args);
    if (!fromReplay) publish('trigger', { command, args });
    return true;
  }
  function trigger(command, ...args) { return triggerInternal(command, args, false); }
  function triggerReplay(command, ...args) { return triggerInternal(command, args, true); }
  function releaseAll() {
    for (const control of sources.keys()) {
      if (keys[control]) publish('held', { control, active: false });
      keys[control] = false;
    }
    sources.clear();
  }
  function setAim(point, { replay = false } = {}) {
    if ((replayOnly && !replay) || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
    const next = { x: Math.round(point.x), y: Math.round(point.y) };
    if (aimPoint && Math.hypot(next.x - aimPoint.x, next.y - aimPoint.y) < 4) return false;
    aimPoint = next;
    onAim(next);
    publish('aim', next);
    return true;
  }
  function setAimActive(value, { replay = false } = {}) {
    if (replayOnly && !replay) return false;
    const next = !!value;
    if (next === aimActive) return false;
    aimActive = next;
    onAimActive(next);
    publish('aimActive', { active: next });
    return true;
  }
  function setReplayOnly(value) {
    replayOnly = !!value;
    if (replayOnly) releaseAll();
    return replayOnly;
  }
  function setLocked(value) {
    locked = !!value;
    if (locked) releaseAll();
    return locked;
  }
  return Object.freeze({ setHeld, clearSource, trigger, triggerReplay, releaseAll, setLocked, setReplayOnly, setAim, setAimActive, actions,
    isLocked: () => locked, isReplayOnly: () => replayOnly, isHeld: control => !!keys[control], getActiveSources: control => sources.get(control)?.size || 0,
    getHeldState: () => Object.fromEntries([...HELD_CONTROLS].map(control => [control, !!keys[control]])),
    getAimState: () => ({ point: aimPoint ? { ...aimPoint } : null, active: aimActive }) });
}

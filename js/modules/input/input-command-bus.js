/**
 * One input command boundary for keyboard, mouse and touch.
 * Held values are source-counted so overlapping devices/pointers cannot cancel
 * each other when only one source is released.
 */
const HELD_CONTROLS = new Set([
  'forward', 'backward', 'shift', 'crouch', 'peek', 'jump', 'climb', 'fire',
  'aimUp', 'aimDown', 'aimUpDiag', 'aimDownDiag', 'climb'
]);

export function createInputCommandBus({ keys, handlers = {} } = {}) {
  if (!keys || typeof keys !== 'object') throw new TypeError('input command bus requires shared key state');
  const sources = new Map();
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
    if (!HELD_CONTROLS.has(control) || source == null) return false;
    let owners = sources.get(control);
    if (!owners) sources.set(control, owners = new Set());
    if (active) owners.add(source); else owners.delete(source);
    keys[control] = owners.size > 0;
    if (!owners.size) sources.delete(control);
    return true;
  }
  function clearSource(source) {
    for (const [control, owners] of sources) {
      if (owners.delete(source)) keys[control] = owners.size > 0;
      if (!owners.size) sources.delete(control);
    }
  }
  function trigger(command, ...args) {
    const handler = handlers[command];
    if (typeof handler !== 'function') return false;
    handler(...args);
    return true;
  }
  function releaseAll() {
    for (const control of sources.keys()) keys[control] = false;
    sources.clear();
  }
  return Object.freeze({ setHeld, clearSource, trigger, releaseAll, actions,
    isHeld: control => !!keys[control], getActiveSources: control => sources.get(control)?.size || 0 });
}

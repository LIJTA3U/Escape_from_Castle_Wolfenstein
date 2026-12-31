/**
 * Pointer-based touch controls. Each active pointer owns its held actions, so
 * releasing one finger cannot cancel another finger's movement/fire input.
 * The module knows nothing about game state beyond the keys/actions supplied.
 */
const ACTION_KEYS = Object.freeze({
  forward: 'forward', backward: 'backward', fire: 'fire', jump: 'jump',
  crouch: 'crouch', peek: 'peek', aimUp: 'aimUp', aimDown: 'aimDown',
  climb: 'climb'
});

export function bindTouchInput({
  actionPad = null,
  moveStick = null,
  moveKnob = null,
  aimStick = null,
  aimKnob = null,
  touchActions = null,
  keys,
  commands = null,
  getAimTarget = () => ({ x: 0, y: 0 }),
  setMouseAim = () => {},
  setMouseAimActive = () => {},
  handlers = {},
  windowRef = globalThis.window
} = {}) {
  if (!keys) throw new TypeError('bindTouchInput requires the shared keys state');

  const listeners = [];
  const listen = (target, type, callback, options) => {
    if (!target?.addEventListener) return;
    target.addEventListener(type, callback, options);
    listeners.push([target, type, callback, options]);
  };

  const heldSources = new Map();
  const pointerActions = new Map();
  const touchPointers = new Map();
  let movePointer = null;
  let aimPointer = null;

  const hold = (key, source, active) => {
    if (!key) return;
    let sources = heldSources.get(key);
    if (!sources) heldSources.set(key, sources = new Set());
    if (active) sources.add(source);
    else sources.delete(source);
    if (commands) commands.setHeld(key, source, active);
    else keys[key] = sources.size > 0;
    if (!sources.size) heldSources.delete(key);
  };
  const dispatch = (name, ...args) => commands ? commands.trigger(name, ...args) : (handlers[name]?.(...args), true);
  const clearSource = source => {
    for (const [key, sources] of heldSources) {
      if (sources.delete(source)) {
        if (commands) commands.setHeld(key, source, false);
        else keys[key] = sources.size > 0;
      }
      if (!sources.size) heldSources.delete(key);
    }
  };
  const capture = (element, pointerId) => {
    try { element?.setPointerCapture?.(pointerId); } catch (_) { /* capture may be unavailable */ }
  };

  const move = event => {
    if (movePointer !== event.pointerId) return;
    const rect = moveStick.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(1, 43 / length);
    if (moveKnob) moveKnob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    hold('forward', 'move-stick', dx > 17);
    hold('backward', 'move-stick', dx < -17);
    hold('shift', 'move-stick', Math.abs(dx) > 55);
    hold('crouch', 'move-stick', dy > 28);
  };
  const stopMove = event => {
    if (movePointer !== event.pointerId) return;
    movePointer = null;
    clearSource('move-stick');
    if (moveKnob) moveKnob.style.transform = '';
  };
  if (moveStick) {
    const startMove = event => {
      event.preventDefault();
      if (movePointer !== null) return;
      movePointer = event.pointerId;
      capture(moveStick, event.pointerId);
      move(event);
    };
    listen(moveStick, 'pointerdown', startMove);
    listen(moveStick, 'pointermove', move);
    listen(moveStick, 'pointerup', stopMove);
    listen(moveStick, 'pointercancel', stopMove);
    listen(moveStick, 'lostpointercapture', stopMove);
  }

  const aim = event => {
    if (aimPointer !== event.pointerId) return;
    const rect = aimStick.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(1, 42 / length);
    const angle = Math.atan2(dy, dx);
    if (aimKnob) aimKnob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    setMouseAim(getAimTarget(angle));
    setMouseAimActive(true);
  };
  const stopAim = event => {
    if (aimPointer !== event.pointerId) return;
    aimPointer = null;
    if (aimKnob) aimKnob.style.transform = '';
    setMouseAimActive(false);
  };
  if (aimStick) {
    const startAim = event => {
      event.preventDefault();
      if (aimPointer !== null) return;
      aimPointer = event.pointerId;
      capture(aimStick, event.pointerId);
      aim(event);
    };
    listen(aimStick, 'pointerdown', startAim);
    listen(aimStick, 'pointermove', aim);
    listen(aimStick, 'pointerup', stopAim);
    listen(aimStick, 'pointercancel', stopAim);
    listen(aimStick, 'lostpointercapture', stopAim);
  }

  const endActionPointer = event => {
    const action = pointerActions.get(event.pointerId);
    if (!action) return;
    pointerActions.delete(event.pointerId);
    clearSource(`button:${event.pointerId}`);
    const button = event.target?.closest?.('button[data-action]');
    button?.classList?.remove('active');
  };
  if (actionPad) {
    const startActionPointer = event => {
      const button = event.target?.closest?.('button[data-action]');
      if (!button) return;
      event.preventDefault();
      const action = button.dataset.action;
      pointerActions.set(event.pointerId, action);
      capture(button, event.pointerId);
      button.classList.add('active');
      const key = ACTION_KEYS[action];
      if (key) hold(key, `button:${event.pointerId}`, true);
      switch (action) {
        case 'fire': dispatch('fire'); break;
        case 'melee': dispatch('melee'); break;
        case 'knife': dispatch('toggleMeleeWeapon'); break;
        case 'interact': dispatch('interact'); break;
        case 'throw': dispatch('throwWeapon'); break;
        case 'stone': dispatch('throwStone'); break;
        case 'climb': dispatch('climb'); break;
        case 'descend': dispatch('descend'); break;
        case 'reload': dispatch('reload'); break;
        case 'grenade': dispatch('grenade'); break;
        case 'pause': dispatch('pause'); break;
        case 'weaponWheel': { const wheel = actionPad.ownerDocument?.getElementById('weaponWheel'); if (wheel) wheel.hidden = !wheel.hidden; break; }
        default: break;
      }
    };
    const leaveActionPad = event => {
      if (event.buttons === 0) endActionPointer(event);
    };
    listen(actionPad, 'pointerdown', startActionPointer);
    listen(actionPad, 'pointerup', endActionPointer);
    listen(actionPad, 'pointercancel', endActionPointer);
    listen(actionPad, 'lostpointercapture', endActionPointer);
    listen(actionPad, 'pointerleave', leaveActionPad);
    const wheel = actionPad.ownerDocument?.getElementById('weaponWheel');
    if (wheel) {
      const chooseWeapon = event => {
        const choice = event.target?.closest?.('[data-weapon-index]');
        if (!choice) return;
        event.preventDefault();
        dispatch('selectWeapon', Number(choice.dataset.weaponIndex));
        wheel.hidden = true;
      };
      listen(wheel, 'pointerdown', chooseWeapon);
    }
  }

  const endTouchPointer = event => {
    const action = touchPointers.get(event.pointerId);
    if (!action) return;
    touchPointers.delete(event.pointerId);
    clearSource(`touch:${event.pointerId}`);
  };
  if (touchActions) {
    const startTouchPointer = event => {
      const button = event.target?.closest?.('[data-touch]');
      if (!button) return;
      event.preventDefault();
      capture(button, event.pointerId);
      const action = button.dataset.touch;
      touchPointers.set(event.pointerId, action);
      if (ACTION_KEYS[action]) hold(ACTION_KEYS[action], `touch:${event.pointerId}`, true);
      if (action === 'fire') dispatch('fire');
      if (action === 'melee') dispatch('melee');
      if (action === 'knife') dispatch('toggleMeleeWeapon');
      if (action === 'stone') dispatch('throwStone');
    };
    listen(touchActions, 'pointerdown', startTouchPointer);
    listen(touchActions, 'pointerup', endTouchPointer);
    listen(touchActions, 'pointercancel', endTouchPointer);
    listen(touchActions, 'lostpointercapture', endTouchPointer);
  }

  const releaseAll = () => {
    for (const [key, owners] of heldSources) for (const source of owners) if (commands) commands.setHeld(key, source, false);
    heldSources.clear();
    if (!commands) { for (const key of Object.values(ACTION_KEYS)) keys[key] = false; keys.shift = false; }
    pointerActions.clear();
    touchPointers.clear();
    movePointer = null;
    aimPointer = null;
    if (moveKnob) moveKnob.style.transform = '';
    if (aimKnob) aimKnob.style.transform = '';
    setMouseAimActive(false);
    actionPad?.querySelectorAll?.('button.active').forEach(button => button.classList.remove('active'));
  };
  listen(windowRef, 'blur', releaseAll);
  listen(actionPad?.ownerDocument, 'visibilitychange', () => { if (actionPad?.ownerDocument?.hidden) releaseAll(); });

  return () => {
    releaseAll();
    for (let index = listeners.length - 1; index >= 0; index -= 1) {
      const [target, type, callback, options] = listeners[index];
      target.removeEventListener?.(type, callback, options);
    }
    listeners.length = 0;
  };
}

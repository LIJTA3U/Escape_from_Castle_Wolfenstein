/** Keyboard bindings expressed as commands on the common input bus. */
export function bindKeyboardInput({ commands, getState = () => 'playing', windowRef = window } = {}) {
  if (!commands) throw new TypeError('bindKeyboardInput requires an input command bus');
  const codeBindings = new Map();
  const heldCodes = new Set();
  const held = (code, control) => {
    if (!codeBindings.has(code)) codeBindings.set(code, control);
    commands.setHeld(control, `keyboard:${code}`, true);
    heldCodes.add(code);
  };
  const release = code => {
    const control = codeBindings.get(code);
    if (control) commands.setHeld(control, `keyboard:${code}`, false);
    codeBindings.delete(code);
    heldCodes.delete(code);
  };
  const onKeyDown = event => {
    const key = (event.key || '').toLowerCase();
    const code = event.code || key;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(code)) event.preventDefault();
    if (commands.isLocked?.()) {
      // A focused cinematic owns Enter/Space for line reveal/advance. Escape
      // remains the global skip fallback when a scene has no local key handler.
      if (!event.repeat && code === 'Escape') commands.trigger('cinematicSkip');
      return;
    }
    if (['ArrowRight', 'KeyD'].includes(code)) held(code, 'forward');
    if (['ArrowLeft', 'KeyA'].includes(code)) held(code, 'backward');
    if (['ShiftLeft', 'ShiftRight'].includes(code)) held(code, 'shift');
    if (['KeyS', 'ArrowDown', 'ControlLeft', 'ControlRight'].includes(code)) held(code, 'crouch');
    if (code === 'KeyC') held(code, 'peek');
    if (['Space', 'ArrowUp'].includes(code)) held(code, 'jump');
    if (code === 'KeyW') held(code, 'climb');
    if (['KeyI', 'Numpad8'].includes(code)) held(code, 'aimUp');
    if (code === 'KeyO') held(code, 'aimDown');
    if (code === 'KeyU') held(code, 'aimUpDiag');
    if (code === 'KeyM') held(code, 'aimDownDiag');
    const weaponSlot = /^(?:Digit|Numpad)([1-7])$/.exec(code);
    if (weaponSlot && !event.repeat) commands.trigger('selectWeapon', Number(weaponSlot[1]) - 1);
    if (['KeyJ', 'KeyK', 'Enter', 'Numpad0'].includes(code) || ['j', 'k', 'о', 'л'].includes(key)) {
      held(code, 'fire'); if (!event.repeat) commands.trigger('fire');
    }
    if (['KeyF', 'KeyV'].includes(code) || ['f', 'v', 'а'].includes(key)) { if (!event.repeat) commands.trigger('melee'); }
    if (code === 'KeyB' && !event.repeat) commands.trigger('toggleMeleeWeapon');
    if (['KeyX'].includes(code) || ['x', 'ч'].includes(key)) { if (!event.repeat) commands.trigger('throwWeapon'); }
    if (code === 'Escape' && !event.repeat) commands.trigger('pause');
    if (code === 'KeyT' && ['gameover', 'playing'].includes(getState())) commands.trigger('restart');
    if (['KeyQ'].includes(code) || ['q', 'й'].includes(key)) commands.trigger('switchWeapon', -1);
    if (['KeyE'].includes(code) || ['e', 'у'].includes(key)) { if (!event.repeat) commands.trigger('interact'); }
    if (code === 'KeyR' && !event.repeat) commands.trigger('reload');
    if (code === 'KeyG' && !event.repeat) commands.trigger('grenade');
    if (code === 'KeyH' && !event.repeat) commands.trigger('throwStone');
    if (code === 'KeyZ' && !event.repeat) commands.trigger('descend');
  };
  const onKeyUp = event => release(event.code || (event.key || '').toLowerCase());
  const onBlur = () => {
    for (const code of [...heldCodes]) release(code);
    commands.releaseAll();
  };
  windowRef.addEventListener('keydown', onKeyDown);
  windowRef.addEventListener('keyup', onKeyUp);
  windowRef.addEventListener('blur', onBlur);
  return () => {
    onBlur();
    windowRef.removeEventListener('keydown', onKeyDown);
    windowRef.removeEventListener('keyup', onKeyUp);
    windowRef.removeEventListener('blur', onBlur);
  };
}

import { createInputCommandBus } from './input-command-bus.js';
import { bindKeyboardInput } from './keyboard-input.js';
import { bindMouseInput } from './mouse-input.js';
import { bindTouchInput } from './touch-input.js';
import { createViewportController } from '../rendering/viewport-controller.js';

/** Coordinates keyboard, mouse, touch and viewport bindings under one disposer. */
export function createInputRuntime({
  canvas, keys, handlers = {}, getState = () => 'start', width = 1280, height = 720,
  windowRef = globalThis.window, documentRef = globalThis.document,
  getAimTarget = () => ({ x: 0, y: 0 }), setMouseAim = () => {},
  setMouseAimActive = () => {}, touchHandlers = {}, onCommand = () => {}
} = {}) {
  if (!canvas || !keys || !windowRef || !documentRef) {
    throw new TypeError('InputRuntime requires canvas, key state and browser references');
  }
  const commands = createInputCommandBus({ keys, handlers, onCommand, onAim: setMouseAim, onAimActive: setMouseAimActive });
  const cleanups = [
    bindKeyboardInput({ commands, getState, windowRef }),
    bindMouseInput({ canvas, commands, setAim: point => commands.setAim(point), setAimActive: active => commands.setAimActive(active),
      getState, width, height })
  ];
  const handleWindowBlur = () => setMouseAimActive(false);
  windowRef.addEventListener('blur', handleWindowBlur);
  cleanups.push(() => windowRef.removeEventListener('blur', handleWindowBlur));

  const byId = id => documentRef.getElementById(id);
  cleanups.push(bindTouchInput({
    actionPad: byId('actionPad'), moveStick: byId('touchStick'), moveKnob: byId('touchKnob'),
    aimStick: byId('touchAim'), aimKnob: byId('touchAimKnob'), touchActions: byId('touchActions'),
    keys, commands, windowRef, getAimTarget, setMouseAim: point => commands.setAim(point), setMouseAimActive: active => commands.setAimActive(active), handlers: touchHandlers
  }));
  const viewportController = createViewportController({ shell: byId('shell'), windowRef });
  cleanups.push(viewportController.bind());

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let index = cleanups.length - 1; index >= 0; index--) cleanups[index]?.();
    commands.releaseAll();
  }
  return Object.freeze({ commands, cleanups: Object.freeze(cleanups.slice()), viewportController, dispose });
}

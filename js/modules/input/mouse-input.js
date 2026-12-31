/** Mouse input and direct touchscreen aim/fire on the gameplay canvas. */
export function bindMouseInput({
  canvas, commands, setAim = () => {}, setAimActive = () => {},
  getState = () => 'playing', width = 1280, height = 720
} = {}) {
  if (!canvas || !commands) throw new TypeError('bindMouseInput requires canvas and input command bus');
  let activeTouchPointer = null;
  const updateAim = event => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    setAim({ x: (event.clientX - rect.left) * width / rect.width,
      y: (event.clientY - rect.top) * height / rect.height });
    setAimActive(true);
  };
  const onMove = event => {
    if (event.pointerType === 'touch') {
      if (event.pointerId === activeTouchPointer) updateAim(event);
      return;
    }
    const samples = event.getCoalescedEvents?.() || [event];
    updateAim(samples[samples.length - 1] || event);
  };
  const onLeave = event => { if (event.pointerType !== 'touch') setAimActive(false); };
  const onDown = event => {
    if (getState() !== 'playing' || event.button !== 0) return;
    if (event.pointerType === 'touch') {
      // A press on the world aims the weapon at that point and fires once.
      // Pointer capture lets a held finger drag the aim without losing it.
      if (activeTouchPointer !== null) return;
      event.preventDefault?.();
      activeTouchPointer = event.pointerId;
      try { canvas.setPointerCapture?.(event.pointerId); } catch { /* capture is optional */ }
      updateAim(event);
      setAimActive(true);
      commands.trigger('fire');
      return;
    }
    commands.trigger('fire');
  };
  const endTouchAim = event => {
    if (event.pointerId !== activeTouchPointer) return;
    activeTouchPointer = null;
    setAimActive(false);
  };
  canvas.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', endTouchAim);
  canvas.addEventListener('pointercancel', endTouchAim);
  canvas.addEventListener('lostpointercapture', endTouchAim);
  return () => {
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerup', endTouchAim);
    canvas.removeEventListener('pointercancel', endTouchAim);
    canvas.removeEventListener('lostpointercapture', endTouchAim);
    activeTouchPointer = null;
    setAimActive(false);
  };
}

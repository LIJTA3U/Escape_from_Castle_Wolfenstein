/** Mouse pointer aim/fire adapter. Touch pointers stay owned by touch-input.js. */
export function bindMouseInput({
  canvas, commands, setAim = () => {}, setAimActive = () => {},
  getState = () => 'playing', width = 1280, height = 720
} = {}) {
  if (!canvas || !commands) throw new TypeError('bindMouseInput requires canvas and input command bus');
  const updateAim = event => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    setAim({ x: (event.clientX - rect.left) * width / rect.width,
      y: (event.clientY - rect.top) * height / rect.height });
    setAimActive(true);
  };
  const onMove = event => {
    if (event.pointerType === 'touch') return;
    const samples = event.getCoalescedEvents?.() || [event];
    updateAim(samples[samples.length - 1] || event);
  };
  const onLeave = () => setAimActive(false);
  const onDown = event => {
    if (getState() === 'playing' && event.button === 0 && event.pointerType !== 'touch') commands.trigger('fire');
  };
  canvas.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  return () => {
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerdown', onDown);
    setAimActive(false);
  };
}

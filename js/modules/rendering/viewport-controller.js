/** Owns responsive shell sizing and its browser event listener lifecycle. */
export function createViewportController({
  shell,
  windowRef = globalThis.window
} = {}) {
  if (!shell || !windowRef) throw new TypeError('ViewportController requires a shell element and window');

  let lastLayout = '';

  function resize() {
    const viewport = windowRef.visualViewport;
    const vw = Math.max(1, Math.round(Number(viewport?.width || windowRef.innerWidth) || 1));
    const vh = Math.max(1, Math.round(Number(viewport?.height || windowRef.innerHeight) || 1));
    const coarsePointer = windowRef.matchMedia?.('(pointer: coarse)')?.matches === true;
    const portraitTouch = coarsePointer && vh > vw;
    const layout = `${vw}x${vh}:${portraitTouch ? 'portrait-blocked' : 'landscape-ready'}`;
    if (layout === lastLayout) return;
    lastLayout = layout;

    // Never rotate a portrait viewport in CSS. The game is intentionally
    // landscape-only; the portrait gate explains how to rotate the device.
    shell.classList?.toggle('game-portrait-blocked', portraitTouch);
    shell.classList?.toggle('game-rotated', false);
    shell.style.width = `${vw}px`;
    shell.style.height = `${vh}px`;
    shell.style.left = '0';
    shell.style.top = '0';
    shell.style.right = '0';
    shell.style.bottom = '0';
    shell.style.transform = 'none';
  }

  function bind() {
    const viewport = windowRef.visualViewport;
    const options = { passive: true };
    windowRef.addEventListener('resize', resize, options);
    viewport?.addEventListener('resize', resize, options);
    windowRef.addEventListener('orientationchange', resize, options);
    const media = windowRef.matchMedia?.('(pointer: coarse)');
    media?.addEventListener?.('change', resize);

    resize();
    let bound = true;
    return () => {
      if (!bound) return;
      bound = false;
      windowRef.removeEventListener('resize', resize);
      viewport?.removeEventListener('resize', resize);
      windowRef.removeEventListener('orientationchange', resize);
      media?.removeEventListener?.('change', resize);
    };
  }

  return Object.freeze({ resize, bind });
}

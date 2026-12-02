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
    const portrait = vw < 700 && vh > vw;
    const layout = `${vw}x${vh}:${portrait ? 'portrait' : 'landscape'}`;
    if (layout === lastLayout) return;
    lastLayout = layout;
    if (portrait) {
      shell.style.width = `${vh}px`;
      shell.style.height = `${vw}px`;
      shell.style.left = '50%';
      shell.style.top = '50%';
      shell.style.right = 'auto';
      shell.style.bottom = 'auto';
      shell.style.transform = 'translate(-50%,-50%) rotate(90deg)';
    } else {
      shell.style.width = `${vw}px`;
      shell.style.height = `${vh}px`;
      shell.style.left = '0';
      shell.style.top = '0';
      shell.style.right = '0';
      shell.style.bottom = '0';
      shell.style.transform = 'none';
    }
  }

  function bind() {
    const viewport = windowRef.visualViewport;
    const options = { passive: true };
    windowRef.addEventListener('resize', resize, options);
    viewport?.addEventListener('resize', resize, options);
    windowRef.addEventListener('orientationchange', resize, options);
    resize();
    let bound = true;
    return () => {
      if (!bound) return;
      bound = false;
      windowRef.removeEventListener('resize', resize);
      viewport?.removeEventListener('resize', resize);
      windowRef.removeEventListener('orientationchange', resize);
    };
  }

  return Object.freeze({ resize, bind });
}

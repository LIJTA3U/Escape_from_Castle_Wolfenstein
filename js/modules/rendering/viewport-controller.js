/** Owns responsive shell sizing and its browser event listener lifecycle. */
export function createViewportController({
  shell,
  windowRef = globalThis.window
} = {}) {
  if (!shell || !windowRef) throw new TypeError('ViewportController requires a shell element and window');

  let lastLayout = '';
  let overlayObserver = null;

  function keepPortraitUi() {
    const overlay = shell.querySelector?.('#overlay') || windowRef.document?.getElementById?.('overlay');
    // The title screen and the standalone achievement archive are information
    // interfaces, not the horizontal platform game. Keep them upright on a
    // portrait handset; gameplay/pause still uses the wider rotated stage.
    return !!(overlay?.classList?.contains('pcMenuOverlay') || overlay?.classList?.contains('archiveOverlay'));
  }

  function resize() {
    const viewport = windowRef.visualViewport;
    const vw = Math.max(1, Math.round(Number(viewport?.width || windowRef.innerWidth) || 1));
    const vh = Math.max(1, Math.round(Number(viewport?.height || windowRef.innerHeight) || 1));
    const portraitViewport = vw < 700 && vh > vw;
    const rotateForGameplay = portraitViewport && !keepPortraitUi();
    const layout = `${vw}x${vh}:${rotateForGameplay ? 'rotated-gameplay' : 'upright-ui'}`;
    if (layout === lastLayout) return;
    lastLayout = layout;
    shell.classList?.toggle('game-rotated', rotateForGameplay);
    if (rotateForGameplay) {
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

    const overlay = shell.querySelector?.('#overlay') || windowRef.document?.getElementById?.('overlay');
    const MutationObserverCtor = windowRef.MutationObserver;
    if (overlay && typeof MutationObserverCtor === 'function') {
      overlayObserver = new MutationObserverCtor(() => {
        // Force one recalculation when navigation changes menu/archive/gameplay
        // context without a physical device rotation.
        lastLayout = '';
        resize();
      });
      overlayObserver.observe(overlay, { attributes: true, attributeFilter: ['class'] });
    }

    resize();
    let bound = true;
    return () => {
      if (!bound) return;
      bound = false;
      windowRef.removeEventListener('resize', resize);
      viewport?.removeEventListener('resize', resize);
      windowRef.removeEventListener('orientationchange', resize);
      overlayObserver?.disconnect?.();
      overlayObserver = null;
    };
  }

  return Object.freeze({ resize, bind });
}

/**
 * Optional pixel-art sprite atlas for the player.
 * Gameplay state and collision geometry remain owned by the existing systems.
 */
export const BLAZKOWICZ_SPRITE_LAYOUT = Object.freeze({
  columns: 4,
  rows: 5,
  frameWidth: 128,
  frameHeight: 112,
  animations: Object.freeze({
    idle: Object.freeze({ row: 0, frames: 4, fps: 4 }),
    walk: Object.freeze({ row: 1, frames: 4, fps: 7 }),
    run: Object.freeze({ row: 2, frames: 4, fps: 11 }),
    crouch: Object.freeze({ row: 3, frames: 4, fps: 4 }),
    crouchWalk: Object.freeze({ row: 4, frames: 4, fps: 7 })
  })
});


/** Query-string switch for the experimental player renderer. */
export function isBlazkowiczSpritePreviewEnabled(search = globalThis.location?.search || '') {
  try {
    return new URLSearchParams(String(search || '')).get('playerSprites') === '1';
  } catch {
    return false;
  }
}

export const BLAZKOWICZ_RENDER_MODE_STORAGE_KEY = 'wolf-player-render-mode';

/** Resolve explicit URL override first, then a saved preference, finally safe Canvas default. */
export function getInitialBlazkowiczRenderMode(search = globalThis.location?.search || '', storage = null) {
  try {
    const value = new URLSearchParams(String(search || '')).get('playerSprites');
    if (value === '1') return 'sprite';
    if (value === '0') return 'canvas';
  } catch { /* malformed URL: continue with stored preference */ }
  try {
    const saved = storage?.getItem?.(BLAZKOWICZ_RENDER_MODE_STORAGE_KEY);
    if (saved === 'sprite' || saved === 'canvas') return saved;
  } catch { /* private browsing / disabled storage must not block startup */ }
  return 'canvas';
}

export function persistBlazkowiczRenderMode(mode, storage = null) {
  if (mode !== 'sprite' && mode !== 'canvas') return false;
  try {
    storage?.setItem?.(BLAZKOWICZ_RENDER_MODE_STORAGE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

/** Select an atlas cell using the current game's existing movement state. */
export function selectBlazkowiczSpriteFrame({ player = {}, worldSpeed = 0, gameClock = 0 } = {}) {
  const speed = Math.abs(Number(worldSpeed) || 0);
  const clock = Math.max(0, Number(gameClock) || 0);
  let animation;
  let fps;

  // Drive the flipbook from elapsed game time, not accumulated world distance.
  // The earlier distance multiplier advanced too slowly during ordinary walking.
  if (player.crouch) {
    animation = speed > 0.5 ? 'crouchWalk' : 'crouch';
    fps = animation === 'crouchWalk' ? 7 : 3;
  } else if (speed > 21) {
    animation = 'run';
    fps = 12;
  } else if (speed > 0.5) {
    animation = 'walk';
    fps = 8;
  } else {
    animation = 'idle';
    fps = 3;
  }

  const descriptor = BLAZKOWICZ_SPRITE_LAYOUT.animations[animation];
  const frame = Math.floor(clock * fps) % descriptor.frames;
  return Object.freeze({
    animation,
    frame,
    sx: frame * BLAZKOWICZ_SPRITE_LAYOUT.frameWidth,
    sy: descriptor.row * BLAZKOWICZ_SPRITE_LAYOUT.frameHeight,
    sw: BLAZKOWICZ_SPRITE_LAYOUT.frameWidth,
    sh: BLAZKOWICZ_SPRITE_LAYOUT.frameHeight
  });
}



/**
 * Anatomical arm anchors for the optional sprite rig. Grip points deliberately
 * match the hand marks drawn by weapon-renderer.js so sleeves end at the palms.
 * The support arm takes a low, bent path; the trigger arm stays compact and
 * behind it, avoiding the old crossed-elbow knot at the centre of the chest.
 */
export function getBlazkowiczWeaponArmRig({
  x = 0,
  y = 0,
  crouched = false,
  weaponIndex = 1,
  aimAngle = 0,
  facing = 1
} = {}) {
  const pistol = weaponIndex === 0;
  const offsetY = crouched ? 12 : 0;
  const scale = pistol ? 0.7 : 1;
  const pivotX = x + 39;
  const pivotY = y - 50 + offsetY;
  const angle = Math.atan2(Math.sin(aimAngle), (facing || 1) * Math.cos(aimAngle));
  const rotatePoint = (localX, localY) => ({
    x: pivotX + localX * scale * Math.cos(angle) - localY * scale * Math.sin(angle),
    y: pivotY + localX * scale * Math.sin(angle) + localY * scale * Math.cos(angle)
  });

  // WeaponRenderer grip centres: pistol trigger/support = (4,5)/(18,9);
  // rifles and heavy weapons = (5,7)/(39,2), all relative to its pivot.
  const triggerWrist = rotatePoint(pistol ? 4 : 5, pistol ? 5 : 7);
  const supportWrist = rotatePoint(pistol ? 18 : 39, pistol ? 9 : 2);

  const support = {
    shoulder: { x: x + 13, y: y - 62 + offsetY },
    elbow: { x: x + (pistol ? 25 : 28), y: y - (pistol ? 46 : 42) + offsetY },
    wrist: supportWrist,
    width: pistol ? 5.8 : 6.2,
    layer: 'near'
  };
  const trigger = {
    shoulder: { x: x + (pistol ? 41 : 41), y: y - 62 + offsetY },
    elbow: { x: x + (pistol ? 47 : 50), y: y - (pistol ? 53 : 54) + offsetY },
    wrist: triggerWrist,
    width: pistol ? 4.8 : 5.1,
    layer: 'far'
  };

  return Object.freeze({ trigger, support });
}

/** Loads the local atlas once and draws a selected frame when it is ready. */
export function createPlayerSpriteAtlas({ documentRef = globalThis.document, src = new URL('../../assets/sprites/blazkowicz/blazkowicz-atlas-armed.png', import.meta.url).href } = {}) {
  let image = null;
  let ready = false;
  let failed = false;
  const listeners = new Set();
  const notify = () => {
    const status = Object.freeze({ ready, failed, src: image?.currentSrc || image?.src || src });
    for (const listener of [...listeners]) {
      try { listener(status); } catch (error) { globalThis.console?.warn?.('[Blazkowicz sprites] status listener failed', error); }
    }
  };

  if (documentRef?.createElement) {
    image = documentRef.createElement('img');
    image.decoding = 'async';
    image.onload = () => { ready = true; failed = false; notify(); };
    image.onerror = () => {
      ready = false;
      failed = true;
      notify();
      globalThis.console?.warn?.(`[Blazkowicz sprites] Не удалось загрузить атлас: ${src}`);
    };
    image.src = src;
  } else {
    failed = true;
  }

  return Object.freeze({
    get ready() { return ready; },
    get failed() { return failed; },
    get src() { return image?.currentSrc || image?.src || src; },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      listener(Object.freeze({ ready, failed, src: image?.currentSrc || image?.src || src }));
      return () => listeners.delete(listener);
    },
    draw(ctx, frame, dx, dy, dw = BLAZKOWICZ_SPRITE_LAYOUT.frameWidth, dh = BLAZKOWICZ_SPRITE_LAYOUT.frameHeight) {
      if (!ready || !image || !ctx?.drawImage || !frame) return false;
      ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, dx, dy, dw, dh);
      return true;
    }
  });
}

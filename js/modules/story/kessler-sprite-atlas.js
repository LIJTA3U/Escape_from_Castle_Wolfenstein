/** Reference-guided Kessler sprite atlas for the R35 story scene.
 * The atlas is a newly-created, neutral, symbol-free interpretation guided by
 * the user's 2015 The Old Blood reference image; it is not an extracted game asset.
 */
export const KESSLER_SPRITE_LAYOUT = Object.freeze({
  columns: 4, rows: 6, frameWidth: 96, frameHeight: 144, frameCount: 24,
  pivotX: 48, groundAnchorY: 138,
  animations: Object.freeze({
    idle: Object.freeze({ indices: Object.freeze([0, 1, 2, 3]), fps: 3 }),
    talking: Object.freeze({ indices: Object.freeze([4, 5, 6, 7]), fps: 5 }),
    walking: Object.freeze({ indices: Object.freeze([8, 9, 10, 11]), fps: 7 }),
    turning: Object.freeze({ indices: Object.freeze([12, 13, 14, 15]), fps: 6 }),
    gesturing: Object.freeze({ indices: Object.freeze([16, 17, 18, 19]), fps: 5 }),
    alert: Object.freeze({ indices: Object.freeze([20, 21, 22, 23]), fps: 4 })
  })
});

export const KESSLER_BLOCKOUT_SPRITE_LAYOUT = KESSLER_SPRITE_LAYOUT;

export function selectKesslerSpriteFrame(actor = {}, time = 0) {
  const name = Object.hasOwn(KESSLER_SPRITE_LAYOUT.animations, actor.animationState)
    ? actor.animationState : 'idle';
  const animation = KESSLER_SPRITE_LAYOUT.animations[name];
  const t = Math.max(0, Number(time) || 0);
  const frame = Math.floor(t * animation.fps) % animation.indices.length;
  const index = animation.indices[frame];
  return Object.freeze({
    animation: name, frame, index,
    sx: (index % KESSLER_SPRITE_LAYOUT.columns) * KESSLER_SPRITE_LAYOUT.frameWidth,
    sy: Math.floor(index / KESSLER_SPRITE_LAYOUT.columns) * KESSLER_SPRITE_LAYOUT.frameHeight,
    sw: KESSLER_SPRITE_LAYOUT.frameWidth,
    sh: KESSLER_SPRITE_LAYOUT.frameHeight,
    pivotX: KESSLER_SPRITE_LAYOUT.pivotX,
    groundAnchorY: KESSLER_SPRITE_LAYOUT.groundAnchorY
  });
}

export const selectKesslerBlockoutFrame = selectKesslerSpriteFrame;

export function createKesslerSpriteAtlas({ documentRef = globalThis.document,
  src = new URL('../../../assets/sprites/kessler/kessler-old-blood-atlas.png?v=4.77.0', import.meta.url).href } = {}) {
  let image = null;
  let ready = false;
  let failed = false;
  if (documentRef?.createElement) {
    image = documentRef.createElement('img');
    image.decoding = 'async';
    image.onload = () => { ready = true; failed = false; };
    image.onerror = () => { ready = false; failed = true; };
    image.src = src;
  } else failed = true;
  return Object.freeze({
    get ready() { return ready; },
    get failed() { return failed; },
    get src() { return image?.currentSrc || image?.src || src; },
    draw(ctx, frame, dx, dy, dw, dh) {
      if (!ready || !image || !ctx?.drawImage || !frame) return false;
      ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, dx, dy, dw, dh);
      return true;
    }
  });
}

export const createKesslerBlockoutAtlas = createKesslerSpriteAtlas;

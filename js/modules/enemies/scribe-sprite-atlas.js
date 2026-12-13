/** Original 4x4 Scribe sprite atlas: idle, walk, Veil casting, damage/defeat. */
export const SCRIBE_SPRITE_LAYOUT = Object.freeze({
  columns: 4, rows: 4, frameWidth: 128, frameHeight: 192, frameCount: 16,
  groundAnchorY: 184,
  animations: Object.freeze({
    idle: Object.freeze({ indices: Object.freeze([0, 1, 2, 3]), fps: 3 }),
    walk: Object.freeze({ indices: Object.freeze([4, 5, 6, 7]), fps: 7 }),
    cast: Object.freeze({ indices: Object.freeze([8, 9, 10, 11]), fps: 6 }),
    hit: Object.freeze({ indices: Object.freeze([12, 13, 14]), fps: 7 }),
    defeat: Object.freeze({ indices: Object.freeze([15]), fps: 1 })
  })
});

export function selectScribeSpriteFrame(actor = {}, time = 0) {
  const animation = actor.dead || actor.hp <= 0 ? 'defeat'
    : Number(actor.hit) > 0 || Number(actor.stun) > 0 ? 'hit'
      : Number(actor.scribeCastTimer) > 0 || actor.scribeShieldActive ? 'cast'
        : Number(actor.walkBlend) > .12 ? 'walk' : 'idle';
  const descriptor = SCRIBE_SPRITE_LAYOUT.animations[animation];
  const frame = Math.floor(Math.max(0, Number(time) || 0) * descriptor.fps) % descriptor.indices.length;
  const index = descriptor.indices[frame];
  return Object.freeze({ animation, frame, atlasFrame: index,
    sx: (index % 4) * 128, sy: Math.floor(index / 4) * 192,
    sw: 128, sh: 192, groundAnchorY: 184 });
}

export function createScribeSpriteAtlas({ documentRef = globalThis.document,
  src = new URL('../../../assets/sprites/scribe/scribe-veil-atlas.png?v=4.58.0', import.meta.url).href } = {}) {
  let image = null, ready = false, failed = false;
  if (documentRef?.createElement) {
    image = documentRef.createElement('img'); image.decoding = 'async';
    image.onload = () => { ready = true; failed = false; };
    image.onerror = () => { ready = false; failed = true; };
    image.src = src;
  } else failed = true;
  return Object.freeze({
    get ready() { return ready; }, get failed() { return failed; }, get src() { return image?.currentSrc || image?.src || src; },
    draw(ctx, frame, dx, dy, dw, dh) {
      if (!ready || !image || !ctx?.drawImage || !frame) return false;
      ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, dx, dy, dw, dh); return true;
    }
  });
}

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
  const requested = actor.scribeAnimationState;
  const animation = actor.dead || actor.hp <= 0 || requested === 'defeat' ? 'defeat'
    : Number(actor.hit) > 0 || Number(actor.stun) > 0 || requested === 'hit' ? 'hit'
      : Number(actor.scribeCastTimer) > 0 || actor.scribeShieldActive ||
        actor.scribePhaseShiftActive || actor.scribeBlackSunAbsorbing || requested === 'cast' ? 'cast'
        : Number(actor.walkBlend) > .12 || requested === 'walk' ? 'walk' : 'idle';
  const descriptor = SCRIBE_SPRITE_LAYOUT.animations[animation];
  const frame = Math.floor(Math.max(0, Number(time) || 0) * descriptor.fps) % descriptor.indices.length;
  const index = descriptor.indices[frame];
  return Object.freeze({ animation, frame, atlasFrame: index,
    sx: (index % 4) * 128, sy: Math.floor(index / 4) * 192,
    sw: 128, sh: 192, groundAnchorY: 184 });
}

export function createScribeSpriteAtlas({ documentRef = globalThis.document,
  src = new URL('../../../assets/sprites/scribe/scribe-veil-atlas.png?v=4.65.0', import.meta.url).href } = {}) {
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

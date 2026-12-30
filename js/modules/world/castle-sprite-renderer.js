const CASTLE_SPRITE_URLS = Object.freeze({
  detailed: new URL('../../../assets/sprites/castle/castle-detailed.png?v=4.65.0', import.meta.url).href,
  distant: new URL('../../../assets/sprites/castle/castle-distant.png?v=4.65.0', import.meta.url).href
});
export const CASTLE_SPRITE_SIZE = Object.freeze({ width: 832, height: 584, baselineY: 584 });

/** Select the authored low-detail silhouette only after the castle is genuinely distant. */
export function getCastleSpriteVariant(scale = 1) {
  return Number(scale) < .68 ? 'distant' : 'detailed';
}

/**
 * Sprite-mode alternative to the procedural Canvas castle. The Canvas art is
 * never modified and remains the fallback while images load or when Sprite
 * mode is disabled. Both assets share an exact pixel-space baseline anchor.
 */
export function createCastleSpriteRenderer({ ctx, documentRef = globalThis.document,
  getRenderMode = () => 'canvas', imageFactory = null } = {}) {
  if (!ctx) throw new TypeError('CastleSpriteRenderer requires a Canvas context');
  const images = new Map();
  const states = new Map();

  function load(variant) {
    if (images.has(variant)) return images.get(variant);
    let image = null;
    try {
      image = imageFactory?.(variant) || documentRef?.createElement?.('img') || null;
      if (!image) {
        const ImageCtor = documentRef?.defaultView?.Image || globalThis.Image;
        if (typeof ImageCtor === 'function') image = new ImageCtor();
      }
      if (!image) { states.set(variant, 'unavailable'); return null; }
      image.decoding = 'async';
      image.onload = () => states.set(variant, 'ready');
      image.onerror = () => states.set(variant, 'failed');
      image.src = CASTLE_SPRITE_URLS[variant];
      images.set(variant, image);
      states.set(variant, image.complete && image.naturalWidth > 0 ? 'ready' : 'loading');
      return image;
    } catch {
      states.set(variant, 'failed');
      return null;
    }
  }

  function draw(x, baselineY, scale = 1) {
    if (getRenderMode() !== 'sprite') return false;
    const variant = getCastleSpriteVariant(scale);
    const image = load(variant);
    if (!image || image.complete === false || !(image.naturalWidth > 0)) return false;
    const width = image.naturalWidth || CASTLE_SPRITE_SIZE.width;
    const height = image.naturalHeight || CASTLE_SPRITE_SIZE.height;
    const oldSmoothing = ctx.imageSmoothingEnabled;
    ctx.save();
    // The authored castle sheet has narrow lower supports and transparent
    // pockets along its footprint. A shallow, broken stone-and-soil berm behind
    // the sprite visually seats those supports on the shared terrain baseline.
    const baseTop = baselineY - 20 * scale;
    ctx.fillStyle = '#202a28';
    ctx.fillRect?.(x + 42 * scale, baseTop + 7 * scale, ((width - 84) * scale), 17 * scale);
    ctx.fillStyle = '#344039';
    ctx.fillRect?.(x + 76 * scale, baseTop + 2 * scale, ((width - 152) * scale), 6 * scale);
    ctx.fillStyle = '#495143';
    ctx.fillRect?.(x + 128 * scale, baseTop, ((width - 256) * scale), 3 * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x, baselineY - height * scale, width * scale, height * scale);
    ctx.restore();
    ctx.imageSmoothingEnabled = oldSmoothing;
    return true;
  }

  return Object.freeze({ draw,
    getState(variant = 'detailed') { return states.get(variant) || 'idle'; },
    getRenderMode,
    dispose() { for (const image of images.values()) { image.onload = null; image.onerror = null; } images.clear(); states.clear(); }
  });
}

const knifeSpriteUrl = new URL('../../../assets/sprites/weapons/source/knife_1.png?v=4.76.0', import.meta.url).href;
let knifeSprite = null;
let knifeSpriteFailed = false;

function getKnifeSprite() {
  if (knifeSprite || knifeSpriteFailed) return knifeSprite;
  const documentRef = globalThis.document || globalThis.window?.document;
  if (!documentRef?.createElement) { knifeSpriteFailed = true; return null; }
  const image = documentRef.createElement('img');
  image.decoding = 'async';
  image.onload = () => { knifeSpriteFailed = false; };
  image.onerror = () => { knifeSpriteFailed = true; knifeSprite = null; };
  image.src = knifeSpriteUrl;
  knifeSprite = image;
  return knifeSprite;
}

/** Shared pixel-art combat knife used by the player and SS knife fighters. */
export function drawCombatKnife(ctx, {
  x, y, angle = 0, scale = 1, compensateX = 1, compensateY = 1, useSprite = false
} = {}) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y) ||
      !Number.isFinite(angle) || !Number.isFinite(scale) || scale <= 0 ||
      !Number.isFinite(compensateX) || compensateX <= 0 ||
      !Number.isFinite(compensateY) || compensateY <= 0) return false;
  ctx.save();
  ctx.translate(x, y);
  // Humanoid sprite renderers scale the body non-uniformly. Compensating here
  // keeps this weapon's blade/handle proportions identical in both hands.
  ctx.scale(scale / compensateX, scale / compensateY);
  ctx.rotate(angle);
  const sprite = useSprite ? getKnifeSprite() : null;
  if (sprite?.complete && sprite.naturalWidth > 0) {
    // The supplied illustration is a vertical blade with its handle at the
    // bottom, matching this renderer's grip origin and existing ~46 px length.
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sprite, 486, 363, 52, 300, -6, -40, 12, 41);
  } else {
    ctx.fillStyle = '#1a2327';
    ctx.fillRect(-2, -1, 7, 12);
    ctx.strokeStyle = '#b9c3bc';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(7, 1); ctx.stroke();
    ctx.fillStyle = '#aab8b5';
    ctx.beginPath();
    ctx.moveTo(-1, 0); ctx.lineTo(1, -25); ctx.lineTo(6, -34);
    ctx.lineTo(7, -19); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f0f5eb';
    ctx.beginPath(); ctx.moveTo(6, -5); ctx.lineTo(6, -29); ctx.lineTo(7, -19); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#425154'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
  return true;
}

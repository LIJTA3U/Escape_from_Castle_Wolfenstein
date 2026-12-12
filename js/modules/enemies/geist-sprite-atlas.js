export const GEIST_SPRITE_LAYOUT = Object.freeze({
  columns: 5,
  rows: 4,
  frameWidth: 128,
  frameHeight: 112,
  frameCount: 20,
  animations: Object.freeze({
    idle: Object.freeze({ indices: Object.freeze([0, 1, 2, 3, 4]), fps: 4 }),
    move: Object.freeze({ indices: Object.freeze([5, 6, 7, 8, 9]), fps: 9 }),
    windUp: Object.freeze({ indices: Object.freeze([10]), fps: 1 }),
    attack: Object.freeze({ indices: Object.freeze([11]), fps: 1 }),
    damage: Object.freeze({ indices: Object.freeze([12, 13]), fps: 12 }),
    death: Object.freeze({ indices: Object.freeze([14]), fps: 1 }),
    disappear: Object.freeze({ indices: Object.freeze([15, 16, 17]), fps: 14 }),
    reappear: Object.freeze({ indices: Object.freeze([18, 19]), fps: 10 })
  })
});

function makeFrame(index, animation, frame = 0) {
  const safeIndex = Math.max(0, Math.min(GEIST_SPRITE_LAYOUT.frameCount - 1, Math.trunc(index)));
  return Object.freeze({
    index: safeIndex,
    animation,
    frame,
    sx: (safeIndex % GEIST_SPRITE_LAYOUT.columns) * GEIST_SPRITE_LAYOUT.frameWidth,
    sy: Math.floor(safeIndex / GEIST_SPRITE_LAYOUT.columns) * GEIST_SPRITE_LAYOUT.frameHeight,
    sw: GEIST_SPRITE_LAYOUT.frameWidth,
    sh: GEIST_SPRITE_LAYOUT.frameHeight
  });
}

/** Deterministic state-to-frame resolver; combat timers remain owned by Geist AI. */
export function selectGeistSpriteFrame(enemy = {}, gameClock = 0) {
  const time = Math.max(0, Number(gameClock) || 0);
  if (enemy.dead || enemy.hp <= 0) return makeFrame(14, 'death');

  const blinkState = enemy.geistBlinkState;
  if (blinkState === 'vanish') {
    const elapsed = Math.max(0, Number(enemy.geistBlinkTimer) || 0);
    const frame = elapsed > 0.12 ? 15 : elapsed > 0.055 ? 16 : 17;
    return makeFrame(frame, 'disappear', 0);
  }
  if (blinkState === 'appear') {
    const elapsed = Math.max(0, Number(enemy.geistBlinkTimer) || 0);
    return makeFrame(elapsed < 0.1 ? 18 : 19, 'reappear', 0);
  }
  if (blinkState === 'telegraph') return makeFrame(17, 'reappear', 0);
  if (Number(enemy.hit) > 0 || Number(enemy.stun) > 0) {
    return makeFrame(12 + (Math.floor(time * 10) % 2), 'damage', Math.floor(time * 10) % 2);
  }
  if (enemy.diving || Number(enemy.diveTime) > 0 || enemy.charging) return makeFrame(11, 'attack');
  if (enemy.attackPending || Number(enemy.aim) > 0.12) return makeFrame(10, 'windUp');

  const moving = Number(enemy.walkBlend) > 0.12 || Math.abs(Number(enemy.vx) || 0) > 0.1;
  const animation = moving ? GEIST_SPRITE_LAYOUT.animations.move : GEIST_SPRITE_LAYOUT.animations.idle;
  const frame = Math.floor(time * animation.fps) % animation.indices.length;
  return makeFrame(animation.indices[frame], moving ? 'move' : 'idle', frame);
}

/** Asynchronous sprite loader with a graceful Canvas-model fallback. */
export function createGeistSpriteAtlas({
  documentRef = globalThis.document,
  consoleRef = globalThis.console,
  src = new URL('../../../assets/sprites/geist/geist-atlas.png?v=4.56.0', import.meta.url).href
} = {}) {
  let image = null;
  let ready = false;
  let failed = false;
  const listeners = new Set();
  const notify = () => {
    const status = Object.freeze({ ready, failed, src: image?.currentSrc || image?.src || src });
    for (const listener of [...listeners]) {
      try { listener(status); } catch (error) { consoleRef?.warn?.('[Geist sprites] status listener failed', error); }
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
      consoleRef?.warn?.(`[Geist sprites] Не удалось загрузить атлас: ${src}`);
    };
    image.src = src;
  } else failed = true;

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
    draw(ctx, frame, dx, dy, dw = GEIST_SPRITE_LAYOUT.frameWidth, dh = GEIST_SPRITE_LAYOUT.frameHeight) {
      if (!ready || !image || !ctx?.drawImage || !frame) return false;
      ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, dx, dy, dw, dh);
      return true;
    }
  });
}

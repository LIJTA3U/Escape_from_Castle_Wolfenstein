/** One full-body Blazkowicz sprite atlas. Every pose comes from the same artwork set. */
export const BLAZKOWICZ_SPRITE_LAYOUT = Object.freeze({
  columns: 6,
  rows: 7,
  frameWidth: 128,
  frameHeight: 112,
  frameCount: 42,
  animations: Object.freeze({
    idle: Object.freeze({ frames: 3, indices: Object.freeze([0, 1, 2]), fps: 3, groundAnchors: Object.freeze([108, 108, 108]) }),
    walk: Object.freeze({ frames: 4, indices: Object.freeze([3, 4, 5, 4]), fps: 7.5, groundAnchors: Object.freeze([108, 108, 108, 108]) }),
    run: Object.freeze({ frames: 6, indices: Object.freeze([6, 7, 8, 9, 10, 11]), fps: 11, groundAnchors: Object.freeze([108, 108, 108, 108, 108, 108]) }),
    crouch: Object.freeze({ frames: 4, indices: Object.freeze([18, 19, 18, 19]), fps: 3, groundAnchors: Object.freeze([108, 108, 108, 108]) }),
    crouchWalk: Object.freeze({ frames: 6, indices: Object.freeze([12, 13, 14, 15, 16, 17]), fps: 7, groundAnchors: Object.freeze([108, 108, 108, 108, 108, 108]) })
  })
});

/** Backwards-compatible name: Sprite mode now uses only the unified 6x7 model. */
export const BLAZKOWICZ_ARMED_SPRITE_LAYOUT = BLAZKOWICZ_SPRITE_LAYOUT;

/** Legacy API delegates to the single full-body atlas. */
export function selectBlazkowiczArmedSpriteFrame(options = {}) {
  return selectBlazkowiczSpriteFrame(options);
}

/** Combat and traversal poses are cells in the same full-body atlas, not a second sprite set. */
export const BLAZKOWICZ_ACTION_SPRITE_LAYOUT = Object.freeze({
  columns: 6, rows: 7, rowOffset: 0, frameWidth: 128, frameHeight: 112,
  animations: Object.freeze({
    jumpUp: Object.freeze({ frame: 0, groundAnchorY: 108 }),
    jumpApex: Object.freeze({ frame: 1, groundAnchorY: 108 }),
    jumpDown: Object.freeze({ frame: 2, groundAnchorY: 108 }),
    landing: Object.freeze({ frame: 3, groundAnchorY: 108 }),
    crouchJump: Object.freeze({ frames: Object.freeze([1, 2]), fps: 7, groundAnchorY: 108 }),
    fire: Object.freeze({ frames: Object.freeze([24, 25, 26]), fps: 14, groundAnchorY: 108 }),
    hit: Object.freeze({ frames: Object.freeze([36, 37]), fps: 8, groundAnchorY: 108 }),
    reload: Object.freeze({ frames: Object.freeze([27, 28, 29]), fps: 5, groundAnchorY: 108 }),
    aim: Object.freeze({ frame: 25, groundAnchorY: 108 }),
    punch: Object.freeze({ frames: Object.freeze([30, 31, 30]), fps: 11, groundAnchorY: 108 }),
    knife: Object.freeze({ frames: Object.freeze([32, 33, 32]), fps: 11, groundAnchorY: 108 }),
    bayonet: Object.freeze({ frames: Object.freeze([30, 31, 32, 33, 34, 35]), fps: 18, groundAnchorY: 108 }),
    grenade: Object.freeze({ frames: Object.freeze([34, 35]), fps: 5, groundAnchorY: 108 }),
    pickup: Object.freeze({ frames: Object.freeze([18, 19]), fps: 6, groundAnchorY: 108 }),
    hurt: Object.freeze({ frame: 36, groundAnchorY: 108 }),
    climb: Object.freeze({ frames: Object.freeze([39, 38, 40]), fps: 7, groundAnchorY: 108 }),
    death: Object.freeze({ frame: 41, groundAnchorY: 108 })
  })
});

/**
 * The user's supplied 4x4 action sheet. Frame 7 supplies the weapon-neutral
 * upper-body grip pose; punch/knife/grenade/hurt/death still use the authored
 * action poses. The equipped weapon layer handles aim/fire/reload, while the
 * same source wrist pixels are restored above the firearm to preserve contact.
 */
export const BLAZKOWICZ_REFERENCE_ACTION_LAYOUT = Object.freeze({
  columns: 4, rows: 4, frameWidth: 128, frameHeight: 112, frameCount: 16,
  frames: Object.freeze({
    jumpUp: 0, jumpApex: 1, jumpDown: 2, landing: 3,
    fire: 4, damage: 5, reload: 6, aim: 7,
    punchReady: 8, punchStrike: 9, knifeReady: 10, knifeStrike: 11,
    grenadeReady: 12, grenadeRelease: 13, hurt: 14, death: 15
  })
});

function makeReferenceActionFrame(index, animation, frame = 0) {
  const safeIndex = Math.max(0, Math.min(15, Math.trunc(index)));
  return Object.freeze({ animation, frame, atlasFrame: safeIndex,
    sx: (safeIndex % 4) * 128, sy: Math.floor(safeIndex / 4) * 112,
    sw: 128, sh: 112, groundAnchorY: 108 });
}

/** Select an authored frame from the exact 4x4 sheet supplied by the user. */
export function selectBlazkowiczReferenceActionFrame({ player = {}, aiming = false } = {}) {
  if (player.hp <= 0 || player.alive === false) {
    return makeReferenceActionFrame(BLAZKOWICZ_REFERENCE_ACTION_LAYOUT.frames.death, 'death');
  }
  const grenadeTime = Math.max(0, Number(player.grenadeThrowAnim) || 0);
  if (grenadeTime > 0) {
    const progress = Math.max(0, Math.min(1, 1 - grenadeTime / .48));
    return makeReferenceActionFrame(progress < .42 ? 12 : 13, progress < .42 ? 'grenadeReady' : 'grenadeRelease', progress < .42 ? 0 : 1);
  }
  const meleeTime = Math.max(0, Number(player.meleeAnim) || 0);
  if (meleeTime > 0) {
    const strike = meleeTime < .20;
    const knife = player.meleeAnimKind === 'knife';
    const index = knife ? (strike ? 11 : 10) : (strike ? 9 : 8);
    return makeReferenceActionFrame(index, knife ? (strike ? 'knifeStrike' : 'knifeReady') : (strike ? 'punchStrike' : 'punchReady'), strike ? 1 : 0);
  }
  if (Number(player.damagePulse) > 0 || (Number(player.portraitReactionTimer) > 0 && player.portraitReaction === 'damage')) {
    return makeReferenceActionFrame(14, 'hurt');
  }
  // Aim, fire, reload and jumping keep the same armed body sprite. The live
  // selected weapon atlas owns those states, so a generic gun baked into the
  // reference action sheet can never replace the MP-43/Tesla/Rail gun.
  // Its recoil, reload pose and rotation stay attached to the player's hands.
  if (aiming || Number(player.fireAnim) > 0 || Number(player.reloadAnim) > 0 ||
      Number(player.panzerLoadTimer) > 0 || (!player.crouch && player.onGround === false)) return null;
  return null;
}

/** Query-string switch for the sprite renderer. */
export function isBlazkowiczSpritePreviewEnabled(search = globalThis.location?.search || '') {
  try { return new URLSearchParams(String(search || '')).get('playerSprites') === '1'; }
  catch { return false; }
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
  try { storage?.setItem?.(BLAZKOWICZ_RENDER_MODE_STORAGE_KEY, mode); return true; }
  catch { return false; }
}

function makeAtlasFrame(index, animation, frame, groundAnchorY = 108) {
  const safeIndex = Math.max(0, Math.min(BLAZKOWICZ_SPRITE_LAYOUT.frameCount - 1, Math.trunc(index)));
  return Object.freeze({ animation, frame, atlasFrame: safeIndex, groundAnchorY,
    sx: (safeIndex % BLAZKOWICZ_SPRITE_LAYOUT.columns) * BLAZKOWICZ_SPRITE_LAYOUT.frameWidth,
    sy: Math.floor(safeIndex / BLAZKOWICZ_SPRITE_LAYOUT.columns) * BLAZKOWICZ_SPRITE_LAYOUT.frameHeight,
    sw: BLAZKOWICZ_SPRITE_LAYOUT.frameWidth, sh: BLAZKOWICZ_SPRITE_LAYOUT.frameHeight });
}

/** Full-body weapon-ready pose from the canonical 6x7 atlas (frame 24).
 * It is a weapon-neutral two-hand holding pose: firearm geometry is never baked into the body atlas.
 */
export const BLAZKOWICZ_WEAPON_READY_FRAME = Object.freeze({
  animation: 'weaponReady', frame: 0, atlasFrame: 24, groundAnchorY: 108,
  sx: 0, sy: 4 * 112, sw: 128, sh: 112
});
/** Backwards-compatible semantic alias for the original Luger-ready pose. */
export const BLAZKOWICZ_PISTOL_READY_FRAME = Object.freeze({
  ...BLAZKOWICZ_WEAPON_READY_FRAME, animation: 'pistolReady'
});

/** Select an atlas cell using the current game's existing movement state. */
export function selectBlazkowiczSpriteFrame({ player = {}, worldSpeed = 0, gameClock = 0 } = {}) {
  const speed = Math.abs(Number(worldSpeed) || 0);
  const clock = Math.max(0, Number(gameClock) || 0);
  let animation;
  let fps;
  if (player.crouch) {
    animation = speed > 0.5 ? 'crouchWalk' : 'crouch';
    fps = BLAZKOWICZ_SPRITE_LAYOUT.animations[animation].fps;
  } else if (speed >= 0.5 && (player.spriteRunActive ?? speed >= 13.2)) { animation = 'run'; fps = 10; }
  else if (speed > 0.5) { animation = 'walk'; fps = 8; }
  else { animation = 'idle'; fps = 3; }
  const descriptor = BLAZKOWICZ_SPRITE_LAYOUT.animations[animation];
  // Crouch idle is deliberately one still cell. The old four-frame loop
  // included anticipatory crouch-hop silhouettes, which looked like a jump
  // even when the movement input was released.
  if (animation === 'crouch') {
    const stillIndex = descriptor.indices.indexOf(18) >= 0 ? 18 : descriptor.indices[0];
    return makeAtlasFrame(stillIndex, animation, 0, descriptor.groundAnchors[0] ?? 108);
  }
  // Locomotion uses an accumulated gait phase advanced by fixed simulation
  // steps, not wall-clock time. This avoids frame skipping/jitter at variable
  // render rates and prevents animation speed from snapping with world speed.
  const phaseKey = animation === 'run' ? 'spriteRunPhase'
    : animation === 'walk' ? 'spriteWalkPhase'
      : animation === 'crouchWalk' ? 'spriteCrouchWalkPhase' : null;
  const phase = phaseKey && Number.isFinite(player[phaseKey])
    ? player[phaseKey] : clock * fps;
  const frame = Math.floor(Math.max(0, phase)) % descriptor.frames;
  const atlasFrame = descriptor.indices[frame];
  return makeAtlasFrame(atlasFrame, animation, frame, descriptor.groundAnchors[frame] ?? 108);
}

/** Select a full-body action pose without changing the simulation or hitbox. */
export function selectBlazkowiczActionSpriteFrame({ player = {}, gameClock = 0, aiming = false, deathSequence = null } = {}) {
  const clock = Math.max(0, Number(gameClock) || 0);
  const getFrame = (animation, index = 0) => {
    const descriptor = BLAZKOWICZ_ACTION_SPRITE_LAYOUT.animations[animation];
    if (!descriptor) return null;
    const frames = descriptor.frames || [descriptor.frame];
    const pick = frames[Math.max(0, Math.min(frames.length - 1, Math.trunc(index)))];
    const fallbackIndex = ({ jumpUp: 20, jumpApex: 21, jumpDown: 22, landing: 23 })[animation];
    if (['jumpUp', 'jumpApex', 'jumpDown', 'landing'].includes(animation) || animation === 'crouchJump') {
      const safe = Math.max(0, Math.min(15, pick));
      const fallback = makeAtlasFrame(fallbackIndex ?? (safe === 1 ? 21 : 22), animation, safe, descriptor.groundAnchorY ?? 108);
      return Object.freeze({ ...fallback, atlas: 'action', actionSx: (safe % 4) * 128,
        actionSy: Math.floor(safe / 4) * 112, actionSw: 128, actionSh: 112 });
    }
    return makeAtlasFrame(pick, animation, pick, descriptor.groundAnchorY ?? 108);
  };

  // Death must take priority over crouch or other transient action states.
  if (player.hp <= 0 || player.alive === false || deathSequence) {
    const elapsed = Math.max(0, Number(deathSequence?.elapsed) || 0);
    // Both death types animate through impact and collapse before the corpse
    // frame. Explosive deaths are then dissolved by the ash effect layer.
    if (deathSequence && elapsed < .32) return getFrame('hit', 0);
    if (deathSequence && elapsed < .82) return getFrame('hit', 1);
    return getFrame('death');
  }

  // An airborne crouch without the authored low-hop state keeps the crouch silhouette.
  if (player.crouch && player.onGround === false && player.crouchJump !== true) return null;

  const meleeTime = Math.max(0, Number(player.meleeAnim) || 0);
  const throwTime = Math.max(0, Number(player.grenadeThrowAnim) || 0);
  const stoneTime = Math.max(0, Number(player.stoneThrowAnim) || 0);
  const weaponThrowTime = Math.max(0, Number(player.throwAnim) || 0);
  const reloadTime = Math.max(0, Number(player.reloadAnim) || 0);
  const panzerLoadTime = Math.max(0, Number(player.panzerLoadTimer) || 0);
  const fireTime = Math.max(0, Number(player.fireAnim) || 0);

  // Stairs are ordinary floor geometry: only an active vertical ladder
  // transition may select the ladder pose (whose source art once included rungs).
  if (player.climbTargetY != null) {
    const frames = BLAZKOWICZ_ACTION_SPRITE_LAYOUT.animations.climb.frames;
    return getFrame('climb', Math.floor(clock * 7) % frames.length);
  }
  if (Number(player.damagePulse) > 0 || Math.abs(Number(player.knockbackVelocity) || 0) > 1.2) {
    return getFrame('hit', Math.floor(clock * 8) % 2);
  }
  if (meleeTime > 0) {
    const progress = Math.max(0, Math.min(1, 1 - meleeTime / .34));
    const animation = player.meleeAnimKind === 'bayonet' ? 'bayonet'
      : player.meleeAnimKind === 'knife' ? 'knife' : 'punch';
    const frames = BLAZKOWICZ_ACTION_SPRITE_LAYOUT.animations[animation].frames;
    const frameIndex = Math.min(frames.length - 1, Math.floor(progress * frames.length));
    const pose = getFrame(animation, frameIndex);
    if (animation === 'knife') return Object.freeze({ ...pose, animation: progress < .38 ? 'knifeReady' : 'knifeStrike' });
    if (animation === 'punch') return Object.freeze({ ...pose, animation: progress < .38 ? 'punchReady' : 'punchStrike' });
    return pose;
  }
  if (throwTime > 0 || stoneTime > 0 || weaponThrowTime > 0) {
    const elapsed = Math.max(0, Math.min(1, 1 - Math.max(throwTime, stoneTime, weaponThrowTime) / .48));
    const release = elapsed >= .42;
    return Object.freeze({ ...getFrame('grenade', release ? 1 : 0), animation: release ? 'grenadeRelease' : 'grenadeReady' });
  }
  const pickupTime = Math.max(0, Number(player.pickupAnim) || 0);
  if (pickupTime > 0) {
    const elapsed = Math.max(0, Math.min(1, 1 - pickupTime / .42));
    return getFrame('pickup', Math.min(1, Math.floor(elapsed * 2)));
  }
  if (player.crouch && player.onGround !== false) return null;
  // Fire, aim and reload are animated by the selected weapon atlas. Keeping the
  // body on its weapon-neutral grip pose prevents a second generic rifle/arms
  // silhouette from appearing over the exact equipped weapon.
  if (fireTime > 0 || reloadTime > 0 || panzerLoadTime > 0 || aiming || player.peekState?.active) return null;
  // Movement and airborne states remain selected below using the same atlas
  // and a shared floor anchor; weapon-specific action layers never alter body scale.
  if (Number(player.landAnim) > 0) return getFrame('landing');
  if (!player.onGround) {
    const vy = Number(player.vy) || 0;
    if (player.crouch && player.crouchJump === true) return getFrame('crouchJump', vy > 2.5 ? 1 : 0);
    if (player.windowExitTransit) return null;
    const phase = player.jumpAnimPhase || (vy < -2.5 ? 'up' : vy > 2.5 ? 'down' : 'apex');
    return getFrame(phase === 'up' ? 'jumpUp' : phase === 'down' ? 'jumpDown' : 'jumpApex');
  }
  if (reloadTime > 0 || panzerLoadTime > 0 || fireTime > 0) return null;
  if (player.peekState?.active || aiming) return null;
  return null;
}


/**
 * Anatomical arm anchors for the optional sprite rig. Grip points deliberately
 * match the hand marks drawn by weapon-renderer.js so sleeves end at the palms.
 * The support arm takes a low, bent path; the trigger arm stays compact and
 * behind it, avoiding the old crossed-elbow knot at the centre of the chest.
 */

/** Loads the local atlas once and draws a selected frame when it is ready. */
export function createPlayerSpriteAtlas({ documentRef = globalThis.document, consoleRef = globalThis.console, src = new URL('../../../assets/sprites/blazkowicz/blazkowicz-full-atlas.png?v=4.55.0', import.meta.url).href, actionSrc = new URL('../../../assets/sprites/blazkowicz/blazkowicz-action-atlas.png?v=4.55.0', import.meta.url).href } = {}) {
  let image = null;
  let actionImage = null;
  let actionReady = false;
  let ready = false;
  let failed = false;
  const listeners = new Set();
  const notify = () => {
    const status = Object.freeze({ ready, failed, src: image?.currentSrc || image?.src || src });
    for (const listener of [...listeners]) {
      try { listener(status); } catch (error) { consoleRef?.warn?.('[Blazkowicz sprites] status listener failed', error); }
    }
  };

  if (documentRef?.createElement) {
    actionImage = documentRef.createElement('img');
    actionImage.decoding = 'async';
    actionImage.onload = () => { actionReady = true; notify(); };
    actionImage.onerror = () => { actionReady = false; consoleRef?.warn?.(`[Blazkowicz sprites] action atlas fallback: ${actionSrc}`); notify(); };
    actionImage.src = actionSrc;
    image = documentRef.createElement('img');
    image.decoding = 'async';
    image.onload = () => { ready = true; failed = false; notify(); };
    image.onerror = () => {
      ready = false;
      failed = true;
      notify();
      consoleRef?.warn?.(`[Blazkowicz sprites] Не удалось загрузить атлас: ${src}`);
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
      if (frame.atlas === 'action' && actionReady && actionImage) {
        ctx.drawImage(actionImage, frame.actionSx, frame.actionSy, frame.actionSw, frame.actionSh, dx, dy, dw, dh);
        return true;
      }
      ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, dx, dy, dw, dh);
      return true;
    }
  });
}

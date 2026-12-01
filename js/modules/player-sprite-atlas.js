/** One full-body Blazkowicz sprite atlas. Every pose comes from the same artwork set. */
export const BLAZKOWICZ_SPRITE_LAYOUT = Object.freeze({
  columns: 6,
  rows: 7,
  frameWidth: 128,
  frameHeight: 112,
  frameCount: 42,
  animations: Object.freeze({
    idle: Object.freeze({ frames: 3, indices: Object.freeze([0, 1, 2]), fps: 3, groundAnchors: Object.freeze([108, 108, 108]) }),
    walk: Object.freeze({ frames: 3, indices: Object.freeze([3, 4, 5]), fps: 8, groundAnchors: Object.freeze([108, 108, 108]) }),
    run: Object.freeze({ frames: 6, indices: Object.freeze([6, 7, 8, 9, 10, 11]), fps: 11, groundAnchors: Object.freeze([108, 108, 108, 108, 108, 108]) }),
    crouch: Object.freeze({ frames: 4, indices: Object.freeze([18, 19, 20, 23]), fps: 3, groundAnchors: Object.freeze([108, 108, 108, 108]) }),
    crouchWalk: Object.freeze({ frames: 6, indices: Object.freeze([12, 13, 14, 15, 16, 17]), fps: 7, groundAnchors: Object.freeze([108, 108, 108, 108, 108, 108]) })
  })
});

/**
 * One complete armed-body atlas. Both sleeves and gloved hands are painted
 * into every frame, so Sprite mode never layers a second procedural pair of
 * arms over the character. The held gun remains one independent layer.
 */
export const BLAZKOWICZ_ARMED_SPRITE_LAYOUT = Object.freeze({
  columns: 4, rows: 5, frameWidth: 128, frameHeight: 112, frameCount: 20,
  animations: Object.freeze({
    idle: Object.freeze({ indices: Object.freeze([0, 1, 2, 3]), fps: 3 }),
    walk: Object.freeze({ indices: Object.freeze([4, 5, 6, 7]), fps: 6 }),
    run: Object.freeze({ indices: Object.freeze([8, 9, 10, 11]), fps: 9 }),
    crouch: Object.freeze({ indices: Object.freeze([12, 13, 14, 15]), fps: 3 }),
    crouchWalk: Object.freeze({ indices: Object.freeze([16, 17, 18, 19]), fps: 5.5 })
  })
});

function makeArmedAtlasFrame(index, animation, frame) {
  const safeIndex = Math.max(0, Math.min(BLAZKOWICZ_ARMED_SPRITE_LAYOUT.frameCount - 1, Math.trunc(index)));
  return Object.freeze({
    animation, frame, atlasFrame: safeIndex, groundAnchorY: 108,
    sx: (safeIndex % BLAZKOWICZ_ARMED_SPRITE_LAYOUT.columns) * 128,
    sy: Math.floor(safeIndex / BLAZKOWICZ_ARMED_SPRITE_LAYOUT.columns) * 112,
    sw: 128, sh: 112
  });
}

/** Select locomotion from the same armed model for idle/walk/run/crouch. */
export function selectBlazkowiczArmedSpriteFrame({ player = {}, worldSpeed = 0, gameClock = 0 } = {}) {
  const speed = Math.abs(Number(worldSpeed) || 0);
  const clock = Math.max(0, Number(gameClock) || 0);
  let animation = 'idle';
  if (player.crouch) animation = speed > .5 ? 'crouchWalk' : 'crouch';
  else if (speed >= .5 && (player.spriteRunActive ?? speed >= 13.2)) animation = 'run';
  else if (speed > .5) animation = 'walk';
  const descriptor = BLAZKOWICZ_ARMED_SPRITE_LAYOUT.animations[animation];
  if (animation === 'crouch') {
    // Static crouch cell prevents idle crouching from cycling a hop-like frame.
    return makeArmedAtlasFrame(descriptor.indices[0], animation, 0);
  }
  const phaseKey = animation === 'run' ? 'spriteRunPhase'
    : animation === 'walk' ? 'spriteWalkPhase'
      : animation === 'crouchWalk' ? 'spriteCrouchWalkPhase' : null;
  const phase = phaseKey && Number.isFinite(player[phaseKey]) ? player[phaseKey] : clock * descriptor.fps;
  const frame = Math.floor(Math.max(0, phase)) % descriptor.indices.length;
  return makeArmedAtlasFrame(descriptor.indices[frame], animation, frame);
}

/** Combat and traversal poses are cells in the same full-body atlas, not a second sprite set. */
export const BLAZKOWICZ_ACTION_SPRITE_LAYOUT = Object.freeze({
  columns: 6, rows: 7, rowOffset: 0, frameWidth: 128, frameHeight: 112,
  animations: Object.freeze({
    jumpUp: Object.freeze({ frame: 20, groundAnchorY: 108 }),
    jumpApex: Object.freeze({ frame: 21, groundAnchorY: 108 }),
    jumpDown: Object.freeze({ frame: 22, groundAnchorY: 108 }),
    landing: Object.freeze({ frame: 23, groundAnchorY: 108 }),
    crouchJump: Object.freeze({ frames: Object.freeze([21, 22]), fps: 7, groundAnchorY: 108 }),
    fire: Object.freeze({ frames: Object.freeze([24, 25, 26]), fps: 14, groundAnchorY: 108 }),
    hit: Object.freeze({ frames: Object.freeze([36, 37]), fps: 8, groundAnchorY: 108 }),
    reload: Object.freeze({ frames: Object.freeze([27, 28, 29]), fps: 5, groundAnchorY: 108 }),
    aim: Object.freeze({ frame: 25, groundAnchorY: 108 }),
    punchReady: Object.freeze({ frame: 30, groundAnchorY: 108 }),
    punchStrike: Object.freeze({ frame: 31, groundAnchorY: 108 }),
    knifeReady: Object.freeze({ frame: 32, groundAnchorY: 108 }),
    knifeStrike: Object.freeze({ frame: 33, groundAnchorY: 108 }),
    grenadeReady: Object.freeze({ frame: 34, groundAnchorY: 108 }),
    grenadeRelease: Object.freeze({ frame: 35, groundAnchorY: 108 }),
    hurt: Object.freeze({ frame: 36, groundAnchorY: 108 }),
    climb: Object.freeze({ frames: Object.freeze([39, 38, 40]), fps: 7, groundAnchorY: 108 }),
    death: Object.freeze({ frame: 41, groundAnchorY: 108 })
  })
});

/**
 * The user's supplied 4x4 action sheet. It is intentionally kept separate
 * from locomotion so the same full-body base model is used for idle/walk/run,
 * while punch/knife/grenade/hurt/death use these authored action poses. The equipped
 * weapon layer handles aim/fire/reload/jump so a generic baked gun is never substituted.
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
  // reference action sheet can never replace the Storm Rifle/Tesla/Rail gun.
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
export function selectBlazkowiczActionSpriteFrame({ player = {}, gameClock = 0, aiming = false } = {}) {
  const clock = Math.max(0, Number(gameClock) || 0);
  const getFrame = (animation, index = 0) => {
    const descriptor = BLAZKOWICZ_ACTION_SPRITE_LAYOUT.animations[animation];
    if (!descriptor) return null;
    const frames = descriptor.frames || [descriptor.frame];
    const pick = frames[Math.max(0, Math.min(frames.length - 1, Math.trunc(index)))];
    return makeAtlasFrame(pick, animation, pick, descriptor.groundAnchorY ?? 108);
  };

  // On the ground, crouching always wins over standing action artwork. Weapon,
  // muzzle-flash and hit effects are still drawn by their existing gameplay layers.
  if (player.crouch && player.onGround !== false) return null;
  // A low crouch-jump is an explicit movement state. Merely being crouched
  // while a window-exit/fall transition is active must not play jump artwork.
  if (player.crouch && player.onGround === false && player.crouchJump !== true) return null;

  const meleeTime = Math.max(0, Number(player.meleeAnim) || 0);
  const throwTime = Math.max(0, Number(player.grenadeThrowAnim) || 0);
  const stoneTime = Math.max(0, Number(player.stoneThrowAnim) || 0);
  const weaponThrowTime = Math.max(0, Number(player.throwAnim) || 0);
  const reloadTime = Math.max(0, Number(player.reloadAnim) || 0);
  const panzerLoadTime = Math.max(0, Number(player.panzerLoadTimer) || 0);

  if (player.hp <= 0 || player.alive === false) return getFrame('death');
  if (meleeTime > 0) {
    const progress = 1 - Math.min(1, meleeTime / .34);
    const index = progress < .24 ? 0 : 1;
    return getFrame(player.meleeAnimKind === 'knife'
      ? (index ? 'knifeStrike' : 'knifeReady')
      : (index ? 'punchStrike' : 'punchReady'));
  }
  if (throwTime > 0 || stoneTime > 0 || weaponThrowTime > 0) {
    // Frame 35 contains a stray dark streak in the source atlas. Reuse the
    // intact raised-grenade pose for the release beat instead of painting it.
    return getFrame('grenadeReady');
  }
  // Fire and reload artwork in the body atlas has a baked rifle. Keep the
  // character's current base pose and let the equipped weapon sprite animate
  // independently; this prevents one atlas gun replacing all seven weapons.
  if (reloadTime > 0 || panzerLoadTime > 0) return null;
  if (Number(player.damagePulse) > 0 || Math.abs(Number(player.knockbackVelocity) || 0) > 1.2) {
    return getFrame('hit', Math.floor(clock * 8) % 2);
  }
  // Weapon recoil is animated by the live, selected weapon sprite. The body
  // atlas fire frames also contain a fixed rifle and are intentionally skipped.
  if (Number(player.landAnim) > 0) return getFrame('landing');
  // Pickup gestures do not borrow the reload cell because it contains a baked gun.
  if (player.climbTargetY != null || player.stairBuildingId || player.climbBuildingId) {
    // The source climb cells include a complete painted ladder. Reuse the
    // matching walk poses in place so only the world's real ladder is visible.
    const frames = BLAZKOWICZ_SPRITE_LAYOUT.animations.walk.indices;
    const frame = Math.floor(clock * 7) % frames.length;
    return makeAtlasFrame(frames[frame], 'climb', frame, 108);
  }
  if (!player.onGround) {
    const vy = Number(player.vy) || 0;
    if (player.crouch) {
      if (player.crouchJump === true) return getFrame('crouchJump', vy > 2.5 ? 1 : 0);
      return null;
    }
    // Window exits and other scripted falls are not jump inputs. Only select
    // jump artwork for a genuine upward launch / ongoing jump arc.
    if (player.windowExitTransit) return null;
    return getFrame(vy < -2.5 ? 'jumpUp' : vy > 2.5 ? 'jumpDown' : 'jumpApex');
  }
  // Aiming poses are selected by the weapon's own rotation; the atlas aim
  // frame contains a permanent rifle and would hide the current weapon.
  if (player.peekState?.active || aiming) return null;
  // Idle gestures that borrow the aiming/reload atlas frames would again
  // introduce the baked rifle; keep the same body model instead.
  return null;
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

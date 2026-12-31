/**
 * Real, transparent weapon sprite atlas used by the experimental player renderer.
 * Rows are equipped weapon slots; columns are reusable action poses:
 * idle, aim, fire and reload. The legacy Canvas weapon drawing remains untouched.
 */
export const PLAYER_WEAPON_SPRITE_COUNT = 7;
export const PLAYER_WEAPON_SPRITE_LAYOUT = Object.freeze({
  image: 'weapons-atlas.png',
  columns: 5,
  rows: PLAYER_WEAPON_SPRITE_COUNT,
  cellWidth: 192,
  cellHeight: 96,
  states: Object.freeze(['idle', 'aim', 'fire', 'reload', 'empty']),
  weapons: Object.freeze([
    'LUGER P08', 'MP40', 'BREACH SHOTGUN', 'MP-43',
    'PANZERFAUST', 'RAIL CANNON', 'TESLA GUN'
  ])
});

/**
 * Authored attachment transforms for the full-body armed pose in the canonical
 * 6x7 Blazkowicz atlas. The weapon-only PNGs overlay its existing grip; no
 * the two weapon-neutral hand patches are restored above the firearm layer.
 */
// Coordinates are measured on the weapon-neutral ready pose (frame 24), not
// copied from the old placeholder hand patches. This puts the pistol grip over
// the visible trigger hand and the long-gun support grip over the forward hand.
const BODY_HAND_PIVOT = Object.freeze({ x: 86, y: 45 });
const SUPPORT_HAND_PIVOT = Object.freeze({ x: 67, y: 44 });
const CANVAS_PISTOL_RIG = Object.freeze({
  weaponOrigin: Object.freeze({ x: 37, y: -50 }),
  weaponScale: .34,
  armPivot: Object.freeze({ x: 39, y: -50 }),
  armScale: .7,
  triggerWrist: Object.freeze({ x: 1, y: 6 }),
  supportWrist: Object.freeze({ x: 13, y: 6 }),
  triggerHand: Object.freeze({ x: 8, y: 12 }),
  supportHand: Object.freeze({ x: 32, y: 12 })
});
export const PLAYER_WEAPON_CANVAS_BOUNDS = Object.freeze([
  Object.freeze({ width: 24, height: 14.5 }),  // Luger P08: compact field-pistol scale; the source grip is attached to the trigger hand.
  Object.freeze({ width: 62, height: 32 }),  // MP40.
  Object.freeze({ width: 78, height: 24 }),  // Breach Shotgun.
  Object.freeze({ width: 44, height: 18 }),  // MP-43: compact run-scale silhouette; both grips stay anchored.
  Object.freeze({ width: 42, height: 17 }), // Panzerfaust: shortened projection so the launcher no longer dominates the body.
  Object.freeze({ width: 44, height: 18 }),  // Rail Cannon: compact heavy-weapon projection around the hand pivots.
  Object.freeze({ width: 94, height: 41 })   // Tesla Gun.
]);
export const PLAYER_WEAPON_SPRITE_ALPHA_BOUNDS = Object.freeze([
  Object.freeze({ width: 68, height: 43 }),
  Object.freeze({ width: 118, height: 56.1 }),
  Object.freeze({ width: 116, height: 39 }),
  Object.freeze({ width: 124, height: 46 }),
  Object.freeze({ width: 124, height: 39 }),
  Object.freeze({ width: 115, height: 42 }),
  Object.freeze({ width: 117, height: 44 })
]);
const makeWeaponRig = (index, gripX, gripY) => {
  const canvas = PLAYER_WEAPON_CANVAS_BOUNDS[index];
  const sprite = PLAYER_WEAPON_SPRITE_ALPHA_BOUNDS[index];
  const effectiveCanvas = canvas;
  const scaleX = effectiveCanvas.width / sprite.width;
  const scaleY = effectiveCanvas.height / sprite.height;
  // The support grip is authored from the two actual hand pivots rather than
  // guessed per weapon: after scale, it lands on the support glove exactly.
  const secondaryGrip = Object.freeze({
    x: gripX + (SUPPORT_HAND_PIVOT.x - BODY_HAND_PIVOT.x) / scaleX,
    y: gripY + (SUPPORT_HAND_PIVOT.y - BODY_HAND_PIVOT.y) / scaleY
  });
  return Object.freeze({ index, scale: (scaleX + scaleY) * .5, scaleX, scaleY,
    showSupportHandOverlay: index !== 0,
    grip: Object.freeze({ x: gripX, y: gripY }), secondaryGrip,
    pivot: BODY_HAND_PIVOT, supportPivot: SUPPORT_HAND_PIVOT,
    canvasBounds: effectiveCanvas, spriteBounds: sprite });
};

/**
 * Weapon-only attachment calibration. Main and support grips map to the two
 * hand patches in clean frame 24. Sprite display bounds are matched against the
 * measured Canvas weapon drawing; weapon gameplay values are unchanged.
 */
const WEAPON_HAND_RIGS = Object.freeze([
  makeWeaponRig(0, 121, 50),  // Luger P08: grip centre is aligned with the fist; muzzle no longer overhangs the player.
  makeWeaponRig(1, 57, 49),   // MP40: rear pistol grip, not the forward magazine/receiver.
  makeWeaponRig(2, 109, 62),  // Breach Shotgun.
  makeWeaponRig(3, 110, 62),  // MP-43.
  makeWeaponRig(4, 121, 59),  // Panzerfaust.
  makeWeaponRig(5, 106, 60),  // Rail Cannon.
  makeWeaponRig(6, 109, 62)   // Tesla Gun.
]);

export const PLAYER_WEAPON_HAND_RIG = Object.freeze({
  bodyFrameOrigin: Object.freeze({ x: -43, y: -108 }),
  canvasPistol: CANVAS_PISTOL_RIG,
  bodyHand: BODY_HAND_PIVOT,
  supportHand: SUPPORT_HAND_PIVOT,
  handOverlay: Object.freeze({
    primary: Object.freeze({ sx: 79, sy: 38, sw: 15, sh: 14 }),
    support: Object.freeze({ sx: 60, sy: 37, sw: 14, sh: 14 })
  }),
  weapons: WEAPON_HAND_RIGS,
  // Backwards-compatible aliases for older integrations. New rendering code
  // must resolve the exact weapon slot through `weapons[index]`.
  pistol: WEAPON_HAND_RIGS[0],
  longGun: WEAPON_HAND_RIGS[1]
});

export function getPlayerWeaponHandRig(weaponIndex = 0) {
  const index = Number.isInteger(weaponIndex) ? Math.max(0, Math.min(6, weaponIndex)) : 0;
  return PLAYER_WEAPON_HAND_RIG.weapons[index];
}

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const clampWeapon = value => Number.isInteger(value) ? Math.max(0, Math.min(6, value)) : 0;

/** Resolve the real atlas cell from the player's currently equipped slot. */
export function selectPlayerWeaponSpriteFrame({
  weaponIndex = 0, player = {}, aimAngle = 0
} = {}) {
  const index = clampWeapon(weaponIndex);
  const panzerLoad = index === 4 ? Math.max(0, Number(player.panzerLoadTimer) || 0) : 0;
  const emptyWeapon = Number.isFinite(player.weaponAmmo) && player.weaponAmmo <= 0;
  const reload = Math.max(0, Number(player.reloadAnim) || 0);
  const fire = Math.max(0, Number(player.fireAnim) || 0);
  let animation = 'idle';
  let progress = 1;
  if (panzerLoad > 0) {
    animation = 'panzerLoad';
    progress = 1 - clamp01(panzerLoad / 0.46);
  } else if (emptyWeapon) {
    animation = 'empty';
    progress = 1;
  } else if (reload > 0 && (player.reloadTarget == null || player.reloadTarget === index)) {
    animation = 'reload';
    progress = 1 - clamp01(reload);
  } else if (fire > 0) {
    animation = 'fire';
    progress = 1 - clamp01(fire / 0.18);
  } else if (Math.abs(Number(aimAngle) || 0) > 0.08 || player.peekState?.active) {
    animation = 'aim';
  }
  const column = animation === 'panzerLoad' ? 3 : PLAYER_WEAPON_SPRITE_LAYOUT.states.indexOf(animation);
  const reloadWave = animation === 'reload' || animation === 'panzerLoad' ? Math.sin(progress * Math.PI) : 0;
  const fireWave = animation === 'fire' ? Math.sin(progress * Math.PI) : 0;
  return Object.freeze({
    weaponIndex: index,
    animation,
    frame: column,
    column,
    row: index,
    sx: column * PLAYER_WEAPON_SPRITE_LAYOUT.cellWidth,
    sy: index * PLAYER_WEAPON_SPRITE_LAYOUT.cellHeight,
    sw: PLAYER_WEAPON_SPRITE_LAYOUT.cellWidth,
    sh: PLAYER_WEAPON_SPRITE_LAYOUT.cellHeight,
    x: animation === 'fire' ? -5.5 * fireWave : animation === 'reload' ? -1.5 * reloadWave : 0,
    y: animation === 'fire' ? -1.5 * fireWave : animation === 'reload' ? 7 * reloadWave : animation === 'aim' ? -1 : 0,
    angle: 0,
    progress
  });
}

/** Load one local PNG once; drawing then uses source rectangles from that image. */
export function createWeaponSpriteAtlas({
  documentRef = globalThis.document,
  src = new URL('../../../assets/sprites/weapons/weapons-atlas.png?v=4.77.0', import.meta.url).href
} = {}) {
  let image = null;
  let requested = false;
  let ready = false;
  let failed = false;
  const listeners = new Set();
  const status = () => Object.freeze({ ready, failed, loading: requested && !ready && !failed,
    requested, src: image?.currentSrc || image?.src || src });
  const notify = () => {
    const snapshot = status();
    for (const listener of [...listeners]) {
      try { listener(snapshot); } catch (error) {
        globalThis.console?.warn?.('[Weapon sprites] status listener failed', error);
      }
    }
  };

  // Do not request the supplied PNG atlas while the game is in Canvas mode.
  // Sprite renderer explicitly calls load() when that mode becomes active.
  function load() {
    if (requested) return !failed;
    requested = true;
    if (!documentRef?.createElement) {
      failed = true;
      notify();
      return false;
    }
    image = documentRef.createElement('img');
    if (!image) {
      failed = true;
      notify();
      return false;
    }
    image.decoding = 'async';
    image.onload = () => { ready = true; failed = false; notify(); };
    image.onerror = () => { ready = false; failed = true; notify(); };
    notify();
    image.src = src;
    return true;
  }

  return Object.freeze({
    load,
    get requested() { return requested; },
    get ready() { return ready; },
    get failed() { return failed; },
    get src() { return image?.currentSrc || image?.src || src; },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      listener(status());
      return () => listeners.delete(listener);
    },
    draw(ctx, pose, dx, dy, dw, dh) {
      load();
      if (!ready || !image || !ctx?.drawImage || !pose) return false;
      ctx.drawImage(image, pose.sx, pose.sy, pose.sw, pose.sh, dx, dy, dw, dh);
      return true;
    }
  });
}

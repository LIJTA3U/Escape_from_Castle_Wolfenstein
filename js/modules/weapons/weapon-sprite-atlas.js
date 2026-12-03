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
 * additional arms or hands are generated.
 */
const BODY_HAND_PIVOT = Object.freeze({ x: 86, y: 43 });
const makeWeaponRig = (scale, gripX, gripY) => Object.freeze({
  scale,
  // Authored contact point in the 192x96 weapon source cell. The renderer
  // scales this point before subtracting it from the body's hand pivot.
  grip: Object.freeze({ x: gripX, y: gripY }),
  pivot: BODY_HAND_PIVOT
});

/**
 * Per-weapon attachment calibration for the authored 192x96 atlas cells.
 * Grip points are measured from the real silhouettes in
 * scripts/generate-weapon-sprite-atlas.py (trigger grip or the midpoint of the
 * two support grips for heavy launchers). They are deliberately not shared:
 * a common source pivot moved every barrel away from the character's hands.
 */
const WEAPON_HAND_RIGS = Object.freeze([
  makeWeaponRig(0.48, 108, 61), // Luger P08: compact one-hand grip.
  makeWeaponRig(0.37, 109, 62), // MP40: trigger grip, support hand under the fore-end.
  makeWeaponRig(0.38, 109, 62), // Breach Shotgun: trigger grip with forward pump support.
  makeWeaponRig(0.37, 110, 62), // MP-43: trigger grip and forward handguard.
  makeWeaponRig(0.40, 121, 59), // Panzerfaust: midpoint between the two tube grips.
  makeWeaponRig(0.38, 106, 60), // Rail Cannon: midpoint between rear and forward grips.
  makeWeaponRig(0.38, 109, 62)  // Tesla Gun: insulated rear grip and forward stabilizer.
]);

export const PLAYER_WEAPON_HAND_RIG = Object.freeze({
  bodyFrameOrigin: Object.freeze({ x: -43, y: -108 }),
  bodyHand: BODY_HAND_PIVOT,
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
  src = new URL('../../../assets/sprites/weapons/weapons-atlas.png?v=4.17.0', import.meta.url).href
} = {}) {
  let image = null;
  let ready = false;
  let failed = false;
  const listeners = new Set();
  const notify = () => {
    const status = Object.freeze({ ready, failed, src: image?.currentSrc || image?.src || src });
    for (const listener of [...listeners]) {
      try { listener(status); } catch (error) {
        globalThis.console?.warn?.('[Weapon sprites] status listener failed', error);
      }
    }
  };

  if (documentRef?.createElement) {
    image = documentRef.createElement('img');
    image.decoding = 'async';
    image.onload = () => { ready = true; failed = false; notify(); };
    image.onerror = () => { ready = false; failed = true; notify(); };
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
    draw(ctx, pose, dx, dy, dw, dh) {
      if (!ready || !image || !ctx?.drawImage || !pose) return false;
      ctx.drawImage(image, pose.sx, pose.sy, pose.sw, pose.sh, dx, dy, dw, dh);
      return true;
    }
  });
}

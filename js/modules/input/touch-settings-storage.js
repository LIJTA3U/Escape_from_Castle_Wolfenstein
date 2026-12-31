/** Versioned persistence for user-customized mobile touch controls. */
export const TOUCH_LAYOUT_VERSION = 2;
export const TOUCH_LAYOUT_STORAGE_KEY = 'wolfenstein.touch-layout';
export const DEFAULT_TOUCH_LAYOUT = Object.freeze({
  touchStick: Object.freeze({ x: 8, y: 77, size: 116, opacity: .48 }),
  // Weapon aim is now controlled directly by tapping/dragging on the world.
  // Keep the old aim-area setting for saved-layout compatibility, but hide it.
  touchAim: Object.freeze({ x: 82, y: 76, size: 96, opacity: .15 }),
  fire: Object.freeze({ x: 94, y: 60, size: 52, opacity: .84 }),
  jump: Object.freeze({ x: 82, y: 76, size: 42, opacity: .68 }),
  crouch: Object.freeze({ x: 76, y: 76, size: 42, opacity: .62 }),
  melee: Object.freeze({ x: 70, y: 76, size: 42, opacity: .62 }),
  knife: Object.freeze({ x: 64, y: 76, size: 40, opacity: .58 }),
  reload: Object.freeze({ x: 94, y: 76, size: 42, opacity: .62 }),
  grenade: Object.freeze({ x: 82, y: 60, size: 42, opacity: .62 }),
  interact: Object.freeze({ x: 76, y: 60, size: 42, opacity: .62 }),
  throw: Object.freeze({ x: 70, y: 60, size: 40, opacity: .58 }),
  peek: Object.freeze({ x: 64, y: 60, size: 40, opacity: .58 }),
  weaponWheel: Object.freeze({ x: 88, y: 60, size: 42, opacity: .68 }),
  weaponWheelPanel: Object.freeze({ x: 82, y: 48, size: 196, opacity: .94 })
});
const clone = value => JSON.parse(JSON.stringify(value));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function loadTouchLayout(storage = undefined) {
  try {
    const target = storage ?? globalThis.localStorage;
    const saved = JSON.parse(target?.getItem(TOUCH_LAYOUT_STORAGE_KEY) || 'null');
    if (!saved || !saved.layout || !Number.isFinite(saved.version) || saved.version !== TOUCH_LAYOUT_VERSION) {
      return clone(DEFAULT_TOUCH_LAYOUT);
    }
    const result = clone(DEFAULT_TOUCH_LAYOUT);
    for (const [id, value] of Object.entries(saved.layout)) {
      if (!result[id] || !value || !['x','y','size','opacity'].every(key => Number.isFinite(value[key]))) continue;
      result[id] = {
        x: clamp(value.x, 2, 98),
        y: clamp(value.y, 5, 95),
        size: clamp(value.size, 36, 180),
        opacity: clamp(value.opacity, .15, 1)
      };
    }
    return result;
  } catch { return clone(DEFAULT_TOUCH_LAYOUT); }
}

export function saveTouchLayout(layout, storage = undefined) {
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target?.setItem) return false;
    target.setItem(TOUCH_LAYOUT_STORAGE_KEY, JSON.stringify({
      version: TOUCH_LAYOUT_VERSION,
      layout: loadFromObject(layout)
    }));
    return true;
  } catch { return false; }
}

function loadFromObject(layout) {
  const result = clone(DEFAULT_TOUCH_LAYOUT);
  for (const [id, value] of Object.entries(layout || {})) {
    if (!result[id] || !value || !['x','y','size','opacity'].every(key => Number.isFinite(value[key]))) continue;
    result[id] = {
      x: clamp(value.x, 2, 98), y: clamp(value.y, 5, 95),
      size: clamp(value.size, 36, 180), opacity: clamp(value.opacity, .15, 1)
    };
  }
  return result;
}

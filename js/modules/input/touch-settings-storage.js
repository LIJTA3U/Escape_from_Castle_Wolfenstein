/** Versioned persistence for user-customized mobile touch controls. */
export const TOUCH_LAYOUT_VERSION = 1;
export const TOUCH_LAYOUT_STORAGE_KEY = 'wolfenstein.touch-layout';
export const DEFAULT_TOUCH_LAYOUT = Object.freeze({
  touchStick: Object.freeze({ x: 8, y: 76, size: 132, opacity: .48 }),
  touchAim: Object.freeze({ x: 82, y: 76, size: 112, opacity: .25 }),
  fire: Object.freeze({ x: 84, y: 56, size: 68, opacity: .72 }),
  jump: Object.freeze({ x: 73, y: 70, size: 48, opacity: .58 }),
  crouch: Object.freeze({ x: 92, y: 73, size: 46, opacity: .58 }),
  melee: Object.freeze({ x: 73, y: 85, size: 46, opacity: .58 }),
  knife: Object.freeze({ x: 91, y: 86, size: 44, opacity: .58 }),
  reload: Object.freeze({ x: 61, y: 86, size: 44, opacity: .58 }),
  grenade: Object.freeze({ x: 61, y: 70, size: 44, opacity: .58 }),
  interact: Object.freeze({ x: 50, y: 88, size: 44, opacity: .58 }),
  throw: Object.freeze({ x: 50, y: 72, size: 44, opacity: .58 }),
  peek: Object.freeze({ x: 39, y: 87, size: 44, opacity: .58 }),
  weaponWheel: Object.freeze({ x: 39, y: 71, size: 48, opacity: .62 }),
  weaponWheelPanel: Object.freeze({ x: 82, y: 48, size: 196, opacity: .94 })
});
const clone = value => JSON.parse(JSON.stringify(value));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function loadTouchLayout(storage = undefined) {
  try {
    const target = storage ?? globalThis.localStorage;
    const saved = JSON.parse(target?.getItem(TOUCH_LAYOUT_STORAGE_KEY) || 'null');
    if (!saved || !saved.layout || !Number.isFinite(saved.version) || saved.version > TOUCH_LAYOUT_VERSION) {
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

/**
 * Controlled state boundary shared by runtime systems.
 * The browser coordinator keeps the backing bindings private and exposes this
 * validated view to systems through dependency injection.
 */
const ARRAY_FIELDS = new Set([
  'enemies', 'covers', 'obstacles', 'pickups', 'bullets', 'enemyBullets',
  'hazards', 'particles', 'muzzleFlashes', 'visualFx', 'drops', 'buildings', 'unlocked', 'weapons'
]);
const OBJECT_FIELDS = new Set(['player', 'mouseAim', 'keys', 'blockedOuterDoor', 'deathSequence']);
const BOOLEAN_FIELDS = new Set(['mouseAimActive', 'exitWallBlocked', 'secretWallBlocked']);
const NUMBER_FIELDS = new Set([
  'gameClock', 'hudTimer', 'nextBuildingDistance', 'buildingSerial',
  'distance', 'score', 'worldSpeed', 'worldOffset', 'runCharge', 'spawnTimer', 'coverTimer',
  'healthNext', 'flash', 'shake', 'weaponIndex', 'attackCooldown', 'meleeCooldown', 'damageCooldown'
]);
const STATE_FIELDS = new Set([
  'state', 'keys', 'mouseAim', 'mouseAimActive', 'exitWallBlocked', 'secretWallBlocked', 'blockedOuterDoor', 'gameClock', 'hudTimer',
  'nextBuildingDistance', 'buildingSerial', 'distance', 'score', 'worldSpeed',
  'worldOffset', 'runCharge', 'spawnTimer', 'coverTimer', 'healthNext', 'flash', 'shake',
  'enemies', 'covers', 'obstacles', 'pickups', 'bullets', 'enemyBullets', 'hazards', 'particles',
  'muzzleFlashes', 'visualFx', 'drops', 'buildings', 'unlocked', 'player', 'weapons', 'weaponIndex', 'deathSequence',
  'attackCooldown', 'meleeCooldown', 'damageCooldown', 'notice'
]);
const VALID_STATES = new Set(['start', 'playing', 'paused', 'gameover']);

function validateStateValue(key, value) {
  if (ARRAY_FIELDS.has(key) && !Array.isArray(value)) throw new TypeError(`gameState.${key} must be an array`);
  if (OBJECT_FIELDS.has(key) && value !== null && (typeof value !== 'object' || Array.isArray(value))) {
    throw new TypeError(`gameState.${key} must be an object or null`);
  }
  if (NUMBER_FIELDS.has(key) && !Number.isFinite(value)) throw new TypeError(`gameState.${key} must be finite`);
  if (BOOLEAN_FIELDS.has(key) && typeof value !== 'boolean') throw new TypeError(`gameState.${key} must be boolean`);
  if (key === 'state' && !VALID_STATES.has(value)) throw new RangeError(`Unknown game state: ${value}`);
}

/**
 * @param {Record<string, {get:()=>any, set:(value:any)=>void}>} bindings
 * @returns {Readonly<Record<string, any>>} validated live state view
 */
export function createGameState(bindings) {
  if (!bindings || typeof bindings !== 'object') throw new TypeError('createGameState requires bindings');
  const view = Object.create(null);
  for (const key of STATE_FIELDS) {
    const binding = bindings[key];
    if (!binding || typeof binding.get !== 'function' || typeof binding.set !== 'function') {
      throw new TypeError(`Missing mutable game state binding: ${key}`);
    }
    validateStateValue(key, binding.get());
    Object.defineProperty(view, key, {
      enumerable: true,
      configurable: false,
      get() { return binding.get(); },
      set(value) { validateStateValue(key, value); binding.set(value); }
    });
  }
  Object.defineProperty(view, 'snapshot', {
    enumerable: false,
    value() {
      const result = {};
      for (const key of STATE_FIELDS) result[key] = view[key];
      return Object.freeze(result);
    }
  });
  return Object.seal(view);
}

/** Copy collection contents without replacing the shared collection identity. */
export function replaceCollection(target, values) {
  if (!Array.isArray(target) || !Array.isArray(values)) throw new TypeError('replaceCollection expects arrays');
  target.splice(0, target.length, ...values);
  return target;
}

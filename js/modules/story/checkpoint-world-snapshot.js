import { isStoryPersistentWorldEntity } from '../world/story-world-persistence.js';

const ARRAY_FIELDS = Object.freeze(['buildings', 'obstacles', 'covers', 'enemies', 'pickups', 'hazards', 'drops']);
const SCALAR_FIELDS = Object.freeze([
  'distance', 'score', 'worldOffset', 'nextBuildingDistance', 'buildingSerial',
  'spawnTimer', 'coverTimer', 'healthNext', 'runCharge'
]);

function serializableCopy(value) {
  try { return JSON.parse(JSON.stringify(value)); }
  catch { return null; }
}

const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);

/** Validate an untrusted, JSON-loaded checkpoint before applying any part of it. */
export function isValidCampaignWorldSnapshot(snapshot) {
  if (!isRecord(snapshot) || snapshot.version !== 1 || !isRecord(snapshot.player) ||
      !Number.isFinite(snapshot.player.x) || !Number.isFinite(snapshot.player.y) ||
      !isRecord(snapshot.arrays)) return false;
  for (const field of ARRAY_FIELDS) {
    if (!(field in snapshot.arrays)) continue; // Older partial snapshots rebuild omitted collections as empty.
    const items = snapshot.arrays[field];
    if (!Array.isArray(items) || items.some(item => !isRecord(item))) return false;
  }
  if (snapshot.scalars != null) {
    if (!isRecord(snapshot.scalars)) return false;
    for (const [field, value] of Object.entries(snapshot.scalars)) {
      if (SCALAR_FIELDS.includes(field) && !Number.isFinite(value)) return false;
    }
  }
  if (snapshot.weapons != null && (!Array.isArray(snapshot.weapons) ||
      snapshot.weapons.some(weapon => !isRecord(weapon)))) return false;
  if (snapshot.seed != null && !Number.isInteger(snapshot.seed)) return false;
  return true;
}

/** Capture the authored world around a campaign checkpoint for durable respawn. */
export function captureCampaignWorldSnapshot(game, { width = 1280, seed = null } = {}) {
  if (!game?.player) return null;
  const left = (Number(game.player.x) || 0) - 560;
  const right = width + 900;
  const snapshot = {
    version: 1,
    seed: Number.isInteger(seed) ? seed : null,
    player: serializableCopy(game.player),
    weapons: serializableCopy(game.weapons),
    scalars: Object.fromEntries(SCALAR_FIELDS.map(field => [field, Number(game[field]) || 0])),
    arrays: {}
  };
  if (!snapshot.player) return null;
  for (const field of ARRAY_FIELDS) {
    const source = Array.isArray(game[field]) ? game[field] : [];
    const selected = source.filter(item => {
      if (!item || typeof item !== 'object') return false;
      if (!Number.isFinite(item.x)) return true;
      // Authored campaign set-pieces in every world collection can span several
      // camera widths; preserve them as a coherent scene, not just their buildings.
      if (isStoryPersistentWorldEntity(item)) return true;
      return item.x + (Number(item.w) || 0) >= left && item.x <= right;
    });
    snapshot.arrays[field] = serializableCopy(selected) || [];
  }
  const encoded = serializableCopy(snapshot);
  if (!encoded) return null;
  // Avoid exhausting local storage in unusually dense worlds. Compact only
  // disposable roaming enemies; never silently erase pickups or hazards from
  // a checkpoint. If the authored state still exceeds the safe budget, refuse
  // this snapshot so the caller can use the deterministic legacy rebuild path.
  try {
    if (JSON.stringify(encoded).length > 650_000) {
      encoded.arrays.enemies = (encoded.arrays.enemies || []).filter(enemy =>
        isStoryPersistentWorldEntity(enemy) || enemy.buildingId || enemy.storyWaveId);
      if (JSON.stringify(encoded).length > 650_000) return null;
    }
  } catch { return null; }
  // Capture and restore share one contract: never persist a snapshot that the
  // restore path would later reject.
  if (!isValidCampaignWorldSnapshot(encoded)) return null;
  return encoded;
}

/** Restore a serialized checkpoint world without touching global achievements. */
export function restoreCampaignWorldSnapshot(game, snapshot, {
  createPlayerState = null,
  setSeed = () => {},
  campaign = {}
} = {}) {
  if (!game) return false;
  const saved = serializableCopy(snapshot);
  if (!isValidCampaignWorldSnapshot(saved)) return false;
  const playerBase = typeof createPlayerState === 'function'
    ? createPlayerState({ x: saved.player.x, y: saved.player.y }) : {};
  if (!isRecord(playerBase)) return false;
  // Prepare all copies before mutating game state. Malformed storage must never
  // partially replace a live runtime with strings, nulls or non-finite values.
  const restoredPlayer = { ...playerBase, ...saved.player };
  const restoredArrays = Object.fromEntries(ARRAY_FIELDS.map(field => [field,
    Array.isArray(saved.arrays[field]) ? saved.arrays[field] : []]));
  game.player = restoredPlayer;
  for (const field of ARRAY_FIELDS) game[field] = restoredArrays[field];
  for (const field of ['bullets', 'enemyBullets', 'particles', 'muzzleFlashes', 'visualFx']) game[field] = [];
  for (const [field, value] of Object.entries(saved.scalars || {})) {
    if (SCALAR_FIELDS.includes(field) && Number.isFinite(value)) game[field] = value;
  }
  if (Number.isInteger(saved.seed)) setSeed(saved.seed);
  if (Array.isArray(saved.weapons) && Array.isArray(game.weapons)) {
    saved.weapons.forEach((weapon, index) => {
      if (game.weapons[index] && weapon && typeof weapon === 'object') Object.assign(game.weapons[index], weapon);
    });
  }

  // Campaign facts are authoritative over the spatial snapshot: a later
  // destruction can never be undone by restoring an earlier checkpoint image.
  for (const obstacle of game.obstacles || []) {
    if (obstacle.type === 'totenkopf_v2' && campaign.main?.rocketDestroyed) {
      obstacle.destroyed = true;
      obstacle.dead = true;
    }
    if (obstacle.storyObjectiveId === 'totenkopf-tesla-generator' && campaign.optional?.teslaGeneratorDestroyed) obstacle.dead = true;
    if (obstacle.storyObjectiveId === 'totenkopf-radio-centre' && campaign.optional?.radioCentreDestroyed) obstacle.dead = true;
    if (obstacle.linkedGeneratorId && campaign.optional?.teslaGeneratorDestroyed) {
      obstacle.disabledPermanently = true;
      obstacle.active = false;
    }
  }
  game.deathSequence = null;
  game.worldSpeed = 0;
  game.keys && Object.keys(game.keys).forEach(key => { game.keys[key] = false; });
  game.player.hp = Math.max(1, Number(game.player.maxHp) || 100);
  game.player.onGround = true;
  game.player.vy = 0;
  game.player.stairBuildingId = null;
  game.player.climbTargetY = null;
  game.player.windowExitTransit = null;
  game.player.bypassRouteId = null;
  game.player.verticalPlatformId = null;
  return true;
}

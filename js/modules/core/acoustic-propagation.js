const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

const AMBIENT_NOISE_SOURCES = new Set(['generator', 'industrial_generator', 'power_generator', 'tesla_generator']);
const MASK_SENSITIVITY = Object.freeze({
  footstep: 0.76,
  'door-open': 0.54,
  'door-close': 0.48,
  door: 0.5,
  'light-switch': 0.72,
  metallic: 0.34,
  'suppressed-shot': 0.2,
});

/**
 * Continuous machinery masks quiet player-made sounds near a listener. It does
 * not make loud events such as gunfire, explosions or breaking glass silent.
 * This is a local acoustic noise-floor model, not global sound cancellation.
 */
export function calculateAmbientMasking(event, listener, sources = [], {
  isWorldBlocked = () => false,
  buildings = [],
  floorY = 590,
} = {}) {
  const sensitivity = MASK_SENSITIVITY[String(event?.kind || '')] || 0;
  if (!sensitivity || event?.source !== 'player' || !listener || !Array.isArray(sources)) {
    return Object.freeze({ factor: 1, amount: 0, sourceId: null });
  }

  const listenerX = listener.x + (Number(listener.w) || 0) * 0.5;
  const listenerY = Number.isFinite(listener.floorY) ? listener.floorY : Number(listener.y) || floorY;
  let strongest = 0;
  let sourceId = null;
  for (const source of sources) {
    if (!source || !AMBIENT_NOISE_SOURCES.has(source.type) || source.dead ||
        source.active === false || source.powered === false || source.disabledPermanently) continue;
    const owner = Array.isArray(buildings) ? buildings.find(building => building.id === source.buildingId) : null;
    if (owner?.powerDisabled === true) continue;
    const sourceX = Number(source.x) + (Number(source.w) || 0) * 0.5;
    const sourceFloor = Number.isFinite(source.floorY) ? source.floorY : Number(source.y) + (Number(source.h) || 0);
    if (!Number.isFinite(sourceX) || !Number.isFinite(sourceFloor)) continue;
    const distance = Math.hypot(listenerX - sourceX, (listenerY - sourceFloor) * 0.72);
    const radius = source.type === 'tesla_generator' ? 700 : 560;
    if (distance >= radius) continue;
    const floorSteps = Number.isInteger(source.floorIndex) && Number.isInteger(listener.floorIndex)
      ? Math.abs(source.floorIndex - listener.floorIndex)
      : Math.max(0, Math.round(Math.abs(listenerY - sourceFloor) / 138));
    const sameBuilding = source.buildingId != null && listener.buildingId != null &&
      String(source.buildingId) === String(listener.buildingId);
    let transmission = source.type === 'tesla_generator' ? 0.82 : 0.7;
    transmission *= Math.pow(0.58, floorSteps);
    if (source.buildingId != null && listener.buildingId != null && !sameBuilding) transmission *= 0.76;
    const listenerBodyY = Number.isFinite(listener.y)
      ? listener.y - (Number(listener.h) || 0) * 0.45 : listenerY - 30;
    if (isWorldBlocked(listenerX, listenerBodyY, sourceX, sourceFloor - 28, listenerY, source)) transmission *= 0.48;
    const localField = Math.max(0, 1 - distance / radius) * transmission;
    if (localField > strongest) { strongest = localField; sourceId = source.id ?? source.type; }
  }
  const amount = clamp(strongest * sensitivity, 0, 0.7);
  return Object.freeze({ factor: 1 - amount, amount, sourceId });
}

// Sound emitted by different actions carries a distinct acoustic signature.
// These multipliers are deliberately applied to propagation, not to the
// player's visual/noise HUD value, so perception remains physically plausible.
const KIND_TRANSMISSION = Object.freeze({
  footstep: 1,
  'bullet-whizz': 0.92,
  gunfire: 1,
  'suppressed-shot': 0.62,
  'door-open': 0.86,
  'door-close': 0.94,
  door: 0.9,
  'glass-break': 1,
  metallic: 0.72,
  'light-switch': 0.34,
  'light-shatter': 0.92,
  'generator-hum': 0.72,
  'generator-shutdown': 0.9,
  'power-cut': 0.96,
  explosion: 1,
});

/**
 * Calculate how much of a sound reaches a listener. The event radius is the
 * unobstructed range; distance, floor separation, building identity and world
 * occlusion are then applied. The result is intentionally not an exact source
 * location — reportEnemiesToNoise still adds a search-sector uncertainty.
 */
export function calculateAcousticTransmission(event, listener, {
  blocked = false,
  floorY = 590,
  floorStepHeight = 138,
  sameBuildingOcclusion = 0.58,
  crossBuildingOcclusion = 0.38,
  maskingFactor = 1,
} = {}) {
  if (!event || !listener) return Object.freeze({ transmission: 0, radius: 0, floorSteps: 0, sameBuilding: false });
  const kind = String(event.kind || 'noise');
  const profile = KIND_TRANSMISSION[kind] ?? 0.82;
  const authoredIntensity = Number.isFinite(event.intensity) ? clamp(event.intensity, 0.04, 1.25) : 1;
  const sourceFloor = Number.isFinite(event.floorY) ? event.floorY : Number(event.y) || floorY;
  const listenerFloor = Number.isFinite(listener.floorY) ? listener.floorY : Number(listener.y) || floorY;
  const verticalDelta = Math.abs(listenerFloor - sourceFloor);
  const floorSteps = Number.isInteger(event.floorIndex) && Number.isInteger(listener.floorIndex)
    ? Math.abs(event.floorIndex - listener.floorIndex)
    : Math.max(0, Math.round(verticalDelta / Math.max(1, floorStepHeight)));
  const sameBuilding = event.buildingId != null && listener.buildingId != null &&
    String(event.buildingId) === String(listener.buildingId);

  let transmission = profile * authoredIntensity;
  if (floorSteps > 0) transmission *= Math.pow(0.52, floorSteps);
  else if (verticalDelta > 76) transmission *= Math.max(0.66, 1 - (verticalDelta - 76) / 360);
  if (blocked) transmission *= sameBuilding ? sameBuildingOcclusion : crossBuildingOcclusion;

  // Material and context can make a sound carry farther without making it
  // stronger at the source. Metal corridors carry clangs; carpet and foliage
  // damp ordinary footsteps.
  const material = String(event.material || event.surface || '').toLowerCase();
  if (kind === 'footstep') {
    if (/metal|steel|iron/.test(material)) transmission *= 1.12;
    else if (/carpet|cloth|rug|snow|mud/.test(material)) transmission *= 0.78;
    else if (/glass|gravel|rubble/.test(material)) transmission *= 1.08;
  }
  transmission = clamp(transmission * clamp(maskingFactor, 0.3, 1), 0.025, 1.25);
  const baseRadius = Math.max(0, Number(event.radius ?? event.range) || 0);
  // Acoustic energy attenuates linearly, while the audible boundary contracts
  // with the square root of that energy. This avoids applying wall loss twice
  // (once to distance and again to perceived strength).
  return Object.freeze({ transmission, radius: baseRadius * Math.sqrt(transmission), floorSteps, sameBuilding, blocked: !!blocked });
}

/** Sound classes exposed for UI, debugging and regression tests. */
export const SOUND_KIND_PROFILES = KIND_TRANSMISSION;

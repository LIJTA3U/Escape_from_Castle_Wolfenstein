/** Immutable, validated trigger contract; enemy/world placements are supplied by the owning encounter system. */
export function createEncounterDefinition({ id, minDistance = 0, maxDistance = Infinity, requiresPhase = null, once = true, payload = {} } = {}) {
  if (typeof id !== 'string' || !id.trim()) throw new TypeError('EncounterDefinition requires a non-empty id');
  if (!Number.isFinite(minDistance) || minDistance < 0) throw new RangeError('Encounter minDistance must be non-negative');
  if (!(Number.isFinite(maxDistance) || maxDistance === Infinity) || maxDistance < minDistance) {
    throw new RangeError('Encounter maxDistance must be at least minDistance');
  }
  if (requiresPhase !== null && (typeof requiresPhase !== 'string' || !requiresPhase)) {
    throw new TypeError('Encounter requiresPhase must be a non-empty string or null');
  }
  return Object.freeze({
    id: id.trim(),
    trigger: Object.freeze({ kind: 'distance-band', min: minDistance, max: maxDistance }),
    requiresPhase,
    once: once !== false,
    payload: Object.freeze({ ...payload })
  });
}

export const CHAPTER_1_ENCOUNTERS = Object.freeze([
  createEncounterDefinition({ id: 'totenkopf-complex', minDistance: 6000, maxDistance: Infinity, requiresPhase: 'baseEntered' }),
  createEncounterDefinition({ id: 'river-and-raised-bridge', minDistance: 7000, maxDistance: 8000, requiresPhase: 'evacuation' }),
  createEncounterDefinition({ id: 'sawmill-and-kessler', minDistance: 8500, maxDistance: Infinity, requiresPhase: 'bridgePassable' })
]);

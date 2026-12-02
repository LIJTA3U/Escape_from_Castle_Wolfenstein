/** Typed, immutable perception events shared by sight, hearing, scent and alert systems. */
export const PERCEPTION_EVENT_TYPES = Object.freeze(['noise', 'sight', 'scent', 'alarm', 'radio', 'supernatural']);

export function normalizePerceptionEvent(input = {}, sequence = 0) {
  if (!input || typeof input !== 'object' || typeof input.type !== 'string' || !input.type.trim()) {
    throw new TypeError('PerceptionEventBus.emit requires an event with a type');
  }
  const type = input.type === 'visual' ? 'sight' : input.type;
  const x = Number.isFinite(input.x) ? input.x : 0;
  const y = Number.isFinite(input.y) ? input.y : 0;
  const floorY = Number.isFinite(input.floorY) ? input.floorY : y;
  const range = Math.max(0, Number(input.range ?? input.radius ?? (type === 'radio' ? 1200 : 300)) || 0);
  const ttl = Math.max(0, Number(input.ttl ?? input.life ?? 1.5) || 0);
  const source = String(input.source || 'environment');
  return Object.freeze({ ...input, type, x, y, floorY, source, range, radius: range, ttl, life: ttl, sequence });
}

/** Small synchronous event bus. Handlers receive one frozen event envelope. */
export function createPerceptionEventBus() {
  const listeners = new Map();
  let sequence = 0;

  function subscribe(type, handler) {
    if (typeof type !== 'string' || !type.trim() || typeof handler !== 'function') {
      throw new TypeError('PerceptionEventBus.subscribe requires an event name and handler');
    }
    const bucket = listeners.get(type) || new Set();
    bucket.add(handler);
    listeners.set(type, bucket);
    return () => { bucket.delete(handler); if (!bucket.size) listeners.delete(type); };
  }

  function emit(event = {}) {
    const originalType = event?.type;
    const immutable = normalizePerceptionEvent(event, ++sequence);
    const specific = listeners.get(immutable.type) || [];
    const legacy = originalType !== immutable.type ? (listeners.get(originalType) || []) : [];
    const handlers = [...new Set([...specific, ...legacy, ...(listeners.get('*') || [])])];
    for (const handler of handlers) handler(immutable);
    return immutable;
  }

  function clear() { listeners.clear(); }
  return Object.freeze({ subscribe, emit, clear, get sequence() { return sequence; } });
}

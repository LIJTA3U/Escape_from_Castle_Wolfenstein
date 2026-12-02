/** Bounded deterministic-run event journal for reproducing gameplay incidents. */
export function createEventJournal({ capacity = 1200, now = () => 0 } = {}) {
  if (!Number.isInteger(capacity) || capacity < 32) throw new RangeError('journal capacity must be >= 32');
  const events = [];
  let sequence = 0;
  function record(type, data = {}) {
    if (typeof type !== 'string' || !type) return null;
    const event = Object.freeze({ seq: ++sequence, t: Number(now()) || 0, type,
      data: structuredCloneSafe(data) });
    events.push(event);
    if (events.length > capacity) events.splice(0, events.length - capacity);
    return event;
  }
  function structuredCloneSafe(value) {
    try { return JSON.parse(JSON.stringify(value)); } catch { return String(value); }
  }
  function getEvents({ since = 0, limit = capacity } = {}) {
    const count = Math.max(1, Math.min(capacity, Math.floor(limit) || capacity));
    return events.filter(event => event.seq > since).slice(-count);
  }
  function clear() { events.length = 0; sequence = 0; }
  return Object.freeze({ record, getEvents, clear, get size() { return events.length; } });
}

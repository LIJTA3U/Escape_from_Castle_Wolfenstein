export const RECORDS_STORAGE_KEY = 'escape-from-castle-wolfenstein.records.v1';
export const RECORDS_LIMIT = 10;

export function createRecordSystem(storage = globalThis.localStorage, now = () => new Date()) {
  function read() {
    try {
      const parsed = JSON.parse(storage?.getItem(RECORDS_STORAGE_KEY) || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && Number.isFinite(item.score) && Number.isFinite(item.distance))
        .map(item => ({ score: Math.max(0, Math.floor(item.score)), distance: Math.max(0, Math.floor(item.distance)), date: String(item.date || '') }))
        .sort((a, b) => b.score - a.score || b.distance - a.distance).slice(0, RECORDS_LIMIT);
    } catch { return []; }
  }
  function save(score, distance) {
    const record = { score: Math.max(0, Math.floor(Number(score) || 0)), distance: Math.max(0, Math.floor(Number(distance) || 0)), date: now().toISOString() };
    const records = [...read(), record].sort((a, b) => b.score - a.score || b.distance - a.distance).slice(0, RECORDS_LIMIT);
    try { storage?.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records)); } catch { /* Storage can be unavailable or full. */ }
    return { record, records, best: records[0] || record, isBest: records[0] === record };
  }
  return Object.freeze({ getRecords: read, getBest: () => read()[0] || null, save, clear() { try { storage?.removeItem(RECORDS_STORAGE_KEY); } catch {} } });
}

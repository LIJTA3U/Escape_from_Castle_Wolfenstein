/** Small opt-in rolling profiler for fixed-step simulation and rendering. */
export function createPerformanceProfiler({ capacity = 120, now = () => performance.now() } = {}) {
  if (!Number.isInteger(capacity) || capacity < 8 || typeof now !== 'function') {
    throw new TypeError('PerformanceProfiler requires a capacity of at least 8 and a clock');
  }

  let enabled = false;
  const metrics = new Map();

  function record(name, durationMs) {
    if (!enabled || typeof name !== 'string' || !name || !Number.isFinite(durationMs) || durationMs < 0) return;
    let bucket = metrics.get(name);
    if (!bucket) {
      bucket = { values: new Array(capacity), count: 0, cursor: 0, lastMs: 0, maxMs: 0 };
      metrics.set(name, bucket);
    }
    bucket.values[bucket.cursor] = durationMs;
    bucket.cursor = (bucket.cursor + 1) % capacity;
    bucket.count = Math.min(capacity, bucket.count + 1);
    bucket.lastMs = durationMs;
    bucket.maxMs = Math.max(bucket.maxMs, durationMs);
  }

  function measure(name, callback) {
    if (typeof callback !== 'function') throw new TypeError('Profiler measure requires a callback');
    if (!enabled) return callback();
    const start = now();
    try {
      return callback();
    } finally {
      record(name, now() - start);
    }
  }

  function getStats() {
    const result = {};
    for (const [name, bucket] of metrics) {
      const values = bucket.values.slice(0, bucket.count).filter(Number.isFinite);
      const sorted = values.slice().sort((a, b) => a - b);
      const total = values.reduce((sum, value) => sum + value, 0);
      result[name] = Object.freeze({
        samples: bucket.count,
        lastMs: bucket.lastMs,
        avgMs: bucket.count ? total / bucket.count : 0,
        p95Ms: sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] : 0,
        maxMs: bucket.maxMs
      });
    }
    return Object.freeze({ enabled, capacity, metrics: Object.freeze(result) });
  }

  function reset() { metrics.clear(); }
  function setEnabled(value) {
    const next = !!value;
    if (next && !enabled) reset();
    enabled = next;
    return enabled;
  }

  return Object.freeze({
    setEnabled,
    record,
    measure,
    getStats,
    reset,
    get enabled() { return enabled; }
  });
}

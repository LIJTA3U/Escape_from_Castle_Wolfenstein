import test from 'node:test';
import assert from 'node:assert/strict';
import { createPerformanceProfiler } from '../js/modules/core/performance-profiler.js';
import { createEventJournal } from '../js/modules/core/event-journal.js';

test('performance profiler retains bounded slow-frame snapshots with entity counts', () => {
  let clock = 0;
  const profiler = createPerformanceProfiler({ capacity: 8, now: () => ++clock });
  profiler.setEnabled(true);
  profiler.record('loop.update', 12);
  assert.equal(profiler.recordSlowFrame({ totalMs: 18, enemies: 4 }), null);
  const slow = profiler.recordSlowFrame({ totalMs: 31, enemies: 7, objectChecks: 92 });
  assert.equal(slow.totalMs, 31);
  assert.equal(profiler.getSlowFrames()[0].objectChecks, 92);
  for (let i = 0; i < 30; i++) profiler.recordSlowFrame({ totalMs: 30, enemies: i });
  assert.equal(profiler.getSlowFrames().length, 24);
  assert.equal(profiler.getStats().metrics['loop.update'].lastMs, 12);
});

test('event journal stores seed-tagged replay events in a bounded sequence', () => {
  let t = 2;
  const journal = createEventJournal({ capacity: 32, now: () => t++ });
  const shot = journal.record('shot', { seed: 123, weapon: 2 });
  journal.record('damage', { target: 4, amount: 1 });
  assert.equal(shot.seq, 1);
  assert.equal(journal.getEvents()[0].data.seed, 123);
  assert.equal(journal.getEvents({ since: 1 }).length, 1);
  journal.clear();
  assert.equal(journal.size, 0);
  assert.equal(journal.record('spawn', {}).seq, 1);
});

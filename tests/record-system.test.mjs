import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecordSystem, RECORDS_STORAGE_KEY } from '../js/modules/progression/record-system.js';
import { SS_ATTACK_WINDUP } from '../js/modules/enemies/enemy-attack-system.js';

function memoryStorage() { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) }; }

test('СС attack windups use the requested durations', () => {
  assert.equal(SS_ATTACK_WINDUP.ranged, 2.8);
  assert.equal(SS_ATTACK_WINDUP.suppressing, 2.25);
});

test('records persist, sort by score, and retain only the top ten', () => {
  const storage = memoryStorage();
  const system = createRecordSystem(storage, () => new Date('2026-11-23T12:00:00.000Z'));
  system.save(100, 20); system.save(300, 10); system.save(200, 50);
  assert.deepEqual(system.getRecords().map(r => r.score), [300, 200, 100]);
  assert.equal(system.getBest().score, 300);
  for (let i=0;i<12;i++) system.save(i, i);
  assert.equal(system.getRecords().length, 10);
  assert.ok(storage.getItem(RECORDS_STORAGE_KEY));
});

test('records tolerate unavailable storage and can be cleared', () => {
  const system = createRecordSystem({ getItem(){ throw Error('blocked'); }, setItem(){ throw Error('blocked'); }, removeItem(){ throw Error('blocked'); } });
  assert.deepEqual(system.getRecords(), []);
  assert.equal(system.save(5, 6).record.score, 5);
  system.clear();
});

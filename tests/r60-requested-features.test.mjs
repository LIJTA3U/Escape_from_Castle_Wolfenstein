import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createProgressionSystem, PROGRESSION_STORAGE_KEY } from '../js/modules/progression/progression-system.js';
import { getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { SPECIAL_OBSTACLE_SPAWN_BANDS } from '../js/modules/world/environment-spawn.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}

test('all-time enemy kills persist across progression-system instances and preserve legacy fields', () => {
  const storage = memoryStorage({ [PROGRESSION_STORAGE_KEY]: JSON.stringify({ unlocked: {}, furthestDistance: 900 }) });
  const first = createProgressionSystem(storage);
  assert.equal(first.getProgress().totalKills, 0);
  assert.equal(first.recordKill(), 1);
  first.recordKill(4);
  const second = createProgressionSystem(storage);
  assert.equal(second.getProgress().totalKills, 5);
  assert.equal(second.getProgress().furthestDistance, 900);
  second.clear();
  assert.equal(second.getProgress().totalKills, 0);
});

test('R64 Blazkowicz uses one shared five-percent scale in both render modes', () => {
  const source = fs.readFileSync(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.equal((source.match(/ctx\.scale\(BLAZKOWICZ_RENDER_SCALE, BLAZKOWICZ_RENDER_SCALE\)/g) || []).length, 2);
});

test('jump barrier has a bounded vertical obstacle footprint suitable for a running jump', () => {
  assert.deepEqual(getObstacleDimensions('jump_barrier'), [76, 62]);
  const source = fs.readFileSync(new URL('../js/modules/world/environment-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /o\.type==='jump_barrier'/);
});

test('MG42 spawn probability threshold is exactly three percent', () => {
  const mg42Band = SPECIAL_OBSTACLE_SPAWN_BANDS.find(band => band.type === 'mg42_nest');
  assert.deepEqual(mg42Band, { type: 'mg42_nest', minDistance: 680, minRoll: .087, maxRoll: .117 });
  assert.ok(Math.abs((mg42Band.maxRoll - mg42Band.minRoll) - .03) < 1e-12);
});

test('developer console exposes deterministic random spawns and formations', () => {
  const source = fs.readFileSync(new URL('../js/modules/ui/developer-console.js', import.meta.url), 'utf8');
  assert.match(source, /api\.spawnEnemyFormation/);
  assert.match(source, /api\.spawnRandomEnemy/);
  assert.match(source, /spawnEnemyFormation\('ss','staggered'/);
});

test('achievement archive includes lifetime kill count in profile stats', () => {
  const source = fs.readFileSync(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  assert.match(source, /УБИЙСТВА ЗА ВСЁ ВРЕМЯ/);
  assert.match(source, /progress\.totalKills/);
});

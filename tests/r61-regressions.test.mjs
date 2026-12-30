import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('R64 Blazkowicz uses the same five-percent render transform in Canvas and Sprite modes', async () => {
  const source = await read('../js/modules/player/player-renderer.js');
  assert.equal((source.match(/ctx\.scale\(BLAZKOWICZ_RENDER_SCALE, BLAZKOWICZ_RENDER_SCALE\)/g) || []).length, 2);
});

test('MG42 developer spawn searches ahead instead of failing at the first blocked offset', async () => {
  const source = await read('../js/modules/ui/developer-console.js');
  assert.match(source, /api\.spawnMG42Nest = \(xOffset = 90\) => \{/);
  assert.match(source, /attempt <= 40/);
  assert.match(source, /xOffset \+ attempt \* 24/);
  assert.match(source, /no clear lane within 960px ahead/);
});

test('interaction ranges are distinct so E does not activate multiple nearby targets', async () => {
  const loot = await read('../js/modules/world/building-loot.js');
  const lights = await read('../js/modules/world/interior-light-system.js');
  assert.match(loot, /maxEdgeDistance = 78/);
  assert.match(loot, /let chestDistance = 72/);
  assert.match(lights, /findNearest\(maxDistance = 58\)/);
  const layout = await read('../js/modules/world/building-interior-layout.js');
  assert.match(layout, /left: item\.left - 10, right: item\.right \+ 10/);
});

test('R61 HUD allocates the portrait ten additional pixels from the visibility cell', async () => {
  const css = await read('../styles.css');
  assert.match(css, /\.retroFaceCell\{width:74px;min-width:74px/);
  assert.match(css, /minmax\(122px,1\.15fr\)/);
});

test('documentation has one changelog and README is an overview plus documentation index', async () => {
  const readme = await read('../README.md');
  const changelog = await read('../CHANGELOG.md');
  assert.match(readme, /## Основные механики/);
  assert.match(readme, /## Документация/);
  assert.match(readme, /## Управление/);
  assert.match(readme, /## Тайминги/);
  assert.match(changelog, /## R61 — Runtime 4\.54\.0/);
});

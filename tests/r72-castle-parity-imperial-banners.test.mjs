import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('R72 castle wings use matched mirrored towers and symmetric wall supports', async () => {
  const source = await readFile(new URL('../scripts/generate-castle-sprites.py', import.meta.url), 'utf8');
  assert.match(source, /vertical_tower\(d, 99, 73, 38, 218, level=1, seed=2, detailed=detailed, mirror=False\)/);
  assert.match(source, /vertical_tower\(d, 279, 73, 38, 218, level=1, seed=2, detailed=detailed, mirror=True\)/);
  assert.match(source, /wall_piers = \(\(13,143\),\(43,156\),\(73,168\),\(336,168\),\(366,156\),\(396,143\)\)/);
  assert.match(source, /for x, y in \(\(132,91\),\(262,91\)\)/);
  assert.match(source, /if mirror:\s+rib_positions\.reverse\(\)/);
});

test('R72 Sprite flags are paired historical German Empire horizontal tricolours without insignia', async () => {
  const source = await readFile(new URL('../scripts/generate-castle-sprites.py', import.meta.url), 'utf8');
  assert.match(source, /"flag_black": "#242629"/);
  assert.match(source, /"flag_white": "#e2e3dc"/);
  assert.match(source, /"flag_red": "#9c2927"/);
  assert.match(source, /imperial_tricolour_flag\(d, 95, 48, -1\)/);
  assert.match(source, /imperial_tricolour_flag\(d, 321, 48, 1\)/);
  assert.match(source, /three crisp horizontal cloth bands/i);
  assert.doesNotMatch(source, /swastika|Hakenkreuz|SS[- ]?runes/i);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('climb-frame generation removes the character-painted ladder rails and grey rungs', async () => {
  const source = await readFile(new URL('../scripts/generate-player-full-atlas.py', import.meta.url), 'utf8');
  assert.match(source, /for index in \(38, 39, 40\)/);
  assert.match(source, /range\(68, CELL_W\)/);
  assert.match(source, /range\(64, 68\)/);
  assert.match(source, /spread <= 24 and 28 <= brightness <= 155/);
});

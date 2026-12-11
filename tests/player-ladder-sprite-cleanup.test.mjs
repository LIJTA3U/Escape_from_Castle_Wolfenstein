import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('climb-frame generation uses clean character-only source cells with no baked ladder', async () => {
  const source = await readFile(new URL('../scripts/generate-player-full-atlas.py', import.meta.url), 'utf8');
  assert.match(source, /SOURCE = SPRITE_DIR \/ 'source' \/ 'blazkowicz-r37-clean-atlas-source\.png'/);
  assert.match(source, /\(6, c\) for c in \(3, 4, 5\)/, 'the three authored climb frames are selected from the clean character sheet');
  assert.match(source, /'weaponEmbedded': False, 'environmentEmbedded': False/);
  assert.match(source, /atlas\.alpha_composite\(frame/);
});

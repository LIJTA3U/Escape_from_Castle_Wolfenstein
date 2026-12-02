import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLAYER_WEAPON_HAND_RIG } from '../js/modules/weapons/weapon-sprite-atlas.js';

test('weapon-only sprites use the canonical Blazkowicz hand pivot and compact in-hand scale', () => {
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.longGun.origin, { x: 43, y: 17 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.longGun.pivot, { x: 86, y: 43 });
  assert.equal(PLAYER_WEAPON_HAND_RIG.longGun.scale, 0.34);
  assert.equal(PLAYER_WEAPON_HAND_RIG.pistol.scale, 0.36);
  assert.equal('handLayer' in PLAYER_WEAPON_HAND_RIG, false);
});

test('historical MP40 has steel muzzle rather than cyan energy trim; all weapon cells get pixel surface wear', async () => {
  const source = await readFile(new URL('../scripts/generate-weapon-sprite-atlas.py', import.meta.url), 'utf8');
  const mp40 = source.slice(source.indexOf('def draw_mp40'), source.indexOf('def draw_shotgun'));
  assert.doesNotMatch(mp40, /C\['cyan'\]|C\['cyanhi'\]|#8feef1/);
  assert.match(mp40, /C\['steel'\]/);
  assert.match(source, /def add_surface_wear/);
  assert.match(source, /def apply_surface_texture|grain = \(xx \* 37/);
});

test('sprite suppressor remains in the same scaled coordinate space as its firearm', async () => {
  const renderer = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /left \+ 119 \* scale/);
  assert.match(renderer, /top \+ 32 \* scale/);
});

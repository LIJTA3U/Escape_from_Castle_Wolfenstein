import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLAYER_WEAPON_HAND_RIG, getPlayerWeaponHandRig } from '../js/modules/weapons/weapon-sprite-atlas.js';

test('seven weapon sprites use their own calibrated grip point and scale at the same anatomical hand pivot', () => {
  assert.equal(PLAYER_WEAPON_HAND_RIG.weapons.length, 7);
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.bodyHand, { x: 86, y: 43 });
  const scales = PLAYER_WEAPON_HAND_RIG.weapons.map(rig => rig.scale);
  assert.deepEqual(scales, [0.48, 0.37, 0.38, 0.37, 0.4, 0.38, 0.38]);
  assert.ok(new Set(scales).size >= 4, 'weapon proportions are not forced through one universal scale');
  assert.ok(PLAYER_WEAPON_HAND_RIG.weapons.every(rig =>
    rig.grip.x > 90 && rig.grip.x < 140 && rig.grip.y > 50 && rig.grip.y < 70 &&
    rig.pivot === PLAYER_WEAPON_HAND_RIG.bodyHand), 'all authored grip coordinates meet the same body hand');
  assert.equal(getPlayerWeaponHandRig(0), PLAYER_WEAPON_HAND_RIG.pistol);
  assert.equal(getPlayerWeaponHandRig(1), PLAYER_WEAPON_HAND_RIG.longGun);
  assert.equal(getPlayerWeaponHandRig(6), PLAYER_WEAPON_HAND_RIG.weapons[6]);
  assert.equal(getPlayerWeaponHandRig(99), PLAYER_WEAPON_HAND_RIG.weapons[6]);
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

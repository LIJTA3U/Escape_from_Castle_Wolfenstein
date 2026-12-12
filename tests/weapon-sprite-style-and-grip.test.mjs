import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLAYER_WEAPON_HAND_RIG, getPlayerWeaponHandRig } from '../js/modules/weapons/weapon-sprite-atlas.js';

test('seven weapon sprites use their own calibrated grip point and scale at the same anatomical hand pivot', () => {
  assert.equal(PLAYER_WEAPON_HAND_RIG.weapons.length, 7);
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.bodyHand, { x: 95, y: 33 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.supportHand, { x: 72, y: 36 });
  assert.equal(PLAYER_WEAPON_HAND_RIG.weapons[0].showSupportHandOverlay, false);
  assert.ok(PLAYER_WEAPON_HAND_RIG.weapons.slice(1).every(rig => rig.showSupportHandOverlay));
  const rigs = PLAYER_WEAPON_HAND_RIG.weapons;
  assert.equal(rigs.length, 7);
  assert.ok(new Set(rigs.map(rig => `${rig.scaleX.toFixed(3)}:${rig.scaleY.toFixed(3)}`)).size >= 6,
    'each firearm is calibrated to its visible Canvas bounds rather than one universal scale');
  assert.deepEqual(rigs[0].grip, { x: 115, y: 50 }, 'Luger grip maps to the angled wooden handle');
  assert.deepEqual(rigs[1].grip, { x: 57, y: 49 }, 'MP40 grip maps to its rear pistol grip, not its magazine');
  assert.ok(rigs.slice(2).every(rig => rig.grip.x > 90 && rig.grip.x < 140 && rig.grip.y > 50 && rig.grip.y < 70),
    'remaining weapon anchors retain their calibrated positions');
  assert.ok(rigs.every(rig => rig.pivot === PLAYER_WEAPON_HAND_RIG.bodyHand), 'all primary grip anchors meet the same body hand');
  assert.ok(Math.abs(rigs[0].scaleX / (54 / 68) - .95) < 1e-8, 'Luger PNG is five percent smaller while its hand pivot stays fixed');
  for (const rig of rigs) {
    const supportX = rig.pivot.x + (rig.secondaryGrip.x - rig.grip.x) * rig.scaleX;
    const supportY = rig.pivot.y + (rig.secondaryGrip.y - rig.grip.y) * rig.scaleY;
    assert.ok(Math.abs(supportX - rig.supportPivot.x) < .02, 'support grip is aligned to the support hand horizontally');
    assert.ok(Math.abs(supportY - rig.supportPivot.y) < .02, 'support grip is aligned to the support hand vertically');
    assert.ok(Math.abs(rig.canvasBounds.width - rig.spriteBounds.width * rig.scaleX) < 1e-8);
    assert.ok(Math.abs(rig.canvasBounds.height - rig.spriteBounds.height * rig.scaleY) < 1e-8);
  }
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
  assert.match(renderer, /drawLugerSuppressor\(ctx, left, top, scaleX, scaleY\)/);
  assert.match(renderer, /left \+ 150 \* scaleX/);
  assert.match(renderer, /top \+ 30\.5 \* scaleY/);
  assert.match(renderer, /ctx\.lineTo\(35, 2\)/);
  assert.match(renderer, /ctx\.moveTo\(38,-5\)/, 'legacy Canvas mode also uses a shaped muzzle-mounted cylinder');
  assert.doesNotMatch(renderer, /fillRect\(39,-7,26,8\)/, 'the old flat bar attachment is removed');
});

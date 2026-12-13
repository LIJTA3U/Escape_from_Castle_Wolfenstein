import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLAYER_WEAPON_HAND_RIG } from '../js/modules/weapons/weapon-sprite-atlas.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('R58 weapon sprite grips target the visible Luger and MP40 handles', () => {
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.weapons[0].grip, { x: 121, y: 50 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.weapons[1].grip, { x: 57, y: 49 });
  for (const rig of PLAYER_WEAPON_HAND_RIG.weapons) {
    assert.ok(Number.isFinite(rig.pivot.x) && Number.isFinite(rig.pivot.y));
    assert.ok(rig.scaleX > 0 && rig.scaleY > 0);
  }
});

test('R58 keeps the HUD portrait at its original compact width', async () => {
  const css = await read('../styles.css');
  assert.match(css, /\.retroFaceCell\{width:64px;min-width:64px;justify-self:center\}/);
  assert.match(css, /@media\(max-width:620px\)\{\.retroFaceCell\{width:44px;min-width:44px\}/);
  assert.doesNotMatch(css, /\.retroFaceCell\{min-width:88px\}/);
});

test('R58 scales the complete Blazkowicz sprite around his feet without changing his anchor', async () => {
  const renderer = await read('../js/modules/player/player-renderer.js');
  assert.match(renderer, /ctx\.translate\(x, y\); ctx\.scale\(BLAZKOWICZ_RENDER_SCALE, BLAZKOWICZ_RENDER_SCALE\); ctx\.translate\(-x, -y\)/);
});

test('R58 provides dedicated achievement symbols in the archive and toast', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const toast = await read('../js/modules/ui/achievement-notifications.js');
  assert.match(menu, /mg42_nest_destroyed:\s*'⚙'/);
  assert.match(menu, /run_100_kills:\s*'☠'/);
  assert.match(toast, /mg42_nest_destroyed:\s*'⚙'/);
  assert.match(toast, /run_100_kills:\s*'☠'/);
});

test('R58 ends a Loper pursuit after 100 run metres and stops its attacks/navigation', async () => {
  const spawn = await read('../js/modules/enemies/enemy-spawn.js');
  const update = await read('../js/modules/enemies/enemy-update-system.js');
  assert.match(spawn, /looperSpawnDistance:\s*Math\.max\(0, Number\(game\.distance\) \|\| 0\)/);
  assert.match(update, /\(Number\(game\.distance\) \|\| 0\) - enemy\.looperSpawnDistance >= 100/);
  assert.match(update, /!looperPursuitExpired && !flankActive && coverMeleeController\.update/);
  assert.match(update, /!flankActive && !looperPursuitExpired\) aiSystem\.updateBuildingNavigation/);
});

test('R58 removes scene-spanning random Loper lightning and keeps charge arcs on the Tesla disc', async () => {
  const effects = await read('../js/modules/rendering/effects-renderer.js');
  const mutant = await read('../js/modules/enemies/rendering/enemy-renderer-mutants.js');
  assert.doesNotMatch(effects, /e\.type===9&&e\.charging/);
  assert.match(mutant, /stable, short Tesla filaments stay attached to the generator/);
});

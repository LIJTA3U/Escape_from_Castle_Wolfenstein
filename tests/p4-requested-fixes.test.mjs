import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('SS ranged fighter keeps a firearm in normal combat and swaps to the shared knife only during melee', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /if\(!ss\)\{[\s\S]*?drawWehrmachtWeapon\(e\.type,x,y\);\s*\}/);
  assert.match(source, /drawWehrmachtWeapon\(1,x\+1,y\+4\)/);
  assert.match(source, /drawCombatKnife\(ctx,\{x:x\+44\.5/);
});

test('classic HUD shows distance in the Wolfenstein slot instead of floor', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const hud = await readFile(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8');
  assert.match(html, /retroDistance/);
  assert.doesNotMatch(html, /id=\"retroFloor\"/);
  assert.match(hud, /elements\.distance/);
  assert.match(hud, /game\.distance/);
});

test('secret archive entrance stays aligned with the destroyed wall and cache signature', async () => {
  const population = await readFile(new URL('../js/modules/world/building-population.js', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  assert.match(population, /x: x \+ 179 - portalWidth \* \.5/);
  assert.match(population, /wallX: 179/);
  assert.match(renderer, /portalX=building\.x\+\(room\.wallX\?\?179\)/);
  assert.match(renderer, /portalWidth, building\.secretRoom\.top, building\.secretRoom\.bottom/);
});

test('player backpack is centered behind the torso instead of projecting from the side', async () => {
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /const top=crouched\?y-36:y-65;/);
  assert.match(source, /Two narrow shoulder straps connect the pack to the shoulders/);
  assert.match(source, /Sewn centre panel, reinforced side gussets and compression webbing/);
  assert.match(source, /One centred lower document pocket/);
});

test('enemy hit flash is restrained rather than a full white wash', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /brightness\(1\.18\) saturate\(1\.05\)/);
  assert.doesNotMatch(source, /brightness\(1\.72\) saturate\(1\.32\)/);
});

test('directional guards reject visual acquisition when a world wall or closed door blocks the eye ray', async () => {
  const targeting = await readFile(new URL('../js/modules/enemies/enemy-targeting-system.js', import.meta.url), 'utf8');
  const ai = await readFile(new URL('../js/modules/enemies/enemy-ai.js', import.meta.url), 'utf8');
  assert.match(targeting, /eyeToTargetBlocked/);
  assert.match(targeting, /worldBlocked\(enemy\.x \+ enemy\.w \* \.5, enemyEyeY, playerCenterX, playerCenterY, enemyFloor\)/);
  assert.match(ai, /worldBlocked = \(\) => false/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('mobile keeps the original Wolfenstein HUD as a readable, wider retro status bar', async () => {
  const css = await read('styles.css');
  const html = await read('index.html');
  const mobileRule = css.slice(css.indexOf('/* R78: keep the original Wolfenstein 3D status bar'));
  assert.match(mobileRule, /width:min\(68vw, 640px\)/);
  assert.match(mobileRule, /height:clamp\(62px, 17vh, 74px\)/);
  assert.match(mobileRule, /grid-template-columns:minmax\(66px,.9fr\) 54px/);
  assert.match(mobileRule, /\.retroFaceCell/);
  assert.match(mobileRule, /\.retroWeaponCell canvas/);
  assert.match(mobileRule, /transform:none !important/,
    'the status panel no longer traps its fixed-position switches in a transformed containing block');
  assert.match(mobileRule, /top:max\(7px,env\(safe-area-inset-top\)\) !important/);
  assert.match(mobileRule, /bottom:auto !important/,
    'the HUD switches stay at the top-right instead of overlapping the lower-right fire cluster');
  assert.match(html, /id="classicHud"[\s\S]*?id="classicHudFace"[\s\S]*?id="retroHealth"[\s\S]*?id="retroAmmo"[\s\S]*?id="retroGrenades"[\s\S]*?id="classicWeaponIcon"/);
});

test('sprite castle extends beneath the turf lip but remains clipped before the road plane', async () => {
  const source = await read('js/modules/world/world-renderer-systems.js');
  const clip = source.slice(source.indexOf('function drawCastleBackgroundLandmark'), source.indexOf('function drawCastleForegroundGrassLip'));
  const grass = source.slice(source.indexOf('function drawCastleForegroundGrassLip'), source.indexOf('function drawStoryCastleLandmark'));
  assert.match(clip, /ctx\.rect\(0,0,W,Math\.min\(H,GROUND\+7\)\)/);
  assert.match(clip, /drawCastleSideSupport\(x,scale,1\)/);
  assert.match(grass, /if\(getWorldRenderMode\(\)!=='sprite' \|\| grassOpacity <= \.005\) return/);
  assert.match(grass, /globalAlpha \*= grassOpacity/);
  assert.match(grass, /GROUND\+7/);
  assert.match(source, /drawStoryTransitionLighting\(blend\);\s*drawCastleForegroundGrassLip\(castlePresentation\.opacity\)/);
  assert.match(source, /drawCloudsAndFoliage\(\);\s*drawCastleForegroundGrassLip\(\)/);
});

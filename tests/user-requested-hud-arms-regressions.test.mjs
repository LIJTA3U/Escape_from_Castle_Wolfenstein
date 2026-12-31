import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const renderer = readFileSync(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('sprite player uses the atlas arms once and does not overlay a second arm/hand rig', () => {
  const start = renderer.indexOf('function drawExperimentalSpritePlayer');
  const end = renderer.indexOf('\nfunction ', start + 10);
  assert.ok(start >= 0 && end > start);
  const spritePath = renderer.slice(start, end);
  assert.match(spritePath, /drawHeldWeapon\(x,y,0,\{spriteAtlas:true,facing,aimAngle(?:,rigOverride:motionRig,bodyFrameOrigin)?\}\)/);
  assert.match(spritePath, /drawPlayerSpriteComposition/);
  assert.match(renderer, /rendering\/player-sprite-compositor\.js/);
  assert.match(spritePath, /const showHeldWeapon=.*&&\(!actionFrame\|\|weaponCompatibleAction\|\|bayonetAttack\)/);
  assert.doesNotMatch(spritePath, /drawSpriteWeaponArms\(/);
  assert.doesNotMatch(spritePath, /drawSpriteWeaponHands\(/);
  assert.match(spritePath, /facingFromAim\(aimAngle,player\.facing\|\|1\)/, 'sprite body faces the same horizontal direction as mouse aim');
});

test('classic HUD portrait fills its whole card without changing the HUD grid', () => {
  assert.match(styles, /\.retroFaceCell canvas\{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none/);
  assert.match(styles, /\.retroFaceCell span\{position:absolute;z-index:1/);
  assert.match(styles, /#classicHud\{position:absolute;left:0;right:0;bottom:0;z-index:6/);
  const hud = readFileSync(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8');
  assert.match(hud, /ctx\.scale\(w \/ 48, h \/ 48\)/, 'the 48px portrait artwork fills the 96px backing canvas');
  assert.match(hud, /ctx\.scale\(1\.35, 1\.12\)/, 'the front-facing head is restored to the full portrait-cell size');
});

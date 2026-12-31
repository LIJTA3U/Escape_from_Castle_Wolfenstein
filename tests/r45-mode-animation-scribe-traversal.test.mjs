import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stat } from 'node:fs/promises';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { BLAZKOWICZ_SPRITE_LAYOUT, selectBlazkowiczSpriteFrame } from '../js/modules/player/player-sprite-atlas.js';
import { SCRIBE_SPRITE_LAYOUT, selectScribeSpriteFrame } from '../js/modules/enemies/scribe-sprite-atlas.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Endless mode is committed after run reset and the Story journal hidden rule overrides authored flex display', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const css = await read('../styles.css');
  const start = menu.slice(menu.indexOf('function startGame('), menu.indexOf('function togglePause('));
  assert.match(start, /beforeTransition:\s*\(\)\s*=>\s*\{[\s\S]*?onStartMode\(selectedMode\)/);
  assert.match(start, /getGameState\(\)\?\.mode !== selectedMode/);
  assert.match(css, /\.storyMissionToggle\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});

test('Story save badge uses checkpoint-specific player language instead of reusing the Ausgang exit art', async () => {
  const html = await read('../index.html');
  const panel = await read('../js/modules/ui/story-mission-panel.js');
  assert.match(html, /id="storySaveBadge"/);
  assert.match(panel, /'totenkopf-main-control-room': 'ПУНКТ УПРАВЛЕНИЯ'/);
  assert.match(panel, /'river-opposite-bank': 'ПРОТИВОПОЛОЖНЫЙ БЕРЕГ'/);
  assert.match(panel, /\$\{saved \? \'СОХРАНЕНО\' : \'СТАРТ\'\} · \$\{label\}/);
});


test('Story start/save marker and objective launcher share a single nowrap row', async () => {
  const html = await read('../index.html');
  const css = await read('../styles.css');
  const panel = await read('../js/modules/ui/story-mission-panel.js');
  assert.match(html, /id="storyRunline" class="storyRunline"/);
  assert.match(html, /СТАРТ · ВНЕШНИЙ ПЕРИМЕТР/);
  assert.match(panel, /toggleText\.textContent = 'ЦЕЛИ'/);
  assert.match(css, /#storyMissionToggleText\s*\{[^}]*white-space:\s*nowrap/s);
  assert.match(css, /\.storyRunline\s*\{[^}]*flex-flow:\s*row nowrap/s);
  assert.match(css, /\.storyMissionText\s*\{[^}]*text-overflow:\s*ellipsis/s);
});

test('Blazkowicz idle and walk draw complete poses instead of splicing hips from different frames', async () => {
  const renderer = await read('../js/modules/player/player-renderer.js');
  const sprite = renderer.slice(renderer.indexOf('function drawExperimentalSpritePlayer'), renderer.indexOf('function drawPlayer'));
  assert.match(sprite, /selectedFrame\.animation==='idle'&&showHeldWeapon/);
  assert.match(sprite, /const fullBodyLocomotion = \['walk','run','jumpUp','jumpApex','jumpDown','landing','crouchJump','crouch','crouchWalk'\]\.includes\(frame\.animation\)/);
  assert.match(sprite, /if \(fullBodyLocomotion\) \{[\s\S]*?playerSpriteAtlas\.draw\(ctx, frame, dx, spriteTop, 128, 112\)/);
  assert.match(sprite, /3: \{ x: 100, y: 51 \}, 4: \{ x: 99, y: 54 \}, 5: \{ x: 95, y: 61 \}/);
  assert.match(sprite, /6: \{ x: 101, y: 41 \}, 7: \{ x: 102, y: 39 \}, 8: \{ x: 104, y: 46 \}/);
  assert.match(sprite, /10: \{ x: 102, y: 42 \}, 11: \{ x: 103, y: 43 \}/);
  assert.match(sprite, /\{ x: 94, y: 47 \}/);
});

test('suppressed P08 muzzle attachment is drawn forward of the barrel tip', async () => {
  const renderer = await read('../js/modules/weapons/weapon-renderer.js');
  assert.match(renderer, /drawLugerSuppressor\(ctx, left, top, scaleX, scaleY\)/);
  assert.match(renderer, /const x = left \+ 150 \* scaleX/);
  assert.match(renderer, /ctx\.lineTo\(35, 2\)/);
  assert.doesNotMatch(renderer, /left \+ 119 \* scaleX/,
    'the suppressor must not cover the P08 toggle/receiver area');
});

test('Ubermutant base health is exactly 40 HP', () => {
  assert.equal(enemyTypes[11].hp, 40);
});

test('Blazkowicz walking flipbook cycles four stable-anchor frames without changing cell scale', () => {
  assert.deepEqual(BLAZKOWICZ_SPRITE_LAYOUT.animations.walk.indices, [3, 4, 5, 4]);
  const anchors = [0, 1, 2, 3].map(phase => selectBlazkowiczSpriteFrame({
    player: { crouch: false, spriteWalkPhase: phase }, worldSpeed: 8
  }).groundAnchorY);
  assert.deepEqual(anchors, [108, 108, 108, 108]);
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.frameWidth, 128);
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.frameHeight, 112);
});

test('Scribe uses a dedicated 4x4 animated sprite atlas with stable floor anchor', async () => {
  const asset = await stat(new URL('../assets/sprites/scribe/scribe-veil-atlas.png', import.meta.url));
  const renderer = await read('../js/modules/enemies/rendering/enemy-renderer-bosses.js');
  assert.ok(asset.size > 20_000);
  assert.equal(SCRIBE_SPRITE_LAYOUT.frameCount, 16);
  assert.deepEqual(SCRIBE_SPRITE_LAYOUT.animations.walk.indices, [4, 5, 6, 7]);
  assert.equal(selectScribeSpriteFrame({ walkBlend: 1 }, 0).animation, 'walk');
  assert.equal(selectScribeSpriteFrame({ scribeCastTimer: 1 }, 0).animation, 'cast');
  assert.equal(selectScribeSpriteFrame({ hp: 0 }, 0).animation, 'defeat');
  assert.match(renderer, /scribeSpriteAtlas\?\.ready/);
});

test('Space on an elevated service step is a normal upward jump; crouch+Space is explicit drop-through', async () => {
  const makeGame = ({ crouch = false } = {}) => {
    const player = createPlayerState({ x: 120, y: 460 });
    player.onGround = true; player.verticalPlatformId = 'watchtower-step';
    const keys = { forward: false, backward: false, crouch, shift: false, jump: true, climb: false };
    const game = { player, gameClock: 0, worldSpeed: 0, worldOffset: 0, distance: 0, score: 0,
      obstacles: [{ id: 'watchtower-step', type: 'gothic_step', x: 100, w: 160, platformY: 460 }], keys };
    const system = createPlayerUpdateSystem({ game, keys, ground: 590, tryClimb() {}, advanceLadderTraversal() {}, tone() {} });
    system.updateMotion({ dt: 1 / 60 });
    return { player, game };
  };
  const jumped = makeGame();
  assert.equal(jumped.player.onGround, false);
  assert.ok(jumped.player.vy < 0, 'jump velocity must be upward on platforms');
  assert.equal(jumped.player.dropThroughTimer, 0);
  assert.equal(jumped.player.verticalPlatformId, null);
  assert.equal(jumped.game.keys.jump, false);
  const dropped = makeGame({ crouch: true });
  assert.equal(dropped.player.onGround, false);
  assert.ok(dropped.player.vy > 0, 'crouch+Space remains the deliberate drop-through gesture');
  assert.ok(dropped.player.dropThroughTimer > 0);
  const building = await read('../js/modules/world/building-update-system.js');
  assert.match(building, /dropThroughTimer\) \|\| 0\) > 0 \? \[\]/);
});

 test('new sprite atlas is registered in the same enemy renderer, with no second enemy runtime', async () => {
  const source = await read('../js/modules/enemies/rendering/enemy-renderer.js');
  assert.match(source, /createScribeSpriteAtlas/);
  assert.match(source, /scribeSpriteAtlas,/);
  assert.match(source, /drawScribeModel/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { drawPlayerSpriteComposition, PLAYER_SPRITE_CELL } from '../js/modules/player/rendering/player-sprite-compositor.js';

test('armed player composition uses one atlas, a belt-height seam, and draws one weapon after both body parts', () => {
  const calls = [];
  const atlas = { draw: (_ctx, frame, x, y, w, h) => calls.push({ frame, x, y, w, h }) };
  const frame = { animation: 'run', sx: 384, sy: 0, sw: 128, sh: 112, groundAnchorY: 108 };
  const weaponReadyFrame = { animation: 'weaponReady', sx: 0, sy: 448, sw: 128, sh: 112, groundAnchorY: 108 };
  let weaponDraws = 0;
  assert.equal(PLAYER_SPRITE_CELL.armedSeamY, 80);
  assert.equal(drawPlayerSpriteComposition({
    ctx: {}, atlas, frame, weaponReadyFrame, armed: true, x: 167, top: 482,
    drawWeapon: () => { weaponDraws += 1; }
  }), true);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => [call.frame.sy, call.frame.sh, call.y, call.h]), [
    [80, 32, 562, 32], [448, 80, 482, 80]
  ]);
  assert.equal(weaponDraws, 1);
});

test('unarmed Sprite renders the complete locomotion frame without invoking the firearm layer', () => {
  const calls = [];
  const atlas = { draw: (_ctx, frame, x, y, w, h) => calls.push({ frame, x, y, w, h }) };
  const frame = { animation: 'walk', sx: 384, sy: 0, sw: 128, sh: 112, groundAnchorY: 108 };
  let weaponDraws = 0;
  assert.equal(drawPlayerSpriteComposition({ ctx: {}, atlas, frame, armed: false, x: 10, top: 20,
    drawWeapon: () => { weaponDraws += 1; } }), true);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0].y, calls[0].h], [20, 112]);
  assert.equal(weaponDraws, 0);
});

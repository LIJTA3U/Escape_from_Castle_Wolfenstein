import test from 'node:test';
import assert from 'node:assert/strict';
import { drawPlayerSpriteComposition, PLAYER_SPRITE_CELL } from '../js/modules/player/rendering/player-sprite-compositor.js';

test('armed player composition draws one whole-body cell before its weapon and hands overlays', () => {
  const calls = [];
  const atlas = { draw: (_ctx, frame, x, y, w, h) => calls.push({ frame, x, y, w, h }) };
  const frame = { animation: 'run', sx: 384, sy: 0, sw: 128, sh: 112, groundAnchorY: 108 };
  let weaponDraws = 0;
  assert.deepEqual(PLAYER_SPRITE_CELL, { width: 128, height: 112 });
  assert.equal(drawPlayerSpriteComposition({
    ctx: {}, atlas, frame, armed: true, x: 167, top: 482,
    drawWeapon: () => { weaponDraws += 1; }
  }), true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls.map(call => [call.frame.sy, call.frame.sh, call.y, call.h, call.w]), [
    [0, 112, 482, 112, 128]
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

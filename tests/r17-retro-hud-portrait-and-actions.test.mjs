import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { drawRetroBlazkowiczFace, drawRetroWeaponIcon } from '../js/modules/ui/wolfenstein-retro-hud.js';
import { BLAZKOWICZ_REFERENCE_ACTION_LAYOUT, selectBlazkowiczReferenceActionFrame } from '../js/modules/player/player-sprite-atlas.js';

function makeCanvas(width = 64, height = 64) {
  const calls = [];
  const ctx = {
    fillStyle: '', imageSmoothingEnabled: true,
    clearRect: (...args) => calls.push(['clearRect', ...args]),
    fillRect: (...args) => calls.push(['fillRect', ...args, ctx.fillStyle]),
    scale: (...args) => calls.push(['scale', ...args]),
    drawImage: (...args) => calls.push(['drawImage', ...args]),
    save: () => calls.push(['save']), restore: () => calls.push(['restore']),
    beginPath: () => calls.push(['beginPath']), moveTo: () => {}, lineTo: () => {},
    closePath: () => {}, fill: () => {}, stroke: () => {}, arc: () => {}, ellipse: () => {},
    strokeRect: () => {}, quadraticCurveTo: () => {}
  };
  return { width, height, calls, getContext: () => ctx, ctx };
}

test('retro HUD weapon icons render all seven live weapon names without undefined palette colours', () => {
  const names = ['LUGER P08', 'TRENCH SMG', 'BREACH SHOTGUN', 'STORM RIFLE',
    'PANZERFAUST', 'RAIL CANNON', 'TESLA GUN'];
  for (const name of names) {
    const canvas = makeCanvas(80, 42);
    assert.equal(drawRetroWeaponIcon(canvas, name), true, `${name} icon renders`);
    assert.ok(canvas.calls.some(call => call[0] === 'fillRect'), `${name} has visible geometry`);
    assert.equal(canvas.calls.some(call => call.at(-1) === undefined), false,
      `${name} never receives an undefined fill colour`);
  }
});

test('the HUD portrait is cropped from the unified player model and matches the live sprite palette', async () => {
  const actionBytes = await readFile(new URL('../assets/sprites/blazkowicz/blazkowicz-action-atlas.png', import.meta.url));
  const portraitBytes = await readFile(new URL('../assets/sprites/blazkowicz/blazkowicz-portrait.png', import.meta.url));
  assert.equal(actionBytes.readUInt32BE(16), 512);
  assert.equal(actionBytes.readUInt32BE(20), 448);
  assert.equal(portraitBytes.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(portraitBytes.readUInt32BE(16), 128);
  assert.equal(portraitBytes.readUInt32BE(20), 128);
  assert.equal(BLAZKOWICZ_REFERENCE_ACTION_LAYOUT.columns, 4);
  assert.equal(BLAZKOWICZ_REFERENCE_ACTION_LAYOUT.rows, 4);
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: { grenadeThrowAnim: .4 } }).atlasFrame, 12);
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: { damagePulse: 1 } }).atlasFrame, 14);
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: { hp: 0 } }).atlasFrame, 15);
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: { fireAnim: .12 } }), null,
    'the selected weapon PNG handles firing so the action sheet cannot replace it with a generic gun');
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: { reloadAnim: .5 } }), null,
    'weapon-specific reload sprites remain visible');
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: { onGround: false, vy: -5 } }), null,
    'jumping keeps the equipped weapon layer attached to the same armed body');
  assert.equal(selectBlazkowiczReferenceActionFrame({ player: {}, aiming: true }), null,
    'aiming rotates the equipped weapon layer instead of swapping the whole body');
});

test('critical 20 percent portrait adds Wolf3D cheek/jaw damage without repainting the source eye', () => {
  const canvas = makeCanvas(64, 64);
  const portraitImage = { complete: true, width: 128, height: 128, naturalWidth: 128 };
  assert.equal(drawRetroBlazkowiczFace(canvas, { health: 20, time: 1, portraitImage }), true);
  assert.ok(canvas.calls.some(call => call[0] === 'drawImage' && call[1] === portraitImage));
  const damage = canvas.calls.filter(call => call[0] === 'fillRect' &&
    ['#71313a', '#96373d', '#672630', '#4e282b'].includes(call[5]));
  assert.ok(damage.length >= 5, 'critical health adds several cumulative cheek and jaw cuts');
  assert.equal(canvas.calls.some(call => call[0] === 'fillRect' && call[1] === 36 && call[2] === 19 && call[3] === 9 && call[4] === 4), false,
    'the HUD does not paint synthetic eye pixels over the actual portrait artwork');
});

test('radio, Tesla generator and grenade kills produce distinct Wolfenstein face reactions', () => {
  const portraitImage = { complete: true, width: 128, height: 128, naturalWidth: 128 };
  const render = reaction => {
    const canvas = makeCanvas(64, 64);
    drawRetroBlazkowiczFace(canvas, { health: 80, time: 1, portraitImage, reaction });
    return canvas.calls.filter(call => call[0] === 'fillRect').map(call => call.slice(1));
  };
  const radio = render('radio');
  const tesla = render('tesla');
  const grenade = render('grenade');
  assert.notDeepEqual(radio, tesla);
  assert.notDeepEqual(radio, grenade);
  assert.notDeepEqual(tesla, grenade);
  assert.ok(tesla.some(call => call.at(-1) === '#8cecff'), 'Tesla reaction adds a brief cyan reflection');
});

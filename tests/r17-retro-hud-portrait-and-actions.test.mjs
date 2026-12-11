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
    translate: (...args) => calls.push(['translate', ...args]),
    drawImage: (...args) => calls.push(['drawImage', ...args]),
    save: () => calls.push(['save']), restore: () => calls.push(['restore']),
    beginPath: () => calls.push(['beginPath']), moveTo: () => {}, lineTo: () => {},
    closePath: () => {}, fill: () => {}, stroke: () => {}, arc: () => {}, ellipse: () => {},
    strokeRect: () => {}, quadraticCurveTo: () => {}
  };
  return { width, height, calls, getContext: () => ctx, ctx };
}

test('retro HUD weapon icons render all seven live weapon names without undefined palette colours', () => {
  const names = ['LUGER P08', 'MP40', 'BREACH SHOTGUN', 'MP-43',
    'PANZERFAUST', 'RAIL CANNON', 'TESLA GUN'];
  for (const name of names) {
    const canvas = makeCanvas(80, 42);
    assert.equal(drawRetroWeaponIcon(canvas, name), true, `${name} icon renders`);
    assert.ok(canvas.calls.some(call => call[0] === 'fillRect'), `${name} has visible geometry`);
    assert.equal(canvas.calls.some(call => call.at(-1) === undefined), false,
      `${name} never receives an undefined fill colour`);
  }
});

test('HUD portrait is an independent frontal Canvas drawing, not a crop from the player atlas', async () => {
  const hudSource = await readFile(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8');
  assert.doesNotMatch(hudSource, /portraitImage|drawImage\(/,
    'the HUD never loads or blits a side-profile player sprite');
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

test('critical 20 percent frontal Canvas portrait adds cheek/jaw damage without a sprite image', () => {
  const canvas = makeCanvas(64, 64);
  assert.equal(drawRetroBlazkowiczFace(canvas, { health: 20, time: 1 }), true);
  assert.equal(canvas.calls.some(call => call[0] === 'drawImage'), false, 'portrait is painted from Canvas primitives');
  assert.ok(canvas.calls.some(call => call[0] === 'fillRect' && call[1] === 15 && call[2] === 17), 'left eye is drawn');
  assert.ok(canvas.calls.some(call => call[0] === 'fillRect' && call[1] === 26 && call[2] === 17), 'right eye is drawn symmetrically');
  const damage = canvas.calls.filter(call => call[0] === 'fillRect' &&
    ['#71313a', '#96373d', '#672630', '#4e282b'].includes(call[5]));
  assert.ok(damage.length >= 5, 'critical health adds several cumulative cheek and jaw cuts');
  assert.equal(canvas.calls.some(call => call[0] === 'fillRect' && call[1] === 36 && call[2] === 19 && call[3] === 9 && call[4] === 4), false,
    'the HUD does not paint synthetic eye pixels over the actual portrait artwork');
});

test('radio, Tesla generator and grenade kills produce distinct Wolfenstein face reactions', () => {
  const render = reaction => {
    const canvas = makeCanvas(64, 64);
    drawRetroBlazkowiczFace(canvas, { health: 80, time: 1, reaction });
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


test('HUD eye iris remains blue across reactions and weapon pickup, while death portrait shows maximum injuries', () => {
  const render = options => {
    const canvas = makeCanvas(64, 64);
    drawRetroBlazkowiczFace(canvas, options);
    return canvas.calls.filter(call => call[0] === 'fillRect').map(call => call.at(-1));
  };
  for (const options of [
    { health: 100, time: 1 },
    { health: 80, time: 1, newWeapon: true },
    { health: 80, time: 1, reaction: 'radio' },
    { health: 80, time: 1, reaction: 'tesla' },
    { health: 20, time: 1 }
  ]) {
    const colors = render(options);
    assert.ok(colors.includes('#4f86ae'), 'all open-eye expressions keep the same blue iris');
    assert.ok(!colors.includes('#c77a32'), 'weapon pickup must not recolour the eyes amber');
  }
  for (const health of [100, 20]) {
    const dead = render({ health, dead: true, newWeapon: true, reaction: 'tesla', time: 1 });
    assert.ok(dead.includes('#211c23'), 'death expression wins over transient reactions');
    assert.ok(dead.includes('#a84e48') && dead.includes('#9d4541') && dead.includes('#71313a'),
      'death portrait displays all four cumulative injury thresholds');
  }
  const respawned = render({ health: 100, dead: false, newWeapon: false, reaction: '', time: 2 });
  assert.ok(!respawned.includes('#a84e48') && !respawned.includes('#9d4541') && !respawned.includes('#71313a'),
    'the next living HUD redraw clears the terminal maximum-injury portrait after respawn');
});

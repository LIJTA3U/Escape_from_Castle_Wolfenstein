import test from 'node:test';
import assert from 'node:assert/strict';
import { BLAZKOWICZ_SPRITE_LAYOUT, BLAZKOWICZ_ACTION_SPRITE_LAYOUT, BLAZKOWICZ_RENDER_MODE_STORAGE_KEY, createPlayerSpriteAtlas, getInitialBlazkowiczRenderMode, isBlazkowiczSpritePreviewEnabled, persistBlazkowiczRenderMode, selectBlazkowiczSpriteFrame, selectBlazkowiczActionSpriteFrame } from '../js/modules/player/player-sprite-atlas.js';

test('Blazkowicz atlas maps idle, walk, run, crouch and crouch-walk to separate rows', () => {
  const base = { player: { walk: 0 }, worldSpeed: 0, gameClock: 0 };
  assert.equal(selectBlazkowiczSpriteFrame(base).animation, 'idle');
  assert.equal(selectBlazkowiczSpriteFrame({ ...base, worldSpeed: 10 }).animation, 'walk');
  assert.equal(selectBlazkowiczSpriteFrame({ ...base, worldSpeed: 28.8 }).animation, 'run');
  assert.equal(selectBlazkowiczSpriteFrame({ ...base, player: { crouch: true } }).animation, 'crouch');
  assert.equal(selectBlazkowiczSpriteFrame({ ...base, player: { crouch: true }, worldSpeed: 2.5 }).animation, 'crouchWalk');
});

test('full-arm sprite atlas uses normalized frames aligned to the feet anchor', () => {
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.frameWidth, 128);
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.frameHeight, 112);
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.columns, 6);
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.rows, 7);
  assert.equal(BLAZKOWICZ_SPRITE_LAYOUT.frameCount, 42);
  assert.equal(BLAZKOWICZ_ACTION_SPRITE_LAYOUT.rowOffset, 0, 'all locomotion and action frames use the same new atlas');
  const walk = selectBlazkowiczSpriteFrame({ player: {}, worldSpeed: 10, gameClock: 0.13 });
  assert.equal(walk.sw, 128);
  assert.equal(walk.sh, 112);
  assert.equal(walk.sy, 0, 'walk frames share the first row with idle in the new full atlas');
  assert.equal(walk.sx, 512, 'the selected walk cell is in the same sprite sheet');
});

test('crouch walking cycles only low grounded steps at a measured cadence', () => {
  const descriptor = BLAZKOWICZ_SPRITE_LAYOUT.animations.crouchWalk;
  assert.deepEqual(descriptor.indices, [13, 14, 15, 16]);
  assert.equal(descriptor.fps, 4.5);
  assert.deepEqual(descriptor.groundAnchors, [108, 108, 108, 108]);
  const sequence = Array.from({ length: 5 }, (_, phase) => selectBlazkowiczSpriteFrame({
    player: { crouch: true, spriteCrouchWalkPhase: phase }, worldSpeed: 2.5
  }).atlasFrame);
  assert.deepEqual(sequence, [13, 14, 15, 16, 13]);
});

test('atlas draws only after its local image has loaded', () => {
  const image = { src: '', onload: null, onerror: null };
  const documentRef = { createElement: tag => tag === 'img' ? image : null };
  const atlas = createPlayerSpriteAtlas({ documentRef, src: 'sprite-atlas.png' });
  const calls = [];
  const ctx = { drawImage: (...args) => calls.push(args) };
  const frame = selectBlazkowiczSpriteFrame();
  assert.equal(atlas.ready, false);
  assert.equal(atlas.draw(ctx, frame, 1, 2), false);
  image.onload();
  assert.equal(atlas.ready, true);
  assert.equal(atlas.draw(ctx, frame, 1, 2), true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(1), [0, 0, 128, 112, 1, 2, 128, 112]);
});


test('sprite preview is enabled only by the explicit URL parameter', () => {
  assert.equal(isBlazkowiczSpritePreviewEnabled('?playerSprites=1'), true);
  assert.equal(isBlazkowiczSpritePreviewEnabled('?stage=4&playerSprites=1&debug=1'), true);
  assert.equal(isBlazkowiczSpritePreviewEnabled('?playerSprites=0'), false);
  assert.equal(isBlazkowiczSpritePreviewEnabled(''), false);
});


test('walk and run flipbooks visibly advance at their intended frame rates', () => {
  const walking = { player: { crouch: false, spriteWalkPhase: 0 }, worldSpeed: 10 };
  assert.equal(selectBlazkowiczSpriteFrame(walking).frame, 0);
  assert.equal(selectBlazkowiczSpriteFrame({ ...walking, player: { ...walking.player, spriteWalkPhase: 1 } }).frame, 1);
  assert.equal(selectBlazkowiczSpriteFrame({ ...walking, player: { ...walking.player, spriteWalkPhase: 2 } }).frame, 2);
  assert.equal(selectBlazkowiczSpriteFrame({ ...walking, player: { ...walking.player, spriteWalkPhase: 3 } }).frame, 3);
  assert.equal(selectBlazkowiczSpriteFrame({ ...walking, player: { ...walking.player, spriteWalkPhase: 4 } }).frame, 0);

  const running = { player: { crouch: false, spriteRunPhase: 0 }, worldSpeed: 28.8 };
  assert.equal(selectBlazkowiczSpriteFrame(running).frame, 0);
  assert.equal(selectBlazkowiczSpriteFrame({ ...running, player: { ...running.player, spriteRunPhase: 1 } }).frame, 1);
  assert.equal(selectBlazkowiczSpriteFrame({ ...running, player: { ...running.player, spriteRunPhase: 5.99 } }).frame, 5);
  assert.equal(selectBlazkowiczSpriteFrame({ player: { crouch: false }, worldSpeed: 14.4 }).animation, 'run',
    'the normal 14.4 movement speed uses the run row, not the walk row');
});


test('weapon atlas owns firearm geometry only and uses the player pose as its single arm/hand rig', async () => {
  const { readFile } = await import('node:fs/promises');
  const generator = await readFile(new URL('../scripts/generate-weapon-sprite-atlas.py', import.meta.url), 'utf8');
  const weaponRig = await readFile(new URL('../js/modules/weapons/weapon-sprite-atlas.js', import.meta.url), 'utf8');
  const playerRenderer = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(generator, /firearm geometry only/);
  assert.match(generator, /def render_cell\(weapon_index, state\):[\s\S]*?DRAWERS\[weapon_index\]\(d, state\)/);
  assert.doesNotMatch(generator, /def draw_arms\(|def glove\(|def draw_grip_overlay\(/,
    'the weapon atlas must not add another pair of sleeves or palms');
  assert.match(weaponRig, /PLAYER_WEAPON_HAND_RIG/);
  assert.match(weaponRig, /pistol:[\s\S]*?longGun:/,
    'pistol and long-gun grips use dedicated attachment transforms');
  assert.match(playerRenderer, /drawHeldWeapon\(x,y,0,\{spriteAtlas:true,facing,aimAngle(?:,rigOverride:motionRig,bodyFrameOrigin)?\}\)/,
    'the firearm attaches to the authored player pose; hands remain part of the player model');
  assert.match(generator, /def draw_mp40\(d, state\)/);
  assert.match(generator, /def draw_mp43\(d, state\)/);
  assert.doesNotMatch(generator, /def bolt\(|image\.rotate|d\.ellipse\(/,
    'weapon art has no decorative circular bolts, blobs or whole-image rotations');
});

test('player render mode is safely resolved and persisted with Canvas as the default', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(getInitialBlazkowiczRenderMode('', null), 'canvas');
  assert.equal(getInitialBlazkowiczRenderMode('?playerSprites=1', storage), 'sprite');
  assert.equal(getInitialBlazkowiczRenderMode('?playerSprites=0', storage), 'canvas');
  persistBlazkowiczRenderMode('sprite', storage);
  assert.equal(values.get(BLAZKOWICZ_RENDER_MODE_STORAGE_KEY), 'sprite');
  assert.equal(getInitialBlazkowiczRenderMode('', storage), 'sprite');
  const throwingStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(getInitialBlazkowiczRenderMode('', throwingStorage), 'canvas');
  assert.equal(persistBlazkowiczRenderMode('canvas', throwingStorage), false);
});

test('single full-body atlas publishes load/failure changes to UI subscribers', () => {
  const image = { src: '', onload: null, onerror: null };
  const documentRef = { createElement: tag => tag === 'img' ? image : null };
  const atlas = createPlayerSpriteAtlas({ documentRef, src: 'full-atlas.png', consoleRef: { warn() {} } });
  const statuses = [];
  const unsubscribe = atlas.subscribe(status => statuses.push(status));
  assert.equal(statuses.at(-1).ready, false);
  image.onload();
  assert.equal(statuses.at(-1).ready, true);
  image.onerror();
  assert.equal(statuses.at(-1).failed, true);
  unsubscribe();
});


test('full-body sprite PNG is the expected 6x7 RGBA atlas', async () => {
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(new URL('../assets/sprites/blazkowicz/blazkowicz-full-atlas.png', import.meta.url));
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16), 768);
  assert.equal(bytes.readUInt32BE(20), 784);
});

test('Sprite mode keeps one 42-frame model and a separate hand-authored weapon layer', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const block = source.slice(source.indexOf('function drawExperimentalSpritePlayer'), source.indexOf('function drawPlayer'));
  assert.match(block, /const spriteTop=y-\(frame\.groundAnchorY\?\?frame\.sh\)/);
  assert.doesNotMatch(block, /playerActionSpriteAtlas/);
  assert.match(block, /drawPlayerSpriteComposition/);
  const compositor = await readFile(new URL('../js/modules/player/rendering/player-sprite-compositor.js', import.meta.url), 'utf8');
  assert.match(compositor, /PLAYER_SPRITE_CELL = Object\.freeze\(\{ width: 128, height: 112 \}\)/);
  assert.match(compositor, /atlas\.draw\(ctx, frame, x, top, width, height\)/);
  assert.doesNotMatch(compositor, /armedSeamY|lowerFrame|upperFrame|height - 72/, 'all body parts come from one complete source frame');
  assert.match(block, /BLAZKOWICZ_WEAPON_READY_FRAME/);
  assert.match(block, /playerSpriteAtlas/);
  assert.match(block, /drawHeldWeapon\(x,y,0,\{spriteAtlas:true,facing,aimAngle(?:,rigOverride:motionRig,bodyFrameOrigin)?\}\)/);
  assert.doesNotMatch(block, /drawSpriteWeaponSleeves/, 'the player pose owns the only arm/hand layer');
  assert.match(block, /selectBlazkowiczActionSpriteFrame/);
  assert.match(block, /selectBlazkowiczSpriteFrame/);
  assert.doesNotMatch(block, /handLayer|playerWeaponPoseAtlas|ctx\.clip\(/, 'there is no second hand patch or duplicated arm pass');
  assert.match(block, /BLAZKOWICZ_WEAPON_READY_FRAME/);
  assert.match(block, /drawHeldWeapon\(x,y,0,\{spriteAtlas:true,facing,aimAngle(?:,rigOverride:motionRig,bodyFrameOrigin)?\}\)/, 'the selected weapon overlays the grip of the canonical full-body pose');
  assert.doesNotMatch(block, /drawWeaponArms\(/, 'the selected player pose owns the only pair of arms');
});

test('one 6x7 full-body atlas covers locomotion, traversal, combat, reload, throws, damage and death', async () => {
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(new URL('../assets/sprites/blazkowicz/blazkowicz-full-atlas.png', import.meta.url));
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16), 768);
  assert.equal(bytes.readUInt32BE(20), 784);
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: false, vy: -5 } }).animation, 'jumpUp');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { meleeAnim: .1, meleeAnimKind: 'knife' } }).animation, 'knifeStrike');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { reloadAnim: .6, onGround: true } }), null,
    'the generic reload frame is not layered over the selected weapon; reload motion belongs to the equipped weapon atlas');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { grenadeThrowAnim: .4 } }).animation, 'grenadeReady');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { pickupAnim: .2, onGround: true } }).animation, 'pickup',
    'the authored crouch/reach cells animate a pickup without changing the floor anchor');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, idleGesture: 'lookAround', idleGestureTimer: .8 } }), null,
    'idle gesture keeps the same player model');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, crouch: true }, aiming: true }), null, 'aiming must not override crouch stance');
  const action = selectBlazkowiczActionSpriteFrame({ player: { meleeAnim: .1, meleeAnimKind: 'knife' } });
  assert.equal(action.sy, Math.floor(action.atlasFrame / 6) * 112, 'action cells are coordinates in the same new atlas');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { hp: 0 } }).animation, 'death');
});


test('Canvas remains a procedural model and Sprite falls back only while its atlas loads', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const block = source.slice(source.indexOf('function drawExperimentalSpritePlayer'), source.indexOf('function drawPlayer'));
  assert.match(block, /if\(playerRenderMode!=='sprite'\)return false/);
  assert.match(block, /if\(!playerSpriteAtlas\.ready\)return false/);
  assert.match(block, /ctx\.imageSmoothingEnabled=false/);
  assert.doesNotMatch(block, /if\(meleeActive\|\|throwingStone\|\|player\.weaponThrown\|\|aimAngle>0\.34\)return false/);
  assert.doesNotMatch(block, /aimAngle\s*>\s*0\.34/);
  assert.match(block, /drawPlayerSpriteComposition/);
  assert.match(block, /return true;/);
});


test('all sprite actions stay within the same full atlas and crouch stance cannot be overridden by standing action poses', () => {
  const crouchedFire = selectBlazkowiczActionSpriteFrame({
    player: { crouch: true, onGround: true, fireAnim: .1 }, aiming: true
  });
  assert.equal(crouchedFire, null, 'grounded crouching keeps crouch locomotion while weapon FX remain layered');
  const crouch = selectBlazkowiczSpriteFrame({ player: { crouch: true }, worldSpeed: 0 });
  assert.equal(crouch.animation, 'crouch');
  const actions = [
    selectBlazkowiczActionSpriteFrame({ player: { onGround: false, vy: -5 } }),
    selectBlazkowiczActionSpriteFrame({ player: { meleeAnim: .1, meleeAnimKind: 'knife' } }),
    selectBlazkowiczActionSpriteFrame({ player: { hp: 0 } })
  ];
  for (const action of actions) {
    assert.ok(action);
    assert.ok(action.sx >= 0 && action.sx + action.sw <= 768);
    assert.ok(action.sy >= 0 && action.sy + action.sh <= 784);
  }
});

test('R37 sprite generator creates weapon-neutral body/action atlases with clean anchors', async () => {
  const { readFile } = await import('node:fs/promises');
  const generator = await readFile(new URL('../scripts/generate-player-full-atlas.py', import.meta.url), 'utf8');
  const guide = await readFile(new URL('../assets/sprites/blazkowicz/README.md', import.meta.url), 'utf8');
  assert.match(generator, /blazkowicz-r37-clean-atlas-source/);
  assert.match(generator, /weaponEmbedded': False/);
  assert.match(generator, /environmentEmbedded': False/);
  assert.match(guide, /weapon-neutral/);
  assert.match(guide, /primary and support/);
});

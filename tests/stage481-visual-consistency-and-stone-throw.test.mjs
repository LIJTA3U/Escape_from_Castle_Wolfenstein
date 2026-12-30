import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BLAZKOWICZ_HAIR, BLAZKOWICZ_SKIN, BLAZKOWICZ_FACIAL_HAIR } from '../js/modules/player/player-visual-palette.js';
import { drawRetroBlazkowiczFace, drawRetroWeaponIcon, createWolfensteinHudController } from '../js/modules/ui/wolfenstein-retro-hud.js';
import { drawMutantModel } from '../js/modules/enemies/rendering/enemy-renderer-mutants.js';
import { createWeaponRenderer } from '../js/modules/weapons/weapon-renderer.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';

function canvasRecorder(width = 48, height = 48) {
  const calls = [];
  const values = {};
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key in values) return values[key];
      return (...args) => { calls.push([String(key), ...args]); };
    },
    set(_target, key, value) { values[key] = value; calls.push(['set', String(key), value]); return true; }
  });
  return { width, height, calls, getContext: () => ctx };
}

function fakeElement(id) {
  const listeners = new Map();
  return { id, textContent: '', hidden: false, style: {}, dataset: {}, attributes: {}, classList: {
    toggle(name, value) { this[name] = value; }
  }, addEventListener(type, cb) { listeners.set(type, cb); }, removeEventListener(type) { listeners.delete(type); },
  setAttribute(name, value) { this.attributes[name] = value; } };
}

function hudFixture() {
  const ids = ['classicHud','hudModeToggle','topbar','retroScore','retroArmor','retroHealth','retroHealthFill',
    'retroAmmo','retroGrenades','retroWeaponName','retroFloor','retroClips','retroNoise','retroVisibility',
    'retroNoiseFill','retroVisibilityFill','classicHudFace','classicWeaponIcon'];
  const elements = Object.fromEntries(ids.map(id => [id, fakeElement(id)]));
  elements.classicHudFace = canvasRecorder();
  elements.classicWeaponIcon = canvasRecorder(80, 42);
  const documentRef = { body: { classList: { toggle() {} } }, getElementById: id => elements[id] || null };
  const windowRef = { addEventListener() {}, removeEventListener() {} };
  const storage = { getItem: () => 'classic', setItem() {} };
  const game = { score: 1234, gameClock: 1, flash: 0, player: { hp: 4, maxHp: 5, armor: 22, grenades: 1, floorIndex: 0 },
    weaponIndex: 0, weapons: [{ name: 'Luger P08', ammo: 8, reloads: 3 }] };
  return { elements, documentRef, windowRef, storage, game };
}

const quiet = () => {};

test('in-world Blazkowicz and retro portrait use one hair palette, and his face has no scars', async () => {
  const [playerSource, hudSource] = await Promise.all([
    readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8'),
    readFile(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8')
  ]);
  assert.match(playerSource, /import \{ BLAZKOWICZ_HAIR \}/);
  assert.match(playerSource, /fillStyle=BLAZKOWICZ_HAIR\.base/);
  assert.match(hudSource, /HUD_BLAZKOWICZ_HAIR\.base/);
  assert.match(hudSource, /HUD_BLAZKOWICZ_HAIR\.mid/);
  assert.match(hudSource, /HUD_BLAZKOWICZ_HAIR\.highlight/);
  assert.match(hudSource, /base: '#39291f', mid: '#57402e', highlight: '#806044'/,
    'HUD hair is a little lighter and warmer than the world sprite palette');
  assert.deepEqual(BLAZKOWICZ_HAIR, { base: '#1d110d', mid: '#312118', highlight: '#52382c' });
  assert.equal(BLAZKOWICZ_SKIN.base, '#a17759');
  assert.equal(BLAZKOWICZ_SKIN.highlight, '#e7b487');
  assert.equal(BLAZKOWICZ_FACIAL_HAIR.base, '#070303');
  assert.match(hudSource, /HUD_BLAZKOWICZ_STUBBLE/);
  assert.match(hudSource, /Very light five-o'clock shadow only/i);
  assert.match(hudSource, /HUD_BLAZKOWICZ_STUBBLE = '#a27e63'/,
    'HUD stubble is a faint skin-brown tone rather than the near-black world facial-hair palette');
  const portrait = canvasRecorder();
  drawRetroBlazkowiczFace(portrait, { health: 100, time: 1 });
  const hasCanvasPixel = (x, y, width, height, color) => portrait.calls.some((call, index) =>
    call[0] === 'fillRect' && call[1] === x && call[2] === y && call[3] === width && call[4] === height &&
    portrait.calls.slice(Math.max(0, index - 2), index).some(previous =>
      previous[0] === 'set' && previous[1] === 'fillStyle' && previous[2] === color));
  assert.ok(portrait.calls.some(call => call[0] === 'fillRect' && call[3] === 1 && call[4] === 1),
    'Canvas portrait uses sparse single-pixel stubble rather than a beard or moustache block');

  assert.match(hudSource, /getContext/ , 'the HUD portrait remains Canvas-only');
  assert.doesNotMatch(hudSource, /createElement\(['"]img['"]\)|drawImage\([^)]*blazkowicz-full-atlas/i,
    'the HUD does not insert or blit a sprite image into the portrait');
  assert.doesNotMatch(playerSource, /healed scar at the cheek|draw.*scar/i);
  assert.doesNotMatch(hudSource, /scar pixel|draw.*scar/i);
});

test('classic HUD shows spare magazines, live noise and visibility values', () => {
  const fixture = hudFixture();
  const hud = createWolfensteinHudController({ ...fixture, getSignature: () => ({ noiseLevel: 73, visibilityLevel: 42 }) });
  assert.equal(fixture.elements.retroClips.textContent, '3');
  assert.equal(fixture.elements.retroNoise.textContent, '73%');
  assert.equal(fixture.elements.retroVisibility.textContent, '42%');
  assert.equal(fixture.elements.retroNoiseFill.style.width, '73%');
  assert.equal(fixture.elements.retroVisibilityFill.style.width, '42%');
  hud.dispose();
});

test('Wolfenstein 3D portrait has distinct expressions at multiple health bands', () => {
  const canvas = canvasRecorder();
  const frames = [100, 70, 50, 20, 5, 0].map(health => {
    canvas.calls.length = 0;
    drawRetroBlazkowiczFace(canvas, { health, time: .7 });
    return canvas.calls.map(call => call.join('|')).join(';');
  });
  assert.ok(new Set(frames).size >= 5, 'normal, tense, hurt, severe, critical and dead faces visibly differ');
});


test('portrait reacts with a predator grin on weapon pickup and a distinct flinch on damage', () => {
  const canvas = canvasRecorder();
  const render = options => { canvas.calls.length = 0; drawRetroBlazkowiczFace(canvas, options); return canvas.calls.map(call => call.join('|')).join(';'); };
  const idle = render({ health: 100, time: 1 });
  const grin = render({ health: 100, time: 1, newWeapon: true });
  const hurt = render({ health: 72, time: 1, hurt: true });
  assert.notEqual(grin, idle, 'new weapon pickup changes the eyes and mouth');
  assert.notEqual(hurt, idle, 'damage produces a visible flinch');
  assert.match(grin, /4b2929|f1ddbd/, 'pickup grin paints a dark smile and teeth');
  assert.ok(grin.lastIndexOf('#f1ddbd') > grin.lastIndexOf('#75473d'), 'the teeth are painted after the normal mouth, so the grin remains visible');
});

test('retro weapon slot draws a silhouette based on weapon identity', () => {
  const pistol = canvasRecorder(80, 42), tesla = canvasRecorder(80, 42);
  drawRetroWeaponIcon(pistol, 'Luger P08');
  drawRetroWeaponIcon(tesla, 'Tesla Gun');
  assert.ok(pistol.calls.length > 18, 'the Luger uses a detailed pixel silhouette, not a few generic bars');
  assert.ok(tesla.calls.length > 25, 'the Tesla icon includes receiver, coils and muzzle details');
  assert.notDeepEqual(tesla.calls, pistol.calls, 'the Tesla coil silhouette differs from the pistol silhouette');
});

test('player restores the main-build arm anchors and crouch while retaining backpack/throw animations', async () => {
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /function drawWeaponArms\(x,y,crouched=false,facing=player\.facing\|\|1,aimAngle=getAimAngle\(\)\)/);
  assert.match(source, /Support forearm reaches the fore-end instead of ending in mid-air/);
  assert.match(source, /rotatePoint\(pistol\?rig\.supportWrist\.x:30,pistol\?rig\.supportWrist\.y:2\)/);
  const weaponSource = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(weaponSource, /Both procedural palms share their wrist coordinates with drawWeaponArms/);
  assert.match(source, /ctx\.fillRect\(x\+5,y-39,36,22\)/, 'crouch uses the older compressed silhouette');
  assert.match(source, /drawStoneThrowArm\(x,y,t\)/);
  assert.match(source, /drawBackpack\(x,y,crouched\)/);
  assert.match(source, /drawBackpack\(x,y,crouched\)/);
  assert.doesNotMatch(source, /drawHeldKnife\(x,y\)/, 'knife stays hidden outside its attack animation');
});

test('Grenadier integrated launcher arm has a mechanical terminal and no hand', () => {
  const calls = [];
  const values = {};
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key in values) return values[key];
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { values[key] = value; calls.push(['set', String(key), value]); return true; }
  });
  drawMutantModel({ type: 3, x: 100, y: 590, attackPhase: 0, runPhase: 0, walkBlend: 0 },
    { ctx, drawDynamicGroundShadow: quiet, gameClock: 0, HUNTER_VISUAL_PALETTE: {} });
  assert.equal(calls.filter(call => call[0] === 'scale').length, 0, 'Grenadier arm no longer flips a limb group');
  assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === 162 && call[2] === 513), 'right launcher-side sleeve returns to the main-build shoulder position');
  assert.ok(calls.some(call => call[0] === 'roundRect' && call[1] === 172 && call[2] === 548), 'the cannon receiver closes the mechanical forearm at the original anchor');
  assert.ok(!calls.some(call => call[0] === 'roundRect' && call[1] === 176 && call[2] === 551), 'no hand-shaped palm is added at the launcher end');
  assert.ok(calls.some(call => call[0] === 'fillRect' && call[1] === 63 && call[2] === 532), 'the left forearm retains the old integrated metal launcher casing');
  assert.equal(calls.filter(call => call[0] === 'save').length, calls.filter(call => call[0] === 'restore').length, 'canvas transforms are balanced');
});

test('stone is held during the wind-up and only becomes a moving projectile on release', () => {
  const stone = { kind: 'thrownStone', type: 'thrownStone', x: 120, y: 524, vx: 0, vy: 0, gravity: .28,
    w: 11, h: 9, angle: 0, spin: 8.5, floorY: 590, life: 3.2, damage: 0, launched: false,
    releaseDelay: .32, launchFacing: 1 };
  const game = { bullets: [stone], enemies: [], enemyBullets: [], visualFx: [], player: { x: 100, y: 590, w: 42, crouch: false, facing: 1 } };
  const system = createPlayerProjectileSystem({ game, ground: 590,
    advanceProjectile(projectile, dt) { const previous = { x: projectile.x, y: projectile.y }; projectile.x += projectile.vx * 60 * dt; projectile.y += projectile.vy * 60 * dt; projectile.life -= dt; return previous; },
    sweptRect: () => ({ x: 0, y: 0, w: 0, h: 0 }), traceWorldImpact: () => null, resolveWorldImpact: quiet,
    getRailEnemyHits: () => [], classifyEnemyHit: () => null, damageEnemy: quiet, detonatePanzerRocket: quiet,
    canRailPenetrateWorldImpact: () => false, registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: () => [], registerRailEnemyHit: quiet, addParticles: quiet, emitNoise: quiet });
  system.update(.16);
  assert.equal(stone.launched, false);
  assert.equal(stone.x, 120, 'no travel during the hand wind-up');
  system.update(.16);
  assert.equal(stone.launched, true);
  assert.equal(stone.x, 149, 'release point matches the forward hand position');
  assert.equal(stone.vx, 7);
  assert.equal(stone.vy, -6.8);
});

test('unreleased stone is hidden in the hand and flight renderer draws an irregular rock after release', async () => {
  const rendererSource = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(rendererSource, /if\(b\.launched===false\)\{ctx\.restore\(\);return;\}/);
  const calls = [];
  const values = {};
  const ctx = new Proxy({}, {
    get(_target, key) { if (key in values) return values[key]; return (...args) => calls.push([String(key), ...args]); },
    set(_target, key, value) { values[key] = value; return true; }
  });
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [], hazards: [],
    particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [], weaponIndex: 0 };
  const renderer = createWeaponRenderer({ ctx, game });
  renderer.drawProjectile({ kind: 'thrownStone', x: 10, y: 20, w: 11, h: 9, launched: false });
  assert.equal(calls.some(call => call[0] === 'fill'), false, 'held stone is represented by the throwing hand, not a second floating sprite');
  renderer.drawProjectile({ kind: 'thrownStone', x: 10, y: 20, w: 11, h: 9, launched: true, angle: .5 });
  assert.ok(calls.some(call => call[0] === 'lineTo'), 'launched projectile uses a faceted stone silhouette');
});

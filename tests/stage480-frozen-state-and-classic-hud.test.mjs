import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createWolfensteinHudController, drawRetroBlazkowiczFace, drawRetroWeaponIcon } from '../js/modules/ui/wolfenstein-retro-hud.js';

function fakeCanvas(width = 48, height = 48) {
  const calls = [];
  const context = new Proxy({}, { get: (_target, key) => {
    if (key === 'save' || key === 'restore' || key === 'clearRect' || key === 'fillRect' || key === 'strokeRect') {
      return (...args) => calls.push([key, ...args]);
    }
    if (key === 'fillStyle' || key === 'strokeStyle' || key === 'lineWidth' || key === 'lineCap') return undefined;
    return () => {};
  }, set: () => true });
  return { width, height, calls, getContext: () => context };
}

function fakeElement(id) {
  const listeners = new Map();
  return {
    id, textContent: '', hidden: false, style: {}, dataset: {}, attributes: {}, classList: {
      toggle(name, value) { this[name] = value; }
    },
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type) { listeners.delete(type); },
    setAttribute(name, value) { this.attributes[name] = value; },
    dispatch(type, event = {}) { listeners.get(type)?.(event); }
  };
}

function fixture(mode = null) {
  const ids = ['classicHud','hudModeToggle','topbar','retroScore','retroArmor','retroHealth',
    'retroHealthFill','retroAmmo','retroGrenades','retroWeaponName','retroDistance','retroSprint','retroSprintFill','retroHudModeToggle','classicHudFace','classicWeaponIcon'];
  const elements = Object.fromEntries(ids.map(id => [id, fakeElement(id)]));
  if (elements.retroAmmo) elements.retroAmmo.previousElementSibling = fakeElement('retroAmmoLabel');
  if (elements.retroClips) elements.retroClips.previousElementSibling = fakeElement('retroClipsLabel');
  elements.classicHudFace = fakeCanvas(48, 48);
  elements.classicWeaponIcon = fakeCanvas(80, 42);
  const bodyClasses = {};
  const body = { classList: { toggle(name, value) { bodyClasses[name] = value; } } };
  const documentRef = { body, getElementById: id => elements[id] || null };
  const listeners = new Map();
  const windowRef = { addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type) { listeners.delete(type); }, dispatch(type, event) { listeners.get(type)?.(event); } };
  const storage = { value: mode, getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
  const game = { distance: 23, score: 5100, gameClock: 1.4, flash: 0,
    player: { hp: 4, maxHp: 5, armor: 12, grenades: 1, floorIndex: 1, sprintEnergy: .62, exhausted: 0 },
    weaponIndex: 0, weapons: [{ name: 'Luger P08', ammo: 8 }] };
  return { elements, bodyClasses, documentRef, windowRef, storage, game };
}

test('retro portrait draws live pixel art and keeps blinking/damage variations', () => {
  const canvas = fakeCanvas();
  assert.equal(drawRetroBlazkowiczFace(canvas, { health: 100, time: 0 }), true);
  const healthyDrawCount = canvas.calls.length;
  canvas.calls.length = 0;
  assert.equal(drawRetroBlazkowiczFace(canvas, { health: 18, time: 4.18, hurt: true }), true);
  assert.ok(canvas.calls.length > 30);
  assert.notEqual(canvas.calls.length, healthyDrawCount, 'low-health blink/blood state changes portrait composition');
});

test('retro weapon slot draws a silhouette based on weapon identity', () => {
  const pistol = fakeCanvas(80, 42), tesla = fakeCanvas(80, 42);
  drawRetroWeaponIcon(pistol, 'Luger P08');
  drawRetroWeaponIcon(tesla, 'Tesla Gun');
  assert.ok(pistol.calls.length > 0);
  assert.notDeepEqual(tesla.calls, pistol.calls, 'the Tesla coil silhouette differs from the pistol silhouette');
});

test('classic HUD reflects actual game state and can switch to the previous field HUD with F2', () => {
  const f = fixture();
  const hud = createWolfensteinHudController({ ...f, windowRef: f.windowRef });
  assert.equal(hud.mode, 'classic');
  assert.equal(f.elements.classicHud.hidden, false);
  assert.equal(f.elements.retroScore.textContent, '005100');
  assert.equal(f.elements.retroArmor.textContent, '12');
  assert.equal(f.elements.retroHealth.textContent, '80%');
  assert.equal(f.elements.retroAmmo.textContent, '8');
  assert.equal(f.elements.retroGrenades.textContent, '1/2');
  assert.equal(f.elements.retroDistance.textContent, '0023 M');
  assert.equal(f.elements.retroSprint.textContent, '62%');
  assert.equal(f.elements.retroSprintFill.style.width, '62%');
  assert.equal(f.elements.retroHudModeToggle.textContent, 'FIELD');
  assert.equal(f.elements.hudModeToggle.textContent, 'HUD: WOLF 3D');
  f.elements.retroHudModeToggle.dispatch('click');
  assert.equal(hud.mode, 'field');
  assert.equal(f.elements.classicHud.hidden, true);
  assert.equal(f.bodyClasses['classic-hud-active'], false);
  assert.equal(f.elements.hudModeToggle.textContent, 'HUD: FIELD');
  assert.equal(f.storage.value, 'field');
  f.elements.hudModeToggle.dispatch('click');
  assert.equal(hud.mode, 'classic');
  f.windowRef.dispatch('keydown', { code: 'F2', repeat: false, preventDefault() { this.prevented = true; } });
  assert.equal(hud.mode, 'field');
  f.elements.hudModeToggle.dispatch('click');
  assert.equal(hud.mode, 'classic');
  hud.dispose();
});

test('retro HUD is wired into the live browser update and offers a visible toggle', async () => {
  const source = await readFile(new URL('../js/game.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(source, /createWolfensteinHudController/);
  assert.match(source, /hudController\.update\(\); wolfensteinHudController\.update\(\)/);
  assert.match(html, /id="classicHud"/);
  assert.match(html, /id="hudModeToggle"/);
  assert.match(html, /id="retroHudModeToggle"/);
  assert.match(html, /id="classicPlayerRenderToggle"/);
  assert.match(html, /id="retroSprintFill"/);
  assert.match(html, /F2/);
  assert.match(html, /rightHudStack/);
  assert.match(html, /classicHudControls[\s\S]*?retroHudModeToggle[\s\S]*?classicPlayerRenderToggle/);
  assert.doesNotMatch(html, /retroSprint[\s\S]*?retroHudModeToggle/);
  assert.match(html, /application-version" content="4\.76\.0"/);
});

test('current records interface is local history, not an online or top-ten leaderboard', async () => {
  const menu = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  assert.match(menu, /PERSONAL BESTS \/ VERIFIED RUNS/);
  assert.match(menu, /ЛИЧНЫЕ РЕКОРДЫ/);
  assert.match(menu, /ИСТОРИЯ ЗАБЕГОВ/);
  assert.doesNotMatch(menu, /ТОП[- ]?(?:5|10)|TOP\s*10|онлайн-рейтинг|online leaderboard/i);
});

test('castle keeps its historical scale while the sprite baseline is sunk into the terrain', async () => {
  const source = await readFile(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  assert.match(source, /ctx\.translate\(-worldOffset\*\.022,0\)/);
  assert.match(source, /export const STORY_CASTLE_SPRITE_SINK = 50/);
  assert.match(source, /drawCastleBackgroundLandmark\(castleX,GROUND\+STORY_CASTLE_SPRITE_SINK\*castleScale,castleScale\)/);
  assert.match(source, /function drawCastleBackgroundLandmark\(x, baseY, scale = 1\)[\s\S]*?drawCastleSideSupport\(x,scale,1\)/);
  assert.doesNotMatch(source, /drawCastle\(i\*1820\+160,GROUND-88,\.56\)/);
});

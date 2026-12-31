import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('4.76 touch layout editor is loaded through the existing composition root', async () => {
  const [game, html, pkg] = await Promise.all([
    read('../js/game.js'), read('../index.html'), read('../package.json')
  ]);
  assert.match(game, /modules\/input\/touch-layout-editor\.js/);
  assert.match(pkg, /"version": "4\.76\.0"/);
  assert.match(html, /application-version" content="4\.76\.0"/);
  assert.equal((html.match(/<script type="module"/g) || []).length, 2);
});

test('touch settings are versioned, persisted and clamped to normalized screen bounds', async () => {
  const source = await read('../js/modules/input/touch-settings-storage.js');
  assert.match(source, /wolfenstein\.touch-layout/);
  assert.match(source, /version: TOUCH_LAYOUT_VERSION/);
  assert.match(source, /saved\.version !== TOUCH_LAYOUT_VERSION/);
  assert.match(source, /clamp\(value\.x, 2, 98\)/);
  assert.match(source, /clamp\(value\.y, 5, 95\)/);
  assert.match(source, /clamp\(value\.size, 36, 180\)/);
  assert.match(source, /clamp\(value\.opacity, \.15, 1\)/);
});

test('editor supports save, reset, cancel, exit, per-control size and opacity', async () => {
  const source = await read('../js/modules/input/touch-layout-editor.js');
  for (const action of ['save', 'reset', 'cancel', 'exit']) assert.match(source, new RegExp(`data-editor="${action}"`));
  assert.match(source, /touchSize/);
  assert.match(source, /touchOpacity/);
  assert.match(source, /pointerdown/);
  assert.match(source, /setPointerCapture/);
  assert.match(source, /stopImmediatePropagation/);
});

test('mobile layout keeps safe-area HUD, top-left pause and both display-mode toggles visible', async () => {
  const css = await read('../styles.css');
  assert.match(css, /@media \(pointer:coarse\)/);
  assert.match(css, /env\(safe-area-inset-top\)/);
  assert.match(css, /data-action="pause"[\s\S]*?position:fixed/);
  assert.match(css, /#topbar \.statgroup/);
  assert.match(css, /#hudModeToggle,#playerRenderToggle/);
  assert.match(css, /orientation:landscape/);
  assert.match(css, /#orientationGate/);
  assert.match(css, /width:min\(52vw,460px\)/);
  assert.match(css, /\.mobileTouchGuide/);
});

test('touch input preserves per-pointer ownership and clears held state on cancellation and blur', async () => {
  const source = await read('../js/modules/input/touch-input.js');
  assert.match(source, /pointerActions = new Map/);
  assert.match(source, /touchPointers = new Map/);
  assert.match(source, /pointercancel/);
  assert.match(source, /lostpointercapture/);
  assert.match(source, /windowRef, 'blur', releaseAll/);
  assert.match(source, /visibilitychange/);
});

test('touch settings storage saves the new layout and resets older or future formats to safe defaults', async () => {
  const { loadTouchLayout, saveTouchLayout, TOUCH_LAYOUT_STORAGE_KEY } =
    await import('../js/modules/input/touch-settings-storage.js');
  const store = new Map();
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value)
  };
  const changed = loadTouchLayout(storage);
  changed.fire = { x: 120, y: -4, size: 220, opacity: 0 };
  assert.equal(saveTouchLayout(changed, storage), true);
  assert.equal(store.has(TOUCH_LAYOUT_STORAGE_KEY), true);
  const restored = loadTouchLayout(storage);
  assert.deepEqual(restored.fire, { x: 98, y: 5, size: 180, opacity: .15 });
  store.set(TOUCH_LAYOUT_STORAGE_KEY, JSON.stringify({ version: 1, layout: { fire: { x: 42, y: 53, size: 70, opacity: .5 } } }));
  assert.deepEqual(loadTouchLayout(storage).fire, { x: 94, y: 60, size: 52, opacity: .84 }, 'old overlapping layouts are replaced by the new landscape defaults');
  store.set(TOUCH_LAYOUT_STORAGE_KEY, JSON.stringify({ version: 999, layout: { fire: { x: 42, y: 53, size: 70, opacity: .5 } } }));
  assert.deepEqual(loadTouchLayout(storage).fire, { x: 94, y: 60, size: 52, opacity: .84 });
});

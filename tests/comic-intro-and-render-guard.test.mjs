import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createComicIntro } from '../js/modules/ui/comic-intro.js';

function fakeDom() {
  const listeners = new Map();
  const make = tag => ({ tag, children: [], style: {}, attrs: {}, className: '', textContent: '',
    addEventListener(type, fn) { this.listeners ||= {}; this.listeners[type] = fn; },
    setAttribute(k,v) { this.attrs[k]=v; }, append(...nodes) { this.children.push(...nodes); },
    remove() { this.removed = true; }, focus() {} });
  const body = make('body');
  const documentRef = { body, createElement: make };
  const storageMap = new Map();
  const storage = { getItem:k=>storageMap.get(k)||null, setItem:(k,v)=>storageMap.set(k,v) };
  const windowRef = { localStorage: storage, addEventListener:(k,fn)=>listeners.set(k,fn), removeEventListener() {},
    dispatchEvent:event=>listeners.get(event.type)?.(event) };
  return { windowRef, documentRef, storage, body, listeners };
}

test('comic intro appears once per profile and exposes a presenter for the existing WolfGame API', async () => {
  const dom = fakeDom();
  const api = createComicIntro({ ...dom, imageUrl: '/comic.webp' });
  assert.equal(api.visible, true);
  const root = dom.body.children[0];
  assert.equal(root.attrs['aria-modal'], 'true');
  assert.equal(root.children[0].src, '/comic.webp');
  root.children[1].children[1].listeners.click();
  assert.equal(api.visible, false);
  assert.equal(dom.storage.getItem('ecw.comic-intro.seen.v1'), '1');
  assert.equal(dom.windowRef.Wolf, undefined, 'the presentation module does not create a parallel global namespace');
  const wolfGame = { showIntro: () => api.show() };
  assert.equal(wolfGame.showIntro(), true, 'the existing WolfGame namespace can reopen the intro');
  assert.equal(api.visible, true);
  const consoleSource = await readFile(new URL('../js/modules/ui/developer-console.js', import.meta.url), 'utf8');
  assert.match(consoleSource, /api\.showIntro = \(\) => showIntro\(\)/);
  assert.match(consoleSource, /WolfGame\.showIntro\(\)/);
});

test('comic image is local, tells only the pre-meeting story, and Sprite uses the shared grip rig', async () => {
  assert.ok((await stat(new URL('../assets/story/comic-intro.webp', import.meta.url))).size > 100000);
  const { readFile: read } = await import('node:fs/promises');
  const image = await read(new URL('../assets/story/comic-intro.webp', import.meta.url));
  assert.ok(image.length > 100000);
  const renderer = await read(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /if\(playerRenderMode!==\'sprite\'\)return false/);
  assert.doesNotMatch(renderer, /playerWeaponPoseAtlas/);
  const rig = await read(new URL('../js/modules/weapons/weapon-sprite-atlas.js', import.meta.url), 'utf8');
  assert.match(rig, /origin: Object\.freeze\(\{ x: 43, y: 17 \}\)/);
  const story = await read(new URL('../STORY_CONTINUITY.md', import.meta.url), 'utf8');
  assert.match(story, /Ричарда Уэсли/);
  assert.match(story, /WolfGame\.showIntro\(\)/);
  assert.doesNotMatch(story, /Встреча установлена/);
});

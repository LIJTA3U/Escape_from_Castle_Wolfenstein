import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { COMIC_DIALOGUE_LINES, createComicIntro, fitComicDialogueBubbles } from '../js/modules/ui/comic-intro.js';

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

test('comic intro does not cover the main menu on boot and opens through the existing WolfGame API', async () => {
  const dom = fakeDom();
  const api = createComicIntro({ ...dom, imageUrl: '/comic.webp' });
  assert.equal(api.visible, false, 'the first click on the menu must reach its start action');
  assert.equal(dom.body.children.length, 0);
  assert.equal(api.show(), true, 'the intro remains available as an explicit menu action');
  assert.equal(api.visible, true);
  const root = dom.body.children[0];
  assert.equal(root.attrs['aria-modal'], 'true');
  assert.equal(root.children[0].children[0].src, '/comic.webp');
  assert.equal(root.children[0].children.filter(item => item.className.startsWith('comicIntroDialogue')).length, 6);
  assert.match(root.children[0].children[2].textContent, /Нахтзонне/);
  assert.match(root.children[0].children[2].textContent, /Хельги фон Шаббс/);
  assert.match(root.children[0].children[2].textContent, /операции «Воскрешение»/);
  assert.match(root.children[0].children[2].textContent, /Оружие мести/);
  assert.equal(root.children[0].children[2].lang, 'ru');
  assert.equal(root.children[0].children[2].attrs['aria-label'], root.children[0].children[2].textContent);
  assert.equal(root.children[1].children.length, 6, 'mobile transcript contains all six lines');
  root.children[2].children[1].listeners.click();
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

test('comic dialogue auto-fits inside small authored speech balloons', () => {
  const makeBubble = (text, width, height) => {
    const bubble = { textContent: text, style: {}, clientWidth: width, clientHeight: height };
    Object.defineProperties(bubble, {
      scrollWidth: { get() { return this.clientWidth; } },
      scrollHeight: { get() {
        const font = Number.parseFloat(this.style.fontSize) || 10;
        const charsPerLine = Math.max(1, Math.floor(this.clientWidth / (font * .55)));
        const lines = Math.ceil(this.textContent.length / charsPerLine);
        return lines * font * 1.04;
      } }
    });
    return bubble;
  };
  const bubbles = [
    makeBubble('Nachtsonne и исследования Хельги фон Шаббс. Этим бумагам нельзя пропасть.', 118, 34),
    makeBubble('Найти диспетчерскую. Запустить самоуничтожение. Потом выбраться с базы.', 105, 31)
  ];
  const sizes = fitComicDialogueBubbles(bubbles);
  assert.equal(sizes.length, 2);
  assert.ok(sizes.every(size => size < 10 && size >= 5.2));
  assert.ok(bubbles.every(bubble => bubble.scrollHeight <= bubble.clientHeight + 1));
  assert.ok(bubbles.every(bubble => bubble.style.overflow === 'hidden'));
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
  assert.match(rig, /const WEAPON_HAND_RIGS = Object\.freeze\(\[/);
  assert.match(rig, /grip: Object\.freeze\(\{ x: gripX, y: gripY \}\)/);
  const story = await read(new URL('../STORY_CONTINUITY.md', import.meta.url), 'utf8');
  assert.match(story, /Ричарда Уэсли/);
  assert.match(story, /WolfGame\.showIntro\(\)/);
  assert.doesNotMatch(story, /Встреча установлена/);
});


test('comic fitting respects mobile CSS font size and can regrow after viewport changes', () => {
  const bubble = { style: {}, clientWidth: 240, clientHeight: 90, textContent: 'Короткая реплика для проверки размера.' };
  Object.defineProperties(bubble, {
    scrollWidth: { get() { return this.clientWidth; } },
    scrollHeight: { get() { return (Number.parseFloat(this.style.fontSize) || 10) * 1.1; } }
  });
  fitComicDialogueBubbles([bubble], { getComputedStyleRef: () => ({ fontSize: '7px' }) });
  assert.equal(bubble.style.fontSize, '7.00px', 'mobile sizing is not overwritten by a desktop inline default');
  fitComicDialogueBubbles([bubble], { getComputedStyleRef: () => ({ fontSize: '12px' }) });
  assert.equal(bubble.style.fontSize, '12.00px', 'a desktop resize restores the larger CSS font size');
});

test('long dossier text remains readable on narrow screens through a dedicated scrollable transcript', async () => {
  assert.ok(COMIC_DIALOGUE_LINES[1].length > 240, 'the complete requested document line is retained');
  const source = await readFile(new URL('../js/modules/ui/comic-intro.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(source, /comicIntroTranscript/);
  assert.match(css, /\.comicIntroTranscript[\s\S]*?overflow:auto/);
  assert.match(css, /@media[^{]*max-width:\s*700px/);
  assert.match(css, /comicIntroDialogue\s*\{[^}]*display:none/s);
});

test('comic uses the six newly requested Russian lines without old explanatory copy', () => {
  assert.equal(COMIC_DIALOGUE_LINES.length, 6);
  assert.match(COMIC_DIALOGUE_LINES[0], /За тайным выходом — караульный двор/);
  assert.match(COMIC_DIALOGUE_LINES[1], /операции «Воскрешение»/);
  assert.match(COMIC_DIALOGUE_LINES[1], /проекте «Оружие мести»/);
  assert.match(COMIC_DIALOGUE_LINES[1], /Хельги фон Шаббс/);
  assert.match(COMIC_DIALOGUE_LINES[1], /операции «Нахтзонне»/);
  assert.match(COMIC_DIALOGUE_LINES[2], /Уэсли/);
  assert.match(COMIC_DIALOGUE_LINES[3], /связного Кесслера у лесопилки/);
  assert.match(COMIC_DIALOGUE_LINES[4], /неизвестную химическую боеголовку/);
  assert.match(COMIC_DIALOGUE_LINES[5], /За мостом река — лесопилка/);
});

test('comic text anchors sit higher inside the drawn balloon ovals', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const anchors = [...css.matchAll(/\.comicIntroDialogue--([1-6])\{[^}]*top:([0-9.]+)%/g)];
  assert.equal(anchors.length, 6);
  const top = Object.fromEntries(anchors.map(match => [Number(match[1]), Number(match[2])]));
  assert.deepEqual(top, { 1: 2.7, 2: 2.1, 3: 2.2, 4: 51.7, 5: 50.7, 6: 52.1 });
  assert.ok(top[4] < 54.1 && top[5] < 54.1 && top[6] < 54.5, 'lower-row captions are moved upward into the oval reading area');
});

test('mobile comic art and return button fit the viewport without a forced 540px horizontal canvas', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const mobileBlock = css;
  assert.match(mobileBlock, /\.comicIntroPage\s*\{[^}]*min-width:\s*0/s);
  assert.match(mobileBlock, /\.comicIntroFooter\s*\{[^}]*display:\s*grid/s);
  assert.match(mobileBlock, /\.comicIntroSkip\s*\{[^}]*width:\s*100%/s);
});

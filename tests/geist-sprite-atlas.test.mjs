import test from 'node:test';
import assert from 'node:assert/strict';
import { GEIST_SPRITE_LAYOUT, createGeistSpriteAtlas, selectGeistSpriteFrame } from '../js/modules/enemies/geist-sprite-atlas.js';

function makeImageDocument() {
  const image = { src: '', onload: null, onerror: null };
  return { image, documentRef: { createElement: tag => tag === 'img' ? image : null } };
}

test('Geist atlas declares the authored 5x4, 20-frame animation sheet', () => {
  assert.equal(GEIST_SPRITE_LAYOUT.columns, 5);
  assert.equal(GEIST_SPRITE_LAYOUT.rows, 4);
  assert.equal(GEIST_SPRITE_LAYOUT.frameWidth, 128);
  assert.equal(GEIST_SPRITE_LAYOUT.frameHeight, 112);
  assert.equal(GEIST_SPRITE_LAYOUT.frameCount, 20);
  assert.deepEqual(GEIST_SPRITE_LAYOUT.animations.disappear.indices, [15, 16, 17]);
  assert.deepEqual(GEIST_SPRITE_LAYOUT.animations.reappear.indices, [18, 19]);
});

test('Geist state resolver selects distinct frames for idle, movement, wind-up, attack and blink states', () => {
  assert.equal(selectGeistSpriteFrame({}, 0).animation, 'idle');
  assert.equal(selectGeistSpriteFrame({ walkBlend: .8 }, .5).animation, 'move');
  assert.equal(selectGeistSpriteFrame({ aim: .3 }, 0).index, 10);
  assert.equal(selectGeistSpriteFrame({ diving: true }, 0).index, 11);
  assert.equal(selectGeistSpriteFrame({ hit: 1 }, .1).animation, 'damage');
  assert.equal(selectGeistSpriteFrame({ dead: true }, 0).index, 14);
  assert.equal(selectGeistSpriteFrame({ geistBlinkState: 'vanish', geistBlinkTimer: .2 }, 0).index, 15);
  assert.equal(selectGeistSpriteFrame({ geistBlinkState: 'appear', geistBlinkTimer: .02 }, 0).index, 18);
  assert.equal(selectGeistSpriteFrame({ geistBlinkState: 'telegraph' }, 0).index, 17);
});

test('Geist atlas loads asynchronously and draws only after the local PNG is ready', () => {
  const { image, documentRef } = makeImageDocument();
  const atlas = createGeistSpriteAtlas({ documentRef, src: 'geist-atlas.png', consoleRef: { warn() {} } });
  const calls = [];
  const ctx = { drawImage: (...args) => calls.push(args) };
  const frame = selectGeistSpriteFrame({}, 0);
  assert.equal(atlas.ready, false);
  assert.equal(atlas.draw(ctx, frame, 1, 2, 48, 54), false);
  image.onload();
  assert.equal(atlas.ready, true);
  assert.equal(atlas.draw(ctx, frame, 1, 2, 48, 54), true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(1), [0, 0, 128, 112, 1, 2, 48, 54]);
});

test('checked-in Geist PNG is a 640x448 RGBA atlas', async () => {
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(new URL('../assets/sprites/geist/geist-atlas.png', import.meta.url));
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16), 640);
  assert.equal(bytes.readUInt32BE(20), 448);
});

test('enemy render integration prefers the new atlas while retaining the existing geometric fallback', async () => {
  const { readFile } = await import('node:fs/promises');
  const renderer = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-beasts.js', import.meta.url), 'utf8');
  const owner = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /if \(geistSpriteAtlas\?\.ready\)/);
  assert.match(renderer, /selectGeistSpriteFrame\(e, gameClock\)/);
  assert.match(renderer, /if \(e\.geistBlinkState === 'vanish'\) return/,
    'procedural Geist remains a graceful fallback when the image atlas cannot load');
  assert.match(owner, /createGeistSpriteAtlas/);
});

test('confirmed Geist kill uses the existing enemy reward callback and one persistent progression action', async () => {
  const { readFile } = await import('node:fs/promises');
  const combat = await readFile(new URL('../js/modules/combat/combat-system-graph.js', import.meta.url), 'utf8');
  const progression = await readFile(new URL('../js/modules/progression/progression-system.js', import.meta.url), 'utf8');
  assert.match(combat, /enemy\.type === 10\) trackAchievement\('geist_kill'\)/);
  assert.match(progression, /id: 'geist_hunter'.*action: 'geist_kill'/);
});

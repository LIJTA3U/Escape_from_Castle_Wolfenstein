import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCastleSpriteRenderer, getCastleSpriteVariant, CASTLE_SPRITE_SIZE } from '../js/modules/world/castle-sprite-renderer.js';
import { getStoryCastlePresentation } from '../js/modules/world/world-renderer-systems.js';
import { getStoryEnvironmentBlend } from '../js/modules/story/story-environment-progression.js';
import { createStoryEnvironmentAudioDirector } from '../js/modules/audio/story-environment-audio-director.js';
import { createCinematicDirector } from '../js/modules/story/cinematic-director.js';

function makeContext() {
  return { imageSmoothingEnabled: true, draws: [], fills: [], fillStyle: '', save() {}, restore() {},
    fillRect(...args) { this.fills.push({ style: this.fillStyle, args }); },
    drawImage(...args) { this.draws.push(args); } };
}

test('castle sprite remains exclusive to Sprite mode and uses the shared ground-baseline anchor', () => {
  let mode = 'canvas';
  const ctx = makeContext();
  const image = { complete: true, naturalWidth: 832, naturalHeight: 584 };
  let source = '';
  const renderer = createCastleSpriteRenderer({ ctx, getRenderMode: () => mode,
    imageFactory: () => ({ ...image, set src(value) { source = value; }, get src() { return source; } }) });
  assert.equal(renderer.draw(160, 590, 1.08), false, 'Canvas mode leaves the procedural renderer untouched');
  assert.equal(ctx.draws.length, 0);
  mode = 'sprite';
  assert.equal(renderer.draw(160, 590, 1.08), true);
  assert.equal(ctx.draws.length, 1);
  const [, x, y, width, height] = ctx.draws[0];
  assert.equal(x, 160);
  assert.equal(y + height, 590);
  assert.equal(width, 832 * 1.08);
  assert.equal(height, 584 * 1.08);
  assert.equal(ctx.fills.length, 3, 'a shallow stone-and-earth footing fills the transparent gaps under the castle');
  assert.equal(ctx.fills[0].args[2], (832 - 84) * 1.08, 'the ground footing uses the scaled sprite width');
  assert.ok(Math.abs(ctx.fills[0].args[1] + ctx.fills[0].args[3] - 590 - 4.32) < 1e-9, 'the earth footing seats under the sprite baseline');
  assert.equal(ctx.imageSmoothingEnabled, true, 'the renderer restores the previous smoothing setting');
  assert.match(source, /castle-detailed\.png/);
  assert.deepEqual(CASTLE_SPRITE_SIZE, { width: 832, height: 584, baselineY: 584 });
  assert.equal(getCastleSpriteVariant(.67), 'distant');
  assert.equal(getCastleSpriteVariant(.68), 'detailed');
  renderer.dispose();
});

test('distant castle fallback uses a separate authored lower-detail image', () => {
  const ctx = makeContext();
  let selected = '';
  const renderer = createCastleSpriteRenderer({ ctx, getRenderMode: () => 'sprite',
    imageFactory: variant => { selected = variant; return { complete: true, naturalWidth: 832, naturalHeight: 584 }; } });
  assert.equal(renderer.draw(160, 590, .5), true);
  assert.equal(selected, 'distant');
});

test('Story Mode castle shares the Endless first-castle x and baseline', () => {
  for (const distance of [0, 3000, 9000, 15000]) {
    const castle = getStoryCastlePresentation(distance, 590);
    assert.equal(castle.x, 160);
    assert.equal(castle.y, 590);
    assert.ok(castle.scale > 0);
  }
});

test('continuous location weights remain normalized while terrain and zones blend', () => {
  for (let distance = 0; distance <= 11500; distance += 125) {
    const blend = getStoryEnvironmentBlend(distance, { riverCrossed: true, riverCrossedDistance: 7700 });
    const total = blend.castle + blend.perimeter + blend.river + blend.sawmill;
    assert.ok(Math.abs(total - 1) < 1e-9);
    for (const key of ['castle', 'perimeter', 'river', 'sawmill']) assert.ok(blend[key] >= 0 && blend[key] <= 1);
  }
  const mid = getStoryEnvironmentBlend(5200, null);
  assert.ok(mid.castle > 0 && mid.perimeter > 0, 'the transition begins before the next scene fully replaces the previous one');
  const river = getStoryEnvironmentBlend(7200, null);
  assert.ok(river.perimeter > 0 && river.river > 0);
  const sawmill = getStoryEnvironmentBlend(8200, { riverCrossed: true, riverCrossedDistance: 7700 });
  assert.ok(sawmill.river > 0 && sawmill.sawmill > 0);
});

test('ambient cues follow the Story location blend but stay silent in Endless and paused states', () => {
  const calls = [];
  const game = { mode: 'endless', state: 'playing', distance: 0 };
  const director = createStoryEnvironmentAudioDirector({ game, random: () => .9,
    playCastle: (...args) => calls.push(['castle', ...args]), playPerimeter: (...args) => calls.push(['perimeter', ...args]),
    playRiver: (...args) => calls.push(['river', ...args]), playSawmill: (...args) => calls.push(['sawmill', ...args]) });
  director.update(10);
  assert.equal(calls.length, 0);
  game.mode = 'story'; game.state = 'paused'; director.update(10);
  assert.equal(calls.length, 0);
  game.state = 'playing'; director.update(10);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'castle');
});

test('cinematic director restores camera, actor animation, sound mix and de-duplicates cues', () => {
  const game = { gameClock: 4, player: { x: 100, w: 42 } };
  const kessler = { x: 360, w: 62 };
  const mixes = [];
  const cues = [];
  const director = createCinematicDirector({ game, width: 1280, getActors: () => ({ kessler }),
    setSceneMix: mix => mixes.push(mix), playAudioCue: (cue, context) => cues.push([cue, context.stepKey]) });
  assert.equal(director.begin({ initialZoom: 1.02, initialMix: .8 }), true);
  assert.equal(director.applyShot({ focus: 'kessler', zoom: 1.12, animation: 'talking', mix: .7, cue: 'reveal', cueKey: 'reveal' }), true);
  assert.equal(kessler.animationState, 'talking');
  assert.equal(kessler.lookAtPlayer, true);
  assert.equal(cues.length, 1);
  director.applyShot({ focus: 'kessler', zoom: 1.12, animation: 'talking', mix: .7, cue: 'reveal', cueKey: 'reveal' });
  assert.equal(cues.length, 1);
  const snapshot = director.snapshot();
  assert.equal(snapshot.active, true);
  assert.equal(director.end(), true);
  assert.equal(game.storyCinematicActive, false);
  const reloadedGame = { gameClock: 5, player: { x: 100, w: 42 } };
  const reloaded = createCinematicDirector({ game: reloadedGame, width: 1280, getActors: () => ({ kessler }), setSceneMix: mix => mixes.push(mix) });
  assert.equal(reloaded.restore(snapshot), true);
  assert.equal(reloaded.active, true);
  assert.equal(reloadedGame.cinematicCamera.zoom, snapshot.camera.zoom);
  assert.equal(reloaded.end(), true);
});


test('both castle PNG LODs are transparent full-castle sprites with one matching baseline canvas', async () => {
  const [detail, distant] = await Promise.all([
    readFile(new URL('../assets/sprites/castle/castle-detailed.png', import.meta.url)),
    readFile(new URL('../assets/sprites/castle/castle-distant.png', import.meta.url))
  ]);
  for (const [name, bytes] of [['detailed', detail], ['distant', distant]]) {
    assert.equal(bytes.subarray(0,8).toString('hex'), '89504e470d0a1a0a', `${name} file is a PNG`);
    assert.equal(bytes.readUInt32BE(16), 832);
    assert.equal(bytes.readUInt32BE(20), 584);
    assert.equal(bytes[25], 6, `${name} is RGBA and preserves transparent pixels`);
  }
  assert.notDeepEqual(detail, distant, 'distant silhouette is a separate simplified asset');
});

test('the world render toggle feeds the castle LOD renderer while procedural Canvas art remains intact', async () => {
  const [world, game] = await Promise.all([
    readFile(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8'),
    readFile(new URL('../js/game.js', import.meta.url), 'utf8')
  ]);
  assert.match(game, /getWorldRenderMode:\s*\(\)\s*=>\s*renderRuntime\.player\.getRenderMode\(\)/);
  assert.match(world, /if\s*\(!castleSprites\.draw\(x,\s*baseY,\s*scale\)\)\s*drawCastle\(x,\s*baseY,\s*scale\)/);
  const drawCastleStart = world.indexOf('function drawCastle(');
  const spriteWrapper = world.indexOf('const drawCastleLandmark', world.indexOf('createWorldRendererSystems'));
  assert.ok(drawCastleStart > 0 && spriteWrapper > 0 && spriteWrapper < drawCastleStart);
  assert.match(world.slice(drawCastleStart, world.indexOf('\n}', drawCastleStart)),
    /ctx\.save\(\);ctx\.translate\(x,baseY\);ctx\.scale\(scale,scale\)/,
    'the existing procedural castle drawing routine remains as the Canvas renderer');
});

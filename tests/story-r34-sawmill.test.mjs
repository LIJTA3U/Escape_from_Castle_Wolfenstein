import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CAMPAIGN_SAVE_VERSION, DEFAULT_CAMPAIGN_SAVE, createCampaignSaveSystem } from '../js/modules/story/campaign-save.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { createStorySawmillSystem } from '../js/modules/story/story-sawmill-system.js';
import { KESSLER_BLOCKOUT_SPRITE_LAYOUT, selectKesslerBlockoutFrame } from '../js/modules/story/kessler-sprite-atlas.js';

function memoryStorage(initial = null) {
  return { value: initial, getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
}
function makeDirector(campaignSave, onCheckpointActivated = () => ({ version: 1, player: {}, arrays: {}, scalars: {} })) {
  return createStoryChapterDirector({ campaignSave, onCheckpointActivated });
}
function hit(a, b) { return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
function progressedStory(director) {
  director.updateDistance(6000, 'story');
  director.dispatch('rocket-control-reached');
  director.dispatch('rocket-self-destruct-armed');
  director.dispatch('rocket-system-destroyed');
  director.dispatch('outer-compound-entered', { physical: true });
  director.dispatch('evacuation-route-selected', { routeId: 'north-wall' });
  director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall' });
  director.dispatch('river-approach-reached', { physical: true, distance: 7100 });
  director.dispatch('bridge-motor-activated', { physical: true, panelAccessible: true });
  director.dispatch('bridge-progress', { progress: 1 });
  director.dispatch('river-crossed', { physical: true, route: 'bridge', distance: 8200 });
  assert.equal(director.getSnapshot().escape.riverCrossedDistance, 8200);
}
function createHarness({ mode = 'story', onStartKesslerScene = () => false } = {}) {
  const storage = memoryStorage();
  const campaignSave = createCampaignSaveSystem({ storage });
  const director = makeDirector(campaignSave);
  progressedStory(director);
  director.updateDistance(8500, mode);
  const game = {
    mode, distance: 8500, gameClock: 0,
    player: { x: 210, y: 590, w: 42, h: 70, floorIndex: 0, onGround: true },
    obstacles: [], covers: [], buildings: [], enemies: [], pickups: [], hazards: [], drops: []
  };
  const sounds = [];
  const notices = [];
  const system = createStorySawmillSystem({ game, storyRuntime: {
    getCampaignSave: () => campaignSave.getState(),
    debug: {
      getSnapshot: () => director.getSnapshot(),
      dispatch: (name, payload) => director.dispatch(name, payload),
      activateCheckpoint: (id, context) => director.activateCheckpoint(id, context)
    }
  }, width: 1280, ground: 590,
  getPlayerBox: () => ({ x: game.player.x, y: game.player.y - 60, w: game.player.w, h: 70 }),
  rectHit: hit, setNotice: (...args) => notices.push(args),
  playWoodSound: gain => sounds.push(['wood', gain]), playMechanismSound: gain => sounds.push(['mechanism', gain]),
  onStartKesslerScene, documentRef: null });
  return { game, storage, campaignSave, director, system, sounds, notices };
}

test('R35 regression: R34 campaign save v3 compatibility remains intact with v5 schema', () => {
  for (const version of [1, 2]) {
    const legacy = structuredClone(DEFAULT_CAMPAIGN_SAVE);
    legacy.version = version;
    legacy.phase = 'riverCrossed';
    legacy.checkpointId = 'river-opposite-bank';
    legacy.main.rocketDestroyed = true;
    legacy.optional.radioCentreDestroyed = true;
    legacy.escape.riverCrossed = true;
    legacy.completedObjectives = ['stop-v2-launch', 'cross-river'];
    legacy.destroyedObjectIds = ['totenkopf-rocket-system'];
    legacy.encounterFlags = ['totenkopf-complex', 'sawmill-approach'];
    if (version === 1) delete legacy.bridgeProgress;
    const storage = memoryStorage(JSON.stringify(legacy));
    const migrated = createCampaignSaveSystem({ storage }).getState();
    assert.equal(CAMPAIGN_SAVE_VERSION, 5);
    assert.equal(migrated.version, 5);
    assert.equal(migrated.main.rocketLaunchPrevented, true);
    assert.equal(migrated.optional.radioCentreDestroyed, true);
    assert.deepEqual(migrated.completedObjectives, ['stop-v2-launch', 'cross-river']);
    assert.deepEqual(migrated.destroyedObjectIds, ['totenkopf-rocket-system']);
    assert.deepEqual(migrated.encounterFlags, ['totenkopf-complex', 'sawmill-approach']);
    assert.equal(migrated.escape.riverCrossed, true);
    assert.deepEqual(migrated.sawmill, {
      approachReached: false, encounterSpawned: false, kesslerSpawned: false,
      kesslerEncounterAvailable: false, kesslerSceneReady: false
    });
    assert.equal(JSON.parse(storage.value).version, 5);
  }
});

test('distance 8500 m only locates Story sawmill encounter; Endless and pre-crossing remain locked', () => {
  const endless = createHarness({ mode: 'endless' });
  assert.equal(endless.director.getSnapshot().phase, 'riverCrossed');
  assert.deepEqual(endless.director.updateDistance(8500, 'endless'), []);
  endless.system.update(0);
  assert.equal(endless.game.obstacles.length, 0);

  const story = createHarness();
  assert.equal(story.director.getSnapshot().phase, 'riverCrossed');
  assert.ok(story.director.getSnapshot().encounterFlags.includes('sawmill-approach'));
  assert.equal(story.director.getSnapshot().sawmill.approachReached, false);
  story.system.update(0);
  assert.ok(story.game.obstacles.some(item => item.id === 'chapter1-sawmill-main-workshop'));
  assert.equal(story.game.obstacles.some(item => item.id === 'chapter1-kessler-ludwig'), false,
    'Kessler stays hidden until the player physically reaches the yard');
  assert.equal(story.director.getSnapshot().phase, 'riverCrossed');
});

test('Story sawmill debug hook creates the authored workshop and optional Kessler in one deterministic call', () => {
  const { game, system } = createHarness();
  const spawned = system.debugSpawn({ includeKessler: true });
  assert.equal(spawned.workshop.type, 'story_sawmill_workshop');
  assert.equal(spawned.workshop.w, 940);
  assert.equal(spawned.kessler.storyNpcId, 'ludwig-kessler');
  assert.ok(game.obstacles.includes(spawned.workshop));
  assert.ok(game.obstacles.includes(spawned.kessler));
});

test('Kessler encounter automatically starts when the player enters the ground-floor meeting radius', () => {
  const starts = [];
  const { game, director, system } = createHarness({ onStartKesslerScene: () => { starts.push('started'); return true; } });
  system.update(0);
  const trigger = game.obstacles.find(item => item.id === 'chapter1-sawmill-zone-trigger');
  game.player.x = trigger.x;
  system.update(0);
  const npc = system.getKessler();
  assert.ok(npc);
  assert.equal(director.getSnapshot().phase, 'sawmillApproach');
  game.player.x = npc.x - 100;
  game.player.y = 590;
  game.player.floorIndex = 0;
  system.update(.25);
  assert.deepEqual(starts, ['started']);
  assert.equal(director.getSnapshot().sawmill.kesslerEncounterAvailable, true);
});

test('sawmill yard entry is physical; NPC spawns once, is floor-anchored and persists in checkpoint snapshot', () => {
  let captured = null;
  const storage = memoryStorage();
  const save = createCampaignSaveSystem({ storage });
  const director = createStoryChapterDirector({ campaignSave: save, onCheckpointActivated: () => captured });
  progressedStory(director); director.updateDistance(8500, 'story');
  const game = { mode: 'story', distance: 8500, player: { x: 210, y: 590, w: 42, h: 70, floorIndex: 0 }, obstacles: [], covers: [] };
  const system = createStorySawmillSystem({ game, storyRuntime: {
    getCampaignSave: () => save.getState(),
    debug: {
      getSnapshot: () => director.getSnapshot(), dispatch: (name,payload) => director.dispatch(name,payload),
      activateCheckpoint: (id,context) => {
        captured = { version: 1, arrays: { obstacles: structuredClone(game.obstacles), covers: structuredClone(game.covers) }, scalars: {} };
        return director.activateCheckpoint(id,context);
      }
    }
  }, width: 1280, ground: 590, getPlayerBox: () => ({x:game.player.x,y:game.player.y-60,w:42,h:70}), rectHit: hit, documentRef: null });
  system.update(0);
  assert.equal(director.getSnapshot().phase, 'riverCrossed');
  assert.equal(director.dispatch('sawmill-zone-reached'), false);
  const trigger = game.obstacles.find(item => item.id === 'chapter1-sawmill-zone-trigger');
  game.player.x = trigger.x; system.update(0);
  assert.equal(director.getSnapshot().phase, 'sawmillApproach');
  const npc = game.obstacles.find(item => item.id === 'chapter1-kessler-ludwig');
  assert.ok(npc);
  assert.equal(npc.storyNpcId, 'ludwig-kessler');
  assert.equal(npc.floorIndex, 0);
  assert.equal(npc.floorAnchorY, 590);
  const workshop = game.obstacles.find(item => item.id === 'chapter1-sawmill-main-workshop');
  const bandsaw = game.obstacles.find(item => item.id === 'chapter1-sawmill-bandsaw');
  assert.ok(workshop.w >= 900 && workshop.h >= 440, 'the sawmill is a substantially larger workshop');
  const bayLeft = workshop.x + workshop.w * .39;
  const bayRight = workshop.x + workshop.w * .73;
  assert.ok(npc.x >= bayLeft && npc.x + npc.w <= bayRight,
    'Kessler stands inside the open central loading bay');
  assert.ok(npc.x + npc.w < bandsaw.x, 'Kessler stands clear of the relocated bandsaw machinery');
  assert.equal(npc.y + npc.h, 590);
  assert.equal(director.getSnapshot().sawmill.kesslerSpawned, true);
  assert.equal(director.getSnapshot().checkpointId, 'sawmill-arrival');
  assert.ok(captured.arrays.obstacles.some(item => item.id === 'chapter1-kessler-ludwig'));
  system.update(0);
  assert.equal(game.obstacles.filter(item => item.id === 'chapter1-kessler-ludwig').length, 1);
});

test('E only marks Kessler scene ready in range and on the correct floor; it never completes Chapter 1', () => {
  const { game, director, system } = createHarness();
  system.update(0);
  const trigger = game.obstacles.find(item => item.id === 'chapter1-sawmill-zone-trigger');
  game.player.x = trigger.x; system.update(0);
  const npc = system.getKessler();
  assert.ok(npc);
  game.player.x = npc.x + 450;
  assert.equal(system.handleInteract(), false, 'out of range is not consumed as an NPC interaction');
  game.player.x = npc.x + 4; game.player.floorIndex = 1;
  assert.equal(system.handleInteract(), false, 'upper floors cannot interact with ground-floor NPC');
  game.player.floorIndex = 0;
  assert.equal(system.handleInteract(), true);
  assert.equal(director.getSnapshot().sawmill.kesslerEncounterAvailable, true);
  assert.equal(director.getSnapshot().sawmill.kesslerSceneReady, true);
  assert.equal(director.getSnapshot().ending.kesslerSceneStarted, false);
  assert.equal(director.getSnapshot().ending.kesslerScenePlayed, false);
  assert.equal(director.getSnapshot().ending.chapterComplete, false);
  assert.equal(director.dispatch('kessler-encounter-available', {
    physical: true, npcPresent: true, actorId: 'ludwig-kessler'
  }), false, 'duplicate readiness events are idempotent');
  assert.equal(director.getSnapshot().ending.chapterComplete, false);
});

test('Kessler blockout atlas defines six consistent, in-bounds animation cycles with one floor pivot', () => {
  const layout = KESSLER_BLOCKOUT_SPRITE_LAYOUT;
  assert.equal(layout.columns * layout.frameWidth, 384);
  assert.equal(layout.rows * layout.frameHeight, 864);
  assert.equal(layout.frameCount, 24);
  assert.equal(layout.groundAnchorY, 138);
  assert.equal(layout.pivotX, 48);
  assert.deepEqual(Object.keys(layout.animations), ['idle', 'talking', 'walking', 'turning', 'gesturing', 'alert']);
  for (const [name, animation] of Object.entries(layout.animations)) {
    assert.equal(animation.indices.length, 4, `${name} needs a complete four-frame cycle`);
    for (const index of animation.indices) assert.ok(index >= 0 && index < layout.frameCount);
    const selected = selectKesslerBlockoutFrame({ animationState: name }, .7);
    assert.equal(selected.animation, name);
    assert.equal(selected.sw, 96);
    assert.equal(selected.sh, 144);
    assert.equal(selected.groundAnchorY, 138);
    assert.ok(selected.sx + selected.sw <= 384);
    assert.ok(selected.sy + selected.sh <= 864);
  }
});


test('Kessler readiness and the single NPC actor survive CampaignSave reload without duplication', () => {
  const { game, storage, director, system } = createHarness();
  system.update(0);
  const trigger = game.obstacles.find(item => item.id === 'chapter1-sawmill-zone-trigger');
  game.player.x = trigger.x; system.update(0);
  const actor = system.getKessler();
  game.player.x = actor.x + 4;
  assert.equal(system.handleInteract(), true);
  assert.equal(director.getSnapshot().sawmill.kesslerSceneReady, true);

  const reloadedSave = createCampaignSaveSystem({ storage });
  const reloadedDirector = makeDirector(reloadedSave);
  const restoredGame = {
    mode: 'story', distance: 8550, gameClock: 3,
    player: { x: actor.x + 4, y: 590, w: 42, h: 70, floorIndex: 0, onGround: true },
    obstacles: structuredClone(game.obstacles), covers: structuredClone(game.covers),
    buildings: [], enemies: [], pickups: [], hazards: [], drops: []
  };
  const restoredSystem = createStorySawmillSystem({ game: restoredGame, storyRuntime: {
    getCampaignSave: () => reloadedSave.getState(),
    debug: {
      getSnapshot: () => reloadedDirector.getSnapshot(),
      dispatch: (name, payload) => reloadedDirector.dispatch(name, payload),
      activateCheckpoint: (id, context) => reloadedDirector.activateCheckpoint(id, context)
    }
  }, documentRef: null, setNotice: () => {} });
  assert.equal(restoredSystem.adoptRestoredWorld(), true);
  restoredSystem.update(0);
  assert.equal(restoredSystem.getKessler()?.id, 'chapter1-kessler-ludwig');
  assert.equal(restoredSystem.getKessler()?.x, actor.x);
  assert.equal(restoredGame.obstacles.filter(item => item.id === 'chapter1-kessler-ludwig').length, 1);
  assert.equal(reloadedDirector.getSnapshot().sawmill.kesslerEncounterAvailable, true);
  assert.equal(reloadedDirector.getSnapshot().sawmill.kesslerSceneReady, true);
  assert.equal(reloadedDirector.getSnapshot().ending.chapterComplete, false);
});

test('Kessler sprite atlas file is a transparent RGBA PNG matching its declared 4x6 frame grid', async () => {
  const png = await readFile(new URL('../assets/sprites/kessler/kessler-blockout-atlas.png', import.meta.url));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 384);
  assert.equal(png.readUInt32BE(20), 864);
  assert.equal(png[24], 8, '8-bit alpha-compatible pixels');
  assert.equal(png[25], 6, 'PNG color type 6 must include alpha');
});

test('sawmill workshop is a large period-industrial hall with expanded machinery footprint', async () => {
  const fs = await import('node:fs/promises');
  const source = await fs.readFile(new URL('../js/modules/story/story-sawmill-system.js', import.meta.url), 'utf8');
  assert.match(source, /w: 940, h: 448/);
  assert.match(source, /x: startX \+ 860, y: ground - 190, w: 210, h: 190/);
});


test('sawmill backdrop paints forest grasses above soil and layers multiple pine, shrub and yard props', async () => {
  const source = await readFile(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  const backdrop = source.slice(source.indexOf('function drawStorySawmillBackdrop'), source.indexOf('function drawStoryBackdrop'));
  assert.match(backdrop, /drawPineLayer\(24,88/);
  assert.match(backdrop, /drawPineLayer\(22,96/);
  assert.match(backdrop, /drawPineLayer\(19,114/);
  assert.match(backdrop, /bezierCurveTo\(W\*\.10,GROUND-188/);
  assert.equal((backdrop.match(/drawMountain\(/g) || []).length, 2, 'distant mountains sit behind the pine canopy');
  assert.match(backdrop, /for\(let i=0;i<28;i\+\+\)\s*\{/);
  assert.match(backdrop, /Forest-floor grasses are painted after the earth layer/);
  assert.ok(backdrop.indexOf('soil.addColorStop') < backdrop.indexOf('Forest-floor grasses are painted after the earth layer'));
  assert.match(backdrop, /Low fern clusters and young spruce saplings/);
  assert.match(backdrop, /Distant log sheds, stacking racks, a timber tram/);
});

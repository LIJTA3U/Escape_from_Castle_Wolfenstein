import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCampaignSaveSystem, CAMPAIGN_SAVE_VERSION, DEFAULT_CAMPAIGN_SAVE } from '../js/modules/story/campaign-save.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { createKesslerFinalSceneSystem } from '../js/modules/story/kessler-final-scene.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { createStoryCinematicSafetyAdapter } from '../js/modules/story/story-game-bridge.js';
import { createProgressionSystem, PROGRESSION_STORAGE_KEY } from '../js/modules/progression/progression-system.js';
import { createInputCommandBus } from '../js/modules/input/input-command-bus.js';
import { KESSLER_SPRITE_LAYOUT, selectKesslerSpriteFrame } from '../js/modules/story/kessler-sprite-atlas.js';

function memoryStorage(initial = null) {
  const values = new Map();
  if (initial != null) values.set('escape-from-castle-wolfenstein.campaign.v1', initial);
  return {
    values,
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); }
  };
}

function completeRiverAndSawmill(director) {
  director.updateDistance(6000, 'story');
  assert.equal(director.dispatch('rocket-control-reached'), true);
  assert.equal(director.dispatch('rocket-self-destruct-armed'), true);
  assert.equal(director.dispatch('rocket-system-destroyed'), true);
  assert.equal(director.dispatch('outer-compound-entered', { physical: true }), true);
  assert.equal(director.dispatch('evacuation-route-selected', { routeId: 'north-wall' }), true);
  assert.equal(director.dispatch('base-evacuated', { physical: true, routeId: 'north-wall' }), true);
  assert.equal(director.dispatch('river-approach-reached', { physical: true, distance: 7100 }), true);
  assert.equal(director.dispatch('bridge-motor-activated', { physical: true, panelAccessible: true }), true);
  assert.equal(director.dispatch('bridge-progress', { progress: 1 }), true);
  assert.equal(director.dispatch('river-crossed', { physical: true, route: 'bridge', distance: 8200 }), true);
  assert.equal(director.getSnapshot().escape.riverCrossedDistance, 8200, 'the far-bank crossing anchor is durable so the forest transition does not restart on every update');
  director.updateDistance(8500, 'story');
  assert.equal(director.dispatch('sawmill-zone-reached', { physical: true, source: 'test-yard-entry' }), true);
  assert.equal(director.dispatch('sawmill-npc-spawned', {
    actorId: 'ludwig-kessler', authoredSpawn: true, floorIndex: 0, floorAnchorY: 590
  }), true);
  assert.equal(director.dispatch('kessler-encounter-available', {
    physical: true, npcPresent: true, actorId: 'ludwig-kessler'
  }), true);
}

function createReadyHarness({ mode = 'story', storage = memoryStorage(), setInputLock, setSceneMix, pauseGame, onChapterResults, isPositionSafe, hasLineOfSight, onAchievementUnlocked } = {}) {
  const campaignSave = createCampaignSaveSystem({ storage });
  const progressionSystem = createProgressionSystem(storage, () => new Date('2026-12-04T18:00:00.000Z'));
  const storyEvents = [];
  const director = createStoryChapterDirector({ campaignSave, progressionSystem, onAchievementUnlocked,
    onStoryEvent: (type, payload) => storyEvents.push({ type, payload }) });
  completeRiverAndSawmill(director);
  const game = {
    mode, distance: 8500, gameClock: 0, cinematicCamera: null, cinematicFolder: null,
    player: { x: 2240, y: 590, w: 42, h: 70, floorIndex: 0, onGround: true, vy: 0 },
    obstacles: [], buildings: [], covers: [], enemies: [],
  };
  const npc = {
    id: 'chapter1-kessler-ludwig', storyNpcId: 'ludwig-kessler', storySawmill: true, dead: false,
    x: 2360, y: 450, w: 62, h: 140, floorAnchorY: 590, floorY: 590, floorIndex: 0,
    animationState: 'idle', animationTime: 0, facing: -1,
    safeSceneAnchor: { x: 2360, floorY: 590, floorIndex: 0 }
  };
  const storyRuntime = {
    getCampaignSave: () => campaignSave.getState(),
    debug: {
      getSnapshot: () => director.getSnapshot(),
      dispatch: (name, payload) => director.dispatch(name, payload)
    }
  };
  const calls = { input: [], mix: [], pause: 0, results: 0, notices: [], achievements: [] };
  const system = createKesslerFinalSceneSystem({
    game, storyRuntime, getKessler: () => npc,
    getPlayerBox: () => ({ x: game.player.x, y: game.player.y - 70, w: game.player.w, h: game.player.h }),
    isPositionSafe: isPositionSafe || (() => true), hasLineOfSight: hasLineOfSight || (() => true),
    setInputLock: setInputLock || (value => calls.input.push(value)),
    setSceneMix: setSceneMix || (value => calls.mix.push(value)),
    pauseGame: pauseGame || (() => { calls.pause += 1; }),
    onChapterResults: onChapterResults || (() => { calls.results += 1; }),
    onNotice: (...args) => calls.notices.push(args),
    documentRef: null, width: 1280, ground: 590
  });
  return { storage, campaignSave, progressionSystem, director, game, npc, storyRuntime, system, calls, storyEvents };
}

test('R35 CampaignSave v3 migrates into v5 and preserves the R34 sawmill/river state', () => {
  const legacy = structuredClone(DEFAULT_CAMPAIGN_SAVE);
  legacy.version = 3;
  legacy.phase = 'sawmillApproach';
  legacy.escape.riverCrossed = true;
  legacy.sawmill = { approachReached: true, encounterSpawned: true, kesslerSpawned: true,
    kesslerEncounterAvailable: true, kesslerSceneReady: true };
  legacy.completedObjectives = ['stop-v2-launch', 'cross-river', 'reach-sawmill', 'kessler-encounter-available'];
  legacy.destroyedObjectIds = ['totenkopf-rocket-system'];
  legacy.ending = { kesslerSceneStarted: false, kesslerScenePlayed: false, chapterComplete: false };
  const storage = memoryStorage(JSON.stringify(legacy));
  const migrated = createCampaignSaveSystem({ storage }).getState();
  assert.equal(CAMPAIGN_SAVE_VERSION, 5);
  assert.equal(migrated.version, 5);
  assert.equal(migrated.escape.riverCrossed, true);
  assert.equal(migrated.sawmill.kesslerSceneReady, true);
  assert.deepEqual(migrated.completedObjectives, legacy.completedObjectives);
  assert.deepEqual(migrated.destroyedObjectIds, legacy.destroyedObjectIds);
  assert.equal(migrated.ending.sceneInProgress, false);
  assert.equal(migrated.ending.chapterComplete, false);
  assert.equal(JSON.parse(storage.getItem('escape-from-castle-wolfenstein.campaign.v1')).version, 5);
});

test('R35 scene refuses Endless, missing crossing, missing NPC and unconfirmed encounter readiness', () => {
  const endless = createReadyHarness({ mode: 'endless' });
  assert.equal(endless.system.start(), false);
  const notCrossed = createReadyHarness();
  notCrossed.campaignSave.commit(draft => { draft.escape.riverCrossed = false; draft.river.crossed = false; });
  assert.equal(notCrossed.system.start(), false);
  const noNpc = createReadyHarness();
  noNpc.npc.dead = true;
  assert.equal(noNpc.system.start(), false);
  const notReady = createReadyHarness();
  notReady.campaignSave.commit(draft => { draft.sawmill.kesslerSceneReady = false; });
  assert.equal(notReady.system.start(), false);
});

test('Kessler scene starts with the actor staged inside the larger workshop loading bay', () => {
  let collisionGraph = null;
  const safety = createStoryCinematicSafetyAdapter({ ground: 590, getCollisionGraph: () => collisionGraph });
  const harness = createReadyHarness({ isPositionSafe: safety.isPositionSafe, hasLineOfSight: safety.hasLineOfSight });
  const workshop = { id: 'sawmill-workshop', type: 'story_sawmill_workshop',
    x: 320, y: 142, w: 940, h: 448, worldY: true, floorY: 590, dead: false };
  const bandsaw = { id: 'sawmill-bandsaw', type: 'story_sawmill_bandsaw',
    x: workshop.x + 740, y: 400, w: 210, h: 190, worldY: true, floorY: 590, dead: false };
  harness.game.obstacles.push(workshop, bandsaw);
  const bayX = workshop.x + workshop.w * .53;
  Object.assign(harness.npc, { x: bayX, y: 450, floorAnchorY: 590, floorY: 590,
    safeSceneAnchor: { x: bayX, floorY: 590, floorIndex: 0 } });
  collisionGraph = createWorldCollisionSystem({ game: harness.game, ground: 590, pointBlockedByCover: () => false });

  assert.ok(harness.npc.x >= workshop.x + workshop.w * .39 &&
    harness.npc.x + harness.npc.w <= workshop.x + workshop.w * .73,
  'Kessler is physically staged in the open central bay');
  assert.equal(harness.system.start(), true,
    'the workshop shell is decorative, so it must not block cinematic actor safety');
  assert.equal(harness.game.storyCinematicActive, true);
});

test('sawmill Kessler scene can recover stale actor/player vertical anchors instead of silently refusing the cutscene', () => {
  const { system, game } = createReadyHarness();
  game.player.y = 536; // stale post-river support height; the authored NPC is anchored to the yard floor.
  assert.equal(system.start(), true);
  assert.equal(game.storyCinematicActive, true);
});

test('R35 scene plays the explicit state sequence and commits chapter completion once', () => {
  const { system, director, campaignSave, progressionSystem, calls, game, npc, storyEvents } = createReadyHarness();
  assert.equal(system.start(), true);
  assert.equal(system.active, true);
  assert.equal(game.storyCinematicActive, true);
  assert.deepEqual(calls.input, [true]);
  assert.equal(system.getSnapshot().state, 'approach');
  assert.deepEqual(system.states, ['approach', 'cameraFocusBJ', 'kesslerReveal', 'identityCheck', 'wesleyReference', 'folderHandoff', 'missionContext', 'shelterInvitation', 'sceneComplete']);
  for (let frame = 0; frame < 900 && system.active; frame += 1) system.update(.1);
  assert.equal(system.active, false);
  assert.equal(game.storyCinematicActive, false);
  assert.equal(game.cinematicCamera.active, false);
  assert.equal(game.cinematicFolder.active, false);
  assert.equal(npc.animationState, 'idle');
  assert.deepEqual(calls.input, [true, false]);
  const progressedEvents = storyEvents.filter(event => event.type === 'kessler-scene-state-changed');
  const progressedStates = [...new Set(progressedEvents.map(event => event.payload.state))];
  assert.deepEqual(progressedStates, system.states, 'periodic cutscene timeline persistence also records the initial beat');
  assert.ok(progressedEvents.some(event => event.payload.state === 'identityCheck' && event.payload.lineIndex === 1));
  assert.ok(progressedEvents.some(event => event.payload.state === 'wesleyReference' && event.payload.lineIndex === 1));
  assert.ok(progressedEvents.some(event => event.payload.state === 'folderHandoff' && event.payload.lineIndex === 1));
  assert.ok(storyEvents.some(event => event.type === 'chapter-complete'));
  assert.equal(calls.pause, 1);
  assert.equal(calls.results, 1);
  assert.equal(campaignSave.getState().ending.kesslerScenePlayed, true);
  assert.equal(campaignSave.getState().ending.chapterComplete, true);
  assert.equal(campaignSave.getState().phase, 'chapterComplete');
  assert.equal(progressionSystem.getAchievements().find(item => item.id === 'chapter1_complete')?.unlocked, true);
  assert.equal(director.dispatch('kessler-scene-completed', { state: 'sceneComplete', sequenceComplete: true }), false);
  assert.equal(system.skip(), false);
  assert.equal(calls.results, 1);
});

test('R35 skip fast-forwards to the same committed finale and unlocks chapter1 achievement once', () => {
  const { system, campaignSave, progressionSystem, calls } = createReadyHarness();
  assert.equal(system.start(), true);
  assert.equal(system.skip(), true);
  assert.equal(system.active, false);
  assert.equal(campaignSave.getState().ending.chapterComplete, true);
  assert.equal(campaignSave.getState().ending.kesslerScenePlayed, true);
  assert.equal(progressionSystem.getAchievements().filter(item => item.id === 'chapter1_complete' && item.unlocked).length, 1);
  assert.equal(calls.results, 1);
  assert.equal(system.skip(), false);
});

test('R35 reload resumes the saved Kessler beat and typewriter position instead of aborting the scene', () => {
  const first = createReadyHarness();
  assert.equal(first.system.start(), true);
  for (let frame = 0; frame < 10; frame += 1) first.system.update(.1);
  assert.equal(first.campaignSave.getState().ending.sceneInProgress, true);
  assert.ok(first.campaignSave.getState().ending.sceneElapsed >= .7);
  assert.ok(first.campaignSave.getState().ending.sceneLineElapsed >= .7);
  const reloadedSave = createCampaignSaveSystem({ storage: first.storage });
  const reloadedDirector = createStoryChapterDirector({ campaignSave: reloadedSave, progressionSystem: first.progressionSystem });
  const reloadedGame = { ...first.game, mode: 'story' };
  const inputLocks = [];
  const reloaded = createKesslerFinalSceneSystem({
    game: reloadedGame,
    storyRuntime: { getCampaignSave: () => reloadedSave.getState(), debug: {
      getSnapshot: () => reloadedDirector.getSnapshot(), dispatch: (name, payload) => reloadedDirector.dispatch(name, payload)
    } },
    getKessler: () => first.npc, documentRef: null, setInputLock: locked => inputLocks.push(locked)
  });
  assert.equal(reloadedSave.getState().ending.sceneInProgress, true);
  assert.equal(reloadedSave.getState().ending.sceneState, 'approach');
  assert.equal(reloaded.resumePending, true);
  assert.equal(reloaded.resume(), true);
  assert.equal(reloaded.active, true);
  assert.equal(reloaded.getSnapshot().state, 'approach');
  assert.ok(reloaded.getSnapshot().lineElapsed >= .7, 'the visible dialogue resumes near its saved typewriter position');
  assert.deepEqual(inputLocks, [true]);
  reloaded.skip();
  assert.equal(reloadedSave.getState().ending.chapterComplete, true);
  assert.deepEqual(inputLocks, [true, false]);
});

test('R35 scene error always attempts input unlock and clears cinematic lock', () => {
  const inputCalls = [];
  const harness = createReadyHarness({ setInputLock(value) {
    inputCalls.push(value);
    if (value) throw new Error('test input lock adapter failure');
  } });
  assert.equal(harness.system.start(), false);
  assert.deepEqual(inputCalls, [true, false]);
  assert.equal(harness.system.active, false);
  assert.equal(harness.game.storyCinematicActive, false);
  assert.equal(harness.campaignSave.getState().ending.sceneInProgress, false);
});

test('R35 safe positioning refuses obstructed participants rather than teleporting through collision', () => {
  const harness = createReadyHarness({ isPositionSafe: () => false });
  const initialPlayerX = harness.game.player.x;
  const initialNpcX = harness.npc.x;
  assert.equal(harness.system.start(), false);
  assert.equal(harness.game.player.x, initialPlayerX);
  assert.equal(harness.npc.x, initialNpcX);
  assert.equal(harness.campaignSave.getState().ending.sceneInProgress, false);
});

test('R35 global achievement unlock preserves existing rocket and Geist awards and does not duplicate notification', () => {
  const storage = memoryStorage();
  const progression = createProgressionSystem(storage, () => new Date('2026-12-04T18:00:00.000Z'));
  const rocket = progression.recordAction('rocket_system_destroyed');
  const geist = progression.recordAction('geist_kill');
  assert.ok(rocket);
  assert.ok(geist);
  const unlocked = [];
  const harness = createReadyHarness({ storage, onAchievementUnlocked: item => unlocked.push(item.id) });
  // The R35 encounter run is already through V2 sabotage; the global store must retain the R34 awards.
  harness.system.start();
  harness.system.skip();
  const finalState = createProgressionSystem(storage).getAchievements();
  assert.equal(finalState.find(item => item.id === 'rocket_cutter')?.unlocked, true);
  assert.equal(finalState.find(item => item.id === 'geist_hunter')?.unlocked, true);
  assert.equal(finalState.find(item => item.id === 'chapter1_complete')?.unlocked, true);
  assert.equal(unlocked.filter(id => id === 'chapter1_complete').length, 1);
  assert.ok(storage.getItem(PROGRESSION_STORAGE_KEY));
  assert.equal(harness.system.start(), false);
});

test('R35 input command bus blocks gameplay controls but retains the cinematic skip action', () => {
  const keys = { forward: false, fire: false };
  let shots = 0;
  let skips = 0;
  const commands = createInputCommandBus({ keys, handlers: { fire: () => { shots += 1; }, cinematicSkip: () => { skips += 1; } } });
  commands.setLocked(true);
  assert.equal(commands.setHeld('forward', 'keyboard:KeyD', true), false);
  assert.equal(commands.trigger('fire'), false);
  assert.equal(commands.trigger('cinematicSkip'), true);
  assert.equal(keys.forward, false);
  assert.equal(shots, 0);
  assert.equal(skips, 1);
  commands.setLocked(false);
  assert.equal(commands.trigger('fire'), true);
  assert.equal(shots, 1);
});

test('R35 Kessler atlas contains six valid animation ranges and stable full-body anchor', async () => {
  assert.equal(KESSLER_SPRITE_LAYOUT.columns, 4);
  assert.equal(KESSLER_SPRITE_LAYOUT.rows, 6);
  assert.equal(KESSLER_SPRITE_LAYOUT.frameWidth, 96);
  assert.equal(KESSLER_SPRITE_LAYOUT.frameHeight, 144);
  assert.equal(Object.keys(KESSLER_SPRITE_LAYOUT.animations).length, 6);
  for (const [name, animation] of Object.entries(KESSLER_SPRITE_LAYOUT.animations)) {
    assert.equal(animation.indices.length, 4, `${name} frame count`);
    for (const index of animation.indices) assert.ok(index >= 0 && index < 24);
    const frame = selectKesslerSpriteFrame({ animationState: name }, 0);
    assert.equal(frame.sw, 96);
    assert.equal(frame.sh, 144);
    assert.equal(frame.groundAnchorY, 138);
  }
  const metadata = JSON.parse(await readFile(new URL('../assets/sprites/kessler/kessler-old-blood-atlas.json', import.meta.url), 'utf8'));
  assert.equal(metadata.frameCount, 24);
  assert.match(metadata.source, /user-supplied 2015 The Old Blood comparison image/);
  const layoutSource = await readFile(new URL('../js/modules/story/kessler-sprite-atlas.js', import.meta.url), 'utf8');
  assert.doesNotMatch(layoutSource, /swastika|SS[- ]?runes|Hakenkreuz/i);
});

test('R35 results screen accurately describes the finished chapter and leaves later chapter disabled', async () => {
  const source = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  assert.match(source, /ГЛАВА I <span>ЗАВЕРШЕНА<\/span>/);
  assert.match(source, /Следующая глава ещё не реализована/);
  assert.match(source, /chapterContinueBtn.*disabled/s);
  assert.match(source, /chapterNewBtn/);
  assert.match(source, /chapterMenuBtn/);
  assert.match(source, /Tesla/);
  assert.match(source, /Радиоцентр/);
});

test('R39 Kessler scene types dialogue slowly, labels both actors and commits visible in-world handoff cues', async () => {
  const { system, game, npc } = createReadyHarness();
  const sceneSource = await readFile(new URL('../js/modules/story/kessler-final-scene.js', import.meta.url), 'utf8');
  const environmentSource = await readFile(new URL('../js/modules/world/environment-renderer.js', import.meta.url), 'utf8');
  const worldSource = await readFile(new URL('../js/modules/world/world-renderer.js', import.meta.url), 'utf8');
  assert.match(sceneSource, /kesslerSceneActors/);
  assert.match(sceneSource, /Б\.ДЖ\. БЛАСКОВИЦ/);
  assert.match(sceneSource, /ЛЮДВИГ КЕССЛЕР/);
  assert.match(sceneSource, /visibleCharacters = Math\.min\(currentLine\.text\.length, Math\.floor\(lineElapsed \* 16\)\)/);
  assert.match(sceneSource, /Math\.floor\(lineElapsed \* 16\)/);
  assert.match(sceneSource, /current\.text\.length \/ 16/);
  assert.match(sceneSource, /addEventListener\?\.\('keydown', onSceneKeyDown, true\)/);
  assert.match(sceneSource, /stopImmediatePropagation\?\.\(\)/);
  assert.match(sceneSource, /else documentRef\?\.removeEventListener\?\.\('keydown', onSceneKeyDown, true\)/);
  assert.match(sceneSource, /Math\.max\(7, text\.length \/ 16 \+ 3\)/);
  assert.match(sceneSource, /ПЕРЕДАЁТ ПАПКУ ДОКУМЕНТОВ/);
  assert.match(environmentSource, /story_kessler_actor/);
  assert.match(environmentSource, /L\. KESSLER · RESISTANCE/);
  assert.match(worldSource, /currentPlayer\.cinematicSpotlight/);
  assert.equal(system.start(), true);
  assert.equal(npc.cinematicSpotlight, true);
  assert.equal(game.player.cinematicSpotlight, true);
  assert.equal(game.storyCinematicActive, true);
  assert.equal(game.cinematicCamera.active, true);
  assert.equal(system.getSnapshot().visibleCharacters, 0);
  system.update(.5);
  const typed = system.getSnapshot().visibleCharacters;
  assert.ok(typed > 0 && typed < 40, 'subtitle is revealed at the typewriter rate instead of instantly');
  assert.equal(npc.lookAtPlayer, true);
  assert.equal(npc.animationState, 'idle', 'opening approach holds Kessler visible and waiting before the reveal');
  system.dispose();
  assert.equal(game.storyCinematicActive, false);
  assert.equal(npc.cinematicSpotlight, false);
  assert.equal(game.player.cinematicSpotlight, false);
});

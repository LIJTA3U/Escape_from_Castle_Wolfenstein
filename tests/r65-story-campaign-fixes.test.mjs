import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnvironmentUpdateSystem } from '../js/modules/world/environment-update-system.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { isStoryPersistentWorldEntity } from '../js/modules/world/story-world-persistence.js';
import { captureCampaignWorldSnapshot } from '../js/modules/story/checkpoint-world-snapshot.js';
import { createCampaignSaveSystem } from '../js/modules/story/campaign-save.js';
import { getLegacyCheckpointRestorePlan, createStoryGameplayRuntime } from '../js/modules/story/story-game-runtime.js';
import { createGameState } from '../js/modules/core/game-state.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { weapons } from '../js/modules/core/game-config.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { getStoryCastlePresentation } from '../js/modules/world/world-renderer-systems.js';
import { createComicIntro } from '../js/modules/ui/comic-intro.js';

const GROUND = 590;

function makeMemoryStorage({ maxValueLength = Infinity } = {}) {
  const values = new Map();
  return {
    values,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem(key, value) {
      const serialized = String(value);
      if (serialized.length > maxValueLength) throw new Error('QuotaExceededError');
      values.set(key, serialized);
    }
  };
}

function createBoundGameState() {
  const state = {
    state: 'playing', mode: 'story', chapterId: null,
    keys: {}, mouseAim: null, mouseAimActive: false, exitWallBlocked: false, secretWallBlocked: false,
    blockedOuterDoor: null, deathSequence: null, gameClock: 0, hudTimer: 0,
    nextBuildingDistance: 520, buildingSerial: 1, distance: 0, score: 0,
    worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 1, coverTimer: 2,
    healthNext: 520, flash: 0, shake: 0, enemies: [], covers: [], obstacles: [], pickups: [],
    bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
    buildings: [], unlocked: [true, false, false, false, false, false, false],
    player: createPlayerState({ x: 210, y: GROUND }), weapons: weapons.map(item => ({ ...item })),
    weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  };
  const bindings = Object.fromEntries(Object.keys(state).map(key => [key, {
    get: () => state[key], set: value => { state[key] = value; }
  }]));
  return createGameState(bindings);
}

function fakeComicDom() {
  const listeners = new Map();
  const make = tag => ({ tag, children: [], style: {}, attrs: {}, className: '', textContent: '',
    addEventListener(type, fn) { this.listeners ||= {}; this.listeners[type] = fn; },
    setAttribute(key, value) { this.attrs[key] = value; }, append(...nodes) { this.children.push(...nodes); },
    remove() { this.removed = true; }, focus() {} });
  const body = make('body');
  const documentRef = { body, createElement: make };
  const storage = makeMemoryStorage();
  const windowRef = { localStorage: storage, addEventListener: (key, fn) => listeners.set(key, fn),
    removeEventListener() {}, dispatchEvent: event => listeners.get(event.type)?.(event) };
  return { windowRef, documentRef, storage, body };
}

test('story-authored world entities survive both route-clearing and camera-distance cleanup', () => {
  const storyBuilding = { id: 'totenkopf-command', x: -9000, w: 600, storyFacilityId: 'totenkopf' };
  const disposableBuilding = { id: 'procedural-old', x: -9000, w: 300 };
  const graceBuilding = { id: 'procedural-grace', x: -1500, w: 300 };
  const storyObstacle = { id: 'chapter1-river-gap', x: -9000, w: 500, type: 'story_river_gap', storyRiver: true, dead: false };
  const disposableObstacle = { id: 'procedural-old-obstacle', x: -9000, w: 80, type: 'barrel', dead: false };
  const storyCover = { id: 'chapter1-sawmill-log-pile-west', x: -9000, w: 220, storySawmill: true };
  const disposableCover = { id: 'procedural-old-cover', x: -2200, w: 80 };
  const storyPickup = { id: 'chapter1-secret-documents', x: -9000, w: 30, storyQuestCritical: true };
  const disposablePickup = { id: 'procedural-old-pickup', x: -2200, w: 30 };
  const game = {
    state: 'playing', player: { x: 200, y: GROUND, w: 42 },
    buildings: [storyBuilding, disposableBuilding, graceBuilding],
    obstacles: [storyObstacle, disposableObstacle], covers: [storyCover, disposableCover],
    pickups: [storyPickup, disposablePickup], hazards: []
  };
  const update = createEnvironmentUpdateSystem({ game, width: 1280, ground: GROUND,
    worldSpawnSystem: { updateObstacleAnimation() {} }, scanSearchlights() {},
    getPlayerTarget() {}, getSearchlightPose() {}, pointInSearchlight() {}, isWorldBlocked() {} });

  update.update({ dt: 1 / 60, scroll: 0 });

  assert.ok(game.buildings.includes(storyBuilding));
  assert.ok(game.buildings.includes(graceBuilding), 'ordinary buildings receive a generous behind-camera grace window');
  assert.ok(!game.buildings.includes(disposableBuilding));
  assert.ok(game.obstacles.includes(storyObstacle));
  assert.ok(!game.obstacles.includes(disposableObstacle));
  assert.ok(game.covers.includes(storyCover));
  assert.ok(!game.covers.includes(disposableCover));
  assert.ok(game.pickups.includes(storyPickup));
  assert.ok(!game.pickups.includes(disposablePickup));
});

test('searchlight route cleanup does not erase nearby story set-pieces', () => {
  const storyObject = { id: 'chapter1-sawmill-main-workshop', x: 1200, y: 0, w: 100, h: 100, storySawmill: true, type: 'decorative' };
  const proceduralObject = { id: 'old-prop', x: 1200, y: 0, w: 100, h: 100, type: 'barrel' };
  const storyCover = { id: 'chapter1-sawmill-log-pile-east', x: 1230, w: 90, storySawmill: true };
  const ordinaryCover = { id: 'ordinary-cover', x: 1230, w: 90 };
  const game = { distance: 9000, obstacles: [storyObject, proceduralObject], covers: [storyCover, ordinaryCover],
    buildings: [], pickups: [], enemies: [], unlocked: [] };
  const spawner = createEnvironmentSpawnSystem({ game, width: 1280, ground: GROUND, random: () => .5,
    rand: (a, b) => a + (b - a) * .5, getObstacleDimensions: () => [70, 120],
    createVerticalCover: () => null, spawnEnemy: () => null, chooseEnemyType: () => 0 });
  assert.equal(spawner.spawnObstacle(100, 'searchlight'), true);
  assert.ok(game.obstacles.includes(storyObject));
  assert.ok(!game.obstacles.includes(proceduralObject));
  assert.ok(game.covers.includes(storyCover));
  assert.ok(!game.covers.includes(ordinaryCover));
});

test('campaign snapshots keep authored story scenery regardless of camera position', () => {
  const storyBuilding = { id: 'totenkopf-radio-bunker', x: -8000, w: 600, storyFacilityId: 'totenkopf', doors: [] };
  const storyObstacle = { id: 'chapter1-bridge-deck', x: -8000, w: 500, storyBridgeDeck: true };
  const storyCover = { id: 'chapter1-sawmill-log-pile-west', x: -8000, w: 120, storySawmill: true };
  const storyPickup = { id: 'chapter1-secret-file', x: -8000, w: 24, storyQuestCritical: true };
  const game = { player: { x: 210, y: GROUND, hp: 100 }, buildings: [storyBuilding, { id: 'old-building', x: -8000, w: 300 }],
    obstacles: [storyObstacle, { id: 'old-prop', x: -8000, w: 40 }], covers: [storyCover], pickups: [storyPickup],
    enemies: [], hazards: [], drops: [], weapons: [], distance: 6000, score: 0, worldOffset: 0,
    nextBuildingDistance: 500, buildingSerial: 1, spawnTimer: 1, coverTimer: 1, healthNext: 500, runCharge: 0 };
  const snapshot = captureCampaignWorldSnapshot(game, { width: 1280, seed: 42 });
  assert.ok(snapshot);
  assert.deepEqual(snapshot.arrays.buildings.map(item => item.id), ['totenkopf-radio-bunker']);
  assert.deepEqual(snapshot.arrays.obstacles.map(item => item.id), ['chapter1-bridge-deck']);
  assert.deepEqual(snapshot.arrays.covers.map(item => item.id), ['chapter1-sawmill-log-pile-west']);
  assert.deepEqual(snapshot.arrays.pickups.map(item => item.id), ['chapter1-secret-file']);
  assert.equal(isStoryPersistentWorldEntity({ id: 'chapter1-custom-prop' }), true);
  assert.equal(isStoryPersistentWorldEntity({ storyFacilityId: 'totenkopf' }), true);
  assert.equal(isStoryPersistentWorldEntity({ id: 'procedural-prop' }), false);
});

test('campaign save falls back to compact durable metadata when an oversized snapshot exceeds storage quota', () => {
  const storage = makeMemoryStorage({ maxValueLength: 9000 });
  const save = createCampaignSaveSystem({ storage });
  const hugeSnapshot = { version: 1, payload: 'x'.repeat(30_000) };
  assert.equal(save.setAutosave({ distance: 6200, floorIndex: 1, playerY: 430, phase: 'baseEntered', worldSnapshot: hugeSnapshot }), true);
  assert.equal(save.getState().autosaveState.milestone, 6000);
  assert.equal(save.getState().autosaveState.worldSnapshot.version, 1, 'the current in-memory session may still use its snapshot');
  const persisted = createCampaignSaveSystem({ storage }).getState();
  assert.equal(persisted.autosaveState.milestone, 6000);
  assert.equal(persisted.autosaveState.distance, 6200);
  assert.equal(persisted.autosaveState.floorIndex, 1);
  assert.equal(persisted.autosaveState.phase, 'baseEntered');
  assert.equal(persisted.autosaveState.worldSnapshot, null, 'the compact disk record retains progress but omits only optional world data');
});

test('snapshot-less 2 km autosave restores the story distance, phase, floor and authored base', () => {
  const storage = makeMemoryStorage();
  const seededSave = createCampaignSaveSystem({ storage });
  assert.equal(seededSave.setAutosave({ distance: 6200, floorIndex: 1, playerY: 432, phase: 'baseEntered', worldSnapshot: null }), true);
  const saved = seededSave.getState();
  assert.deepEqual(getLegacyCheckpointRestorePlan(saved), {
    id: 'perimeter-approach', distance: 6200, floorIndex: 1, playerY: 432, phase: 'baseEntered', source: 'autosave'
  });

  const game = createBoundGameState();
  let buildingId = 0;
  let nextX = 1360;
  const spawnBuilding = (type, offset = 0) => {
    const building = createBuildingBlueprint(++buildingId, nextX + offset, type, GROUND, () => .99);
    nextX = building.x + building.w + 112;
    game.buildings.push(building);
    return building;
  };
  const runtime = createStoryGameplayRuntime({ game, storage, width: 1280, ground: GROUND,
    spawnBuilding, spawnEnemy: () => null,
    playerBox: () => ({ x: game.player.x, y: game.player.y - game.player.h, w: game.player.w, h: game.player.h }),
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    createPlayerState: ({ x, y }) => createPlayerState({ x, y }), documentRef: null, windowRef: null });

  try {
    assert.equal(runtime.restoreCheckpoint(), true);
    assert.equal(game.distance, 6200);
    assert.equal(game.player.floorIndex, 1);
    assert.equal(game.player.y, 432);
    assert.ok(game.buildings.some(building => building.storyFacilityId === 'totenkopf'));
    const restored = runtime.storyRuntime.getCampaignSave();
    assert.equal(restored.phase, 'baseEntered');
    assert.equal(restored.autosaveState.milestone, 6000);
    assert.equal(restored.checkpointId, 'perimeter-approach', 'periodic autosave does not overwrite the semantic checkpoint');
  } finally {
    runtime.dispose();
  }
});

test('story castle remains at its established anchor while gradually shrinking into the distance', () => {
  const near = getStoryCastlePresentation(0, GROUND);
  const middle = getStoryCastlePresentation(6000, GROUND);
  const far = getStoryCastlePresentation(14000, GROUND);
  assert.equal(near.x, 160);
  assert.equal(middle.x, 160);
  assert.equal(far.x, 160);
  assert.equal(near.y, GROUND, 'Story castle shares the Endless ground baseline');
  assert.equal(far.y, GROUND);
  assert.ok(near.scale > middle.scale && middle.scale > far.scale);
  assert.ok(far.scale > 0);
  assert.ok(near.opacity >= middle.opacity && middle.opacity >= far.opacity);
});

test('intro comic opens exactly once on the first Story Mode request and stays available manually', () => {
  const dom = fakeComicDom();
  const comic = createComicIntro({ ...dom, imageUrl: '/comic.webp' });
  assert.equal(comic.visible, false, 'the main menu remains unobstructed at boot');
  assert.equal(comic.showOnce(), true);
  assert.equal(comic.visible, true);
  const firstRoot = dom.body.children[0];
  assert.equal(firstRoot.children[2].children[1].textContent, 'ПРОДОЛЖИТЬ  ›');
  firstRoot.children[2].children[1].listeners.click();
  assert.equal(comic.seen, true);
  assert.equal(comic.showOnce(), false, 'subsequent Story Mode starts do not replay the comic');
  assert.equal(comic.show(), true, 'the manual intro action can always reopen it');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN_SAVE_VERSION, DEFAULT_CAMPAIGN_SAVE, createCampaignSaveSystem } from '../js/modules/story/campaign-save.js';
import { createReinforcementWaveDirector } from '../js/modules/story/reinforcement-wave-director.js';
import { captureCampaignWorldSnapshot, restoreCampaignWorldSnapshot } from '../js/modules/story/checkpoint-world-snapshot.js';
import { createStoryRiverSystem } from '../js/modules/story/story-river-system.js';
import { getChapterOneObjectivePresentation } from '../js/modules/story/story-objective-adapter.js';

function memoryStorage(initial = null) {
  return { value: initial, getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
}

function makeRiverRuntime() {
  const state = {
    phase: 'evacuation',
    main: { rocketLaunchPrevented: true },
    optional: { radioCentreDestroyed: false },
    escape: {
      outerCompoundReached: true, riverApproachReached: false, riverCrossed: false,
      alternateRouteStarted: false, alternateRouteCompleted: false
    },
    bridge: { mechanismActivated: false, deckLowered: false, motorAvailable: true },
    bridgeProgress: 0
  };
  const debug = {
    getSnapshot: () => structuredClone(state),
    dispatch(name, payload = {}) {
      if (name === 'river-approach-reached' && payload.physical && !state.escape.riverApproachReached) {
        state.escape.riverApproachReached = true; state.phase = 'riverApproach'; return true;
      }
      if (name === 'bridge-motor-activated' && payload.physical && payload.panelAccessible && state.phase === 'riverApproach') {
        state.bridge.mechanismActivated = true; state.phase = 'bridgeLowering'; return true;
      }
      if (name === 'bridge-progress' && state.phase === 'bridgeLowering' && payload.progress > state.bridgeProgress) {
        state.bridgeProgress = payload.progress;
        if (payload.progress >= 1) { state.bridge.deckLowered = true; state.phase = 'bridgePassable'; }
        return true;
      }
      if (name === 'bridge-motor-disabled' && state.bridge.motorAvailable) { state.bridge.motorAvailable = false; return true; }
      if (name === 'river-alternate-route-started' && payload.physical && !state.escape.alternateRouteStarted) {
        state.escape.alternateRouteStarted = true; return true;
      }
      if (name === 'river-crossed' && payload.physical &&
          ((payload.route === 'bridge' && state.bridgeProgress >= 1 && state.bridge.deckLowered) ||
           (payload.route === 'alternate' && state.escape.alternateRouteStarted))) {
        state.escape.riverCrossed = true;
        state.escape.alternateRouteCompleted = payload.route === 'alternate';
        state.phase = 'riverCrossed'; return true;
      }
      return false;
    }
  };
  return { state, storyRuntime: { debug, getCampaignSave: () => structuredClone(state) } };
}

function makeRiverHarness({ motor = true } = {}) {
  const width = 1280, ground = 590;
  const game = {
    mode: 'story', distance: 7100,
    player: { x: width + 210, y: ground, w: 42, h: 70, floorIndex: 0, onGround: true, bypassRouteId: null },
    obstacles: [], storyRiverState: null
  };
  const { state, storyRuntime } = makeRiverRuntime();
  const sounds = { water: [], wind: [], chain: [] };
  const system = createStoryRiverSystem({
    game, storyRuntime, width, ground,
    getPlayerBox: () => ({ x: game.player.x, y: game.player.y - 60, w: game.player.w, h: 80 }),
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    playWaterSound: gain => sounds.water.push(gain),
    playWindSound: gain => sounds.wind.push(gain),
    playChainSound: gain => sounds.chain.push(gain),
    tone: () => {}, documentRef: null, setNotice: () => {}
  });
  if (!motor) state.bridge.motorAvailable = false;
  return { game, state, system, sounds, width, ground };
}

test('R32 CampaignSave v1 migrates to R34 while preserving objectives, destroyed flags and legacy bridge progress', () => {
  const legacy = structuredClone(DEFAULT_CAMPAIGN_SAVE);
  legacy.version = 1;
  legacy.checkpointId = 'river-approach';
  legacy.phase = 'bridgeLowering';
  legacy.main.rocketDestroyed = true;
  legacy.optional.teslaGeneratorDestroyed = true;
  legacy.completedObjectives = ['stop-v2-launch', 'tesla-generator-destroyed'];
  legacy.bridge.deckProgress = .64;
  delete legacy.bridgeProgress;
  const storage = memoryStorage(JSON.stringify(legacy));
  const campaign = createCampaignSaveSystem({ storage });
  const migrated = campaign.getState();
  assert.equal(CAMPAIGN_SAVE_VERSION, 5);
  assert.equal(migrated.version, 5);
  assert.equal(migrated.checkpointId, 'river-approach');
  assert.equal(migrated.main.rocketLaunchPrevented, true);
  assert.equal(migrated.optional.teslaGeneratorDestroyed, true);
  assert.deepEqual(migrated.completedObjectives, ['stop-v2-launch', 'tesla-generator-destroyed']);
  assert.equal(migrated.bridgeProgress, .64);
  assert.equal(migrated.bridge.deckProgress, .64);
  assert.equal(JSON.parse(storage.value).version, 5, 'migration must be persisted without changing the storage key');
});

test('a migrated legacy checkpoint can be upgraded with its first R33 world snapshot', () => {
  const campaign = createCampaignSaveSystem({ storage: memoryStorage() });
  campaign.setCheckpoint('totenkopf-emergency-evacuation', { distance: 6200, playerY: 590 });
  assert.equal(campaign.getState().checkpointState.worldSnapshot, null);
  const snapshot = { version: 1, player: { x: 220, y: 590 }, arrays: {}, scalars: {} };
  assert.equal(campaign.setCheckpoint('totenkopf-emergency-evacuation', {
    distance: 6200, playerY: 590, worldSnapshot: snapshot
  }), true);
  assert.deepEqual(campaign.getState().checkpointState.worldSnapshot, snapshot);
  assert.equal(campaign.setCheckpoint('totenkopf-emergency-evacuation', { distance: 6200 }), false,
    'an existing current-version checkpoint snapshot is not replaced on duplicate activation');
});

test('reinforcement waves are finite, serialized and never re-launched after reload', () => {
  const storage = memoryStorage();
  const campaign = createCampaignSaveSystem({ storage });
  campaign.commit(draft => { draft.alertState = 'FULL_ALERT'; draft.main.rocketDestroyed = true; });
  const actors = [];
  const spawnEnemy = (offset, type, meta) => {
    const actor = { id: `guard-${actors.length}`, x: 1280 + offset, type, ...meta, dead: false };
    actors.push(actor); return actor;
  };
  const game = { player: { x: 220, y: 590 }, enemies: actors };
  const waves = createReinforcementWaveDirector({ campaignSave: campaign, spawnEnemy, getGame: () => game });
  waves.update();
  assert.equal(actors.length, 3);
  assert.ok(actors.every(actor => actor.storyAlertInformed && actor.lastKnownPlayer === null));
  assert.deepEqual(campaign.getState().reinforcementWaves.launched, ['totenkopf-alert-local-01']);
  waves.update();
  assert.equal(actors.length, 3, 'repeated updates cannot duplicate a launched wave');
  actors.forEach(actor => { actor.dead = true; });
  waves.update();
  assert.deepEqual(campaign.getState().reinforcementWaves.completed, ['totenkopf-alert-local-01']);
  const reloaded = createCampaignSaveSystem({ storage });
  const restartedWaves = createReinforcementWaveDirector({ campaignSave: reloaded,
    spawnEnemy: () => { throw new Error('a serialized wave must not launch twice'); }, getGame: () => ({ enemies: [] }) });
  restartedWaves.update();
  assert.deepEqual(reloaded.getState().reinforcementWaves.launched, ['totenkopf-alert-local-01']);
});

test('radio-centre destruction cancels only the coordinated perimeter wave', () => {
  const campaign = createCampaignSaveSystem({ storage: memoryStorage() });
  campaign.commit(draft => {
    draft.alertState = 'EVACUATION';
    draft.escape.outerCompoundEntered = true;
    draft.optional.radioCentreDestroyed = true;
  });
  let spawns = 0;
  const waves = createReinforcementWaveDirector({ campaignSave: campaign,
    spawnEnemy: () => { spawns++; return {}; }, getGame: () => ({ enemies: [] }) });
  waves.update();
  assert.equal(spawns, 3, 'local groups still respond when the radio centre is destroyed');
  assert.deepEqual(campaign.getState().reinforcementWaves.cancelled, ['totenkopf-perimeter-radio-01']);
  assert.deepEqual(campaign.getState().reinforcementWaves.launched, ['totenkopf-alert-local-01']);
});

test('checkpoint snapshot restores player and local world while campaign destruction facts remain authoritative', () => {
  const game = {
    player: { x: 240, y: 430, w: 42, h: 70, hp: 18, maxHp: 100, floorIndex: 1 },
    weapons: [{ ammo: 3 }], distance: 6320, score: 900, buildings: [{ id: 'command', x: 200, w: 800 }],
    obstacles: [
      { id: 'v2', type: 'totenkopf_v2', x: 900, w: 40, destroyed: false, dead: false },
      { id: 'tesla', storyObjectiveId: 'totenkopf-tesla-generator', x: 1000, w: 40, dead: false },
      { id: 'fence', linkedGeneratorId: 'tesla', x: 1080, w: 30, active: true }
    ],
    covers: [], enemies: [{ id: 'guard', x: 600, w: 40, storyWaveId: 'totenkopf-alert-local-01' }],
    pickups: [], hazards: [], drops: [], bullets: [{ id: 'bullet' }], visualFx: [{ id: 'fx' }], keys: { left: true }
  };
  const snapshot = captureCampaignWorldSnapshot(game, { width: 1280, seed: 551 });
  assert.equal(snapshot.version, 1);
  game.player.x = 999;
  game.distance = 100;
  game.obstacles[0].destroyed = false;
  game.weapons[0].ammo = 0;
  const seeded = [];
  const restored = restoreCampaignWorldSnapshot(game, snapshot, {
    createPlayerState: () => ({ hp: 100, maxHp: 100 }),
    setSeed: value => seeded.push(value),
    campaign: { main: { rocketDestroyed: true }, optional: { teslaGeneratorDestroyed: true } }
  });
  assert.equal(restored, true);
  assert.equal(game.player.x, 240);
  assert.equal(game.player.hp, 100);
  assert.equal(game.distance, 6320);
  assert.equal(game.obstacles.find(item => item.id === 'v2').dead, true);
  assert.equal(game.obstacles.find(item => item.id === 'tesla').dead, true);
  assert.equal(game.obstacles.find(item => item.id === 'fence').active, false);
  assert.equal(game.enemies[0].storyWaveId, 'totenkopf-alert-local-01');
  assert.deepEqual(game.bullets, []);
  assert.deepEqual(game.visualFx, []);
  assert.deepEqual(seeded, [551]);
});

test('river approach is physical, bridge starts raised, becomes traversable only at safe state, and cleans up after crossing', () => {
  const { game, state, system, sounds, width, ground } = makeRiverHarness();
  system.update(0);
  assert.equal(state.escape.riverApproachReached, true);
  const gap = game.obstacles.find(item => item.id === 'chapter1-river-gap');
  const panel = game.obstacles.find(item => item.id === 'chapter1-bridge-control-panel');
  const deck = game.obstacles.find(item => item.id === 'chapter1-bridge-deck');
  assert.ok(gap && panel && deck);
  assert.equal(deck.active, false);
  assert.equal(deck.bridgeProgress, 0);
  assert.equal(deck.platformY, ground - 300, 'the raised 160 px deck begins 140 px above its lowered position');
  assert.equal(deck.y, ground - 300);
  const water = game.obstacles.find(item => item.id === 'chapter1-river-water');
  assert.equal(water.y, ground + 24, 'river surface sits close beneath the raised bridge so its waves remain visible');
  assert.ok(deck.transitionRampLength >= 150, 'both bridge approaches must use long transition ramps');
  assert.ok(gap.w >= Math.ceil(1250 / .075), 'the redesigned bridge spans 1,250 campaign metres (2.5x the former 500 m span)');
  game.player.x = panel.x + panel.w / 2 - game.player.w / 2;
  game.player.y = ground;
  assert.equal(system.handleInteract(), true);
  assert.equal(state.bridge.mechanismActivated, true);
  system.update(6.2);
  assert.equal(state.bridgeProgress, 1);
  assert.equal(deck.active, true, 'deck collision activates only after the deck reaches its safe horizontal state');
  assert.equal(deck.platformY, ground - 160, 'lowered deck collision remains aligned with the visible raised crossing plane');
  game.player.x = gap.x + 120;
  game.player.y = ground - 160;
  game.player.bypassRouteId = deck.id;
  system.update(0);
  assert.equal(system.getSnapshot().crossingStarted, true);
  game.player.x = deck.x + deck.w + 20;
  game.player.y = ground;
  system.update(0);
  assert.equal(state.escape.riverCrossed, true);
  system.update(0);
  assert.equal(game.obstacles.some(item => item.id === 'chapter1-river-gap'), false, 'river collision is removed after confirmed crossing');
  assert.ok(sounds.water.length > 0 && sounds.wind.length > 0 && sounds.chain.length > 0);
});

test('damaged bridge motor activates the physical maintenance bypass without teleporting the player', () => {
  const { game, state, system, ground } = makeRiverHarness();
  system.update(0);
  const panel = game.obstacles.find(item => item.id === 'chapter1-bridge-control-panel');
  const deck = game.obstacles.find(item => item.id === 'chapter1-bridge-deck');
  const alternate = game.obstacles.find(item => item.id === 'chapter1-river-maintenance-bypass');
  panel.dead = true;
  system.update(.016);
  assert.equal(state.bridge.motorAvailable, false);
  assert.equal(alternate.active, true);
  assert.equal(deck.active, false);
  game.player.x = alternate.x + 140;
  { const t = Math.max(0, Math.min(1, 140 / alternate.transitionRampLength)); const eased = t*t*(3-2*t); game.player.y = ground + (alternate.platformY-ground)*eased; }
  game.player.bypassRouteId = alternate.id;
  system.update(0);
  assert.equal(state.escape.alternateRouteStarted, true);
  game.player.x = alternate.x + alternate.w + 20;
  game.player.y = ground;
  system.update(0);
  assert.equal(state.escape.riverCrossed, true);
  assert.equal(state.escape.alternateRouteCompleted, true);
});

test('one primary objective adapter maps every R33 state to one non-competing HUD instruction', () => {
  assert.equal(getChapterOneObjectivePresentation({ phase: 'evacuation', escape: {} }).title, 'ПОКИНУТЬ РАКЕТНУЮ БАЗУ');
  assert.equal(getChapterOneObjectivePresentation({ phase: 'evacuation', escape: { outerCompoundEntered: true } }).title, 'ДОБРАТЬСЯ ДО ВНЕШНЕГО ПЕРИМЕТРА');
  assert.equal(getChapterOneObjectivePresentation({ phase: 'evacuation', escape: { outerCompoundEntered: true, outerCompoundReached: true } }).title, 'НАЙТИ СПОСОБ ПЕРЕСЕЧЬ РЕКУ');
  assert.equal(getChapterOneObjectivePresentation({ phase: 'riverApproach', bridge: { motorAvailable: false } }).title, 'ИСПОЛЬЗОВАТЬ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД');
  assert.equal(getChapterOneObjectivePresentation({ phase: 'bridgeLowering' }).title, 'ОПУСТИТЬ ПОДЪЁМНЫЙ МОСТ');
  assert.equal(getChapterOneObjectivePresentation({ phase: 'bridgeLowering', bridge: { motorAvailable: false } }).title, 'ИСПОЛЬЗОВАТЬ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД');
  assert.equal(getChapterOneObjectivePresentation({ phase: 'bridgePassable' }).title, 'ДОБРАТЬСЯ ДО ПРОТИВОПОЛОЖНОГО БЕРЕГА');
});

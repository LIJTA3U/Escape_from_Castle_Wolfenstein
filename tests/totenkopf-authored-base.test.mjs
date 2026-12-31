import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignSaveSystem, DEFAULT_CAMPAIGN_SAVE } from '../js/modules/story/campaign-save.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { createRocketSabotageSequence } from '../js/modules/story/rocket-sabotage-sequence.js';
import { createTotenkopfBaseRuntime } from '../js/modules/story/totenkopf-base-system.js';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';

function createStoryHarness() {
  let value = null;
  const storage = { getItem: () => value, setItem: (_key, next) => { value = next; } };
  const campaign = createCampaignSaveSystem({ storage });
  const unlocked = [];
  const director = createStoryChapterDirector({
    campaignSave: campaign,
    progressionSystem: { recordAction: action => { unlocked.push(action); return { id: action }; } }
  });
  director.updateDistance(6000, 'story');
  const debug = {
    getSnapshot: () => director.getSnapshot(),
    dispatch: (name, payload) => director.dispatch(name, payload),
    createRocketSabotageSequence: options => createRocketSabotageSequence({ chapterDirector: director, ...options })
  };
  return { campaign, director, unlocked, runtime: { debug, getCampaignSave: () => campaign.getState() } };
}

function createTestWorld() {
  const game = {
    mode: 'story', distance: 5999, player: { x: 190, y: 590, w: 40, h: 66, floorIndex: 0, damagePulse: 0 },
    buildings: [], obstacles: [], enemies: [], visualFx: [], particles: [], notice: '', score: 0, shake: 0, flash: 0
  };
  let nextId = 1;
  const widths = { 1: 930, 4: 1040, 8: 940, 5: 780 };
  const spawnBuilding = (type, offset) => {
    const w = widths[type];
    const x = Math.max(1280 + offset, ...game.buildings.map(building => building.x + building.w + 112), 1280 + offset);
    const building = {
      id: nextId++, x, w, buildingType: type, storyRole: null,
      floorYs: type === 4 ? [590, 430] : [590], top: type === 4 ? 270 : 438,
      doors: [], rooms: [], stairLinks: [], remaining: 0
    };
    game.buildings.push(building);
    if (type === 8) {
      for (let i = 0; i < 3; i++) game.obstacles.push({ id: `tesla-${building.id}-${i}`, type: 'tesla_generator', buildingId: building.id, x: x + 170 + i * 300, y: 590, w: 70, h: 112, hp: 8, maxHp: 8, floorY: 590, dead: false });
    }
    if (type === 5) game.obstacles.push({ id: `radio-${building.id}`, type: 'radio_control_center', buildingId: building.id, x: x + 330, y: 384, w: 124, h: 54, hp: 6, maxHp: 6, floorY: 590, dead: false });
    return building;
  };
  return { game, spawnBuilding };
}

test('Story Mode spawns one authored four-building Totenkopf facility at 6000 m, not before', () => {
  const { runtime } = createStoryHarness();
  const { game, spawnBuilding } = createTestWorld();
  let guardSerial = 0;
  const spawnEnemy = (_offset, type, meta = {}) => {
    const enemy = { id: `test-command-guard-${++guardSerial}`, type, x: meta.x ?? 0,
      y: meta.floorY ?? 590, floorY: meta.floorY ?? 590, floorIndex: meta.floorIndex ?? 0,
      w: 42, h: 78, buildingId: meta.buildingId ?? null, dead: false };
    game.enemies.push(enemy);
    return enemy;
  };
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, spawnEnemy, storyRuntime: runtime, ground: 590, documentRef: null });
  base.update(.016);
  assert.equal(base.getSnapshot().spawned, false);
  assert.equal(game.buildings.length, 0);
  game.distance = 6000;
  base.update(.016);
  assert.equal(base.getSnapshot().spawned, true);
  assert.equal(game.buildings.length, 4);
  assert.deepEqual(game.buildings.map(item => item.storyRole), [
    'industrial-approach', 'rocket-command', 'tesla-laboratory', 'radio-bunker'
  ]);
  assert.equal(game.obstacles.filter(item => item.type === 'rocket_control_console').length, 1);
  assert.equal(game.obstacles.filter(item => item.type === 'totenkopf_v2').length, 1);
  const command = game.buildings.find(item => item.storyRole === 'rocket-command');
  const missile = game.obstacles.find(item => item.type === 'totenkopf_v2');
  assert.ok(command.storyRocketSilo, 'rocket command must own its authored missile shaft');
  assert.equal(command.top, 222, 'the command hall roof is raised to make the building taller');
  assert.equal(game.enemies.filter(enemy => enemy.storyCommandGuard).length, 5,
    'five additional alert guards occupy the command hall');
  assert.ok(game.enemies.filter(enemy => enemy.storyCommandGuard).every(enemy =>
    enemy.buildingId === command.id && enemy.floorY === 430));
  assert.ok(command.storyRocketSilo.topY < command.top, 'silo rises above the ordinary roofline');
  assert.equal(missile.renderedInBuilding, true, 'missile is rendered as part of the launch hall, not in the service yard');
  assert.equal(missile.buildingId, command.id);
  assert.ok(missile.x >= command.x && missile.x + missile.w <= command.x + command.w);
  assert.equal(game.obstacles.filter(item => item.type === 'totenkopf_outer_exit').length, 1);
  base.dispose();
});

test('Main Control Room is discovered by proximity; V2 sabotage can be interrupted and retried once', () => {
  const { runtime, director, unlocked } = createStoryHarness();
  const { game, spawnBuilding } = createTestWorld();
  const bus = createPerceptionEventBus();
  const alarms = [];
  bus.subscribe('alarm', event => alarms.push(event));
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime, perceptionEventBus: bus,
    ground: 590, documentRef: null, playExplosion: () => {} });
  game.distance = 6000;
  base.update(.016);
  const consoleObject = game.obstacles.find(item => item.type === 'rocket_control_console');
  game.player.x = consoleObject.x + consoleObject.w * .5 - game.player.w * .5;
  game.player.y = consoleObject.floorY;
  game.player.floorIndex = consoleObject.floorIndex;
  base.update(.016);
  assert.equal(director.getSnapshot().phase, 'rocketControlReached');
  assert.ok(director.getSnapshot().completedObjectives.includes('locate-main-control-room'));

  assert.equal(base.handleInteract(), true);
  base.update(2.1);
  game.player.x += 260;
  base.update(.016);
  assert.equal(base.getSnapshot().sabotage.status, 'idle');
  assert.equal(director.getSnapshot().main.rocketDestroyed, false);

  game.player.x = consoleObject.x + consoleObject.w * .5 - game.player.w * .5;
  assert.equal(base.handleInteract(), true);
  base.update(2.25);
  base.update(2.25);
  assert.equal(director.getSnapshot().phase, 'evacuation');
  assert.equal(director.getSnapshot().main.rocketLaunchPrevented, true);
  assert.equal(game.obstacles.find(item => item.type === 'totenkopf_v2').destroyed, true);
  assert.equal(game.buildings.find(item => item.storyRole === 'rocket-command').storyRocketSilo.rocketDestroyed, true);
  assert.equal(game.visualFx.filter(effect => effect.kind === 'totenkopfRocketBlast').length, 2,
    'the two reserve rockets in the visible shaft each produce their own explosion');
  assert.equal(game.visualFx.filter(effect => effect.kind === 'blast').length, 1,
    'the primary V2 also explodes during player sabotage');
  assert.equal(game.storyRocketYardDestroyed, true, 'the persistent rocket-yard backdrop switches to wrecked missiles');
  assert.equal(alarms.length, 1);
  assert.deepEqual(unlocked, ['rocket_system_destroyed']);
  base.dispose();
});

test('outer compound objective is confirmed only after V2 is destroyed and only once', () => {
  const { runtime, director } = createStoryHarness();
  const { game, spawnBuilding } = createTestWorld();
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime, ground: 590, documentRef: null });
  game.distance = 6000;
  base.update(.016);
  const consoleObject = game.obstacles.find(item => item.type === 'rocket_control_console');
  game.player.x = consoleObject.x + consoleObject.w * .5 - game.player.w * .5;
  game.player.y = consoleObject.floorY; game.player.floorIndex = 1;
  base.update(.016);
  base.handleInteract(); base.update(4.5);
  const entry = game.obstacles.find(item => item.type === 'totenkopf_outer_exit');
  game.player.x = entry.x + entry.w * .5 - game.player.w * .5;
  game.player.y = 590; game.player.floorIndex = 0;
  base.update(.016);
  assert.equal(director.getSnapshot().escape.outerCompoundEntered, true);
  assert.equal(director.getSnapshot().escape.outerCompoundReached, false, 'entering is not the final perimeter exit');
  const routes = game.obstacles.filter(item => item.storyEvacuationRoute === true);
  assert.deepEqual(routes.map(route => route.storyEvacRouteId).sort(), ['north-wall', 'service-ditch']);
  assert.ok(game.obstacles.some(item => item.type === 'story_outer_wall'));
  const northWall = game.obstacles.find(item => item.type === 'story_outer_wall');
  assert.ok(northWall.x > game.player.x + game.player.w + 250,
    'the north wall is constructed well ahead of the exit trigger, not around the player');
  assert.ok(game.obstacles.some(item => item.type === 'story_outer_tower'));
  const gate = game.obstacles.find(item => item.type === 'story_outer_compound_gate');
  game.player.x = gate.x + gate.w * .5 - game.player.w * .5;
  game.player.y = 590; game.player.floorIndex = 0;
  game.player.storyEvacRouteId = 'service-ditch';
  base.update(.016);
  assert.equal(director.getSnapshot().escape.outerCompoundReached, true);
  assert.equal(director.getSnapshot().escape.routeId, 'service-ditch');
  assert.ok(director.getSnapshot().completedObjectives.includes('reach-outer-compound'));
  base.update(.016);
  assert.equal(director.getSnapshot().completedObjectives.filter(id => id === 'reach-outer-compound').length, 1);
  base.dispose();
});

test('destroying the marked Tesla generator disables only its two linked barriers', () => {
  const { runtime, director } = createStoryHarness();
  const { game, spawnBuilding } = createTestWorld();
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime, ground: 590, documentRef: null });
  game.distance = 6000;
  base.update(.016);
  const powered = game.obstacles.filter(item => item.storyPoweredDevice);
  assert.equal(powered.length, 2);
  assert.ok(powered.every(item => item.active));
  const primary = game.obstacles.find(item => item.storyObjectiveId === 'totenkopf-tesla-generator');
  primary.dead = true;
  base.update(.016);
  assert.equal(director.getSnapshot().optional.teslaGeneratorDestroyed, true);
  assert.ok(powered.every(item => item.disabledPermanently && item.active === false));
  assert.equal(game.obstacles.filter(item => item.type === 'tesla_generator' && item.dead).length, 1);
  base.dispose();
});

test('radio centre event updates the story objective while the shared radio system keeps ownership of enemy response', () => {
  const { runtime, director } = createStoryHarness();
  const { game, spawnBuilding } = createTestWorld();
  const bus = createPerceptionEventBus();
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime, perceptionEventBus: bus, ground: 590, documentRef: null });
  game.distance = 6000;
  base.update(.016);
  const center = game.obstacles.find(item => item.storyObjectiveId === 'totenkopf-radio-centre');
  bus.emit({ type: 'radio', kind: 'radio-control-destroyed', x: center.x + center.w * .5, y: center.y + center.h * .5, floorY: 590, range: 1280, ttl: 7.5 });
  assert.equal(director.getSnapshot().optional.radioCentreDestroyed, true);
  assert.ok(director.getSnapshot().completedObjectives.includes('radio-centre-disabled'));
  base.dispose();
});


test('optional Totenkopf systems can be disabled before the Main Control Room is discovered', () => {
  const { runtime, director } = createStoryHarness();
  const { game, spawnBuilding } = createTestWorld();
  const bus = createPerceptionEventBus();
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime,
    perceptionEventBus: bus, ground: 590, documentRef: null });
  game.distance = 6000;
  base.update(.016);
  assert.equal(director.getSnapshot().phase, 'baseEntered');

  const primary = game.obstacles.find(item => item.storyObjectiveId === 'totenkopf-tesla-generator');
  primary.dead = true;
  base.update(.016);
  assert.equal(director.getSnapshot().optional.teslaGeneratorDestroyed, true);
  assert.equal(director.getSnapshot().phase, 'baseEntered', 'optional objective must not force main progression');

  const center = game.obstacles.find(item => item.storyObjectiveId === 'totenkopf-radio-centre');
  bus.emit({ type: 'radio', kind: 'radio-control-destroyed', x: center.x + center.w * .5,
    y: center.y + center.h * .5, floorY: 590, range: 1280, ttl: 7.5 });
  assert.equal(director.getSnapshot().optional.radioCentreDestroyed, true);
  assert.equal(director.getSnapshot().phase, 'baseEntered');

  const consoleObject = game.obstacles.find(item => item.type === 'rocket_control_console');
  game.player.x = consoleObject.x + consoleObject.w * .5 - game.player.w * .5;
  game.player.y = consoleObject.floorY; game.player.floorIndex = consoleObject.floorIndex;
  base.update(.016);
  assert.equal(director.getSnapshot().phase, 'rocketControlReached');
  base.dispose();
});


test('restored Totenkopf destruction reinstates full alert, radio disruption and disabled Tesla circuit without replaying effects', () => {
  const saved = JSON.parse(JSON.stringify(DEFAULT_CAMPAIGN_SAVE));
  saved.phase = 'evacuation';
  saved.main.rocketControlReached = true;
  saved.main.selfDestructArmed = true;
  saved.main.rocketDestroyed = true;
  saved.main.rocketLaunchPrevented = true;
  saved.optional.teslaGeneratorDestroyed = true;
  saved.optional.radioCentreDestroyed = true;
  saved.escape.outerCompoundEntered = true;
  saved.escape.outerCompoundReached = true;
  saved.escape.routeId = 'service-ditch';
  const store = { value: JSON.stringify(saved), getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
  const campaign = createCampaignSaveSystem({ storage: store });
  const director = createStoryChapterDirector({ campaignSave: campaign });
  const runtime = { debug: {
    getSnapshot: () => director.getSnapshot(),
    dispatch: (name, payload) => director.dispatch(name, payload),
    createRocketSabotageSequence: options => createRocketSabotageSequence({ chapterDirector: director, ...options })
  }, getCampaignSave: () => campaign.getState() };
  const { game, spawnBuilding } = createTestWorld();
  const enemy = { x: 5000, y: 590, w: 60, h: 90, floorY: 590, dead: false, alerted: false };
  game.enemies.push(enemy);
  const bus = createPerceptionEventBus();
  bus.subscribe('alarm', event => { enemy.alerted = Math.abs(enemy.x - event.x) <= event.range; });
  bus.subscribe('radio', event => { enemy.radioDisrupted = event.kind === 'radio-control-destroyed'; });
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime,
    perceptionEventBus: bus, ground: 590, documentRef: null });
  game.distance = 6000;
  base.update(.016);
  assert.equal(base.getSnapshot().rocketDestroyed, true);
  assert.equal(game.obstacles.find(item => item.type === 'totenkopf_v2').destroyed, true);
  assert.equal(game.buildings.find(item => item.storyRole === 'rocket-command').storyRocketSilo.rocketDestroyed, true,
    'reloaded campaign keeps the V2 shaft in its destroyed state');
  assert.equal(game.obstacles.find(item => item.type === 'rocket_control_console').dead, true);
  assert.ok(game.obstacles.filter(item => item.storyPoweredDevice).every(item => item.disabledPermanently));
  assert.equal(game.obstacles.find(item => item.type === 'radio_control_center').dead, true);
  assert.equal(game.obstacles.find(item => item.type === 'totenkopf_outer_exit').triggered, true);
  assert.equal(enemy.alerted, true);
  assert.equal(enemy.radioDisrupted, true);
  assert.equal(game.visualFx.length, 0, 'loading a destroyed base must not replay its explosion');
  base.dispose();
});

test('random spawns are suppressed inside the authored Totenkopf distance band', () => {
  const state = { mode: 'story', distance: 6100, spawnTimer: 0, coverTimer: 0, healthNext: 0, nextBuildingDistance: 0, pickups: [] };
  const calls = [];
  const spawn = name => () => { calls.push(name); return true; };
  const system = createWorldSpawnSystem({ getState: () => state, random: () => 1, rand: () => 1,
    spawnEncounter: spawn('encounter'), spawnCover: spawn('cover'), spawnPickup: spawn('pickup'), spawnBuilding: spawn('building') });
  system.updateSpawning(.1);
  assert.deepEqual(calls, []);
  assert.ok(state.nextBuildingDistance > state.distance);
  state.distance = 6700;
  system.updateSpawning(.1);
  assert.ok(calls.length > 0);
});


test('R37 yard-positioned V2 world snapshots migrate into the R38 command-building shaft', () => {
  const { game, spawnBuilding } = createTestWorld();
  const { runtime } = createStoryHarness();
  const base = createTotenkopfBaseRuntime({ game, spawnBuilding, storyRuntime: runtime, ground: 590, documentRef: null });
  game.distance = 6000;
  base.update(.016);
  const command = game.buildings.find(item => item.storyRole === 'rocket-command');
  const rocket = game.obstacles.find(item => item.type === 'totenkopf_v2');
  assert.ok(command && rocket);
  delete command.storyRocketSilo;
  rocket.x = command.x + command.w + 72;
  rocket.y = 344;
  rocket.renderedInBuilding = false;
  assert.equal(base.adoptRestoredWorld(), true);
  assert.equal(rocket.renderedInBuilding, true);
  assert.equal(rocket.buildingId, command.id);
  assert.equal(rocket.x + rocket.w * .5, command.x + command.w * .565);
  assert.equal(command.storyRocketSilo.rocketDestroyed, false);
  base.dispose();
});

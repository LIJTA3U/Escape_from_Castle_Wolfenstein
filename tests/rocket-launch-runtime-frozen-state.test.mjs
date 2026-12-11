import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameState } from '../js/modules/core/game-state.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { weapons } from '../js/modules/core/game-config.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createStoryGameplayRuntime } from '../js/modules/story/story-game-runtime.js';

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
    player: createPlayerState({ x: 210, y: 590 }), weapons: weapons.map(item => ({ ...item })),
    weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, notice: ''
  };
  const bindings = Object.fromEntries(Object.entries(state).map(([key]) => [key, {
    get: () => state[key], set: value => { state[key] = value; }
  }]));
  return createGameState(bindings);
}

test('rocket-base full-alert transition works with the sealed production game-state facade', () => {
  const game = createBoundGameState();
  let nextId = 0;
  let nextX = 1360;
  const spawnBuilding = (type) => {
    const building = createBuildingBlueprint(++nextId, nextX, type, 590, () => .99);
    nextX += building.w + 112;
    game.buildings.push(building);
    return building;
  };
  const runtime = createStoryGameplayRuntime({
    game,
    width: 1280,
    ground: 590,
    spawnBuilding,
    spawnEnemy: () => null,
    playerBox: () => ({ x: game.player.x, y: game.player.y - game.player.h, w: game.player.w, h: game.player.h }),
    rectHit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    createPlayerState: ({ x, y }) => createPlayerState({ x, y }),
    documentRef: null,
    windowRef: null
  });

  game.distance = 6000;
  runtime.storyRuntime.updateDistance(6000, 'story');
  assert.doesNotThrow(() => runtime.update(.016));
  assert.equal(typeof runtime.river?.getBridgeScene, 'function');
  const consoleObject = game.obstacles.find(item => item.type === 'rocket_control_console');
  assert.ok(consoleObject);
  game.player.x = consoleObject.x + consoleObject.w * .5 - game.player.w * .5;
  game.player.y = consoleObject.floorY;
  game.player.floorIndex = consoleObject.floorIndex;
  assert.doesNotThrow(() => runtime.update(.016));
  assert.equal(runtime.storyRuntime.debug.getSnapshot().phase, 'rocketControlReached');
  assert.equal(runtime.handleInteract(), true);
  assert.doesNotThrow(() => runtime.update(4.5));
  assert.equal(runtime.storyRuntime.getCampaignSave().alertState, 'EVACUATION');
  assert.equal(runtime.storyRuntime.getCampaignSave().main.rocketDestroyed, true);
  assert.ok(game.buildings.find(item => item.storyRole === 'rocket-command')?.storyRocketSilo);
  assert.equal(game.storyEmergencyLighting, undefined, 'story alert effects do not append ad-hoc keys to sealed game state');
  runtime.dispose();
});

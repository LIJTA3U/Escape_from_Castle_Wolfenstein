import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnvironmentUpdateSystem } from '../js/modules/world/environment-update-system.js';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createDogPerceptionSystem } from '../js/modules/enemies/dog-perception.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { enemyTypes, weapons } from '../js/modules/core/game-config.js';
import { createDeveloperConsole } from '../js/modules/ui/developer-console.js';

const GROUND = 590;
const quiet = () => {};

test('backward world scroll moves covers, props and street enemies away from the player', () => {
  const cover = { x: 800, y: GROUND, w: 142, h: 96 };
  const obstacle = { x: 1000, y: GROUND, w: 70, h: 50, type: 'barrel' };
  const pickup = { x: 1150, y: 520, w: 30, h: 30 };
  const game = { covers: [cover], obstacles: [obstacle], pickups: [pickup], hazards: [], buildings: [], gameClock: 0 };
  const environment = createEnvironmentUpdateSystem({
    game, worldSpawnSystem: { updateObstacleAnimation() {} }, scanSearchlights() {},
    getPlayerTarget() {}, getSearchlightPose() {}, pointInSearchlight() {}, isWorldBlocked() {}
  });
  environment.update({ dt: 1 / 60, scroll: -30 });
  assert.equal(cover.x, 830);
  assert.equal(obstacle.x, 1030);
  assert.equal(pickup.x, 1180);

  const enemy = { type: 0, x: 800, y: GROUND, floorY: GROUND, w: 60, h: 96,
    stun: 0, fireCooldown: 1, dead: false };
  const player = { x: 210, y: GROUND, w: 42, h: 86, floorIndex: 0, onGround: true };
  const enemiesGame = { player, enemies: [enemy], buildings: [], covers: [], obstacles: [],
    enemyBullets: [], visualFx: [], meleeCooldown: 0, damageCooldown: 1, notice: '', gameClock: 0 };
  const aiSystem = {
    update: () => ({ sameLevel: true, hidden: true, dx: 500, canAttack: false }),
    updateBuildingNavigation() {}
  };
  const attackRuntime = {
    updateDog: quiet, updateHunter: quiet, updateSniffer: quiet, updateLooper: quiet,
    updateUberMutant: quiet, updateRanged: quiet, updateSSKnife: quiet
  };
  const updateEnemies = createEnemyUpdateSystem({
    game: enemiesGame, enemyTypes, aiSystem, attackRuntime, ground: GROUND,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    hiddenBy: () => true, hurt: quiet, addParticles: quiet, sfxGeist: quiet, tone: quiet,
    resolveActorCoverCollision: () => false, rectHit: () => false
  });
  updateEnemies.update({ dt: 1 / 60, scroll: -30 });
  assert.equal(enemy.x, 830, 'ground enemies and world props receive the same signed scroll delta');
});

test('a nearby dog hears a real player gunshot even when a wall attenuates the sound', () => {
  const senses = createDogPerceptionSystem();
  const player = { x: 210, y: GROUND, w: 42, h: 86, onGround: true, floorIndex: 0,
    facing: 1, reloadTimer: 0, panzerLoadTimer: 0, emptyClickCooldown: 0 };
  const game = { state: 'playing', player, weapons: weapons.map(item => ({ ...item })), weaponIndex: 0,
    attackCooldown: 0, keys: {}, enemies: [], obstacles: [], bullets: [], enemyBullets: [],
    visualFx: [], muzzleFlashes: [], damageCooldown: 0, shake: 0, flash: 0, notice: '' };
  const actions = createPlayerActions({
    game, ground: GROUND, dogPerceptionSystem: senses,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: () => GROUND
  });
  actions.shoot();
  assert.equal(senses.sounds.length, 1);
  assert.equal(senses.sounds[0].kind, 'gunfire');
  assert.equal(senses.sounds[0].x, player.x + player.w * 0.5);
  assert.ok(senses.sounds[0].radius >= 640);

  const dog = { type: 7, x: 660, y: GROUND, w: 70, h: 64, floorY: GROUND };
  const perception = senses.sense(dog, { isWorldBlocked: () => true });
  assert.equal(perception.heard?.kind, 'gunfire', 'the wall attenuates but does not erase a nearby gunshot');
  const dogAI = createDogAISystem({ random: () => 0.5 });
  const decision = dogAI.update(dog, { dt: 0.1, player, visible: false, sameLevel: true, heard: perception.heard });
  assert.equal(dog.dogState, 'investigate');
  assert.equal(decision.canAttack, false, 'hearing triggers investigation rather than a blind attack');
});

test('the three-storey Black Sun Keep receives its unique top-floor reliquary', () => {
  const keep = createBuildingBlueprint(77, 100, 6, GROUND, () => 0.5);
  assert.equal(keep.floorYs.length, 3);
  const reliquary = keep.interiorLayout.decor.find(item => item.kind === 'black_sun_reliquary');
  assert.ok(reliquary, 'the new interior object is placed in the generated layout');
  assert.equal(reliquary.floor, 2, 'the reliquary is reserved for the third floor');
});

test('Grenadier renderer keeps the main-build arm orientation and integrated launcher details', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  assert.match(source, /Left arm is a heavy claw; right arm is visibly fused to a steel grenade launcher/);
  assert.match(source, /Small, riveted elbow guard and a reinforced cuff protect the exposed claw arm/);
  assert.match(source, /Layered shoulder and forearm plates follow the launcher-side arm/);
  assert.match(source, /Exposed Winter-Soldier-style prosthetic rails run under the integrated cannon/);
  assert.match(source, /Cannon feed block and heat-sink ribs sit above the forearm receiver/);
  assert.match(source, /integrated cannon is the terminal tool/);
  assert.doesNotMatch(source, /Mechanical gripping hand/);
});

test('WolfGame console supports grouped enemy waves and explicit cover variants', () => {
  const game = { player: { x: 210, w: 42 }, enemies: [], obstacles: [], covers: [], pickups: [], buildings: [] };
  const enemySpawnOffsets = [];
  const coverCalls = [];
  const building = { id: 41, x: 500, w: 800, buildingType: 8, floorYs: [590, 445, 300],
    rooms: [{ floor: 2, x0: 100, x1: 400 }] };
  const buildingCalls = [];
  const windowRef = {};
  const api = createDeveloperConsole({
    windowRef, game, enemyTypes, weapons: weapons.map(weapon => ({ ...weapon })), documentRef: null,
    spawnEnemy: (offset, type, options) => {
      enemySpawnOffsets.push({ offset, type, options });
      return { x: 1280 + offset, type };
    },
    spawnCover: (offset, kind) => {
      coverCalls.push({ offset, kind });
      game.covers.push({ x: 1280 + offset, w: 142, kind });
      return true;
    },
    buildingPopulation: { spawnBuilding: (kind, offset) => { buildingCalls.push({ kind, offset }); game.buildings.push(building); return building; } }
  });
  assert.ok(api);
  const group = api.spawnEnemyGroup('ss', 3, 70);
  assert.equal(group.length, 3);
  assert.deepEqual(enemySpawnOffsets.map(item => item.offset), [90, 160, 230]);
  assert.ok(group.every(item => item.type === 8));
  assert.equal(api.spawnWave, api.spawnEnemyGroup);

  api.spawnCover('armoured_emplacement', 45);
  api.spawnCover(60, 'bunker');
  assert.deepEqual(coverCalls, [
    { offset: 45, kind: 'armoured_emplacement' },
    { offset: 60, kind: 'bunker' }
  ]);
  assert.ok(api.list().interiorDecor.includes('black_sun_reliquary'));
  assert.ok(api.list().interiorDecor.includes('field_radio'));
  assert.match(api.help().spawnEnemy, /spawnEnemyGroup/);
  assert.equal(api.spawnRadioBunker(230), building);
  assert.deepEqual(buildingCalls, [{ kind: 5, offset: 230 }]);
  const upperFloorEnemy = api.spawnEnemyOnFloor('sniffer', building.id, 2, 250);
  assert.equal(upperFloorEnemy.type, 13);
  assert.deepEqual(enemySpawnOffsets.at(-1), { offset: 90, type: 13, options: { buildingId: 41, floorY: 300, floorIndex: 2, x: 750, xOffset: 90, alerted: true } });
  assert.throws(() => api.spawnEnemyOnFloor('sniffer', building.id, 9), /floor must be between/);

  const player = { hp: 2, maxHp: 5, armor: 0, maxArmor: 100 };
  game.player = player;
  assert.deepEqual(api.setPlayerVitals({ hp: 5, armor: 70 }), { hp: 5, armor: 70 });
  assert.deepEqual(api.setWeaponAmmo('mp40', { ammo: 20, reloads: 2 }),
    { name: 'MP40', ammo: 20, reloads: 2 });
  assert.throws(() => api.setPlayerVitals({ hp: 6 }), /hp must be between/);
});


test('WolfGame exposes authored Totenkopf facility and chapter debug spawns only in Story Mode', () => {
  const game = { mode: 'story', player: { x: 210, w: 42 }, enemies: [], obstacles: [], covers: [], pickups: [], buildings: [] };
  const facilities = [
    { id: 1, storyRole: 'industrial-approach' },
    { id: 2, storyRole: 'rocket-command' },
    { id: 3, storyRole: 'tesla-laboratory' },
    { id: 4, storyRole: 'radio-bunker' }
  ];
  const calls = [];
  let objectiveEvents = 0;
  const debug = {
    spawnTotenkopf() { calls.push('base'); return facilities; },
    spawnRocketSilo() { calls.push('rocket'); return facilities[1]; },
    spawnRiver() { calls.push('river'); return { id: 'river' }; },
    spawnSawmill() { calls.push('sawmill'); return { id: 'sawmill' }; },
    spawnKessler() { calls.push('kessler'); return { id: 'kessler' }; },
    getStatus() { return { phase: 'approach' }; },
    dispatch() { objectiveEvents += 1; return true; }
  };
  const api = createDeveloperConsole({
    windowRef: {}, game, enemyTypes, weapons: weapons.map(item => ({ ...item })), documentRef: null,
    spawnEnemy: () => null, spawnCover: () => true,
    buildingPopulation: { spawnBuilding: () => null }, storyGameplay: { debug }
  });
  assert.deepEqual(api.spawnTotenkopfBase(), facilities);
  assert.equal(api.spawnTotenkopfFacility('industrial'), facilities[0]);
  assert.equal(api.spawnTotenkopfFacility('rocket-hall'), facilities[1]);
  assert.equal(api.spawnTotenkopfFacility('tesla-laboratory'), facilities[2]);
  assert.equal(api.spawnTotenkopfFacility('radio'), facilities[3]);
  assert.equal(api.spawnTotenkopfRocketHall(), facilities[1]);
  assert.deepEqual(api.spawnStoryRiver(), { id: 'river' });
  assert.deepEqual(api.spawnSawmill(), { id: 'sawmill' });
  assert.deepEqual(api.spawnKessler(), { id: 'kessler' });
  assert.deepEqual(api.getStoryStatus(), { phase: 'approach' });
  assert.deepEqual(calls, ['base', 'base', 'base', 'base', 'base', 'rocket', 'river', 'sawmill', 'kessler']);
  assert.equal(objectiveEvents, 0, 'developer placement never dispatches completion events');
  assert.match(api.help().storySpawns, /spawnTotenkopfBase/);
  assert.match(api.help().storySpawns, /spawnTotenkopfIndustrialApproach/);
  assert.match(api.help().storySpawns, /spawnRocketSilo/);
  assert.ok(api.list().buildings.includes('totenkopf_v2_silo'));

  game.mode = 'endless';
  assert.throws(() => api.spawnTotenkopfBase(), /require Story Mode/);
  assert.throws(() => api.spawnStoryRiver(), /require Story Mode/);
});

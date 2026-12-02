import test from 'node:test';
import assert from 'node:assert/strict';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { createDogPerceptionSystem } from '../js/modules/enemies/dog-perception.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { createPlayerSignatureSystem } from '../js/modules/player/player-signature-system.js';
import { createStealthLightingSystem } from '../js/modules/world/stealth-lighting-system.js';
import { createStealthLightingRenderer } from '../js/modules/world/stealth-lighting-renderer.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { createWeaponRuntime, resetWeaponRuntime } from '../js/modules/weapons/weapon-runtime.js';
import { weapons } from '../js/modules/core/game-config.js';

const GROUND = 590;
const quiet = () => {};

function createPlayer() {
  return { x: 210, y: GROUND, w: 42, h: 86, onGround: true, floorIndex: 0,
    facing: 1, reloadTimer: 0, panzerLoadTimer: 0, emptyClickCooldown: 0,
    crouch: false, vx: 0, sprintEnergy: 100, exhausted: 0, hp: 4, maxHp: 4 };
}

function createGame(player = createPlayer()) {
  return { state: 'playing', player, weapons: weapons.map(item => ({ ...item })), weaponIndex: 0,
    attackCooldown: 0, meleeCooldown: 0, keys: {}, enemies: [], buildings: [], covers: [], obstacles: [],
    pickups: [], bullets: [], enemyBullets: [], visualFx: [], muzzleFlashes: [], damageCooldown: 0,
    shake: 0, flash: 0, notice: '', score: 0, worldSpeed: 0, worldOffset: 0 };
}

test('dynamic lighting lowers exposure in dark rooms and cover, and raises it near fixtures', () => {
  const player = createPlayer();
  const building = { x: 100, w: 620, floorYs: [GROUND], interiorLayout: { decor: [] } };
  const lighting = createStealthLightingSystem({ ground: GROUND });
  const dark = lighting.update({ player, buildings: [building], covers: [], obstacles: [], visualFx: [] });
  assert.equal(dark.inBuilding, true);
  assert.equal(dark.exposure, 17);

  const lampRoom = { ...building, interiorLayout: { decor: [{ kind: 'signal_lamp', floor: 0, center: player.x + 21 - 100 }] } };
  const lit = lighting.update({ player, buildings: [lampRoom], covers: [], obstacles: [], visualFx: [] });
  assert.ok(lit.exposure > dark.exposure);
  assert.equal(lit.source, 'signal lamp');

  const shadow = lighting.update({ player, buildings: [], covers: [{ x: 190, w: 100, high: true, h: 90 }], obstacles: [], visualFx: [] });
  assert.ok(shadow.exposure < 39);
  assert.equal(shadow.inShadow, true);
});

test('searchlight beam changes actual player visibility but solid occlusion preserves shadow', () => {
  const player = createPlayer();
  const obstacle = { type: 'searchlight', x: 0, y: 0, w: 58, h: 196, dead: false };
  const options = { player, buildings: [], covers: [], obstacles: [obstacle], visualFx: [], clock: 10 };
  const exposed = createStealthLightingSystem({ ground: GROUND,
    getPose: () => ({ x: 200, y: 500, angle: 0, secondaryAngle: 0 }),
    pointInSearchlight: () => true });
  const inBeam = exposed.update(options);
  assert.equal(inBeam.inSearchlight, true);
  assert.equal(inBeam.exposure, 100);

  const blocked = createStealthLightingSystem({ ground: GROUND,
    getPose: () => ({ x: 200, y: 500, angle: 0, secondaryAngle: 0 }),
    pointInSearchlight: () => true, isWorldBlocked: () => true });
  assert.equal(blocked.update(options).inSearchlight, false);
});

test('dynamic lighting renderer shades dark interiors and draws local fixture light pools', () => {
  const calls = { fills: 0, gradients: 0, clips: 0 };
  const ctx = {
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() { calls.clips++; },
    fillRect() { calls.fills++; },
    createRadialGradient() {
      calls.gradients++;
      return { addColorStop() {} };
    }
  };
  const player = createPlayer();
  const building = { x: 100, w: 620, top: 350, floorYs: [GROUND], interiorLayout: {
    decor: [{ kind: 'signal_lamp', floor: 0, center: player.x + 21 - 100, index: 0 }]
  } };
  const game = { player, buildings: [building], obstacles: [], gameClock: 1 };
  const renderer = createStealthLightingRenderer({ ctx, game,
    getLightingState: () => ({ exposure: 17, inBuilding: true, inShadow: false }) });
  assert.equal(renderer.draw(), true);
  assert.ok(calls.clips > 0, 'darkness is clipped to the current room/storey');
  assert.ok(calls.fills > 1, 'the room receives an ambient darkening pass and a light pool');
  assert.ok(calls.gradients > 0, 'lamps render a soft radial illumination');
});

test('player visibility multiplier uses dynamic light exposure instead of a HUD-only reading', () => {
  const bus = createPerceptionEventBus();
  const signature = createPlayerSignatureSystem({ eventBus: bus, ground: GROUND });
  const player = { ...createPlayer(), crouch: true };
  const game = { worldSpeed: 0, worldOffset: 0, keys: {}, enemies: [] };
  const hidden = signature.update(.016, { player, game, lighting: { exposure: 0, source: 'dark', inShadow: true } });
  const illuminated = signature.update(.016, { player, game, lighting: { exposure: 100, source: 'searchlight', inSearchlight: true } });
  assert.ok(illuminated.visibilityLevel > hidden.visibilityLevel);
  assert.equal(illuminated.inSearchlight, true);
  signature.destroy();
});

test('dog hearing and scent both receive live player events through the shared perception bus', () => {
  const bus = createPerceptionEventBus();
  const senses = createDogPerceptionSystem();
  bus.subscribe('noise', event => senses.emitNoise(event));
  const dogAI = createDogAISystem({ random: () => .5 });
  const player = createPlayer();
  const dog = { type: 7, x: 360, y: GROUND, w: 70, h: 64, floorY: GROUND };

  senses.update(.2, player, { floorY: GROUND });
  const scentOnly = senses.sense(dog);
  assert.ok(scentOnly.scent, 'the dog has an independently generated trail to follow');
  const scentDecision = dogAI.update(dog, { dt: .1, player, visible: false, scent: scentOnly.scent });
  assert.equal(dog.dogTargetSource, 'scent');
  assert.equal(scentDecision.canAttack, false, 'smell initiates tracking, not blind attacks');

  const game = createGame(player);
  const actions = createPlayerActions({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: () => GROUND, emitNoise: event => bus.emit({ ...event, type: 'noise' }) });
  actions.shoot();
  senses.update(.05, player, { floorY: GROUND });
  const heard = senses.sense(dog, { isWorldBlocked: () => true });
  assert.equal(heard.heard?.kind, 'gunfire', 'the bus delivers gunfire to canine hearing even when occluded');
  assert.ok(heard.scent, 'the olfactory trail remains independent of the sound cue');
});

test('a factory or three-storey keep supplies one Luger suppressor pickup', () => {
  for (const type of [1, 6]) {
    const game = { buildings: [], obstacles: [], enemies: [], pickups: [], buildingSerial: 0,
      weapons: [{ suppressed: false }] };
    const population = createBuildingPopulationSystem({ game, width: 1280, ground: GROUND,
      random: () => .5, rand: (min, max) => (min + max) * .5,
      createBuildingBlueprint, chooseBuildingType: () => type, spawnEnemy: () => ({}) });
    population.spawnBuilding(type, 200);
    const pickup = game.pickups.find(item => item.kind === 'luger_suppressor');
    assert.ok(pickup);
    const building = game.buildings[0];
    assert.equal(pickup.buildingId, building.id);
    assert.equal(pickup.y, building.floorYs[type === 6 ? 2 : 1] - 42);
    if (type === 6) assert.equal(building.floorYs.length, 3);
  }
});

test('collecting a suppressor upgrades the Luger and the runtime reset removes the upgrade', () => {
  const game = createGame();
  const pickup = { x: 0, y: GROUND - 44, w: 30, h: 24, kind: 'luger_suppressor', bob: 0 };
  game.pickups = [pickup];
  const system = createPickupSystem({ game, rectHit: () => true, applyAmmoPickup: () => ({ added: 0 }),
    collectWeaponPickup: () => false, addParticles: quiet, tone: quiet });
  system.update({ dt: .016, playerBox: { x: 0, y: GROUND - 86, w: 42, h: 86 } });
  assert.equal(game.weapons[0].suppressed, true);
  assert.match(game.notice, /ГЛУШИТЕЛЬ УСТАНОВЛЕН/);

  const runtime = createWeaponRuntime(weapons[0], { suppressed: true });
  resetWeaponRuntime(runtime, weapons[0]);
  assert.equal(runtime.suppressed, false, 'a run reset must not keep the previous run upgrade');
});

test('suppressed Luger emits shorter sound radius and weaker visual flash', () => {
  const player = createPlayer();
  const game = createGame(player);
  game.weapons[0].suppressed = true;
  const noise = [], visual = [], audio = [];
  const actions = createPlayerActions({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: () => GROUND,
    emitNoise: event => noise.push(event), emitVisual: event => visual.push(event),
    sfxSuppressedShot: () => audio.push('suppressed') });
  actions.shoot();
  assert.equal(audio[0], 'suppressed');
  assert.equal(noise[0].kind, 'suppressed-gunfire');
  assert.equal(noise[0].radius, 205);
  assert.equal(noise[0].level, 28);
  assert.equal(visual[0].level, 12);
  assert.equal(game.muzzleFlashes[0].suppressed, true);
});

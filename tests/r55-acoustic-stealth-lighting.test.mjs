import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAcousticTransmission, calculateAmbientMasking } from '../js/modules/core/acoustic-propagation.js';
import { reportEnemiesToNoise, evaluateEnemyAwareness } from '../js/modules/enemies/enemy-perception.js';
import { createDogPerceptionSystem } from '../js/modules/enemies/dog-perception.js';
import { createEnvironmentSoundSystem } from '../js/modules/world/environment-sound-system.js';
import { createInteriorLightSystem } from '../js/modules/world/interior-light-system.js';
import { createStealthLightingSystem } from '../js/modules/world/stealth-lighting-system.js';
import { createStealthLightingRenderer } from '../js/modules/world/stealth-lighting-renderer.js';
import { createPlayerSignatureSystem } from '../js/modules/player/player-signature-system.js';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingLootSystem } from '../js/modules/world/building-loot.js';
import { createExteriorWindowSystem } from '../js/modules/world/exterior-window-system.js';
import { createPlayerProjectileImpactSystem } from '../js/modules/player/player-projectile-impact.js';

const GROUND = 590;
const quiet = () => {};

function guard(x = 240) {
  return { type: 0, id: 'guard', x, y: GROUND, w: 60, h: 90, floorY: GROUND,
    floorIndex: 0, buildingId: 'room-a', guardLookDir: 1, alerted: false,
    awarenessState: 'patrol', aim: 0 };
}

test('acoustic transmission accounts for surface, occlusion, building identity and floors', () => {
  const base = { x: 100, y: GROUND - 24, floorY: GROUND, radius: 400,
    kind: 'footstep', intensity: 1, buildingId: 'room-a', floorIndex: 0 };
  const listener = { x: 220, y: GROUND - 30, floorY: GROUND, floorIndex: 0, buildingId: 'room-a' };
  const carpet = calculateAcousticTransmission({ ...base, material: 'carpet' }, listener);
  const metal = calculateAcousticTransmission({ ...base, material: 'steel' }, listener);
  const blocked = calculateAcousticTransmission(base, listener, { blocked: true });
  const otherBuilding = calculateAcousticTransmission(base, { ...listener, buildingId: 'room-b' }, { blocked: true });
  const upperFloor = calculateAcousticTransmission(base, { ...listener, floorIndex: 1 }, { blocked: false });
  assert.ok(metal.transmission > carpet.transmission);
  assert.ok(blocked.transmission < 1);
  assert.ok(otherBuilding.transmission < blocked.transmission);
  assert.ok(upperFloor.transmission < 1);
  assert.ok(blocked.radius > 0, 'occlusion attenuates a cue without erasing it');
});

test('running generators mask nearby quiet player sounds but not gunfire or breaking glass', () => {
  const listener = { x: 220, y: GROUND - 44, floorY: GROUND, floorIndex: 0, buildingId: 'room-a', w: 60 };
  const generator = { id: 'gen-mask', type: 'generator', x: 190, y: GROUND - 110,
    w: 60, h: 110, floorY: GROUND, floorIndex: 0, buildingId: 'room-a', active: true };
  const footstep = { source: 'player', kind: 'footstep' };
  const masked = calculateAmbientMasking(footstep, listener, [generator]);
  const unmasked = calculateAmbientMasking(footstep, listener, []);
  assert.ok(masked.amount > 0.2);
  assert.ok(masked.factor < unmasked.factor);
  assert.equal(masked.sourceId, 'gen-mask');
  assert.equal(calculateAmbientMasking({ source: 'player', kind: 'gunfire' }, listener, [generator]).factor, 1);
  assert.equal(calculateAmbientMasking({ source: 'player', kind: 'glass-break' }, listener, [generator]).factor, 1);
  generator.active = false;
  assert.equal(calculateAmbientMasking(footstep, listener, [generator]).factor, 1);
  generator.active = true;
  const unpoweredRoom = { id: 'room-a', powerDisabled: true };
  assert.equal(calculateAmbientMasking(footstep, listener, [generator], { buildings: [unpoweredRoom] }).factor, 1);
});

test('canine hearing uses the same local generator masking as human guards', () => {
  const dog = { type: 7, id: 'dog', x: 220, y: GROUND, w: 60, h: 60,
    floorY: GROUND, floorIndex: 0, buildingId: 'room-a' };
  const perception = createDogPerceptionSystem({ autoScent: false });
  perception.emitNoise({ source: 'player', kind: 'footstep', x: 235, y: GROUND - 30,
    floorY: GROUND, radius: 300, intensity: 1, life: 1.2, buildingId: 'room-a', floorIndex: 0 });
  const clearHearing = perception.sense(dog);
  const generator = { id: 'dog-mask-generator', type: 'generator', x: 245, y: GROUND - 110,
    w: 50, h: 110, floorY: GROUND, floorIndex: 0, buildingId: 'room-a', active: true };
  const maskedHearing = perception.sense(dog, { maskingSources: [generator] });
  assert.ok(maskedHearing.heard.masked);
  assert.ok(maskedHearing.heard.strength < clearHearing.heard.strength);
});

test('footsteps, doors, glass, light switches, generators and power cuts create search cues, not visual contact', () => {
  const cases = [
    ['footstep', 260, .9], ['door-open', 380, .86], ['door-close', 390, .94],
    ['glass-break', 720, 1], ['light-switch', 150, .58], ['light-shatter', 310, .8],
    ['generator-hum', 600, .68], ['generator-shutdown', 620, .9], ['power-cut', 900, .96]
  ];
  for (const [kind, radius, intensity] of cases) {
    const enemy = guard();
    const heard = reportEnemiesToNoise([enemy], { sequence: 1, type: 'noise', source: 'environment',
      kind, x: 220, y: GROUND - 34, floorY: GROUND, radius, intensity, life: 3,
      buildingId: 'room-a', floorIndex: 0 }, { ground: GROUND });
    assert.equal(heard, 1, `${kind} reaches a nearby guard`);
    assert.equal(enemy.heardNoise.kind, kind);
    assert.equal(enemy.alerted, false, `${kind} is not treated as visual confirmation`);
    assert.equal(enemy.lastKnownPlayer, undefined);
    assert.ok(['suspicion', 'search'].includes(enemy.awarenessState));
  }
});

test('walls and distance weaken footstep detection without removing near sound events', () => {
  const openEnemy = guard(300);
  const blockedEnemy = guard(300);
  const event = { sequence: 4, type: 'noise', kind: 'footstep', source: 'player',
    x: 170, y: GROUND - 30, floorY: GROUND, radius: 300, intensity: .9,
    buildingId: 'room-a', floorIndex: 0, life: 1.2 };
  assert.equal(reportEnemiesToNoise([openEnemy], event, { ground: GROUND }), 1);
  assert.equal(reportEnemiesToNoise([blockedEnemy], event, { ground: GROUND,
    isWorldBlocked: () => true }), 1);
  assert.ok(blockedEnemy.heardNoise.strength < openEnemy.heardNoise.strength);
  const farEnemy = guard(900);
  assert.equal(reportEnemiesToNoise([farEnemy], event, { ground: GROUND }), 0);
});

test('generator masking lowers heard footstep strength in the same room', () => {
  const event = { sequence: 44, type: 'noise', source: 'player', kind: 'footstep', x: 235,
    y: GROUND - 30, floorY: GROUND, radius: 300, intensity: 1, buildingId: 'room-a', floorIndex: 0 };
  const quietGuard = guard(260);
  const exposedGuard = guard(260);
  const generator = { id: 'gen-nearby', type: 'generator', x: 245, y: GROUND - 110,
    w: 50, h: 110, floorY: GROUND, floorIndex: 0, buildingId: 'room-a', active: true };
  reportEnemiesToNoise([quietGuard], event, { ground: GROUND, maskingSources: [generator] });
  reportEnemiesToNoise([exposedGuard], event, { ground: GROUND });
  assert.ok(quietGuard.heardNoise.masked);
  assert.ok(quietGuard.heardNoise.strength < exposedGuard.heardNoise.strength);
});

test('door opening and exterior glass destruction publish distinct acoustic events', () => {
  const player = { x: 126, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const building = { id: 'room-a', x: 100, w: 650, floorYs: [GROUND],
    doors: [{ x: 52, floor: 0, outer: true, width: 52, open: false }] };
  const game = { player, buildings: [building], visualFx: [], pickups: [], covers: [], obstacles: [], score: 0 };
  const events = [];
  const loot = createBuildingLootSystem({ game, ground: GROUND, random: () => .5,
    onNoise: event => events.push(event), sfxDoor: quiet, addParticles: quiet });
  assert.equal(loot.interactDoor(), true);
  assert.equal(events.at(-1).kind, 'door-open');
  assert.equal(events.at(-1).buildingId, 'room-a');

  const windows = createExteriorWindowSystem({ game, onNoise: event => events.push(event),
    addParticles: quiet, tone: quiet });
  const pane = { id: 'window-1', type: 'exterior_window', x: 104, y: 380, w: 12, h: 108,
    hp: 1, maxHp: 1, floorY: GROUND - 138, floorIndex: 1, buildingId: 'room-a', wallSide: 'left' };
  assert.equal(windows.damageExteriorWindow(pane, { damage: 2 }, { x: 110, y: 420 }), true);
  assert.equal(events.at(-1).kind, 'glass-break');
  assert.equal(events.at(-1).buildingId, 'room-a');
});

test('active generators announce operation once and one shutdown cue', () => {
  const generator = { id: 'gen-1', type: 'generator', x: 300, y: 480, w: 60, h: 110,
    floorY: GROUND, buildingId: 'room-a', active: true };
  const game = { state: 'playing', buildings: [{ id: 'room-a', floorYs: [GROUND] }], obstacles: [generator] };
  const events = [];
  const sounds = createEnvironmentSoundSystem({ game, ground: GROUND, emitNoise: event => events.push(event) });
  sounds.update(2.4);
  assert.ok(events.some(event => event.kind === 'generator-hum'));
  assert.equal(events[0].source, 'environment');
  sounds.update(18);
  assert.equal(events.filter(event => event.kind === 'generator-hum').length, 1,
    'steady-state machinery remains a continuous masking field rather than repeated search bait');
  generator.active = false;
  sounds.update(.1);
  assert.equal(events.filter(event => event.kind === 'generator-shutdown').length, 1);
  generator.dead = true;
  sounds.update(.1);
  assert.equal(events.filter(event => event.kind === 'generator-shutdown').length, 1,
    'the same generator cannot announce the same shutdown twice');
});

test('ordinary barracks, factories and checkpoints use electric lamps instead of torches', () => {
  for (const type of [0, 1, 2, 5, 7, 8, 9]) {
    const building = createBuildingBlueprint(`r55-${type}`, 120, type, GROUND, () => .5);
    const fixtures = building.interiorLayout.decor.filter(item =>
      ['wall_lamp', 'ceiling_lamp', 'industrial_lamp'].includes(item.kind));
    assert.ok(fixtures.length >= 2, `building type ${type} has multiple interior lights`);
    assert.equal(fixtures.some(item => item.kind === 'wall_torch'), false);
  }
  const chapel = createBuildingBlueprint('r55-chapel', 120, 3, GROUND, () => .5);
  assert.ok(chapel.interiorLayout.decor.some(item => item.kind === 'chandelier' || item.kind === 'candelabra'),
    'gothic sacred interiors retain their deliberate period fixtures');
});

test('interacting with a lamp produces a tiny local click and refuses unpowered circuits', () => {
  const fixture = { kind: 'wall_lamp', floor: 0, center: 130, active: true, broken: false };
  const building = { id: 'room-a', x: 100, w: 600, top: 410, floorYs: [GROUND],
    interiorLayout: { decor: [fixture] } };
  const player = { x: 205, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const game = { player, buildings: [building], visualFx: [], notice: '' };
  const noises = [];
  const lights = createInteriorLightSystem({ game, emitNoise: event => noises.push(event), tone: quiet });
  assert.equal(lights.interact(), true);
  assert.equal(fixture.active, false);
  assert.equal(noises.at(-1).kind, 'light-switch');
  assert.ok(noises.at(-1).radius < 200, 'the relay click is only audible nearby');
  building.powerDisabled = true;
  fixture.active = true;
  const count = noises.length;
  assert.equal(lights.interact(), false);
  assert.equal(fixture.active, true);
  assert.equal(noises.length, count);
  const candleBuilding = { id: 'chapel', x: 100, w: 600, top: 410, floorYs: [GROUND],
    interiorLayout: { decor: [{ kind: 'candelabra', floor: 0, center: 130, active: true }] } };
  game.buildings = [candleBuilding];
  assert.equal(lights.findNearest(), null, 'E toggles electrical fixtures, not a candle candelabrum');
});

test('shooting an interior lamp breaks it, darkens the room and alerts nearby guards by sound', () => {
  const fixture = { kind: 'ceiling_lamp', type: 'interior_light', floor: 0, center: 130,
    active: true, broken: false, worldX: 230, worldY: 505 };
  const building = { id: 'room-a', x: 100, w: 600, top: 400, floorYs: [GROUND],
    interiorLayout: { decor: [fixture] } };
  const player = { x: 200, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const game = { player, buildings: [building], visualFx: [], notice: '', score: 0 };
  const noises = [];
  const impact = createPlayerProjectileImpactSystem({ game, ground: GROUND,
    detonatePanzerRocket: quiet, detonateBarrel: quiet, addParticles: quiet, tone: quiet,
    emitNoise: event => noises.push(event) });
  assert.equal(impact.resolveWorldImpact({ kind: 'bullet' }, { x: 230, y: 505, object: fixture }), true);
  assert.equal(fixture.broken, true);
  assert.equal(fixture.active, false);
  assert.equal(noises[0].kind, 'light-shatter');
  const lighting = createStealthLightingSystem({ ground: GROUND });
  const before = lighting.update({ player, buildings: [{ ...building, interiorLayout: { decor: [{ ...fixture, active: true, broken: false }] } }], covers: [], obstacles: [], visualFx: [] });
  const after = lighting.update({ player, buildings: [building], covers: [], obstacles: [], visualFx: [] });
  assert.ok(before.exposure > after.exposure);
  const enemy = guard(250);
  assert.equal(reportEnemiesToNoise([enemy], { ...noises[0], sequence: 2 }, { ground: GROUND }), 1);
  assert.equal(enemy.heardNoise.kind, 'light-shatter');
});

test('dynamic interior light renderer adds and removes lamp glow with fixture and circuit state', () => {
  const calls = [];
  const gradient = { addColorStop: (...args) => calls.push(['stop', ...args]) };
  const ctx = new Proxy({}, { get(_target, key) {
    if (key === 'createRadialGradient') return (...args) => { calls.push(['gradient', ...args]); return gradient; };
    if (key === 'save' || key === 'restore' || key === 'beginPath' || key === 'rect' || key === 'clip' || key === 'fillRect') return (...args) => calls.push([key, ...args]);
    return undefined;
  }, set(_target, key, value) { calls.push(['set', key, value]); return true; } });
  const fixture = { kind: 'ceiling_lamp', floor: 0, center: 130, active: true, broken: false };
  const building = { id: 'room-a', x: 100, w: 600, top: 410, floorYs: [GROUND], interiorLayout: { decor: [fixture] } };
  const game = { player: { x: 200, y: GROUND, w: 42, crouch: false, floorIndex: 0 }, buildings: [building], obstacles: [], gameClock: 1 };
  const renderer = createStealthLightingRenderer({ ctx, game, getLightingState: () => ({ exposure: 60, inShadow: false }) });
  renderer.draw();
  assert.ok(calls.some(call => call[0] === 'gradient'), 'an active electrical lamp renders a dynamic light pool');
  calls.length = 0;
  fixture.active = false;
  renderer.draw();
  assert.equal(calls.some(call => call[0] === 'gradient'), false, 'a switched-off lamp contributes no glow');
  calls.length = 0;
  fixture.active = true;
  building.powerDisabled = true;
  renderer.draw();
  assert.equal(calls.some(call => call[0] === 'gradient'), false, 'a power cut darkens every electrical fixture in the building');
});

test('darkness and stance reduce the speed at which a guard confirms visual contact', () => {
  const bus = createPerceptionEventBus();
  const signature = createPlayerSignatureSystem({ eventBus: bus, ground: GROUND });
  const player = { x: 210, y: GROUND, w: 42, h: 86, floorIndex: 0, crouch: true,
    vx: 0, sprintEnergy: 100, exhausted: 0 };
  const game = { worldSpeed: 0, worldOffset: 0, keys: {}, enemies: [] };
  const dark = signature.update(.016, { player, game,
    lighting: { exposure: 9, detectionFactor: .38, source: 'dark interior', inShadow: true } });
  const bright = signature.update(.016, { player, game,
    lighting: { exposure: 100, detectionFactor: 1.35, source: 'ceiling lamp', inShadow: false } });
  assert.ok(bright.detectionRate > dark.detectionRate);

  const makeEnemy = () => ({ ...guard(300), awarenessState: 'patrol', suspicionTime: 0 });
  const options = { sameLevel: true, hidden: false, dx: 200, range: 760,
    playerX: 530, playerY: GROUND - 36, enemyEyeY: GROUND - 66, dt: .2 };
  const hiddenEnemy = makeEnemy();
  const exposedEnemy = makeEnemy();
  for (let i = 0; i < 3; i++) evaluateEnemyAwareness(hiddenEnemy, { ...options, detectionRate: dark.detectionRate });
  for (let i = 0; i < 3; i++) evaluateEnemyAwareness(exposedEnemy, { ...options, detectionRate: bright.detectionRate });
  assert.notEqual(hiddenEnemy.awarenessState, 'alert');
  assert.equal(exposedEnemy.awarenessState, 'alert');
  signature.destroy();
});

test('powered-down rooms have no electric fixture exposure and their render state is represented in lighting data', () => {
  const player = { x: 210, y: GROUND, w: 42, h: 86, floorIndex: 0, crouch: false };
  const lamp = { kind: 'wall_lamp', floor: 0, center: 131, active: true, broken: false };
  const base = { id: 'room-a', x: 100, w: 600, top: 400, floorYs: [GROUND], interiorLayout: { decor: [lamp] } };
  const lighting = createStealthLightingSystem({ ground: GROUND });
  const powered = lighting.update({ player, buildings: [base], covers: [], obstacles: [], visualFx: [] });
  const unpowered = lighting.update({ player, buildings: [{ ...base, powerDisabled: true }], covers: [], obstacles: [], visualFx: [] });
  assert.ok(powered.exposure > unpowered.exposure);
  assert.equal(unpowered.powerDisabled, true);
});

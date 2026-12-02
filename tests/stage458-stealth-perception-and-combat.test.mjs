import test from 'node:test';
import assert from 'node:assert/strict';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { createPlayerSignatureSystem } from '../js/modules/player/player-signature-system.js';
import { reportEnemiesToNoise, reportGeistPresence, evaluateEnemyAwareness } from '../js/modules/enemies/enemy-perception.js';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createDogPerceptionSystem, DOG_SENSE_CONFIG } from '../js/modules/enemies/dog-perception.js';
import { createEnemyTacticalSurroundSystem } from '../js/modules/enemies/enemy-tactical-surround-system.js';
import { createEnemyCoverMeleeController } from '../js/modules/enemies/enemy-cover-melee-controller.js';
import { applyPlayerDamage } from '../js/modules/player/player-damage-system.js';
import { createPlayerDamageController } from '../js/modules/player/player-damage-controller.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createBuildingLootSystem } from '../js/modules/world/building-loot.js';
import { weapons } from '../js/modules/core/game-config.js';
import { createPlayerProjectileImpactSystem } from '../js/modules/player/player-projectile-impact.js';
import { createUberMutantAttackController } from '../js/modules/enemies/attack-controllers/uber-mutant-attack-controller.js';
import { createEnvironmentDestructionSystem } from '../js/modules/world/environment-destruction.js';
import { drawMutantModel } from '../js/modules/enemies/rendering/enemy-renderer-mutants.js';
import { HUNTER_VISUAL_PALETTE } from '../js/modules/enemies/rendering/enemy-renderer.js';

const GROUND = 590;
const quiet = () => {};

function cover() {
  return { id: 'field-cover', x: 300, y: GROUND, w: 100, h: 90, high: true,
    blocksActors: true, blocksSight: true, blocksProjectiles: true, floorY: GROUND };
}

function canvasSpy() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

test('perception event bus emits immutable sequenced events and supports unsubscribe', () => {
  const bus = createPerceptionEventBus();
  const received = [];
  const off = bus.subscribe('noise', event => received.push(event));
  const first = bus.emit({ type: 'noise', kind: 'footstep', radius: 88 });
  off();
  bus.emit({ type: 'noise', kind: 'gunfire', radius: 700 });
  assert.equal(first.sequence, 1);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(received.length, 1);
  assert.equal(bus.sequence, 2);
});

test('player signature publishes stance- and surface-sensitive footsteps and fades combat pulses', () => {
  const bus = createPerceptionEventBus();
  const emitted = [];
  bus.subscribe('*', event => emitted.push(event));
  const signature = createPlayerSignatureSystem({ eventBus: bus, ground: GROUND });
  const player = { x: 120, y: GROUND, w: 42, h: 86, vx: 4, crouch: true, floorIndex: 0 };
  const game = { worldSpeed: 0, worldOffset: 500, keys: {}, enemies: [] };
  let state = signature.update(.016, { player, game, covers: [], obstacles: [{ x: 100, w: 100, y: GROUND, h: 8, material: 'metal' }] });
  const crouchedStep = emitted.find(event => event.type === 'noise' && event.kind === 'footstep');
  assert.ok(crouchedStep);
  assert.equal(crouchedStep.radius, 119, 'crouch footstep is attenuated but metallic surface remains audible');
  assert.equal(state.stance, 'crouch');
  assert.equal(state.position, 'X 0620 · FLOOR 1');
  bus.emit({ type: 'noise', source: 'player', kind: 'gunfire', radius: 820, level: 100 });
  state = signature.update(.016, { player: { ...player, vx: 0 }, game, covers: [], obstacles: [] });
  assert.equal(state.visibilityLevel, 100, 'muzzle flash immediately maximizes visibility');
  assert.equal(state.noiseLevel, 100, 'gunfire updates the live noise indicator');
  signature.update(3, { player: { ...player, vx: 0 }, game, covers: [], obstacles: [] });
  assert.ok(signature.getState().visibilityLevel < 100, 'visual signature fades over time');
  signature.destroy();
});

test('firing publishes a sound cue without directly setting nearby soldiers to alert', () => {
  const player = { x: 210, y: GROUND, w: 42, h: 86, onGround: true, floorIndex: 0,
    facing: 1, reloadTimer: 0, panzerLoadTimer: 0, emptyClickCooldown: 0, crouch: false };
  const enemy = { type: 0, x: 700, y: GROUND, w: 60, h: 90, floorY: GROUND,
    alerted: false, awarenessState: 'patrol', aim: 0 };
  const game = { state: 'playing', player, weapons: weapons.map(item => ({ ...item })), weaponIndex: 0,
    attackCooldown: 0, keys: {}, enemies: [enemy], obstacles: [], bullets: [], enemyBullets: [],
    visualFx: [], muzzleFlashes: [], damageCooldown: 0, shake: 0, flash: 0, notice: '' };
  const emitted = [];
  const emittedVisual = [];
  const actions = createPlayerActions({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: () => GROUND, emitNoise: event => emitted.push(event),
    emitVisual: event => emittedVisual.push(event) });
  actions.shoot();
  assert.equal(emitted[0]?.kind, 'gunfire');
  assert.equal(enemy.alerted, false);
  assert.equal(enemy.awarenessState, 'patrol');
  assert.equal(enemy.lastKnownPlayer, undefined);
  actions.melee();
  game.weapons[0].ammo = 0;
  actions.reload();
  assert.deepEqual(emitted.slice(1).map(event => event.kind), ['melee', 'reload']);
  assert.deepEqual(emittedVisual.map(event => event.kind), ['muzzle-flash', 'melee-swing', 'weapon-handling']);
});

test('player visibility signature changes soldier sight range while dog and Geist senses remain independent', () => {
  const ai = createEnemyAISystem({ enemyTypes: [{ range: 660 }], ground: GROUND, hiddenBy: () => false });
  const player = { x: 100, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const playerBox = { x: player.x, y: player.y - player.h, w: player.w, h: player.h };
  const buildings = [];
  const makeEnemy = () => ({ type: 0, x: 760, y: GROUND, w: 60, h: 90, floorY: GROUND, guardLookDir: -1,
    awarenessState: 'patrol', alerted: false });
  const concealed = ai.update(makeEnemy(), { dt: .1, player, playerBox, buildings, sightRangeScale: .7 });
  const exposed = ai.update(makeEnemy(), { dt: .1, player, playerBox, buildings, sightRangeScale: 1.4 });
  assert.equal(concealed.recentVisualContact, false);
  assert.equal(exposed.recentVisualContact, true);
  assert.ok(exposed.range > concealed.range);
  assert.ok(Math.abs(exposed.range - 924) < .001);
});

test('ordinary hearing creates an investigation point, not visual confirmation or attack permission', () => {
  const enemy = { type: 0, x: 400, y: GROUND, w: 60, h: 90, floorY: GROUND,
    awarenessState: 'patrol', alerted: false, aim: 0 };
  const heard = reportEnemiesToNoise([enemy], { x: 200, y: GROUND - 20, floorY: GROUND,
    radius: 800, life: 2, kind: 'gunfire', source: 'player' }, { ground: GROUND });
  assert.equal(heard, 1);
  assert.equal(enemy.awarenessState, 'search');
  assert.equal(enemy.alerted, false);
  assert.equal(enemy.lastKnownPlayer, undefined);
  const result = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: true, dx: 200,
    playerX: 200, range: 760, dt: .1 });
  assert.equal(result.canAttack, false);
  assert.equal(result.recentVisualContact, false);
});

test('Geist reacts to supernatural life-signature even when ordinary vision is blocked', () => {
  const bus = createPerceptionEventBus();
  const geist = { type: 10, x: 350, y: GROUND, w: 58, h: 110, floorY: GROUND,
    alerted: false, awarenessState: 'patrol' };
  const player = { x: 120, y: GROUND, w: 42, h: 86, vx: 0, crouch: true, floorIndex: 0 };
  const signature = createPlayerSignatureSystem({ eventBus: bus, ground: GROUND });
  bus.subscribe('supernatural', event => reportGeistPresence([geist], event, { ground: GROUND }));
  signature.update(.016, { player, game: { worldOffset: 0, worldSpeed: 0, keys: {}, enemies: [geist] }, covers: [], obstacles: [] });
  assert.equal(geist.alerted, true);
  assert.equal(geist.awarenessState, 'alert');
  assert.ok(geist.geistSenseTimer > 0);
  assert.equal(geist.geistSenseTarget.x, player.x + player.w / 2);
  signature.destroy();
});

test('dog perception keeps independent scent and sound channels with a fading trail', () => {
  const dogs = createDogPerceptionSystem();
  const player = { x: 100, y: GROUND, w: 42 };
  dogs.update(.2, player, { floorY: GROUND });
  dogs.emitNoise({ x: 115, y: GROUND - 20, floorY: GROUND, radius: 300, kind: 'gunfire', life: 3.2 });
  const dog = { x: 120, y: GROUND, w: 44, h: 40, floorY: GROUND };
  const senses = dogs.sense(dog);
  assert.ok(senses.heard?.kind === 'gunfire');
  assert.ok(senses.scent);
  assert.equal(DOG_SENSE_CONFIG.scentLifetime, 11);
  assert.equal(DOG_SENSE_CONFIG.soundLifetime, 3.2);
});

test('a scent-tracking lone dog may flank a cover but can never use cover-destruction melee', () => {
  const player = { x: 320, y: GROUND, w: 42, h: 86, crouch: true, floorIndex: 0 };
  const fieldCover = cover();
  const dog = { type: 7, x: 500, y: GROUND, w: 44, h: 42, floorY: GROUND,
    dogAlerted: true, dogTargetSource: 'scent', dead: false };
  const tactics = createEnemyTacticalSurroundSystem({ ground: GROUND });
  const result = tactics.coordinate({ enemies: [dog], player, covers: [fieldCover] });
  assert.equal(result.flankers.includes(dog), true);
  const melee = createEnemyCoverMeleeController({ ground: GROUND, damageCover: () => { throw new Error('dog must not damage cover'); } });
  assert.equal(melee.update(dog, { dt: .016, player, covers: [fieldCover], sameLevel: true,
    state: { notice: '' }, hasVisualKnowledge: true }), false);
});

test('a normal enemy cannot destroy the player cover without confirmed visual knowledge', () => {
  const player = { x: 320, y: GROUND, w: 42, h: 86, crouch: true, floorIndex: 0 };
  const fieldCover = cover();
  const hunter = { type: 4, x: 440, y: GROUND, w: 80, h: 110, floorY: GROUND,
    alerted: true, dead: false, coverMeleeWindup: 0 };
  let damageCalls = 0;
  const melee = createEnemyCoverMeleeController({ ground: GROUND,
    damageCover: () => { damageCalls++; return { damaged: true, destroyed: false }; } });
  assert.equal(melee.update(hunter, { dt: .016, player, covers: [fieldCover], sameLevel: true,
    state: { notice: '' }, hasVisualKnowledge: false }), false);
  assert.equal(damageCalls, 0);
});

test('door interaction uses the actual door center within its 76-pixel reach', () => {
  const door = { x: 240, floor: 0, width: 52, open: false, outer: true };
  const building = { x: 100, floorYs: [GROUND], doors: [door], chests: [] };
  const player = { x: 389, y: GROUND, w: 42, floorIndex: 0 };
  const game = { player, buildings: [building], pickups: [], obstacles: [], covers: [], visualFx: [], notice: '' };
  const loot = createBuildingLootSystem({ game, ground: GROUND });
  assert.equal(loot.interactDoor(), true);
  assert.equal(door.open, true);
});

test('heavy turret beam passes two damage through the projectile and player HP pipelines', () => {
  const player = { x: 200, y: GROUND, w: 42, h: 86, hp: 5, maxHp: 5, armor: 0,
    invuln: 0, crouch: false };
  const beam = { type: 'beam', x: 220, y: GROUND - 42, vx: 0, vy: 0, r: 8,
    floorY: GROUND, life: 1, ownerType: 6 };
  const game = { player, enemyBullets: [beam], hazards: [], covers: [], obstacles: [],
    damageCooldown: 0, visualFx: [], shake: 0, flash: 0, notice: '' };
  const damageValues = [];
  const projectileSystem = createEnemyProjectileSystem({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getPlayerFloor: () => GROUND, rectHit: () => true, advanceProjectile: quiet,
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false, hurt: damage => damageValues.push(damage),
    addParticles: quiet, tone: quiet, applyBlast: quiet });
  projectileSystem.update(.016);
  assert.deepEqual(damageValues, [2], 'heavy turret beam collision requests exactly two damage');
  assert.equal(beam.dead, true);

  const healthPlayer = { hp: 5, maxHp: 5, armor: 0, invuln: 0, x: 200 };
  const damageGame = { player: healthPlayer, damageCooldown: 0, flash: 0, shake: 0,
    notice: '', score: 0, distance: 0 };
  const controller = createPlayerDamageController({ game: damageGame,
    noDamageKillStreak: { reset: quiet }, recordSystem: { save: quiet },
    navigatorRef: null, tone: quiet, addParticles: quiet });
  assert.equal(controller.hurt(damageValues[0]), true);
  assert.equal(healthPlayer.hp, 3, 'two beam damage removes two HP when no armor is present');
});

test('grenadier grenade damages the player but never blasts other enemy units', () => {
  const player = { x: 100, y: GROUND, w: 42, h: 86, crouch: false, invuln: 0 };
  const ally = { x: 110, y: GROUND, w: 60, h: 90, hp: 5, dead: false };
  const grenade = { type: 'grenadierGrenade', x: 130, y: GROUND - 10, vx: 0, vy: 0,
    floorY: GROUND, fuse: 0, life: 1, targetX: 130, targetY: GROUND - 10 };
  const game = { player, enemies: [ally], covers: [], obstacles: [], enemyBullets: [grenade],
    visualFx: [], hazards: [], damageCooldown: 0, shake: 0, flash: 0, notice: '' };
  let hurtCalls = 0, applyBlastCalls = 0;
  const projectileSystem = createEnemyProjectileSystem({ game, ground: GROUND,
    getPlayerBox: () => ({ x: player.x, y: player.y - 86, w: player.w, h: 86 }),
    getPlayerFloor: () => GROUND, rectHit: () => false, advanceProjectile: quiet,
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false, hurt: () => { hurtCalls++; }, addParticles: quiet,
    tone: quiet, applyBlast: () => { applyBlastCalls++; }, visualRandom: () => 1 });
  projectileSystem.update(.016);
  assert.equal(hurtCalls, 1);
  assert.equal(ally.hp, 5);
  assert.equal(applyBlastCalls, 0, 'grenadier blast is not routed through generic enemy AoE damage');
});

test('player gun impacts spark against field covers without damaging their durability', () => {
  const fieldCover = cover();
  const game = { score: 0, visualFx: [], notice: '' };
  let damageCalls = 0, particles = 0;
  const system = createPlayerProjectileImpactSystem({ game, ground: GROUND,
    detonatePanzerRocket: quiet, detonateBarrel: quiet, addParticles: () => particles++, tone: quiet,
    damageCover: () => { damageCalls++; return { damaged: true }; } });
  assert.equal(system.resolveWorldImpact({ kind: 'bullet' }, { kind: 'cover', object: fieldCover, x: 340, y: GROUND - 40 }), true);
  assert.equal(damageCalls, 0);
  assert.equal(particles, 1);
});

test('environmental explosions use the shared noise publisher and preserve the initiating side in chain reactions', () => {
  const firstBarrel = { type: 'barrel', x: 100, y: GROUND, w: 37, h: 52, dead: false };
  const secondBarrel = { type: 'barrel', x: 180, y: GROUND, w: 37, h: 52, dead: false };
  const game = { obstacles: [firstBarrel, secondBarrel], player: { x: 600, y: GROUND, w: 42, h: 86 },
    visualFx: [], shake: 0, flash: 0 };
  const noises = [];
  const system = createEnvironmentDestructionSystem({ game, ground: GROUND,
    emitNoise: event => noises.push(event), applyBlast: () => {}, addParticles: quiet,
    tone: quiet, sfxRocketImpact: quiet, sfxExplosion: quiet });
  const enemySource = { type: 0, x: 90, y: GROUND, w: 60, h: 90, floorY: GROUND };
  system.detonateBarrel(firstBarrel, enemySource);
  assert.equal(noises.length, 2, 'both barrels in the chain publish an explosion');
  assert.deepEqual(noises.map(event => event.source), ['enemy', 'enemy']);
  system.detonatePanzerRocket({ x: 330, y: GROUND - 40, floorY: GROUND });
  assert.equal(noises[2].source, 'player');
  assert.equal(noises[2].kind, 'explosion');
});

test('Ubermutant attack controller receives and calls the launchEnemyAttack dependency', () => {
  const launches = [];
  const enemy = { type: 11, x: 100, y: GROUND, w: 112, h: 154, floorY: GROUND,
    hp: 37, maxHp: 37, alerted: true, aim: 3.6, fireCooldown: 0, stun: 0 };
  const player = { x: 390, y: GROUND, w: 42, h: 86, onGround: true };
  const updateUberMutant = createUberMutantAttackController({ ground: GROUND,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    segmentBlockedByWorld: () => false, hurt: quiet, addParticles: quiet, sweepTone: quiet, tone: quiet,
    launchEnemyAttack: actor => launches.push(actor) });
  updateUberMutant(enemy, { dt: .016, player, hidden: false, damageCooldown: 0,
    dx: -248, sameLevel: true, covers: [], obstacles: [], enemyBullets: [], visualFx: [],
    state: { notice: '' } });
  assert.deepEqual(launches, [enemy]);
});

test('Ubermutant cannot begin cover destruction from an investigation sound without visual contact', () => {
  const fieldCover = { ...cover(), x: 265, w: 70 };
  const enemy = { type: 11, x: 100, y: GROUND, w: 112, h: 154, floorY: GROUND,
    hp: 37, maxHp: 37, alerted: false, investigateX: 410, aim: 0, fireCooldown: 2,
    uberBreakCooldown: 0 };
  const player = { x: 390, y: GROUND, w: 42, h: 86, onGround: true };
  const controller = createUberMutantAttackController({ ground: GROUND,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    segmentBlockedByWorld: () => false, hurt: quiet, addParticles: quiet, sweepTone: quiet,
    tone: quiet, launchEnemyAttack: quiet });
  controller(enemy, { dt: .016, player, hidden: true, hasVisualKnowledge: false,
    damageCooldown: 0, dx: -265, sameLevel: true, covers: [fieldCover], obstacles: [],
    enemyBullets: [], visualFx: [], state: { notice: '' } });
  assert.equal(enemy.uberBreakTimer || 0, 0);
  assert.equal(enemy.uberBreakTarget, undefined);
});

test('Hunter rendering uses exposed-skin palette without Grenadier helmet/launcher armour', () => {
  const { ctx, calls } = canvasSpy();
  drawMutantModel({ type: 4, x: 100, y: GROUND, attackPhase: 0, runPhase: 0, walkBlend: 0 },
    { ctx, drawDynamicGroundShadow: quiet, gameClock: 0, HUNTER_VISUAL_PALETTE });
  const fillStyles = calls.filter(call => call[0] === 'set' && call[1] === 'fillStyle').map(call => call[2]);
  assert.ok(fillStyles.includes(HUNTER_VISUAL_PALETTE.skin), 'Hunter keeps the warm exposed-skin base');
  assert.ok(!fillStyles.includes('#62604f'), 'Grenadier helmet/plate olive is absent from Hunter model');
  assert.ok(!fillStyles.includes('#171e21'), 'integrated launcher receiver is not drawn on Hunter');
});

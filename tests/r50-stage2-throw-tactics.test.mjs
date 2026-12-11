import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { weapons, enemyTypes } from '../js/modules/core/game-config.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { createProgressionSystem, ACHIEVEMENT_DEFINITIONS } from '../js/modules/progression/progression-system.js';
import { calculateThrownWeaponDamage, calculateThrownWeaponVelocity, PLAYER_MAX_SPRINT_SPEED } from '../js/modules/weapons/thrown-weapon-physics.js';
import { dropWeapon, collectWeaponPickup } from '../js/modules/weapons/weapon-inventory.js';
import { createConductiveNetwork } from '../js/modules/world/conductive-network.js';
import { resolveSurfaceMaterial } from '../js/modules/world/surface-materials.js';
import { assignSSSquadRoles, getSSRouteBlockTargetX } from '../js/modules/enemies/ss-squad-system.js';
import { canDogPerceiveAcrossFloors, createDogPerceptionSystem } from '../js/modules/enemies/dog-perception.js';
import { createLooperAttackController } from '../js/modules/enemies/attack-controllers/looper-attack-controller.js';
import { applyLooperCounterWindowDamage } from '../js/modules/combat/looper-counter-window.js';
import { createInputCommandBus } from '../js/modules/input/input-command-bus.js';
import { createReplayController } from '../js/modules/core/replay-controller.js';

const quiet = () => {};

test('all seven weapons can be physically thrown and retain their ammunition payload', () => {
  const player = createPlayerState({ x: 120, y: 590 });
  player.facing = 1;
  player.vx = PLAYER_MAX_SPRINT_SPEED;
  player.onGround = true;
  const loadedWeapons = weapons.map((item, index) => ({ ...item, ammo: index + 2, reloads: index + 3 }));
  const game = { state: 'playing', player, weapons: loadedWeapons, weaponIndex: 0,
    unlocked: Array(7).fill(true), worldSpeed: 0, bullets: [], enemies: [], obstacles: [],
    keys: {}, visualFx: [], muzzleFlashes: [], score: 0, gameClock: 5, notice: '' };
  const actions = createPlayerActions({ game, ground: 590, getBuildingFloorY: () => 590, tone: quiet });

  for (let index = 0; index < 7; index += 1) {
    game.weaponIndex = index;
    game.unlocked[index] = true;
    player.throwAnim = 0;
    player.weaponThrown = false;
    assert.equal(actions.throwWeapon(), true, `weapon slot ${index + 1} should be throwable`);
  }
  assert.deepEqual(game.bullets.map(item => item.weaponIndex).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6]);
  for (const projectile of game.bullets) {
    assert.equal(projectile.kind, 'thrownWeapon');
    assert.equal(projectile.speedAtThrow, PLAYER_MAX_SPRINT_SPEED);
    assert.ok(projectile.damage >= 5, `weapon ${projectile.weaponIndex} should reach standard SS lethal damage at sprint speed`);
    assert.equal(projectile.ammo, projectile.weaponIndex + 2);
    assert.equal(projectile.reloads, projectile.weaponIndex + 3);
  }
});

test('thrown-weapon kinetic damage scales with player speed and max-speed Luger kills standard SS', () => {
  const ssHealth = enemyTypes[8].hp;
  assert.equal(ssHealth, 5);
  for (let index = 0; index < 7; index += 1) {
    const walking = calculateThrownWeaponDamage(index, 4);
    const sprinting = calculateThrownWeaponDamage(index, PLAYER_MAX_SPRINT_SPEED);
    assert.ok(sprinting > walking, `weapon ${index} damage must increase with speed`);
    assert.ok(sprinting >= ssHealth, `weapon ${index} must be lethal on a clean max-speed hit`);
  }
  assert.ok(calculateThrownWeaponDamage(0, 0) < ssHealth, 'lightest weapon is not lethal at rest');
  assert.ok(calculateThrownWeaponVelocity(PLAYER_MAX_SPRINT_SPEED).vx > calculateThrownWeaponVelocity(4).vx);
});

test('thrown weapon impact uses the thrown_weapon death source and returns the original loaded weapon', () => {
  const enemy = { type: 8, x: 22, y: 590, w: 62, h: 110, hp: 5, maxHp: 5,
    floorY: 590, floorIndex: 0, dead: false, hit: 0, stun: 0, fireCooldown: 1 };
  const projectile = { kind: 'thrownWeapon', weaponIndex: 0, x: 0, y: 540, vx: 12, vy: 0,
    w: 25, h: 10, life: 2, damage: calculateThrownWeaponDamage(0, PLAYER_MAX_SPRINT_SPEED),
    ammo: 13, reloads: 4, floorY: 590, floorIndex: 0, buildingId: 'b1', color: '#ccc' };
  const game = { bullets: [projectile], enemies: [enemy], pickups: [], visualFx: [], enemyBullets: [],
    obstacles: [], covers: [], score: 0, notice: '', player: { x: 0, y: 590, w: 42, h: 80 } };
  const deaths = createEnemyDeathSystem({ awardDeathRewards: quiet });
  let receivedSource = null;
  const system = createPlayerProjectileSystem({ game,
    advanceProjectile(item) { const previous = { x: item.x, y: item.y }; item.x += 12; return previous; },
    sweptRect: () => ({ x: 0, y: 530, w: 60, h: 22 }), traceWorldImpact: () => null,
    resolveWorldImpact: quiet, getRailEnemyHits: () => [], classifyEnemyHit: () => 'body',
    damageEnemy(target, amount, source) { receivedSource = source; return deaths.damageEnemy(target, amount, source); },
    detonatePanzerRocket: quiet, canRailPenetrateWorldImpact: () => false,
    registerRailObstaclePenetration: () => false, filterRailHitsBeforeImpact: () => [],
    registerRailEnemyHit: () => false, addParticles: quiet });

  system.update(1 / 60);
  assert.equal(receivedSource, 'thrown_weapon');
  assert.equal(enemy.dead, true);
  assert.equal(enemy.deathSource, 'thrown_weapon');
  assert.equal(game.bullets.length, 0);
  assert.equal(game.pickups.length, 1);
  assert.equal(game.pickups[0].weapon, 0);
  assert.equal(game.pickups[0].ammo, 13);
  assert.equal(game.pickups[0].reloads, 4);
  assert.equal(game.pickups[0].buildingId, 'b1');
});

test('the thrown-weapon kill achievement is tied to a real enemy death action', () => {
  const definition = ACHIEVEMENT_DEFINITIONS.find(item => item.action === 'thrown_weapon_kill');
  assert.equal(definition?.id, 'throwing_arm');
  const store = new Map();
  const storage = { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) };
  const progression = createProgressionSystem(storage, () => new Date('2026-12-09T12:00:00Z'));
  const unlocked = progression.recordAction('thrown_weapon_kill');
  assert.equal(unlocked?.id, 'throwing_arm');
  assert.equal(progression.recordAction('thrown_weapon_kill'), null, 'achievement is not granted twice');
});

test('dropped weapon pickup restores its slot and saved ammunition instead of creating free ammo', () => {
  const weapon = { ammo: 7, reloads: 3, mag: 12, maxAmmo: 24, maxReserve: 6, kind: 'bullet' };
  const unlocked = [true];
  const player = { weaponThrown: false, throwAnim: 0 };
  const payload = dropWeapon({ weapon, weaponIndex: 0, unlocked, player });
  assert.deepEqual(payload, { ammo: 7, reloads: 3 });
  assert.equal(unlocked[0], false);
  assert.equal(weapon.ammo, 0);
  assert.equal(collectWeaponPickup({ weaponIndex: 0, weapons: [weapon], unlocked, player, ...payload }), true);
  assert.equal(weapon.ammo, 7);
  assert.equal(weapon.reloads, 3);
  assert.equal(unlocked[0], true);
});

test('conductive arcs follow connected metal but reject insulation, floor changes and different buildings', () => {
  const game = { ground: 590, obstacles: [
    { type: 'steel_cabinet', x: 100, y: 510, w: 42, h: 80, floorY: 590, floorIndex: 0, buildingId: 'b1' },
    { type: 'cable_tray', x: 190, y: 510, w: 42, h: 80, floorY: 590, floorIndex: 0, buildingId: 'b1' },
    { type: 'iron_grille', x: 280, y: 510, w: 42, h: 80, floorY: 590, floorIndex: 0, buildingId: 'b1' },
    { type: 'steel_cabinet', x: 410, y: 510, w: 42, h: 80, floorY: 590, floorIndex: 0, buildingId: 'b1', insulated: true },
    { type: 'steel_cabinet', x: 520, y: 510, w: 42, h: 80, floorY: 590, floorIndex: 0, buildingId: 'b1' },
    { type: 'steel_cabinet', x: 190, y: 315, w: 42, h: 80, floorY: 395, floorIndex: 1, buildingId: 'b1' },
    { type: 'steel_cabinet', x: 190, y: 510, w: 42, h: 80, floorY: 590, floorIndex: 0, buildingId: 'b2' }
  ], covers: [] };
  const network = createConductiveNetwork(game, { maxLinkDistance: 120 });
  const context = { buildingId: 'b1', floorIndex: 0, floorY: 590 };
  assert.equal(network.hasPath({ x: 120, y: 550 }, { x: 300, y: 550 }, { fromContext: context, toContext: context }), true);
  assert.equal(network.hasPath({ x: 120, y: 550 }, { x: 540, y: 550 }, { fromContext: context, toContext: context }), false,
    'insulated terminal must not extend the conductive chain');
  assert.equal(network.hasPath({ x: 120, y: 550 }, { x: 210, y: 355 }, {
    fromContext: context, toContext: { buildingId: 'b1', floorIndex: 1, floorY: 395 }
  }), false, 'electricity cannot jump to another floor through the graph');
  assert.equal(network.hasPath({ x: 120, y: 550 }, { x: 210, y: 550 }, {
    fromContext: context, toContext: { buildingId: 'b2', floorIndex: 0, floorY: 590 }
  }), false, 'building boundaries are respected');
  assert.equal(resolveSurfaceMaterial('steel').conductive, true);
  assert.equal(resolveSurfaceMaterial('wood').conductive, false);
});

test('SS squad roles include suppressor, flanker, route blocker and support', () => {
  const squad = [0, 1, 2, 3].map(index => ({ type: 8, x: index * 75, w: 50, floorIndex: 0, buildingId: 'b1', dead: false }));
  const roles = assignSSSquadRoles(squad);
  assert.deepEqual(squad.map(enemy => roles.get(enemy).role), [
    'commander-suppressor', 'flanker', 'route-blocker', 'support'
  ]);
  const player = { x: 100, w: 42, facing: 1 };
  const blockX = getSSRouteBlockTargetX(squad[2], player);
  assert.ok(blockX > player.x + player.w, 'route blocker should occupy the forward escape lane');
});

test('dogs may hear across floors only when the building navigation graph connects them by stairs', () => {
  const dog = { type: 7, x: 80, y: 590, w: 50, h: 52, floorY: 590, floorIndex: 0, buildingId: 'keep', dead: false };
  const sound = { x: 260, floorIndex: 1, floorY: 395, buildingId: 'keep' };
  const building = { id: 'keep', x: 0, w: 420, rooms: [
    { floor: 0, x0: 0, x1: 420 }, { floor: 1, x0: 0, x1: 420 }
  ], floorYs: [590, 395], stairLinks: [{ fromFloor: 0, toFloor: 1, fromX: 120, toX: 300 }] };
  assert.equal(canDogPerceiveAcrossFloors(dog, sound, [building]), true);
  assert.equal(canDogPerceiveAcrossFloors(dog, { ...sound, buildingId: 'another' }, [building]), false);
  const sealed = { ...building, singleStorey: true };
  assert.equal(canDogPerceiveAcrossFloors(dog, sound, [sealed]), false);

  const senses = createDogPerceptionSystem({ autoScent: false });
  senses.emitNoise({ x: 260, y: 360, floorY: 395, floorIndex: 1, buildingId: 'keep', radius: 500, kind: 'gunfire' });
  assert.equal(senses.sense(dog, { canSenseAcrossFloors: (actor, event) => canDogPerceiveAcrossFloors(actor, event, [building]) }).heard !== null, true);
});

test('Loper discharge opens a readable punish window; first counter hit deals 1.5x and closes it', () => {
  const enemy = { id: 'lop-1', type: 9, x: 300, y: 590, w: 70, h: 110, floorY: 590,
    charging: true, chargeTimer: .01, stun: 0, recoverTimer: 0 };
  const enemyBullets = [], state = { visualFx: [], notice: '' };
  const update = createLooperAttackController({ ground: 590, hurt: quiet, addParticles: quiet, sfxTesla: quiet });
  update(enemy, { dt: .02, player: { x: 100, y: 590, w: 42, floorY: 590 }, hidden: false,
    sameLevel: true, damageCooldown: 0, enemyBullets, state });
  assert.equal(enemyBullets[0].type, 'teslaPulse');
  assert.equal(enemy.looperCounterWindowOpen, true);
  assert.ok(enemy.looperCounterWindowTimer > 1);
  assert.ok(state.visualFx.some(item => item.kind === 'looperCounterWindow'));

  let dealt = 0, counterVisual = false;
  const result = applyLooperCounterWindowDamage(enemy, 4, (_target, amount) => {
    dealt = amount; return { applied: amount, hpAfter: 6 - amount, lethal: false };
  }, () => { counterVisual = true; });
  assert.equal(dealt, 6);
  assert.equal(result.applied, 6);
  assert.equal(enemy.looperCounterWindowOpen, false);
  assert.equal(enemy.looperCounterWindowTimer, 0);
  assert.ok(enemy.stun >= .78);
  assert.ok(counterVisual);
});

test('input command bus and replay controller record real controls and replay them from the seeded run boundary', () => {
  let tick = 0, state = 'playing', seed = 41, grenadeCount = 0, aim = null;
  const keys = {};
  let controller;
  const bus = createInputCommandBus({ keys, handlers: { grenade: () => { grenadeCount += 1; } },
    onCommand: (type, payload) => controller?.onCommand(type, payload), onAim: point => { aim = point; } });
  const lifecycle = { pause() { state = 'paused'; }, toMenu() { state = 'start'; } };
  const menu = { startGame() { state = 'playing'; return true; } };
  controller = createReplayController({ getSeed: () => seed, applySeed: value => { seed = value; },
    getState: () => state, getTick: () => tick / 60, getInputBus: () => bus,
    getLifecycle: () => lifecycle, getMenuController: () => menu, setNotice: quiet });
  controller.onRunStart('endless');
  bus.setHeld('forward', 'keyboard', true);
  bus.setHeld('forward', 'touch:1', true);
  bus.setHeld('forward', 'keyboard', false);
  tick = 4;
  bus.setHeld('forward', 'touch:1', false);
  bus.trigger('grenade');
  bus.setAim({ x: 224, y: 188 });
  bus.setAimActive(true);

  controller.beginReplayRecording();
  // The recorder can be enabled late and still includes the whole run history.
  const log = controller.stopReplayRecording();
  assert.equal(log.seed, 41);
  assert.ok(log.commands.some(item => item.payload.type === 'held' && item.payload.active === true));
  assert.ok(log.commands.some(item => item.payload.type === 'held' && item.payload.active === false));
  assert.ok(log.commands.some(item => item.payload.type === 'trigger' && item.payload.command === 'grenade'));
  assert.ok(log.commands.some(item => item.payload.type === 'aim'));
  assert.ok(log.commands.some(item => item.payload.type === 'aimActive'));
  assert.equal(controller.playReplay(log).ok, true);
  for (let index = 0; index < 6; index += 1) controller.step();
  assert.equal(grenadeCount, 2, 'one grenade is thrown live and one during replay');
  assert.deepEqual(aim, { x: 224, y: 188 });
  assert.equal(bus.isReplayOnly(), false);
  assert.equal(controller.getReplayStatus().playing, false);
});

test('map save marker uses a classic floppy-disk graphic and throw controls are described accurately', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const menu = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  assert.match(html, /class="savepointIcon" viewBox="0 0 24 24"/);
  assert.match(html, /M4 2h13l5 5v15H2V2h2z/);
  assert.match(html, /X БРОСИТЬ ОРУЖИЕ/);
  assert.doesNotMatch(html, /X БРОСИТЬ ПУСТОЕ ОРУЖИЕ/);
  assert.ok(menu.includes('<span class="key">X</span> бросить текущее оружие'));
  assert.ok(!menu.includes('выбросить пустое оружие'));
});

test('thrown weapon hits an enemy in front of a wall but never passes through a wall to reach one behind it', () => {
  const run = wallX => {
    const enemy = { type: 8, x: 22, y: 590, w: 62, h: 110, hp: 5, maxHp: 5,
      floorY: 590, floorIndex: 0, dead: false, hit: 0, stun: 0, fireCooldown: 1 };
    const projectile = { kind: 'thrownWeapon', weaponIndex: 0, x: 0, y: 540, vx: 12, vy: 0,
      w: 25, h: 10, life: 2, damage: 6, ammo: 8, reloads: 2, floorY: 590, floorIndex: 0 };
    const game = { bullets: [projectile], enemies: [enemy], pickups: [], visualFx: [], enemyBullets: [],
      obstacles: [], covers: [], score: 0, notice: '', player: { x: 0, y: 590, w: 42, h: 80 } };
    const hits = [];
    const system = createPlayerProjectileSystem({ game,
      advanceProjectile(item) { const previous = { x: item.x, y: item.y }; item.x += 120; return previous; },
      sweptRect: () => ({ x: 0, y: 530, w: 145, h: 22 }),
      traceWorldImpact: () => ({ x: wallX, y: 540, object: { type: 'wall' } }),
      resolveWorldImpact: quiet, getRailEnemyHits: () => [], classifyEnemyHit: () => 'body',
      damageEnemy(target, amount, source) { hits.push({ target, amount, source }); target.hp -= amount; },
      detonatePanzerRocket: quiet, canRailPenetrateWorldImpact: () => false,
      registerRailObstaclePenetration: () => false, filterRailHitsBeforeImpact: () => [],
      registerRailEnemyHit: () => false, addParticles: quiet });
    system.update(1 / 60);
    return { enemy, game, hits, projectile };
  };

  const enemyBeforeWall = run(100);
  assert.equal(enemyBeforeWall.hits.length, 1);
  assert.equal(enemyBeforeWall.hits[0].source, 'thrown_weapon');
  assert.equal(enemyBeforeWall.game.pickups.length, 1);
  assert.ok(enemyBeforeWall.game.pickups[0].x + enemyBeforeWall.game.pickups[0].w * .5 < 100,
    'weapon pickup should remain at the actual target rather than beyond the wall');

  const wallBeforeEnemy = run(10);
  assert.equal(wallBeforeEnemy.hits.length, 0);
  assert.equal(wallBeforeEnemy.game.pickups.length, 1);
  assert.equal(wallBeforeEnemy.game.pickups[0].x + wallBeforeEnemy.game.pickups[0].w * .5, 10);
});

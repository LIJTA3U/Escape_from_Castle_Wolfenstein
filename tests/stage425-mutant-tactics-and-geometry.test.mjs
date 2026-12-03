import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { advanceEnemyProjectile } from '../js/modules/combat/projectile-system.js';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { createDogPackSystem } from '../js/modules/enemies/dog-pack-system.js';
import { createEnvironmentDestructionSystem } from '../js/modules/world/environment-destruction.js';
import { createExplosionSystem } from '../js/modules/combat/explosion-system.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { dropEmptyWeapon } from '../js/modules/weapons/weapon-inventory.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';
import { createEffectsRenderer } from '../js/modules/rendering/effects-renderer.js';
import { drawUberMutantSprite } from '../js/modules/enemies/rendering/uber-mutant-renderer.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const GROUND = 590;
const quiet = () => {};
const rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function createAttackRuntime({ playerBox = () => ({ x: 350, y: 504, w: 42, h: 86 }),
  blocked = () => false, hurt = quiet } = {}) {
  return createEnemyAttackRuntime({
    hurt, addParticles: quiet, tone: quiet, sweepTone: quiet, sfxTesla: quiet,
    launchEnemyAttack: quiet, segmentBlockedByWorld: blocked, playerBox,
    ground: GROUND, random: () => 0.5
  });
}

function createCanvasRecorder() {
  const calls = [];
  const gradient = { addColorStop: (...args) => calls.push(['addColorStop', ...args]) };
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createRadialGradient' || key === 'createLinearGradient') {
        return (...args) => { calls.push([String(key), ...args]); return gradient; };
      }
      if (key === 'measureText') return () => ({ width: 0 });
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

function emptyEnvironmentGame(unlocked = Array(7).fill(false)) {
  return { distance: 1200, unlocked, obstacles: [], covers: [], buildings: [], pickups: [], enemies: [],
    score: 0, notice: '', visualFx: [], shake: 0, flash: 0, player: { x: 120, y: GROUND, w: 42, h: 86, invuln: 0 } };
}

test('Grenadier begins a readable wind-up only when the player is protected by cover, then lobs beyond it', () => {
  const player = { x: 420, y: GROUND, w: 42, h: 86, crouch: true, onGround: true, invuln: 0 };
  const cover = { x: 400, w: 110, h: 68, high: true, blocksActors: true, blocksSight: true };
  const enemy = { type: 3, x: 570, y: GROUND, w: 78, h: 105, floorY: GROUND, alerted: true, stun: 0, aim: 0 };
  const enemyBullets = [], visualFx = [], state = { notice: '' };
  const runtime = createAttackRuntime({ playerBox: () => ({ x: player.x, y: player.y - 44, w: player.w, h: 44 }) });
  const started = runtime.updateGrenadierCoverGrenade(enemy, {
    dt: 0, player, covers: [cover], enemyBullets, visualFx, sameLevel: true, hidden: true, hasVisualKnowledge: true, state
  });
  assert.equal(started, true);
  assert.ok(enemy.grenadierGrenadeTimer > 1);
  const tell = visualFx.find(fx => fx.kind === 'grenadierGrenadeTell');
  assert.ok(tell);
  assert.equal('targetX' in tell || 'targetY' in tell, false, 'the warning carries no landing coordinates');
  runtime.updateGrenadierCoverGrenade(enemy, {
    dt: 1.36, player, covers: [cover], enemyBullets, visualFx, sameLevel: true, hidden: true, hasVisualKnowledge: true, state
  });
  assert.equal(enemyBullets.length, 1);
  assert.equal(enemyBullets[0].type, 'grenadierGrenade');
  assert.equal(enemyBullets[0].targetCover, cover);
  assert.equal(enemyBullets[0].targetX, cover.x - 24);
  assert.ok(enemyBullets[0].fuse >= 1.1, 'the grenade has a readable flight time instead of arriving instantly');
  assert.match(state.notice, /ГРАНАТ/);
});

test('Grenadier grenade wind-up is visible in the enemy renderer for the full tell duration', () => {
  const { ctx, calls } = createCanvasRecorder();
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes, rand: () => 0 });
  const grenadier = { type: 3, x: 100, y: GROUND, w: 78, h: 105, floorY: GROUND, dead: false,
    stun: 0, aim: 0, attackPhase: 0, grenadierGrenadeTimer: 1.2, facingPlayer: true };
  renderer.drawMutant(grenadier);
  renderer.drawAttackIndicator(grenadier);
  assert.ok(calls.some(call => call[0] === 'fillText' && String(call[1]).includes('ГРАНАТА ЗА УКРЫТИЕ')),
    'the warning label is drawn while the grenade timer is active');
});


test('Grenadier tell renders only a local hand cue and never projects a grenade trajectory', () => {
  const game = emptyEnvironmentGame();
  game.visualFx = [{ kind: 'grenadierGrenadeTell', x: 120, y: 240, targetX: 980, targetY: 460, life: .8, max: 1.35 }];
  const { ctx, calls } = createCanvasRecorder();
  const renderer = createEffectsRenderer({ ctx, game, width: 1280, height: 720, ground: GROUND });
  renderer.drawVisualFx();
  assert.ok(calls.some(call => call[0] === 'arc'), 'a local fuse cue remains visible');
  assert.equal(calls.some(call => call[0] === 'lineTo'), false, 'no projected line reveals the landing point');
});

test('each weapon pickup uses a distinct rendered silhouette and Grenadier spawn dimensions stay unchanged', () => {
  const signatures = [];
  for (let weapon = 0; weapon < 7; weapon += 1) {
    const game = emptyEnvironmentGame();
    const { ctx, calls } = createCanvasRecorder();
    const renderer = createEnvironmentRenderer({ ctx, game });
    renderer.drawPickup({ kind: 'weapon', weapon, x: 40, y: 50, w: 30, h: 30, bob: 0 });
    signatures.push(calls.filter(call => ['fillRect', 'moveTo', 'lineTo', 'arc', 'strokeRect'].includes(call[0]))
      .map(call => JSON.stringify(call)).join('|'));
  }
  assert.equal(new Set(signatures).size, 7, 'all seven weapons have visually distinct pickup icons');

  const game = { distance: 1200, enemies: [], buildings: [] };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => .5, rand: (a, b) => (a + b) * .5 });
  const grenadier = spawner.spawnEnemy(70, 3);
  assert.equal(grenadier.w, 56);
  assert.equal(grenadier.h, 105);
  assert.equal(grenadier.size, 1.08);
});

test('Grenadier grenade cannot damage the player through intact cover', () => {
  const player = { x: 420, y: GROUND, w: 42, h: 86, crouch: true, invuln: 0, floorIndex: 0 };
  const cover = { x: 400, w: 110, h: 68, high: true, blocksActors: true, blocksSight: true };
  const grenade = { type: 'grenadierGrenade', x: 375, y: 528, vx: 0, vy: 0, gravity: .18,
    r: 9, life: 1.4, fuse: .1, floorY: GROUND, targetX: 534, targetY: GROUND - 8 };
  const game = { player, covers: [cover], hazards: [], enemyBullets: [grenade], visualFx: [], damageCooldown: 0,
    shake: 0, flash: 0, notice: '' };
  let hurts = 0;
  const system = createEnemyProjectileSystem({
    game, ground: GROUND, getPlayerBox: () => ({ x: player.x, y: player.y - 44, w: player.w, h: 44 }),
    getPlayerFloor: () => GROUND, rectHit, advanceProjectile: advanceEnemyProjectile,
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => true, segmentBlockedByClosedDoor: () => false,
    hurt: () => { hurts += 1; }, addParticles: quiet, tone: quiet, applyBlast: quiet
  });
  system.update(.12);
  assert.equal(hurts, 0, 'intact cover blocks the blast ray and prevents unavoidable cover kills');
});

test('Grenadier grenade explodes at the preselected far-side landing point and forces the player to move', () => {
  const player = { x: 420, y: GROUND, w: 42, h: 86, crouch: true, invuln: 0, floorIndex: 0 };
  const cover = { x: 400, w: 110, h: 68, high: true, blocksActors: true, blocksSight: true };
  const grenade = { type: 'grenadierGrenade', x: 575, y: 528, vx: -6, vy: -0.8, gravity: .22,
    r: 9, life: .85, fuse: .45, floorY: GROUND, targetX: 441, targetY: GROUND - 10 };
  const game = { player, covers: [cover], hazards: [], enemyBullets: [grenade], visualFx: [], damageCooldown: 0,
    shake: 0, flash: 0, notice: '' };
  let hurts = 0, blasts = 0;
  const system = createEnemyProjectileSystem({
    game, ground: GROUND, getPlayerBox: () => ({ x: player.x, y: player.y - 44, w: player.w, h: 44 }),
    getPlayerFloor: () => GROUND, rectHit, advanceProjectile: advanceEnemyProjectile,
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false, segmentBlockedByClosedDoor: () => false,
    hurt: () => { hurts += 1; }, addParticles: quiet, tone: quiet,
    applyBlast: () => { blasts += 1; }
  });
  system.update(.5);
  assert.equal(grenade.dead, true);
  assert.equal(hurts, 1);
  assert.equal(blasts, 0, 'Grenadier blast does not apply damage to enemy units');
  assert.ok(game.visualFx.some(fx => fx.kind === 'blast'));
  assert.match(game.notice, /СМЕНИТЕ ПОЗИЦИЮ/);
});

test('Ubermutant knife is damage-triggered only in rage and its projectile travels toward the player', () => {
  const player = { x: 400, y: GROUND, w: 42, h: 86, onGround: true };
  const enemy = { type: 11, x: 100, y: GROUND, w: 112, h: 154, floorY: GROUND, hp: 37, maxHp: 37,
    stun: 0, aim: 0, fireCooldown: 9, alerted: true, uberApproach: false, uberKnifeThrowCooldown: 0 };
  const enemyBullets = [], visualFx = [], state = { notice: '' };
  const runtime = createAttackRuntime({ playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }) });
  const dx = (enemy.x + enemy.w / 2) - (player.x + player.w / 2);
  runtime.updateUberMutant(enemy, { dt: .01, player, hidden: false, damageCooldown: 1,
    dx, sameLevel: true, covers: [], obstacles: [], enemyBullets, visualFx, state });
  assert.equal(!!enemy.uberRage, false);
  assert.equal(enemy.uberKnifeThrowTimer, 0, 'a healthy Ubermutant never throws a timed free knife');
  assert.equal(enemyBullets.some(bullet => bullet.type === 'knife' && bullet.thrownByUber), false);

  // Crossing the rage threshold turns on the red phase but does not itself throw.
  enemy.hp = 8; enemy.uberDamageKnifePending = false;
  runtime.updateUberMutant(enemy, { dt: .01, player, hidden: false, damageCooldown: 1,
    dx, sameLevel: true, covers: [], obstacles: [], enemyBullets, visualFx, state });
  assert.equal(enemy.uberRage, true);
  assert.equal(enemyBullets.some(bullet => bullet.type === 'knife' && bullet.thrownByUber), false,
    'rage entry alone does not create a knife projectile');

  const damage = createEnemyDeathSystem({ awardDeathRewards: () => {} });
  damage.damageEnemy(enemy, 1, 'bullet');
  assert.equal(enemy.uberDamageKnifePending, true, 'an actual hit queues the rage reaction');
  runtime.updateUberMutant(enemy, { dt: .01, player, hidden: false, damageCooldown: 1,
    dx, sameLevel: true, covers: [], obstacles: [], enemyBullets, visualFx, state });
  assert.ok(enemy.uberKnifeThrowTimer > 0, 'a red-phase damage reaction starts the knife wind-up');
  runtime.updateUberMutant(enemy, { dt: .42, player, hidden: false, damageCooldown: 1,
    dx, sameLevel: true, covers: [], obstacles: [], enemyBullets, visualFx, state });
  const thrown = enemyBullets.find(bullet => bullet.type === 'knife' && bullet.thrownByUber);
  assert.ok(thrown);
  assert.ok(thrown.vx > 0, 'the knife travels right toward the player');
  assert.equal(enemy.uberKnifeRightThrown, true);
  assert.ok(enemy.uberKnifeRestoreTimer > 0);
  assert.ok(visualFx.some(fx => fx.kind === 'uberKnifeThrow'));
  const { ctx, calls } = createCanvasRecorder();
  drawUberMutantSprite(ctx, enemy, 0);
  assert.equal(calls.some(call => call[0] === 'fillRect' && call[1] === enemy.x + 107 && call[2] === enemy.y - 91 + Math.sin(0) * .25), false);
});

test('Ubermutant rage sprint decreases x when the player is to its left', () => {
  const player = { x: 100, y: GROUND, w: 42, h: 86, onGround: true };
  const enemy = { type: 11, x: 430, y: GROUND, w: 112, h: 154, floorY: GROUND, hp: 8, maxHp: 34,
    stun: 0, aim: 0, alerted: true, uberBreakTimer: 0, uberKnifeThrowTimer: 0, uberMeleeTimer: 0 };
  const runtime = createAttackRuntime();
  const dx = enemy.x + enemy.w / 2 - (player.x + player.w / 2);
  const before = enemy.x;
  runtime.updateUberMutant(enemy, { dt: .1, player, hidden: false, damageCooldown: 1,
    dx, sameLevel: true, covers: [], obstacles: [], enemyBullets: [], visualFx: [], state: { notice: '' } });
  assert.ok(enemy.x < before, 'a boss to the right of the player must run left, toward the player');
  assert.equal(enemy.lookDir, -1);
});


test('Ubermutant overhead strike reuses the upper arm pair instead of drawing a third pair', () => {
  const { ctx, calls } = createCanvasRecorder();
  const enemy = { x: 100, y: GROUND, runPhase: 0, uberOverheadTimer: .3, uberMeleeTimer: 0,
    uberKnifeLeftThrown: false, uberKnifeRightThrown: false, aim: 0 };
  drawUberMutantSprite(ctx, enemy, 0);
  const idleUpperArmStarts = calls.filter(call => call[0] === 'moveTo' &&
    ((call[1] === enemy.x + 20 && call[2] === enemy.y - 119) ||
     (call[1] === enemy.x + 91 && call[2] === enemy.y - 119)));
  assert.equal(idleUpperArmStarts.length, 0, 'resting upper-arm paths are suppressed during the overhead pose');
  assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === enemy.x + 25 && call[2] === enemy.y - 119),
    'the existing upper shoulder anchors drive the overhead pose');
  assert.equal(enemyTypes[11].hp, 37, 'Ubermutant health is increased by three from its previous 34 HP');
});

test('Ubermutant lower-hand knife attack has an animated tell, a contact frame and one damaging hit', () => {
  const player = { x: 220, y: GROUND, w: 42, h: 86, onGround: true };
  const enemy = { type: 11, x: 100, y: GROUND, w: 112, h: 154, floorY: GROUND, hp: 37, maxHp: 37,
    stun: 0, aim: 0, fireCooldown: 9, alerted: true, uberApproach: false };
  const enemyBullets = [], visualFx = [], state = { notice: '' };
  let hurts = 0;
  const runtime = createAttackRuntime({ hurt: () => { hurts += 1; },
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }) });
  const dx = player.x + player.w / 2 - (enemy.x + enemy.w / 2);
  runtime.updateUberMutant(enemy, { dt: .01, player, hidden: false, damageCooldown: 0, dx, sameLevel: true,
    covers: [], obstacles: [], enemyBullets, visualFx, state });
  assert.ok(enemy.uberLowerSlashTimer > 0);
  assert.ok(visualFx.some(fx => fx.kind === 'uberLowerKnifeTell'));
  const { ctx, calls } = createCanvasRecorder();
  drawUberMutantSprite(ctx, enemy, 0);
  const slashPose = calls.map(call => call.join(':')).join('|');
  runtime.updateUberMutant(enemy, { dt: .43, player, hidden: false, damageCooldown: 0, dx, sameLevel: true,
    covers: [], obstacles: [], enemyBullets, visualFx, state });
  assert.equal(hurts, 1);
  assert.ok(visualFx.some(fx => fx.kind === 'uberLowerKnifeSlash'));
  assert.match(state.notice, /НИЖНИМИ НОЖАМИ/);
  assert.ok(slashPose.length > 100, 'the lower-arm slash is drawn as a dedicated animated pose');
});

test('Ubermutant breaks a mine in his approach lane and is damaged/stunned by its own blast', () => {
  const mine = { type: 'mine', x: 210, y: GROUND - 24, w: 44, h: 24, dead: false };
  const player = { x: 360, y: GROUND, w: 42, h: 86, onGround: true, invuln: 0 };
  const game = { player, obstacles: [mine], visualFx: [], shake: 0, flash: 0, covers: [] };
  const boss = { type: 11, x: 100, y: GROUND, w: 112, h: 154, floorY: GROUND, hp: 37, maxHp: 37,
    stun: 0, hit: 0, aim: 0, alerted: true, uberApproach: false, fireCooldown: 9 };
  const enemies = [boss];
  const explosions = createExplosionSystem({ getEnemies: () => enemies,
    damageEnemy: (target, amount) => { target.hp = Math.max(0, target.hp - amount); }, addParticles: quiet });
  const destruction = createEnvironmentDestructionSystem({ game, ground: GROUND,
    applyBlast: explosions.applyBlast, addParticles: quiet, tone: quiet });
  const blocked = (_x1, _y1, x2, _y2) => x2 >= mine.x && x2 <= mine.x + mine.w;
  const runtime = createAttackRuntime({ blocked });
  const enemyBullets = [], visualFx = [], state = { notice: '' };
  const dx = player.x + player.w / 2 - (boss.x + boss.w / 2);
  runtime.updateUberMutant(boss, { dt: .01, player, hidden: false, damageCooldown: 1, dx, sameLevel: true,
    covers: [], obstacles: game.obstacles, enemyBullets, visualFx, state,
    onObstacleDestroyed: (target, source) => destruction.destroyObstacle(target, source) });
  assert.ok(boss.uberBreakTimer > 0);
  runtime.updateUberMutant(boss, { dt: 1.02, player, hidden: false, damageCooldown: 1, dx, sameLevel: true,
    covers: [], obstacles: game.obstacles, enemyBullets, visualFx, state,
    onObstacleDestroyed: (target, source) => destruction.destroyObstacle(target, source) });
  assert.equal(mine.dead, true);
  assert.ok(boss.hp < 37, 'the blast damages the Ubermutant');
  assert.ok(boss.stun > 0, 'the blast interrupts the Ubermutant');
  assert.ok(game.visualFx.some(fx => fx.kind === 'mineExplosion'));
});

test('Ubermutant does not attempt to destroy a building-owned obstacle', () => {
  const obstacle = { type: 'concrete', x: 210, y: GROUND - 70, w: 70, h: 70, buildingId: 12, dead: false };
  const player = { x: 360, y: GROUND, w: 42, h: 86, onGround: true };
  const enemy = { type: 11, x: 100, y: GROUND, w: 112, h: 154, floorY: GROUND, hp: 37, maxHp: 37,
    stun: 0, aim: 0, fireCooldown: 9, alerted: true, uberApproach: false };
  const runtime = createAttackRuntime({ blocked: () => true });
  runtime.updateUberMutant(enemy, { dt: .01, player, hidden: false, damageCooldown: 1,
    dx: player.x + player.w / 2 - (enemy.x + enemy.w / 2), sameLevel: true,
    covers: [], obstacles: [obstacle], enemyBullets: [], visualFx: [], state: { notice: '' } });
  assert.equal(enemy.uberBreakTimer, 0);
  assert.equal(obstacle.dead, false);
});

test('Geist teleports to a safe player flank after a vanish/distortion tell and electric crackle', () => {
  const player = { x: 400, y: GROUND, w: 42, h: 86, floorIndex: 0, facing: 1, onGround: true, crouch: false, invuln: 0 };
  const geist = { type: 10, x: 650, y: GROUND - 76, w: 48, h: 54, floorY: GROUND, floorIndex: 0,
    stun: 0, dead: false, hit: 0, hp: 2, maxHp: 2, flightPhase: 0, diving: false, diveCooldown: 3,
    diveTime: 0, diveHit: false, fireCooldown: 3, aim: 0, attackPending: false, attackTimer: 0,
    geistBlinkCooldown: 0, offscreenTime: 0 };
  const game = { player, enemies: [geist], buildings: [], covers: [], obstacles: [], enemyBullets: [], visualFx: [],
    damageCooldown: 1, worldSpeed: 0, gameClock: 0, meleeCooldown: 0, notice: '' };
  const playerBox = () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h });
  const aiSystem = createEnemyAISystem({ enemyTypes, ground: GROUND, hiddenBy: quiet });
  const runtime = createAttackRuntime({ playerBox });
  let crackles = 0;
  const updater = createEnemyUpdateSystem({ game, enemyTypes, aiSystem, attackRuntime: runtime,
    dogAISystem: createDogAISystem({ random: () => .5 }), dogPackSystem: createDogPackSystem(),
    ground: GROUND, width: 1280, random: () => .5, playerBox, hiddenBy: quiet, hurt: quiet,
    addParticles: quiet, sfxGeist: () => { crackles += 1; }, tone: quiet,
    resolveActorCoverCollision: quiet, rectHit, isWorldBlocked: () => false });
  const origin = geist.x;
  updater.update({ dt: .01 });
  assert.equal(geist.geistBlinkState, 'vanish');
  assert.ok(game.visualFx.some(fx => fx.kind === 'geistVanish'));
  updater.update({ dt: .2 });
  assert.equal(geist.geistBlinkState, 'telegraph');
  assert.notEqual(geist.x, origin, 'Geist changes to the new flanking position while distorted');
  assert.ok(game.visualFx.some(fx => fx.kind === 'geistDistortion'));
  updater.update({ dt: .43 });
  assert.equal(geist.geistBlinkState, 'appear');
  updater.update({ dt: .23 });
  assert.equal(geist.geistBlinkState, null);
  assert.ok(crackles >= 3, 'vanish, distortion and appearance have electrical crackle cues');
  assert.ok(geist.geistBlinkCooldown >= 7);
});

test('Geist spawn threshold remains independently controlled', () => {
  const game = { distance: 1000, enemies: [], buildings: [] };
  const spawn = createEnemySpawnSystem({ game, enemyTypes, random: () => .02 });
  assert.equal(spawn.chooseEnemyType(), 10, 'a 2% roll now selects Geist; the former 1.8% threshold did not');
});


test('Sniffer spawn threshold receives one more percentage point over R26', () => {
  const game = { distance: 1000, enemies: [], buildings: [] };
  const increased = createEnemySpawnSystem({ game, enemyTypes, random: () => .125 });
  assert.equal(increased.chooseEnemyType(), 13,
    'a 12.5% roll enters the updated 12.67% threshold, but not the previous 11.67% threshold');
  const outside = createEnemySpawnSystem({ game, enemyTypes, random: () => .13 });
  assert.notEqual(outside.chooseEnemyType(), 13, 'a roll above the new threshold does not select Sniffer');
});

test('outdoor enemy spawns, including explicit world x coordinates, stay beyond the visible camera edge', () => {
  const game = { distance: 1400, enemies: [], buildings: [] };
  const spawner = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND, random: () => .5, rand: (a) => a });
  const enemy = spawner.spawnEnemy(48, 0);
  assert.ok(enemy);
  assert.ok(enemy.x >= 1280 + Math.max(150, enemy.w + 72), 'the full actor body begins outside the visible play area');
  const scriptedVisible = spawner.spawnEnemy(0, 1, { x: 420 });
  assert.ok(scriptedVisible);
  assert.ok(scriptedVisible.x >= 1280 + Math.max(150, scriptedVisible.w + 72),
    'an ordinary scripted world spawn cannot appear in the active visible firefight');
});

test('already-owned weapons are excluded from normal and forced spawn; throwing one makes it eligible again', () => {
  const unlocked = [true, true, true, true, true, true, true];
  const game = emptyEnvironmentGame(unlocked);
  const spawn = createEnvironmentSpawnSystem({ game, width: 640, ground: GROUND, random: () => .5,
    rand: a => a, getObstacleDimensions, createVerticalCover, spawnEnemy: quiet, chooseEnemyType: () => 0 });
  assert.equal(spawn.spawnPickup('weapon'), false, 'a forced weapon spawn cannot duplicate an owned weapon');
  unlocked[3] = true;
  const player = { weaponThrown: false, throwAnim: 0 };
  assert.equal(dropEmptyWeapon({ weapon: { ammo: 0, reloads: 0 }, weaponIndex: 3, unlocked, player }), true);
  assert.equal(unlocked[3], false);
  assert.equal(spawn.spawnPickup('weapon'), true);
  assert.equal(game.pickups.length, 1);
  assert.equal(game.pickups[0].weapon, 3, 'only the explicitly dropped weapon can be rolled');
});

test('enemy death reward weapon drop ignores every weapon already in the arsenal', () => {
  const game = { score: 0, distance: 2200, unlocked: Array(7).fill(true), pickups: [], obstacles: [], covers: [],
    visualFx: [], shake: 0, flash: 0, notice: '', weapons: [] };
  const rewards = createEnemyRewardSystem({ game, enemyTypes, random: () => .18,
    rand: (a, b) => a + (b - a) * .5, addParticles: quiet, playGoldSound: quiet, playUberDeathSound: quiet });
  rewards.awardDeathRewards({ type: 0, x: 100, y: GROUND, w: 62, h: 91, floorY: GROUND, dead: true });
  assert.equal(game.pickups.some(pickup => pickup.kind === 'weapon'), false);
});

test('Hunter and Grenadier cast soft procedural ground shadows with airborne scaling and no old black foot oval', () => {
  for (const type of [3, 4]) {
    const { ctx, calls } = createCanvasRecorder();
    const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
      hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
      weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
      spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
    const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
    const enemy = { type, x: 100, y: GROUND, floorY: GROUND, w: type === 3 ? 78 : 82, h: type === 3 ? 105 : 152,
      runPhase: 1, walkBlend: 1, stun: 0, hit: 0, aim: 0, attackPhase: .7,
      meleeWindup: 0, meleeRecover: 0, meleeCooldown: 0, meleeVariant: null };
    renderer.drawMutant(enemy);
    const shadow = calls.find(call => call[0] === 'ellipse' && Math.abs(call[2] - (GROUND - 1)) < .001);
    assert.ok(shadow, `type ${type} renders a grounded ellipse shadow`);
    assert.ok(shadow[3] >= 35, `type ${type} shadow follows the visible foot spread, not its narrower collision box`);
    assert.ok(calls.some(call => call[0] === 'createRadialGradient'), `type ${type} shadow has soft radial falloff`);
    assert.equal(calls.some(call => call[0] === 'set' && call[1] === 'fillStyle' && call[2] === '#252a27'), false);
    calls.length = 0;
    renderer.drawMutant({ ...enemy, y: GROUND - 110, walkBlend: .2 });
    const airborneShadow = calls.find(call => call[0] === 'ellipse' && Math.abs(call[2] - (GROUND - 1)) < .001);
    assert.ok(airborneShadow);
    assert.ok(airborneShadow[3] < shadow[3], 'shadow contracts as the mutant rises above the floor');
  }
});

test('three-storey keep has paired gargoyles at the third-floor wall edges and doors remain below the roof', () => {
  const building = createBuildingBlueprint(77, 100, 6, GROUND, () => .55);
  assert.equal(building.thirdFloorGargoyles.length, 2);
  assert.deepEqual(building.thirdFloorGargoyles.map(item => item.floor), [2, 2]);
  assert.equal(building.thirdFloorGargoyles[0].x < building.thirdFloorGargoyles[1].x, true);
  assert.equal(building.thirdFloorGargoyles[0].side, 'left');
  assert.equal(building.thirdFloorGargoyles[1].side, 'right');
  for (const door of building.doors) {
    const floorY = building.floorYs[door.floor];
    assert.ok(floorY - door.height >= building.top + 42 - .001,
      `door on floor ${door.floor} does not continue into the roof`);
  }
});

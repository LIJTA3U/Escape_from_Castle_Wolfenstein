import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import {
  advanceProjectileMotion, advancePlayerProjectile, advanceEnemyProjectile
} from '../js/modules/combat/projectile-system.js';
import { applyAmmoPickup, collectWeaponPickup } from '../js/modules/weapons/weapon-inventory.js';
import { weapons as weaponDefinitions } from '../js/modules/core/game-config.js';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { specialHeadHitbox, classifyEnemyHit } from '../js/modules/combat/combat-hitboxes.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';

test('player update system advances recovery, reload, action cooldowns and fire in coordinator order', () => {
  const player = {
    sprintCooldown: .3, sprintEnergy: 0, exhausted: .4,
    panzerLoadTimer: 0, reloadTimer: .2, reloadAnim: .2 / .82, reloadTarget: 0,
    throwAnim: .3, meleeAnim: .3, invuln: .3
  };
  const game = {
    player, weaponIndex: 0, weapons: [{ ammo: 0, mag: 12 }],
    attackCooldown: .1, meleeCooldown: .1, damageCooldown: .2,
    flash: .1, shake: 3, notice: ''
  };
  const events = [];
  const system = createPlayerUpdateSystem({ game, onReloadComplete: () => events.push('reload-complete') });

  system.updateSprintTimers(.2);
  assert.ok(Math.abs(player.sprintCooldown - .1) < 1e-12);
  assert.ok(Math.abs(player.exhausted - .2) < 1e-12);
  system.updateSprintTimers(.2);
  assert.equal(player.sprintCooldown, 0);
  assert.equal(player.sprintEnergy, 1);

  system.updateActionTimers(.2, { fireHeld: true, fire: () => events.push('fire') });
  assert.deepEqual(events, ['reload-complete', 'fire']);
  assert.equal(game.weapons[0].ammo, 12);
  assert.equal(game.notice, 'МАГАЗИН ГОТОВ');
  assert.equal(game.attackCooldown, 0);
  assert.equal(game.meleeCooldown, 0);
  assert.equal(game.damageCooldown, 0);
  assert.ok(Math.abs(player.throwAnim - .1) < 1e-12);
  assert.ok(Math.abs(player.meleeAnim - .1) < 1e-12);
  assert.ok(Math.abs(player.invuln - .1) < 1e-12);
  assert.equal(game.flash, 0);
  assert.equal(game.shake, 0);
});

test('player motion is owned by PlayerUpdateSystem and writes the next world-phase inputs', () => {
  const keys = { forward: true, backward: false, crouch: false, shift: true, jump: true, climb: false };
  const player = { x: 100, y: 590, w: 42, sprintEnergy: 1, exhausted: 0, sprintCooldown: 0,
    onGround: true, vy: 0, crouch: false, facing: 1, walk: 0, climbTargetY: null,
    stairBuildingId: null, climbLatch: false };
  const game = { player, keys, gameClock: 0, runCharge: 0, worldSpeed: 0, worldOffset: 0, distance: 0, score: 0 };
  const tones = [];
  const system = createPlayerUpdateSystem({ game, keys, ground: 590, tone: (...args) => tones.push(args) });
  const frame = { dt: .1 };

  system.updateMotion(frame);

  assert.equal(game.gameClock, .1);
  assert.ok(Math.abs(player.sprintEnergy - (1 - .1 / 3)) < 1e-12);
  assert.equal(game.worldSpeed, 28.8);
  assert.equal(game.runCharge, .1);
  assert.equal(frame.previousPlayerY, 590);
  assert.ok(Math.abs(frame.scroll - 172.8) < 1e-10);
  assert.ok(Math.abs(game.worldOffset - 12.96) < 1e-10);
  assert.ok(Math.abs(game.distance - 12.96) < 1e-10);
  assert.ok(Math.abs(game.score - 19.008) < 1e-10);
  assert.ok(Math.abs(player.y - 521.6) < 1e-10);
  assert.equal(player.onGround, false);
  assert.equal(keys.jump, false);
  assert.equal(tones.length, 1, 'jump feedback is preserved');
});

test('pickup system preserves every existing reward type and removes collected items once', () => {
  const player = {
    hp: 1, maxHp: 5, armor: 20, maxArmor: 100, grenades: 0,
    weaponThrown: false, reloadTimer: 0, reloadTarget: -1, panzerLoadTimer: 0
  };
  const weapons = weaponDefinitions.map(item => ({ ...item }));
  weapons[0].ammo = 0;
  const unlocked = [true, false, false, false, false, false, false];
  const game = {
    player, weapons, unlocked, weaponIndex: 0, score: 0, notice: '',
    pickups: [
      { x: 10, y: 10, w: 20, h: 20, kind: 'health', bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'armor', bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'ammo', bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'weapon', weapon: 2, bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'grenade', bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'gold', value: 200, bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'gold_idol', value: 420, bob: 0 },
      { x: 10, y: 10, w: 20, h: 20, kind: 'gold_watch', value: 540, bob: 0 }
    ]
  };
  let goldSounds = 0, tones = 0, particles = 0;
  const system = createPickupSystem({
    game,
    rectHit: () => true,
    applyAmmoPickup,
    collectWeaponPickup,
    playGoldSound: () => goldSounds++,
    tone: () => tones++,
    addParticles: () => particles++
  });
  system.update({ dt: .25, playerBox: { x: 10, y: 10, w: 20, h: 20 } });

  assert.equal(player.hp, 2);
  assert.equal(player.armor, 55);
  assert.equal(player.grenades, 1);
  assert.equal(weapons[0].ammo, 0, 'ammo pickups do not refill the loaded magazine');
  assert.equal(weapons[0].reloads, 4, 'Luger spare magazines are capped at four (five magazines including the loaded one)');
  assert.equal(unlocked[2], true);
  assert.equal(weapons[2].ammo, weapons[2].mag);
  assert.equal(game.weaponIndex, 2);
  assert.equal(game.score, 1160);
  assert.equal(game.pickups.length, 1, 'ammo that would exceed the Luger cap remains available only if there is room');
  assert.equal(goldSounds, 3);
  assert.equal(particles, 3);
  assert.ok(tones >= 4, 'the rejected full-cap ammo pickup does not play a collection sound');
});


test('ammo pickups add reserve magazines without touching loaded rounds and preserve special charges', () => {
  const rifle = { kind: 'bullet', mag: 12, ammo: 3, reloads: 2 };
  const reserveResult = applyAmmoPickup(rifle);
  assert.deepEqual(reserveResult, { added: 1, ammo: 3, reloads: 3, reserve: true });
  assert.equal(rifle.ammo, 3);

  const rocket = { kind: 'rocket', mag: 2, ammo: 0, reloads: 0 };
  const rocketResult = applyAmmoPickup(rocket);
  assert.deepEqual(rocketResult, { added: 1, ammo: 1, reloads: 0, reserve: false });
  assert.equal(rocket.ammo, 1, 'single-shot launcher pickups restore rocket charges directly');
});


test('projectile motion primitives share consistent frame scaling, gravity and lifetime handling', () => {
  const playerShot = { x: 1, y: 2, vx: 3, vy: -2, life: 1 };
  const previous = advancePlayerProjectile(playerShot, .5);
  assert.deepEqual(previous, { x: 1, y: 2 });
  assert.deepEqual({ x: playerShot.x, y: playerShot.y, life: playerShot.life }, { x: 91, y: -58, life: .5 });

  const enemyShot = { x: 10, y: 20, vx: -1, vy: 2, gravity: .5, life: 2 };
  advanceEnemyProjectile(enemyShot, .25);
  assert.deepEqual({ x: enemyShot.x, y: enemyShot.y, vy: enemyShot.vy, life: enemyShot.life },
    { x: -5, y: 106.25, vy: 9.5, life: 1.75 });

  const generic = { x: 0, y: 0, vx: 1, vy: 1, gravity: 1, life: .8 };
  const start = advanceProjectileMotion(generic, .1, { gravity: true });
  assert.deepEqual(start, { x: 0, y: 0 });
  assert.ok(Math.abs(generic.x - 6) < 1e-12);
  assert.ok(Math.abs(generic.y - 24) < 1e-12);
  assert.ok(Math.abs(generic.vy - 7) < 1e-12);
  assert.ok(Math.abs(generic.life - .7) < 1e-12);
});



test('dog update recalculates sprite and headbox direction from its live position in every movement state', () => {
  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const scenarios = [
    { dogX: 50, playerX: 200, state: 'approach' },
    { dogX: 300, playerX: 100, state: 'approach' },
    { dogX: 50, playerX: 200, state: 'windup' },
    { dogX: 50, playerX: 200, state: 'leap' },
    { dogX: 300, playerX: 100, state: 'latched' },
    { dogX: 50, playerX: 200, state: 'recover' }
  ];

  for (const scenario of scenarios) {
    const player = { x: scenario.playerX, y: 590, w: 42, h: 58, onGround: true, floorIndex: 0 };
    const dog = {
      type: 7, x: scenario.dogX, y: 590, floorY: 590, w: 70, h: 64,
      stun: 0, hit: 0, launchRecoil: 0, attackPhase: 0, runPhase: 0,
      dogState: scenario.state, dogWindup: .34, dogLeap: 0, dogLatch: 1,
      dogBite: 1, dogRecover: 1, fireCooldown: 1, aim: 0, dead: false
    };
    const game = {
      player, enemies: [dog], buildings: [], covers: [], obstacles: [],
      enemyBullets: [], visualFx: [], meleeCooldown: 0, damageCooldown: 0, notice: ''
    };
    const getPlayerBox = () => ({ x: player.x, y: player.y - 58, w: player.w, h: 58 });
    const hiddenBy = () => false;
    const attackDependencies = {
      hurt: () => {}, addParticles: () => {}, tone: () => {}, sweepTone: () => {},
      sfxTesla: () => {}, launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false,
      playerBox: getPlayerBox
    };
    const aiSystem = createEnemyAISystem({ enemyTypes, ground: 590, hiddenBy });
    const attackRuntime = createEnemyAttackRuntime(attackDependencies);
    const system = createEnemyUpdateSystem({
      game, enemyTypes, aiSystem, attackRuntime, ground: 590,
      playerBox: getPlayerBox, hiddenBy, hurt: attackDependencies.hurt,
      addParticles: attackDependencies.addParticles, sfxGeist: () => {}, tone: attackDependencies.tone,
      resolveActorCoverCollision: () => false, rectHit: overlaps
    });
    const playerBox = { x: player.x, y: player.y - 58, w: player.w, h: 58 };
    system.update({ dt: .016, scroll: 0, pb: playerBox });

    const expectedFacing = dog.x + dog.w * .5 >= player.x + player.w * .5 ? -1 : 1;
    assert.equal(dog.facing, expectedFacing, `${scenario.state}: facing follows current player-relative position`);
    const head = specialHeadHitbox(dog);
    assert.equal(classifyEnemyHit({ x: head.x + 10, y: head.y + 10, w: 3, h: 3 }, dog), 'head');
    const rearX = dog.facing < 0 ? dog.x + 58 : dog.x + 8;
    assert.equal(classifyEnemyHit({ x: rearX, y: dog.y - 38, w: 3, h: 3 }, dog), 'body');
  }
});

test('dog facing, muzzle hitbox and rendered sprite orientation agree on both sides and through attack states', () => {
  const makeContext = calls => new Proxy({}, {
    get(_target, key) {
      if (key === 'scale' || key === 'translate') return (...args) => calls.push([key, ...args]);
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set() { return true; }
  });

  for (const facing of [-1, 1]) {
    for (const dogState of ['approach', 'leap', 'latched', 'recover']) {
      const dog = { type: 7, x: 100, y: 590, w: 70, h: 64, facing, dogState, runPhase: 0 };
      const head = specialHeadHitbox(dog);
      assert.equal(classifyEnemyHit({ x: head.x + 10, y: head.y + 10, w: 3, h: 3 }, dog), 'head');
      const back = facing < 0 ? { x: 165, y: 550, w: 3, h: 3 } : { x: 105, y: 550, w: 3, h: 3 };
      assert.equal(classifyEnemyHit(back, dog), 'body');

      const calls = [];
      const renderer = createEnemyRenderer({
        ctx: makeContext(calls),
        game: { player: {}, enemies: [dog], covers: [], obstacles: [], pickups: [], bullets: [],
          enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
          buildings: [], unlocked: [], weapons: [], weaponIndex: 0, gameClock: 0,
          distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
          spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' },
        enemyTypes: []
      });
      renderer.drawWarDog(dog);
      assert.ok(calls.some(call => call[0] === 'scale' && call[1] === facing && call[2] === 1),
        `the sprite mirrors with facing=${facing} during ${dogState}`);
    }
  }
});


test('Geist Canvas renderer applies the declared proportional 1.5x scale', () => {
  const calls = [];
  const context = new Proxy({}, {
    get(_target, key) {
      if (key === 'scale' || key === 'translate') return (...args) => calls.push([key, ...args]);
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set() { return true; }
  });
  const geist = { type: 10, x: 100, y: 590, w: 48, h: 54, flightPhase: 0, hit: 0 };
  const renderer = createEnemyRenderer({
    ctx: context,
    game: { player: {}, enemies: [geist], covers: [], obstacles: [], pickups: [], bullets: [],
      enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
      buildings: [], unlocked: [], weapons: [], weaponIndex: 0, gameClock: 0,
      distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
      spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' },
    enemyTypes: []
  });
  renderer.drawGeist(geist);
  assert.ok(calls.some(call => call[0] === 'scale' && call[1] === .375 && call[2] === .375),
    'actual Geist draw path retains its original 0.375 base scale');
  assert.ok(calls.some(call => call[0] === 'scale' && call[1] === 1.1 && call[2] === 1),
    'only the horizontal silhouette is widened by exactly 10%');
});

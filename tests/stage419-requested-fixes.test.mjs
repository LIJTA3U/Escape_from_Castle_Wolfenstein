import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { advanceEnemyProjectile } from '../js/modules/combat/projectile-system.js';
import { createPlayerTraversalSystem } from '../js/modules/player/player-traversal-system.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { drawUberMutantSprite } from '../js/modules/enemies/rendering/uber-mutant-renderer.js';

const GROUND = 590;

function makeCanvasRecorder() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([String(key), ...args]);
    },
    set() { return true; }
  });
  return { ctx, calls };
}

test('grenade thrown from a raised vertical platform uses that surface and falls to ground after leaving it', () => {
  const platform = { id: 'raised-lift', type: 'vertical_platform', x: 100, w: 132, platformY: 460, dead: false };
  const player = { x: 100, y: 460, w: 42, h: 80, floorIndex: 1, onGround: true,
    facing: 1, crouch: false, grenades: 1, invuln: 0 };
  const game = { state: 'playing', player, weapons: [], weaponIndex: 0, unlocked: [],
    enemyBullets: [], obstacles: [platform], covers: [], enemies: [], hazards: [],
    visualFx: [], shake: 0, flash: 0, notice: '', damageCooldown: 0 };
  const actions = createPlayerActions({ game, ground: GROUND, getBuildingFloorY: (ground, floor) => ground - floor * 193 });
  actions.throwGrenade();

  const grenade = game.enemyBullets[0];
  assert.equal(grenade.floorY, platform.platformY, 'the projectile starts with the real platform surface');
  assert.equal(grenade.supportPlatformId, platform.id);
  assert.equal(grenade.fallbackFloorY, GROUND, 'leaving a free-standing lift falls toward the road');

  let blast = null;
  const system = createEnemyProjectileSystem({
    game, ground: GROUND, width: 1280, height: 720,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getPlayerFloor: () => player.y,
    rectHit: () => false,
    advanceProjectile: advanceEnemyProjectile,
    segmentBlockedByWorld: () => false,
    segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false,
    hurt: () => {}, addParticles: () => {}, tone: () => {},
    applyBlast: (origin) => { blast = origin; }
  });
  for (let tick = 0; tick < 130 && !grenade.dead; tick += 1) system.update(1 / 60);

  assert.equal(grenade.touchedGround, true, 'the grenade must register a real surface contact');
  assert.equal(grenade.dead, true, 'the fuse eventually detonates the grenade');
  assert.ok(blast && Math.abs(blast.y - (GROUND - 10)) < 0.001,
    'after leaving the platform, detonation is resolved at ground level rather than in the air');
});

test('W only ascends and Z descends both the stair flight and service ladder', () => {
  const building = { id: 4, x: 100, w: 420, floorYs: [GROUND, 445], ladderOffset: 300,
    stairStart: 80, stairEnd: 190,
    stairLinks: [{ fromFloor: 0, toFloor: 1, fromX: 80, toX: 190 }] };
  const makePlayer = (x, y, floorIndex) => ({ x, y, w: 42, h: 80, floorIndex,
    onGround: true, vy: 0, climbTargetY: null, climbBuildingId: null,
    stairBuildingId: null, stairTravel: null, stairProgress: 0 });

  const ladderPlayer = makePlayer(building.x + building.ladderOffset - 21, GROUND, 0);
  const ladderGame = { player: ladderPlayer, buildings: [building], worldSpeed: 0, notice: '' };
  const ladderTraversal = createPlayerTraversalSystem({ game: ladderGame, ground: GROUND, width: 1280 });
  ladderTraversal.tryClimb();
  assert.equal(ladderPlayer.climbTargetY, 445, 'W starts an upward service-ladder traversal');
  ladderPlayer.climbTargetY = null; ladderPlayer.climbBuildingId = null;
  ladderPlayer.y = 445; ladderPlayer.floorIndex = 1; ladderPlayer.onGround = true;
  ladderTraversal.tryClimb();
  assert.equal(ladderPlayer.climbTargetY, null, 'W cannot reverse direction at the top floor');
  assert.match(ladderGame.notice, /ВЕРХНЕМ ЭТАЖЕ/);
  ladderTraversal.tryDescend();
  assert.equal(ladderPlayer.climbTargetY, GROUND, 'Z starts downward service-ladder traversal');

  const stairPlayer = makePlayer(building.x + building.stairEnd - 21, 445, 1);
  const stairGame = { player: stairPlayer, buildings: [building], worldSpeed: 0, notice: '' };
  const stairTraversal = createPlayerTraversalSystem({ game: stairGame, ground: GROUND, width: 1280 });
  stairTraversal.tryDescend();
  assert.equal(stairPlayer.stairTravel.to, GROUND, 'Z descends the stair flight');
});

test('Ubermutant performs a unique dual-knife ground combo with one timed damage frame', () => {
  let damage = 0;
  const fx = [];
  const runtime = createEnemyAttackRuntime({
    hurt: () => { damage += 1; }, addParticles: () => {}, tone: () => {}, sweepTone: () => {},
    sfxTesla: () => {}, launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false,
    playerBox: () => ({ x: 100, y: 510, w: 42, h: 80 })
  });
  const enemy = { type: 11, x: 125, y: 590, w: 112, h: 154, floorY: 590, hp: 40, maxHp: 40,
    stun: 0, fireCooldown: 3, aim: 0, runPhase: 0, uberRage: false,
    uberKnifeCooldown: 0, uberMeleeCooldown: 0, uberMeleeTimer: 0, uberMeleeDuration: .76,
    uberMeleeHit: false, uberOverheadTimer: 0 };
  const player = { x: 100, y: 590, w: 42, h: 80, onGround: true };
  const state = { notice: '' };
  runtime.updateUberMutant(enemy, { dt: .01, player, hidden: false, damageCooldown: 0,
    dx: 46, sameLevel: true, covers: [], obstacles: [], enemyBullets: [], visualFx: fx, state });
  assert.ok(enemy.uberMeleeTimer > .7, 'a distinct wind-up animation begins at close range');
  assert.ok(fx.some(item => item.kind === 'uberKnifeTell'));
  assert.equal(damage, 0, 'the tell gives the player time to react');

  runtime.updateUberMutant(enemy, { dt: .4, player, hidden: false, damageCooldown: 0,
    dx: 46, sameLevel: true, covers: [], obstacles: [], enemyBullets: [], visualFx: fx, state });
  assert.equal(damage, 1, 'the cross-cut applies damage exactly on its hit frame');
  assert.ok(fx.some(item => item.kind === 'uberKnifeCross'));
  runtime.updateUberMutant(enemy, { dt: .08, player, hidden: false, damageCooldown: 0,
    dx: 46, sameLevel: true, covers: [], obstacles: [], enemyBullets: [], visualFx: fx, state });
  assert.equal(damage, 1, 'one swing cannot hit repeatedly');

  const idle = makeCanvasRecorder();
  const attacking = makeCanvasRecorder();
  drawUberMutantSprite(idle.ctx, { x: 100, y: GROUND, runPhase: .4 }, 1);
  drawUberMutantSprite(attacking.ctx, { x: 100, y: GROUND, runPhase: .4,
    uberMeleeTimer: .4, uberMeleeDuration: .76, lookDir: -1 }, 1);
  assert.ok(attacking.calls.length > idle.calls.length, 'the melee state adds its dedicated animated arms and blades');
});

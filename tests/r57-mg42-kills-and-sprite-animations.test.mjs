import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createMG42EmplacementSystem, MG42_EMPLACEMENT_TUNING } from '../js/modules/world/mg42-emplacement-system.js';
import { createMG42DestructionSystem } from '../js/modules/world/mg42-destruction-system.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { createRunSession } from '../js/modules/core/run-session.js';
import { createProgressionSystem, ACHIEVEMENT_DEFINITIONS } from '../js/modules/progression/progression-system.js';
import { buildHudSnapshot } from '../js/modules/ui/hud-system.js';
import { selectBlazkowiczActionSpriteFrame, selectBlazkowiczSpriteFrame } from '../js/modules/player/player-sprite-atlas.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';

const quiet = () => {};

function makeWorld() {
  const nest = { id: 'mg42-test', type: 'mg42_nest', x: 220, y: 590, w: 158, h: 84,
    hp: 5, maxHp: 5, dead: false, fireTimer: 6, burstRemaining: 0, burstTimer: 0, shotsFired: 0 };
  const game = { player: { x: 50, y: 590, w: 42, hp: 5, invuln: 0 }, obstacles: [nest],
    enemyBullets: [], visualFx: [], score: 0, shake: 0, notice: '' };
  return { game, nest };
}

test('MG 42 emplacement waits six seconds and then fires one six-round burst', () => {
  const { game, nest } = makeWorld();
  const system = createMG42EmplacementSystem({ game, ground: 590, addParticles: quiet, tone: quiet });
  assert.deepEqual(MG42_EMPLACEMENT_TUNING, {
    firstBurstDelay: 6, burstShots: 6, burstInterval: .095, projectileSpeed: 15.5
  });
  system.update(5.99);
  assert.equal(game.enemyBullets.length, 0, 'no early warning shot before six seconds');
  system.update(.01);
  assert.equal(game.enemyBullets.length, 1, 'the first round fires at t=6.00');
  system.update(.475);
  assert.equal(game.enemyBullets.length, 6, 'the burst consists of exactly six rounds');
  assert.equal(nest.shotsFired, 6);
  assert.equal(nest.burstRemaining, 0);
  assert.equal(nest.fireTimer, 6, 'the next burst begins after a six-second cooldown');
  assert.ok(game.enemyBullets.every(bullet => bullet.type === 'mg42' && bullet.damage === 1));
});


test('MG 42 rounds enter the regular hostile-projectile collision pipeline and damage the player', () => {
  const game = { player: { x: 100, y: 590, w: 42, h: 86, invuln: 0 }, enemyBullets: [
    { type: 'mg42', x: 0, y: 548, vx: 18, vy: 0, r: 3, damage: 1, life: 2.25, floorY: 590, gravity: 0 }
  ], hazards: [], visualFx: [], damageCooldown: 0, shake: 0 };
  let hits = 0;
  const system = createEnemyProjectileSystem({ game, ground: 590, width: 1280, height: 720,
    getPlayerBox: () => ({ x: 100, y: 504, w: 42, h: 86 }), getPlayerFloor: () => 590,
    rectHit: () => false, advanceProjectile: (bullet, dt) => { bullet.x += bullet.vx * dt * 60; bullet.y += bullet.vy * dt * 60; bullet.life -= dt; },
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false, hurt: damage => { hits += damage; },
    addParticles: quiet, tone: quiet, applyBlast: quiet
  });
  system.update(.1);
  assert.equal(hits, 1);
  assert.equal(game.enemyBullets.length, 0, 'the consumed MG42 round is compacted after impact');
});

test('MG 42 emplacement can be destroyed by exactly five direct Luger hits and awards one achievement', () => {
  const { game, nest } = makeWorld();
  const achievements = [];
  const system = createMG42DestructionSystem({ game, ground: 590, addParticles: quiet, tone: quiet,
    trackAchievement: id => achievements.push(id) });
  for (let hit = 0; hit < 4; hit += 1) {
    assert.equal(system.damageMG42Nest(nest, { type: 0 }, { x: nest.x + 10, y: 550 }), true);
    assert.equal(nest.hp, 4 - hit);
    assert.equal(nest.dead, false);
  }
  assert.equal(system.damageMG42Nest(nest, { type: 0 }, { x: nest.x + 10, y: 550 }), true);
  assert.equal(nest.hp, 0);
  assert.equal(nest.dead, true);
  assert.equal(game.score, 250);
  assert.deepEqual(achievements, ['mg42_nest_destroyed']);
  assert.equal(system.damageMG42Nest(nest, { type: 0 }), false, 'a destroyed nest cannot be farmed for score or achievements');
  assert.deepEqual(achievements, ['mg42_nest_destroyed']);
});

test('MG 42 spawn uses only Wehrmacht infantry or SS operators and never a shield bearer', () => {
  for (const [randomValue, faction, allowedType] of [[0, 'wehrmacht', 0], [.51, 'wehrmacht', 2], [.99, 'ss', 8]]) {
    const game = { distance: 900, obstacles: [], covers: [], buildings: [], pickups: [] };
    const system = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590,
      random: () => randomValue, rand: () => 0,
      getObstacleDimensions, createVerticalCover: () => null,
      spawnEnemy: () => null, chooseEnemyType: () => 0 });
    assert.equal(system.spawnObstacle(90, 'mg42_nest'), true);
    const nest = game.obstacles[0];
    assert.equal(nest.type, 'mg42_nest');
    assert.equal(nest.operatorFaction, faction);
    assert.equal(nest.operatorType, allowedType);
    assert.ok([0, 1, 2, 8].includes(nest.operatorType));
    assert.notEqual(nest.operatorType, 12);
    assert.equal(nest.hp, 5);
    assert.equal(nest.fireTimer, 6);
    assert.equal(nest.blocksActors, true);
    assert.equal(nest.blocksProjectiles, true);
  }
});

test('every enemy death, including story-managed boss deaths, increments the per-run counter once', () => {
  let kills = 0;
  const achievementEvents = [];
  const system = createEnemyDeathSystem({ awardDeathRewards: quiet,
    onEnemyKilled: enemy => {
      kills += 1;
      if (kills === 100) achievementEvents.push('run_100_kills');
    } });
  for (let index = 0; index < 99; index += 1) {
    const enemy = { hp: 1, dead: false, type: index % 14 };
    assert.equal(system.damageEnemy(enemy, 2, 'bullet').lethal, true);
    assert.equal(system.killEnemy(enemy, 'duplicate'), false);
  }
  const storyBoss = { hp: 1, dead: false, type: 14, storyBossManaged: true, storyBossId: 'scribe' };
  assert.equal(system.damageEnemy(storyBoss, 1, 'rail').lethal, true);
  assert.equal(kills, 100);
  assert.deepEqual(achievementEvents, ['run_100_kills']);
  assert.equal(system.killEnemy(storyBoss, 'duplicate'), false);
  assert.equal(kills, 100);
});

test('a new run resets kills and the HUD exposes a zero-padded run total', () => {
  const game = { keys: {}, runKills: 99 };
  const session = createRunSession({ game, createPlayerState: () => ({ hp: 5 }),
    runSeedManager: { beginRun: () => 123 }, resetRandomStreams: quiet,
    progressionSystem: { reset: quiet }, noDamageKillStreak: { reset: quiet },
    weapons: [], weaponDefinitions: [], resetWeaponRuntime: quiet, updateHud: quiet });
  session.reset();
  assert.equal(game.runKills, 0);
  const hud = buildHudSnapshot({ runKills: 7, player: { hp: 3, maxHp: 5 }, weapon: { name: 'Luger', ammo: 8 } });
  assert.equal(hud.kills, '007');
});

test('requested achievement titles are present and unlock through the progression actions', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key) };
  const progression = createProgressionSystem(storage, () => new Date('2026-12-11T00:00:00.000Z'));
  const mg = progression.recordAction('mg42_nest_destroyed');
  const billy = progression.recordAction('run_100_kills');
  assert.equal(mg.id, 'mg42_nest_destroyed');
  assert.equal(mg.title, 'ТИШИНА НА ПЕРИМЕТРЕ');
  assert.equal(billy.id, 'run_100_kills');
  assert.equal(billy.title, 'Жуткий Билли');
  assert.equal(ACHIEVEMENT_DEFINITIONS.find(item => item.id === 'run_100_kills').description,
    'Убить 100 врагов за одно прохождение');
});

test('Blazkowicz Sprite mode has full-body action frames, including a six-frame bayonet strike', () => {
  const ready = selectBlazkowiczActionSpriteFrame({ player: { onGround: true, meleeAnimKind: 'bayonet', meleeAnim: .33 } });
  const strike = selectBlazkowiczActionSpriteFrame({ player: { onGround: true, meleeAnimKind: 'bayonet', meleeAnim: .1 } });
  assert.equal(ready.animation, 'bayonet');
  assert.equal(ready.atlasFrame, 30);
  assert.equal(strike.animation, 'bayonet');
  assert.equal(strike.atlasFrame, 34);
  assert.equal(ready.groundAnchorY, 108);
  assert.equal(strike.groundAnchorY, 108);
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, meleeAnimKind: 'knife', meleeAnim: .1 } }).animation, 'knifeStrike');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, pickupAnim: .3 } }).animation, 'pickup');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: false, vy: -5 } }).animation, 'jumpUp');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, damagePulse: .2 } }).animation, 'hit');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: false, climbTargetY: 400 } }).animation, 'climb');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { hp: 0 } }).animation, 'death');
  assert.equal(selectBlazkowiczSpriteFrame({ player: { crouch: true }, worldSpeed: 0 }).animation, 'crouch');
  assert.equal(selectBlazkowiczSpriteFrame({ player: {}, worldSpeed: 15 }).animation, 'run');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, fireAnim: .1 } }), null,
    'weapon atlas owns firing/recoil; a generic full-body rifle is never layered over the selected gun');
  assert.equal(selectBlazkowiczActionSpriteFrame({ player: { onGround: true, reloadAnim: .4 } }), null,
    'weapon atlas owns reload and keeps its hand/grip transform');
});

test('generated Blazkowicz atlas uses one source scale and strips detached sheet marks', async () => {
  const metadata = JSON.parse(await readFile(new URL('../assets/sprites/blazkowicz/blazkowicz-full-atlas.frames.json', import.meta.url), 'utf8'));
  const generator = await readFile(new URL('../scripts/generate-player-full-atlas.py', import.meta.url), 'utf8');
  assert.equal(metadata.frames.length, 42);
  assert.deepEqual([...new Set(metadata.frames.map(frame => frame.sourceScale))], [.5]);
  assert.ok(metadata.frames.every(frame => frame.groundAnchorY === 108 && frame.detachedMarksRemoved));
  assert.match(generator, /remove_detached_sheet_marks/);
  assert.match(generator, /UNIFORM_SOURCE_SCALE = 0\.50/);
  assert.match(generator, /largest/);
});


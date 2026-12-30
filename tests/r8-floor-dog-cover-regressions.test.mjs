import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getCombatPlayerFloor } from '../js/modules/combat/combat-system-graph.js';
import { getBuildingFloorY } from '../js/modules/world/building-geometry.js';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { createDogAttackController } from '../js/modules/enemies/attack-controllers/dog-attack-controller.js';
import { resolveDogSeparation } from '../js/modules/enemies/enemy-separation.js';
import { createEnvironmentSpawnSystem, MIN_COVER_GAP } from '../js/modules/world/environment-spawn.js';

const GROUND = 590;
const player = { x: 120, y: GROUND, w: 42, h: 86, onGround: true, floorIndex: 0 };

function dog(overrides = {}) {
  return { type: 7, x: 400, y: GROUND, floorY: GROUND, w: 70, h: 64,
    dead: false, stun: 0, facing: -1, dogState: 'approach', dogAlerted: true,
    dogLeap: 0, dogLatch: 0, dogWindup: 0, runPhase: 0, ...overrides };
}

test('combat projectile floor resolver imports and uses shared building floor geometry', () => {
  const upper = { floorIndex: 2, climbTargetY: null, stairBuildingId: null, y: 210 };
  assert.equal(getCombatPlayerFloor(upper, GROUND), getBuildingFloorY(GROUND, 2));
  assert.equal(getCombatPlayerFloor({ ...upper, climbTargetY: 320 }, GROUND), 210,
    'during a ladder transition use the live vertical position');
  assert.equal(getCombatPlayerFloor({ ...upper, climbTargetY: undefined }, GROUND), getBuildingFloorY(GROUND, 2),
    'an absent transition field must not be mistaken for an active climb');
});

test('generic enemy AI does not apply a second locomotion step to dogs', () => {
  const enemyTypes = Array.from({ length: 14 }, (_, type) => ({ range: type === 7 ? 430 : 760 }));
  const ai = createEnemyAISystem({ enemyTypes, ground: GROUND, hiddenBy: () => false });
  const enemy = dog({ x: 520, dogState: 'approach' });
  const startX = enemy.x;
  ai.update(enemy, { dt: .2, player, playerBox: { x: player.x, y: player.y - 70, w: player.w, h: 70 }, buildings: [] });
  assert.equal(enemy.x, startX, 'only dogAI/attack controller may move the canine');
});

test('dogs are separated from their pack without pushing either body through a wall', () => {
  const left = dog({ x: 100, facing: 1 });
  const right = dog({ x: 120, facing: -1 });
  const blocked = (x1, _y1, x2) => x2 < x1;
  const corrections = resolveDogSeparation([left, right], { ground: GROUND, isWorldBlocked: blocked });
  assert.ok(corrections > 0);
  assert.equal(left.x, 100, 'the wall-blocked dog remains in its last safe position');
  assert.ok(right.x > 120, 'the unobstructed dog moves away to resolve the overlap');
  assert.ok(right.x - left.x >= 77, 'the dogs keep a visible body-width gap');
  assert.ok(left.dogSeparationCooldown > 0 && right.dogSeparationCooldown > 0,
    'both dogs pause briefly so their steering cannot immediately recreate the pile-up');
});

test('dog patrol pauses after a blocked patrol step instead of resetting every tick', () => {
  const ai = createDogAISystem({ random: () => .5 });
  const enemy = dog({ x: 400, dogState: 'patrol', dogAlerted: false,
    dogPatrolMinX: 100, dogPatrolMaxX: 700, dogPatrolDirection: -1, dogBlockedWait: .35 });
  ai.update(enemy, { dt: .1, player, visible: false, sameLevel: true });
  assert.equal(enemy.x, 400);
  assert.ok(enemy.dogBlockedWait > 0);
});

test('dog chase and leap movement are rejected by a swept body collision', () => {
  const controller = createDogAttackController({
    ground: GROUND, hurt: () => {}, addParticles: () => {}, tone: () => {},
    segmentBlockedByWorld: (x1, _y1, x2, _y2, _floor, _exclude, _ignored, halfWidth, halfHeight) => {
      assert.ok(halfWidth >= 20 && halfHeight >= 20, 'collision query covers the dog body, not a point ray');
      return Math.min(x1, x2) < 280 && Math.max(x1, x2) > 280;
    }
  });
  const enemy = dog({ x: 160, dogState: 'approach', dogAlerted: true });
  controller(enemy, { dt: .4, player: { ...player, x: 500 }, hidden: false, visible: true,
    canAttack: true, targetX: 521, sameLevel: true, damageCooldown: 0, state: { notice: '' } });
  assert.equal(enemy.x, 160, 'the dog does not cross the blocked vertical barrier');
  assert.equal(enemy.dogState, 'search');
  assert.ok(enemy.dogBlockedDoorCooldown > 0);
});

test('a blocked dog holds its facing and search state during the navigation cooldown', () => {
  const controller = createDogAttackController({ ground: GROUND, hurt: () => {},
    addParticles: () => {}, tone: () => {}, segmentBlockedByWorld: () => true });
  const enemy = dog({ x: 160, dogState: 'approach', facing: -1 });
  controller(enemy, { dt: .1, player: { ...player, x: 500 }, hidden: false, visible: true,
    canAttack: true, targetX: 521, sameLevel: true, damageCooldown: 0, state: { notice: '' } });
  const blockedFacing = enemy.facing;
  assert.equal(enemy.dogState, 'search');
  controller(enemy, { dt: .1, player: { ...player, x: 20 }, hidden: false, visible: true,
    canAttack: true, targetX: 41, sameLevel: true, damageCooldown: 0, state: { notice: '' } });
  assert.equal(enemy.facing, blockedFacing, 'perception cannot flip the sprite back and forth while blocked');
  assert.equal(enemy.dogState, 'search');
  assert.ok(enemy.dogBlockedDoorCooldown > 0);
});

test('dog clears a low crate by hopping over the full cover width instead of remaining stuck behind it', () => {
  const cover = { x: 190, y: GROUND, w: 70, h: 48, blocksActors: true, blocksProjectiles: true };
  const blocked = (x1, y1, x2, y2, _floor, _exclude, _ignored, halfWidth = 0, halfHeight = 0) => {
    const minX = Math.min(x1, x2) - halfWidth;
    const maxX = Math.max(x1, x2) + halfWidth;
    const minY = Math.min(y1, y2) - halfHeight;
    const maxY = Math.max(y1, y2) + halfHeight;
    const top = GROUND - cover.h;
    return minX < cover.x + cover.w && maxX > cover.x && minY < GROUND && maxY > top;
  };
  const controller = createDogAttackController({ ground: GROUND, hurt: () => {},
    addParticles: () => {}, tone: () => {}, segmentBlockedByWorld: blocked });
  const enemy = dog({ x: 100, dogState: 'approach', dogAlerted: true });
  const context = { dt: .4, player: { ...player, x: 400 }, hidden: false, visible: true,
    canAttack: true, targetX: 421, sameLevel: true, damageCooldown: 0, state: { notice: '' },
    covers: [cover], obstacles: [] };
  controller(enemy, context);
  assert.equal(enemy.dogState, 'obstacle-hop');
  for (let frame = 0; frame < 20; frame += 1) controller(enemy, { ...context, dt: .08 });
  assert.ok(enemy.x >= cover.x + cover.w + 5, 'the full dog sprite has landed beyond the crate');
  assert.ok(['approach', 'windup', 'leap'].includes(enemy.dogState));
});

test('latched dog cannot follow the player through a newly closed world obstacle or bite through it', () => {
  let bites = 0;
  const controller = createDogAttackController({
    ground: GROUND, hurt: () => { bites += 1; }, addParticles: () => {}, tone: () => {},
    segmentBlockedByWorld: () => true
  });
  const enemy = dog({ x: 160, dogState: 'latched', dogLatch: 1.2, dogBite: 0,
    dogAlerted: true });
  controller(enemy, { dt: .1, player: { ...player, x: 500 }, hidden: false, visible: true,
    canAttack: true, sameLevel: true, damageCooldown: 0, state: { notice: '' } });
  assert.equal(enemy.x, 160);
  assert.equal(enemy.dogState, 'recover');
  assert.equal(bites, 0, 'a blocked latch must not deal damage through the obstacle');
});

test('cover spawner enforces a 240px edge-to-edge minimum gap', () => {
  const game = { distance: 100, buildings: [], obstacles: [], covers: [], pickups: [] };
  const spawn = createEnvironmentSpawnSystem({
    game, width: 1280, ground: GROUND, random: () => .5, rand: (a, b) => (a + b) / 2,
    getObstacleDimensions: () => [70, 48], createVerticalCover: () => null,
    spawnEnemy: () => {}, chooseEnemyType: () => 0
  });
  assert.equal(MIN_COVER_GAP, 240);
  assert.equal(spawn.spawnCover(10, 'low'), true);
  const first = game.covers[0];
  assert.equal(spawn.spawnCover(100, 'low'), false,
    'a second cover inside the minimum gap is refused');
  assert.equal(spawn.spawnCover(first.w + MIN_COVER_GAP + 20, 'low'), true,
    'a cover beyond the minimum edge gap is allowed');
  assert.equal(game.covers.length, 2);
});

test('Grenadier renderer has prominent layered armour shells on both shoulders', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  assert.match(source, /Prominent shoulder pauldrons|Broad, clearly readable shoulder pauldrons/);
  assert.match(source, /ctx\.moveTo\(x\+4,y-87\);ctx\.lineTo\(x\+12,y-97\)/);
  assert.match(source, /ctx\.moveTo\(x\+53,y-88\);ctx\.lineTo\(x\+61,y-98\)/);
  assert.match(source, /ctx\.fillStyle='#a0aa8f'/);
});

 test('R8 documentation records the floor, dog and cover regression fixes', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const changelog = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.match(readme, /## Основные механики/);
  assert.match(readme, /## Документация/);
  assert.match(readme, /## Управление/);
  assert.match(readme, /## Скрытность, восприятие и тревога/);
  assert.match(changelog, /R61/);
  assert.match(changelog, /R63/);
  assert.doesNotMatch(changelog, /QA_REPORT|AUDIT_REPORT|IMPLEMENTATION_STATUS/);
  assert.doesNotMatch(changelog, /## Управление/);
});

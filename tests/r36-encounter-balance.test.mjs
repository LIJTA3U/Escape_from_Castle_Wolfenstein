import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { createProgressionSystem } from '../js/modules/progression/progression-system.js';
import { chooseGarrisonGuardType } from '../js/modules/world/building-population.js';
import {
  DOG_SPAWN_CHANCE_REDUCTION,
  reduceSpawnChanceByPercentagePoints,
  rollReducedSpawnChance,
  chooseWithReducedSpawnShare
} from '../js/modules/core/encounter-balance.js';

const GROUND = 590;

test('procedural dog spawn probabilities are reduced by exactly 0.5 percentage points', () => {
  assert.equal(DOG_SPAWN_CHANCE_REDUCTION, 0.005);
  assert.equal(reduceSpawnChanceByPercentagePoints(0.22), 0.215);
  assert.equal(reduceSpawnChanceByPercentagePoints(1 / 7), 1 / 7 - 0.005);
  assert.equal(rollReducedSpawnChance(() => 0.214999, 0.22), true);
  assert.equal(rollReducedSpawnChance(() => 0.215, 0.22), false);
});

test('random enemy type fallback subtracts 0.5 points from the dog share and redistributes it to non-dog types', () => {
  const dogEdge = createEnemySpawnSystem({ game: { distance: 100, enemies: [], buildings: [] },
    enemyTypes, random: () => (1 / 7) - 0.005 - 0.000001 });
  assert.equal(dogEdge.chooseEnemyType(), 7);

  const nonDogEdge = createEnemySpawnSystem({ game: { distance: 100, enemies: [], buildings: [] },
    enemyTypes, random: () => (1 / 7) - 0.005 });
  assert.notEqual(nonDogEdge.chooseEnemyType(), 7);
});

test('dog + mine encounter pattern is 0.5 points less frequent while all other patterns keep their relative share', () => {
  const fourPatternChance = 1 / 4 - 0.005;
  const sevenPatternChance = 1 / 7 - 0.005;
  assert.equal(chooseWithReducedSpawnShare([0, 1, 2, 3], 3, () => fourPatternChance - 0.000001), 3);
  assert.notEqual(chooseWithReducedSpawnShare([0, 1, 2, 3], 3, () => fourPatternChance), 3);
  assert.equal(chooseWithReducedSpawnShare([0, 1, 2, 3, 4, 5, 6], 3,
    () => sevenPatternChance - 0.000001), 3);
  assert.notEqual(chooseWithReducedSpawnShare([0, 1, 2, 3, 4, 5, 6], 3,
    () => sevenPatternChance), 3);
});

test('random Iron Bastion garrison dogs are also reduced by 0.5 percentage points', () => {
  const dogEdge = 1 / 6 - DOG_SPAWN_CHANCE_REDUCTION - 0.000001;
  assert.equal(chooseGarrisonGuardType(() => dogEdge), 7);
  assert.notEqual(chooseGarrisonGuardType(() => dogEdge + 0.000001), 7);
});

test('explicit and authored dog spawns remain possible and are not probabilistically rejected', () => {
  const game = { distance: 1200, enemies: [], buildings: [], player: { x: 200, w: 42 },
    obstacles: [], covers: [], pickups: [] };
  const spawn = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND,
    random: () => 0.999, rand: (a) => a });
  const dog = spawn.spawnEnemy(64, 7, { ignoreCap: true });
  assert.ok(dog);
  assert.equal(dog.type, 7);
});

test('spawn chance helpers validate inputs instead of silently accepting invalid probabilities', () => {
  assert.throws(() => reduceSpawnChanceByPercentagePoints(1.1), RangeError);
  assert.throws(() => rollReducedSpawnChance(null, 0.2), TypeError);
  assert.throws(() => chooseWithReducedSpawnShare([], 7, () => 0.1), TypeError);
});

test('Geist award is committed through the existing global progression path exactly once', () => {
  const definitions = enemyTypes;
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
  const progression = createProgressionSystem(storage, () => new Date('2026-12-04T20:00:00.000Z'));
  const unlocked = [];
  const game = { score: 0, pickups: [], obstacles: [], covers: [], unlocked: [], visualFx: [], flash: 0, distance: 500 };
  const rewards = createEnemyRewardSystem({ game, enemyTypes: definitions, random: () => 0.99,
    rand: min => min, addParticles: () => {}, onEnemyKilled: enemy => {
      if (enemy.type === 10) {
        const achievement = progression.recordAction('geist_kill');
        if (achievement) unlocked.push(achievement.id);
      }
    } });
  const deaths = createEnemyDeathSystem({ awardDeathRewards: rewards.awardDeathRewards });
  const geist = { type: 10, x: 100, y: 536, w: 42, h: 54, floorY: GROUND, hp: 2, maxHp: 2, dead: false };
  assert.equal(deaths.killEnemy(geist, 'bullet'), true);
  assert.equal(deaths.killEnemy(geist, 'bullet'), false);
  assert.deepEqual(unlocked, ['geist_hunter']);
  assert.equal(createProgressionSystem(storage).getAchievements().find(item => item.id === 'geist_hunter')?.unlocked, true);
});

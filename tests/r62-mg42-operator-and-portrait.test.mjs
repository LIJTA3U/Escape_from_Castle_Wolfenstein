import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { getObstacleDimensions } from '../js/modules/world/world-generation.js';
import { createMG42EmplacementSystem } from '../js/modules/world/mg42-emplacement-system.js';

const quiet = () => {};

test('MG42 spawns a real damageable Wehrmacht/SS enemy as its operator', () => {
  const game = { distance: 900, obstacles: [], covers: [], buildings: [], pickups: [], enemies: [],
    enemyBullets: [], visualFx: [], player: { x: 0, w: 42, hp: 100 } };
  const spawnEnemy = (_offset, type, meta) => {
    const enemy = { id: 'operator-1', type, x: meta.x, y: meta.floorY, floorY: meta.floorY,
      w: 62, h: 91, hp: 4, dead: false, crouch: true, ...meta };
    game.enemies.push(enemy); return enemy;
  };
  const system = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590,
    random: () => 0, rand: () => 0, getObstacleDimensions,
    createVerticalCover: () => null, spawnEnemy, chooseEnemyType: () => 0 });
  assert.equal(system.spawnObstacle(90, 'mg42_nest'), true);
  const nest = game.obstacles.find(item => item.type === 'mg42_nest');
  assert.ok(nest.operator);
  assert.equal(nest.operator, game.enemies[0]);
  assert.equal(nest.operator.seatedMG42, true);
  assert.equal(nest.operator.mg42NestId, nest.id);
  assert.ok([0, 1, 2, 8].includes(nest.operator.type));
  assert.notEqual(nest.operator.type, 12);
});

test('MG42 accepts a replacement soldier after the original operator is killed', async () => {
  const nest = { id: 'nest-r62', type: 'mg42_nest', x: 300, y: 590, w: 158, h: 84,
    hp: 5, maxHp: 5, dead: false, operatorEverSpawned: true,
    operator: { id: 'dead-operator', type: 0, hp: 0, dead: true }, fireTimer: 6,
    burstRemaining: 0, burstTimer: 0, shotsFired: 0 };
  const replacement = { id: 'replacement', type: 8, x: 510, y: 590, floorY: 590,
    w: 69, h: 91, hp: 5, dead: false, buildingId: null };
  const game = { obstacles: [nest], enemies: [replacement], enemyBullets: [], visualFx: [],
    player: { x: 20, y: 590, w: 42, hp: 100 } };
  const system = createMG42EmplacementSystem({ game, ground: 590, addParticles: quiet, tone: quiet });
  system.update(.016);
  assert.equal(nest.operator, replacement);
  assert.equal(replacement.seatedMG42, true);
  assert.equal(replacement.mg42NestId, nest.id);
  assert.equal(nest.operatorFaction, 'ss');
});

test('MG42 operator is a normal enemy record and HUD portrait uses a final aligned eye pass', async () => {
  const enemySource = await readFile(new URL('../js/modules/enemies/enemy-update-system.js', import.meta.url), 'utf8');
  const portraitSource = await readFile(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8');
  assert.match(enemySource, /enemy\.seatedMG42 && enemy\.mg42NestId/);
  assert.match(enemySource, /nest\.operator === enemy/);
  assert.match(portraitSource, /Final, coherent eye\/brow pass/);
  assert.match(portraitSource, /quadraticCurveTo/);
});

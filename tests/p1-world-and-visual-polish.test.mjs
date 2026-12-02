import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { resolveBuildingSpawnX } from '../js/modules/world/building-placement.js';
import { drawSoldierModel } from '../js/modules/enemies/rendering/enemy-renderer-humanoids.js';

const quiet = () => {};

test('street cover and vertical set pieces are rejected when their footprint overlaps a building', () => {
  const game = { distance: 900, buildings: [{ id: 1, x: 1350, w: 520 }],
    obstacles: [], covers: [], pickups: [], enemies: [] };
  const spawn = createEnvironmentSpawnSystem({ game, width: 1280, ground: 590,
    getObstacleDimensions: () => [90, 160], createVerticalCover: () => ({ x: 1380, w: 90, h: 160 }),
    spawnEnemy: quiet, chooseEnemyType: () => 0, random: () => .5, rand: () => 0 });
  assert.equal(spawn.spawnCover(100, 'high'), false);
  assert.equal(spawn.spawnObstacle(100, 'gothic_column'), false);
  assert.equal(game.covers.length, 0);
  assert.equal(game.obstacles.length, 0);
});

test('new building placement moves beyond an already placed cover instead of enclosing it', () => {
  const x = resolveBuildingSpawnX(1280, 460, [], 112, [{ x: 1320, w: 142 }]);
  assert.equal(x, 1574);
  assert.ok(x >= 1320 + 142 + 112);
});

test('SS uniform receives restrained tunic and cap detail without changing model scale', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /ctx\.scale\(ss\?\.8316:\.74844,\.6666\)/);
  assert.match(source, /Tailored black service tunic: restrained collar tabs, shoulder boards and/);
  assert.match(source, /ctx\.strokeStyle='#858b87'/);
  assert.match(source, /ctx\.fillStyle='#b9ad8c'/);
  assert.doesNotMatch(source, /ctx\.scale\(ss\?\.9|ss\?1\.\d/);
});

test('enemy damage uses a brief bright impact flash rather than making the model transparent', () => {
  const values = {};
  const ctx = new Proxy({}, {
    get(_target, key) { return key in values ? values[key] : () => {}; },
    set(_target, key, value) { values[key] = value; return true; }
  });
  let observedFilter = null;
  drawSoldierModel({ type: 0, x: 10, y: 590, w: 60, h: 96, hit: .12 }, {
    ctx, drawSoldierCore() { observedFilter = values.filter; }, drawAwarenessIndicator: quiet
  });
  assert.equal(observedFilter, 'brightness(1.18) saturate(1.05)');
});

test('multi-storey building renderers label floors for clearer vertical combat', async () => {
  const source = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /Floor plaques stay outside the archive chamber on the uppermost storey/);
  assert.match(source, /fillText\(`F\$\{level\+1\}`/);
  assert.match(source, /\(b\.floorYs\|\|\[\]\)\.length>1/);
});

test('game-over menu no longer advertises a leaderboard rank', async () => {
  const source = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /МЕСТО В РЕЙТИНГЕ|runRank|recordRank|rank-\$\{/);
  assert.match(source, /ЛУЧШИЙ СЧЁТ/);
  assert.match(source, /ТЕКУЩИЙ ЗАБЕГ/);
});


test('world actors use the same camera scroll delta; legacy parallax multipliers are gone', async () => {
  const preparation = await readFile(new URL('../js/modules/enemies/enemy-update-preparation-stage.js', import.meta.url), 'utf8');
  const movement = await readFile(new URL('../js/modules/enemies/enemy-update-movement-stage.js', import.meta.url), 'utf8');
  const dogs = await readFile(new URL('../js/modules/enemies/enemy-update-dog-stage.js', import.meta.url), 'utf8');
  assert.match(preparation, /const enemyWorldScroll = scroll/);
  assert.match(movement, /enemyWorldScroll = scroll/);
  assert.match(movement, /enemy\.x -= enemyWorldScroll/);
  assert.match(dogs, /enemyWorldScroll = scroll/);
  assert.match(dogs, /const scrollDelta = enemy\.buildingId \? scroll : enemyWorldScroll/);
  assert.doesNotMatch(movement, /scroll\s*\*\s*\.(?:82|72)/);
  assert.doesNotMatch(dogs, /scroll\s*\*\s*\.(?:82|72)/);
});

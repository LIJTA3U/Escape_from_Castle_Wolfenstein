import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { pointBlockedByCover } from '../js/modules/world/cover-system.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingRenderer } from '../js/modules/world/building-renderer.js';
import { createEnemyRenderer, HUNTER_VISUAL_PALETTE } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const GROUND = 590;

function recorder() {
  const calls = [];
  const gradient = { addColorStop: (...args) => calls.push(['addColorStop', ...args]) };
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createRadialGradient' || key === 'createLinearGradient') {
        return (...args) => { calls.push([String(key), ...args]); return gradient; };
      }
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

function rendererGame() {
  return {
    player: { x: 120, y: GROUND, w: 42, h: 86, invuln: 0 }, enemies: [], covers: [], obstacles: [],
    pickups: [], bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [],
    visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [], weaponIndex: 0,
    gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing'
  };
}

test('world collision broad phase passes only nearby covers to the detailed cover test', () => {
  const nearbyCover = { x: 108, w: 24, h: 48, blocksProjectiles: true };
  const farCovers = Array.from({ length: 80 }, (_, index) => ({
    x: 1200 + index * 36, w: 24, h: 48, blocksProjectiles: true
  }));
  const observedCoverCounts = [];
  const game = { covers: [...farCovers, nearbyCover], obstacles: [], buildings: [] };
  const collision = createWorldCollisionSystem({
    game,
    ground: GROUND,
    pointBlockedByCover: (x, y, covers, options) => {
      observedCoverCounts.push(covers.length);
      return pointBlockedByCover(x, y, covers, options);
    }
  });

  const impact = collision.traceWorldImpact(70, GROUND - 20, 165, GROUND - 20, GROUND);
  assert.equal(impact?.kind, 'cover');
  assert.equal(impact.object, nearbyCover);
  assert.ok(observedCoverCounts.length > 0);
  assert.ok(observedCoverCounts.every(count => count === 1),
    'distant covers are removed once per ray instead of rescanned at each point');
});

test('world collision broad phase preserves Black Sun Keep floor collision with many distant objects', () => {
  const keep = createBuildingBlueprint('perf-keep', 500, 6, GROUND, () => .55);
  const irrelevantObstacles = Array.from({ length: 100 }, (_, index) => ({
    x: 2400 + index * 40, y: GROUND - 50, w: 20, h: 50, type: 'concrete', dead: false
  }));
  const game = { covers: [], obstacles: irrelevantObstacles, buildings: [keep] };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  const floorY = keep.floorYs[1];
  const impact = collision.traceWorldImpact(keep.x + 300, floorY + 8,
    keep.x + 420, floorY + 8, floorY);
  assert.equal(impact?.kind, 'building');
  assert.equal(impact.object, null);
});

test('Black Sun Keep raster cache reuses the image and invalidates when a door changes', () => {
  const { ctx: liveContext, calls: liveCalls } = recorder();
  const { ctx: cacheContext, calls: cacheCalls } = recorder();
  let canvasCreations = 0;
  const documentRef = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      canvasCreations += 1;
      return {
        width: 0,
        height: 0,
        getContext(type) { assert.equal(type, '2d'); return cacheContext; }
      };
    }
  };
  const game = rendererGame();
  const keep = createBuildingBlueprint('cache-keep', 140, 6, GROUND, () => .55);
  game.buildings.push(keep);
  const renderer = createBuildingRenderer({ ctx: liveContext, game, documentRef, ground: GROUND });

  const render = () => {
    renderer.beginFrame();
    renderer.drawBuilding(keep);
    renderer.endFrame();
  };
  render();
  const firstRasterCost = cacheCalls.filter(call => call[0] === 'fillRect').length;
  game.gameClock += 0.05;
  render();
  const secondRasterCost = cacheCalls.filter(call => call[0] === 'fillRect').length;
  assert.equal(canvasCreations, 1);
  assert.equal(secondRasterCost, firstRasterCost, 'the static building is not rerasterized every frame');
  assert.equal(liveCalls.filter(call => call[0] === 'drawImage').length, 2);

  keep.doors[0].open = !keep.doors[0].open;
  game.gameClock += 0.01;
  render();
  const updatedRasterCost = cacheCalls.filter(call => call[0] === 'fillRect').length;
  assert.ok(updatedRasterCost > secondRasterCost, 'a changed door immediately refreshes the cached building');
  assert.equal(canvasCreations, 1, 'the cache reuses the same canvas');
});

test('Hunter renderer exposes scarred arms and torso while retaining limited leg and chest protection', () => {
  const { ctx, calls } = recorder();
  const game = rendererGame();
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes, ground: GROUND });
  renderer.drawMutant({
    type: 4, x: 120, y: GROUND, w: 78, h: 136, floorY: GROUND,
    dead: false, stun: 0, aim: 0, attackPhase: 0, runPhase: 0, walkBlend: 0,
    meleeWindup: 0, meleeRecover: 0
  });
  const fills = calls.filter(call => call[0] === 'set' && call[1] === 'fillStyle').map(call => call[2]);
  for (const detail of [HUNTER_VISUAL_PALETTE.chestPlate,
    HUNTER_VISUAL_PALETTE.leather, HUNTER_VISUAL_PALETTE.trousers,
    HUNTER_VISUAL_PALETTE.kneeArmor, HUNTER_VISUAL_PALETTE.boot]) {
    assert.ok(fills.includes(detail), `Hunter renders required clothing/armour layer ${detail}`);
  }
  assert.ok(calls.some(call => call[0] === 'strokeRect'), 'the chest plate, knee guards and boot fittings have visible hard edges');
  assert.ok(fills.includes(HUNTER_VISUAL_PALETTE.skin) && calls.some(call => call[0] === 'set' && call[1] === 'strokeStyle' && call[2] === HUNTER_VISUAL_PALETTE.skin), 'bare torso and arms share the head base skin tone');
  assert.ok(calls.some(call => call[0] === 'set' && call[1] === 'strokeStyle' && call[2] === HUNTER_VISUAL_PALETTE.skinHighlight), 'arms retain a distinct highlight for volume');
  assert.ok(!calls.some(call => call[0] === 'set' && call[1] === 'strokeStyle' && call[2] === HUNTER_VISUAL_PALETTE.underSuit),
    'no closed uniform sleeves cover the upper arms');
  assert.ok(!fills.includes('#88736b'), 'the old exposed-flesh lower-body patch is no longer drawn');
});

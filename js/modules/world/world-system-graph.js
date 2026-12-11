import { createEnemySpawnSystem } from '../enemies/enemy-spawn.js';
import { createBuildingPopulationSystem } from './building-population.js';
import { createExteriorWindowSystem } from './exterior-window-system.js';
import { createBuildingLootSystem } from './building-loot.js';
import { createPlayerTraversalSystem } from '../player/player-traversal-system.js';
import { createBuildingUpdateSystem } from './building-update-system.js';
import { createEnvironmentSpawnSystem } from './environment-spawn.js';
import { createWorldCollisionSystem } from './world-collision.js';
import { createStealthLightingSystem } from './stealth-lighting-system.js';
import { createInteriorLightSystem } from './interior-light-system.js';
import { createPlayerUpdateSystem } from '../player/player-update-system.js';
import { createPickupSystem } from './pickup-system.js';
import { createWorldSpawnSystem } from './world-spawn-system.js';
import { createEnvironmentUpdateSystem } from './environment-update-system.js';
import { createMG42EmplacementSystem } from './mg42-emplacement-system.js';
import { createBuildingBlueprint, chooseBuildingType } from './building-generation.js';
import { getObstacleDimensions, createVerticalCover } from './world-generation.js';
import { pointBlockedByCover } from './cover-system.js';
import { scanSearchlights } from '../enemies/enemy-perception.js';
import { getSearchlightPose, pointInSearchlight } from './spotlight-system.js';
import { getBuildingFloorY } from './building-geometry.js';
import { applyAmmoPickup, collectWeaponPickup } from '../weapons/weapon-inventory.js';

/**
 * World graph: owns buildings, doors/windows, traversal, environment and spawn
 * topology. It does not construct combat or AI controllers; those are injected
 * through small runtime callbacks and composed by game-system-graph.js.
 */
export function createWorldSystemGraph({
  game, width: W = 1280, height: H = 720, ground: GROUND = 590,
  enemyTypes, random = Math.random, rand = (min, max) => min + random() * (max - min),
  rectHit, playerBox, playerRenderX, getPlayer = () => game.player, keys = {},
  getBuildingFloorY: floorY = getBuildingFloorY, advanceLadderTraversal = () => {},
  addParticles = () => {}, tone = () => {}, sfxGold = () => {}, sfxDoor = () => {},
  sfxMagazineSwap = () => {}, eventJournal, getActiveSeed = () => null,
  perceptionEventBus, emitPerceptionNoise = () => {},
  trackAchievement = () => null, segmentBlockedByWorldOverride = null
} = {}) {
  if (!game || typeof rectHit !== 'function' || typeof playerBox !== 'function') {
    throw new TypeError('WorldSystemGraph requires game state, rectHit and playerBox');
  }
  if (!perceptionEventBus) throw new TypeError('WorldSystemGraph requires the shared perception event bus');

  const enemySpawnSystem = createEnemySpawnSystem({ game, enemyTypes, width: W, ground: GROUND, random, rand,
    onSpawn: enemy => eventJournal?.record('spawn', {
      seed: getActiveSeed(), type: enemy.type, x: enemy.x, y: enemy.y, buildingId: enemy.buildingId ?? null
    }) });
  const { chooseEnemyType, spawnEnemy } = enemySpawnSystem;

  const buildingPopulation = createBuildingPopulationSystem({ game, width: W, ground: GROUND,
    random, rand, createBuildingBlueprint, chooseBuildingType, spawnEnemy });
  const spawnBuilding = buildingPopulation.spawnBuilding;
  const exteriorWindowSystem = createExteriorWindowSystem({ game, addParticles, tone,
    onNoise: event => emitPerceptionNoise({ ...event, source: 'player' }) });
  const damageExteriorWindow = exteriorWindowSystem.damageExteriorWindow;
  const buildingLoot = createBuildingLootSystem({ game, ground: GROUND, random, sfxDoor, addParticles,
    onNoise: event => emitPerceptionNoise({ ...event, source: 'player' }) });
  const interactDoor = buildingLoot.interactDoor;
  const interiorLightSystem = createInteriorLightSystem({ game, getPlayer, tone,
    emitNoise: event => emitPerceptionNoise({ ...event, source: 'player' }) });
  const interactInteriorLight = interiorLightSystem.interact;

  const playerTraversalSystem = createPlayerTraversalSystem({ game, ground: GROUND, width: W });
  const { tryClimb, tryDescend, updateStairTraversal } = playerTraversalSystem;
  const buildingUpdateSystem = createBuildingUpdateSystem({ game, ground: GROUND, width: W, playerBox,
    getBuildingFloorY: floorY, updateStairTraversal, addParticles,
    onPlatformLand: obstacle => { if (obstacle?.type !== 'bypass_route') trackAchievement('platform_landing'); } });

  const environmentSpawnSystem = createEnvironmentSpawnSystem({ game, width: W, ground: GROUND,
    random, rand, getObstacleDimensions, createVerticalCover, spawnEnemy, chooseEnemyType });
  const { spawnAreaClear, spawnCover, spawnObstacle, spawnEncounter, spawnPickup } = environmentSpawnSystem;

  const worldCollisionSystem = createWorldCollisionSystem({ game, ground: GROUND,
    pointBlockedByCover: (x, y, covers, options) => pointBlockedByCover(x, y, covers, options) });
  const { pointBlockedByClosedDoor, segmentBlockedByClosedDoor, pointBlockedByBuildingGeometry,
    traceWorldImpact, segmentBlockedByWorld: rawSegmentBlockedByWorld } = worldCollisionSystem;
  const segmentBlockedByWorld = segmentBlockedByWorldOverride || rawSegmentBlockedByWorld;
  // Tesla generators remain solid to bodies and projectiles, but their field
  // does not block optical or acoustic perception. Keep this policy separate
  // from physical world collision so cover and masonry stay authoritative.
  const segmentBlockedByPerception = (x1, y1, x2, y2, floorY, excludeObstacle = null, ignoredObjects = null, halfWidth = 0, halfHeight = 0) => {
    const ignored = new Set(ignoredObjects instanceof Set ? ignoredObjects : Array.isArray(ignoredObjects) ? ignoredObjects : []);
    for (const obstacle of game.obstacles || []) {
      if (obstacle?.type === 'tesla_generator' && !obstacle.dead) ignored.add(obstacle);
    }
    for (const building of game.buildings || []) {
      for (const fixture of building.interiorLayout?.decor || []) {
        if (fixture && (fixture.type === 'interior_light' || fixture.fixtureId) && !fixture.broken) ignored.add(fixture);
      }
    }
    return rawSegmentBlockedByWorld(x1, y1, x2, y2, floorY, excludeObstacle, ignored, halfWidth, halfHeight);
  };
  const stealthLightingSystem = createStealthLightingSystem({ ground: GROUND, getPose: getSearchlightPose,
    pointInSearchlight, isWorldBlocked: (x1, y1, x2, y2, floor, source) =>
      segmentBlockedByPerception(x1, y1, x2, y2, floor, source) });

  const playerUpdateSystem = createPlayerUpdateSystem({ game, keys, ground: GROUND, tryClimb,
    advanceLadderTraversal: (actor, dt, speed, floor) => {
      const home = game.buildings.find(item => item.id === actor.climbBuildingId);
      return advanceLadderTraversal(actor, dt, speed, floor, W, 16, home?.floorYs);
    }, tone, onReloadComplete: weaponIndex => {
      sfxMagazineSwap(weaponIndex); tone(470, .1, 'triangle', .025);
    } });

  const pickupSystem = createPickupSystem({ game, rectHit, applyAmmoPickup, collectWeaponPickup,
    playGoldSound: sfxGold, addParticles, tone,
    onPickupCollected: pickup => {
      if (['gold', 'gold_idol', 'gold_watch', 'gold_reliquary', 'gold_crown', 'gold_black_sun'].includes(pickup.kind)) {
        trackAchievement('rare_relic');
        const source = game.buildings.find(item => item.id === pickup.buildingId && item.buildingType === 6);
        if (source && Math.abs(pickup.y - ((source.floorYs?.[2] ?? 0) - 48)) < 12) trackAchievement('third_floor_relic');
      }
      if (pickup.kind === 'secret_documents') trackAchievement('secret_documents');
      if (pickup.kind === 'weapon' && game.unlocked.length === 7 && game.unlocked.every(Boolean)) trackAchievement('full_arsenal');
    }
  });

  const worldSpawnSystem = createWorldSpawnSystem({ getState: () => game, random, rand,
    spawnEncounter, spawnCover, spawnPickup, spawnBuilding });
  const mg42EmplacementSystem = createMG42EmplacementSystem({ game, ground: GROUND, addParticles, tone,
    emitNoise: event => perceptionEventBus.emit(event) });
  const environmentUpdateSystem = createEnvironmentUpdateSystem({ game, worldSpawnSystem, scanSearchlights,
    updateMG42Emplacements: dt => mg42EmplacementSystem.update(dt),
    ground: GROUND, width: W, emitPerceptionEvent: event => perceptionEventBus.emit(event),
    getPlayerTarget: () => { const player = getPlayer(); return { x: playerRenderX() + player.w * .5, y: player.y - 45 }; },
    getSearchlightPose, pointInSearchlight,
    isWorldBlocked: (x1, y1, x2, y2, floor, obstacle) =>
      segmentBlockedByWorld(x1, y1, x2, y2, floor, obstacle) });

  return Object.freeze({
    enemySpawnSystem, chooseEnemyType, spawnEnemy,
    buildingPopulation, spawnBuilding, exteriorWindowSystem, damageExteriorWindow, buildingLoot, interactDoor,
    playerTraversalSystem, tryClimb, tryDescend, updateStairTraversal, buildingUpdateSystem,
    interiorLightSystem, interactInteriorLight,
    environmentSpawnSystem, spawnAreaClear, spawnCover, spawnObstacle, spawnEncounter, spawnPickup,
    getBuildingFloorY: floorY, worldCollisionSystem, pointBlockedByClosedDoor, segmentBlockedByClosedDoor,
    pointBlockedByBuildingGeometry, traceWorldImpact, segmentBlockedByWorld, segmentBlockedByPerception, rawSegmentBlockedByWorld, stealthLightingSystem,
    playerUpdateSystem, pickupSystem, worldSpawnSystem, mg42EmplacementSystem, environmentUpdateSystem
  });
}

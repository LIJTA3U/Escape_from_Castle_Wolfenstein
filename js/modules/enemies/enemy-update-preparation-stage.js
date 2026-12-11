import { assignSSSquadRoles } from './ss-squad-system.js';
import { getPlayerLogicalFloorY, isEnemyOnPlayerFloor } from '../player/player-floor-utils.js';
import { DOG_AI_CONFIG } from './dog-ai.js';

/** Per-tick immutable collection/context preparation shared by all actor stages. */
export function createEnemyUpdatePreparationStage({
  game, ground = 590, dogPerceptionSystem = null, enemyTacticalSurround, dogPackSystem,
  hiddenBy = () => false
} = {}) {
  return function prepare({ dt, scroll = 0, pb, signature = null } = {}) {
    const player = game.player;
    const enemies = game.enemies;
    const buildings = game.buildings;
    const covers = game.covers;
    const obstacles = game.obstacles;
    const enemyBullets = game.enemyBullets;
    const visualFx = game.visualFx;
    const state = { meleeCooldown: game.meleeCooldown, notice: game.notice, visualFx: game.visualFx };
    const damageCooldown = game.damageCooldown;
    const visibilityLevel = Number.isFinite(signature?.visibilityLevel)
      ? Math.max(4, Math.min(100, signature.visibilityLevel)) : null;
    const sightRangeScale = visibilityLevel == null ? 1 : .72 + (visibilityLevel - 4) / 96 * .68;
    // Lighting, stance, cover and exposure combine into how quickly a guard
    // progresses from suspicion to confirmed visual contact. Darkness slows
    // acquisition but never makes an exposed player literally invisible.
    const detectionRate = Number.isFinite(signature?.detectionRate)
      ? Math.max(.35, Math.min(1.65, signature.detectionRate))
      : Math.max(.35, Math.min(1.65, .35 + (visibilityLevel ?? 38) / 100 * 1.3));
    // Ground enemies, dogs, covers and buildings share one world-space scroll delta.
    const enemyWorldScroll = scroll;
    const hiddenCache = new Map();
    const hiddenByEnemy = enemy => {
      if (!hiddenCache.has(enemy)) hiddenCache.set(enemy, !!enemy.worldOccludedByBuildingId || !!hiddenBy(enemy, pb));
      return hiddenCache.get(enemy);
    };
    const playerFloorY = getPlayerLogicalFloorY(player, ground);
    dogPerceptionSystem?.update(dt, player, { scroll, floorY: playerFloorY,
      buildingId: player.buildingId ?? null, floorIndex: player.floorIndex || 0 });
    const ssRoles = assignSSSquadRoles(enemies);
    enemyTacticalSurround.coordinate({ enemies, player, covers, ssRoles });
    const dogRoles = dogPackSystem.coordinate(enemies, player, {
      ground,
      canSee: enemy => isEnemyOnPlayerFloor(enemy, player, ground, 72) &&
        Math.abs((enemy.x + enemy.w * .5) - (player.x + player.w * .5)) < DOG_AI_CONFIG.sightRange &&
        !hiddenByEnemy(enemy)
    });
    return { player, enemies, buildings, covers, obstacles, enemyBullets, visualFx, state,
      damageCooldown, sightRangeScale, detectionRate, enemyWorldScroll, hiddenCache, hiddenByEnemy,
      playerFloorY, ssRoles, dogRoles, pb, dt, scroll };
  };
}

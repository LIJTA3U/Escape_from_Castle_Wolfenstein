import { createWorldRendererSystems } from './world-renderer-systems.js';
import { createEnemyRenderer } from './enemy-renderer.js';
import { createWeaponRenderer } from './weapon-renderer.js';
import { createPlayerRenderer } from './player-renderer.js';
import { createEnvironmentRenderer } from './environment-renderer.js';
import { createBuildingRenderer } from './building-renderer.js';
import { createEffectsRenderer } from './effects-renderer.js';
import { createWorldRenderer } from './world-renderer.js';

/** Assembles the renderer graph while keeping individual drawing systems isolated. */
export function createRenderRuntime(options = {}) {
  const { ctx, game, enemyTypes, width = 1280, height = 720, ground = 590,
    playerX = 210, rand = Math.random, getAimAngle = () => 0,
    getSearchlightPose, isHidden = () => false, drawUberMutantSprite } = options;
  if (!ctx || !game) throw new TypeError('RenderRuntime requires a canvas context and game state');
  const rendererOptions = { ...options, ctx, game, enemyTypes, width, height, ground, playerX,
    rand, getAimAngle, getSearchlightPose, isHidden, drawUberMutantSprite };
  const world = createWorldRendererSystems(rendererOptions);
  const enemies = createEnemyRenderer(rendererOptions);
  const weapons = createWeaponRenderer(rendererOptions);
  const player = createPlayerRenderer({ ...rendererOptions, weaponRenderer: weapons });
  const environment = createEnvironmentRenderer(rendererOptions);
  const buildings = createBuildingRenderer(rendererOptions);
  const effects = createEffectsRenderer(rendererOptions);
  const renderer = createWorldRenderer({ ctx, game, world, buildings, player, weapons, enemies,
    environment, effects, width, height, ground, rand });
  return Object.freeze({
    draw: () => renderer.render(), renderer, world, enemies, weapons, player,
    environment, buildings, effects
  });
}

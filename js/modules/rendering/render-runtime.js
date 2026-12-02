import { createWorldRendererSystems } from '../world/world-renderer-systems.js';
import { createEnemyRenderer } from '../enemies/rendering/enemy-renderer.js';
import { createWeaponRenderer } from '../weapons/weapon-renderer.js';
import { createPlayerRenderer } from '../player/player-renderer.js';
import { createEnvironmentRenderer } from '../world/environment-renderer.js';
import { createBuildingRenderer } from '../world/building-renderer.js';
import { createEffectsRenderer } from './effects-renderer.js';
import { createWorldRenderer } from '../world/world-renderer.js';
import { createStealthLightingRenderer } from '../world/stealth-lighting-renderer.js';

/** Assembles the renderer graph while keeping individual drawing systems isolated. */
export function createRenderRuntime(options = {}) {
  const { ctx, game, enemyTypes, width = 1280, height = 720, ground = 590,
    playerX = 210, rand = Math.random, getAimAngle = () => 0,
    getSearchlightPose, getLightingState = () => null, isHidden = () => false, drawUberMutantSprite } = options;
  if (!ctx || !game) throw new TypeError('RenderRuntime requires a canvas context and game state');
  const rendererOptions = { ...options, ctx, game, enemyTypes, width, height, ground, playerX,
    rand, getAimAngle, getSearchlightPose, getLightingState, isHidden, drawUberMutantSprite };
  const world = createWorldRendererSystems(rendererOptions);
  const enemies = createEnemyRenderer(rendererOptions);
  const weapons = createWeaponRenderer(rendererOptions);
  const player = createPlayerRenderer({ ...rendererOptions, weaponRenderer: weapons });
  const environment = createEnvironmentRenderer({ ...rendererOptions, drawWeaponPickupModel: (...args) => weapons.drawWeaponPickupModel(...args) });
  const buildings = createBuildingRenderer(rendererOptions);
  const effects = createEffectsRenderer(rendererOptions);
  const lighting = createStealthLightingRenderer({ ctx, game, getLightingState });
  const renderer = createWorldRenderer({ ctx, game, world, buildings, player, weapons, enemies,
    environment, effects, lighting, width, height, ground, rand });
  return Object.freeze({
    draw: () => renderer.render(), renderer, world, enemies, weapons, player,
    environment, buildings, effects, lighting
  });
}

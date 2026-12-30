import { BUILDING_FLOOR_SPACING } from './building-geometry.js';
import { drawPlayerDamageFeedback } from '../player/player-damage-feedback-renderer.js';
/** Horizontal world entities remain visible while any part intersects the camera. */
export function intersectsWorldViewport(entity, width, margin = 120) {
  const left = Number(entity?.x);
  const span = Math.max(0, Number(entity?.w) || 0);
  return Number.isFinite(left) && left + span > -margin && left < width + margin;
}

/** Coordinates independent Canvas renderers in the established draw order. */
export function createWorldRenderer({ ctx, game, world, buildings, player, weapons, enemies, environment, effects, lighting = null, width = 1280, height = 720, ground = 590, rand = (a,b)=>a+Math.random()*(b-a) }) {
  const W = width, H = height, GROUND = ground;
  const frameRenderers = [world, buildings, player, weapons, enemies, environment, effects];
  const render = () => {
    const activeRenderers = [];
    try {
      // Snapshot the live game view once per render pass. Entity draw calls can
      // now reuse those references rather than re-reading every field for each actor.
      for (const renderer of frameRenderers) {
        renderer.beginFrame?.();
        activeRenderers.push(renderer);
      }
      const { enemies: currentEnemies, obstacles, covers, pickups, bullets, enemyBullets, particles, muzzleFlashes, buildings: currentBuildings, player: currentPlayer, shake, flash, state } = game;
      ctx.save();
      if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
      const cinematicCamera = game.cinematicCamera;
      if (cinematicCamera?.active) {
        const zoom = Math.max(.94, Math.min(1.2, Number(cinematicCamera.zoom) || 1));
        const offsetX = Number(cinematicCamera.offsetX) || 0;
        ctx.translate(W / 2 + offsetX, H / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-W / 2, -H / 2);
      }
      world.drawBackground();
      effects.drawAtmosphereFx();
      effects.drawSignalEffects();
      for (const building of currentBuildings) buildings.drawBuilding(building);
      // Keep the discovered archive aperture out of the cached building bitmap:
      // repaint it from live floor coordinates every frame so floor transitions,
      // cache refresh cadence and decor changes cannot erase the entrance.
      for (const building of currentBuildings) {
        if (building.secretRoom?.wallDestroyed) buildings.drawSecretArchivePortal?.(building);
      }
      // Height-aware shadows are limited to compact props. Long bridge/water spans
      // can be tens of screens wide: cull by their full bounds for drawing, but do
      // not allocate a single enormous radial-gradient shadow for the entire span.
      for (const obstacle of obstacles) {
        if (obstacle.type !== 'exterior_window' && !obstacle.storyBridgeDeck && obstacle.type !== 'story_river_water' &&
            (Number(obstacle.w) || 0) <= W * 1.5 && intersectsWorldViewport(obstacle, W, 100)) {
          world.drawDynamicShadow(obstacle.x, Number.isFinite(obstacle.floorY) ? obstacle.floorY : GROUND,
            obstacle.w, obstacle.h * .12, .2);
        }
      }
      for (const cover of covers) if (cover.x > -100 && cover.x < W + 100) world.drawDynamicShadow(cover.x, GROUND, cover.w, cover.h * .15, .22);
      for (const enemy of currentEnemies) if (enemy.x > -120 && enemy.x < W + 120) {
        const baseY = enemy.type === 10 ? enemy.y + 38 : (enemy.floorY ?? GROUND);
        const altitude = Math.max(0, baseY - enemy.y);
        if (enemy.type === 13) {
          world.drawSnifferShadow(enemy.x, baseY, enemy.w, altitude, enemy.sniffPhase || 0, enemy.snifferState || 'sniff', .54);
        } else if (![0, 1, 2, 3, 4, 5, 6, 8, 12, 14].includes(enemy.type)) {
          // These renderers draw their own contact shadow. Do not pay for a second
          // radial gradient before drawing the same actor on the next pass.
          world.drawDynamicShadow(enemy.x, baseY, enemy.w, altitude, enemy.type === 7 ? .42 : enemy.type === 10 ? .10 : .30);
        }
      }
      const playerFloor = currentPlayer.climbTargetY != null || currentPlayer.stairBuildingId ? currentPlayer.y
        : GROUND - Math.max(0, Number(currentPlayer.floorIndex) || 0) * BUILDING_FLOOR_SPACING;
      world.drawDynamicShadow(currentPlayer.x, playerFloor, currentPlayer.w, Math.max(0, playerFloor - currentPlayer.y), .38);
      for (const obstacle of obstacles) if (intersectsWorldViewport(obstacle, W, 120)) environment.drawObstacle(obstacle);
      for (const cover of covers) if (cover.x > -120 && cover.x < W + 120) environment.drawCover(cover);
      for (const pickup of pickups) if (pickup.x > -40 && pickup.x < W + 40) environment.drawPickup(pickup);
      for (const enemy of currentEnemies) if (enemy.x > -120 && enemy.x < W + 120) enemies.drawSoldier(enemy);
      environment.drawEnemyHazards();
      environment.drawCinematicProp?.();
      effects.drawEnergyEffects();
      for (const projectile of bullets) weapons.drawProjectile(projectile);
      for (const projectile of enemyBullets) weapons.drawEnemyProjectile(projectile);
      for (const particle of particles) {
        ctx.globalAlpha = Math.max(0, particle.life / particle.max);
        ctx.fillStyle = particle.color;
        if (particle.shape === 'circle') { ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
      }
      ctx.globalAlpha = 1;
      effects.drawVisualFx();
      for (const flashItem of muzzleFlashes) weapons.drawMuzzleFlash(flashItem);
      if (game.storyCinematicActive && currentPlayer.cinematicSpotlight) {
        const centerX = currentPlayer.x + currentPlayer.w * .5;
        const centerY = currentPlayer.y - currentPlayer.h * .48;
        const spotlight = ctx.createRadialGradient(centerX, centerY, 8, centerX, centerY, 126);
        spotlight.addColorStop(0, 'rgba(217,190,135,.19)');
        spotlight.addColorStop(.58, 'rgba(170,157,127,.075)');
        spotlight.addColorStop(1, 'rgba(170,157,127,0)');
        ctx.save(); ctx.fillStyle = spotlight; ctx.fillRect(centerX - 130, centerY - 130, 260, 260); ctx.restore();
      }
      player.drawPlayer();
      lighting?.draw?.();
      // The secret entrance is a persistent world landmark once the weak wall
      // has been destroyed. Repaint its trim *after* the visibility overlay so
      // turning away or leaving the lit cone cannot make the discovered portal
      // vanish from the world. The aperture remains transparent.
      for (const building of currentBuildings) buildings.drawSecretArchivePortalFrame?.(building);
      if (flash > 0) { ctx.fillStyle = `rgba(210,45,36,${Math.min(.12, flash * .5)})`; ctx.fillRect(0, 0, W, H); }
      drawPlayerDamageFeedback(ctx, currentPlayer, W, H, game.gameClock);
      ctx.restore();
      if (state === 'paused') { ctx.fillStyle = '#080f16aa'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f2e7cf'; ctx.textAlign = 'center'; ctx.font = 'bold 42px Consolas'; ctx.fillText('ПАУЗА', W / 2, H / 2); }
    } finally {
      for (let index = activeRenderers.length - 1; index >= 0; index -= 1) activeRenderers[index].endFrame?.();
    }
  };
  return Object.freeze({ render });
}

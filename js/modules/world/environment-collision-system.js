/** Player-versus-hazard world collision phase. Runs after environment motion and enemy AI. */
export function createEnvironmentCollisionSystem({ game, ground = 590, rectHit, hurt, detonateBarrel,
  destroyObstacle = null, addParticles, tone } = {}) {
  if (!game || typeof rectHit !== 'function' || typeof hurt !== 'function' ||
      typeof detonateBarrel !== 'function' || typeof addParticles !== 'function' || typeof tone !== 'function') {
    throw new TypeError('Environment collision system requires game state and collision side effects');
  }

  function update({ playerBox } = {}) {
    if (!playerBox || !Number.isFinite(playerBox.x) || !Number.isFinite(playerBox.y)) {
      throw new TypeError('Environment collision update requires the current player box');
    }
    const player = game.player;
    const obstacles = game.obstacles;
    let secretWallOverlap = false;
    const riverGap = game.storyRiverState?.gapId
      ? obstacles.find(item => item.id === game.storyRiverState.gapId) : null;
    if (riverGap && (player.floorIndex || 0) === 0 && game.worldSpeed > 0 &&
        playerBox.x + playerBox.w > riverGap.x && playerBox.x < riverGap.x + riverGap.w) {
      const validRoute = obstacles.some(item => item.active !== false &&
        (item.storyBridgeDeck || item.storyAlternateDeck) && item.id === player.bypassRouteId);
      if (!validRoute) {
        game.worldSpeed = 0;
        player.vx = 0;
        game.storyRiverState.blockedAtBank = true;
      } else {
        game.storyRiverState.blockedAtBank = false;
      }
    }
    for (const obstacle of obstacles) {
      if (obstacle.type === 'secret_weak_wall') {
        if (!obstacle.dead && (player.floorIndex || 0) === (obstacle.floorIndex || 0)
          && rectHit(playerBox, { x: obstacle.x, y: obstacle.y, w: obstacle.w, h: obstacle.h })) {
          secretWallOverlap = true;
          game.secretWallBlocked = true;
          game.worldSpeed = 0;
        }
        continue;
      }
      // The starting AUSGANG is a solid stone/iron boundary, not a trigger or
      // decorative prop. Reverse movement scrolls it toward the player; clamp
      // it flush to the player's left side and hold reverse input until released.
      if (obstacle.type === 'secret_exit' && obstacle.solidForPlayer && player.floorIndex !== 1) {
        const exitBox = { x: obstacle.x, y: ground - obstacle.h, w: obstacle.w, h: obstacle.h };
        if (rectHit(playerBox, exitBox) && obstacle.x + obstacle.w * .5 <= playerBox.x + playerBox.w * .5) {
          obstacle.x = playerBox.x - obstacle.w - 1;
          game.worldSpeed = 0;
          game.exitWallBlocked = true;
        }
        continue;
      }
      if (obstacle.decorative || obstacle.type === 'exterior_window' || obstacle.type === 'tesla_generator' || player.floorIndex === 1 || obstacle.type === 'bonus_platform' || obstacle.type === 'gothic_step' || obstacle.type === 'bypass_route' || obstacle.type === 'vertical_platform' || obstacle.type === 'fortress_lift' || obstacle.type === 'clockwork_lift' || obstacle.type === 'secret_exit') continue;
      const box = obstacle.type === 'overhang'
        ? { x: obstacle.x, y: ground - 148, w: obstacle.w, h: 54 }
        : obstacle.type === 'exterior_window'
          ? { x: obstacle.x, y: obstacle.y, w: obstacle.w, h: obstacle.h }
          : { x: obstacle.x, y: ground - obstacle.h, w: obstacle.w, h: obstacle.h };
      if (!rectHit(playerBox, box)) continue;
      if (obstacle.type === 'barrel') {
        detonateBarrel(obstacle);
        continue;
      }
      if ((obstacle.type === 'electric' || obstacle.type === 'flame') && !obstacle.active) continue;
      if (obstacle.type === 'overhang' && player.crouch) continue;
      // jump_barrier is crossed by clearing its 62px collision silhouette; no special trigger is needed.
      if (obstacle.type === 'mine') {
        if (!obstacle.triggered) {
          obstacle.triggered = true;
          // Use the same blast pipeline as projectile-triggered mines. This
          // produces the fireball, shockwave, debris, noise and radius damage.
          const detonated = typeof destroyObstacle === 'function' && destroyObstacle(obstacle);
          if (!detonated) {
            // Compatibility fallback for isolated systems that do not inject
            // EnvironmentDestructionSystem (including lightweight test rigs).
            obstacle.dead = true;
            addParticles(obstacle.x + obstacle.w / 2, ground - 9, '#ff995d', 18);
            if (Math.abs((obstacle.x + obstacle.w / 2) - (player.x + player.w / 2)) < 92) hurt(1, 'mine-explosion');
            game.shake = Math.max(game.shake, 4);
            tone(72, .2, 'sawtooth', .06);
          }
        }
      } else if (game.damageCooldown <= 0) {
        hurt();
        // Collision applies damage to the player only. Obstacles are world geometry;
        // moving them here caused barrels, hazards and cover to slide forward.
        obstacle.contactFlash = Math.max(obstacle.contactFlash || 0, .12);
      }
    }

    if (!secretWallOverlap) game.secretWallBlocked = false;
    let write = 0;
    for (let read = 0; read < obstacles.length; read += 1) {
      const obstacle = obstacles[read];
      if (!obstacle.dead || (obstacle.type === 'exterior_window' && obstacle.deadTimer > 0)) obstacles[write++] = obstacle;
    }
    obstacles.length = write;
  }

  return Object.freeze({ update });
}

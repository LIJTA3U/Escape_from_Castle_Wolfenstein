import { WORLD_PLATFORM_TYPES } from './world-generation.js';
import { PLAYER_RUNUP_CHARGE_REQUIRED, PLAYER_RUNUP_SPEED_REQUIRED } from '../player/player-update-system.js';
import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';
import { resolveObstacleContactPolicy } from './obstacle-contact-policy.js';
const SOLID_PLAYER_OBSTACLES = new Set([
  'jump_barrier', 'low_stone_barricade', 'runup_vault_wall', 'debris', 'barbed',
  'concrete', 'pillar', 'sandbag', 'halftrack', 'overhang', 'signal_mast',
  'stone_sentinel', 'searchlight', 'searchlight_arc', 'gothic_column',
  'reliquary_arch', 'iron_bunker_pylon', 'mg42_nest', 'tesla_generator'
]);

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
    const playerFloorY = getPlayerLogicalFloorY(player, ground);
    let secretWallOverlap = false;
    const riverGap = game.storyRiverState?.gapId
      ? obstacles.find(item => item.id === game.storyRiverState.gapId) : null;
    const inRiverSpan = !!riverGap && (player.floorIndex || 0) === 0 &&
      playerBox.x + playerBox.w > riverGap.x && playerBox.x < riverGap.x + riverGap.w;
    if (inRiverSpan) {
      const route = obstacles.find(item => item.active !== false && !item.dead &&
        (item.storyBridgeDeck || item.storyAlternateDeck) &&
        playerBox.x + playerBox.w > item.x && playerBox.x < item.x + item.w);
      const feet = playerBox.y + playerBox.h;
      let routeSurface = Number.isFinite(route?.platformY) ? route.platformY : ground;
      if (route) {
        const ramp = Math.max(1, Number(route.transitionRampLength) || 420);
        const along = playerBox.x + playerBox.w * .5 - route.x;
        const span = route.w;
        const t = Math.max(0, Math.min(1, along < ramp ? along / ramp : along > span - ramp ? (span - along) / ramp : 1));
        const eased = t * t * (3 - 2 * t);
        routeSurface = ground + (route.platformY - ground) * eased;
      }
      // A jump over the bridge is still inside the arena route even though the
      // jump command clears bypassRouteId until the descending landing occurs.
      const aboveRoute = !!route && feet <= routeSurface + 28;
      if (!aboveRoute && game.worldSpeed > 0) {
        game.worldSpeed = 0;
        player.vx = 0;
        game.storyRiverState.blockedAtBank = true;
      } else if (aboveRoute) {
        game.storyRiverState.blockedAtBank = false;
      }
      const water = obstacles.find(item => item.type === 'story_river_water' && !item.dead &&
        playerBox.x + playerBox.w > item.x && playerBox.x < item.x + item.w);
      const submerged = !!water && (!aboveRoute || feet > routeSurface + 28) && feet > water.y + 42;
      if (submerged && !player.riverDrowned && game.damageCooldown <= 0 && !game.deathSequence) {
        game.notice = 'БЛАСКОВИЦ УТОНУЛ · ПЕРЕПРАВА ТРЕБУЕТ ПОДНЯТОГО МОСТА';
        player.riverDrowned = hurt(Math.max(1, Number(player.hp) || 1), 'drowning') === true;
      }
    } else {
      player.riverDrowned = false;
      if (game.storyRiverState) game.storyRiverState.blockedAtBank = false;
    }
    for (const obstacle of obstacles) {
      if (obstacle.noticeCooldown > 0) obstacle.noticeCooldown = Math.max(0, obstacle.noticeCooldown - 1 / 60);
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
      if (obstacle.decorative || obstacle.type === 'exterior_window' || WORLD_PLATFORM_TYPES.includes(obstacle.type) || obstacle.type === 'bypass_route' || obstacle.type === 'secret_exit') continue;
      const owningBuilding = obstacle.buildingId != null
        ? (game.buildings || []).find(building => building.id === obstacle.buildingId) : null;
      const obstacleFloorY = Number.isFinite(obstacle.floorY) ? obstacle.floorY
        : Number.isFinite(obstacle.floorIndex) && obstacle.floorIndex > 0
          ? (owningBuilding?.floorYs?.[obstacle.floorIndex] ?? ground - 160 * obstacle.floorIndex)
          : obstacle.worldY ? obstacle.y + obstacle.h : ground;
      // Obstacles are evaluated only on the floor the player actually occupies.
      // In particular, upper-floor collisions are no longer globally disabled.
      if (Math.abs(obstacleFloorY - playerFloorY) > 58) continue;
      const box = obstacle.type === 'overhang'
        ? { x: obstacle.x, y: obstacleFloorY - 148, w: obstacle.w, h: 54 }
        : obstacle.worldY
          ? { x: obstacle.x, y: obstacle.y, w: obstacle.w, h: obstacle.h }
          : { x: obstacle.x, y: obstacleFloorY - obstacle.h, w: obstacle.w, h: obstacle.h };
      if (obstacle.type === 'runup_vault_wall') {
        const horizontalOverlap = playerBox.x + playerBox.w > obstacle.x && playerBox.x < obstacle.x + obstacle.w;
        if (obstacle.runupPassedByPlayer) {
          if (obstacle.x + obstacle.w < playerBox.x + 2) obstacle.runupPassedByPlayer = false;
          else continue;
        }
        if (horizontalOverlap) {
          const qualifiedRunup = player.runupJumping === true && (Number(player.runupJumpTimer) || 0) > 0 &&
            (Number(player.runupJumpCharge) || 0) >= PLAYER_RUNUP_CHARGE_REQUIRED &&
            (Number(player.runupJumpSpeed) || 0) >= PLAYER_RUNUP_SPEED_REQUIRED;
          const feet = playerBox.y + playerBox.h;
          const wallTop = obstacleFloorY - obstacle.h;
          if (qualifiedRunup && feet <= wallTop + 8) {
            obstacle.runupPassedByPlayer = true;
            continue;
          }
        }
        if (!rectHit(playerBox, box)) continue;
        // A non-run-up jump reaches the wall but cannot clear its top. Stop the
        // scroll and kill only upward velocity; the player falls back naturally.
        // Contact is a damage event, not a movement debuff. Preserve runner momentum.
        if (player.vy < 0) player.vy = 0;
        obstacle.contactFlash = Math.max(obstacle.contactFlash || 0, .14);
        const contact = resolveObstacleContactPolicy(obstacle);
        if (contact.damaging && game.damageCooldown <= 0) hurt(contact.damage, contact.cause);
        if (!obstacle.noticeCooldown || obstacle.noticeCooldown <= 0) {
          game.notice = 'ПРЕПЯТСТВИЕ: НУЖЕН РАЗБЕГ И ПРЫЖОК';
          obstacle.noticeCooldown = .8;
        }
        continue;
      }
      if (!rectHit(playerBox, box)) continue;
      if (obstacle.type === 'barrel') {
        detonateBarrel(obstacle);
        continue;
      }
      if ((obstacle.type === 'electric' || obstacle.type === 'flame') && !obstacle.active) continue;
      if (obstacle.type === 'overhang' && player.crouch) continue;
      const solidForPlayer = obstacle.blocksActors === true || SOLID_PLAYER_OBSTACLES.has(obstacle.type) ||
        (obstacle.type === 'electric' && obstacle.active === true);
      if (solidForPlayer) {
        // A solid prop stops the scenery scroll at contact. Low barriers remain
        // jumpable because their box is below the airborne player's feet.
        // Solid scenery registers damage but never brakes the player or world scroll.
        obstacle.contactFlash = Math.max(obstacle.contactFlash || 0, .1);
        // Every solid obstacle is a damaging physical contact unless explicitly
        // authored as harmless scenery. Previously this branch continued before
        // the shared damage path, making nearly all solid props safe to touch.
        const contact = resolveObstacleContactPolicy(obstacle);
        if (contact.damaging && game.damageCooldown <= 0) {
          hurt(contact.damage, contact.cause);
          if (contact.barrier) {
            game.notice = 'ПОЛЕВОЙ БАРЬЕР · УДАР ЭЛЕКТРИЧЕСКИМ ПОЛЕМ';
            addParticles(playerBox.x + playerBox.w * .5, playerBox.y + playerBox.h * .5, '#78eaff', 10);
            tone(185, .13, 'sawtooth', .045);
          } else {
            addParticles(playerBox.x + playerBox.w * .5, playerBox.y + playerBox.h * .5, '#c5a27c', 5);
            tone(105, .08, 'square', .025);
          }
          obstacle.contactFlash = Math.max(obstacle.contactFlash, contact.barrier ? .24 : .16);
        }
        continue;
      }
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

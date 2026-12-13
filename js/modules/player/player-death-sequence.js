import { WORLD_PLATFORM_TYPES, isMovingWorldPlatformType } from '../world/world-generation.js';
export const PLAYER_DEATH_PRESENTATION_DURATION = 3.5;

/**
 * Continue the player's vertical physics after a fatal airborne hit. The normal
 * world motion loop is intentionally paused during the death tableau, so this
 * tiny fall solver preserves the current jump arc and lands on the first floor
 * or platform crossed instead of leaving the corpse suspended in mid-air.
 */
export function updateDeadPlayerFall(game, dt, { ground = 590 } = {}) {
  const player = game?.player;
  if (!player || player.onGround !== false || !Number.isFinite(player.y)) return false;
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  if (step === 0) return false;

  const previousY = player.y;
  player.vy = Math.min(24, (Number(player.vy) || 0) + 34 * step);
  const nextY = Math.max(0, previousY + player.vy * 60 * step);
  let landingY = Number.isFinite(ground) ? ground : 590;
  let landingFloor = 0;
  let landingObstacle = null;
  const left = Number(player.x) || 0;
  const right = left + (Number(player.w) || 42);

  for (const building of game.buildings || []) {
    if (!building || (player.windowExitTransit?.buildingId != null && player.windowExitTransit.buildingId === building.id) ||
        right <= building.x + 24 || left >= building.x + building.w - 24) continue;
    for (let index = 0; index < (building.floorYs || []).length; index += 1) {
      const floorY = building.floorYs[index];
      if (Number.isFinite(floorY) && previousY <= floorY + 1 && nextY >= floorY && floorY < landingY) {
        landingY = floorY;
        landingFloor = index;
        landingObstacle = null;
      }
    }
  }

  for (const obstacle of game.obstacles || []) {
    if (!obstacle || obstacle.active === false || !(WORLD_PLATFORM_TYPES.includes(obstacle.type) || obstacle.type === 'bypass_route')) continue;
    if (!Number.isFinite(obstacle.platformY) || right <= obstacle.x + 8 || left >= obstacle.x + obstacle.w - 8) continue;
    const platformY = obstacle.platformY;
    if (previousY <= platformY + 1 && nextY >= platformY && platformY < landingY) {
      landingY = platformY;
      landingObstacle = obstacle;
      landingFloor = Math.max(0, Math.round((Number(ground) - platformY) / 145));
    }
  }

  if (nextY >= landingY) {
    player.y = landingY;
    player.vy = 0;
    player.onGround = true;
    player.crouchJump = false;
    player.floorIndex = landingFloor;
    player.verticalPlatformId = isMovingWorldPlatformType(landingObstacle?.type)
      ? landingObstacle.id : null;
  } else {
    player.y = nextY;
  }
  return true;
}

/** Advance the player's death tableau while effects and HUD retain their normal clocks. */
export function updatePlayerDeathSequence(game, dt, {
  updateEffects = () => {}, updateHud = () => {}, updateDeathFall = () => {}
} = {}) {
  const sequence = game?.deathSequence;
  if (!sequence) return false;
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  game.gameClock = (Number(game.gameClock) || 0) + step;
  sequence.elapsed = Math.max(0, Number(sequence.elapsed) || 0) + step;
  sequence.remaining = Math.max(0, (Number(sequence.remaining) || 0) - step);
  updateDeathFall(step);
  const player = game.player;
  if (player) {
    for (const effect of game.visualFx || []) {
      if (!effect?.followPlayer) continue;
      effect.x = player.x + (Number(player.w) || 42) * .5;
      effect.y = player.y;
      if (player.onGround) effect.followPlayer = false;
    }
  }
  updateEffects(step);
  updateHud({ dt: step });
  if (sequence.remaining <= 0 && !sequence.completed) {
    sequence.completed = true;
    const complete = sequence.onComplete;
    game.deathSequence = null;
    complete?.();
  }
  return true;
}

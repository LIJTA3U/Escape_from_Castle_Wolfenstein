/** Directional shield rules shared by projectiles, melee and blast damage. */
export const SHIELD_SOLDIER_TYPE = 12;
export const SHIELD_RICOCHET_RETURN_CHANCE = 0.34;
export const SHIELD_TURN_DELAY = 4;
export const SHIELD_TURN_DURATION = 0.42;
export const SHIELD_VISUAL_SCALE = 0.8;

export function getShieldFacing(enemy) {
  return Math.sign(enemy?.lookDir || enemy?.facingDir || -1) || -1;
}

/** The shield faces lookDir; a source on that same side is a blocked front attack. */
export function isShieldFrontSource(enemy, sourceX) {
  if (enemy?.type !== SHIELD_SOLDIER_TYPE || !Number.isFinite(sourceX)) return false;
  const center = enemy.x + enemy.w * 0.5;
  const sourceSide = Math.sign(sourceX - center);
  return sourceSide !== 0 && sourceSide === getShieldFacing(enemy);
}

/** Projectile travel direction is safer than its last sampled X after a swept collision. */
export function isShieldFrontProjectile(enemy, velocityX, sourceX = null) {
  if (!Number.isFinite(velocityX)) return false;
  const originSide = Math.abs(velocityX) >= 1e-6 ? -Math.sign(velocityX)
    : Number.isFinite(sourceX) ? Math.sign(sourceX - (enemy.x + enemy.w * 0.5)) : 0;
  return originSide !== 0 && originSide === getShieldFacing(enemy);
}

/**
 * Convert a blocked player round into a hostile ricochet. A minority of impacts
 * are deliberately aimed back at the player; the rest scatter away at varied angles.
 */
export function createShieldRicochet({
  enemy, projectile, x = projectile?.x, y = projectile?.y,
  player, floorY = enemy?.floorY ?? 590,
  random = Math.random
} = {}) {
  if (enemy?.type !== SHIELD_SOLDIER_TYPE || !projectile || !player ||
      ![x, y].every(Number.isFinite) || typeof random !== 'function') return null;

  const speed = Math.max(7.5, Math.min(19, Math.hypot(projectile.vx || 0, projectile.vy || 0) * 0.78));
  const returnsToPlayer = random() < SHIELD_RICOCHET_RETURN_CHANCE;
  const playerX = player.x + player.w * 0.5;
  const playerY = player.y - (player.crouch ? 35 : 52);
  let angle;

  if (returnsToPlayer) {
    angle = Math.atan2(playerY - y, playerX - x) + (random() - 0.5) * 0.22;
  } else {
    // Reflect around a vertical shield plane, then kick the round upward or downward.
    const reflected = Math.atan2(projectile.vy || 0, -(projectile.vx || 0));
    const sign = random() < 0.5 ? -1 : 1;
    angle = reflected + sign * (0.38 + random() * 0.62);
  }

  return {
    type: 'shieldRicochet',
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: 3.8,
    life: 1.35,
    floorY,
    damage: 1,
    returnedToPlayer: returnsToPlayer,
    ownerType: SHIELD_SOLDIER_TYPE
  };
}

/** Turns only after the player has remained behind the shield for four full seconds. */
export function updateShieldFacing(enemy, targetX, dt) {
  if (enemy?.type !== SHIELD_SOLDIER_TYPE || !Number.isFinite(targetX) || !Number.isFinite(dt) || dt < 0) return;
  const center = enemy.x + enemy.w * 0.5;
  const desired = Math.sign(targetX - center) || getShieldFacing(enemy);
  enemy.lookDir ??= -1;
  const current = getShieldFacing(enemy);
  enemy.shieldFacingVisual ??= current;

  // Stepping back to the currently protected side cancels the entire pending turn.
  if (desired === current) {
    enemy.shieldTurnTimer = 0;
    enemy.shieldPendingDirection = null;
    enemy.shieldTurning = false;
    enemy.shieldFacingVisual = current;
    return;
  }

  // If the player crosses to the other side while a turn is pending, restart the delay.
  if (enemy.shieldPendingDirection !== desired) {
    enemy.shieldPendingDirection = desired;
    enemy.shieldTurnTimer = 0;
    enemy.shieldTurning = false;
    enemy.shieldFacingVisual = current;
  }

  enemy.shieldTurnTimer = Math.max(0, enemy.shieldTurnTimer || 0) + dt;
  if (enemy.shieldTurnTimer < SHIELD_TURN_DELAY) {
    enemy.shieldTurning = false;
    enemy.shieldFacingVisual = current;
    return;
  }

  const progress = Math.min(1, (enemy.shieldTurnTimer - SHIELD_TURN_DELAY) / SHIELD_TURN_DURATION);
  const eased = progress * progress * (3 - 2 * progress);
  enemy.shieldTurning = progress < 1;
  enemy.shieldFacingVisual = current + (desired - current) * eased;
  if (progress >= 1) {
    enemy.lookDir = desired;
    enemy.shieldFacingVisual = desired;
    enemy.shieldTurnTimer = 0;
    enemy.shieldPendingDirection = null;
    enemy.shieldTurning = false;
  }
}

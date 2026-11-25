import { getPlayerLogicalFloorY } from './player-floor-utils.js';
/** Player detection and last-known-position acquisition for every enemy archetype. */
const INVESTIGATORS = new Set([0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13]);

/**
 * A confirmed hit gives the victim a short-lived last-known player position,
 * even when the attacker was hidden behind cover or outside normal sight.
 * Turrets remember the same coordinates but never move from their mount.
 */
export function reportEnemyUnderFire(enemy, player, { duration = 4.5, ground = 590 } = {}) {
  if (!enemy || enemy.dead || !player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return null;
  const x = player.x + (Number(player.w) || 0) * 0.5;
  const floorY = getPlayerLogicalFloorY(player, ground);
  const y = player.y - (Number(player.h) || 86) * 0.5;
  const known = { x, y, floorY };
  enemy.alerted = true;
  enemy.facingPlayer = x < enemy.x + enemy.w * 0.5;
  enemy.investigateX = x;
  enemy.investigateY = y;
  enemy.investigateFloorY = floorY;
  enemy.lastKnownPlayer = known;
  enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, duration);
  enemy.aim = Math.max(enemy.aim || 0, 0.18);
  if (enemy.type === 5 || enemy.type === 6) {
    enemy.turretKnownTarget = known;
    enemy.turretTargetTimer = Math.max(enemy.turretTargetTimer || 0, duration);
  } else if (enemy.type === 7) {
    // Dogs use their own scent/target state machine rather than generic pursuit.
    enemy.dogAlerted = true;
    enemy.dogLastSeenX = x;
    enemy.dogLastSeenY = player.y;
    enemy.dogTargetSource = 'incoming-fire';
    enemy.dogSearchTimer = Math.max(enemy.dogSearchTimer || 0, duration);
    if (!['windup', 'leap', 'latched', 'recover'].includes(enemy.dogState)) {
      enemy.dogState = 'investigate';
    }
  }
  return known;
}

export function evaluateEnemyAwareness(enemy, {
  sameLevel, hidden, dx, range = 760, playerX, investigateDuration = 2.8
}) {
  const visible = !!sameLevel && !hidden && Math.abs(dx) > 38 && Math.abs(dx) < range;
  if (INVESTIGATORS.has(enemy.type) && visible) {
    enemy.alerted = true;
    if (Number.isFinite(playerX)) {
      enemy.investigateX = playerX;
      enemy.lastKnownPlayer = { x: playerX, y: enemy.floorY ?? 590 };
      enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, investigateDuration);
    }
  }
  return { visible, alerted: !!enemy.alerted };
}

export function isPlayerHiddenFromEnemy({
  player, covers, enemy, playerBox, peekActive = false, isDoorBlocked = () => false,
  isCovered = null, isWorldBlocked = null
} = {}) {
  if (!player || !enemy || !playerBox) return false;
  const covered = isCovered
    ? isCovered(player, covers, enemy.x + enemy.w * 0.5, { peeking: peekActive, ignoreCover: enemy.flankClearedCover || null })
    : false;
  const doorBlocked = isDoorBlocked(
    enemy.x + enemy.w * 0.5,
    enemy.y - enemy.h * 0.55,
    playerBox.x + playerBox.w * 0.5,
    player.y - (player.crouch ? 34 : 54),
    enemy.floorY ?? 590
  );
  const worldBlocked = typeof isWorldBlocked === 'function'
    && isWorldBlocked(
      enemy.x + enemy.w * 0.5,
      enemy.y - (enemy.type === 7 ? 34 : enemy.h * 0.55),
      playerBox.x + playerBox.w * 0.5,
      player.y - (player.crouch ? 34 : 54),
      enemy.floorY ?? 590
    );
  return covered || doorBlocked || worldBlocked;
}

/** Searchlight sweep reports a single recent player position to the whole nearby squad. */
export function scanSearchlights({
  game, dt, clock, ground = 590, getPlayerTarget, getPose, pointInSearchlight,
  isWorldBlocked, range = 520, alertDuration = 6.5
} = {}) {
  let detected = false;
  for (const obstacle of game.obstacles) {
    if (obstacle.type !== 'searchlight' || obstacle.dead) continue;
    const pose = getPose(obstacle, clock, ground);
    const target = getPlayerTarget();
    const playerFloor = getPlayerLogicalFloorY(game.player, ground);
    const inBeam = pointInSearchlight(target, pose, range, Math.PI / 2)
      && !isWorldBlocked(pose.x, pose.y, target.x, target.y, playerFloor, obstacle);
    if (!inBeam) continue;
    obstacle.detectCooldown = (obstacle.detectCooldown || 0) - dt;
    if (obstacle.detectCooldown > 0) continue;
    obstacle.detectCooldown = 0.65;
    obstacle.lastDetection = { x: target.x, y: target.y, time: clock };
    for (const enemy of game.enemies) {
      if (enemy.dead || Math.abs((enemy.floorY ?? ground) - playerFloor) > 90) continue;
      enemy.alerted = true;
      enemy.facingPlayer = true;
      enemy.investigateX = target.x;
      enemy.lastKnownPlayer = { x: target.x, y: target.y, time: clock };
      enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, alertDuration);
      enemy.aim = Math.max(enemy.aim || 0, 0.35);
    }
    game.notice = 'ПРОЖЕКТОР ОБНАРУЖИЛ ВАС · ТРЕВОГА';
    detected = true;
  }
  return detected;
}

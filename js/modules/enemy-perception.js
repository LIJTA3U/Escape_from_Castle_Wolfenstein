import { BUILDING_FLOOR_SPACING } from './building-geometry.js';
/** Player detection and last-known-position acquisition for every enemy archetype. */
const INVESTIGATORS = new Set([0, 1, 2, 8, 12]);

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
    ? isCovered(player, covers, enemy.x + enemy.w * 0.5, { peeking: peekActive })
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
    const playerFloor = game.player.climbTargetY != null || game.player.stairBuildingId ? game.player.y : ground - Math.max(0, Number(game.player.floorIndex) || 0) * BUILDING_FLOOR_SPACING;
    const inBeam = pointInSearchlight(target, pose, range, Math.PI / 2)
      && !isWorldBlocked(pose.x, pose.y, target.x, target.y, playerFloor, obstacle);
    if (!inBeam) continue;
    obstacle.detectCooldown = (obstacle.detectCooldown || 0) - dt;
    if (obstacle.detectCooldown > 0) continue;
    obstacle.detectCooldown = 0.65;
    obstacle.lastDetection = { x: target.x, y: target.y, time: clock };
    for (const enemy of game.enemies) {
      if (enemy.dead || Math.abs((enemy.floorY ?? ground) - game.player.y) > 90) continue;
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

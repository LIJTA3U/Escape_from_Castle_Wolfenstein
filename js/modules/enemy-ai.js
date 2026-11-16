// Stateless awareness helpers shared by enemy archetypes.
const INVESTIGATORS = new Set([0, 1, 2, 8]);

export function evaluateEnemyAwareness(enemy, { sameLevel, hidden, dx, range = 760, playerX, investigateDuration = 2.8 }) {
  const visible = !!sameLevel && !hidden && Math.abs(dx) > 38 && Math.abs(dx) < range;
  if (INVESTIGATORS.has(enemy.type) && visible) {
    enemy.alerted = true;
    if (Number.isFinite(playerX)) {
      enemy.investigateX = playerX;
      enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, investigateDuration);
    }
  }
  return { visible, alerted: !!enemy.alerted };
}

export function advanceEnemyInvestigation(enemy, { dt, sameLevel, visible, playerX }) {
  if (!(enemy.investigateTimer > 0)) return;
  enemy.investigateTimer = Math.max(0, enemy.investigateTimer - dt);
  const targetX = enemy.investigateX ?? playerX;
  if (INVESTIGATORS.has(enemy.type) && sameLevel && !visible && Math.abs(targetX - enemy.x) > 38) {
    const step = Math.min(48 * dt, Math.abs(targetX - enemy.x));
    enemy.x += Math.sign(targetX - enemy.x) * step;
    enemy.facingPlayer = targetX < enemy.x;
  }
  // After reaching or exhausting the last-known search location, resume patrol.
  if (enemy.investigateTimer <= 0 && !visible && INVESTIGATORS.has(enemy.type)) {
    enemy.alerted = false;
    enemy.investigateX = null;
  }
}

const ACTIVE_DOG_STATES = new Set(['approach', 'windup', 'latched', 'tracking']);
const ALERT_STATES = new Set(['suspicion', 'search']);

/**
 * Derive a coarse soundtrack layer from world facts. This module is deliberately
 * read-only: it does not mutate enemy state or start/stop audio itself.
 */
export function resolveAdaptiveMusicState({
  gameState = 'playing',
  enemies = [],
  playerX = 0,
  playerFloorY = 590,
  threatRange = 920
} = {}) {
  if (gameState !== 'playing') return 'menu';
  if (!Array.isArray(enemies)) throw new TypeError('Music director requires an enemy list');

  const relevant = enemies.filter(enemy => {
    if (!enemy || enemy.dead) return false;
    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : 590;
    const centerX = (Number(enemy.x) || 0) + (Number(enemy.w) || 0) * .5;
    return Math.abs(floorY - playerFloorY) < 82 && Math.abs(centerX - playerX) <= threatRange;
  });

  if (relevant.some(enemy => enemy.type === 11)) return 'boss';

  const combat = relevant.some(enemy =>
    enemy.awarenessState === 'alert' ||
    (enemy.type === 7 && ACTIVE_DOG_STATES.has(enemy.dogState)) ||
    (enemy.type === 8 && enemy.ssSquadAlerted && enemy.awarenessState === 'alert') ||
    ((enemy.type === 5 || enemy.type === 6) && !!enemy.turretAttackTarget)
  );
  if (combat) return 'combat';

  const alert = relevant.some(enemy =>
    ALERT_STATES.has(enemy.awarenessState) ||
    (enemy.type === 7 && ['investigate', 'search'].includes(enemy.dogState)) ||
    (enemy.type === 8 && !!enemy.ssSquadAlerted)
  );
  return alert ? 'alert' : 'explore';
}

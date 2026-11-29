/** Dynamic battle-score gate: sustained multi-enemy engagement or an Ubermutant fight. */
export const BATTLE_MUSIC_CONFIG = Object.freeze({
  minimumEnemies: 2,
  engagementSeconds: 5,
  enemyRange: 1120,
  bossRange: 1500,
  floorTolerance: 170
});

export function createBattleMusicDirector({ config = BATTLE_MUSIC_CONFIG } = {}) {
  let engagementTimer = 0;
  let active = false;
  let engagedCount = 0;
  let reason = 'none';

  function update(dt, { gameState = 'playing', enemies = [], playerX = 0, playerFloorY = 590 } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('battle music update requires non-negative dt');
    if (gameState !== 'playing') {
      engagementTimer = 0; engagedCount = 0; active = false; reason = 'none';
      return false;
    }
    const living = Array.isArray(enemies) ? enemies.filter(enemy => enemy && !enemy.dead) : [];
    const boss = living.some(enemy => enemy.type === 11 &&
      Math.abs((enemy.floorY ?? enemy.y ?? 590) - playerFloorY) <= config.floorTolerance &&
      Math.abs((enemy.x + (enemy.w || 0) * .5) - playerX) <= config.bossRange);
    if (boss) {
      engagementTimer = config.engagementSeconds;
      engagedCount = Math.max(engagedCount, 1);
      active = true;
      reason = 'ubermutant';
      return true;
    }

    const engaged = living.filter(enemy => {
      const sameFloor = Math.abs((enemy.floorY ?? enemy.y ?? 590) - playerFloorY) <= config.floorTolerance;
      const nearby = Math.abs((enemy.x + (enemy.w || 0) * .5) - playerX) <= config.enemyRange;
      const fighting = enemy.alerted === true || enemy.awarenessState === 'alert' ||
        enemy.attackPending === true || enemy.charging === true || enemy.diving === true ||
        enemy.combatState === 'combat' || enemy.aiState === 'attack' || enemy.targetingPlayer === true ||
        (Number(enemy.meleeWindup) || 0) > 0 || (Number(enemy.attackWindup) || 0) > 0 ||
        (Number(enemy.grenadierGrenadeTimer) || 0) > 0 || (Number(enemy.ssCoverGrenadeTimer) || 0) > 0 ||
        (Number(enemy.aim) || 0) >= .35 || (Number(enemy.attackCooldown) || 0) > 0 && enemy.facingPlayer === true ||
        ['windup', 'hunt', 'latch', 'attack', 'approach'].includes(enemy.dogState) ||
        enemy.turretAttackTarget === 'player';
      return sameFloor && nearby && fighting;
    });
    engagedCount = engaged.length;
    if (engagedCount >= config.minimumEnemies) {
      engagementTimer += dt;
      active = engagementTimer > config.engagementSeconds;
      reason = active ? 'sustained-multiple-enemies' : 'building-up';
    } else {
      engagementTimer = 0;
      active = false;
      reason = 'none';
    }
    return active;
  }

  function reset() { engagementTimer = 0; active = false; engagedCount = 0; reason = 'none'; }
  function getState() { return Object.freeze({ active, engagementTimer, engagedCount, reason }); }
  return Object.freeze({ update, reset, getState });
}

/** Dynamic battle-score gate: sustained multi-enemy engagement or an Ubermutant fight. */
export const BATTLE_MUSIC_CONFIG = Object.freeze({
  minimumEnemies: 2,
  engagementSeconds: 5,
  immediateThreatHoldSeconds: 4.5,
  incomingProjectileRange: 960,
  enemyRange: 1120,
  bossRange: 1500,
  floorTolerance: 170
});

export function createBattleMusicDirector({ config = BATTLE_MUSIC_CONFIG } = {}) {
  let engagementTimer = 0;
  let active = false;
  let engagedCount = 0;
  let reason = 'none';
  let immediateHold = 0;

  function update(dt, { gameState = 'playing', enemies = [], enemyBullets = [],
    playerX = 0, playerFloorY = 590, playerUnderFire = false } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('battle music update requires non-negative dt');
    if (gameState !== 'playing') {
      engagementTimer = 0; engagedCount = 0; active = false; reason = 'none'; immediateHold = 0;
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
      immediateHold = Math.max(immediateHold, config.immediateThreatHoldSeconds);
      return true;
    }

    // A hostile shot aimed across the player's lane starts combat music on the
    // same simulation tick. Ignore the player's own grenade and returned
    // projectiles that are travelling away from the player.
    const incomingShot = Array.isArray(enemyBullets) && enemyBullets.some(projectile => {
      if (!projectile || projectile.dead || projectile.type === 'playergrenade' ||
          (projectile.type === 'shieldRicochet' && !projectile.returnedToPlayer)) return false;
      const floor = Number(projectile.floorY ?? playerFloorY);
      if (Math.abs(floor - playerFloorY) > config.floorTolerance) return false;
      const dx = playerX - (Number(projectile.x) || 0);
      const vx = Number(projectile.vx) || 0;
      if (Math.abs(dx) > config.incomingProjectileRange) return false;
      if (Math.abs(vx) < .01) return Math.abs(dx) < 120;
      return Math.sign(dx) === Math.sign(vx);
    });
    const noticedCount = living.filter(enemy => {
      const sameFloor = Math.abs((enemy.floorY ?? enemy.y ?? 590) - playerFloorY) <= config.floorTolerance;
      const nearby = Math.abs((enemy.x + (enemy.w || 0) * .5) - playerX) <= config.enemyRange;
      const noticed = enemy.alerted === true || enemy.dogAlerted === true ||
        enemy.awarenessState === 'alert' || enemy.lastKnownPlayer != null ||
        enemy.turretKnownTarget != null;
      return sameFloor && nearby && noticed;
    }).length;

    if (playerUnderFire || incomingShot || noticedCount >= config.minimumEnemies) {
      immediateHold = Math.max(immediateHold, config.immediateThreatHoldSeconds);
      engagementTimer = Math.max(engagementTimer, config.engagementSeconds);
      engagedCount = Math.max(noticedCount, incomingShot || playerUnderFire ? 1 : 0);
      active = true;
      reason = playerUnderFire || incomingShot ? 'player-under-fire' : 'multiple-enemies-noticed';
      return true;
    }
    if (immediateHold > 0) {
      immediateHold = Math.max(0, immediateHold - dt);
      active = immediateHold > 0;
      if (active) return true;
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

  function reset() { engagementTimer = 0; active = false; engagedCount = 0; reason = 'none'; immediateHold = 0; }
  function getState() { return Object.freeze({ active, engagementTimer, engagedCount, reason }); }
  return Object.freeze({ update, reset, getState });
}

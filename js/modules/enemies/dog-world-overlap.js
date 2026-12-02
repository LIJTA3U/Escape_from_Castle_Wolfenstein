/**
 * Non-teleporting safety check for a canine's current world-space body.
 * Dogs are never searched for a distant free coordinate: a blocked dog holds
 * its last position, pauses its attack state and lets normal collision-safe
 * movement retry after the obstruction/path changes.
 */
export function createDogWorldOverlapResolver({ isWorldBlocked = () => false, ground = 590 } = {}) {
  if (typeof isWorldBlocked !== 'function') throw new TypeError('dog overlap resolver requires a world collision query');

  function resolve(enemy) {
    if (!enemy || enemy.dead || enemy.type !== 7) return false;
    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : Number(enemy.y) || ground;
    const height = Math.max(1, Number(enemy.h) || 64);
    const width = Math.max(1, Number(enemy.w) || 70);
    const currentY = Number.isFinite(enemy.y) ? enemy.y : floorY;
    const centerX = enemy.x + width * .5;
    const centerY = currentY - height * .5;
    const blocked = isWorldBlocked(centerX, centerY, centerX, centerY, floorY,
      null, null, width * .47, height * .46);

    if (!blocked) {
      enemy.dogWorldBlocked = false;
      return false;
    }

    if (!enemy.dogWorldBlocked) {
      enemy.dogBlockedFacing ??= enemy.facing || -1;
      enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, .48);
      const wasCommittedAttack = ['windup', 'leap', 'latched', 'obstacle-hop', 'recover'].includes(enemy.dogState);
      enemy.dogState = wasCommittedAttack ? 'recover' : 'search';
      enemy.dogWindup = 0;
      enemy.dogLeap = 0;
      enemy.dogLeapTargetX = null;
      enemy.dogLatch = 0;
      enemy.dogObstacleHop = null;
    }
    enemy.dogWorldBlocked = true;
    enemy.walkBlend = 0;
    enemy.aim = 0;
    // Deliberately do not modify x/y here. Recovery by searching up to 420px
    // for an unblocked endpoint allowed a straight-line teleport through walls.
    return true;
  }

  return Object.freeze({ resolve });
}

import { getCoverBounds } from '../world/cover-system.js';

/**
 * Keep canines from remaining embedded in world geometry. When a dog is already
 * inside a field cover, move it out through the nearest collision-safe side;
 * all other world blockers remain active, so this is not a wall-bypassing warp.
 */
export function createDogWorldOverlapResolver({
  isWorldBlocked = () => false, ground = 590,
  getCovers = () => []
} = {}) {
  if (typeof isWorldBlocked !== 'function') throw new TypeError('dog overlap resolver requires a world collision query');
  if (typeof getCovers !== 'function') throw new TypeError('dog overlap resolver requires a cover getter');

  const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  function getEmbeddedCover(enemy, centerY, width, height) {
    const body = { left: enemy.x, right: enemy.x + width, top: centerY - height * .46,
      bottom: centerY + height * .46 };
    for (const cover of getCovers() || []) {
      if (!cover || cover.blocksActors === false) continue;
      const bounds = getCoverBounds(cover, ground);
      if (bounds && intersects(body, { left: bounds.x, right: bounds.right, top: bounds.y, bottom: bounds.bottom })) {
        return { cover, bounds };
      }
    }
    return null;
  }

  function resolve(enemy, dt = 1 / 60) {
    if (!enemy || enemy.dead || enemy.type !== 7) return false;
    const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 1 / 60;
    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : Number(enemy.y) || ground;
    const height = Math.max(1, Number(enemy.h) || 64);
    const width = Math.max(1, Number(enemy.w) || 70);
    const currentY = Number.isFinite(enemy.y) ? enemy.y : floorY;
    const centerX = enemy.x + width * .5;
    const centerY = currentY - height * .5;
    const halfWidth = width * .47, halfHeight = height * .46;

    const blocked = isWorldBlocked(centerX, centerY, centerX, centerY, floorY,
      null, null, halfWidth, halfHeight);
    if (!blocked) {
      enemy.dogWorldBlocked = false;
      enemy.dogEscapeCover = null;
      enemy.dogEscapeDirection = 0;
      return false;
    }

    const embedded = getEmbeddedCover(enemy, centerY, width, height);
    if (embedded) {
      const { cover, bounds } = embedded;
      if (!enemy.dogWorldBlocked) {
        enemy.dogBlockedFacing ??= enemy.facing || -1;
        const wasCommittedAttack = ['windup', 'leap', 'latched', 'obstacle-hop', 'recover'].includes(enemy.dogState);
        enemy.dogState = wasCommittedAttack ? 'recover' : 'search';
        enemy.dogWindup = 0; enemy.dogLeap = 0; enemy.dogLeapTargetX = null;
        enemy.dogLatch = 0; enemy.dogObstacleHop = null;
      }
      if (enemy.dogEscapeCover !== cover || ![-1, 1].includes(enemy.dogEscapeDirection)) {
        const exits = [
          { direction: -1, target: bounds.x - halfWidth - 4 },
          { direction: 1, target: bounds.right + halfWidth + 4 }
        ].sort((a, b) => Math.abs(a.target - centerX) - Math.abs(b.target - centerX));
        const safeExit = exits.find(exit => !isWorldBlocked(centerX, centerY, exit.target, centerY,
          floorY, null, new Set([cover]), halfWidth, halfHeight));
        enemy.dogEscapeCover = cover;
        enemy.dogEscapeDirection = safeExit?.direction || 0;
      }

      const direction = enemy.dogEscapeDirection;
      if (direction) {
        const targetCenter = direction < 0 ? bounds.x - halfWidth - 4 : bounds.right + halfWidth + 4;
        const distance = targetCenter - centerX;
        const delta = Math.sign(distance) * Math.min(Math.abs(distance), 190 * stepDt);
        const nextCenter = centerX + delta;
        if (Math.abs(delta) > .001 && !isWorldBlocked(centerX, centerY, nextCenter, centerY,
          floorY, null, new Set([cover]), halfWidth, halfHeight)) {
          enemy.x += delta;
          enemy.y = floorY;
          enemy.facing = direction;
          enemy.walkBlend = .85;
          enemy.runPhase = (enemy.runPhase || 0) + stepDt * 8;
        } else if (Math.abs(delta) > .001) {
          enemy.dogEscapeDirection = 0;
        }
        const now = { left: enemy.x, right: enemy.x + width, top: centerY - halfHeight, bottom: centerY + halfHeight };
        const stillInside = intersects(now, { left: bounds.x, right: bounds.right, top: bounds.y, bottom: bounds.bottom });
        if (!stillInside) {
          enemy.dogWorldBlocked = false;
          enemy.dogEscapeCover = null;
          enemy.dogEscapeDirection = 0;
          enemy.dogBlockedDoorCooldown = 0;
          enemy.dogState = enemy.dogAlerted ? 'search' : 'patrol';
          enemy.walkBlend = 0;
          return false;
        }
      }

      enemy.dogWorldBlocked = true;
      enemy.dogBlockedFacing ??= enemy.facing || -1;
      enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, .12);
      enemy.aim = 0;
      return true;
    }

    // Non-cover obstructions still use a safe wait. Do not invent a free point
    // or bypass a closed door/wall simply because an actor is blocked.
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
    return true;
  }

  return Object.freeze({ resolve });
}

import { BUILDING_EDGE_MARGIN } from '../world/building-geometry.js';

/**
 * Serializes garrison release through one exterior doorway. Enemies wait at the
 * inner threshold and leave with spacing, instead of spilling into one pile.
 */
export function createEnemyBuildingExitQueue({
  game,
  releaseInterval = 0.92,
  spacingRadius = 300,
  maxNearExit = 2,
  maxNearPlayer = 4,
  playerPressureRadius = 640
} = {}) {
  if (!game || !Array.isArray(game.enemies)) {
    throw new TypeError('EnemyBuildingExitQueue requires the live enemy collection');
  }
  if (!(releaseInterval > 0) || !(spacingRadius > 0) || !(maxNearExit >= 1) ||
      !(maxNearPlayer >= 1) || !(playerPressureRadius > 0)) {
    throw new RangeError('EnemyBuildingExitQueue limits must be positive');
  }

  const gates = new Map();
  const keyFor = (building, door, direction) =>
    `${building.id}:${door.floor}:${Math.round(door.x)}:${direction}`;

  function canRelease(enemy, building, door, direction) {
    if (!enemy || !building || !door || !Number.isFinite(direction)) return true;
    const key = keyFor(building, door, direction);
    const now = Math.max(0, Number(game.gameClock) || 0);
    let gate = gates.get(key);
    if (!gate) {
      gate = { nextReleaseAt: 0, lastExitX: null, released: 0, nextQueueSlot: 0 };
      gates.set(key, gate);
    }

    const exitX = building.x + (direction < 0 ? BUILDING_EDGE_MARGIN : building.w - BUILDING_EDGE_MARGIN);
    const side = direction < 0 ? 'left' : 'right';
    const nearbyReleased = game.enemies.filter(other => other && other !== enemy && !other.dead &&
      !other.buildingId && other.buildingExitSourceId === building.id &&
      other.buildingExitSide === side &&
      Math.abs((other.x + other.w * 0.5) - exitX) < spacingRadius &&
      Math.abs((other.floorY ?? 590) - (enemy.floorY ?? 590)) < 58);

    const playerCenter = Number.isFinite(game.player?.x)
      ? game.player.x + (Number(game.player.w) || 0) * .5 : null;
    const playerFloor = game.player?.y ?? enemy.floorY ?? 590;
    const nearbyPlayerPressure = playerCenter == null ? 0 : game.enemies.filter(other =>
      other && other !== enemy && !other.dead && !other.buildingId &&
      Math.abs((other.floorY ?? 590) - (enemy.floorY ?? 590)) < 58 &&
      Math.abs((other.x + (other.w || 0) * .5) - playerCenter) < playerPressureRadius &&
      Math.abs((other.floorY ?? 590) - playerFloor) < 100).length;
    const waiting = game.enemies.filter(other => other && !other.dead && other.buildingId === building.id &&
      other.buildingExitQueueKey === key && Number.isInteger(other.buildingExitQueueSlot));
    if (!Number.isInteger(enemy.buildingExitQueueSlot) || enemy.buildingExitQueueKey !== key) {
      enemy.buildingExitQueueSlot = gate.nextQueueSlot++;
      enemy.buildingExitQueueKey = key;
    }
    const queueSlot = enemy.buildingExitQueueSlot;
    const firstWaitingSlot = waiting.length
      ? Math.min(...waiting.map(other => other.buildingExitQueueSlot), queueSlot)
      : queueSlot;
    const waitingTurn = queueSlot === firstWaitingSlot;
    const mustWait = now + 1e-6 < gate.nextReleaseAt || nearbyReleased.length >= maxNearExit ||
      nearbyPlayerPressure >= maxNearPlayer || !waitingTurn;
    if (mustWait) {
      // Keep each waiting actor inside the building, spaced along the inner wall.
      // A second pressure gate also caps the number of garrison enemies that can
      // engage near the player across multiple doors or neighbouring buildings.
      const holdCenter = exitX - direction * (20 + queueSlot * 34);
      enemy.x = holdCenter - enemy.w * 0.5;
      enemy.walkBlend = 0;
      return false;
    }

    gate.nextReleaseAt = now + releaseInterval;
    gate.lastExitX = exitX;
    gate.released += 1;
    enemy.buildingExitSourceId = building.id;
    enemy.buildingExitSide = side;
    enemy.buildingExitReleasedAt = now;
    delete enemy.buildingExitQueueSlot;
    return true;
  }


  function reset() { gates.clear(); }

  return Object.freeze({ canRelease, reset, getGateCount: () => gates.size });
}

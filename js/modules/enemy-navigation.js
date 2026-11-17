/** Patrol, investigation, door traversal and inter-floor enemy navigation. */
const INVESTIGATORS = new Set([0, 1, 2, 8]);

export function advanceEnemyInvestigation(enemy, { dt, sameLevel, visible, playerX }) {
  if (!(enemy.investigateTimer > 0)) return;
  enemy.investigateTimer = Math.max(0, enemy.investigateTimer - dt);
  const targetX = enemy.investigateX ?? playerX;
  if (INVESTIGATORS.has(enemy.type) && sameLevel && !visible && Math.abs(targetX - enemy.x) > 38) {
    const step = Math.min(48 * dt, Math.abs(targetX - enemy.x));
    enemy.x += Math.sign(targetX - enemy.x) * step;
    enemy.facingPlayer = targetX < enemy.x;
  }
  if (enemy.investigateTimer <= 0 && !visible && INVESTIGATORS.has(enemy.type)) {
    enemy.alerted = false;
    enemy.investigateX = null;
    enemy.lastKnownPlayer = null;
  }
}

export function advanceEnemyNavigation(enemy, {
  dt, sameLevel, visible, playerX, player, buildings,
  onDoorOpened = () => {}, playDoorSound = () => {}
} = {}) {
  advanceEnemyInvestigation(enemy, { dt, sameLevel, visible, playerX });
  if ([0, 1, 2, 8].includes(enemy.type) && enemy.alerted && enemy.stun <= 0 && sameLevel && Math.abs(playerX - (enemy.x + enemy.w * 0.5)) > 72) {
    const dx = (enemy.x + enemy.w * 0.5) - playerX;
    const pace = enemy.type === 8 ? 84 : enemy.type === 1 ? 78 : 70;
    enemy.x -= Math.sign(dx) * pace * dt;
    enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.type === 8 ? 10 : 8.5);
    enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 5);
    enemy.facingPlayer = dx > 0;
  } else if ([0, 1, 2, 8].includes(enemy.type)) {
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
    enemy.runPhase = (enemy.runPhase || 0) + dt * 1.1;
  }

}


/** SS pursuit through doors and stairwells, separated from perception and patrol steering. */
export function advanceEnemyBuildingNavigation(enemy, {
  dt, player, buildings, onDoorOpened = () => {}, playDoorSound = () => {}
} = {}) {
  if (enemy.type !== 8 || !enemy.alerted || !enemy.buildingId || Math.abs((enemy.floorY ?? 590) - player.y) >= 66) return;
  const room = buildings.find(building => building.id === enemy.buildingId);
  if (!room) return;
  const floorIndex = enemy.floorY < 580 ? 1 : 0;
  const blockedDoor = (room.doors || []).find(door => !door.open && door.floor === floorIndex
    && ((room.x + door.x) - (enemy.x + enemy.w * 0.5))
      * ((room.x + door.x) - (player.x + player.w * 0.5)) < 0);
  if (blockedDoor) {
    enemy.doorOpenTimer = (enemy.doorOpenTimer || 0) + dt;
    if (enemy.doorOpenTimer > 0.65) {
      blockedDoor.open = true;
      enemy.doorOpenTimer = 0;
      onDoorOpened(room, blockedDoor, enemy);
      playDoorSound();
    }
  }
  if (enemy.floorY < 580 && player.floorIndex === 0) {
    const stairX = room.x + room.stairOffset;
    if (Math.abs((enemy.x + enemy.w * 0.5) - stairX) > 24) {
      enemy.x += Math.sign(stairX - (enemy.x + enemy.w * 0.5))
        * Math.min(48 * dt, Math.abs(stairX - (enemy.x + enemy.w * 0.5)));
    } else {
      enemy.stairDescend = (enemy.stairDescend || 0) + dt;
      if (enemy.stairDescend > 0.85) {
        enemy.floorY = 590;
        enemy.y = 590;
        enemy.stairDescend = 0;
      }
    }
  }
}

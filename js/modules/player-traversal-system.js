import {
  createStairTravel,
  advanceStairTraversal as advancePlayerStairTraversal
} from './player-controller.js';

/** Player stair/ladder interaction orchestration, injected with live game state. */
export function createPlayerTraversalSystem({
  game,
  ground = 590,
  width = 1280,
  createTravel = createStairTravel,
  advanceTravel = advancePlayerStairTraversal
} = {}) {
  if (!game || !Array.isArray(game.buildings) || !game.player) {
    throw new TypeError('PlayerTraversalSystem requires live game state');
  }

  function tryClimb() {
    const player = game.player;
    if (player.climbTargetY !== null || player.stairBuildingId) return;
    const px = player.x + player.w * 0.5;
    const building = game.buildings.find(item => {
      if (item.singleStorey) return false;
      const local = px - item.x;
      return item.x < px + 110 && item.x + item.w > px - 110 &&
        ((local >= item.stairStart - 62 && local <= item.stairEnd + 62) || Math.abs(local - item.ladderOffset) < 38);
    });
    if (!building) {
      game.notice = 'ПОДОЙДИ К ЛЕСТНИЦЕ ИЛИ СТУПЕНЯМ';
      return;
    }

    const lastFloor = (building.floorYs?.length || 2) - 1;
    const currentFloor = Math.max(0, Math.min(lastFloor,
      Number.isInteger(player.floorIndex) ? player.floorIndex : 0));
    const direction = currentFloor >= lastFloor ? -1 : 1;
    const local = px - building.x;

    if (local >= building.stairStart - 62 && local <= building.stairEnd + 62) {
      const link = (building.stairLinks || []).find(item => direction > 0
        ? item.fromFloor === currentFloor && item.toFloor === currentFloor + 1
        : item.fromFloor === currentFloor - 1 && item.toFloor === currentFloor);
      const stairLocal = link
        ? (direction > 0 ? link.fromX : link.toX)
        : (direction > 0 ? building.stairEnd : building.stairStart);
      player.x = Math.max(16, Math.min(width - player.w - 16,
        building.x + stairLocal - player.w * 0.5));
      player.stairBuildingId = building.id;
      player.stairTravel = createTravel(player, building, ground, 1.05, width, 16, direction);
      if (!player.stairTravel) {
        player.stairBuildingId = null;
        return;
      }
      player.stairProgress = 0;
      player.onGround = true;
      player.vy = 0;
      game.worldSpeed = 0;
      game.notice = direction > 0 ? 'ПОДЪЁМ ПО СТУПЕНЯМ' : 'СПУСК ПО СТУПЕНЯМ';
      return;
    }

    const targetFloor = Math.max(0, Math.min(lastFloor, currentFloor + direction));
    player.x = Math.max(16, Math.min(width - player.w - 16,
      building.x + building.ladderOffset - player.w * 0.5));
    player.climbTargetY = building.floorYs[targetFloor];
    player.climbStartY = player.y;
    player.onGround = false;
    player.vy = 0;
    player.climbBuildingId = building.id;
    game.notice = direction > 0 ? 'ПОДЪЁМ ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ' : 'СПУСК ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ';
  }

  function tryDescend() {
    const player = game.player;
    if (player.stairBuildingId) {
      game.notice = 'ВЫ УЖЕ НА ЛЕСТНИЦЕ';
      return;
    }
    if (player.climbTargetY !== null) {
      game.notice = 'ЗАВЕРШИТЕ ТЕКУЩИЙ ПЕРЕХОД';
      return;
    }
    const building = game.buildings.find(item => !item.singleStorey && player.floorIndex > 0 &&
      Math.abs(player.y - (item.floorYs?.[player.floorIndex] ?? ground)) < 45);
    if (!building) {
      game.notice = 'НЕТ ДОСТУПНОЙ ЛЕСТНИЦЫ';
      return;
    }

    const currentFloor = Math.max(0, Math.min((building.floorYs?.length || 2) - 1, player.floorIndex));
    const targetFloor = currentFloor - 1;
    const link = (building.stairLinks || []).find(item =>
      item.fromFloor === targetFloor && item.toFloor === currentFloor);
    const stairLocal = link ? link.toX : building.stairEnd;
    player.x = Math.max(16, Math.min(width - player.w - 16,
      building.x + stairLocal - player.w * 0.5));
    player.stairBuildingId = building.id;
    player.stairTravel = createTravel(player, building, ground, 1.05, width, 16, -1);
    player.stairProgress = 0;
    player.onGround = true;
    player.vy = 0;
    player.climbTargetY = null;
    game.worldSpeed = 0;
    game.notice = 'СПУСК ПО СТУПЕНЯМ';
  }

  function updateStairTraversal(dt = 0) {
    const player = game.player;
    if (!player.stairBuildingId) return;
    const building = game.buildings.find(item => item.id === player.stairBuildingId);
    const result = advanceTravel(player, building, dt, ground, width);
    if (result.completed) {
      game.notice = player.floorIndex ? 'ВЫ ПОДНЯЛИСЬ НА ВТОРОЙ ЭТАЖ' : 'СПУСК ЗАВЕРШЁН';
    }
  }

  return Object.freeze({ tryClimb, tryDescend, updateStairTraversal });
}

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

  function getAdjacentStairLink(building, floor, direction) {
    const link = (building.stairLinks || []).find(item => direction > 0
      ? item.fromFloor === floor && item.toFloor === floor + 1
      : item.fromFloor === floor - 1 && item.toFloor === floor);
    if (link) return link;
    if (!(building.stairLinks?.length) && (building.floorYs?.length || 2) === 2 &&
        Number.isFinite(building.stairStart) && Number.isFinite(building.stairEnd)) {
      return { fromFloor: 0, toFloor: 1, fromX: building.stairStart, toX: building.stairEnd };
    }
    return null;
  }

  function isNearStairLanding(localX, link, floor) {
    if (!link) return false;
    const landingX = link.fromFloor === floor ? link.fromX
      : link.toFloor === floor ? link.toX : null;
    return Number.isFinite(landingX) && Math.abs(localX - landingX) <= 48;
  }

  function getFloorIndex(building, player) {
    const floors = building.floorYs || [ground, ground - 145];
    if (Number.isInteger(player.floorIndex) && player.floorIndex >= 0 && player.floorIndex < floors.length &&
        Math.abs(player.y - floors[player.floorIndex]) < 55) return player.floorIndex;
    return floors.reduce((best, value, index) =>
      Math.abs(value - player.y) < Math.abs(floors[best] - player.y) ? index : best, 0);
  }

  function beginLadderTravel(player, building, targetFloor, notice) {
    // Starting a deliberate vertical route cancels any stale outside-window drop.
    player.windowExitTransit = null;
    player.x = Math.max(16, Math.min(width - player.w - 16,
      building.x + building.ladderOffset - player.w * 0.5));
    player.climbTargetY = building.floorYs[targetFloor];
    player.climbStartY = player.y;
    player.onGround = false;
    player.vy = 0;
    player.verticalPlatformId = null;
    player.bypassRouteId = null;
    player.climbBuildingId = building.id;
    game.worldSpeed = 0;
    game.notice = notice;
  }

  function tryClimb() {
    const player = game.player;
    if (player.climbTargetY !== null || player.stairBuildingId) return;
    const px = player.x + player.w * 0.5;
    let reachedTop = false;
    const building = game.buildings.find(item => {
      if (item.singleStorey || px < item.x - 110 || px > item.x + item.w + 110) return false;
      const floors = item.floorYs || [ground, ground - 145];
      const floor = getFloorIndex(item, player);
      if (Math.abs(player.y - floors[floor]) >= 45) return false;
      if (floor >= floors.length - 1) { reachedTop = true; return false; }
      const local = px - item.x;
      const link = getAdjacentStairLink(item, floor, 1);
      return isNearStairLanding(local, link, floor) || Math.abs(local - item.ladderOffset) < 38;
    });
    if (!building) {
      game.notice = reachedTop ? 'ВЫ УЖЕ НА ВЕРХНЕМ ЭТАЖЕ · Z — СПУСК' : 'ПОДОЙДИ К ЛЕСТНИЦЕ ДЛЯ ПОДЪЁМА';
      return;
    }

    const currentFloor = getFloorIndex(building, player);
    const local = px - building.x;
    const stairLink = getAdjacentStairLink(building, currentFloor, 1);
    if (isNearStairLanding(local, stairLink, currentFloor)) {
      const travel = createTravel(player, building, ground, 1.05, width, 16, 1);
      if (!travel) {
        game.notice = 'ЛЕСТНИЦА ЗА ПРЕДЕЛАМИ ЭКРАНА · ИСПОЛЬЗУЙТЕ СЛУЖЕБНУЮ ЛЕСТНИЦУ';
        return;
      }
      player.windowExitTransit = null;
      player.x = travel.fromX;
      player.stairBuildingId = building.id;
      player.stairTravel = travel;
      player.stairProgress = 0;
      player.onGround = true;
      player.vy = 0;
      player.verticalPlatformId = null;
      player.bypassRouteId = null;
      game.worldSpeed = 0;
      game.notice = 'ПОДЪЁМ ПО СТУПЕНЯМ';
      return;
    }

    beginLadderTravel(player, building, currentFloor + 1, 'ПОДЪЁМ ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ');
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
    const px = player.x + player.w * 0.5;
    const building = game.buildings.find(item => {
      if (item.singleStorey || px < item.x - 110 || px > item.x + item.w + 110) return false;
      const floors = item.floorYs || [ground, ground - 145];
      const floor = getFloorIndex(item, player);
      if (floor <= 0 || Math.abs(player.y - floors[floor]) >= 45) return false;
      const localX = px - item.x;
      const link = getAdjacentStairLink(item, floor, -1);
      return isNearStairLanding(localX, link, floor) || Math.abs(localX - item.ladderOffset) < 38;
    });
    if (!building) {
      game.notice = 'ПОДОЙДИ К ВЕРХНЕЙ ПЛОЩАДКЕ ЛЕСТНИЦЫ · Z — СПУСК';
      return;
    }

    const currentFloor = getFloorIndex(building, player);
    const localX = px - building.x;
    const stairLink = getAdjacentStairLink(building, currentFloor, -1);
    if (isNearStairLanding(localX, stairLink, currentFloor)) {
      const travel = createTravel(player, building, ground, 1.05, width, 16, -1);
      if (!travel) {
        game.notice = 'ЛЕСТНИЦА ЗА ПРЕДЕЛАМИ ЭКРАНА · ИСПОЛЬЗУЙТЕ СЛУЖЕБНУЮ ЛЕСТНИЦУ';
        return;
      }
      player.windowExitTransit = null;
      player.x = travel.fromX;
      player.stairBuildingId = building.id;
      player.stairTravel = travel;
      player.stairProgress = 0;
      player.onGround = true;
      player.vy = 0;
      player.verticalPlatformId = null;
      player.bypassRouteId = null;
      player.climbTargetY = null;
      game.worldSpeed = 0;
      game.notice = 'СПУСК ПО СТУПЕНЯМ';
      return;
    }

    beginLadderTravel(player, building, currentFloor - 1, 'СПУСК ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ');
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

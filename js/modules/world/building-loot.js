import { findPickupPlacement } from './pickup-placement.js';
import { BUILDING_FLOOR_SPACING } from './building-geometry.js';
/** Chest loot and door interaction rules; no DOM access is performed here. */
export function createBuildingLootSystem({
  game, ground = 590, random = Math.random,
  sfxDoor = () => {}, addParticles = () => {}, visualFx = game?.visualFx, onNoise = () => {}
} = {}) {
  if (!game) throw new TypeError('building loot system requires game state');
  const effects = visualFx || game.visualFx;

  function openChest(building, chest) {
    if (!building || !chest || chest.opened) return false;
    chest.opened = true;
    const roll = random();
    const topFloorIndex = Math.max(0, (building.floorYs?.length || 1) - 1);
    // Secret files are reserved for elevated top floors; ground-only buildings
    // and lower floors can never roll them. Their 1.2% chance becomes ammo there.
    const mayContainDocuments = topFloorIndex > 0 && chest.floor === topFloorIndex;
    const kind = mayContainDocuments && roll < .012 ? 'secret_documents'
      : roll < 0.30 ? 'ammo'
        : roll < 0.50 ? 'health'
          : roll < 0.68 ? 'armor'
            : roll < 0.82 ? 'grenade'
              : roll < .94 ? 'gold'
                : roll < .98 ? 'gold_crown' : 'gold_black_sun';
    const floorY = building.floorYs?.[chest.floor] ?? ground;
    let loot = findPickupPlacement({ x: building.x + chest.x - 14, y: floorY - 48, w: 28, h: 28,
      kind, value: kind === 'secret_documents' ? 6000
        : kind === 'gold_black_sun' ? 1320 : kind === 'gold_crown' ? 980 : kind === 'gold' ? 180 : undefined,
      bob: 0, buildingId: building.id, floorIndex: chest.floor }, { obstacles: game.obstacles, covers: game.covers, ground,
        searchRadius: 120, searchStep: 12 });
    if (kind === 'secret_documents') {
      const room = building.rooms?.find(candidate => candidate.floor === topFloorIndex);
      const insideTopFloorRoom = room && loot
        && loot.x >= building.x + room.x0
        && loot.x + loot.w <= building.x + room.x1
        && loot.y + loot.h <= floorY;
      if (!insideTopFloorRoom) loot = null;
    }
    if (loot) game.pickups.push(loot);
    sfxDoor();
    onNoise({ x: building.x + chest.x, y: floorY - 20, floorY, radius: 280, intensity: 0.72,
      kind: 'metallic', life: 1.4, buildingId: building.id, floorIndex: chest.floor });
    addParticles(building.x + chest.x, floorY - 20, '#e3bf78', 12);
    effects.push({ kind: 'chestSpark', x: building.x + chest.x, y: floorY - 22, life: 0.5, max: 0.5 });
    game.notice = 'СУНДУК ОТКРЫТ · ДОБЫЧА ВЫПАЛА';
    return true;
  }

  function toggleDoor(building, door) {
    if (!building || !door) return false;
    if (door.storyLocked && !door.open) {
      game.notice = 'ДВЕРЬ ЗАБЛОКИРОВАНА АВАРИЙНЫМ ПРОТОКОЛОМ';
      return false;
    }
    const floor = door.floor;
    const dx = building.x + door.x;
    door.open = !door.open;
    const blockedReference = game.blockedOuterDoor;
    if (door.open && blockedReference && blockedReference.buildingId === building.id &&
        blockedReference.floor === floor && Math.abs(blockedReference.worldX - dx) < 1) {
      if (door.outer) {
        // Keep only an opened exterior-door identity for the short facade-entry transit.
        blockedReference.opened = true;
        blockedReference.doorX = door.x;
      } else {
        game.blockedOuterDoor = null;
      }
    }
    sfxDoor();
    const doorFloorY = building.floorYs?.[floor] ?? ground - BUILDING_FLOOR_SPACING * floor;
    onNoise({ x: dx, y: doorFloorY - 42, floorY: doorFloorY, radius: door.open ? 340 : 390,
      intensity: door.open ? 0.86 : 0.94, kind: door.open ? 'door-open' : 'door-close', life: 2.1,
      buildingId: building.id, floorIndex: floor });
    addParticles(dx + 18, doorFloorY - 30, '#c5b18b', 8);
    effects.push({ kind: 'doorDust', x: dx + 20, y: doorFloorY - 65, life: 0.3, max: 0.3 });
    game.notice = door.open ? 'ДВЕРЬ ОТКРЫТА · ПРОХОД ВНУТРЬ' : 'ДВЕРЬ ЗАКРЫТА';
    return true;
  }

  function findNearestDoor({ outerOnly = false, maxEdgeDistance = 78 } = {}) {
    const floor = game.player.floorIndex;
    const playerX = game.player.x + game.player.w * 0.5;
    let best = null;
    let bestDistance = maxEdgeDistance;
    for (const building of game.buildings) for (const door of (building.doors || [])) {
      if (door.floor !== floor || (outerOnly && !door.outer)) continue;
      const dx = building.x + door.x;
      const centerDistance = Math.abs(dx - playerX);
      const edgeDistance = Math.max(0, centerDistance - (door.width ?? 54) * 0.5);
      const floorY = building.floorYs?.[floor] ?? ground - BUILDING_FLOOR_SPACING * floor;
      if (edgeDistance <= bestDistance && Math.abs(game.player.y - floorY) < 52) {
        best = { building, door, dx, edgeDistance };
        bestDistance = edgeDistance;
      }
    }
    return best;
  }

  function getBlockedDoor() {
    const reference = game.blockedOuterDoor;
    if (!reference) return null;
    const building = game.buildings.find(item => item.id === reference.buildingId);
    const door = building?.doors?.find(item => item.floor === reference.floor &&
      Math.abs((building.x + item.x) - reference.worldX) < 1);
    if (!door || door.open || door.floor !== game.player.floorIndex) return null;
    const playerX = game.player.x + game.player.w * 0.5;
    const edgeDistance = Math.max(0, Math.abs((building.x + door.x) - playerX) - (door.width ?? 54) * 0.5);
    const floorY = building.floorYs?.[door.floor] ?? ground;
    if (edgeDistance > 112 || Math.abs(game.player.y - floorY) >= 52) return null;
    return { building, door, dx: building.x + door.x, edgeDistance };
  }

  function interactDoor() {
    // If a closed door stopped world motion, operate that exact door first.
    // Otherwise a nearby chest or a second doorway could steal the E keypress.
    const blockedDoor = getBlockedDoor();
    if (blockedDoor) return toggleDoor(blockedDoor.building, blockedDoor.door);
    if (game.blockedOuterDoor) game.blockedOuterDoor = null;

    // Exterior entry points take priority when the player is standing at the
    // façade. This avoids opening a chest visible through the wall instead of
    // the door that provides actual access to the building.
    const outerDoor = findNearestDoor({ outerOnly: true, maxEdgeDistance: 78 });
    if (outerDoor) return toggleDoor(outerDoor.building, outerDoor.door);

    let nearbyChest = null;
    let chestDistance = 72;
    const playerX = game.player.x + game.player.w * 0.5;
    for (const building of game.buildings) for (const chest of (building.chests || [])) {
      if (chest.opened || chest.floor !== game.player.floorIndex) continue;
      const chestX = building.x + chest.x;
      const floorY = building.floorYs?.[chest.floor] ?? ground;
      const distance = Math.abs(chestX - playerX);
      if (distance < chestDistance && Math.abs(game.player.y - floorY) < 48) {
        nearbyChest = { building, chest };
        chestDistance = distance;
      }
    }
    if (nearbyChest) return openChest(nearbyChest.building, nearbyChest.chest);

    const interiorDoor = findNearestDoor({ maxEdgeDistance: 78 });
    if (!interiorDoor) { game.notice = 'НЕТ ДВЕРИ РЯДОМ'; return false; }
    return toggleDoor(interiorDoor.building, interiorDoor.door);
  }

  return Object.freeze({ openChest, interactDoor });
}

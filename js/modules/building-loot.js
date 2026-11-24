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
    onNoise({ x: building.x + chest.x, y: floorY - 20, floorY, radius: 280, kind: 'metallic', life: 1.4 });
    addParticles(building.x + chest.x, floorY - 20, '#e3bf78', 12);
    effects.push({ kind: 'chestSpark', x: building.x + chest.x, y: floorY - 22, life: 0.5, max: 0.5 });
    game.notice = 'СУНДУК ОТКРЫТ · ДОБЫЧА ВЫПАЛА';
    return true;
  }

  function interactDoor() {
    const floor = game.player.floorIndex;
    const playerX = game.player.x + game.player.w * 0.5;
    let nearbyChest = null;
    let chestDistance = 78;
    for (const building of game.buildings) for (const chest of (building.chests || [])) {
      if (chest.opened || chest.floor !== floor) continue;
      const chestX = building.x + chest.x;
      const floorY = building.floorYs?.[chest.floor] ?? ground;
      const distance = Math.abs(chestX - playerX);
      if (distance < chestDistance && Math.abs(game.player.y - floorY) < 48) {
        nearbyChest = { building, chest, x: chestX, y: floorY };
        chestDistance = distance;
      }
    }
    if (nearbyChest) return openChest(nearbyChest.building, nearbyChest.chest);

    let best = null;
    let bestDistance = 76;
    for (const building of game.buildings) for (const door of (building.doors || [])) {
      if (door.floor !== floor) continue;
      const dx = building.x + door.x;
      const distance = Math.abs(dx + 20 - playerX);
      if (distance < bestDistance && Math.abs(game.player.y - (building.floorYs?.[floor] ?? ground - BUILDING_FLOOR_SPACING * floor)) < 45) {
        best = { building, door, dx };
        bestDistance = distance;
      }
    }
    if (!best) { game.notice = 'НЕТ ДВЕРИ РЯДОМ'; return false; }
    best.door.open = !best.door.open;
    sfxDoor();
    const doorFloorY = best.building.floorYs?.[floor] ?? ground - BUILDING_FLOOR_SPACING * floor;
    onNoise({ x: best.dx, y: doorFloorY - 42, floorY: doorFloorY, radius: 360, kind: 'door', life: 1.8 });
    addParticles(best.dx + 18, floor ? ground - 175 : ground - 30, '#c5b18b', 8);
    effects.push({ kind: 'doorDust', x: best.dx + 20, y: doorFloorY - 65, life: 0.3, max: 0.3 });
    game.notice = best.door.open ? 'ДВЕРЬ ОТКРЫТА' : 'ДВЕРЬ ЗАКРЫТА';
    return true;
  }

  return Object.freeze({ openChest, interactDoor });
}

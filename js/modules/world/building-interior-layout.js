import { BUILDING_DOOR_WIDTH } from './building-geometry.js';

const DECOR_HALF_WIDTH = Object.freeze({
  wall_torch: 18,
  wall_lamp: 18,
  ceiling_lamp: 22,
  industrial_lamp: 20,
  stained_glass: 32,
  stone_column: 23,
  chandelier: 36,
  candelabra: 26,
  tapestry: 31,
  painting: 30,
  iron_grille: 34,
  gothic_arch: 38,
  signal_lamp: 18,
  radar_console: 48,
  field_radio: 14,
  steel_cabinet: 34,
  cable_tray: 44,
  gothic_organ: 36,
  strasser_portrait: 40,
  ornate_mirror: 30,
  black_sun_reliquary: 18
});

const overlaps = (a, b) => a.left < b.right && b.left < a.right;
const FUNCTIONAL_LIGHTS = new Set(['wall_torch', 'wall_lamp', 'ceiling_lamp', 'industrial_lamp', 'signal_lamp', 'chandelier', 'candelabra']);
const MOUNTED_LIGHTS = new Set(['wall_torch', 'wall_lamp', 'ceiling_lamp', 'industrial_lamp', 'signal_lamp']);
const isFunctionalLight = entry => !!entry && (entry.type === 'interior_light' || FUNCTIONAL_LIGHTS.has(entry.kind));
const isMountedLight = entry => !!entry && (entry.type === 'interior_light' || MOUNTED_LIGHTS.has(entry.kind));

/** Window anchors are expressed in building-local X and never cross doors, ladders or chests. */
export function getInteriorWindowAnchors(building) {
  const anchors = [];
  const floorCount = Math.max(1, building?.floorYs?.length || 2);
  for (const floor of Array.from({ length: floorCount }, (_, index) => floorCount - 1 - index)) {
    for (const room of (building?.rooms || []).filter(item => item.floor === floor)) {
      const roomWidth = room.x1 - room.x0;
      const fractions = roomWidth > 330 ? [0.32, 0.68] : [0.5];
      for (const fraction of fractions) {
        const center = room.x0 + roomWidth * fraction;
        const nearDoor = (building.doors || []).some(door => door.floor === floor &&
          Math.abs(door.x - center) < (door.width ?? BUILDING_DOOR_WIDTH) * 0.5 + 47);
        const nearLadder = Math.abs((building.ladderOffset ?? -1000) - center) < 69;
        const nearChest = (building.chestSlots || []).some(chest => chest.floor === floor && Math.abs(chest.x - center) < 66);
        const links = building.stairLinks || [{ fromFloor: 0, toFloor: 1, fromX: (building.stairStart + building.stairEnd) * .5, toX: building.stairEnd }];
        // Use the centre of each authored flight as the layout keep-out anchor;
        // the full endpoints remain authoritative for movement and rendering.
        const layoutLinks = links.map(link => ({ ...link, fromX: (link.fromX + link.toX) * .5 }));
        const nearStairs = layoutLinks.some(link => (floor === link.fromFloor && Math.abs(center - link.fromX) < 108) || (floor === link.toFloor && Math.abs(center - link.toX) < 78));
        const nearStairLanding = links.some(link => floor === link.toFloor && Math.abs(link.toX - center) < 76);
        if (nearDoor || nearLadder || nearChest || nearStairs || nearStairLanding ||
            center - 29 < room.x0 + 5 || center + 29 > room.x1 - 5) continue;
        anchors.push({ floor, center, room: room.name });
      }
    }
  }
  return anchors;
}

function interval(center, half, kind) {
  return { left: center - half, right: center + half, center, kind };
}

function insideRoom(room, center, half) {
  return center - half >= room.x0 + 5 && center + half <= room.x1 - 5;
}

function isClear(candidate, reserved, clearance = 2) {
  const expanded = { left: candidate.left - clearance, right: candidate.right + clearance };
  return reserved.every(other => !overlaps(expanded, other));
}

function findSafeAnchor(room, half, reserved, preferred = null) {
  const min = Math.ceil((room.x0 + half + 8) / 8) * 8;
  const max = Math.floor((room.x1 - half - 8) / 8) * 8;
  if (max < min) return null;
  const candidates = [];
  for (let center = min; center <= max; center += 8) {
    if (!insideRoom(room, center, half)) continue;
    const item = interval(center, half, 'candidate');
    if (!isClear(item, reserved)) continue;
    const nearest = reserved.reduce((distance, other) => Math.min(distance,
      Math.max(0, Math.max(other.left - item.right, item.left - other.right))), Infinity);
    const roomCenter = (room.x0 + room.x1) * 0.5;
    const centerBias = preferred == null ? 0 : Math.abs(center - preferred) * 0.02;
    candidates.push({ center, score: nearest - Math.abs(center - roomCenter) * 0.015 - centerBias });
  }
  candidates.sort((a, b) => b.score - a.score || a.center - b.center);
  return candidates.length ? candidates[0].center : null;
}

function appendGeneratedInteriorLights(building, floors, roomsByFloor, reservedByFloor, decor, reserve) {
  let serial = 0;
  for (const floor of floors) {
    const rooms = [...(roomsByFloor.get(floor) || [])].sort((a, b) =>
      (b.x1 - b.x0) - (a.x1 - a.x0));
    let placedOnFloor = 0;
    for (const room of rooms) {
      if (placedOnFloor >= 6) break;
      const industrial = [4, 5, 6, 7, 8, 9].includes(building.buildingType) ||
        /CONTROL|LAB|POWER|RADAR|ENGINE|FOUNDRY|BUNKER/i.test(room.name || '');
      const roomWidth = room.x1 - room.x0;
      const fractions = roomWidth > 420 ? [.31, .69] : roomWidth > 250 ? [.5] : [.5];
      // Wall and ceiling lights sit above floor furniture. Ignore bunk/locker
      // reservations while still respecting doors, windows, stairs, ladders,
      // chests and other light fixtures; this keeps narrow checkpoint rooms lit.
      const lightReservations = reservedByFloor(floor)
        .filter(item => !['bunk', 'locker', 'furniture'].includes(item.kind))
        // Keep generated lamps farther from the two interactive targets that
        // share the E key. The extra 10px applies only to light placement;
        // it does not squeeze authored chests, doors, stairs or radio props.
        .map(item => ['door', 'chest'].includes(item.kind)
          ? { ...item, left: item.left - 10, right: item.right + 10 } : item);
      for (const fraction of fractions) {
        if (placedOnFloor >= 6) break;
        const half = industrial ? DECOR_HALF_WIDTH.industrial_lamp
          : (placedOnFloor % 2 === 0 ? DECOR_HALF_WIDTH.ceiling_lamp : DECOR_HALF_WIDTH.wall_lamp);
        const center = findSafeAnchor(room, half + 2, lightReservations,
          room.x0 + roomWidth * fraction);
        if (center == null) continue;
        const kind = industrial ? 'industrial_lamp'
          : placedOnFloor % 2 === 0 ? 'ceiling_lamp' : 'wall_lamp';
        const fixtureId = `${building.id || `building-${building.buildingType || 0}`}-light-${floor}-${serial++}`;
        decor.push({ kind, index: 1000 + serial, floor, center, width: half * 2, room: room.name,
          buildingId: building.id ?? null, type: 'interior_light', fixtureId, active: true, broken: false, silentlySwitchable: true,
          circuit: building.powerCircuitId || building.id || 'local' });
        // lightReservations is a filtered working copy (floor furniture is
        // deliberately ignored for wall/ceiling fixtures). Update that copy
        // as well as the authoritative list, otherwise two lamps can select
        // the same free anchor during a single room pass.
        lightReservations.push(interval(center, half + 5, `light:${fixtureId}`));
        reserve(floor, center, half + 5, `light:${fixtureId}`);
        placedOnFloor += 1;
      }
    }
  }
}

/**
 * Builds a single non-overlapping layout shared by windows, furniture and wall/floor decor.
 * Coordinates are building-local, so the same layout can be used by rendering and validation.
 */
export function createInteriorLayout(building) {
  if (!building) return null;
  if (building.singleStorey) {
    const reserved = [];
    const reserve = (center, half, kind) => reserved.push(interval(center, half, kind));
    for (const door of building.doors || []) reserve(door.x, (door.width ?? BUILDING_DOOR_WIDTH) * 0.5 + 18, 'door');
    // These anchors match the three fixed bunks and the locker drawn by the one-storey renderer.
    for (let index = 0; index < 3; index += 1) reserve(58 + index * 185 + 53, 58, 'bunk');
    reserve(38, 25, 'locker');
    reserve(116, 29, 'window');
    reserve(building.w - 126, 29, 'window');
    for (const chest of building.chestSlots || []) reserve(chest.x, 31, 'chest');
    const decor = [];
    const forcedRadioRoom = building.buildingType === 5
      ? (building.rooms || []).find(room => room.floor === 0 && room.name === 'CONTROL ROOM')
      : null;
    if (forcedRadioRoom && (building.decor || []).includes('field_radio')) {
      const half = DECOR_HALF_WIDTH.field_radio;
      const preferred = (forcedRadioRoom.x0 + forcedRadioRoom.x1) * 0.5;
      let center = findSafeAnchor(forcedRadioRoom, half + 2, reserved, preferred);
      if (center == null) {
        // The fixed bunk/door anchors leave a narrow but valid service gap in
        // this room. Use the exact midpoint of the widest free interval rather
        // than the ordinary 8px decoration grid, which can miss that gap.
        const left = forcedRadioRoom.x0 + half + 8;
        const right = forcedRadioRoom.x1 - half - 8;
        const blocked = reserved.filter(item => item.right > left && item.left < right)
          .sort((a, b) => a.left - b.left);
        let cursor = left, bestGap = null;
        for (const item of blocked) {
          if (item.left - cursor > (bestGap?.width ?? 0)) bestGap = { left: cursor, right: item.left, width: item.left - cursor };
          cursor = Math.max(cursor, item.right);
        }
        if (right - cursor > (bestGap?.width ?? 0)) bestGap = { left: cursor, right, width: right - cursor };
        if (bestGap && bestGap.width >= 2 * (half + 4)) {
          const candidate = Math.round((bestGap.left + bestGap.right) * .5);
          if (isClear(interval(candidate, half + 2, 'field_radio'), reserved, 2)) center = candidate;
        }
      }
      if (center != null) {
        decor.push({ kind: 'field_radio', index: (building.decor || []).indexOf('field_radio'),
          floor: 0, center, width: half * 2, room: forcedRadioRoom.name });
        reserve(center, half + 5, 'decor:field_radio');
      }
    }
    (building.decor || []).forEach((kind, index) => {
      if (kind === 'field_radio' && forcedRadioRoom) return;
      const half = DECOR_HALF_WIDTH[kind] ?? 30;
      let placement = null;
      for (const room of (building.rooms || []).filter(item => item.floor === 0)) {
        const center = findSafeAnchor(room, half + 2, reserved);
        if (center == null) continue;
        const score = Math.min(center - room.x0, room.x1 - center);
        if (!placement || score > placement.score) placement = { center, room: room.name, score };
      }
      if (placement) {
        decor.push({ kind, index, floor: 0, center: placement.center, width: half * 2, room: placement.room });
        reserve(placement.center, half + 5, `decor:${kind}`);
      }
    });
    const singleRooms = new Map([[0, (building.rooms || []).filter(room => room.floor === 0)]]);
    appendGeneratedInteriorLights(building, [0], singleRooms, () => reserved, decor,
      (_floor, center, half, kind) => reserve(center, half, kind));
    return { windows: [], furniture: [], decor };
  }
  const floors = Array.from({ length: Math.max(1, building.floorYs?.length || 2) }, (_, index) => index);
  const reserved = new Map(floors.map(floor => [floor, []]));
  const reserve = (floor, center, half, kind) => {
    if (!reserved.has(floor) || !Number.isFinite(center) || !Number.isFinite(half) || half <= 0) return;
    reserved.get(floor).push(interval(center, half, kind));
  };

  const windows = getInteriorWindowAnchors(building).map(anchor => ({ ...anchor, width: 58 }));
  for (const window of windows) reserve(window.floor, window.center, window.width * 0.5 + 5, 'window');

  for (const door of building.doors || []) reserve(door.floor, door.x, (door.width ?? BUILDING_DOOR_WIDTH) * 0.5 + 18, 'door');
  const links = building.stairLinks || [{ fromFloor: 0, toFloor: 1, fromX: (building.stairStart + building.stairEnd) * .5, toX: building.stairEnd }];
  for (const link of links) {
    reserve(link.fromFloor, (link.fromX + link.toX) * .5, 72, 'stairs');
    reserve(link.toFloor, link.toX, 28, 'stair-landing');
  }
  for (const floor of floors) reserve(floor, building.ladderOffset, 34, 'ladder');
  for (const chest of building.chestSlots || []) reserve(chest.floor, chest.x, 31, 'chest');

  const furniture = [];
  for (const floor of floors) {
    const rooms = (building.rooms || []).filter(room => room.floor === floor);
    let best = null;
    for (const room of rooms) {
      const center = findSafeAnchor(room, 36, reserved.get(floor));
      if (center == null) continue;
      const candidate = { floor, center, width: 68, room: room.name };
      const score = Math.min(center - room.x0, room.x1 - center);
      if (!best || score > best.score) best = { ...candidate, score };
    }
    if (best) {
      furniture.push({ floor: best.floor, center: best.center, width: best.width, room: best.room });
      reserve(floor, best.center, best.width * 0.5 + 5, 'furniture');
    }
  }

  const decor = [];
  (building.decor || []).forEach((kind, index) => {
    const preferredFloor = kind === 'black_sun_reliquary' ? floors.length - 1 : floors[index % floors.length];
    const floorOrder = [preferredFloor, ...floors.filter(floor => floor !== preferredFloor)];
    const half = DECOR_HALF_WIDTH[kind] ?? 30;
    let placement = null;
    let placementFloor = preferredFloor;
    // Prefer the authored floor, but fall back to another clear wall instead of silently dropping signature props.
    for (const floor of floorOrder) {
      const rooms = (building.rooms || []).filter(room => room.floor === floor);
      for (const room of rooms) {
        const center = findSafeAnchor(room, half + 2, reserved.get(floor));
        if (center == null) continue;
        const score = Math.min(center - room.x0, room.x1 - center);
        if (!placement || score > placement.score) placement = { center, room: room.name, score, floor };
      }
      if (placement) { placementFloor = placement.floor; break; }
    }
    if (placement) {
      decor.push({ kind, index, floor: placementFloor, center: placement.center, width: half * 2, room: placement.room });
      reserve(placementFloor, placement.center, half + 5, `decor:${kind}`);
    }
  });

  const roomsByFloor = new Map(floors.map(floor => [floor, (building.rooms || []).filter(room => room.floor === floor)]));
  appendGeneratedInteriorLights(building, floors, roomsByFloor, floor => reserved.get(floor), decor,
    (floor, center, half, kind) => reserve(floor, center, half, kind));
  return { windows, furniture, decor };
}

/** Returns geometry errors if any placed object intersects another on the same floor. */
export function validateInteriorLayout(building, layout = building?.interiorLayout) {
  const errors = [];
  if (!layout) return Object.freeze({ valid: false, errors: Object.freeze(['building is missing an interior layout']) });
  const staticObstacles = [];
  const reserve = (floor, center, half, kind) => {
    if (Number.isFinite(center) && Number.isFinite(half) && half > 0) {
      staticObstacles.push({ floor, kind, interval: interval(center, half, kind) });
    }
  };
  for (const door of building.doors || []) reserve(door.floor, door.x,
    (door.width ?? BUILDING_DOOR_WIDTH) * 0.5 + 18, 'door');
  for (const chest of building.chestSlots || []) reserve(chest.floor, chest.x, 31, 'chest');
  if (building.singleStorey) {
    for (let index = 0; index < 3; index += 1) reserve(0, 58 + index * 185 + 53, 58, 'bunk');
    reserve(0, 38, 25, 'locker');
    reserve(0, 116, 29, 'fixed-window');
    reserve(0, building.w - 126, 29, 'fixed-window');
  } else {
    const links = building.stairLinks || [{ fromFloor: 0, toFloor: 1, fromX: (building.stairStart + building.stairEnd) * .5, toX: building.stairEnd }];
    for (const link of links) {
      reserve(link.fromFloor, (link.fromX + link.toX) * .5, 72, 'stairs');
      reserve(link.toFloor, link.toX, 28, 'stair-landing');
    }
    for (let floor = 0; floor < (building.floorYs?.length || 2); floor++) reserve(floor, building.ladderOffset, 34, 'ladder');
  }

  const placed = [];
  for (const [kind, entries] of [['window', layout.windows], ['furniture', layout.furniture], ['decor', layout.decor]]) {
    for (const entry of entries || []) {
      const width = kind === 'window' ? (entry.width ?? 58) : (entry.width ?? 60);
      if (!Number.isFinite(entry.center) || !Number.isFinite(width) || width <= 0 ||
          !insideRoom((building.rooms || []).find(room => room.floor === entry.floor && room.name === entry.room) ||
            (building.rooms || []).find(room => room.floor === entry.floor && entry.center >= room.x0 && entry.center <= room.x1) ||
            { x0: Infinity, x1: -Infinity }, entry.center, width * 0.5)) {
        errors.push(`${kind} anchor is outside its room`);
      }
      const current = interval(entry.center, width * 0.5, kind);
      for (const obstacle of staticObstacles) {
        const mountedLight = kind === 'decor' && isMountedLight(entry);
        if (mountedLight && ['bunk', 'locker', 'furniture'].includes(obstacle.kind)) continue;
        if (obstacle.floor === entry.floor && overlaps(current, obstacle.interval)) {
          errors.push(`${kind} overlaps ${obstacle.kind} on floor ${entry.floor}`);
        }
      }
      for (const previous of placed) {
        const mountedLight = kind === 'decor' && isMountedLight(entry);
        if (mountedLight && previous.kind === 'furniture') continue;
        if (previous.floor === entry.floor && overlaps(current, previous.interval)) {
          errors.push(`${kind} overlaps ${previous.kind} on floor ${entry.floor}`);
        }
      }
      placed.push({ floor: entry.floor, kind, interval: current });
    }
  }
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
}

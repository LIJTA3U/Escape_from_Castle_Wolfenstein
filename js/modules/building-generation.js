import { BUILDING_FLOOR_SPACING, getBuildingTopY, UPPER_STOREY_CLEARANCE } from './building-geometry.js';
/**
 * Deterministic building blueprints.
 * This module owns architectural geometry and safe local placement points only.
 * Garrison/item placement is owned by building-population.js; rewards and loot are separate systems.
 */

const ARCHETYPES = Object.freeze({
  0: Object.freeze({ key: 'barracks', name: 'Barracks', width: 860, singleStorey: false }),
  1: Object.freeze({ key: 'factory', name: 'Industrial block', width: 930, singleStorey: false }),
  2: Object.freeze({ key: 'checkpoint', name: 'Field post', width: 650, singleStorey: true }),
  3: Object.freeze({ key: 'gothic_chapel', name: 'Gothic chapel', width: 840, singleStorey: false }),
  4: Object.freeze({ key: 'command_crypt', name: 'Command crypt', width: 1040, singleStorey: false })
});

const BASE_ROOMS = Object.freeze([
  { name: '01', floor: 0, x0: 36, x1: 285 },
  { name: '02', floor: 0, x0: 295, x1: 565 },
  { name: '03', floor: 0, x0: 575, x1: 824 },
  { name: '04', floor: 1, x0: 36, x1: 405 },
  { name: '05', floor: 1, x0: 415, x1: 824 }
]);

function copyRooms(rooms) {
  return rooms.map(room => ({ ...room }));
}

function buildRooms(type, width) {
  if (type === 2) {
    return [
      { name: 'H1', floor: 0, x0: 30, x1: 220 },
      { name: 'H2', floor: 0, x0: 225, x1: 430 },
      { name: 'H3', floor: 0, x0: 435, x1: 620 }
    ];
  }
  if (type === 3) {
    return [
      { name: 'NAVE', floor: 0, x0: 34, x1: 255 },
      { name: 'SANCTUM', floor: 0, x0: 270, x1: 520 },
      { name: 'VESTRY', floor: 0, x0: 535, x1: width - 34 },
      { name: 'CHOIR LOFT', floor: 1, x0: 38, x1: 380 },
      { name: 'ORGAN GALLERY', floor: 1, x0: 395, x1: width - 38 }
    ];
  }
  if (type === 4) {
    return [
      { name: 'ARMOURY', floor: 0, x0: 38, x1: 315 },
      { name: 'WAR ROOM', floor: 0, x0: 330, x1: 680 },
      { name: 'ARCHIVE', floor: 0, x0: 695, x1: width - 38 },
      { name: 'COMMAND', floor: 1, x0: 38, x1: 470 },
      { name: 'CRYPT', floor: 1, x0: 485, x1: width - 38 }
    ];
  }
  return copyRooms(BASE_ROOMS).map(room => ({ ...room, x1: Math.min(room.x1, width - 36) }));
}

function buildDoors(type, width) {
  if (type === 2) {
    return [
      { x: 40, floor: 0, outer: true, open: false },
      { x: 326, floor: 0, open: false },
      { x: width - 32, floor: 0, outer: true, open: false }
    ];
  }
  if (type === 3) {
    return [
      { x: 32, floor: 0, outer: true, open: false },
      { x: 260, floor: 0, open: false },
      { x: 525, floor: 0, open: false },
      { x: 390, floor: 1, open: false },
      { x: width - 62, floor: 0, outer: true, open: false }
    ];
  }
  if (type === 4) {
    return [
      { x: 32, floor: 0, outer: true, open: false },
      { x: 320, floor: 0, open: false },
      { x: 685, floor: 0, open: false },
      { x: 472, floor: 1, open: false },
      { x: width - 66, floor: 0, outer: true, open: false }
    ];
  }
  return [
    { x: 32, floor: 0, outer: true, open: false },
    { x: 286, floor: 0, open: false },
    { x: 566, floor: 0, open: false },
    { x: 410, floor: 1, open: false },
    { x: width - 65, floor: 0, outer: true, open: false }
  ];
}

function decorFor(type) {
  if (type === 2) return ['wall_torch', 'painting', 'iron_grille'];
  if (type === 3) return ['stained_glass', 'stone_column', 'chandelier', 'tapestry', 'candelabra', 'gothic_arch', 'wall_torch'];
  if (type === 4) return ['stone_column', 'iron_grille', 'painting', 'tapestry', 'candelabra', 'wall_torch', 'gothic_arch'];
  if (type === 1) return ['iron_grille', 'wall_torch', 'painting'];
  return ['wall_torch', 'painting', 'tapestry', 'stone_column'];
}

/** Returns a blueprint for archetypes 0..4; unknown values safely map to barracks. */
export function createBuildingBlueprint(id, x, buildingType, ground, random = Math.random) {
  const type = Number.isInteger(buildingType) && ARCHETYPES[buildingType] ? buildingType : 0;
  const archetype = ARCHETYPES[type];
  const width = archetype.width;
  const singleStorey = archetype.singleStorey;
  const upperFloor = ground - BUILDING_FLOOR_SPACING;
  const stair = type === 3
    ? { offset: 244, start: 172, end: 316 }
    : type === 4
      ? { offset: 365, start: 286, end: 430 }
      : { offset: 164, start: 92, end: 236 };
  const ladderOffset = type === 3 ? width - 78 : type === 4 ? width - 92 : width - 82;
  const lowerDividers = type === 3 ? [260, 525] : type === 4 ? [320, 685] : [286, 566];
  const upperDividers = type === 3 ? [390] : type === 4 ? [472] : [type === 1 ? 470 : 410];

  // Chest and pickup anchors stay inside navigable room spans, away from doorways.
  const chestSlots = singleStorey
    ? [{ x: 470, floor: 0, room: 'H3' }]
    : type === 3
      ? [{ x: 430, floor: 1, room: 'ORGAN GALLERY' }]
      : type === 4
        ? [{ x: 585, floor: 1, room: 'CRYPT' }]
        : [{ x: type === 1 ? 745 : 690, floor: 1, room: '05' }];

  const roofGargoyleChance = singleStorey ? 0 : type === 3 ? 1 : 0.35 * 1.4;
  const roofGargoyles = !singleStorey && Number(random()) < roofGargoyleChance
    ? [{ x: 34, w: 54, h: 48 }, { x: width - 88, w: 54, h: 48 }] : [];

  return {
    id,
    x,
    w: width,
    floorYs: singleStorey ? [ground] : [ground, upperFloor],
    top: getBuildingTopY(ground, singleStorey ? 0 : 1),
    stairOffset: stair.offset,
    stairStart: stair.start,
    stairEnd: stair.end,
    ladderOffset,
    variant: type,
    buildingType: type,
    archetype: archetype.key,
    archetypeName: archetype.name,
    singleStorey,
    remaining: 0,
    rewarded: false,
    rooms: buildRooms(type, width),
    doors: buildDoors(type, width),
    // Gothic chapels always carry roof gargoyles; other multi-storey buildings use a 49% roll (+40% relative to the 35% baseline).
    roofGargoyleChance,
    roofGargoyles,
    lowerDividers,
    upperDividers,
    chestSlots,
    chests: chestSlots.map((slot, index) => ({ ...slot, id: `${id}-chest-${index}`, opened: false })),
    decor: decorFor(type),
    geometry: {
      outerWall: 28,
      upperFloorThickness: 12,
      stairWidth: stair.end - stair.start,
      ladderOffset,
      floorHeight: singleStorey ? null : BUILDING_FLOOR_SPACING,
      upperStoreyClearance: singleStorey ? null : UPPER_STOREY_CLEARANCE
    }
  };
}

export function chooseBuildingType(random = Math.random) {
  const value = Number(random());
  return Math.min(4, Math.max(0, Math.floor((Number.isFinite(value) ? value : 0) * 5)));
}

/** Useful for offline validation and safe placement assertions. */
export function isLocalPointInsideRoom(blueprint, x, floor, margin = 0) {
  return blueprint.rooms.some(room => room.floor === floor && x >= room.x0 + margin && x <= room.x1 - margin);
}

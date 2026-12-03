import { BUILDING_FLOOR_SPACING, BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH, getBuildingTopY, UPPER_STOREY_CLEARANCE } from './building-geometry.js';
import { createInteriorLayout, validateInteriorLayout } from './building-interior-layout.js';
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
  4: Object.freeze({ key: 'command_crypt', name: 'Command crypt', width: 1040, singleStorey: false }),
  5: Object.freeze({ key: 'radio_bunker', name: 'Radio relay bunker', width: 780, singleStorey: true }),
  6: Object.freeze({ key: 'black_sun_keep', name: 'Black Sun Keep', width: 1160, singleStorey: false, storeys: 3 }),
  7: Object.freeze({ key: 'iron_foundry', name: 'Iron Foundry', width: 900, singleStorey: true }),
  8: Object.freeze({ key: 'tesla_lab', name: 'Tesla Laboratory', width: 940, singleStorey: true }),
  9: Object.freeze({ key: 'iron_bastion', name: 'Iron Bastion', width: 1080, singleStorey: false, storeys: 2 })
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
  if (type === 9) return [
    { name: 'LOWER GUN HALL', floor: 0, x0: 34, x1: 340 },
    { name: 'ENGINE ROOM', floor: 0, x0: 354, x1: 720 },
    { name: 'ENTRY GALLERY', floor: 0, x0: 734, x1: width - 34 },
    { name: 'WATCH GALLERY', floor: 1, x0: 34, x1: 510 },
    { name: 'COMMAND WALK', floor: 1, x0: 524, x1: width - 34 }
  ];
  if (type === 7) return [
    { name: 'FURNACE BAY', floor: 0, x0: 30, x1: 286 },
    { name: 'ARMOURY', floor: 0, x0: 300, x1: 596 },
    { name: 'FREIGHT LOCKER', floor: 0, x0: 610, x1: width - 30 }
  ];
  if (type === 8) return [
    { name: 'COIL HALL', floor: 0, x0: 30, x1: 294 },
    { name: 'CONTROL GALLERY', floor: 0, x0: 308, x1: 620 },
    { name: 'CAPACITOR VAULT', floor: 0, x0: 634, x1: width - 30 }
  ];
  if (type === 6) return [
    { name: 'DUNGEON HALL', floor: 0, x0: 34, x1: 348 }, { name: 'RELIQUARY', floor: 0, x0: 362, x1: 744 }, { name: 'IRON CHAPEL', floor: 0, x0: 758, x1: width - 34 },
    { name: 'BLOOD GALLERY', floor: 1, x0: 34, x1: 365 }, { name: 'ORGAN LOFT', floor: 1, x0: 380, x1: 760 }, { name: 'GUARD WALK', floor: 1, x0: 775, x1: width - 34 },
    { name: 'BLACK SUN ARCHIVE', floor: 2, x0: 34, x1: 355 }, { name: 'THRONE CHAMBER', floor: 2, x0: 370, x1: 790 }, { name: 'BELL TOWER', floor: 2, x0: 805, x1: width - 34 }
  ];
  if (type === 2) {
    return [
      { name: 'H1', floor: 0, x0: 30, x1: 220 },
      { name: 'H2', floor: 0, x0: 225, x1: 430 },
      { name: 'H3', floor: 0, x0: 435, x1: 620 }
    ];
  }
  if (type === 5) {
    return [
      { name: 'RADAR BAY', floor: 0, x0: 30, x1: 238 },
      { name: 'CONTROL ROOM', floor: 0, x0: 244, x1: 505 },
      { name: 'POWER CELL', floor: 0, x0: 512, x1: width - 28 }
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
  if (type === 9) return [
    { x: 52, floor: 0, outer: true, open: false }, { x: 344, floor: 0, open: false },
    { x: 726, floor: 0, open: false }, { x: 520, floor: 1, open: false },
    { x: width - 52, floor: 0, outer: true, open: false }
  ];
  if (type === 7) return [
    { x: 92, floor: 0, outer: true, open: false }, { x: 294, floor: 0, open: false },
    { x: 604, floor: 0, open: false }, { x: width - 88, floor: 0, outer: true, open: false }
  ];
  if (type === 8) return [
    { x: 92, floor: 0, outer: true, open: false }, { x: 301, floor: 0, open: false },
    { x: 627, floor: 0, open: false }, { x: width - 88, floor: 0, outer: true, open: false }
  ];
  if (type === 6) return [
    { x: 47, floor: 0, outer: true, open: false }, { x: 356, floor: 0, open: false }, { x: 752, floor: 0, open: false },
    { x: 370, floor: 1, open: false }, { x: 770, floor: 1, open: false },
    { x: 365, floor: 2, open: false }, { x: 797, floor: 2, open: false },
    { x: width - 47, floor: 0, outer: true, open: false }
  ];
  if (type === 2) return [
    { x: 92, floor: 0, outer: true, open: false }, { x: 326, floor: 0, open: false },
    { x: width - 88, floor: 0, outer: true, open: false }
  ];
  if (type === 5) return [
    { x: 92, floor: 0, outer: true, open: false }, { x: 345, floor: 0, open: false },
    { x: width - 88, floor: 0, outer: true, open: false }
  ];
  if (type === 3) return [
    { x: 52, floor: 0, outer: true, open: false }, { x: 260, floor: 0, open: false },
    { x: 525, floor: 0, open: false }, { x: 390, floor: 1, open: false },
    { x: width - 82, floor: 0, outer: true, open: false }
  ];
  if (type === 4) return [
    { x: 52, floor: 0, outer: true, open: false }, { x: 320, floor: 0, open: false },
    { x: 685, floor: 0, open: false }, { x: 472, floor: 1, open: false },
    { x: width - 86, floor: 0, outer: true, open: false }
  ];
  return [
    { x: 52, floor: 0, outer: true, open: false }, { x: 286, floor: 0, open: false },
    { x: 566, floor: 0, open: false }, { x: 410, floor: 1, open: false },
    { x: width - 83, floor: 0, outer: true, open: false }
  ];
}

function decorFor(type) {
  if (type === 9) return ['iron_grille', 'stone_column', 'signal_lamp', 'steel_cabinet', 'wall_torch', 'tapestry', 'painting'];
  if (type === 2) return ['wall_torch', 'painting', 'iron_grille'];
  if (type === 5) return ['signal_lamp', 'radar_console', 'field_radio', 'steel_cabinet', 'cable_tray', 'wall_torch'];
  if (type === 7) return ['signal_lamp', 'steel_cabinet', 'cable_tray', 'iron_grille', 'wall_torch', 'painting'];
  if (type === 8) return ['signal_lamp', 'radar_console', 'cable_tray', 'steel_cabinet', 'iron_grille', 'wall_torch'];
  if (type === 3) return ['gothic_organ', 'strasser_portrait', 'ornate_mirror', 'stained_glass', 'stone_column', 'chandelier', 'tapestry', 'candelabra', 'gothic_arch', 'wall_torch'];
  if (type === 4) return ['gothic_organ', 'strasser_portrait', 'ornate_mirror', 'stone_column', 'iron_grille', 'painting', 'tapestry', 'candelabra', 'wall_torch', 'gothic_arch'];
  if (type === 6) return ['black_sun_reliquary', 'gothic_organ', 'strasser_portrait', 'ornate_mirror', 'stone_column', 'gothic_arch', 'wall_torch', 'chandelier', 'tapestry'];
  if (type === 1) return ['iron_grille', 'wall_torch', 'painting'];
  return ['wall_torch', 'painting', 'tapestry', 'stone_column'];
}

/** Returns a blueprint for the supported building archetypes 0..9; unknown values safely map to barracks. */
export function createBuildingBlueprint(id, x, buildingType, ground, random = Math.random) {
  const type = Number.isInteger(buildingType) && ARCHETYPES[buildingType] ? buildingType : 0;
  const archetype = ARCHETYPES[type];
  const width = archetype.width;
  const singleStorey = archetype.singleStorey;
  const storeys = archetype.storeys || (singleStorey ? 1 : 2);
  const floorYs = Array.from({ length: storeys }, (_, index) => ground - BUILDING_FLOOR_SPACING * index);
  const upperFloor = floorYs[1] ?? ground - BUILDING_FLOOR_SPACING;
  const stair = type === 9 ? { offset: 530, start: 450, end: 600 } : type === 6 ? { offset: 530, start: 440, end: 584 } : type === 3
    ? { offset: 152, start: 80, end: 224 }
    : type === 4
      ? { offset: 212, start: 140, end: 284 }
      : { offset: 164, start: 92, end: 236 };
  // Keep the service ladder in its own wall bay, clear of the outer exit door.
  const ladderOffset = type === 9 ? width - 120 : type === 6 ? width - 118 : type === 3 ? width - 158 : type === 4 ? width - 172 : type === 2 || type === 5 ? width - 164 : width - 158;
  const stairLinks = singleStorey ? [] : type === 9
    ? [{ fromFloor: 0, toFloor: 1, fromX: stair.start, toX: stair.end }]
    : type === 6
    ? [
      { fromFloor: 0, toFloor: 1, fromX: stair.start, toX: stair.end },
      { fromFloor: 1, toFloor: 2, fromX: 580, toX: 724 }
    ]
    : [{ fromFloor: 0, toFloor: 1, fromX: stair.start, toX: stair.end }];
  const lowerDividers = type === 9 ? [344, 726] : type === 3 ? [260, 525] : type === 4 ? [320, 685] : type === 7 ? [294, 604] : type === 8 ? [301, 627] : [286, 566];
  const upperDividers = type === 9 ? [520] : type === 3 ? [390] : type === 4 ? [472] : [type === 1 ? 470 : 410];

  // Chest and pickup anchors stay inside navigable room spans, away from doorways.
  const chestSlots = type === 9 ? [{ x: 820, floor: 1, room: 'COMMAND WALK' }] : type === 6 ? [{ x: 575, floor: 2, room: 'THRONE CHAMBER' }] : singleStorey
    ? [{ x: type === 8 ? 655 : type === 7 ? 755 : type === 5 ? 625 : 470, floor: 0, room: type === 8 ? 'CAPACITOR VAULT' : type === 7 ? 'FREIGHT LOCKER' : type === 5 ? 'POWER CELL' : 'H3' }]
    : type === 3
      ? [{ x: 430, floor: 1, room: 'ORGAN GALLERY' }]
      : type === 4
        ? [{ x: 585, floor: 1, room: 'CRYPT' }]
        : [{ x: type === 1 ? 745 : 690, floor: 1, room: '05' }];

  const roofGargoyleChance = singleStorey ? 0 : type === 3 ? 1 : 0.35 * 1.4;
  const gargoyleRoll = Number(random());
  const roofGargoyles = !singleStorey && gargoyleRoll < roofGargoyleChance
    ? [{ x: 34, w: 54, h: 48 }, { x: width - 88, w: 54, h: 48 }] : [];
  // The three-storey Black Sun Keep can also carry stone guardians on both
  // outer corners of its third-storey façade, rather than only on the roof.
  const thirdFloorGargoyles = type === 6 && gargoyleRoll < 0.58
    ? [{ x: 8, w: 54, h: 48, floor: 2, side: 'left' },
       { x: width - 62, w: 54, h: 48, floor: 2, side: 'right' }] : [];

  const blueprint = {
    id,
    x,
    w: width,
    floorYs,
    storeys,
    top: getBuildingTopY(ground, singleStorey ? 0 : storeys - 1),
    stairLinks,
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
    doors: buildDoors(type, width).map(door => {
      const floorY = floorYs[door.floor] ?? ground;
      const clearHeight = floorY - (getBuildingTopY(ground, storeys - 1) + 42);
      // Outer portals must cut through the actual masonry wall. Earlier anchor
      // values (x≈52..92) placed doors deep inside the building shell, so the
      // player could see the exit but never reach a usable portal.
      // Keep the portal just inside the outer masonry: it overlaps the wall's
      // inner edge while remaining ahead of an approaching player. A center at
      // 14px was too far behind a player spawned beside the façade.
      const outerPortalInset = 52;
      const doorX = door.outer ? (door.x < width * .5 ? outerPortalInset : width - outerPortalInset) : door.x;
      return { ...door, x: doorX, width: BUILDING_DOOR_WIDTH,
        // Keep upper-storey lintels below the roof slab instead of burying the
        // top of a full-height door in masonry/roof geometry.
        height: Math.min(BUILDING_DOOR_HEIGHT, Math.max(96, clearHeight)) };
    }),
    // Gothic chapels always carry roof gargoyles; other multi-storey buildings use a 49% roll (+40% relative to the 35% baseline).
    roofGargoyleChance,
    roofGargoyles,
    thirdFloorGargoyles,
    lowerDividers: type === 6 ? [356, 752] : lowerDividers,
    upperDividers: type === 6 ? [370, 770] : upperDividers,
    chestSlots,
    chests: chestSlots.map((slot, index) => ({ ...slot, id: `${id}-chest-${index}`, opened: false })),
    decor: decorFor(type),
    geometry: {
      outerWall: 28,
      upperFloorThickness: 12,
      stairWidth: stair.end - stair.start,
      ladderOffset,
      floorHeight: singleStorey ? null : BUILDING_FLOOR_SPACING,
      storeys,
      upperStoreyClearance: singleStorey ? null : UPPER_STOREY_CLEARANCE
    }
  };

  blueprint.interiorLayout = createInteriorLayout(blueprint);
  // Exterior glass belongs to the narrow vertical end-walls highlighted on
  // the façade, not to the decorative room-interior window coordinates.
  const outerWall = blueprint.geometry?.outerWall ?? 28;
  blueprint.exteriorWindowAnchors = blueprint.floorYs.flatMap((_floorY, floor) => {
    // Street-facing windows are upper-floor escape routes only. Single-storey
    // buildings and ground-floor facades keep their masonry intact.
    if (floor === 0) return [];
    return ['left', 'right'].map((side, index) => {
      // Keep façade panes inside the 28px end-wall, well outside the 48px
      // entrance/exit portals (centred 52px from either edge). The extra
      // 2px pane-frame overdraw still leaves at least 7px of visible masonry.
      const center = side === 'left' ? 8 : blueprint.w - 8;
      const paneWidth = Math.min(12, outerWall - 8);
      const frameRight = center + paneWidth * .5 + 2;
      const door = (blueprint.doors || []).find(item => item.outer && item.floor === floor &&
        (side === 'left' ? item.x < blueprint.w * .5 : item.x >= blueprint.w * .5) &&
        Math.max(0, Math.max(center - paneWidth * .5 - 2 - (item.x + (item.width ?? BUILDING_DOOR_WIDTH) * .5 + 5),
          item.x - (item.width ?? BUILDING_DOOR_WIDTH) * .5 - 5 - frameRight)) < 4);
      if (door) return null;
      return { floor, side, center, width: paneWidth, height: 108, index };
    }).filter(Boolean);
  });

  const validation = validateBuildingBlueprint(blueprint);
  if (!validation.valid) {
    throw new RangeError(`Invalid building blueprint ${String(id)}: ${validation.errors.join('; ')}`);
  }
  return blueprint;
}

export function chooseBuildingType(random = Math.random) {
  const value = Number(random());
  return Math.min(9, Math.max(0, Math.floor((Number.isFinite(value) ? value : 0) * 10)));
}

/** Useful for offline validation and safe placement assertions. */
export function isLocalPointInsideRoom(blueprint, x, floor, margin = 0) {
  return Array.isArray(blueprint?.rooms) && blueprint.rooms.some(room => room.floor === floor && x >= room.x0 + margin && x <= room.x1 - margin);
}

/** Validate the shared geometry contract before a generated building enters the world. */
export function validateBuildingBlueprint(blueprint) {
  const errors = [];
  if (!blueprint || typeof blueprint !== 'object') {
    return Object.freeze({ valid: false, errors: Object.freeze(['blueprint must be an object']) });
  }
  const finite = value => Number.isFinite(value);
  const near = (a, b) => finite(a) && Math.abs(a - b) < 1e-7;
  const { w, x, top, floorYs, geometry } = blueprint;
  const floorCount = Array.isArray(floorYs) ? floorYs.length : 0;
  const validFloor = floor => Number.isInteger(floor) && floor >= 0 && floor < floorCount;

  if (!finite(x) || !finite(w) || w <= 0 || !finite(top)) errors.push('building bounds must be finite and positive');
  const expectedStoreys = blueprint.storeys || (blueprint.singleStorey ? 1 : 2);
  if (!Array.isArray(floorYs) || floorYs.length !== expectedStoreys || floorYs.some(value => !finite(value))) {
    errors.push('floor list does not match the storey count');
  }
  if (!geometry || !finite(geometry.outerWall) || geometry.outerWall <= 0 ||
      !finite(geometry.upperFloorThickness) || geometry.upperFloorThickness <= 0) {
    errors.push('wall and floor slab geometry must be positive');
  }

  if (!blueprint.singleStorey && Array.isArray(floorYs) && floorYs.length >= 2) {
    for (let floor = 1; floor < floorYs.length; floor++) {
      if (!near(floorYs[floor], floorYs[floor - 1] - BUILDING_FLOOR_SPACING)) errors.push(`floor ${floor + 1} does not use shared floor spacing`);
    }
    if (!near(top, getBuildingTopY(floorYs[0], floorYs.length - 1))) errors.push('roof height does not preserve upper-floor clearance');
    if (!near(geometry?.floorHeight, BUILDING_FLOOR_SPACING)) errors.push('geometry floor height is inconsistent');
    if (!near(geometry?.upperStoreyClearance, UPPER_STOREY_CLEARANCE)) errors.push('upper-storey clearance is inconsistent');
    for (const key of ['stairStart', 'stairEnd', 'stairOffset', 'ladderOffset']) {
      if (!finite(blueprint[key]) || blueprint[key] < 0 || blueprint[key] > w) errors.push(`${key} is outside the building`);
    }
    if (!(blueprint.stairStart < blueprint.stairEnd)) errors.push('stair span is inverted');
    const stairLinks = blueprint.stairLinks || [];
    if (stairLinks.length !== floorYs.length - 1) errors.push('stair links must connect every adjacent storey');
    for (const link of stairLinks) {
      if (!validFloor(link.fromFloor) || !validFloor(link.toFloor) ||
          Math.abs(link.toFloor - link.fromFloor) !== 1 ||
          !finite(link.fromX) || !finite(link.toX) ||
          link.fromX < 0 || link.fromX > w || link.toX < 0 || link.toX > w) {
        errors.push('stair link has invalid floors or local coordinates');
      }
    }
  } else if (blueprint.singleStorey && (geometry?.floorHeight !== null || geometry?.upperStoreyClearance !== null)) {
    errors.push('single-storey building must not expose upper-floor geometry');
  }

  for (const room of blueprint.rooms || []) {
    if (!validFloor(room.floor) || !finite(room.x0) || !finite(room.x1) || room.x0 < 0 || room.x1 > w || room.x1 <= room.x0) {
      errors.push(`room ${room.name ?? '?'} has invalid bounds or floor`);
    }
  }
  for (const door of blueprint.doors || []) {
    if (!validFloor(door.floor) || !finite(door.x) || door.x < 0 || door.x > w) errors.push('door has invalid position or floor');
    if (door.outer && door.floor !== 0) errors.push('outer exit doors must connect to the ground floor');
  }
  for (const chest of blueprint.chestSlots || []) {
    if (!validFloor(chest.floor) || !isLocalPointInsideRoom(blueprint, chest.x, chest.floor, 0)) {
      errors.push('chest anchor is outside a room or on a missing floor');
    }
  }
  const interiorValidation = validateInteriorLayout(blueprint, blueprint.interiorLayout);
  if (!interiorValidation.valid) errors.push(...interiorValidation.errors.map(error => `interior layout: ${error}`));

  for (const gargoyle of blueprint.roofGargoyles || []) {
    if (![gargoyle.x, gargoyle.w, gargoyle.h].every(finite) || gargoyle.x < 0 || gargoyle.w <= 0 || gargoyle.x + gargoyle.w > w || gargoyle.h <= 0) {
      errors.push('roof decoration is outside the building');
    }
  }
  for (const gargoyle of blueprint.thirdFloorGargoyles || []) {
    if (![gargoyle.x, gargoyle.w, gargoyle.h, gargoyle.floor].every(finite) || gargoyle.floor !== 2 ||
        !finite(floorYs?.[gargoyle.floor]) || gargoyle.x < 0 || gargoyle.w <= 0 || gargoyle.x + gargoyle.w > w || gargoyle.h <= 0) {
      errors.push('third-floor gargoyle is outside its storey');
    }
  }

  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
}

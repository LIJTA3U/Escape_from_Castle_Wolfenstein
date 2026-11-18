/** Shared vertical geometry for multi-storey buildings and doors. */
export const BUILDING_DOOR_HEIGHT = 102 * 1.5;
export const BUILDING_DOOR_WIDTH = 48;
export const BUILDING_FLOOR_SPACING = 145 * 1.15 * 1.15;
// Keep a full, traversable room above the upper slab instead of moving only the slab.
export const UPPER_STOREY_CLEARANCE = 160;

export function getBuildingFloorY(groundY, floorIndex) {
  return floorIndex === 1 ? groundY - BUILDING_FLOOR_SPACING : groundY;
}

export function getBuildingTopY(groundY, floorIndex = 1, clearance = UPPER_STOREY_CLEARANCE) {
  if (floorIndex !== 1) return groundY - 205;
  return getBuildingFloorY(groundY, 1) - clearance;
}

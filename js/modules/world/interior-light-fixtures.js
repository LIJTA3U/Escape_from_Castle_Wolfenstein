export const INTERIOR_LIGHT_KINDS = Object.freeze([
  'wall_torch', 'wall_lamp', 'ceiling_lamp', 'industrial_lamp', 'signal_lamp', 'chandelier', 'candelabra'
]);
export const INTERIOR_LIGHT_KIND_SET = new Set(INTERIOR_LIGHT_KINDS);
export const INTERIOR_SWITCHABLE_LIGHT_KINDS = Object.freeze(['wall_lamp', 'ceiling_lamp', 'industrial_lamp', 'signal_lamp']);
export const INTERIOR_SWITCHABLE_LIGHT_KIND_SET = new Set(INTERIOR_SWITCHABLE_LIGHT_KINDS);

export const INTERIOR_LIGHT_PROFILES = Object.freeze({
  wall_torch: Object.freeze({ radius: 150, power: 58, color: [255, 157, 72] }),
  wall_lamp: Object.freeze({ radius: 190, power: 72, color: [255, 214, 154] }),
  ceiling_lamp: Object.freeze({ radius: 230, power: 84, color: [255, 226, 184] }),
  industrial_lamp: Object.freeze({ radius: 205, power: 92, color: [190, 220, 226] }),
  signal_lamp: Object.freeze({ radius: 185, power: 78, color: [120, 214, 224] }),
  chandelier: Object.freeze({ radius: 245, power: 82, color: [255, 208, 146] }),
  candelabra: Object.freeze({ radius: 170, power: 68, color: [255, 181, 104] }),
});

/** Compute the same fixture anchor used by interior decor rendering/collision. */
export function getInteriorLightWorldPosition(building, fixture, ground = 590) {
  if (!building || !fixture || !INTERIOR_LIGHT_KIND_SET.has(fixture.kind)) return null;
  const floorIndex = Math.max(0, Math.min((building.floorYs?.length || 1) - 1,
    Math.floor(Number(fixture.floor) || 0)));
  const floorY = building.floorYs?.[floorIndex] ?? ground;
  const nextFloor = building.floorYs?.[floorIndex + 1];
  const ceilingY = nextFloor != null ? nextFloor + 17 : (Number(building.top) || floorY - 160) + 20;
  const safeTop = ceilingY + 48;
  const safeBottom = floorY - 12;
  const height = Math.max(1, safeBottom - safeTop);
  const decorScaleY = Math.min(1, Math.max(.5, (height - 8) / 108));
  const tightFloorOffset = height < 100 ? 20 * decorScaleY : 0;
  const decorBaseY = safeBottom - 4 - tightFloorOffset;
  const transformY = sourceY => decorBaseY + (sourceY - floorY) * decorScaleY;
  const wallY = Math.max(nextFloor != null ? nextFloor + 68 : (Number(building.top) || floorY - 160) + 80,
    safeTop + 30);
  let sourceY;
  switch (fixture.kind) {
    case 'candelabra': sourceY = floorY - 44; break;
    case 'chandelier': sourceY = Math.max(ceilingY + 58, safeTop + 50); break;
    case 'ceiling_lamp': sourceY = Math.max(ceilingY + 42, safeTop + 30); break;
    case 'industrial_lamp': sourceY = Math.max(ceilingY + 52, safeTop + 40); break;
    case 'signal_lamp': sourceY = wallY + 22; break;
    case 'wall_torch': sourceY = wallY + 8; break;
    default: sourceY = wallY + 20; break;
  }
  return Object.freeze({
    x: building.x + fixture.center,
    y: transformY(sourceY),
    floorY,
    floorIndex,
    buildingId: building.id ?? null,
  });
}


const INTERIOR_LIGHT_BREAK_EFFECTS = Object.freeze({
  wall_torch: 'wallTorchExtinguish', wall_lamp: 'wallLampShatter',
  ceiling_lamp: 'ceilingLampShatter', industrial_lamp: 'industrialLampShort',
  signal_lamp: 'signalLampBurst', chandelier: 'chandelierCrash', candelabra: 'candelabraExtinguish'
});

export function createInteriorLightBreakEffect(fixture, x, y) {
  const fixtureKind = fixture?.kind || 'wall_lamp';
  return { kind: INTERIOR_LIGHT_BREAK_EFFECTS[fixtureKind] || 'wallLampShatter', fixtureKind,
    x, y, life: .82, max: .82, radius: fixtureKind === 'chandelier' ? 54 : 32,
    seed: Math.round((Number(x) || 0) * 13 + (Number(y) || 0) * 7) };
}

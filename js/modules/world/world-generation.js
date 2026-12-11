/** Shared declarative dimensions for world obstacles; encounter policies live in environment-spawn.js. */
export const WORLD_OBSTACLE_DIMENSIONS = Object.freeze({
  barrel: [37, 52], debris: [64, 34], jump_barrier: [76, 62], low_stone_barricade: [96, 36], shell_crater: [112, 32], barbed: [86, 43], mine: [44, 24],
  electric: [40, 116], concrete: [68, 104], flame: [58, 92], overhang: [100, 64],
  pillar: [48, 174], caltrops: [72, 22], searchlight: [58, 196], searchlight_arc: [78, 218], stone_sentinel: [76, 164],
  signal_mast: [46, 210], halftrack: [132, 66], sandbag: [112, 42], bonus_platform: [138, 24], gothic_step: [146, 28], vertical_platform: [132, 24], fortress_lift: [156, 30], clockwork_lift: [148, 32],
  gothic_column: [58, 184], reliquary_arch: [126, 172], mg42_nest: [158, 84]
});

export const VERTICAL_COVER_TYPES = Object.freeze(['gothic_column', 'reliquary_arch']);

/** Convert tall decorative stone set-pieces into tactical cover, not jump obstacles. */
export function createVerticalCover(type, x, dimensions, phase = 0) {
  if (!VERTICAL_COVER_TYPES.includes(type) || !Array.isArray(dimensions) || dimensions.length < 2) return null;
  const [w, h] = dimensions;
  if (![x, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  return { x, y: 0, w, h, type, phase, high: true, material: 'stone', hp: 18, maxHp: 18, blocksActors: true, blocksProjectiles: true, blocksSight: true, kind: 'vertical-stone-cover' };
}

export function getObstacleDimensions(type) {
  const dimensions = WORLD_OBSTACLE_DIMENSIONS[type];
  return dimensions ? [...dimensions] : null;
}

import { resolveSurfaceMaterial } from './surface-materials.js';

const CONDUCTIVE_FIXTURE_TYPES = new Set([
  'tesla_generator', 'searchlight', 'searchlight_arc', 'spotlight', 'projector',
  'signal_mast', 'halftrack', 'radio_control_center', 'cable_tray', 'steel_cabinet',
  'iron_grille', 'field_emplacement'
]);
function centerOf(item, fallbackFloor = 590) {
  const floorY = Number.isFinite(item.floorY) ? item.floorY
    : Number.isFinite(item.platformY) ? item.platformY
      : Number.isFinite(item.y) ? item.y : fallbackFloor;
  return { x: item.x + (item.w || 0) * .5, y: floorY - (item.h || 0) * .5, floorY };
}
function isConductive(item) {
  if (!item || item.dead || item.insulated || item.electricallyIsolated) return false;
  if (item.conductive === false || item.electricallyConductive === false) return false;
  if (item.conductive === true || item.electricallyConductive === true) return true;
  return CONDUCTIVE_FIXTURE_TYPES.has(item.type) ||
    resolveSurfaceMaterial(item.material || item.surface || item.type || 'stone').conductive;
}

/**
 * A small local graph of electrically continuous surfaces. A connection is
 * permitted only when nodes share a storey/building and are physically close;
 * solid non-conductive barriers therefore cannot be skipped by arbitrary arcs.
 */
export function createConductiveNetwork(game, { maxLinkDistance = 154 } = {}) {
  const nodes = [...(game?.obstacles || []), ...(game?.covers || [])]
    .filter(isConductive)
    .map((item, index) => {
      const point = centerOf(item, game?.ground ?? 590);
      return { id: index, item, ...point, floorY: point.floorY,
        floorIndex: Number.isFinite(item.floorIndex) ? item.floorIndex : null,
        buildingId: item.buildingId ?? null,
        material: item.conductive || item.electricallyConductive || CONDUCTIVE_FIXTURE_TYPES.has(item.type)
          ? (item.material ? resolveSurfaceMaterial(item.material).id : 'metal')
          : resolveSurfaceMaterial(item.material || item.surface || item.type).id };
    });
  const adjacency = new Map(nodes.map(node => [node.id, []]));
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i], b = nodes[j];
      if (a.buildingId !== b.buildingId) continue;
      if (a.floorIndex != null && b.floorIndex != null && a.floorIndex !== b.floorIndex) continue;
      if (Math.abs(a.floorY - b.floorY) > 46) continue;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance > maxLinkDistance) continue;
      adjacency.get(a.id).push(b.id);
      adjacency.get(b.id).push(a.id);
    }
  }

  function nearest(point, maxDistance, context = {}) {
    return nodes.filter(node => {
      if (context.buildingId !== undefined && node.buildingId !== context.buildingId) return false;
      if (context.floorIndex != null && node.floorIndex != null && node.floorIndex !== context.floorIndex) return false;
      if (Number.isFinite(context.floorY) && Math.abs(node.floorY - context.floorY) > 46) return false;
      return Math.hypot(node.x - point.x, node.y - point.y) <= maxDistance;
    }).sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
  }

  function findPath(from, to, { fromContext = {}, toContext = {}, endpointRange = 112 } = {}) {
    if (!from || !to) return null;
    if (fromContext.buildingId !== undefined && toContext.buildingId !== undefined &&
        fromContext.buildingId !== toContext.buildingId) return null;
    if (Number.isFinite(fromContext.floorY) && Number.isFinite(toContext.floorY) &&
        Math.abs(fromContext.floorY - toContext.floorY) > 46) return null;
    if (fromContext.floorIndex != null && toContext.floorIndex != null &&
        fromContext.floorIndex !== toContext.floorIndex) return null;
    const starts = nearest(from, endpointRange, fromContext);
    const goals = new Set(nearest(to, endpointRange, toContext).map(node => node.id));
    if (!starts.length || !goals.size) return null;
    const queue = starts.map(node => node.id), previous = new Map(starts.map(node => [node.id, null]));
    let target = null;
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const id = queue[cursor];
      if (goals.has(id)) { target = id; break; }
      for (const next of adjacency.get(id) || []) {
        if (previous.has(next)) continue;
        previous.set(next, id); queue.push(next);
      }
    }
    if (target == null) return null;
    const path = [];
    for (let id = target; id != null; id = previous.get(id)) path.push(nodes[id]);
    return path.reverse();
  }
  return Object.freeze({ nodes, findPath, hasPath: (...args) => !!findPath(...args) });
}

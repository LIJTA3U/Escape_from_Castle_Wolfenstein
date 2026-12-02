import { BUILDING_EDGE_MARGIN, BUILDING_DOOR_WIDTH } from '../world/building-geometry.js';
import { interpolateStairFlight } from '../world/stair-geometry.js';
import { getEnemyMovementScale } from './enemy-status-system.js';
/** Room-aware patrol, investigation, doors and inter-floor enemy navigation. */
const INVESTIGATORS = new Set([0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13]);
const DOG_ATTACK_STATES = new Set(['windup', 'leap', 'latched', 'recover', 'obstacle-hop']);
const BUILDING_GRAPH_CACHE = new WeakMap();

export function advanceEnemyInvestigation(enemy, { dt, sameLevel, visible, playerX }) {
  if (!(enemy.investigateTimer > 0)) return;
  enemy.investigateTimer = Math.max(0, enemy.investigateTimer - dt);
  const targetX = enemy.investigateX ?? playerX;
  if (!enemy.buildingId && INVESTIGATORS.has(enemy.type) && sameLevel && !visible && Number.isFinite(targetX)) {
    const center = enemy.x + (enemy.w || 0) * 0.5;
    const delta = targetX - center;
    if (Math.abs(delta) > 34 && (enemy.stun || 0) <= 0) {
      const pace = (enemy.type === 3 ? 84 : enemy.type === 4 ? 56 : enemy.type === 8 ? 84 : enemy.type === 12 ? 48 : 70) * getEnemyMovementScale(enemy);
      const step = Math.min(pace * dt, Math.abs(delta) - 34);
      enemy.x += Math.sign(delta) * step;
      enemy.facingPlayer = delta < 0;
      if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(delta) || enemy.guardLookDir;
      enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.type === 3 ? 10 : enemy.type === 4 ? 6.67 : enemy.type === 8 ? 10 : 8.5);
      enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 5);
    } else {
      enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
    }
  }
  if (enemy.investigateTimer <= 0 && !visible && INVESTIGATORS.has(enemy.type)) {
    enemy.alerted = false;
    enemy.awarenessState = 'patrol';
    enemy.suspicionTime = 0;
    enemy.investigateX = null;
    enemy.lastKnownPlayer = null;
  }
}

export function advanceEnemyNavigation(enemy, {
  dt, sameLevel, visible, playerX, holdFirePosition = false
} = {}) {
  // While the flank planner owns a finite cover maneuver, generic pursuit and
  // investigation must not keep steering into the same solid object.
  if (holdFirePosition) {
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 4);
    return;
  }
  if (enemy?.flankPlan?.active || enemy?.flankHoldCover) {
    enemy.walkBlend = enemy.flankPlan?.phase === 'approach' ? (enemy.walkBlend || 0) : 0;
    return;
  }
  advanceEnemyInvestigation(enemy, { dt, sameLevel, visible, playerX });
  const investigatingLastKnownPosition = enemy.investigateTimer > 0 && !visible &&
    Number.isFinite(enemy.investigateX);
  // Actors inside a building use its room/door graph below; a horizontal chase
  // here would push them through masonry before the route planner can intervene.
  if (enemy.buildingId) {
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 2);
    return;
  }
  if (!investigatingLastKnownPosition && INVESTIGATORS.has(enemy.type) && enemy.alerted && (enemy.stun || 0) <= 0 && sameLevel &&
      Math.abs(playerX - (enemy.x + enemy.w * 0.5)) > 72) {
    const dx = (enemy.x + enemy.w * 0.5) - playerX;
    const pace = (enemy.type === 3 ? 84 : enemy.type === 4 ? 56
      : enemy.type === 12 ? 48 : enemy.type === 8 ? 84 : enemy.type === 1 ? 78 : 70) * getEnemyMovementScale(enemy);
    enemy.x -= Math.sign(dx) * pace * dt;
    if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(playerX - (enemy.x + enemy.w * .5)) || enemy.guardLookDir;
    enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.type === 3 || enemy.type === 8 ? 10 : enemy.type === 4 ? 6.67 : 8.5);
    enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 5);
    enemy.facingPlayer = dx > 0;
  } else if (INVESTIGATORS.has(enemy.type)) {
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
    enemy.runPhase = (enemy.runPhase || 0) + dt * 1.1;
  }
}

function nearestRoomIndex(rooms, x) {
  if (!rooms.length) return -1;
  let best = 0, distance = Infinity;
  for (let index = 0; index < rooms.length; index += 1) {
    const room = rooms[index];
    const d = x < room.x0 ? room.x0 - x : x > room.x1 ? x - room.x1 : 0;
    if (d < distance) { distance = d; best = index; }
  }
  return best;
}

function nodeId(floor, roomIndex) { return `${floor}:${roomIndex}`; }

/** Build a tiny deterministic graph from blueprint rooms, doorways and the stair run. */
export function createBuildingNavigationGraph(building, { rebuild = false } = {}) {
  if (!building || !Array.isArray(building.rooms)) return { nodes: [], edges: new Map() };
  if (!rebuild) {
    const cached = BUILDING_GRAPH_CACHE.get(building);
    if (cached) return cached;
  }
  const nodes = building.rooms.map((room, index) => ({
    id: nodeId(room.floor, index), roomIndex: index, floor: room.floor, room
  }));
  const edges = new Map(nodes.map(node => [node.id, []]));
  const connect = (from, to, edge) => {
    if (!from || !to || from.id === to.id) return;
    edges.get(from.id).push({ ...edge, to: to.id });
    edges.get(to.id).push({ ...edge, to: from.id, reverse: true });
  };

  for (const door of building.doors || []) {
    if (door.outer) continue;
    const floorRooms = nodes.filter(node => node.floor === door.floor);
    let left = null, right = null, leftGap = Infinity, rightGap = Infinity;
    for (const node of floorRooms) {
      if (node.room.x1 <= door.x + 18) {
        const gap = Math.max(0, door.x - node.room.x1);
        if (gap < leftGap) { leftGap = gap; left = node; }
      }
      if (node.room.x0 >= door.x - 18) {
        const gap = Math.max(0, node.room.x0 - door.x);
        if (gap < rightGap) { rightGap = gap; right = node; }
      }
    }
    if (left && right && leftGap <= 42 && rightGap <= 42) {
      connect(left, right, { kind: 'door', door, localX: door.x, floor: door.floor });
    }
  }

  // Exterior portals are explicit graph exits. Keep them virtual so the public
  // room-node count remains a count of actual rooms, not navigation boundaries.
  for (const door of building.doors || []) {
    if (!door.outer || door.floor !== 0) continue;
    const side = door.x < building.w * 0.5 ? 'left' : 'right';
    const floorRooms = nodes.filter(node => node.floor === door.floor);
    const room = floorRooms[nearestRoomIndex(floorRooms.map(node => node.room), door.x)];
    if (!room) continue;
    const exteriorId = `outside:${door.floor}:${side}`;
    if (!edges.has(exteriorId)) edges.set(exteriorId, []);
    const exterior = { id: exteriorId, floor: 0, exterior: true };
    const portalEdge = { kind: 'door', door, localX: door.x, floor: door.floor, outer: true, side };
    // A left-side outside node lies left of its room; a right-side node lies right.
    if (side === 'left') connect(exterior, room, portalEdge);
    else connect(room, exterior, portalEdge);
  }

  // Some single-storey interiors (checkpoint and relay bunker) are open halls:
  // their room records divide AI spawn zones, not sealed rooms. Link adjacent
  // spans directly when their gap is too small to contain a real doorway.
  for (const floor of new Set(nodes.map(node => node.floor))) {
    const floorNodes = nodes.filter(node => node.floor === floor).sort((a, b) => a.room.x0 - b.room.x0);
    for (let index = 0; index < floorNodes.length - 1; index += 1) {
      const left = floorNodes[index], right = floorNodes[index + 1];
      const gap = right.room.x0 - left.room.x1;
      const hasDoor = (building.doors || []).some(door => !door.outer && door.floor === floor
        && Math.abs(door.x - (left.room.x1 + right.room.x0) * 0.5) <= 54);
      if (gap >= 0 && gap <= 18 && !hasDoor) {
        connect(left, right, { kind: 'open', floor, localX: (left.room.x1 + right.room.x0) * 0.5 });
      }
    }
  }

  if (!building.singleStorey && building.floorYs?.length > 1) {
    const links = building.stairLinks?.length ? building.stairLinks : [{
      fromFloor: 0, toFloor: 1,
      fromX: building.stairStart ?? building.stairOffset ?? building.w * .5,
      toX: building.stairEnd ?? building.stairOffset ?? building.w * .5
    }];
    for (const link of links) {
      const fromRooms = nodes.filter(node => node.floor === link.fromFloor);
      const toRooms = nodes.filter(node => node.floor === link.toFloor);
      const from = fromRooms[nearestRoomIndex(fromRooms.map(node => node.room), link.fromX)];
      const to = toRooms[nearestRoomIndex(toRooms.map(node => node.room), link.toX)];
      connect(from, to, { kind: 'stairs', fromX: link.fromX, toX: link.toX,
        fromFloor: link.fromFloor, toFloor: link.toFloor });
    }
  }
  const graph = { nodes, edges };
  BUILDING_GRAPH_CACHE.set(building, graph);
  return graph;
}

/** Call after structural edits to rooms, doors or stair links; door.open is live. */
export function invalidateBuildingNavigationGraph(building) {
  if (building && typeof building === 'object') return BUILDING_GRAPH_CACHE.delete(building);
  return false;
}

function findPath(graph, startId, goalId, edgeAllowed = () => true) {
  if (startId === goalId) return [];
  if (!graph.edges.has(startId) || !graph.edges.has(goalId)) return null;
  const queue = [startId], previous = new Map([[startId, null]]), via = new Map();
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor];
    if (current === goalId) break;
    for (const edge of graph.edges.get(current) || []) {
      if (previous.has(edge.to) || !edgeAllowed(edge)) continue;
      previous.set(edge.to, current);
      via.set(edge.to, edge);
      queue.push(edge.to);
    }
  }
  if (!previous.has(goalId)) return null;
  const path = [];
  for (let cursor = goalId; cursor !== startId;) {
    const edge = via.get(cursor);
    path.push(edge);
    cursor = previous.get(cursor);
  }
  return path.reverse();
}

function updateStairTransition(enemy, building, dt, ground) {
  const transition = enemy.buildingNavTransition;
  if (!transition) return false;
  transition.time = Math.min(transition.duration, transition.time + dt);
  const progress = transition.time / transition.duration;
  const point = interpolateStairFlight(
    transition.fromX, transition.toX, transition.fromY, transition.toY, progress
  );
  enemy.x = building.x + point.x - enemy.w * .5;
  enemy.floorY = point.y;
  enemy.y = enemy.floorY;
  enemy.navFloor = progress < .5 ? transition.fromFloor : transition.toFloor;
  enemy.floorIndex = enemy.navFloor;
  if (progress >= 1) {
    enemy.x = building.x + transition.toX - enemy.w * .5;
    enemy.floorY = transition.toY;
    enemy.y = transition.toY;
    enemy.navFloor = transition.toFloor;
    enemy.floorIndex = transition.toFloor;
    enemy.buildingNavTransition = null;
    enemy.stairDescend = 0;
  }
  return true;
}

/**
 * Navigate alerted actors through rooms and floors. Door interactions are
 * explicit, and floor changes follow the actual stair run rather than teleporting.
 */
export function advanceEnemyBuildingNavigation(enemy, {
  dt, player, buildings, ground = 590, onDoorOpened = () => {}, playDoorSound = () => {},
  canExitBuilding = () => true,
  targetX: overrideTargetX = null, targetFloorY: overrideTargetY = null, holdFirePosition = false
} = {}) {
  if (!enemy?.buildingId || !player || !Array.isArray(buildings) || !Number.isFinite(dt) || dt < 0) return false;
  // A committed stair traversal is a non-interruptible movement state. Resolve
  // it before any hold-fire decision so LOS cannot freeze an actor mid-flight.
  const building = buildings.find(item => item.id === enemy.buildingId);
  if (!building) { enemy.buildingId = null; enemy.buildingNavTransition = null; return false; }
  if (updateStairTransition(enemy, building, dt, ground)) return true;
  if (holdFirePosition) {
    enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 4);
    return false;
  }
  // Mounted gun emplacements keep their assigned firing position inside a building.
  if (enemy.type === 5 || enemy.type === 6) return false;

  const dog = enemy.type === 7;
  const engaged = dog ? !!enemy.dogAlerted : !!enemy.alerted;
  if (!engaged || enemy.stun > 0 || (dog && DOG_ATTACK_STATES.has(enemy.dogState))) return false;

  const actorCenter = enemy.x + enemy.w * .5;
  const targetX = Number.isFinite(overrideTargetX) ? overrideTargetX : player.x + player.w * .5;
  const targetY = Number.isFinite(overrideTargetY) ? overrideTargetY : player.y;
  const floorYs = building.floorYs || [ground, ground - 145];
  const nearestFloor = y => floorYs.reduce((best, value, index) => Math.abs(value - y) < Math.abs(floorYs[best] - y) ? index : best, 0);
  const actorFloor = Number.isInteger(enemy.floorIndex) ? Math.max(0, Math.min(floorYs.length - 1, enemy.floorIndex)) : nearestFloor(enemy.floorY ?? ground);
  let targetFloor = Number.isFinite(overrideTargetY)
    ? nearestFloor(targetY)
    : Number.isInteger(player.floorIndex) ? Math.max(0, Math.min(floorYs.length - 1, player.floorIndex)) : nearestFloor(targetY);
  const targetLocalX = targetX - building.x;
  const outerDoors = (building.doors || []).filter(door => door.outer && door.floor === 0);
  const leftExit = outerDoors.find(door => door.x < building.w * 0.5);
  const rightExit = outerDoors.find(door => door.x >= building.w * 0.5);
  let outsideSide = null;
  if (leftExit && targetLocalX < leftExit.x) outsideSide = 'left';
  else if (rightExit && targetLocalX > rightExit.x) outsideSide = 'right';
  if (outsideSide) targetFloor = 0;
  // Once a dog reaches a closed portal, remember which side it belongs to.
  // Room selection is based on proximity and could otherwise switch to the
  // adjacent room while the dog stands in the doorway gap, bypassing the edge.
  if (dog && enemy.buildingNavBlockedDoor) {
    const blockedDoor = enemy.buildingNavBlockedDoor;
    const portalX = building.x + blockedDoor.x;
    const direction = enemy.buildingNavBlockedDirection || 1;
    const targetStillAcross = (targetX - portalX) * direction > 0;
    if (!blockedDoor.open && blockedDoor.floor === actorFloor && targetStillAcross) {
      enemy.doorOpenTimer = 0;
      enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
      return true;
    }
    enemy.buildingNavBlockedDoor = null;
    enemy.buildingNavBlockedDirection = 0;
  }
  const actorRooms = building.rooms.filter(room => room.floor === actorFloor);
  const targetRooms = building.rooms.filter(room => room.floor === targetFloor);
  if (!actorRooms.length || (!targetRooms.length && !outsideSide)) return false;
  const actorLocalX = actorCenter - building.x;
  const currentNode = actorRooms[nearestRoomIndex(actorRooms, actorLocalX)];
  const targetNode = outsideSide ? null : targetRooms[nearestRoomIndex(targetRooms, targetLocalX)];
  if (!currentNode || (!targetNode && !outsideSide)) return false;

  const currentId = nodeId(actorFloor, building.rooms.indexOf(currentNode));
  const targetId = outsideSide ? `outside:0:${outsideSide}`
    : nodeId(targetFloor, building.rooms.indexOf(targetNode));
  const graph = createBuildingNavigationGraph(building);
  // Dogs cannot open doors. Prefer a route made only from open portals when
  // one exists; otherwise keep the legacy stop-and-wait behaviour at a locked
  // doorway rather than clipping the door or switching room unexpectedly.
  const path = dog
    ? (findPath(graph, currentId, targetId, edge => edge.kind !== 'door' || edge.door?.open) ??
      findPath(graph, currentId, targetId))
    : findPath(graph, currentId, targetId);
  if (path === null) return false;

  const pace = (dog ? (enemy.dogState === 'investigate' ? 72 : 104)
    : enemy.type === 3 ? 92 : enemy.type === 4 ? 92 / 1.5
      : enemy.type === 8 ? 92 : enemy.type === 11 ? 60 : 78) * getEnemyMovementScale(enemy);
  const moveToward = (worldTarget, speed = pace) => {
    const delta = worldTarget - (enemy.x + enemy.w * .5);
    if (Math.abs(delta) <= 1) return true;
    const step = Math.min(Math.abs(delta), speed * dt);
    enemy.x += Math.sign(delta) * step;
    if (dog) enemy.facing = Math.sign(delta) || enemy.facing || -1;
    else {
      enemy.facingPlayer = delta < 0;
      if (enemy.guardLookDir != null) enemy.guardLookDir = Math.sign(delta) || enemy.guardLookDir;
    }
    const gaitRate = dog ? 8.5 : enemy.type === 3 || enemy.type === 8 ? 10 : enemy.type === 4 ? 6.67 : 7.5;
    enemy.runPhase = (enemy.runPhase || 0) + dt * gaitRate;
    enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 4);
    return Math.abs(delta) <= step + 1;
  };

  if (!path.length) {
    // Within one room the actor may pursue directly; all other motion must use a portal.
    if (Math.abs(targetX - (enemy.x + enemy.w * .5)) > 34) moveToward(targetX);
    return true;
  }

  const edge = path[0];
  if (edge.kind === 'open') {
    moveToward(targetX);
    return true;
  }
  if (edge.kind === 'door') {
    const portalX = building.x + edge.localX;
    const direction = edge.reverse ? -1 : 1;
    const center = enemy.x + enemy.w * .5;
    if (!edge.door.open) {
      // Dogs can approach a portal but do not operate handles. Humanoid enemies
      // open both interior and exterior doors after a short, readable interaction.
      if (dog) {
        // Keep the entire dog body clear of a closed portal. The former 25px
        // inner-door offset left a 70px-wide canine intersecting the door leaf.
        const doorClearance = (edge.door.width ?? BUILDING_DOOR_WIDTH) * .5 + enemy.w * .5 + 6;
        const approachDistance = Math.max(edge.outer ? 52 : 25, doorClearance);
        const approachX = portalX - direction * approachDistance;
        if (Math.abs(center - approachX) > 1) moveToward(approachX);
        else {
          enemy.buildingNavBlockedDoor = edge.door;
          enemy.buildingNavBlockedDirection = direction;
          enemy.doorOpenTimer = 0;
          enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
        }
        return true;
      }
      const approachDistance = edge.outer ? 52 : 25;
      const approachX = portalX - direction * approachDistance;
      if (Math.abs(center - portalX) > approachDistance + 1) {
        moveToward(approachX);
        enemy.doorOpenTimer = 0;
        return true;
      }
      enemy.doorOpenTimer = (enemy.doorOpenTimer || 0) + dt;
      if (enemy.doorOpenTimer >= .58) {
        edge.door.open = true;
        enemy.doorOpenTimer = 0;
        onDoorOpened(building, edge.door, enemy);
        playDoorSound();
      }
      return true;
    }

    enemy.doorOpenTimer = 0;
    if (edge.outer) {
      // Release the actor from its home-building clamp at the inner edge of the
      // portal. Normal world AI takes over on the following tick and walks it out.
      const buildingMargin = BUILDING_EDGE_MARGIN;
      const exitBoundaryCenter = direction < 0
        ? building.x + buildingMargin + enemy.w * .5
        : building.x + building.w - buildingMargin - enemy.w * .5;
      const reachedBoundary = direction < 0
        ? center <= exitBoundaryCenter + 1
        : center >= exitBoundaryCenter - 1;
      if (reachedBoundary) {
        // A queue serializes the garrison through this doorway. While waiting,
        // the actor remains at the threshold rather than spilling into a crowd.
        if (!canExitBuilding(enemy, building, edge.door, direction)) {
          enemy.doorOpenTimer = 0;
          enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
          return true;
        }
        enemy.buildingId = null;
        enemy.buildingNavExitSide = edge.side || (direction < 0 ? 'left' : 'right');
        enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 2);
        return true;
      }
      moveToward(exitBoundaryCenter);
      return true;
    }

    const exitClearance = dog
      ? Math.max(54, (edge.door.width ?? BUILDING_DOOR_WIDTH) * .5 + enemy.w * .5 + 4)
      : 54;
    const exitX = portalX + direction * exitClearance;
    if (Math.abs(center - portalX) > exitClearance) moveToward(exitX);
    else moveToward(exitX);
    return true;
  }

  if (edge.kind === 'stairs') {
    const fromX = edge.reverse ? edge.toX : edge.fromX;
    const toX = edge.reverse ? edge.fromX : edge.toX;
    const fromFloor = edge.reverse ? edge.toFloor : edge.fromFloor;
    const toFloor = edge.reverse ? edge.fromFloor : edge.toFloor;
    const startX = building.x + fromX;
    if (Math.abs((enemy.x + enemy.w * .5) - startX) > 22) {
      moveToward(startX);
      return true;
    }
    enemy.buildingNavTransition = {
      fromX, toX,
      fromY: building.floorYs[fromFloor] ?? ground,
      toY: building.floorYs[toFloor] ?? ground,
      fromFloor, toFloor, time: 0, duration: .92
    };
    updateStairTransition(enemy, building, dt, ground);
    return true;
  }
  return false;
}

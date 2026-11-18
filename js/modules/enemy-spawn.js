/** Enemy archetype selection and safe placement. All spawn rules live here. */
export function createEnemySpawnSystem({
  game, enemyTypes, width = 1280, ground = 590,
  random = Math.random, rand = (a, b) => a + random() * (b - a)
} = {}) {
  if (!game || !Array.isArray(enemyTypes)) throw new TypeError('enemy spawn system requires state and enemy types');

  const GEIST_SCALE = 1.5;
  const GEIST_PAIR_SPACING = 72;

  function chooseEnemyType() {
    const d = game.distance;
    if (d > 900 && random() < 0.018) return 10;
    if (d > 900 && random() < 0.018) return 11;
    if (d > 1500 && random() < Math.min(0.16, 0.035 + d / 26000)) return 9;
    if (d > 1000 && random() < Math.min(0.22, 0.08 + d / 18000)) return 8;
    const pool = d < 350 ? [0, 0, 0, 1, 2, 3, 7]
      : d < 1100 ? [0, 0, 1, 2, 3, 4, 5, 7]
        : [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9];
    return pool[Math.floor(random() * pool.length)];
  }

  function getEnemyDimensions(type) {
    const dog = type === 7, looper = type === 9, geist = type === 10, uber = type === 11;
    return {
      w: dog ? 70 : looper ? 78 : geist ? 48 : uber ? 112 : type === 8 ? 69 : [0, 1, 2].includes(type) ? 62 : 56,
      h: dog ? 64 : looper ? 126 : geist ? 54 : uber ? 154 : [0, 1, 2, 8].includes(type) ? 91
        : enemyTypes[type].kind === 'robot' ? 108 : enemyTypes[type].kind === 'mutant' ? 105 : 86
    };
  }

  function getRoomPlacementContext(meta) {
    const buildingId = meta.buildingId ?? null;
    const floorY = meta.floorY ?? ground;
    const room = buildingId ? game.buildings.find(building => building.id === buildingId) : null;
    return { buildingId, floorY, room };
  }

  function resolveSpawnX(offset, type, meta = {}) {
    const { buildingId, floorY, room } = getRoomPlacementContext(meta);
    const dimensions = getEnemyDimensions(type);
    // Keep the original 28px legacy anchor for existing archetypes; Geist uses its true center.
    const centerOffset = type === 10 ? dimensions.w * .5 : 28;
    const minGap = buildingId ? 80 : 112;
    const insideDoor = candidate => !!room && (room.doors || []).some(door =>
      door.floor === (floorY < ground - 10 ? 1 : 0)
      && Math.abs(candidate + centerOffset - (room.x + door.x)) < 52);
    const occupiedAt = candidate => insideDoor(candidate) || game.enemies.some(enemy => !enemy.dead
      && enemy.buildingId === buildingId && Math.abs((enemy.floorY ?? ground) - floorY) < 58
      && Math.abs((enemy.x + enemy.w * .5) - (candidate + centerOffset)) < minGap);

    let x = meta.x ?? (width + offset);
    if (insideDoor(x)) {
      const candidates = [room.x + 125, room.x + 205, room.x + 390,
        room.x + 490, room.x + room.w - 125];
      const safe = candidates.find(candidate => !insideDoor(candidate));
      if (safe == null) return null;
      x = safe;
    }

    if (occupiedAt(x)) {
      let placed = false;
      for (let n = 1; n <= 9; n++) {
        const step = Math.ceil(n / 2) * minGap;
        const direction = n % 2 === 1 ? 1 : -1;
        const candidate = x + step * direction;
        if (room && (candidate < room.x + 32 || candidate > room.x + room.w - 90)) continue;
        if (!occupiedAt(candidate)) { x = candidate; placed = true; break; }
      }
      if (!placed) return null;
    }

    if (!meta.ignoreCap) {
      const nearby = game.enemies.reduce((count, enemy) => count + (!enemy.dead && !enemy.buildingId
        && Math.abs(enemy.x - x) < 260 && Math.abs((enemy.floorY ?? ground) - floorY) < 85 ? 1 : 0), 0);
      if (nearby >= 4) return null;
      if (game.enemies.some(enemy => !enemy.dead && !enemy.buildingId
        && Math.abs((enemy.floorY ?? ground) - floorY) < 58 && Math.abs(enemy.x - x) < minGap)) return null;
    }
    return x;
  }

  function canPlaceGeistPartner(x, partnerX, meta = {}) {
    const { buildingId, floorY, room } = getRoomPlacementContext(meta);
    const center = candidate => candidate + 24;
    const insideDoor = candidate => !!room && (room.doors || []).some(door =>
      door.floor === (floorY < ground - 10 ? 1 : 0)
      && Math.abs(center(candidate) - (room.x + door.x)) < 52);
    if (insideDoor(partnerX)) return false;
    if (room && (partnerX < room.x + 32 || partnerX > room.x + room.w - 90)) return false;

    // A partner may be closer to its pair-mate than the normal spawn gap, but it
    // must remain clear of every pre-existing enemy on the same floor/room.
    const overlapsExisting = game.enemies.some(enemy => !enemy.dead
      && enemy.buildingId === buildingId && Math.abs((enemy.floorY ?? ground) - floorY) < 58
      && Math.abs((enemy.x + enemy.w * .5) - center(partnerX)) < 112);
    if (overlapsExisting) return false;

    if (!meta.ignoreCap) {
      const nearby = game.enemies.filter(enemy => !enemy.dead && !enemy.buildingId
        && Math.abs((enemy.floorY ?? ground) - floorY) < 85
        && (Math.abs(enemy.x - x) < 260 || Math.abs(enemy.x - partnerX) < 260));
      // A pair occupies two places in the existing four-enemy local encounter budget.
      if (nearby.length >= 3) return false;
    }
    return true;
  }

  function createEnemyRecord(x, type, meta = {}) {
    const dog = type === 7, looper = type === 9, geist = type === 10, uber = type === 11;
    const { floorY, buildingId } = getRoomPlacementContext(meta);
    const dimensions = getEnemyDimensions(type);
    const size = type === 6 ? 1.15 : type === 3 ? 1.08 : looper ? 1.12
      : geist ? GEIST_SCALE : uber ? 1.42 : 1;
    return {
      x, y: floorY, floorY,
      w: dimensions.w, h: dimensions.h,
      type, hp: enemyTypes[type].hp, maxHp: enemyTypes[type].hp,
      aim: 0, fireCooldown: rand(0.25, 0.95), stun: 0, dead: false, hit: 0,
      runPhase: rand(0, 6), walkBlend: 0, attackPending: false, attackTimer: 0,
      attackPhase: rand(0, 6), meleeWindup: 0, meleeCooldown: rand(0.4, 1.1), size,
      buildingId, leapCooldown: rand(0.7, 1.8), leaping: false, leapTime: 0,
      teslaCooldown: rand(0.65, 1.5), charging: false, chargeTimer: 0,
      diving: false, diveTime: 0, diveCooldown: rand(0.7, 1.3), diveHit: false,
      flightPhase: rand(0, 6), dogState: dog ? 'patrol' : 'approach', dogWindup: 0, dogLeap: 0,
      dogAlerted: false, dogSearchTimer: 0, dogRestTimer: 0, dogPatrolDirection: -1,
      dogLatch: 0, dogBite: 0, uberRage: false, uberKnifeCooldown: 0,
      uberBurstCount: 0, uberApproach: false, uberOverheadTimer: 0,
      uberOverheadHit: false, uberDeathDrops: false,
      ...(dog ? { facing: -1 } : {})
    };
  }

  function spawnGeistPair(offset = 70, meta = {}) {
    // One pair is the complete successful event. A surviving member blocks a
    // further event so the live Geist cap can never be exceeded.
    if (game.enemies.some(enemy => enemy.type === 10 && !enemy.dead)) return null;
    const buildingId = meta.buildingId ?? null;
    if (buildingId && game.enemies.filter(enemy => !enemy.dead && enemy.buildingId === buildingId).length > 4) return null;

    const firstX = resolveSpawnX(offset, 10, meta);
    if (firstX == null) return null;

    const candidateOffsets = [GEIST_PAIR_SPACING, -GEIST_PAIR_SPACING,
      GEIST_PAIR_SPACING * 2, -GEIST_PAIR_SPACING * 2];
    const partnerX = candidateOffsets.map(delta => firstX + delta)
      .find(candidate => canPlaceGeistPartner(firstX, candidate, meta));
    if (partnerX == null) return null;

    // Only the original Geist's initial random state is generated. Its twin is
    // cloned with phase offsets, so pairing does not add random spawn checks or
    // consume another sequence of gameplay RNG values.
    const first = createEnemyRecord(firstX, 10, meta);
    const second = {
      ...first,
      x: partnerX,
      y: first.y,
      runPhase: first.runPhase + Math.PI,
      attackPhase: first.attackPhase + Math.PI,
      flightPhase: first.flightPhase + Math.PI,
      fireCooldown: Math.min(1.15, first.fireCooldown + .22),
      diveCooldown: Math.min(1.5, first.diveCooldown + .17)
    };
    game.enemies.push(first, second);
    return first;
  }

  function spawnSingleEnemy(offset = 70, type, meta = {}) {
    if (!Number.isInteger(type) || type < 0 || type >= enemyTypes.length) return null;
    const uber = type === 11;
    if (uber && game.enemies.some(enemy => enemy.type === 11 && !enemy.dead)) return null;
    const buildingId = meta.buildingId ?? null;
    if (buildingId && game.enemies.filter(enemy => !enemy.dead && enemy.buildingId === buildingId).length >= 6) return null;

    const x = resolveSpawnX(offset, type, meta);
    if (x == null) return null;
    const enemy = createEnemyRecord(x, type, meta);
    game.enemies.push(enemy);
    return enemy;
  }

  function spawnEnemy(offset = 70, forcedType = null, meta = {}) {
    const type = forcedType === null ? chooseEnemyType() : forcedType;
    if (!Number.isInteger(type) || type < 0 || type >= enemyTypes.length) return null;
    if (type === 10) return spawnGeistPair(offset, meta);
    return spawnSingleEnemy(offset, type, meta);
  }

  return Object.freeze({ chooseEnemyType, spawnEnemy });
}

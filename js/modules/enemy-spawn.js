/** Enemy archetype selection and safe placement. All spawn rules live here. */
export function createEnemySpawnSystem({
  game, enemyTypes, width = 1280, ground = 590,
  random = Math.random, rand = (a, b) => a + random() * (b - a)
} = {}) {
  if (!game || !Array.isArray(enemyTypes)) throw new TypeError('enemy spawn system requires state and enemy types');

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

  function spawnEnemy(offset = 70, forcedType = null, meta = {}) {
    const type = forcedType === null ? chooseEnemyType() : forcedType;
    if (!Number.isInteger(type) || type < 0 || type >= enemyTypes.length) return null;
    const dog = type === 7, looper = type === 9, geist = type === 10, uber = type === 11;
    if (geist && game.enemies.filter(enemy => enemy.type === 10 && !enemy.dead).length >= 2) return null;
    if (uber && game.enemies.some(enemy => enemy.type === 11 && !enemy.dead)) return null;

    const buildingId = meta.buildingId ?? null;
    const floorY = meta.floorY ?? ground;
    if (buildingId && game.enemies.filter(enemy => !enemy.dead && enemy.buildingId === buildingId).length >= 6) return null;
    let x = meta.x ?? (width + offset);
    const minGap = buildingId ? 80 : 112;
    const roomForSpawn = buildingId ? game.buildings.find(building => building.id === buildingId) : null;
    const insideDoor = candidate => !!roomForSpawn && (roomForSpawn.doors || []).some(door =>
      door.floor === (floorY < ground - 10 ? 1 : 0) && Math.abs(candidate + 28 - (roomForSpawn.x + door.x)) < 52);

    if (insideDoor(x)) {
      const candidates = [roomForSpawn.x + 125, roomForSpawn.x + 205, roomForSpawn.x + 390,
        roomForSpawn.x + 490, roomForSpawn.x + roomForSpawn.w - 125];
      const safe = candidates.find(candidate => !insideDoor(candidate));
      if (safe == null) return null;
      x = safe;
    }

    const occupiedAt = candidate => insideDoor(candidate) || game.enemies.some(enemy => !enemy.dead
      && enemy.buildingId === buildingId && Math.abs((enemy.floorY ?? ground) - floorY) < 58
      && Math.abs((enemy.x + enemy.w * 0.5) - (candidate + 28)) < minGap);
    if (occupiedAt(x)) {
      let placed = false;
      for (let n = 1; n <= 9; n++) {
        const step = Math.ceil(n / 2) * minGap;
        const direction = n % 2 === 1 ? 1 : -1;
        const candidate = x + step * direction;
        if (roomForSpawn && (candidate < roomForSpawn.x + 32 || candidate > roomForSpawn.x + roomForSpawn.w - 90)) continue;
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

    const size = type === 6 ? 1.15 : type === 3 ? 1.08 : looper ? 1.12 : geist ? 1 : uber ? 1.42 : 1;
    const enemy = {
      x, y: floorY, floorY,
      w: dog ? 70 : looper ? 78 : geist ? 32 : uber ? 112 : type === 8 ? 69 : [0, 1, 2].includes(type) ? 62 : 56,
      h: dog ? 64 : looper ? 126 : geist ? 30.45 : uber ? 154 : [0, 1, 2, 8].includes(type) ? 91
        : enemyTypes[type].kind === 'robot' ? 108 : enemyTypes[type].kind === 'mutant' ? 105 : 86,
      type, hp: enemyTypes[type].hp, maxHp: enemyTypes[type].hp,
      aim: 0, fireCooldown: rand(0.25, 0.95), stun: 0, dead: false, hit: 0,
      runPhase: rand(0, 6), walkBlend: 0, attackPending: false, attackTimer: 0,
      attackPhase: rand(0, 6), meleeWindup: 0, meleeCooldown: rand(0.4, 1.1), size,
      buildingId, leapCooldown: rand(0.7, 1.8), leaping: false, leapTime: 0,
      teslaCooldown: rand(0.65, 1.5), charging: false, chargeTimer: 0,
      diving: false, diveTime: 0, diveCooldown: rand(0.7, 1.3), diveHit: false,
      flightPhase: rand(0, 6), dogState: 'approach', dogWindup: 0, dogLeap: 0,
      dogLatch: 0, dogBite: 0, uberRage: false, uberKnifeCooldown: 0,
      uberBurstCount: 0, uberApproach: false, uberOverheadTimer: 0,
      uberOverheadHit: false, uberDeathDrops: false
    };
    game.enemies.push(enemy);
    return enemy;
  }

  return Object.freeze({ chooseEnemyType, spawnEnemy });
}

import { getEnemyArchetype } from './enemy-archetypes.js';
import { chooseWithReducedSpawnShare, DOG_SPAWN_CHANCE_REDUCTION } from '../core/encounter-balance.js';
/** Enemy archetype selection and safe placement. All spawn rules live here. */
export function createEnemySpawnSystem({
  game, enemyTypes, width = 1280, ground = 590,
  random = Math.random, rand = (a, b) => a + random() * (b - a), onSpawn = () => {}, maxActiveOutdoor = 8
} = {}) {
  if (!game || !Array.isArray(enemyTypes)) throw new TypeError('enemy spawn system requires state and enemy types');

  const GEIST_SCALE = 1.5;
  const outdoorLimit = Math.max(2, Math.floor(maxActiveOutdoor) || 8);
  const activeOutdoorCount = () => game.enemies.reduce((count, enemy) => count + (!enemy.dead && !enemy.buildingId ? 1 : 0), 0);
  const GEIST_PAIR_SPACING = 72;

  function chooseEnemyType() {
    const d = game.distance;
    if (d > 900 && random() < 0.028) return 10;
    if (d > 520 && random() < Math.min(0.075, 0.035 + d / 52000)) return 12;
    if (d > 900 && random() < 0.018) return 11;
    if (d > 1500 && random() < Math.min(0.16, 0.035 + d / 26000)) return 9;
    if (d > 1000 && random() < Math.min(0.22, 0.08 + d / 18000)) return 8;
    if (d > 700 && random() < Math.min(.145, .085 + d / 24000)) return 13; // +1 percentage point over the R26 Sniffer chance
    const pool = d < 350 ? [0, 0, 0, 1, 2, 3, 7]
      : d < 1100 ? [0, 0, 1, 2, 3, 4, 5, 7]
        : [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9];
    return chooseWithReducedSpawnShare(pool, 7, random, DOG_SPAWN_CHANCE_REDUCTION);
  }

  function getEnemyDimensions(type) {
    const dog = type === 7, looper = type === 9, geist = type === 10, uber = type === 11, shield = type === 12, sniffer = type === 13, turret = type === 5 || type === 6;
    return {
      w: dog ? 70 : looper ? 78 : geist ? 48 : uber ? 112 : shield ? 82 : sniffer ? 98 : turret ? (type === 6 ? 118 : 100) : type === 8 ? 69 : [0, 1, 2].includes(type) ? 62 : 56,
      h: dog ? 64 : looper ? 126 : geist ? 54 : uber ? 154 : shield ? 126 : sniffer ? 136 : turret ? (type === 6 ? 110 : 92) : [0, 1, 2, 8].includes(type) ? 91
        : enemyTypes[type].kind === 'mutant' ? 105 : 86
    };
  }

  function getRoomPlacementContext(meta) {
    const buildingId = meta.buildingId ?? null;
    const floorY = meta.floorY ?? ground;
    const room = buildingId ? game.buildings.find(building => building.id === buildingId) : null;
    return { buildingId, floorY, room };
  }

  function minimumOutdoorSpawnX(type, meta = {}) {
    const dimensions = getEnemyDimensions(type);
    const minOffscreenX = width + Math.max(150, dimensions.w + 72);
    const player = game.player;
    const playerRight = Number.isFinite(player?.x)
      ? player.x + Math.max(0, Number(player.w) || 0) : -Infinity;
    const playerSafetyX = playerRight + Math.max(260, dimensions.w * 1.8);
    return meta.allowVisibleSpawn ? playerSafetyX : Math.max(minOffscreenX, playerSafetyX);
  }

  function dogSpawnIsClear(x, floorY, dimensions, buildingId = null) {
    if (!Number.isFinite(x) || !Number.isFinite(floorY)) return false;
    const box = { x, y: floorY - dimensions.h, w: dimensions.w, h: dimensions.h };
    const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x &&
      a.y < b.y + b.h && a.y + a.h > b.y;
    const nonBlocking = new Set(['bypass_route', 'bonus_platform', 'gothic_step',
      'vertical_platform', 'fortress_lift', 'clockwork_lift', 'secret_exit']);
    for (const obstacle of game.obstacles || []) {
      if (!obstacle || obstacle.dead || obstacle.blocksActors === false || nonBlocking.has(obstacle.type) ||
          ![obstacle.x, obstacle.w, obstacle.h].every(Number.isFinite)) continue;
      let bounds;
      if (obstacle.type === 'exterior_window' || obstacle.type === 'secret_weak_wall') {
        bounds = { x: obstacle.x, y: obstacle.y, w: obstacle.w, h: obstacle.h };
      } else if (obstacle.type === 'overhang') {
        bounds = { x: obstacle.x, y: ground - 148, w: obstacle.w, h: 54 };
      } else {
        bounds = { x: obstacle.x, y: ground - obstacle.h, w: obstacle.w, h: obstacle.h };
      }
      if (overlaps(box, bounds)) return false;
    }
    if (Math.abs(floorY - ground) < 60) {
      for (const cover of game.covers || []) {
        if (!cover || cover.blocksActors === false || ![cover.x, cover.w, cover.h].every(Number.isFinite)) continue;
        if (overlaps(box, { x: cover.x, y: ground - cover.h, w: cover.w, h: cover.h })) return false;
      }
    }
    if (buildingId) {
      const room = game.buildings.find(building => building.id === buildingId);
      if (room && (room.doors || []).some(door => door.floor === Math.max(0, Math.round((ground - floorY) / 220))
        && Math.abs(x + dimensions.w * .5 - (room.x + door.x)) < (door.width || 48) * .5 + 6)) return false;
    }
    return true;
  }

  function resolveSpawnX(offset, type, meta = {}) {
    const { buildingId, floorY, room } = getRoomPlacementContext(meta);
    const dimensions = getEnemyDimensions(type);
    // Keep the original 28px legacy anchor for existing archetypes; Geist uses its true center.
    const turret = type === 5 || type === 6;
    const centerOffset = type === 10 || turret || type === 13 ? dimensions.w * .5 : 28;
    const minGap = turret || type === 13 ? dimensions.w + 20 : buildingId ? 80 : 112;
    const floorIndex = room?.floorYs ? room.floorYs.reduce((best, value, index) => Math.abs(value - floorY) < Math.abs(room.floorYs[best] - floorY) ? index : best, 0) : (floorY < ground - 10 ? 1 : 0);
    const insideDoor = candidate => !!room && (room.doors || []).some(door =>
      door.floor === floorIndex
      && Math.abs(candidate + centerOffset - (room.x + door.x)) < 52);
    const occupiedAt = candidate => insideDoor(candidate) || game.enemies.some(enemy => !enemy.dead
      && enemy.buildingId === buildingId && Math.abs((enemy.floorY ?? ground) - floorY) < 58
      && Math.abs((enemy.x + enemy.w * .5) - (candidate + centerOffset)) < minGap);

    let x = meta.x ?? (width + offset);
    // Outdoor enemies enter from the far side of the viewport and retain a
    // player-relative safety buffer. Scripted x/ignoreCap values cannot place
    // a fresh actor beside or behind the active player.
    if (!buildingId) x = Math.max(x, minimumOutdoorSpawnX(type, meta));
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
        if (!buildingId && candidate < minimumOutdoorSpawnX(type, meta)) continue;
        if (room && (candidate < room.x + 32 || candidate > room.x + room.w - 90)) continue;
        if (!occupiedAt(candidate)) { x = candidate; placed = true; break; }
      }
      if (!placed) return null;
    }

    // Canines are never introduced inside a solid cover/crate/obstacle. Search
    // only farther into the incoming (off-screen) lane; do not spawn embedded
    // and rely on a later teleport/recovery pass to free them.
    if (type === 7 && !dogSpawnIsClear(x, floorY, dimensions, buildingId)) {
      let safeX = null;
      for (let step = 1; step <= 16; step += 1) {
        const candidate = x + step * Math.max(18, Math.round(dimensions.w * .42));
        if (!buildingId && candidate < minimumOutdoorSpawnX(type, meta)) continue;
        if (occupiedAt(candidate) || !dogSpawnIsClear(candidate, floorY, dimensions, buildingId)) continue;
        safeX = candidate;
        break;
      }
      if (safeX == null) return null;
      x = safeX;
    }

    if (!meta.ignoreCap) {
      if (!buildingId && activeOutdoorCount() >= outdoorLimit) return null;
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
    if (!buildingId && partnerX < minimumOutdoorSpawnX(10, meta)) return false;
    const center = candidate => candidate + 24;
    const floorIndex = room?.floorYs ? room.floorYs.reduce((best, value, index) => Math.abs(value - floorY) < Math.abs(room.floorYs[best] - floorY) ? index : best, 0) : (floorY < ground - 10 ? 1 : 0);
    const insideDoor = candidate => !!room && (room.doors || []).some(door =>
      door.floor === floorIndex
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
      if (!buildingId && activeOutdoorCount() >= outdoorLimit) return null;
      const nearby = game.enemies.filter(enemy => !enemy.dead && !enemy.buildingId
        && Math.abs((enemy.floorY ?? ground) - floorY) < 85
        && (Math.abs(enemy.x - x) < 260 || Math.abs(enemy.x - partnerX) < 260));
      // A pair occupies two places in the existing four-enemy local encounter budget.
      if (nearby.length >= 3) return false;
    }
    return true;
  }

  function createEnemyRecord(x, type, meta = {}) {
    const dog = type === 7, looper = type === 9, geist = type === 10, uber = type === 11, shield = type === 12, sniffer = type === 13, turret = type === 5 || type === 6;
    const { floorY, buildingId, room } = getRoomPlacementContext(meta);
    const dimensions = getEnemyDimensions(type);
    const floorYs = room?.floorYs || [ground];
    const floorIndex = Number.isInteger(meta.floorIndex) ? meta.floorIndex : floorYs.reduce((best, value, index) => Math.abs(value - floorY) < Math.abs(floorYs[best] - floorY) ? index : best, 0);
    const size = type === 3 ? 1.08 : looper ? 1.12
      : geist ? GEIST_SCALE : uber ? 1.42 : sniffer ? 0.72 : 1;
    return {
      x, y: floorY, floorY,
      w: dimensions.w, h: dimensions.h,
      type, ...getEnemyArchetype(type), floorIndex, ...(looper ? { looperSpawnDistance: Math.max(0, Number(game.distance) || 0) } : {}), hp: enemyTypes[type].hp, maxHp: enemyTypes[type].hp,
      aim: 0, fireCooldown: rand(0.25, 0.95), stun: 0, dead: false, hit: 0,
      runPhase: rand(0, 6), walkBlend: 0, attackPending: false, attackTimer: 0,
      attackPhase: rand(0, 6), poseVariant: Math.abs(Math.floor((Number(x) || 0) + type * 13)) % 3, meleeWindup: 0, meleeCooldown: rand(0.4, 1.1), size,
      buildingId, leapCooldown: rand(0.7, 1.8), leaping: false, leapTime: 0,
      teslaCooldown: rand(0.65, 1.5), charging: false, chargeTimer: 0,
      diving: false, diveTime: 0, diveCooldown: rand(0.7, 1.3), diveHit: false,
      flightPhase: rand(0, 6), geistBlinkCooldown: geist ? 6.5 : 0,
      geistBlinkState: null, geistBlinkTimer: 0, geistBlinkExitSide: 0,
      dogState: dog ? 'patrol' : 'approach', dogWindup: 0, dogLeap: 0,
      dogAlerted: false, dogSearchTimer: 0, dogRestTimer: 0, dogPatrolDirection: -1,
      dogLatch: 0, dogBite: 0, uberRage: false, uberKnifeCooldown: 0,
      uberMeleeTimer: 0, uberMeleeDuration: 0.76, uberMeleeCooldown: 0,
      uberMeleeHit: false, uberBurstCount: 0, uberApproach: false,
      uberOverheadTimer: 0, uberOverheadHit: false, uberDeathDrops: false,
      uberKnifeThrowTimer: 0, uberKnifeThrowCooldown: uber ? rand(.15, .45) : 0,
      uberDamageKnifePending: false,
      uberKnifeLeftThrown: false, uberKnifeRightThrown: false, uberKnifeRestoreTimer: 0,
      uberLowerSlashTimer: 0, uberLowerSlashCooldown: uber ? rand(.8, 1.8) : 0, uberLowerSlashHit: false,
      uberBreakTimer: 0, uberBreakCooldown: uber ? rand(1.2, 2.2) : 0, uberBreakHit: false, uberBreakTarget: null, uberBreakIsCover: false,
      ...(type === 3 ? { grenadierGrenadeTimer: 0, grenadierGrenadeCooldown: rand(2.5, 4.5), grenadierGrenadeCover: null } : {}),
      ...(sniffer ? { snifferState: 'sniff', sniffPhase: rand(0, 6), sniffFacing: -1, sniffWindup: 0, sniffCooldown: rand(.45, .95), sniffRecover: 0, sniffVariant: null, dynamiteVariant: random() < .14, dynamiteFusing: false, dynamiteFuse: 0 } : {}),
      ...(type === 4 ? { meleeVariant: null, meleeWindup: 0, meleeCooldown: rand(.3, .9), meleeAnim: 0, meleeRecover: 0, meleeImpact: 0 } : {}),
      ...(dog ? { facing: -1 } : {}),
      ...([0, 1, 2, 3, 8].includes(type) ? { guardLookDir:
        Number.isFinite(meta.guardLookDir) && meta.guardLookDir !== 0 ? Math.sign(meta.guardLookDir)
          : Number.isFinite(game.player?.x) ? Math.sign((game.player.x + (game.player.w || 0) * .5) - (x + dimensions.w * .5)) || -1
            : -1 } : {}),
      ...(turret ? { turretFacing: -1, turretAimAngle: 0, turretRecoil: 0, turretShotFlash: 0, turretCharge: 0 } : {}),
      ...(shield ? { lookDir: -1, shieldFacingVisual: -1, shieldVisualScale: 0.8, shieldFlash: 0, shieldTurnTimer: 0, shieldPendingDirection: null, shieldTurning: false, shieldShotPhase: 0 } : {})
    };
  }

  function spawnGeistPair(offset = 70, meta = {}) {
    // One pair is the complete successful event. A surviving member blocks a
    // further event so the live Geist cap can never be exceeded.
    if (game.enemies.some(enemy => enemy.type === 10 && !enemy.dead)) return null;
    const buildingId = meta.buildingId ?? null;
    if (buildingId && game.enemies.filter(enemy => !enemy.dead && enemy.buildingId === buildingId).length > 4) return null;

    if (!buildingId && !meta.ignoreCap && activeOutdoorCount() + 2 > outdoorLimit) return null;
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
    onSpawn(first); onSpawn(second);
    return first;
  }

  function spawnSingleEnemy(offset = 70, type, meta = {}) {
    if (!Number.isInteger(type) || type < 0 || type >= enemyTypes.length) return null;
    const uber = type === 11;
    if (uber && game.enemies.some(enemy => enemy.type === 11 && !enemy.dead)) return null;
    const buildingId = meta.buildingId ?? null;
    if (buildingId && !meta.ignoreCap && game.enemies.filter(enemy => !enemy.dead && enemy.buildingId === buildingId).length >= 6) return null;

    const x = resolveSpawnX(offset, type, meta);
    if (x == null) return null;
    const enemy = createEnemyRecord(x, type, meta);
    game.enemies.push(enemy);
    onSpawn(enemy);
    return enemy;
  }

  function spawnEnemy(offset = 70, forcedType = null, meta = {}) {
    const type = forcedType === null ? chooseEnemyType() : forcedType;
    if (!Number.isInteger(type) || type < 0 || type >= enemyTypes.length) return null;
    if (type === 10) return spawnGeistPair(offset, meta);
    return spawnSingleEnemy(offset, type, meta);
  }

  return Object.freeze({ chooseEnemyType, spawnEnemy, maxActiveOutdoor: outdoorLimit, getActiveOutdoorCount: activeOutdoorCount });
}

import { isPickupPlacementClear } from './pickup-placement.js';
import { ensureCoverDurability } from './cover-destruction.js';
import { chooseWithReducedSpawnShare, rollReducedSpawnChance, DOG_SPAWN_CHANCE_REDUCTION } from '../core/encounter-balance.js';

/** Minimum clear road distance between independent cover placements (pixels). */
export const MIN_COVER_GAP = 240;

/** Runtime population for road-side cover, hazards, set pieces and pickups. */
export function createEnvironmentSpawnSystem({
  game, width = 1280, ground = 590, random = Math.random,
  rand = (a, b) => a + random() * (b - a),
  getObstacleDimensions, createVerticalCover, spawnEnemy, chooseEnemyType
} = {}) {
  if (!game || typeof getObstacleDimensions !== 'function' || typeof createVerticalCover !== 'function'
    || typeof spawnEnemy !== 'function' || typeof chooseEnemyType !== 'function') {
    throw new TypeError('environment spawn requires game state and generation dependencies');
  }

  function spawnAreaClear(x, w, gap = 0) {
    const overlaps = object => x - gap < object.x + object.w && x + w + gap > object.x;
    if ((game.buildings || []).some(overlaps)) return false;
    if (game.obstacles.some(o => o.type === 'bypass_route' && overlaps(o))) return false;
    if (game.obstacles.some(o => o.type !== 'bypass_route' && overlaps(o))) return false;
    if (game.covers.some(overlaps)) return false;
    return !game.obstacles.some(o => (o.type === 'searchlight' || o.type === 'searchlight_arc' || o.type === 'signal_mast')
      && x < o.x + o.w + 118 && x + w > o.x - 118);
  }

  function addPickupSafely(pickup) {
    if (!isPickupPlacementClear(pickup, { obstacles: game.obstacles, covers: game.covers,
      ground, allowSupportPlatformId: pickup.platformId ?? null })) return false;
    game.pickups.push(pickup);
    return true;
  }

  function spawnCover(offset = rand(20, 130), forcedKind = null) {
    const aliases = {
      emplacement: 'armoured_emplacement', armoured_emplacement: 'armoured_emplacement',
      armored_emplacement: 'armoured_emplacement', field_emplacement: 'armoured_emplacement',
      bunker: 'bunker', field_niche: 'bunker', bush: 'bush', wreck: 'wreck',
      armoured_wreck: 'wreck', armored_wreck: 'wreck', concrete: 'high', high: 'high',
      crate: 'low', low: 'low'
    };
    const requested = forcedKind == null ? null : aliases[String(forcedKind).toLowerCase().replace(/[ -]/g, '_')];
    if (forcedKind != null && !requested) throw new Error('Unknown cover type: ' + forcedKind);
    const roll = requested ? (requested === 'bunker' ? .05 : requested === 'bush' ? .3 :
      requested === 'armoured_emplacement' ? .85 : requested === 'wreck' ? .96 : .6) : random();
    const bunker = requested ? requested === 'bunker' : roll < 0.14;
    const bush = requested ? requested === 'bush' : (!bunker && roll < 0.48);
    const armouredEmplacement = requested ? requested === 'armoured_emplacement' : (!bunker && !bush && roll >= 0.78 && roll < 0.92);
    const armouredWreck = requested ? requested === 'wreck' : roll >= 0.92;
    const high = requested ? requested === 'high' : (!bunker && !bush && !armouredEmplacement && !armouredWreck && random() < 0.38);
    const w = armouredWreck ? 164 : armouredEmplacement ? 142 : bunker ? 136 : bush ? 92 : high ? 82 : 70;
    const x = width + offset;
    const coverGapClear = game.covers.every(existing =>
      x + w + MIN_COVER_GAP <= existing.x || x >= existing.x + existing.w + MIN_COVER_GAP);
    if (!coverGapClear || game.buildings.some(b => x < b.x + b.w && x + w > b.x) || !spawnAreaClear(x, w, 8)) return false;
    const cover = ensureCoverDurability({ x, y: ground, w, h: armouredWreck ? 86 : armouredEmplacement ? 96 : bunker ? 68 : bush ? 68 : high ? 118 : 48,
      high: high || bunker || armouredEmplacement || armouredWreck, blocksActors: true, blocksProjectiles: true, blocksSight: true,
      kind: armouredWreck ? 'перевёрнутый бронетранспортёр' : armouredEmplacement ? 'бронированная огневая позиция' : bunker ? 'полевая огневая ниша' : bush ? 'кусты' : high ? 'бетонный блок' : 'низкий ящик', bunker, bush, armouredWreck, armouredEmplacement,
      type: armouredEmplacement ? 'field_emplacement' : undefined });
    game.covers.push(cover);
    return true;
  }

  function spawnObstacle(offset = rand(30, 100), forcedType = null) {
    const d = game.distance;
    let type = forcedType;
    if (!type) {
      const roll = random();
      if (d > 680 && roll < 0.03) type = 'mg42_nest';
      else if (d > 1180 && roll < 0.028) type = 'clockwork_lift';
      else if (d > 820 && roll < 0.035) type = 'fortress_lift';
      else if (d > 650 && roll < 0.045) type = 'gothic_step';
      // +0.5 percentage points over R26; higher-tier lift bands remain reserved above.
      else if (d > 520 && roll < 0.075) type = 'vertical_platform';
      else if (d > 430 && roll < 0.15) type = 'bonus_platform';
      else {
        const pool = d < 250
          ? ['barrel', 'debris', 'jump_barrier', 'low_stone_barricade', 'shell_crater', 'barbed', 'mine', 'concrete', 'flame', 'overhang', 'sandbag']
          : ['barrel', 'debris', 'jump_barrier', 'low_stone_barricade', 'shell_crater', 'barbed', 'mine', 'electric', 'concrete', 'flame', 'overhang', 'pillar',
            'caltrops', 'searchlight', 'searchlight_arc', 'signal_mast', 'halftrack', 'sandbag', 'gothic_column', 'reliquary_arch'];
        type = pool[Math.floor(random() * pool.length)];
      }
    }
    const [w, h] = getObstacleDimensions(type), spawnAt = width + offset;
    if (!spawnAreaClear(spawnAt, w, (type === 'searchlight' || type === 'searchlight_arc' || type === 'signal_mast') ? 28 : 8)) return false;
    if (type === 'searchlight' || type === 'searchlight_arc' || type === 'signal_mast') {
      const routeLeft = spawnAt - 245, routeRight = spawnAt + w + 245;
      if (game.pickups.some(item => item.x < routeRight && item.x + item.w > routeLeft)) return false;
    }
    const phase = rand(0, Math.PI * 2);
    // A subset of vertical-platform encounters spawns as an ascending staircase.
    // Each tread is a separate collision surface with its own attached cache.
    if (type === 'vertical_platform' && random() < 0.42) {
      const count = random() < 0.5 ? 3 : 4;
      const stepX = 112, rise = 48;
      const groupWidth = w + (count - 1) * stepX;
      if (!spawnAreaClear(spawnAt, groupWidth, 12)) return false;
      const groupId = `platform-stairs-${Math.floor(d)}-${game.obstacles.length}`;
      for (let index = 0; index < count; index += 1) {
        const stepY = ground - 68 - index * rise;
        const step = { id: `${groupId}-${index}`, staircaseId: groupId,
          staircaseIndex: index, staircaseCount: count, x: spawnAt + index * stepX,
          y: ground, w, h, type: 'vertical_platform', platformY: stepY,
          platformBaseY: stepY, platformTravel: 0, platformSpeed: 0,
          phase, active: true, triggered: false, dead: false, staircase: true };
        game.obstacles.push(step);
        // Guarantee useful loot on the highest tread; lower treads may hide extras.
        if (index === count - 1 || random() < 0.42) {
          const roll = random();
          const kind = roll < 0.12 ? 'gold_black_sun' : roll < 0.24 ? 'gold_reliquary' : 'ammo';
          addPickupSafely({ x: step.x + Math.max(8, Math.min(w - 38, Math.floor(w * 0.52))),
            y: stepY - 34, w: 30, h: 30, kind,
            value: kind === 'gold_black_sun' ? 1320 : kind === 'gold_reliquary' ? 760 : undefined,
            bob: rand(0, 6), platformId: step.id, elevated: true, secretCache: true });
        }
      }
      return true;
    }
    const isLift = ['vertical_platform', 'fortress_lift', 'clockwork_lift'].includes(type);
    const platformBaseY = type === 'clockwork_lift' ? ground - 62 : type === 'fortress_lift' ? ground - 48 : ground - 30;
    const platformTravel = type === 'clockwork_lift' ? 206 : type === 'fortress_lift' ? 174 : 116;
    const platformY = type === 'bonus_platform' ? ground - 148
      : type === 'gothic_step' ? ground - 154
      : isLift ? platformBaseY - (0.5 + 0.5 * Math.sin(phase)) * platformTravel : null;
    const verticalCover = createVerticalCover(type, spawnAt, [w, h], phase);
    if (verticalCover) { game.covers.push(ensureCoverDurability(verticalCover)); return true; }
    const isElevatedPlatform = ['bonus_platform', 'gothic_step', 'vertical_platform', 'fortress_lift', 'clockwork_lift'].includes(type);
    const placedObstacle = { id: type === 'mg42_nest' ? `mg42-nest-${Math.floor(d)}-${game.obstacles.length}` : isElevatedPlatform ? `platform-${Math.floor(d)}-${game.obstacles.length}` : undefined,
      x: spawnAt, y: ground, w, h, type, platformY,
      platformBaseY: isLift ? platformBaseY : null,
      platformTravel: isLift ? platformTravel : 0,
      platformSpeed: isLift ? (type === 'clockwork_lift' ? 0.68 : type === 'fortress_lift' ? 0.56 : 0.82) : 0,
      phase, active: true, triggered: false,
      hp: type === 'mg42_nest' ? 5 : (type === 'searchlight' || type === 'searchlight_arc') ? 2 : undefined,
      maxHp: type === 'mg42_nest' ? 5 : undefined, dead: false };
    if (type === 'mg42_nest') {
      const operators = [0, 1, 2, 8]; // Recruitable Wehrmacht infantry / SS; shield bearer is excluded.
      const operatorIndex = Math.min(operators.length - 1, Math.floor(random() * operators.length));
      const operatorType = operators[operatorIndex];
      Object.assign(placedObstacle, {
        material: 'steel', kind: 'mg42-machine-gun-nest', mg42Nest: true,
        operatorType, operatorFaction: operatorType === 8 ? 'ss' : 'wehrmacht',
        fireTimer: 6, burstRemaining: 0, burstTimer: 0, shotsFired: 0,
        aimFacing: -1, muzzleFlash: 0, blocksActors: true, blocksProjectiles: true,
        blocksSight: true, deadTimer: 0, operator: null, operatorEverSpawned: false
      });
      // The gunner is a normal enemy actor: bullets, damage, death, score and
      // kill tracking all use the regular enemy pipeline. Spawn it before the
      // nest is inserted so its own emplacement does not reject the placement.
      const operator = spawnEnemy(0, operatorType, {
        x: spawnAt + 34, floorY: ground, allowVisibleSpawn: true, ignoreCap: true,
        mg42NestId: placedObstacle.id, seatedMG42: true, guardLookDir: -1
      });
      if (operator) {
        operator.mg42NestId = placedObstacle.id;
        operator.seatedMG42 = true;
        operator.crouch = true;
        operator.walkBlend = 0;
        placedObstacle.operator = operator;
        placedObstacle.operatorEverSpawned = true;
      }
    }
    // Some upper steps connect to a sloped service gantry: it is an optional
    // bypass route that lets the player reach the same high deck without a leap.
    if (type === 'gothic_step' && random() < 0.34) {
      game.obstacles.push({ id: `upper-bypass-${Math.floor(d)}-${game.obstacles.length}`,
        x: spawnAt - 118, y: ground, w: 382, h: 145, type: 'bypass_route',
        platformY, linkedType: 'gothic_step', phase, active: true });
    }
    game.obstacles.push(placedObstacle);

    // Upper platforms carry a deliberate cache: ammunition is common, while
    // a relic is a rare secret reward. Loot follows moving lifts when attached.
    if (isElevatedPlatform && random() < (type === 'gothic_step' ? 0.92 : 0.7)) {
      const roll = random();
      const kind = roll < 0.12 ? 'gold_black_sun' : roll < 0.25 ? 'gold_reliquary' : 'ammo';
      const pickupX = spawnAt + Math.max(8, Math.min(w - 38, Math.floor(w * (0.42 + random() * 0.16))));
      addPickupSafely({ x: pickupX, y: platformY - 34, w: 30, h: 30, kind,
        value: kind === 'gold_black_sun' ? 1320 : kind === 'gold_reliquary' ? 760 : undefined,
        bob: rand(0, 6), platformId: placedObstacle.id || null, elevated: true });
      if (type === 'gothic_step' && kind === 'ammo' && random() < 0.28) {
        addPickupSafely({ x: spawnAt + Math.max(8, w - 42), y: platformY - 34, w: 30, h: 30,
          kind: 'ammo', bob: rand(0, 6), platformId: placedObstacle.id || null, elevated: true });
      }
    }

    if (type === 'searchlight' || type === 'searchlight_arc' || type === 'signal_mast') {
      const clearL = spawnAt - 245, clearR = spawnAt + w + 245;
      game.obstacles = game.obstacles.filter(o => o === placedObstacle || o.type === 'bypass_route' || o.x + o.w < clearL || o.x > clearR);
      game.covers = game.covers.filter(c => c.x + c.w < clearL || c.x > clearR);
      const routeW = w + 490;
      game.obstacles.push({ id: 'route-' + Math.floor(random() * 1e9), x: spawnAt - 245, y: ground,
        w: routeW, h: 145, type: 'bypass_route', platformY: ground - 145, linkedType: type,
        phase: rand(0, 6), active: true });
    }
    return true;
  }

  function spawnEncounter() {
    const difficulty = Math.min(1, game.distance / 2200);
    const patternCount = game.distance < 450 ? 4 : 7;
    const pattern = chooseWithReducedSpawnShare(
      Array.from({ length: patternCount }, (_, index) => index), 3, random, DOG_SPAWN_CHANCE_REDUCTION);
    // Pattern 3 is the authored dog + mine encounter; its frequency is reduced
    // by the same 0.5 percentage points as every other procedural dog roll.
    // Keep the established encounter compositions and timing, but vary each
    // actor/set-piece anchor within its safe lane so openings do not repeat at
    // identical coordinates even when the same encounter family is selected.
    let placed = false;
    const mark = result => { if (result != null && result !== false) placed = true; };
    if (pattern === 0) { mark(spawnEnemy(rand(48, 122))); if (random() < 0.45 + difficulty * 0.15) mark(spawnObstacle(rand(260, 370))); }
    else if (pattern === 1) { const type = chooseEnemyType(); mark(spawnEnemy(rand(48, 112), type)); mark(spawnEnemy(rand(270, 392), rollReducedSpawnChance(random, 0.22) ? 7 : chooseEnemyType())); }
    else if (pattern === 2) { mark(spawnObstacle(rand(35, 82))); mark(spawnObstacle(rand(205, 270), random() < 0.5 ? 'barbed' : 'debris')); if (random() < 0.35) mark(spawnEnemy(rand(390, 475))); }
    else if (pattern === 3) { mark(spawnEnemy(rand(55, 132), 7)); mark(spawnObstacle(rand(285, 370), 'mine')); }
    else if (pattern === 4) { mark(spawnEnemy(rand(48, 118), random() < 0.55 ? 8 : chooseEnemyType())); mark(spawnObstacle(rand(265, 355), random() < 0.5 ? 'electric' : 'barbed')); }
    else if (pattern === 5) { mark(spawnEnemy(rand(48, 118), 3)); mark(spawnEnemy(rand(275, 395), random() < 0.5 ? 5 : 4)); mark(spawnObstacle(rand(480, 565), 'mine')); }
    else { mark(spawnEnemy(rand(48, 118), 9)); mark(spawnEnemy(rand(275, 395), random() < 0.5 ? 8 : 1)); mark(spawnObstacle(rand(500, 585), 'flame')); }
    return placed;
  }

  function spawnPickup(forcedKind = null) {
    // Secret documents are exclusively building loot; roadside spawning is
    // forbidden even when a caller supplies a forced kind.
    if (forcedKind === 'secret_documents') return false;
    const roll = random(), unlockedCount = game.unlocked.filter(Boolean).length;
    // Keep the former document probability in the health-supply share so the
    // road encounter table retains its total pickup frequency.
    const ammoEnd = 0.14 + (0.48 - 0.14) * 0.95 - 0.015; // -1.5 percentage points versus R26
    const ammoBeltEnd = ammoEnd + (0.505 - 0.48) * 0.95;
    const armorEnd = ammoBeltEnd + (0.635 - 0.505);
    const weaponBaseEnd = 0.885 + Math.max(0, 4 - unlockedCount) * 0.035;
    const weaponEnd = armorEnd + (weaponBaseEnd - 0.635) * 0.95;
    const kind = forcedKind || (roll < 0.14 ? 'health' : roll < ammoEnd ? 'ammo' : roll < ammoBeltEnd ? 'ammo_belt'
      : roll < armorEnd ? 'armor' : roll < weaponEnd ? 'weapon' : 'grenade');
    const x = width + 80;
    if (game.pickups.some(p => Math.abs((p.x + p.w * 0.5) - (x + 15)) < 105)) return false;
    if (kind !== 'weapon') {
      const item = { x, y: ground - 34, w: 30, h: 30, kind,
        value: kind === 'secret_documents' ? 6000 : undefined, bob: rand(0, 6) };
      return addPickupSafely(item);
    }
    // Every still-locked weapon, including the unique Tesla Gun, can be rolled
    // at any distance. Rarity weights keep Tesla uncommon without a fixed unlock
    // threshold or a guaranteed milestone drop.
    const weights = [1, .92, .82, .72, .48, .34, .18];
    const candidates = weights.map((weight, index) => ({ index, weight }))
      .filter(entry => !game.unlocked[entry.index]);
    // Once the arsenal is complete, weapons do not respawn until the player
    // explicitly drops one and clears its unlocked flag.
    if (!candidates.length) return false;
    const pool = candidates;
    const totalWeight = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let ticket = random() * totalWeight;
    let weapon = pool[pool.length - 1].index;
    for (const entry of pool) {
      ticket -= entry.weight;
      if (ticket < 0) { weapon = entry.index; break; }
    }
    return addPickupSafely({ x, y: ground - 34, w: 30, h: 30,
      kind: 'weapon', weapon, bob: rand(0, 6), unique: weapon === 6 });
  }

  return Object.freeze({ spawnAreaClear, addPickupSafely, spawnCover, spawnObstacle, spawnEncounter, spawnPickup });
}

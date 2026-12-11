import { createExteriorWindowObjects } from './exterior-window-system.js';
import { findPickupPlacement } from './pickup-placement.js';
import { resolveBuildingSpawnX } from './building-placement.js';
import { chooseWithReducedSpawnShare, DOG_SPAWN_CHANCE_REDUCTION } from '../core/encounter-balance.js';

const MUTANT_TYPES = Object.freeze([3, 4, 9, 13]);
const pick = (items, random) => items[Math.min(items.length - 1, Math.max(0, Math.floor(random() * items.length)))];

/** Preserves the Bastion guard archetype weights while slightly lowering dog selection. */
export function chooseGarrisonGuardType(random = Math.random) {
  return chooseWithReducedSpawnShare([0, 1, 2, 7, 8, 12], 7, random, DOG_SPAWN_CHANCE_REDUCTION);
}
function shuffled(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Building garrison and guaranteed item placement, preserving the v12 tables. */
export function createBuildingPopulationSystem({
  game, width = 1280, ground = 590, random = Math.random,
  rand = (a, b) => a + random() * (b - a),
  createBuildingBlueprint, chooseBuildingType, spawnEnemy
} = {}) {
  if (!game || typeof createBuildingBlueprint !== 'function' || typeof spawnEnemy !== 'function') {
    throw new TypeError('building population system requires state, blueprint and enemy-spawn dependencies');
  }

  function pushPickupSafely(pickup, floorY = ground) {
    const item = { ...pickup, y: Math.min(pickup.y, floorY - pickup.h - 4) };
    const placed = findPickupPlacement(item, { obstacles: game.obstacles || [], covers: game.covers || [], ground, searchRadius: 144, searchStep: 12 });
    if (!placed) return false; game.pickups.push(placed); return true;
  }

  function spawnBuilding(forcedType = null, xOffset = 220) {
    game.obstacles ||= [];
    if (!Number.isFinite(xOffset)) throw new TypeError('building spawn offset must be finite');
    const buildingType = forcedType == null ? chooseBuildingType(random) : Number(forcedType);
    if (!Number.isInteger(buildingType) || buildingType < 0 || buildingType > 9) throw new RangeError('unknown building archetype: ' + forcedType);
    const id = game.buildingSerial++;
    const single = buildingType === 2 || buildingType === 5 || buildingType === 7 || buildingType === 8;
    const proposedX = width + xOffset;
    const building = createBuildingBlueprint(id, proposedX, buildingType, ground, random);
    const x = resolveBuildingSpawnX(proposedX, building.w, game.buildings || [], 112, game.covers || []);
    building.x = x;
    const w = building.w;
    const floorYs = building.floorYs;
    game.buildings.push(building);
    const archiveAlreadySpawned = (game.buildings || []).some(item => item !== building && item.buildingType === 6 && item.secretRoom);
    if (buildingType === 6 && !archiveAlreadySpawned) {
      const floorIndex = 2, floorY = floorYs[floorIndex];
      const portalWidth = 46;
      const wall = { id: `secret-archive-wall-${id}`, type: 'secret_weak_wall', x: x + 179 - portalWidth * .5,
        y: floorY - 122, w: portalWidth, h: 122, hp: 9, maxHp: 9, floorY, floorIndex,
        buildingId: id, dead: false, hitFlash: 0, secretArchive: true, portalWidth };
      building.secretRoom = { id: `black-sun-archive-${id}`, floor: floorIndex,
        left: 28, right: 230, wallX: 179, portalWidth, top: floorY - 126, bottom: floorY,
        wallId: wall.id, wallDestroyed: false, rewardGuaranteed: true };
      game.obstacles.push(wall);
      // The room's lectern is centred at building.x + 129. Its 48px tabletop
      // sits at floorY - 57; the document icon is 28px tall including its
      // lower edge, so this exact anchor makes the folder rest on the table.
      // Keep it static rather than bobbing through the tabletop.
      const documentId = `secret-documents-${id}`;
      if (!game.pickups.some(item => item.secretArchiveId === building.secretRoom.id && item.kind === 'secret_documents' && !item.dead && !item.gone)) {
        game.pickups.push({ id: documentId, x: x + 115, y: floorY - 84, w: 28, h: 26, kind: 'secret_documents',
          value: 6000, bob: 0, stayOnSurface: true, buildingId: id, floorIndex,
          secretArchiveId: building.secretRoom.id, guaranteed: true, onTable: true, dead: false, gone: false });
      }
    }
    // A single Luger suppressor is hidden in the factory or on the upper floor
    // of the three-storey keep. Once picked up, later eligible buildings won't duplicate it.
    const suppressorAvailable = game.weapons?.[0]?.suppressed !== true &&
      !game.pickups.some(item => item.kind === 'luger_suppressor' && !item.gone);
    if (suppressorAvailable && (buildingType === 1 || buildingType === 6)) {
      const floorIndex = buildingType === 6 ? 2 : 1;
      const localX = buildingType === 6 ? 770 : 670;
      pushPickupSafely({ x: x + localX, y: floorYs[floorIndex] - 42, w: 30, h: 24,
        kind: 'luger_suppressor', bob: rand(0, 6), buildingId: id }, floorYs[floorIndex]);
    }
    // Street-facing breakable glass is a world obstacle, independent of the
    // existing decorative windows rendered inside each room.
    game.obstacles.push(...createExteriorWindowObjects(building));
    if (buildingType === 5) {
      // Roof command cabin: an independent projectile target anchored to the bunker roof.
      game.obstacles.push({ id: `radio-control-center-${id}`, type: 'radio_control_center',
        x: x + building.w * 0.5 - 62, y: building.top - 54, w: 124, h: 54,
        hp: 6, maxHp: 6, buildingId: id, floorY: ground, phase: rand(0, Math.PI * 2), dead: false });
    }
    let spawned = 0;

    if (buildingType === 9) {
      // Iron Bastion: seven total defenders, with at least two randomly chosen
      // mutant archetypes. Both their floor and room position vary per spawn.
      const slots = shuffled([
        { dx: 132, floor: 0 }, { dx: 286, floor: 0 }, { dx: 760, floor: 0 }, { dx: 930, floor: 0 },
        { dx: 160, floor: 1 }, { dx: 720, floor: 1 }, { dx: 930, floor: 1 }
      ], random);
      const mutantSlotIndices = new Set(shuffled([0, 1, 2, 3, 4, 5, 6], random).slice(0, 2 + Math.floor(random() * 2)));
      const guards = slots.map((slot, index) => ({
        ...slot,
        type: mutantSlotIndices.has(index) ? pick(MUTANT_TYPES, random) : chooseGarrisonGuardType(random)
      }));
      for (const guard of guards) {
        const enemy = spawnEnemy(0, guard.type, { x: x + guard.dx, floorY: floorYs[guard.floor],
          floorIndex: guard.floor, buildingId: id, ignoreCap: true });
        if (enemy) { enemy.garrison = true; spawned++; }
      }
      pushPickupSafely({ x: x + 220, y: floorYs[0] - 34, w: 28, h: 28, kind: 'ammo', bob: rand(0, 6), buildingId: id }, floorYs[0]);
      pushPickupSafely({ x: x + 820, y: floorYs[1] - 34, w: 28, h: 28, kind: 'health', bob: rand(0, 6), buildingId: id }, floorYs[1]);
      game.notice = 'ЖЕЛЕЗНЫЙ БАСТИОН · ДО 7 ЗАЩИТНИКОВ · МИНИМУМ 2 МУТАНТА';
    } else if (buildingType === 6) {
      const garrison = [
        { type: 0, dx: 145, floor: 0 }, { type: 1, dx: 900, floor: 0 },
        { type: 5, dx: 165, floor: 1 }, { type: 4, dx: 500, floor: 1 }, { type: 8, dx: 970, floor: 1 },
        { type: 2, dx: 252, floor: 2 }, { type: 1, dx: 930, floor: 2 }
      ];
      const mutantGuard = garrison.find(guard => guard.type === 4);
      if (mutantGuard) {
        mutantGuard.type = pick(MUTANT_TYPES, random);
        // Keep the citadel's two top-floor defenders as a fixed navigation
        // landmark; the roaming mutant can vary between the lower galleries.
        mutantGuard.floor = Math.min(1, Math.floor(random() * Math.min(2, floorYs.length)));
        const safeSlots = [120, 330, 430, 700, 810, 1080].filter(dx =>
          garrison.every(other => other === mutantGuard || other.floor !== mutantGuard.floor || Math.abs(other.dx - dx) >= 112));
        mutantGuard.dx = pick(safeSlots.length ? safeSlots : [700], random);
      }
      for (const guard of garrison) {
        const enemy = spawnEnemy(0, guard.type, { x: x + guard.dx, floorY: floorYs[guard.floor], floorIndex: guard.floor, buildingId: id, ignoreCap: true });
        if (enemy) { enemy.garrison = true; spawned++; }
      }
      pushPickupSafely({ x: x + 235, y: floorYs[0] - 30, w: 28, h: 28, kind: 'ammo', bob: rand(0, 6), buildingId: id }, floorYs[0]);
      pushPickupSafely({ x: x + 840, y: floorYs[1] - 30, w: 28, h: 28, kind: 'health', bob: rand(0, 6), buildingId: id }, floorYs[1]);
      pushPickupSafely({ x: x + 600, y: floorYs[2] - 30, w: 28, h: 28, kind: 'armor', bob: rand(0, 6), buildingId: id }, floorYs[2]);
      game.notice = 'ЧЁРНАЯ ЦИТАДЕЛЬ · 7 ЗАЩИТНИКОВ · ТУРЕЛЬ И МУТАНТ';
    } else if (single) {
      const mutantTypes = MUTANT_TYPES;
      const otherTypes = [0, 1, 2, 3, 4, 8];
      const guaranteedMutant = mutantTypes[Math.floor(random() * mutantTypes.length)];
      const types = [guaranteedMutant,
        otherTypes[Math.floor(random() * otherTypes.length)],
        otherTypes[Math.floor(random() * otherTypes.length)]];
      const slots = shuffled([130, 445, 535], random);
      for (let i = 0; i < 3; i++) {
        const enemy = spawnEnemy(0, types[i], { x: x + slots[i], floorY: ground, buildingId: id, ignoreCap: true });
        if (enemy) { enemy.garrison = true; spawned++; }
      }
      if (buildingType === 8) {
        game.obstacles ||= [];
        for (const [index, offset] of [170, 470, 770].entries()) {
          game.obstacles.push({ id: `tesla-generator-${id}-${index + 1}`, type: 'tesla_generator',
            x: x + offset - 35, y: ground, w: 70, h: 112, hp: 8, maxHp: 8,
            phase: rand(0, Math.PI * 2), buildingId: id, floorY: ground, dead: false });
        }
      }
      pushPickupSafely({ x: x + 220, y: ground - 45, w: 28, h: 28, kind: 'ammo', bob: rand(0, 6), buildingId: id }, ground);
      game.notice = buildingType === 5
        ? 'РАДИОБУНКЕР · ДО 3 ЗАЩИТНИКОВ · МУТАНТЫ ОБНАРУЖЕНЫ'
        : buildingType === 7
          ? 'ЖЕЛЕЗОЛИТЕЙНЫЙ ЦЕХ · ДО 3 ЗАЩИТНИКОВ · МУТАНТЫ ОБНАРУЖЕНЫ'
          : buildingType === 8
            ? 'ЛАБОРАТОРИЯ ТЕСЛА · ДО 3 ЗАЩИТНИКОВ · МУТАНТЫ ОБНАРУЖЕНЫ'
            : 'ОДНОЭТАЖНЫЙ БЛОК · ДО 3 ЗАЩИТНИКОВ · МУТАНТЫ ОБНАРУЖЕНЫ';
    } else {
      const total = buildingType === 1 ? 6 : 5;
      const humanCount = total - 1;
      const humanTypes = buildingType === 1 ? [1, 2, 8, 0, 12]
        : buildingType === 3 ? [0, 3, 8, 12]
          : buildingType === 4 ? [1, 2, 8, 12] : [0, 1, 2, 8, 12];
      const slots = buildingType === 3
        ? [{ dx: 120, floor: 0 }, { dx: 365, floor: 0 }, { dx: 630, floor: 0 }, { dx: 180, floor: 1 }, { dx: 500, floor: 1 }]
        : buildingType === 4
          ? [{ dx: 145, floor: 0 }, { dx: 430, floor: 0 }, { dx: 760, floor: 0 }, { dx: 225, floor: 1 }, { dx: 650, floor: 1 }]
          : [{ dx: 92, floor: 0 }, { dx: 330, floor: 0 }, { dx: 560, floor: 0 }, { dx: 205, floor: 1 }, { dx: 455, floor: 1 }];
      const garrison = slots.slice(0, humanCount).map(slot => ({
        type: humanTypes[Math.floor(random() * humanTypes.length)], ...slot
      }));
      garrison.push({ type: pick(MUTANT_TYPES, random), dx: w - 145, floor: 1, isMutant: true });
      const mutant = garrison[garrison.length - 1];
      mutant.floor = floorYs.length - 1;
      const safeMutantSlots = [w - 145, w - 230, w - 320].filter(dx =>
        dx > building.stairEnd + 72 && garrison.every(other => other === mutant || other.floor !== mutant.floor || Math.abs(other.dx - dx) >= 112));
      mutant.dx = pick(safeMutantSlots.length ? safeMutantSlots : [w - 145], random);
      let stairNudge = 0;
      for (const guard of garrison) {
        let spawnX = x + guard.dx;
        // Never spawn enemies on the stair entrance/exit — nudge them past it
        if (guard.dx >= building.stairStart && guard.dx <= building.stairEnd) {
          stairNudge += 50;
          spawnX = x + building.stairEnd + stairNudge;
          if (spawnX > x + building.w - 40) {
            spawnX = x + building.stairStart - 40 - stairNudge;
          }
        }
        let enemy = spawnEnemy(0, guard.type, {
          x: spawnX, floorY: floorYs[guard.floor], floorIndex: guard.floor, buildingId: id, ignoreCap: true
        });
        if (!enemy && guard.isMutant) {
          for (const dx of shuffled([w - 145, w - 230, w - 320], random)) {
            if (dx <= building.stairEnd + 72) continue;
            enemy = spawnEnemy(0, guard.type, { x: x + dx, floorY: floorYs[guard.floor],
              floorIndex: guard.floor, buildingId: id, ignoreCap: true });
            if (enemy) break;
          }
        }
        if (enemy) { enemy.garrison = true; spawned++; }
      }
      pushPickupSafely({ x: x + 170, y: ground - 30, w: 28, h: 28, kind: 'health', bob: rand(0, 6), buildingId: id }, ground);
      pushPickupSafely({ x: x + 360, y: floorYs[1] - 30, w: 28, h: 28, kind: 'ammo', bob: rand(0, 6), buildingId: id }, floorYs[1]);
      game.notice = (buildingType === 1 ? 'ПРОМЫШЛЕННЫЙ КОРПУС'
        : buildingType === 3 ? 'ГОТИЧЕСКАЯ ЧАСОВНЯ'
          : buildingType === 4 ? 'КОМАНДНЫЙ СКЛЕП' : 'КАЗАРМЫ') + ' · ' + spawned + ' ЗАЩИТНИКОВ';
    }

    building.remaining = spawned;
    const roll = random();
    const treasure = roll < 0.18 ? { kind: 'gold', value: 250 }
      : roll < 0.35 ? { kind: 'gold_idol', value: 420 }
        : roll < 0.52 ? { kind: 'gold_watch', value: 540 }
          : roll < 0.69 ? { kind: 'gold_reliquary', value: 760 }
            : roll < 0.86 ? { kind: 'gold_crown', value: 980 } : { kind: 'gold_black_sun', value: 1320 };
    pushPickupSafely({ x: x + w * 0.58, y: floorYs[0] - 30, w: 30, h: 30,
      ...treasure, bob: rand(0, 6), buildingId: id });
    return building;
  }

  return Object.freeze({ spawnBuilding });
}

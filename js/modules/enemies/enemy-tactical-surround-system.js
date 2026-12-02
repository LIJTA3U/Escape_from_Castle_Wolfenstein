import { FLANK_ELIGIBLE_TYPES } from './enemy-flank-planner.js';
import { findPlayerCover, isCoveredFromEnemy } from '../world/cover-system.js';
import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';

const MAX_FLANKERS_PER_COVER = 3;
const MIN_THREATS_TO_COORDINATE = 2;
const MAX_THREAT_RANGE = 1040;

/** Assigns up to three flank slots while the player is crouched behind a field cover. */
export function createEnemyTacticalSurroundSystem({ ground = 590, maxFlankers = MAX_FLANKERS_PER_COVER,
  minThreats = MIN_THREATS_TO_COORDINATE, maxRange = MAX_THREAT_RANGE } = {}) {
  const capacity = Math.max(1, Math.min(MAX_FLANKERS_PER_COVER, Math.floor(maxFlankers) || MAX_FLANKERS_PER_COVER));
  const minimum = Math.max(2, Math.floor(minThreats) || MIN_THREATS_TO_COORDINATE);
  let coordinatedCover = null;
  let assignedFlankers = new Set();

  function coordinate({ enemies = [], player, covers = [], ssRoles = new Map() } = {}) {
    if (!Array.isArray(enemies) || !player) return { cover: null, flankers: [], threats: 0 };
    for (const enemy of enemies) {
      if (!enemy || enemy.dead) continue;
      // Generic obstacle passing is not tactical encirclement. It remains available
      // unless an actual player cover is being coordinated below.
      enemy.tacticalFlankAllowed = true;
      enemy.tacticalRole = 'pressure';
      enemy.tacticalCoverId = null;
    }

    const cover = player.crouch ? findPlayerCover(player, covers) : null;
    if (!cover || cover.blocksActors === false) {
      coordinatedCover = null;
      assignedFlankers = new Set();
      return { cover: null, flankers: [], threats: 0 };
    }
    if (cover !== coordinatedCover) {
      coordinatedCover = cover;
      assignedFlankers = new Set();
    }
    const playerFloor = getPlayerLogicalFloorY(player, ground);
    const playerCenter = player.x + player.w * .5;
    const threats = enemies.filter(enemy => {
      if (!enemy || enemy.dead || enemy.buildingId || enemy.worldOccludedByBuildingId) return false;
      if (!FLANK_ELIGIBLE_TYPES.includes(enemy.type)) return false;
      if (enemy.type === 8 && (ssRoles.get(enemy)?.role ?? enemy.ssRole) !== 'flanker') return false;
      if (Math.abs((enemy.floorY ?? ground) - playerFloor) > 72) return false;
      if (Math.abs((enemy.x + enemy.w * .5) - playerCenter) > maxRange) return false;
      const dogHasTrack = enemy.type === 7 && enemy.dogAlerted &&
        (enemy.dogTargetSource === 'scent' || enemy.dogTargetSource === 'sight' ||
          String(enemy.dogTargetSource || '').startsWith('sound:'));
      const hasConfirmedVisual = (enemy.visualContactTimer || 0) > 0;
      if (enemy.type === 7 ? !dogHasTrack : !hasConfirmedVisual) return false;
      return isCoveredFromEnemy(player, covers, enemy.x + enemy.w * .5, { groundY: ground });
    });

    // A lone attacker holds pressure. A single combatant never circles the player's cover.
    if (threats.length < minimum) {
      // A tracked dog can route around the cover on its own. It still cannot
      // claw/destroy that cover; its only valid attack is a bite after sighting.
      const soloDogs = threats.filter(enemy => enemy.type === 7);
      if (soloDogs.length) {
        for (const enemy of threats) {
          enemy.tacticalFlankAllowed = soloDogs.includes(enemy);
          enemy.tacticalRole = soloDogs.includes(enemy) ? 'flanker' : 'pressure';
          enemy.tacticalCoverId = cover.id ?? null;
        }
        for (const dog of soloDogs) assignedFlankers.add(dog);
        return { cover, flankers: soloDogs, threats: threats.length, capacity, assigned: assignedFlankers.size };
      }
      for (const enemy of threats) { enemy.tacticalFlankAllowed = false; enemy.tacticalRole = 'pressure'; enemy.tacticalCoverId = cover.id ?? null; }
      return { cover, flankers: [], threats: threats.length };
    }

    const existing = threats.filter(enemy => assignedFlankers.has(enemy) || enemy.flankPlan?.cover === cover || enemy.flankClearedCover === cover);
    const distanceToCover = enemy => Math.abs((enemy.x + enemy.w * .5) - (cover.x + cover.w * .5));
    const ordered = [...threats].sort((a, b) => {
      const aExisting = existing.includes(a) ? 0 : 1;
      const bExisting = existing.includes(b) ? 0 : 1;
      return aExisting - bExisting || distanceToCover(a) - distanceToCover(b) || a.type - b.type;
    });
    // A flanker slot is consumed for the whole encounter at this cover. If an
    // assigned actor dies or loses line of sight, a fourth actor does not take
    // its place and turn the defence into an endless chain of flankers.
    for (const enemy of ordered) {
      if (assignedFlankers.size >= capacity) break;
      if (!assignedFlankers.has(enemy)) assignedFlankers.add(enemy);
    }
    const selected = threats.filter(enemy => assignedFlankers.has(enemy));
    for (const enemy of threats) {
      enemy.tacticalFlankAllowed = assignedFlankers.has(enemy);
      enemy.tacticalRole = assignedFlankers.has(enemy) ? 'flanker' : 'pressure';
      enemy.tacticalCoverId = cover.id ?? null;
    }
    return { cover, flankers: selected, threats: threats.length, capacity, assigned: assignedFlankers.size };
  }

  return Object.freeze({ coordinate, maxFlankers: capacity });
}

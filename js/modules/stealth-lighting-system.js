import { findPlayerCover } from './cover-system.js';
import { getSearchlightPose, pointInSearchlight } from './spotlight-system.js';

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));
const LIGHT_DECOR = Object.freeze({ wall_torch: { radius: 190, power: 74 }, candelabra: { radius: 170, power: 68 },
  chandelier: { radius: 245, power: 82 }, signal_lamp: { radius: 215, power: 91 } });

/**
 * Dynamic light exposure for stealth. It combines interior ambience, nearby
 * fixture pools, active hazards, searchlight cones, cover shadows and flashes.
 * It returns a gameplay exposure value used by PlayerSignatureSystem and the
 * enemy vision range, not merely a renderer tint.
 */
export function createStealthLightingSystem({
  ground = 590,
  getPose = getSearchlightPose,
  isPointInSearchlight = pointInSearchlight,
  isWorldBlocked = () => false
} = {}) {
  if (typeof getPose !== 'function' || typeof isPointInSearchlight !== 'function' || typeof isWorldBlocked !== 'function') {
    throw new TypeError('StealthLightingSystem requires searchlight and occlusion functions');
  }
  let latest = Object.freeze({ exposure: 38, source: 'ambient', inShadow: false, inSearchlight: false });

  function update({ player, game = {}, covers = game.covers || [], buildings = game.buildings || [],
    obstacles = game.obstacles || [], visualFx = game.visualFx || [], clock = game.gameClock || 0 } = {}) {
    if (!player) return latest;
    const px = player.x + (player.w || 0) * .5;
    const py = player.y - (player.crouch ? 22 : 42);
    const floorY = Number.isFinite(player.y) ? player.y : ground;
    const floorIndex = Math.max(0, Math.floor(Number(player.floorIndex) || 0));
    const room = buildings.find(building => !building.dead && px > building.x + 20 && px < building.x + building.w - 20 &&
      Math.abs((building.floorYs?.[floorIndex] ?? floorY) - floorY) < 70);

    let exposure = room ? 17 : 39;
    let source = room ? 'dark interior' : 'ambient';
    const cover = findPlayerCover(player, covers);
    if (cover && !player.peekState?.active) {
      exposure -= cover.high ? 17 : 10;
      source = 'cover shadow';
    }

    // Architectural fixtures create overlapping local light pools. Only props
    // on the player's current floor contribute to the current room's visibility.
    if (room) {
      for (const decor of room.interiorLayout?.decor || []) {
        const light = LIGHT_DECOR[decor.kind];
        if (!light || decor.floor !== floorIndex) continue;
        const dx = px - (room.x + decor.center);
        const dy = py - (floorY - (decor.kind === 'candelabra' ? 45 : 105));
        const distance = Math.hypot(dx, dy);
        if (distance >= light.radius) continue;
        const strength = light.power * (1 - distance / light.radius) ** .68;
        if (strength > exposure) { exposure = strength; source = decor.kind.replace('_', ' '); }
      }
    }

    // Searchlights produce full exposure only when their cone reaches the player
    // through unobstructed space; an intervening building or solid cover keeps
    // the player in shadow.
    let inSearchlight = false;
    for (const obstacle of obstacles) {
      if (!obstacle || obstacle.dead) continue;
      if (obstacle.type === 'searchlight' || obstacle.type === 'searchlight_arc') {
        const pose = getPose(obstacle, clock, ground);
        const target = { x: px, y: py };
        const inPrimary = isPointInSearchlight(target, pose, 520, Math.PI / 2);
        const inSecondary = obstacle.type === 'searchlight_arc' &&
          isPointInSearchlight(target, { ...pose, angle: pose.secondaryAngle, x: pose.x + 18 }, 520, Math.PI / 2);
        if ((inPrimary || inSecondary) && !isWorldBlocked(pose.x, pose.y, px, py, floorY, obstacle)) {
          inSearchlight = true;
          exposure = 100;
          source = 'searchlight';
          break;
        }
      } else if (obstacle.active && (obstacle.type === 'flame' || obstacle.type === 'electric')) {
        const ox = obstacle.x + obstacle.w * .5;
        const oy = ground - obstacle.h * .65;
        const distance = Math.hypot(px - ox, (py - oy) * .72);
        const radius = obstacle.type === 'flame' ? 210 : 150;
        if (distance < radius && !isWorldBlocked(ox, oy, px, py, floorY, obstacle)) {
          const strength = (obstacle.type === 'flame' ? 72 : 54) * (1 - distance / radius);
          if (strength > exposure) { exposure = strength; source = obstacle.type; }
        }
      }
    }

    // Explosions, Tesla discharges and muzzle flashes briefly illuminate nearby
    // actors. The temporary pulse decays in the owning effects system.
    for (const fx of visualFx) {
      if (!fx || !(fx.life > 0) || !Number.isFinite(fx.x) || !Number.isFinite(fx.y)) continue;
      const kind = String(fx.kind || '');
      const radius = Number(fx.radius) || (kind.toLowerCase().includes('tesla') ? 155 : 110);
      if (!/(explosion|blast|tesla|muzzle|flash|railHit)/i.test(kind)) continue;
      const distance = Math.hypot(px - fx.x, py - fx.y);
      if (distance >= radius * 1.65) continue;
      const strength = clamp(88 * (1 - distance / (radius * 1.65)) * Math.min(1, fx.life / .12));
      if (strength > exposure) { exposure = strength; source = 'transient flash'; }
    }

    const inShadow = exposure < 27 && !inSearchlight;
    latest = Object.freeze({ exposure: Math.round(clamp(exposure)), source, inShadow, inSearchlight, inBuilding: !!room });
    return latest;
  }

  function getState() { return latest; }
  function reset() { latest = Object.freeze({ exposure: 38, source: 'ambient', inShadow: false, inSearchlight: false }); }
  return Object.freeze({ update, getState, reset });
}

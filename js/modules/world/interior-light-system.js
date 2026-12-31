import { INTERIOR_LIGHT_KIND_SET, INTERIOR_SWITCHABLE_LIGHT_KIND_SET, getInteriorLightWorldPosition, createInteriorLightBreakEffect } from './interior-light-fixtures.js';
const LIGHT_KINDS = INTERIOR_LIGHT_KIND_SET;
const SWITCHABLE_LIGHT_KINDS = INTERIOR_SWITCHABLE_LIGHT_KIND_SET;

/** Low-noise switch interaction and destructible electrical fixtures. */
export function createInteriorLightSystem({ game, getPlayer = () => game?.player, tone = () => {}, emitNoise = () => {} } = {}) {
  if (!game || typeof getPlayer !== 'function' || typeof emitNoise !== 'function') throw new TypeError('InteriorLightSystem requires game state and a player getter');

  function findNearest(maxDistance = 58) {
    const player = getPlayer();
    if (!player) return null;
    const px = player.x + (player.w || 0) * .5;
    const floorIndex = Math.max(0, Math.floor(Number(player.floorIndex) || 0));
    let best = null;
    for (const building of game.buildings || []) {
      if (!building || building.dead || px < building.x - 12 || px > building.x + building.w + 12) continue;
      for (const fixture of building.interiorLayout?.decor || []) {
        if (!SWITCHABLE_LIGHT_KINDS.has(fixture.kind) || fixture.floor !== floorIndex || fixture.broken) continue;
        const distance = Math.abs(px - (building.x + fixture.center));
        if (distance > maxDistance || (best && distance >= best.distance)) continue;
        best = { building, fixture, distance, floorIndex };
      }
    }
    return best;
  }

  function interact() {
    const match = findNearest();
    if (!match) return false;
    const { building, fixture, floorIndex } = match;
    if (building.powerDisabled === true) { game.notice = 'ЭЛЕКТРОПИТАНИЕ ОТКЛЮЧЕНО'; return false; }
    fixture.active = fixture.active === false;
    game.notice = fixture.active ? 'ОСВЕЩЕНИЕ ВКЛЮЧЕНО' : 'ОСВЕЩЕНИЕ ВЫКЛЮЧЕНО · ВЫ В ТЕНИ';
    // A close relay click can be heard by a nearby guard, but its short range
    // makes careful switching viable from shadow or cover.
    const anchor = getInteriorLightWorldPosition(building, fixture);
    emitNoise({ type: 'noise', kind: 'light-switch', source: 'player',
      x: anchor?.x ?? building.x + fixture.center, y: anchor?.y ?? (building.floorYs?.[floorIndex] ?? game.player.y) - 70,
      floorY: building.floorYs?.[floorIndex] ?? game.player.y, radius: 86, intensity: .3, life: .45,
      buildingId: building.id ?? null, floorIndex });
    tone(fixture.active ? 510 : 310, .035, 'triangle', .008);
    game.visualFx?.push({ kind: fixture.active ? 'interiorLightOn' : 'interiorLightOff',
      x: match.building.x + fixture.center, y: (match.building.floorYs?.[fixture.floor] ?? game.player.y) - 78,
      life: .16, max: .16, radius: 22 });
    return true;
  }

  function damage(fixture, projectile, impact) {
    if (!fixture || !LIGHT_KINDS.has(fixture.kind) || fixture.broken) return false;
    fixture.active = false;
    fixture.broken = true;
    const building = (game.buildings || []).find(item => item.interiorLayout?.decor?.includes(fixture));
    const floorIndex = Math.max(0, Math.floor(Number(fixture.floor) || 0));
    const anchor = building ? getInteriorLightWorldPosition(building, fixture) : null;
    const x = Number.isFinite(impact?.x) ? impact.x : (anchor?.x ?? fixture.x);
    const y = Number.isFinite(impact?.y) ? impact.y : (anchor?.y ?? fixture.y);
    game.visualFx?.push(createInteriorLightBreakEffect(fixture, x, y));
    emitNoise({ type: 'noise', kind: 'light-shatter', source: 'player', x, y,
      floorY: anchor?.floorY ?? game.player?.y ?? 590, radius: 310, intensity: .8, life: 2.4,
      buildingId: building?.id ?? null, floorIndex });
    game.notice = 'ВНУТРЕННИЙ СВЕТИЛЬНИК РАЗБИТ';
    tone(128, .075, 'triangle', .032); tone(760, .035, 'square', .012);
    return true;
  }

  return Object.freeze({ findNearest, interact, damage });
}

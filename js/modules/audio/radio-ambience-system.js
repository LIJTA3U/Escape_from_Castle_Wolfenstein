/** Spatial radio-room ambience for the radio relay bunker. */
export function createRadioAmbienceSystem({ game, getPlayer = () => game?.player,
  playRadioBurst = () => {}, ground = 590, random = Math.random,
  minInterval = 7.5, maxInterval = 12 } = {}) {
  if (!game || typeof getPlayer !== 'function' || typeof playRadioBurst !== 'function') {
    throw new TypeError('Radio ambience requires game state, a player accessor and an audio callback');
  }
  if (!(minInterval > 0) || !(maxInterval >= minInterval)) throw new RangeError('Invalid radio ambience interval');
  let activeBuildingId = null;
  let untilBurst = 0;

  function findOccupiedRadioBunker(player) {
    if (!player || player.windowExitTransit || player.climbTargetY != null || player.stairBuildingId != null) return null;
    const centerX = player.x + (player.w || 0) * .5;
    return (game.buildings || []).find(building => {
      if (building?.buildingType !== 5 || !Number.isFinite(building.x) || !Number.isFinite(building.w)) return false;
      const floorY = building.floorYs?.[0] ?? ground;
      return centerX > building.x + 34 && centerX < building.x + building.w - 34 &&
        Math.abs((player.y ?? ground) - floorY) <= 42 && (player.floorIndex ?? 0) === 0;
    }) || null;
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Radio ambience dt must be finite and non-negative');
    const building = findOccupiedRadioBunker(getPlayer());
    if (!building) {
      activeBuildingId = null;
      untilBurst = 0;
      return false;
    }
    if (activeBuildingId !== building.id) {
      activeBuildingId = building.id;
      untilBurst = 0.9;
    }
    untilBurst -= dt;
    if (untilBurst <= 0) {
      playRadioBurst({ buildingId: building.id, x: building.x + building.w * .5, floorY: building.floorYs?.[0] ?? ground });
      const roll = Math.max(0, Math.min(1, Number(random()) || 0));
      untilBurst = minInterval + roll * (maxInterval - minInterval);
    }
    return true;
  }

  function reset() { activeBuildingId = null; untilBurst = 0; }
  return Object.freeze({ update, reset, get activeBuildingId() { return activeBuildingId; } });
}

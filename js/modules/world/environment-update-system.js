/** Scroll, animate, perceive and retire world-environment entities once per simulation step. */
export function createEnvironmentUpdateSystem({
  game,
  worldSpawnSystem,
  scanSearchlights,
  getPlayerTarget,
  getSearchlightPose,
  pointInSearchlight,
  isWorldBlocked,
  emitPerceptionEvent = () => {},
  ground = 590,
  width = 1280
} = {}) {
  if (!game || !worldSpawnSystem || typeof worldSpawnSystem.updateObstacleAnimation !== 'function' ||
      typeof scanSearchlights !== 'function' || typeof getPlayerTarget !== 'function' ||
      typeof getSearchlightPose !== 'function' || typeof pointInSearchlight !== 'function' ||
      typeof isWorldBlocked !== 'function') {
    throw new TypeError('Environment update system requires world, spawn and perception dependencies');
  }

  function compactInPlace(items, keep) {
    let write = 0;
    for (let read = 0; read < items.length; read += 1) {
      const item = items[read];
      if (!keep(item)) continue;
      items[write++] = item;
    }
    items.length = write;
  }

  function update({ dt, scroll } = {}) {
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll)) {
      throw new RangeError('Environment update requires finite dt and scroll');
    }
    for (const collection of [game.covers, game.obstacles, game.pickups, game.hazards]) {
      for (const entity of collection) entity.x -= scroll;
    }

    for (const cover of game.covers) {
      if (cover.hitFlash > 0) cover.hitFlash = Math.max(0, cover.hitFlash - dt * 3.2);
    }

    for (const obstacle of game.obstacles) {
      if ((obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center') && obstacle.dead) {
        obstacle.deadTimer = Math.max(0, (obstacle.deadTimer || 0) - dt);
      }
    }
    worldSpawnSystem.updateObstacleAnimation(dt, game.obstacles);
    scanSearchlights({
      game,
      dt,
      clock: game.gameClock,
      ground,
      getPlayerTarget,
      getPose: getSearchlightPose,
      pointInSearchlight,
      isWorldBlocked,
      emitEvent: emitPerceptionEvent
    });

    // Remove out-of-range entities only after all movement/perception work is complete.
    // Compaction preserves collection identity for systems holding the live arrays.
    compactInPlace(game.covers, cover => cover.x + cover.w > -20);
    compactInPlace(game.obstacles, obstacle => (!obstacle.dead || obstacle.type === 'tesla_generator' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall' || ((obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall') && obstacle.deadTimer > 0)) && obstacle.x + obstacle.w > -40 &&
      (obstacle.keepInsideBuilding || obstacle.type === 'tesla_generator' || obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall' || !game.buildings.some(building => obstacle.x < building.x + building.w && obstacle.x + obstacle.w > building.x)));
    compactInPlace(game.pickups, pickup => pickup.x + pickup.w > -30);
    compactInPlace(game.buildings, building => building.x + building.w > -width - 200);
  }

  return Object.freeze({ update });
}

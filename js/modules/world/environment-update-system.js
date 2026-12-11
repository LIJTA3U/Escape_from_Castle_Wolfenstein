import { createEnvironmentSoundSystem } from './environment-sound-system.js';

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
  updateMG42Emplacements = () => {},
  ground = 590,
  width = 1280
} = {}) {
  if (!game || !worldSpawnSystem || typeof worldSpawnSystem.updateObstacleAnimation !== 'function' ||
      typeof scanSearchlights !== 'function' || typeof getPlayerTarget !== 'function' ||
      typeof getSearchlightPose !== 'function' || typeof pointInSearchlight !== 'function' ||
      typeof isWorldBlocked !== 'function') {
    throw new TypeError('Environment update system requires world, spawn and perception dependencies');
  }

  const environmentSoundSystem = createEnvironmentSoundSystem({ game, ground, emitNoise: emitPerceptionEvent });

  function compactInPlace(items, keep) {
    let write = 0;
    for (let read = 0; read < items.length; read += 1) {
      const item = items[read];
      if (!keep(item)) continue;
      items[write++] = item;
    }
    items.length = write;
  }

  function syncAttachedExteriorWindows() {
    const buildings = game.buildings || [];
    const byId = new Map(buildings.map(building => [building.id, building]));
    for (const obstacle of game.obstacles || []) {
      if (obstacle?.type !== 'exterior_window') continue;
      const owner = byId.get(obstacle.buildingId);
      if (!owner || !Array.isArray(owner.floorYs)) { obstacle.dead = true; obstacle.deadTimer = 0; continue; }
      const localX = Number.isFinite(obstacle.localX) ? obstacle.localX : obstacle.x - owner.x;
      const floorIndex = Math.max(1, Math.min(owner.floorYs.length - 1, Math.floor(Number(obstacle.floorIndex) || 1)));
      const floorY = owner.floorYs[floorIndex];
      if (!Number.isFinite(localX) || !Number.isFinite(floorY)) { obstacle.dead = true; obstacle.deadTimer = 0; continue; }
      obstacle.localX = localX;
      obstacle.floorIndex = floorIndex;
      obstacle.floorY = floorY;
      obstacle.x = owner.x + localX;
      obstacle.y = floorY - (Number(obstacle.h) || 108) - 4;
    }
    for (const building of buildings) {
      for (const opening of building.brokenExteriorWindows || []) {
        const floorIndex = Math.max(1, Math.min((building.floorYs?.length || 2) - 1, Math.floor(Number(opening.floorIndex) || 1)));
        const floorY = building.floorYs?.[floorIndex];
        if (!Number.isFinite(floorY)) continue;
        opening.floorIndex = floorIndex;
        opening.floorY = floorY;
        opening.y = floorY - (Number(opening.h) || 108) - 4;
      }
    }
  }

  function update({ dt, scroll } = {}) {
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll)) {
      throw new RangeError('Environment update requires finite dt and scroll');
    }
    for (const collection of [game.covers, game.pickups, game.hazards]) {
      for (const entity of collection) entity.x -= scroll;
    }
    for (const entity of game.obstacles) {
      if (entity.type !== 'exterior_window') entity.x -= scroll;
    }
    // Building motion is advanced in a different world phase. Re-anchor after
    // all spawning so windows cannot lag behind a newly spawned/moved facade.
    syncAttachedExteriorWindows();

    for (const cover of game.covers) {
      if (cover.hitFlash > 0) cover.hitFlash = Math.max(0, cover.hitFlash - dt * 3.2);
    }

    for (const obstacle of game.obstacles) {
      if ((obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center') && obstacle.dead) {
        obstacle.deadTimer = Math.max(0, (obstacle.deadTimer || 0) - dt);
      }
      if (obstacle.type === 'mg42_nest' && !obstacle.dead && obstacle.hitFlash > 0) {
        obstacle.hitFlash = Math.max(0, obstacle.hitFlash - dt);
      }
    }
    worldSpawnSystem.updateObstacleAnimation(dt, game.obstacles);
    updateMG42Emplacements(dt);
    syncAttachedExteriorWindows();
    environmentSoundSystem.update(dt);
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
    compactInPlace(game.obstacles, obstacle => {
      const player = game.player;
      const playerOnBypass = obstacle.type === 'bypass_route' && player &&
        player.x + (player.w || 0) > obstacle.x - 12 && player.x < obstacle.x + obstacle.w + 12 &&
        Math.abs((player.y || 0) - (obstacle.platformY || 0)) < 14;
      const keepSecretRoom = obstacle.type === 'secret_weak_wall' && obstacle.dead &&
        game.buildings.some(building => building.secretRoom?.wallDestroyed &&
          Math.abs((building.x + (building.secretRoom.wallX || 179)) - (player?.x || 0)) < 50 * 5);
      return (!obstacle.dead || obstacle.type === 'tesla_generator' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall' || ((obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall' || obstacle.type === 'mg42_nest') && obstacle.deadTimer > 0)) &&
      (playerOnBypass || keepSecretRoom || obstacle.x + obstacle.w > -40) &&
      (obstacle.keepInsideBuilding || obstacle.type === 'tesla_generator' || obstacle.type === 'exterior_window' || obstacle.type === 'radio_control_center' || obstacle.type === 'secret_weak_wall' || !game.buildings.some(building => obstacle.x < building.x + building.w && obstacle.x + obstacle.w > building.x));
    });
    compactInPlace(game.pickups, pickup => {
      if (pickup.x + pickup.w > -30) return true;
      if (!pickup.buildingId) return false;
      const building = game.buildings.find(item => item.id === pickup.buildingId);
      const player = game.player;
      if (!building || !player) return false;
      const playerBox = { x: player.x, w: player.w || 0 };
      return playerBox.x + playerBox.w > building.x - 24 && playerBox.x < building.x + building.w + 24;
    });
    compactInPlace(game.buildings, building => {
      const portalX = building.x + (building.secretRoom?.wallX || 179);
      const playerX = Number(game.player?.x) || 0;
      const secretRoomGrace = !!building.secretRoom?.wallDestroyed && Math.abs(portalX - playerX) <= 2500;
      return building.x + building.w > -width - 200 || secretRoomGrace;
    });
    syncAttachedExteriorWindows();
  }

  return Object.freeze({ update, soundSystem: environmentSoundSystem });
}

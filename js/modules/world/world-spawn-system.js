/**
 * Owns distance/time driven world spawning and animated obstacle state.
 * All gameplay callbacks and state access are injected by the game coordinator.
 */
export function createWorldSpawnSystem({ getState, random, rand, spawnEncounter, spawnCover, spawnPickup, spawnBuilding }) {
  if (!getState || !random || !rand || !spawnEncounter || !spawnCover || !spawnPickup || !spawnBuilding) {
    throw new TypeError('WorldSpawnSystem requires state access and spawn callbacks');
  }
  let pickupTimer = rand(4.8, 6.4);
  // Null/undefined means a placement was rejected; only concrete objects or true count as success.
  const succeeded = result => result != null && result !== false;

  return {
    resetSpawning() { pickupTimer = rand(3.8, 5.2); },
    updateSpawning(dt) {
      const s = getState();
      const inStorySetPieceBand = s.mode === 'story' && (
        (s.distance >= 5850 && s.distance <= 6550) || (s.distance >= 7000 && s.distance <= 8000) || (s.distance >= 8400 && s.distance <= 9900)
      );
      if (inStorySetPieceBand) {
        // Authored Totenkopf, river and Story-only sawmill set pieces own these
        // intervals (the sawmill band covers the entire 8500 m authored scene); don't layer random encounters, cover, pickups or buildings.
        s.spawnTimer = Math.max(s.spawnTimer || 0, .8);
        s.coverTimer = Math.max(s.coverTimer || 0, .8);
        pickupTimer = Math.max(pickupTimer, 1.2);
        s.healthNext = Math.max(s.healthNext || 0, s.distance + 420);
        s.nextBuildingDistance = Math.max(s.nextBuildingDistance || 0, s.distance + 520);
        return;
      }
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const placed = succeeded(spawnEncounter());
        s.spawnTimer = (placed ? rand(2.05, 3.05) : rand(2.6, 4.0)) * .97 / (1 + Math.min(.28, s.distance / 11000));
      }
      s.coverTimer -= dt;
      if (s.coverTimer <= 0) {
        if (random() < .45) {
          const placed = succeeded(spawnCover());
          s.coverTimer = placed ? rand(1.85, 3.05) : rand(.55, .9);
        } else {
          s.coverTimer = rand(1.85, 3.05);
        }
      }
      if (s.distance >= s.healthNext) {
        const placed = succeeded(spawnPickup('health'));
        s.healthNext = s.distance + (placed ? rand(620, 920) : rand(130, 210));
      }
      // General supply drops were previously never scheduled: only guaranteed
      // health was spawned. Add a separate, spaced roadside supply cadence.
      pickupTimer -= dt;
      if (pickupTimer <= 0) {
        // The MP-43 bayonet is a rare optional attachment: one 1% roll per
        // ordinary roadside supply opportunity, never a guaranteed timed drop.
        const bayonetEligible = s.unlocked?.[3] && s.player?.hasMp43Bayonet !== true;
        const pickupKind = bayonetEligible && random() < .01 ? 'mp43_bayonet' : undefined;
        const placed = succeeded(spawnPickup(pickupKind));
        pickupTimer = placed ? rand(6.2, 8.6) : rand(.7, 1.15);
      }
      if (s.distance >= s.nextBuildingDistance) {
        const placed = succeeded(spawnBuilding());
        s.nextBuildingDistance = s.distance + (placed ? rand(930, 1280) : rand(180, 260));
      }
    },
    updateObstacleAnimation(dt, obstacles) {
      for (const obstacle of obstacles) {
        if (obstacle.type === 'vertical_platform' || obstacle.type === 'fortress_lift' || obstacle.type === 'clockwork_lift') {
          if (obstacle.staircase) {
            obstacle.previousPlatformY = obstacle.platformY;
            continue;
          }
          obstacle.previousPlatformY = obstacle.platformY;
          obstacle.phase += dt * (obstacle.platformSpeed || .82);
          obstacle.platformY = obstacle.platformBaseY -
            (0.5 + 0.5 * Math.sin(obstacle.phase)) * (obstacle.platformTravel || 116);
          if (obstacle.id) {
            for (const pickup of getState().pickups || []) {
              if (pickup.platformId === obstacle.id) pickup.y = obstacle.platformY - 34;
            }
          }
        } else {
          obstacle.phase += dt * 2.6;
          if (obstacle.hitFlash > 0) obstacle.hitFlash = Math.max(0, obstacle.hitFlash - dt * 3.2);
          if (obstacle.type === 'electric') obstacle.active = obstacle.disabledPermanently ? false : Math.sin(obstacle.phase) > -.18;
          else if (obstacle.type === 'flame') obstacle.active = Math.sin(obstacle.phase * 1.25) > .12;
        }
      }
    }
  };
}

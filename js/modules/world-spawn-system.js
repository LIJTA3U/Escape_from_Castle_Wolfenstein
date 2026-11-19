/**
 * Owns distance/time driven world spawning and animated obstacle state.
 * All gameplay callbacks and state access are injected by the game coordinator.
 */
export function createWorldSpawnSystem({ getState, random, rand, spawnEncounter, spawnCover, spawnPickup, spawnBuilding }) {
  if (!getState || !random || !rand || !spawnEncounter || !spawnCover || !spawnPickup || !spawnBuilding) {
    throw new TypeError('WorldSpawnSystem requires state access and spawn callbacks');
  }
  return {
    updateSpawning(dt) {
      const s = getState();
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        spawnEncounter();
        s.spawnTimer = rand(2.45, 3.8) * .97 / (1 + Math.min(.28, s.distance / 11000));
      }
      s.coverTimer -= dt;
      if (s.coverTimer <= 0) {
        if (random() < .8) spawnCover();
        s.coverTimer = rand(2.4, 4.2);
      }
      if (s.distance >= s.healthNext) {
        spawnPickup('health');
        s.healthNext = s.distance + rand(620, 920);
      }
      if (s.distance >= s.nextBuildingDistance) {
        spawnBuilding();
        s.nextBuildingDistance = s.distance + rand(1050, 1450);
      }
    },
    updateObstacleAnimation(dt, obstacles) {
      for (const obstacle of obstacles) {
        if (obstacle.type === 'vertical_platform') {
          obstacle.previousPlatformY = obstacle.platformY;
          obstacle.phase += dt * (obstacle.platformSpeed || .82);
          obstacle.platformY = obstacle.platformBaseY -
            (0.5 + 0.5 * Math.sin(obstacle.phase)) * (obstacle.platformTravel || 116);
        } else {
          obstacle.phase += dt * 2.6;
          if (obstacle.type === 'electric') obstacle.active = Math.sin(obstacle.phase) > -.18;
          else if (obstacle.type === 'flame') obstacle.active = Math.sin(obstacle.phase * 1.25) > .12;
        }
      }
    }
  };
}

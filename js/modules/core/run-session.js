/** Owns the deterministic reset boundary for a new run. */
export function createRunSession({
  game,
  createPlayerState,
  playerStart = { x: 210, y: 590 },
  runSeedManager,
  resetRandomStreams,
  progressionSystem,
  noDamageKillStreak,
  worldSpawnSystem,
  dogPerceptionSystem,
  inputCommands,
  weapons,
  weaponDefinitions,
  initialWeaponReloads = () => 0,
  resetWeaponRuntime,
  resetRuntimeSystems = [],
  updateHud
} = {}) {
  const required = [game, createPlayerState, runSeedManager, resetRandomStreams,
    progressionSystem, noDamageKillStreak, weapons, weaponDefinitions, resetWeaponRuntime];
  if (required.some(value => value == null) || typeof createPlayerState !== 'function' ||
      typeof updateHud !== 'function') {
    throw new TypeError('RunSession is missing required dependencies');
  }

  function reset() {
    worldSpawnSystem?.resetSpawning?.();
    dogPerceptionSystem?.clear?.();
    for (const resetSystem of resetRuntimeSystems) {
      if (typeof resetSystem === 'function') resetSystem();
      else resetSystem?.resetForRun?.();
    }
    progressionSystem.reset();
    noDamageKillStreak.reset();
    resetRandomStreams(runSeedManager.beginRun());

    game.player = createPlayerState(playerStart);
    game.distance = 0;
    game.score = 0;
    game.runKills = 0;
    game.worldSpeed = 0;
    game.worldOffset = 0;
    game.runCharge = 0;
    game.spawnTimer = 1.2;
    game.coverTimer = 2.5;
    game.healthNext = 520;
    game.nextBuildingDistance = 520;
    game.buildingSerial = 1;
    game.flash = 0;
    game.shake = 0;

    for (const field of [
      'enemies', 'covers', 'obstacles', 'pickups', 'bullets', 'enemyBullets',
      'hazards', 'particles', 'muzzleFlashes', 'visualFx', 'drops', 'buildings'
    ]) game[field] = [];
    game.exitWallBlocked = false;
    game.secretWallBlocked = false;
    game.blockedOuterDoor = null;
    game.obstacles.push({ id: 'starting-secret-exit', type: 'secret_exit',
      x: playerStart.x - 220, y: playerStart.y, w: 210, h: 280, phase: 0,
      decorative: false, solidForPlayer: true, dead: false });

    game.unlocked = [true, false, false, false, false, false, false];
    game.weaponIndex = 0;
    game.mouseAim = null;
    game.mouseAimActive = false;
    Object.keys(game.keys).forEach(key => delete game.keys[key]);
    inputCommands?.releaseAll?.();
    weapons.forEach((weapon, index) => resetWeaponRuntime(
      weapon,
      weaponDefinitions[index],
      { reloads: initialWeaponReloads(index) }
    ));
    game.attackCooldown = 0;
    game.meleeCooldown = 0;
    game.damageCooldown = 0;
    game.gameClock = 0;
    game.hudTimer = 0;
    game.notice = '';
    updateHud();
  }

  return Object.freeze({ reset });
}

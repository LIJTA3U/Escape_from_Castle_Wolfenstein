const WAVES = Object.freeze([
  Object.freeze({ id: 'totenkopf-alert-local-01', trigger: 'full-alert', enemyTypes: Object.freeze([0, 1, 2]), coordinated: false }),
  Object.freeze({ id: 'totenkopf-perimeter-radio-01', trigger: 'outer-compound', enemyTypes: Object.freeze([1, 3]), coordinated: true })
]);

/** Finite, save-backed wave scheduler; actual actor placement stays in EnemySpawnSystem. */
export function createReinforcementWaveDirector({
  campaignSave,
  spawnEnemy,
  getGame = () => ({}),
  width = 1280,
  ground = 590,
  onWave = () => {}
} = {}) {
  if (!campaignSave || typeof campaignSave.getState !== 'function' || typeof campaignSave.markWaveLaunched !== 'function' || typeof spawnEnemy !== 'function') {
    throw new TypeError('ReinforcementWaveDirector requires campaign save and shared enemy spawner');
  }
  const waves = new Map(WAVES.map(wave => [wave.id, wave]));

  function conditionsMet(wave, state) {
    if (wave.trigger === 'full-alert') return ['FULL_ALERT', 'EVACUATION'].includes(state.alertState);
    if (wave.trigger === 'outer-compound') return state.escape.outerCompoundEntered && state.alertState === 'EVACUATION';
    return false;
  }

  function spawnWave(wave, state) {
    const game = getGame();
    if (wave.coordinated && state.optional.radioCentreDestroyed) {
      campaignSave.markWaveCancelled(wave.id);
      onWave(wave.id, 'cancelled-radio-destroyed', 0);
      return 0;
    }
    // Record before spawning. A reload or duplicate update can never launch
    // this finite wave a second time, even if placement is temporarily blocked.
    if (!campaignSave.markWaveLaunched(wave.id)) return 0;
    let spawned = 0;
    wave.enemyTypes.forEach((type, index) => {
      const actor = spawnEnemy(260 + index * 96, type, {
        floorY: ground,
        floorIndex: 0,
        ignoreCap: false,
        allowVisibleSpawn: false
      });
      if (!actor) return;
      actor.storyWaveId = wave.id;
      actor.storyAlertInformed = true;
      actor.alerted = true;
      actor.awarenessState = 'search';
      actor.lastKnownPlayer = null;
      actor.investigateX = (game.player?.x || 220) + 360 + index * 54;
      actor.investigateY = ground;
      actor.investigateFloorY = ground;
      actor.investigateTimer = Math.max(Number(actor.investigateTimer) || 0, 5.5);
      spawned++;
    });
    if (spawned === 0) campaignSave.markWaveCompleted(wave.id);
    onWave(wave.id, spawned ? 'launched' : 'completed-empty', spawned);
    return spawned;
  }

  function update() {
    const state = campaignSave.getState();
    for (const wave of WAVES) {
      const ledger = state.reinforcementWaves;
      if (ledger.launched.includes(wave.id) || ledger.completed.includes(wave.id) || ledger.cancelled.includes(wave.id)) continue;
      if (wave.coordinated && state.optional.radioCentreDestroyed && conditionsMet(wave, state)) {
        campaignSave.markWaveCancelled(wave.id);
        onWave(wave.id, 'cancelled-radio-destroyed', 0);
      } else if (conditionsMet(wave, state)) {
        spawnWave(wave, state);
      }
    }
    const live = getGame().enemies || [];
    const after = campaignSave.getState().reinforcementWaves;
    for (const id of after.launched) {
      if (after.completed.includes(id)) continue;
      if (!live.some(enemy => !enemy.dead && enemy.storyWaveId === id)) campaignSave.markWaveCompleted(id);
    }
  }

  return Object.freeze({ update, getWaves: () => WAVES });
}

export const TOTENKOPF_REINFORCEMENT_WAVES = WAVES;

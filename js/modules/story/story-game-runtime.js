import { createStoryRuntime } from './story-runtime.js';
import { createTotenkopfBaseRuntime } from './totenkopf-base-system.js';
import { createStoryRiverSystem } from './story-river-system.js';
import { createStorySawmillSystem } from './story-sawmill-system.js';
import { createReinforcementWaveDirector } from './reinforcement-wave-director.js';
import { createKesslerFinalSceneSystem } from './kessler-final-scene.js';
import { createScribeBridgeBossSystem } from './scribe-bridge-boss.js';
import { captureCampaignWorldSnapshot, isValidCampaignWorldSnapshot, restoreCampaignWorldSnapshot } from './checkpoint-world-snapshot.js';


/** Resolve legacy checkpoint metadata and snapshot-less 2 km autosaves. */
export function getLegacyCheckpointRestorePlan(save = {}) {
  const id = save?.checkpointId;
  const checkpointDistance = Number(save.checkpointState?.distance) || 0;
  const autosave = save?.autosaveState || {};
  const autosaveDistance = Number(autosave.distance) || 0;
  const autosaveMilestone = Number(autosave.milestone) || 0;
  // Autosave metadata is durable progress even when its optional world snapshot
  // was rejected by the storage budget or corrupted during a browser shutdown.
  if (autosaveMilestone >= 2000 && autosaveDistance > checkpointDistance) {
    return {
      id: typeof id === 'string' && id ? id : 'perimeter-approach',
      distance: autosaveDistance,
      floorIndex: Math.max(0, Math.min(3, Math.floor(Number(autosave.floorIndex) || 0))),
      playerY: Number.isFinite(Number(autosave.playerY)) ? Number(autosave.playerY) : 590,
      phase: typeof autosave.phase === 'string' ? autosave.phase : (save.phase || 'approach'),
      source: 'autosave'
    };
  }
  if (!id || typeof id !== 'string' || id === 'perimeter-approach') return null;
  const savedDistance = checkpointDistance;
  if (id.startsWith('totenkopf-')) return { id, distance: Math.max(6000, Math.min(6500, savedDistance || 6000)) };
  if (id === 'river-approach') return { id, distance: Math.max(7000, Math.min(7999, savedDistance || 7100)) };
  if (id === 'river-opposite-bank') return { id, distance: Math.max(7800, Math.min(8499, savedDistance || 8000)) };
  if (id === 'sawmill-arrival') return { id, distance: Math.max(8500, Math.min(9200, savedDistance || 8550)) };
  return null;
}

/** Story-specific composition stays separate from the browser/runtime coordinator. */
export function createStoryGameplayRuntime({
  game, progressionSystem, eventJournal, documentRef, windowRef, storage = null,
  width, ground, spawnBuilding, spawnEnemy, perceptionEventBus,
  playerBox, rectHit, createPlayerState, getSeed, setSeed,
  addParticles = () => {}, tone = () => {}, playExplosion = () => {}, setNotice = () => {},
  playWaterSound = () => {}, playWindSound = () => {}, playChainSound = () => {},
  playSawmillWood = () => {}, playSawmillMechanism = () => {},
  playAchievementSound = () => {}, playScribeVoice = () => {}, setInputLock = () => {}, setSceneMix = () => {},
  pauseGame = () => {}, onChapterResults = () => {}, playCinematicCue = () => {}, updateStoryAudio = () => {}, isPositionSafe = () => true,
  hasLineOfSight = () => true
} = {}) {
  let waves = null;
  let alertTonePlayed = false;
  const doorKey = (building, door) => `totenkopf:${building.storyRole}:${door.floor}:${Math.round(door.x)}`;
  function restoreLockdownDoors() {
    const records = new Map((storyRuntime?.getCampaignSave?.().lockdown?.doors || []).map(item => [item.id, item]));
    for (const building of game.buildings || []) {
      if (building.storyFacilityId !== 'totenkopf') continue;
      for (const door of building.doors || []) {
        const record = records.get(doorKey(building, door));
        if (!record) continue;
        door.open = record.open;
        door.storyLocked = record.locked;
        door.storyLockdownManaged = true;
      }
    }
  }
  function applyFullAlertLockdown() {
    const saved = storyRuntime?.getCampaignSave?.();
    if (!saved) return;
    if (saved.lockdown?.doors?.length) {
      restoreLockdownDoors();
    } else {
      const records = [];
      const roleDoors = role => (game.buildings || []).find(building =>
        building.storyFacilityId === 'totenkopf' && building.storyRole === role)?.doors || [];
      const industrial = roleDoors('industrial-approach');
      const tesla = roleDoors('tesla-laboratory');
      const command = roleDoors('rocket-command');
      const setDoor = (role, door, changes = {}) => {
        if (!door) return;
        const open = changes.open ?? door.open;
        const locked = changes.locked ?? false;
        const building = (game.buildings || []).find(item => item.storyFacilityId === 'totenkopf' && item.storyRole === role);
        if (!building) return;
        door.open = open;
        door.storyLocked = locked;
        door.storyLockdownManaged = true;
        records.push({ id: doorKey(building, door), open: door.open === true, closed: !door.open, locked: door.storyLocked === true });
      };
      // Lock a pair of interior doors, but leave another door in each block usable.
      setDoor('industrial-approach', industrial.find(door => !door.outer && door.floor === 0), { open: false, locked: true });
      const teslaInterior = tesla.filter(door => !door.outer && door.floor === 0);
      setDoor('tesla-laboratory', teslaInterior[0], { open: false, locked: true });
      if (teslaInterior[1]) setDoor('tesla-laboratory', teslaInterior[1], { open: true, locked: false });
      // Two real exterior openings remain usable as distinct exits from the complex.
      setDoor('industrial-approach', industrial.find(door => door.outer && door.x < 100), { open: true, locked: false });
      setDoor('rocket-command', command.find(door => door.outer && door.x > 500), { open: true, locked: false });
      storyRuntime.debug.setLockdownState({ doors: records, searchlightsActive: true, emergencyLighting: true });
      restoreLockdownDoors();
    }
    for (const obstacle of game.obstacles || []) {
      if (obstacle.storyFacilityId === 'totenkopf' && ['searchlight', 'searchlight_arc'].includes(obstacle.type)) {
        obstacle.storySearchMode = true;
      }
    }
    const beaconSpecs = [
      ['totenkopf-command-alert-beacon', 'rocket-command', 115],
      ['totenkopf-radio-alert-beacon', 'radio-bunker', 148]
    ];
    for (const [id, role, offset] of beaconSpecs) {
      if ((game.obstacles || []).some(item => item.id === id)) continue;
      const building = (game.buildings || []).find(item => item.storyFacilityId === 'totenkopf' && item.storyRole === role);
      if (!building) continue;
      game.obstacles.push({ id, type: 'story_alarm_beacon', x: building.x + offset,
        y: (building.top ?? 270) - 24, w: 42, h: 24, storyFacilityId: 'totenkopf',
        decorative: true, keepInsideBuilding: true, dead: false, phase: offset * .01 });
    }
  }
  const storyRuntime = createStoryRuntime({
    gameState: game, progressionSystem, eventJournal, documentRef, windowRef, storage, playAchievementSound,
    onCheckpointActivated: (checkpointId, context = {}) => {
      const checkpointLabels = {
        'totenkopf-main-control-room': 'КПП',
        'totenkopf-emergency-evacuation': 'ЭВАКУАЦИЯ',
        'totenkopf-outer-compound': 'ПЕРИМЕТР',
        'river-approach': 'РЕКА',
        'river-opposite-bank': 'БЕРЕГ',
        'sawmill-arrival': 'ЛЕСОПИЛКА'
      };
      const id = `story-checkpoint-${checkpointId}`;
      const playerX = Number(game.player?.x) || 0;
      const playerFloor = Number.isFinite(context.playerY) ? context.playerY : (game.player?.y ?? ground);
      let beacon = (game.obstacles || []).find(item => item.id === id);
      const created = !beacon;
      if (!beacon) {
        beacon = { id, type: 'story_checkpoint_beacon', x: playerX + (game.player?.w || 42) + 52,
          y: playerFloor - 78, w: 30, h: 78, floorY: playerFloor, floorIndex: context.floorIndex || 0,
          label: checkpointLabels[checkpointId] || 'CHECKPOINT', checkpointId,
          storyPersistent: true, storySetPiece: true, decorative: true, keepInsideBuilding: true, dead: false };
        game.obstacles.push(beacon);
      } else {
        Object.assign(beacon, { x: playerX + (game.player?.w || 42) + 52, y: playerFloor - 78,
          floorY: playerFloor, floorIndex: context.floorIndex || 0,
          label: checkpointLabels[checkpointId] || beacon.label, dead: false });
      }
      if (created) game.visualFx?.push({ kind: 'checkpointActivated', x: beacon.x + beacon.w * .5,
        y: beacon.y + 16, life: 1.15, max: 1.15, radius: 48 });
      game.notice = `КОНТРОЛЬНАЯ ТОЧКА · ${beacon.label}`;
      return captureCampaignWorldSnapshot(game, { width, seed: getSeed?.() ?? null });
    },
    onAutosaveActivated: () => captureCampaignWorldSnapshot(game, { width, seed: getSeed?.() ?? null }),
    onAutosaveSaved: milestone => {
      setNotice(`АВТОСОХРАНЕНИЕ · ${milestone} М`, 1.8);
    },
    onAlertStateChanged: (alertState, previous, context) => {
      const emergencyLightingActive = ['FULL_ALERT', 'EVACUATION'].includes(alertState);
      if (emergencyLightingActive) {
        applyFullAlertLockdown();
        if (alertState === 'FULL_ALERT' && !alertTonePlayed) {
          alertTonePlayed = true;
          tone(212, .42, 'sawtooth', .035);
          tone(148, .28, 'sawtooth', .025);
        }
        waves?.update?.();
      }
      eventJournal?.record?.('totenkopf-full-alert-response', { alertState, previous, context });
    }
  });
  const ledger = {
    getState: () => storyRuntime.getCampaignSave(),
    markWaveLaunched: id => storyRuntime.debug.markWaveLaunched(id),
    markWaveCompleted: id => storyRuntime.debug.markWaveCompleted(id),
    markWaveCancelled: id => storyRuntime.debug.markWaveCancelled(id)
  };
  waves = createReinforcementWaveDirector({
    campaignSave: ledger, spawnEnemy, getGame: () => game, width, ground,
    onWave: (id, status, count) => eventJournal?.record?.('story-reinforcement-wave', { id, status, count })
  });
  const base = createTotenkopfBaseRuntime({
    game, spawnBuilding, spawnEnemy, storyRuntime, perceptionEventBus, ground, documentRef,
    addParticles, tone, playExplosion, setNotice
  });
  const river = createStoryRiverSystem({ game, storyRuntime, width, ground, getPlayerBox: playerBox, rectHit, tone,
    playWaterSound, playWindSound, playChainSound, documentRef, setNotice });
  let sawmill = null;
  const finalScene = createKesslerFinalSceneSystem({
    game, storyRuntime, getKessler: () => sawmill?.getKessler?.() || null,
    getPlayerBox: playerBox, isPositionSafe, hasLineOfSight, setInputLock, setSceneMix, playCinematicCue,
    pauseGame, onChapterResults, onNotice: setNotice, documentRef, width, ground
  });
  sawmill = createStorySawmillSystem({ game, storyRuntime, width, ground, getPlayerBox: playerBox, rectHit,
    playWoodSound: playSawmillWood, playMechanismSound: playSawmillMechanism, documentRef, setNotice,
    onStartKesslerScene: () => finalScene.start() });
  const scribeBoss = createScribeBridgeBossSystem({ game, storyRuntime, river, spawnEnemy, playerBox, rectHit,
    addParticles, tone, setNotice, ground, progressionSystem, playVoice: playScribeVoice,
    onAchievementUnlocked: achievement => storyRuntime.notifyAchievement(achievement) });

  function update(dt = 0) {
    if (finalScene.active) { finalScene.update(dt); return; }
    if (finalScene.resumePending && finalScene.resume()) { finalScene.update(dt); return; }
    base.update(dt);
    river.update(dt);
    scribeBoss.update(dt);
    sawmill.update(dt);
    updateStoryAudio(dt);
    waves.update();
  }
  function updateCinematic(dt = 0) { finalScene.update(dt); }
  function restoreCheckpoint() {
    let save = storyRuntime.getCampaignSave();
    let checkpointSnapshot = save.checkpointState?.worldSnapshot;
    let autosaveSnapshot = save.autosaveState?.worldSnapshot;
    if (autosaveSnapshot && !isValidCampaignWorldSnapshot(autosaveSnapshot)) {
      storyRuntime.debug.clearAutosaveSnapshot?.();
      save = storyRuntime.getCampaignSave();
      autosaveSnapshot = null;
    }
    if (checkpointSnapshot && !isValidCampaignWorldSnapshot(checkpointSnapshot)) {
      // A structurally corrupt v1 snapshot is discarded before any game state mutates.
      storyRuntime.debug.clearCheckpointSnapshot?.();
      save = storyRuntime.getCampaignSave();
      checkpointSnapshot = null;
    }
    const checkpointDistance = Number(save.checkpointState?.distance) || 0;
    const autosaveDistance = Number(save.autosaveState?.distance) || 0;
    const useAutosave = !!autosaveSnapshot && autosaveDistance > checkpointDistance;
    let snapshot = useAutosave ? autosaveSnapshot : checkpointSnapshot;
    if (!snapshot) {
      // A fresh campaign has no checkpoint. A snapshot-less autosave, however,
      // is still a valid durable position and must not be mistaken for a fresh run.
      const plan = getLegacyCheckpointRestorePlan(save);
      if (!plan) return false;
      game.distance = plan.distance;
      if (plan.source === 'autosave' && typeof plan.phase === 'string') {
        storyRuntime.debug.restorePhase?.(plan.phase);
      }
      // Distance advances by 0.075 per world pixel; reconstruct the parallax
      // phase deterministically when an older save has no serialized worldOffset.
      game.worldOffset = Math.max(0, plan.distance / .075);
      game.worldSpeed = 0;
      if (game.player) {
        game.player.hp = Math.max(1, Number(game.player.maxHp) || 100);
        game.player.y = plan.playerY ?? ground - (plan.floorIndex || 0) * 156;
        game.player.onGround = true;
        game.player.vy = 0;
        game.player.floorIndex = plan.floorIndex || 0;
      }
      // The authored world is rebuilt from campaign facts and the saved distance.
      // This recreates the Totenkopf/river/sawmill systems without replaying objectives.
      base.update(0);
      river.update(0);
      sawmill.update(0);
      const emergencyLightingActive = ['FULL_ALERT', 'EVACUATION'].includes(save.alertState);
      if (emergencyLightingActive) applyFullAlertLockdown();
      if (plan.source === 'autosave') {
        // Never roll the semantic checkpoint backwards just because a periodic
        // autosave has no world blob. Re-adopt the rebuilt set-pieces directly.
        base.adoptRestoredWorld();
        river.update(0);
        sawmill.adoptRestoredWorld();
        sawmill.update(0);
        waves.update();
        finalScene.resume();
        return true;
      }
      // R30–R32 stored campaign facts/checkpoint IDs but not a serialized world.
      // Rebuild the nearest authored band and upgrade it with a checkpoint snapshot.
      storyRuntime.debug.activateCheckpoint(plan.id, {
        distance: game.distance, floorIndex: game.player?.floorIndex || 0,
        playerY: game.player?.y ?? ground
      });
      save = storyRuntime.getCampaignSave();
      snapshot = save.checkpointState?.worldSnapshot;
      if (!snapshot) {
        base.adoptRestoredWorld();
        river.update(0);
        sawmill.adoptRestoredWorld();
        sawmill.update(0);
        waves.update();
        finalScene.resume();
        return true;
      }
    }
    const restored = restoreCampaignWorldSnapshot(game, snapshot, {
      createPlayerState, setSeed, campaign: save
    });
    if (!restored) return false;
    // Older/partial snapshots may omit authored facilities. Rebuild the
    // deterministic Totenkopf set-piece from campaign facts before re-adopting.
    if (!base.adoptRestoredWorld()) {
      base.update(0);
      base.adoptRestoredWorld();
    }
    river.update(0);
    sawmill.adoptRestoredWorld();
    sawmill.update(0);
    waves.update();
    finalScene.resume();
    const emergencyLightingActive = ['FULL_ALERT', 'EVACUATION'].includes(save.alertState);
    if (emergencyLightingActive) applyFullAlertLockdown();
    return true;
  }
  return Object.freeze({
    storyRuntime,
    debug: Object.freeze({
      spawnTotenkopf: () => base.debugSpawn(),
      spawnRocketSilo: () => { const buildings = base.debugSpawn(); return buildings.find(item => item.storyRole === 'rocket-command') || null; },
      spawnRiver: () => river.debugSpawn(),
      spawnSawmill: () => sawmill.debugSpawn(),
      spawnKessler: () => sawmill.debugSpawn({ includeKessler: true }).kessler,
      spawnScribeEndless: () => scribeBoss.debugSpawnEndless(),
      getScribeStatus: () => scribeBoss.getSnapshot(),
      getStatus: () => Object.freeze({ campaign: storyRuntime.getCampaignSave(), base: base.getSnapshot(), river: river.getSnapshot(), sawmill: sawmill.getSnapshot() })
    }),
    base,
    river,
    sawmill,
    waves,
    finalScene,
    update,
    updateCinematic,
    restoreCheckpoint,
    handleInteract: () => base.handleInteract() || river.handleInteract() || scribeBoss.handleInteract() || sawmill.handleInteract(),
    skipScene: () => finalScene.skip(),
    isCinematicActive: () => finalScene.active,
    getSceneSnapshot: () => finalScene.getSnapshot(),
    scribeBoss,
    resetForRun: () => scribeBoss.resetForRun(),
    dispose: () => { finalScene.dispose(); scribeBoss.dispose(); base.dispose(); river.dispose(); sawmill.dispose(); storyRuntime.dispose(); }
  });
}

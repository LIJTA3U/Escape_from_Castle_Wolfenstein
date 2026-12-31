export const CAMPAIGN_SAVE_STORAGE_KEY = 'escape-from-castle-wolfenstein.campaign.v1';
export const CAMPAIGN_SAVE_BACKUP_KEY = `${CAMPAIGN_SAVE_STORAGE_KEY}.backup`;
export const CAMPAIGN_SAVE_VERSION = 5;

const clone = value => JSON.parse(JSON.stringify(value));
const safeStringArray = value => Array.isArray(value)
  ? [...new Set(value.filter(item => typeof item === 'string' && item.length > 0))]
  : [];
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const ALERT_STATES = new Set(['NORMAL', 'SUSPICIOUS', 'FULL_ALERT', 'EVACUATION']);
const CHECKPOINTS = new Set([
  'perimeter-approach', 'totenkopf-main-control-room', 'totenkopf-emergency-evacuation',
  'totenkopf-outer-compound', 'river-approach', 'river-opposite-bank', 'sawmill-arrival'
]);

export const DEFAULT_CAMPAIGN_SAVE = Object.freeze({
  version: CAMPAIGN_SAVE_VERSION,
  chapterId: 'chapter-1',
  checkpointId: 'perimeter-approach',
  checkpointState: Object.freeze({ chapterId: 'chapter-1', checkpointId: 'perimeter-approach', distance: 0, floorIndex: 0, playerY: 590, worldSnapshot: null }),
  autosaveState: Object.freeze({ milestone: 0, distance: 0, floorIndex: 0, playerY: 590, phase: 'approach', worldSnapshot: null }),
  phase: 'approach',
  alertState: 'NORMAL',
  main: Object.freeze({
    rocketControlReached: false,
    selfDestructArmed: false,
    rocketDestroyed: false,
    rocketLaunchPrevented: false
  }),
  escape: Object.freeze({
    outerCompoundEntered: false,
    outerCompoundReached: false,
    routeId: null,
    riverApproachReached: false,
    riverCrossed: false,
    riverCrossedDistance: 0,
    alternateRouteStarted: false,
    alternateRouteCompleted: false
  }),
  optional: Object.freeze({
    teslaGeneratorDestroyed: false,
    radioCentreDestroyed: false
  }),
  reinforcementWaves: Object.freeze({ launched: Object.freeze([]), completed: Object.freeze([]), cancelled: Object.freeze([]) }),
  lockdown: Object.freeze({ doors: Object.freeze([]), searchlightsActive: false, emergencyLighting: false }),
  river: Object.freeze({ approachReached: false, crossed: false, riverCrossedDistance: 0, alternateRouteStarted: false, alternateRouteCompleted: false }),
  bridgeProgress: 0,
  bridge: Object.freeze({ mechanismActivated: false, deckProgress: 0, deckLowered: false, motorAvailable: true }),
  sawmill: Object.freeze({ approachReached: false, encounterSpawned: false, kesslerSpawned: false, kesslerEncounterAvailable: false, kesslerSceneReady: false }),
  boss: Object.freeze({
    scribeSpawned: false, scribeDefeated: false, scribeHp: 60,
    preBattleCrateOpened: false, blackSunCrateOpened: false,
    phaseTwoStarted: false, phaseTwoCompleted: false, ghostsSpawned: 0,
    scribeMedallionDropped: false, scribeMedallionCollected: false
  }),
  ending: Object.freeze({
    kesslerSceneStarted: false,
    kesslerScenePlayed: false,
    chapterComplete: false,
    sceneInProgress: false,
    sceneState: 'idle',
    sceneLineIndex: 0,
    sceneElapsed: 0,
    sceneLineElapsed: 0,
    completedAt: null
  }),
  completedObjectives: Object.freeze([]),
  destroyedObjectIds: Object.freeze([]),
  encounterFlags: Object.freeze([]),
  updatedAt: null
});

export function hasCampaignProgress(save = {}) {
  const phaseProgress = typeof save.phase === 'string' && save.phase !== 'approach';
  const checkpointProgress = (typeof save.checkpointId === 'string' && save.checkpointId !== 'perimeter-approach') ||
    (typeof save.checkpointState?.checkpointId === 'string' && save.checkpointState.checkpointId !== 'perimeter-approach') ||
    save.checkpointState?.worldSnapshot?.version === 1 ||
    Number(save.checkpointState?.distance) > 0 ||
    Number(save.autosaveState?.milestone) >= 2000 ||
    save.autosaveState?.worldSnapshot?.version === 1;
  const objectiveProgress = Array.isArray(save.completedObjectives) && save.completedObjectives.length > 0;
  const factProgress = !!(
    save.main?.rocketControlReached || save.main?.selfDestructArmed || save.main?.rocketDestroyed ||
    save.main?.rocketLaunchPrevented || save.escape?.outerCompoundEntered || save.escape?.outerCompoundReached ||
    save.escape?.riverApproachReached || save.escape?.riverCrossed || save.optional?.teslaGeneratorDestroyed ||
    save.optional?.radioCentreDestroyed || save.sawmill?.approachReached || save.sawmill?.kesslerSpawned ||
    save.ending?.kesslerSceneStarted || save.ending?.kesslerScenePlayed || save.ending?.chapterComplete ||
    save.boss?.scribeSpawned || save.boss?.scribeDefeated
  );
  return !!(phaseProgress || checkpointProgress || objectiveProgress || factProgress);
}

function migrateLegacy(raw) {
  const legacyProgress = clamp01(raw?.bridge?.deckProgress);
  return {
    ...clone(DEFAULT_CAMPAIGN_SAVE),
    ...raw,
    version: CAMPAIGN_SAVE_VERSION,
    alertState: ALERT_STATES.has(raw?.alertState) ? raw.alertState : (raw?.main?.rocketDestroyed || raw?.main?.rocketLaunchPrevented ? 'EVACUATION' : 'NORMAL'),
    escape: {
      ...clone(DEFAULT_CAMPAIGN_SAVE.escape),
      ...(raw?.escape && typeof raw.escape === 'object' ? raw.escape : {})
    },
    bridgeProgress: legacyProgress,
    bridge: {
      ...clone(DEFAULT_CAMPAIGN_SAVE.bridge),
      ...(raw?.bridge && typeof raw.bridge === 'object' ? raw.bridge : {}),
      deckProgress: legacyProgress,
      deckLowered: raw?.bridge?.deckLowered === true || legacyProgress >= 1
    },
    boss: { ...clone(DEFAULT_CAMPAIGN_SAVE.boss), ...(raw?.boss && typeof raw.boss === 'object' ? raw.boss : {}) }
  };
}

function normalizeAutosave(raw, phase) {
  const distance = Math.max(0, Number(raw?.distance) || 0);
  const milestoneValue = Math.max(0, Number(raw?.milestone) || 0);
  const milestone = Math.floor(milestoneValue / 2000) * 2000;
  return {
    milestone,
    distance: Math.max(milestone, distance),
    floorIndex: Math.max(0, Math.min(3, Math.floor(Number(raw?.floorIndex) || 0))),
    playerY: Number.isFinite(Number(raw?.playerY)) ? Number(raw.playerY) : 590,
    phase: typeof raw?.phase === 'string' ? raw.phase : phase,
    worldSnapshot: raw?.worldSnapshot && raw.worldSnapshot.version === 1 ? raw.worldSnapshot : null
  };
}

function normalizeCheckpoint(raw, checkpointId, phase) {
  const id = CHECKPOINTS.has(raw?.checkpointId) ? raw.checkpointId : (CHECKPOINTS.has(checkpointId) ? checkpointId : 'perimeter-approach');
  return {
    chapterId: typeof raw?.chapterId === 'string' ? raw.chapterId : 'chapter-1',
    checkpointId: id,
    distance: Math.max(0, Number(raw?.distance) || 0),
    floorIndex: Math.max(0, Math.min(3, Math.floor(Number(raw?.floorIndex) || 0))),
    playerY: Number.isFinite(Number(raw?.playerY)) ? Number(raw.playerY) : 590,
    phase: typeof raw?.phase === 'string' ? raw.phase : phase,
    worldSnapshot: raw?.worldSnapshot && raw.worldSnapshot.version === 1 ? raw.worldSnapshot : null
  };
}

function normalizeState(input) {
  if (!input || typeof input !== 'object') return clone(DEFAULT_CAMPAIGN_SAVE);
  const inputVersion = Math.floor(Number(input.version) || 0);
  const raw = inputVersion > 0 && inputVersion < CAMPAIGN_SAVE_VERSION ? migrateLegacy(input) : input;
  if (raw.version !== CAMPAIGN_SAVE_VERSION) return clone(DEFAULT_CAMPAIGN_SAVE);
  const bridgeProgress = clamp01(Math.max(Number(raw.bridgeProgress) || 0, Number(raw.bridge?.deckProgress) || 0));
  const checkpointId = CHECKPOINTS.has(raw.checkpointId) ? raw.checkpointId : 'perimeter-approach';
  const phase = typeof raw.phase === 'string' ? raw.phase : 'approach';
  const launched = safeStringArray(raw.reinforcementWaves?.launched ?? raw.encounterFlags?.filter(id => id.startsWith('reinforcement-wave:')));
  const completed = safeStringArray(raw.reinforcementWaves?.completed);
  const cancelled = safeStringArray(raw.reinforcementWaves?.cancelled);
  return {
    version: CAMPAIGN_SAVE_VERSION,
    chapterId: typeof raw.chapterId === 'string' ? raw.chapterId : 'chapter-1',
    checkpointId,
    checkpointState: normalizeCheckpoint(raw.checkpointState, checkpointId, phase),
    autosaveState: normalizeAutosave(raw.autosaveState, phase),
    phase,
    alertState: ALERT_STATES.has(raw.alertState) ? raw.alertState : (raw.main?.rocketDestroyed ? 'EVACUATION' : 'NORMAL'),
    main: {
      rocketControlReached: raw.main?.rocketControlReached === true,
      selfDestructArmed: raw.main?.selfDestructArmed === true,
      rocketDestroyed: raw.main?.rocketDestroyed === true,
      rocketLaunchPrevented: raw.main?.rocketLaunchPrevented === true || raw.main?.rocketDestroyed === true
    },
    escape: {
      outerCompoundEntered: raw.escape?.outerCompoundEntered === true,
      outerCompoundReached: raw.escape?.outerCompoundReached === true,
      routeId: typeof raw.escape?.routeId === 'string' ? raw.escape.routeId : null,
      riverApproachReached: raw.escape?.riverApproachReached === true || raw.river?.approachReached === true,
      riverCrossed: raw.escape?.riverCrossed === true || raw.river?.crossed === true,
      riverCrossedDistance: Math.max(0, Number(raw.escape?.riverCrossedDistance) || Number(raw.river?.riverCrossedDistance) || 0),
      alternateRouteStarted: raw.escape?.alternateRouteStarted === true || raw.river?.alternateRouteStarted === true,
      alternateRouteCompleted: raw.escape?.alternateRouteCompleted === true || raw.river?.alternateRouteCompleted === true
    },
    optional: {
      teslaGeneratorDestroyed: raw.optional?.teslaGeneratorDestroyed === true,
      radioCentreDestroyed: raw.optional?.radioCentreDestroyed === true
    },
    reinforcementWaves: { launched, completed, cancelled },
    lockdown: {
      doors: Array.isArray(raw.lockdown?.doors) ? raw.lockdown.doors.filter(item => item && typeof item.id === 'string').map(item => ({ id: item.id, closed: item.closed === true, open: item.open === true, locked: item.locked === true })) : [],
      searchlightsActive: raw.lockdown?.searchlightsActive === true,
      emergencyLighting: raw.lockdown?.emergencyLighting === true
    },
    river: {
      approachReached: raw.river?.approachReached === true || raw.escape?.riverApproachReached === true,
      crossed: raw.river?.crossed === true || raw.escape?.riverCrossed === true,
      riverCrossedDistance: Math.max(0, Number(raw.river?.riverCrossedDistance) || Number(raw.escape?.riverCrossedDistance) || 0),
      alternateRouteStarted: raw.river?.alternateRouteStarted === true || raw.escape?.alternateRouteStarted === true,
      alternateRouteCompleted: raw.river?.alternateRouteCompleted === true || raw.escape?.alternateRouteCompleted === true
    },
    bridgeProgress,
    bridge: {
      mechanismActivated: raw.bridge?.mechanismActivated === true,
      deckProgress: bridgeProgress,
      deckLowered: raw.bridge?.deckLowered === true || bridgeProgress >= 1,
      motorAvailable: raw.bridge?.motorAvailable !== false
    },
    boss: {
      scribeSpawned: raw.boss?.scribeSpawned === true,
      scribeDefeated: raw.boss?.scribeDefeated === true,
      scribeHp: Math.max(0, Math.min(60, Number.isFinite(Number(raw.boss?.scribeHp)) ? Number(raw.boss.scribeHp) : 60)),
      preBattleCrateOpened: raw.boss?.preBattleCrateOpened === true,
      blackSunCrateOpened: raw.boss?.blackSunCrateOpened === true,
      phaseTwoStarted: raw.boss?.phaseTwoStarted === true,
      phaseTwoCompleted: raw.boss?.phaseTwoCompleted === true,
      ghostsSpawned: Math.max(0, Math.min(15, Math.floor(Number(raw.boss?.ghostsSpawned) || 0))),
      scribeMedallionDropped: raw.boss?.scribeMedallionDropped === true,
      scribeMedallionCollected: raw.boss?.scribeMedallionCollected === true
    },
    sawmill: {
      approachReached: raw.sawmill?.approachReached === true,
      encounterSpawned: raw.sawmill?.encounterSpawned === true,
      kesslerSpawned: raw.sawmill?.kesslerSpawned === true,
      kesslerEncounterAvailable: raw.sawmill?.kesslerEncounterAvailable === true,
      kesslerSceneReady: raw.sawmill?.kesslerSceneReady === true
    },
    ending: {
      kesslerSceneStarted: raw.ending?.kesslerSceneStarted === true,
      kesslerScenePlayed: raw.ending?.kesslerScenePlayed === true,
      chapterComplete: raw.ending?.chapterComplete === true,
      sceneInProgress: raw.ending?.sceneInProgress === true,
      sceneState: typeof raw.ending?.sceneState === 'string' ? raw.ending.sceneState : 'idle',
      sceneLineIndex: Math.max(0, Math.min(20, Math.floor(Number(raw.ending?.sceneLineIndex) || 0))),
      sceneElapsed: Math.max(0, Math.min(120, Number(raw.ending?.sceneElapsed) || 0)),
      sceneLineElapsed: Math.max(0, Math.min(90, Number(raw.ending?.sceneLineElapsed) || 0)),
      completedAt: typeof raw.ending?.completedAt === 'string' ? raw.ending.completedAt : null
    },
    completedObjectives: safeStringArray(raw.completedObjectives),
    destroyedObjectIds: safeStringArray(raw.destroyedObjectIds),
    encounterFlags: safeStringArray(raw.encounterFlags),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null
  };
}

function getDefaultStorage(storage) {
  if (storage !== undefined) return storage;
  try { return globalThis.localStorage; } catch { return null; }
}

/** Versioned, isolated campaign persistence; global achievements remain in progression-system.js. */
export function createCampaignSaveSystem({ storage, now = () => new Date() } = {}) {
  const store = getDefaultStorage(storage);
  let state = clone(DEFAULT_CAMPAIGN_SAVE);

  function read() {
    let primary = null;
    let primaryValid = false;
    try {
      const raw = store?.getItem(CAMPAIGN_SAVE_STORAGE_KEY);
      if (raw) {
        primary = JSON.parse(raw);
        primaryValid = primary && typeof primary === 'object' && Number.isFinite(Number(primary.version)) && Number(primary.version) > 0;
      }
    } catch { primaryValid = false; }
    if (primaryValid) {
      state = normalizeState(primary);
      if (Number(primary.version) < CAMPAIGN_SAVE_VERSION) persist();
    } else {
      let backup = null;
      try {
        const rawBackup = store?.getItem(CAMPAIGN_SAVE_BACKUP_KEY);
        backup = rawBackup ? JSON.parse(rawBackup) : null;
      } catch { backup = null; }
      const backupValid = backup && typeof backup === 'object' && Number.isFinite(Number(backup.version)) && Number(backup.version) > 0;
      state = backupValid ? normalizeState(backup) : clone(DEFAULT_CAMPAIGN_SAVE);
      if (backupValid) persist({ preserveBackup: true });
    }
    return clone(state);
  }

  function persist({ preserveBackup = false } = {}) {
    if (!store?.setItem) return false;
    if (!preserveBackup) {
      // Backups are best-effort: a full quota must not prevent the newer primary
      // record from being written merely because the previous backup failed.
      try {
        const previous = store.getItem(CAMPAIGN_SAVE_STORAGE_KEY);
        if (previous) {
          const parsed = JSON.parse(previous);
          if (parsed && typeof parsed === 'object' && Number.isFinite(Number(parsed.version)) && Number(parsed.version) > 0) {
            try { store.setItem(CAMPAIGN_SAVE_BACKUP_KEY, previous); } catch { /* Keep the existing backup. */ }
          }
        }
      } catch { /* Never replace a valid backup with a corrupt primary. */ }
    }
    try {
      store.setItem(CAMPAIGN_SAVE_STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      // World snapshots are optional acceleration data. On quota pressure,
      // retry the durable campaign facts and the latest 2 km position without
      // either oversized snapshot instead of losing the entire save record.
      const compact = clone(state);
      if (compact.autosaveState) compact.autosaveState.worldSnapshot = null;
      if (compact.checkpointState) compact.checkpointState.worldSnapshot = null;
      try {
        store.setItem(CAMPAIGN_SAVE_STORAGE_KEY, JSON.stringify(compact));
        return true;
      } catch {
        // A final retry drops any large optional per-encounter arrays while
        // preserving objective IDs and mission facts; in-memory state remains intact.
        try {
          compact.reinforcementWaves = { launched: [], completed: [], cancelled: [] };
          compact.lockdown = { doors: [], searchlightsActive: !!state.lockdown?.searchlightsActive,
            emergencyLighting: !!state.lockdown?.emergencyLighting };
          store.setItem(CAMPAIGN_SAVE_STORAGE_KEY, JSON.stringify(compact));
          return true;
        } catch { return false; /* Continue in memory when storage is unavailable or full. */ }
      }
    }
  }

  function commit(mutator) {
    if (typeof mutator !== 'function') throw new TypeError('Campaign save commit requires a mutator');
    const draft = clone(state);
    const result = mutator(draft);
    if (result === false) return false;
    draft.updatedAt = now().toISOString();
    state = normalizeState(draft);
    persist();
    return true;
  }

  function markUnique(field, id) {
    if (!['completedObjectives', 'destroyedObjectIds', 'encounterFlags'].includes(field)) return false;
    if (typeof id !== 'string' || id.length === 0) return false;
    return commit(draft => {
      if (draft[field].includes(id)) return false;
      draft[field].push(id);
      return true;
    });
  }

  read();
  return Object.freeze({
    getState: () => clone(state),
    reload: read,
    save: next => {
      state = normalizeState(next);
      state.updatedAt = now().toISOString();
      persist();
      return clone(state);
    },
    commit,
    clearCheckpointSnapshot: () => commit(draft => {
      if (!draft.checkpointState?.worldSnapshot) return false;
      draft.checkpointState.worldSnapshot = null;
      return true;
    }),
    clearAutosaveSnapshot: () => commit(draft => {
      if (!draft.autosaveState?.worldSnapshot) return false;
      draft.autosaveState.worldSnapshot = null;
      return true;
    }),
    setAutosave: (context = {}) => commit(draft => {
      const distance = Math.max(0, Number(context.distance) || 0);
      const milestone = Math.floor(distance / 2000) * 2000;
      if (milestone < 2000 || milestone <= (draft.autosaveState?.milestone || 0)) return false;
      draft.autosaveState = normalizeAutosave({
        milestone,
        distance,
        floorIndex: context.floorIndex ?? 0,
        playerY: context.playerY ?? 590,
        phase: context.phase ?? draft.phase,
        worldSnapshot: context.worldSnapshot ?? null
      }, draft.phase);
      return true;
    }),
    setCheckpoint: (id, context = {}) => commit(draft => {
      if (!CHECKPOINTS.has(id)) return false;
      const sameCheckpoint = draft.checkpointId === id;
      const needsFirstSnapshot = sameCheckpoint && !draft.checkpointState?.worldSnapshot && context.worldSnapshot?.version === 1;
      if (sameCheckpoint && !needsFirstSnapshot) return false;
      draft.checkpointId = id;
      draft.checkpointState = normalizeCheckpoint({
        chapterId: draft.chapterId, checkpointId: id,
        distance: context.distance ?? draft.checkpointState.distance,
        floorIndex: context.floorIndex ?? draft.checkpointState.floorIndex,
        playerY: context.playerY ?? draft.checkpointState.playerY,
        phase: context.phase ?? draft.phase,
        worldSnapshot: context.worldSnapshot ?? draft.checkpointState?.worldSnapshot ?? null
      }, id, draft.phase);
      return true;
    }),
    setPhase: phase => commit(draft => {
      if (typeof phase !== 'string' || phase.length === 0 || draft.phase === phase) return false;
      draft.phase = phase;
      return true;
    }),
    markObjectiveComplete: id => markUnique('completedObjectives', id),
    markObjectDestroyed: id => markUnique('destroyedObjectIds', id),
    markEncounterTriggered: id => markUnique('encounterFlags', id),
    markWaveLaunched: id => commit(draft => {
      if (typeof id !== 'string' || !id || draft.reinforcementWaves.launched.includes(id)) return false;
      draft.reinforcementWaves.launched.push(id);
      return true;
    }),
    markWaveCompleted: id => commit(draft => {
      if (typeof id !== 'string' || !id || !draft.reinforcementWaves.launched.includes(id) || draft.reinforcementWaves.completed.includes(id)) return false;
      draft.reinforcementWaves.completed.push(id);
      return true;
    }),
    markWaveCancelled: id => commit(draft => {
      if (typeof id !== 'string' || !id || draft.reinforcementWaves.launched.includes(id) || draft.reinforcementWaves.cancelled.includes(id)) return false;
      draft.reinforcementWaves.cancelled.push(id);
      return true;
    }),
    setLockdownState: patch => commit(draft => {
      if (!patch || typeof patch !== 'object') return false;
      if (Array.isArray(patch.doors)) draft.lockdown.doors = patch.doors.filter(item => item && typeof item.id === 'string').map(item => ({
        id: item.id, closed: item.closed === true, open: item.open === true, locked: item.locked === true
      }));
      if (typeof patch.searchlightsActive === 'boolean') draft.lockdown.searchlightsActive = patch.searchlightsActive;
      if (typeof patch.emergencyLighting === 'boolean') draft.lockdown.emergencyLighting = patch.emergencyLighting;
      return true;
    }),
    setBossState: patch => commit(draft => {
      if (!patch || typeof patch !== 'object') return false;
      const allowed = ['scribeSpawned', 'scribeDefeated', 'scribeHp', 'preBattleCrateOpened',
        'blackSunCrateOpened', 'phaseTwoStarted', 'phaseTwoCompleted', 'ghostsSpawned',
        'scribeMedallionDropped', 'scribeMedallionCollected'];
      let changed = false;
      for (const key of allowed) {
        if (!(key in patch)) continue;
        if (key === 'scribeHp') draft.boss.scribeHp = Math.max(0, Math.min(60, Number(patch[key]) || 0));
        else if (key === 'ghostsSpawned') draft.boss.ghostsSpawned = Math.max(0, Math.min(15, Math.floor(Number(patch[key]) || 0)));
        else draft.boss[key] = patch[key] === true;
        changed = true;
      }
      return changed;
    }),
    reset: () => {
      state = clone(DEFAULT_CAMPAIGN_SAVE);
      persist();
      return clone(state);
    }
  });
}

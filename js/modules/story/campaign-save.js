export const CAMPAIGN_SAVE_STORAGE_KEY = 'escape-from-castle-wolfenstein.campaign.v1';
export const CAMPAIGN_SAVE_VERSION = 1;

export const DEFAULT_CAMPAIGN_SAVE = Object.freeze({
  version: CAMPAIGN_SAVE_VERSION,
  chapterId: 'chapter-1',
  checkpointId: 'perimeter-approach',
  phase: 'approach',
  main: Object.freeze({
    rocketControlReached: false,
    selfDestructArmed: false,
    rocketDestroyed: false,
    rocketLaunchPrevented: false
  }),
  escape: Object.freeze({
    outerCompoundReached: false
  }),
  optional: Object.freeze({
    teslaGeneratorDestroyed: false,
    radioCentreDestroyed: false
  }),
  bridge: Object.freeze({
    mechanismActivated: false,
    deckProgress: 0,
    deckLowered: false
  }),
  ending: Object.freeze({
    kesslerSceneStarted: false,
    kesslerScenePlayed: false,
    chapterComplete: false
  }),
  completedObjectives: Object.freeze([]),
  destroyedObjectIds: Object.freeze([]),
  encounterFlags: Object.freeze([]),
  updatedAt: null
});

const clone = value => JSON.parse(JSON.stringify(value));
const safeStringArray = value => Array.isArray(value)
  ? [...new Set(value.filter(item => typeof item === 'string' && item.length > 0))]
  : [];

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== CAMPAIGN_SAVE_VERSION) return clone(DEFAULT_CAMPAIGN_SAVE);
  return {
    version: CAMPAIGN_SAVE_VERSION,
    chapterId: typeof raw.chapterId === 'string' ? raw.chapterId : 'chapter-1',
    checkpointId: typeof raw.checkpointId === 'string' ? raw.checkpointId : 'perimeter-approach',
    phase: typeof raw.phase === 'string' ? raw.phase : 'approach',
    main: {
      rocketControlReached: raw.main?.rocketControlReached === true,
      selfDestructArmed: raw.main?.selfDestructArmed === true,
      rocketDestroyed: raw.main?.rocketDestroyed === true,
      rocketLaunchPrevented: raw.main?.rocketLaunchPrevented === true || raw.main?.rocketDestroyed === true
    },
    escape: {
      outerCompoundReached: raw.escape?.outerCompoundReached === true
    },
    optional: {
      teslaGeneratorDestroyed: raw.optional?.teslaGeneratorDestroyed === true,
      radioCentreDestroyed: raw.optional?.radioCentreDestroyed === true
    },
    bridge: {
      mechanismActivated: raw.bridge?.mechanismActivated === true,
      deckProgress: Math.max(0, Math.min(1, Number(raw.bridge?.deckProgress) || 0)),
      deckLowered: raw.bridge?.deckLowered === true
    },
    ending: {
      kesslerSceneStarted: raw.ending?.kesslerSceneStarted === true,
      kesslerScenePlayed: raw.ending?.kesslerScenePlayed === true,
      chapterComplete: raw.ending?.chapterComplete === true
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
    try {
      const parsed = JSON.parse(store?.getItem(CAMPAIGN_SAVE_STORAGE_KEY) || 'null');
      state = normalizeState(parsed);
    } catch {
      state = clone(DEFAULT_CAMPAIGN_SAVE);
    }
    return clone(state);
  }

  function persist() {
    try { store?.setItem(CAMPAIGN_SAVE_STORAGE_KEY, JSON.stringify(state)); } catch { /* Continue in memory when storage is unavailable. */ }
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
    setCheckpoint: id => commit(draft => {
      if (typeof id !== 'string' || id.length === 0 || draft.checkpointId === id) return false;
      draft.checkpointId = id;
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
    reset: () => {
      state = clone(DEFAULT_CAMPAIGN_SAVE);
      persist();
      return clone(state);
    }
  });
}

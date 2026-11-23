/**
 * Deterministic world-update pipeline.
 *
 * The browser entry point composes the domain systems, while this coordinator
 * owns their once-per-fixed-step order and guards against nested/double ticks.
 * Each phase is deliberately coarse enough to represent a real domain boundary.
 */
export const WORLD_UPDATE_ORDER = Object.freeze([
  'playerMotion',
  'buildings',
  'playerActions',
  'spawning',
  'environment',
  'enemies',
  'environmentCollision',
  'pickups',
  'playerProjectiles',
  'enemyProjectiles',
  'effects',
  'hud'
]);

export function createWorldUpdateSystem({ systems } = {}) {
  if (!systems || typeof systems !== 'object') {
    throw new TypeError('WorldUpdateSystem requires named update systems');
  }

  for (const name of WORLD_UPDATE_ORDER) {
    if (typeof systems[name] !== 'function') {
      throw new TypeError(`WorldUpdateSystem is missing the ${name} phase`);
    }
  }
  for (const name of Object.keys(systems)) {
    if (!WORLD_UPDATE_ORDER.includes(name)) {
      throw new TypeError(`Unknown WorldUpdateSystem phase: ${name}`);
    }
  }

  // Capture callbacks once: changing the composition object mid-frame cannot
  // reorder or replace a phase while a tick is in progress.
  const updatePhases = WORLD_UPDATE_ORDER.map(name => systems[name]);
  let updating = false;
  let frameCount = 0;

  function update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return false;
    if (updating) throw new Error('WorldUpdateSystem does not allow nested updates');

    updating = true;
    const frame = { dt, frameId: frameCount + 1 };
    try {
      for (const updatePhase of updatePhases) updatePhase(frame);
      frameCount += 1;
      return true;
    } finally {
      updating = false;
    }
  }

  return Object.freeze({
    update,
    get frameCount() { return frameCount; },
    phases: WORLD_UPDATE_ORDER
  });
}

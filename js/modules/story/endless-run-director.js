/** Adapter for the existing Endless simulation services; it owns no duplicate game systems. */
export function createEndlessRunDirector({ updateProceduralWorld = () => {}, resetProceduralWorld = () => {} } = {}) {
  return Object.freeze({
    mode: 'endless',
    update: frame => updateProceduralWorld(frame),
    reset: () => resetProceduralWorld()
  });
}

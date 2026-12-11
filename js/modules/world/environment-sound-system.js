const GENERATOR_TYPES = new Set(['generator', 'industrial_generator', 'power_generator', 'tesla_generator']);
const hashId = value => {
  const text = String(value ?? 'generator');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0) / 0xffffffff;
};

/**
 * Emits sparse acoustic events for powered machinery. Ambient hum causes
 * investigation, never visual confirmation; a shutdown produces one stronger
 * transient event so nearby guards notice the sudden loss of power.
 */
export function createEnvironmentSoundSystem({ game, emitNoise = () => {}, ground = 590 } = {}) {
  if (!game || typeof emitNoise !== 'function') {
    throw new TypeError('EnvironmentSoundSystem requires game state and a noise publisher');
  }
  const timers = new WeakMap();
  const activeStates = new WeakMap();

  function resolveFloorIndex(obstacle) {
    const building = (game.buildings || []).find(item => item.id === obstacle.buildingId);
    if (!building?.floorYs?.length) return Math.max(0, Math.floor(Number(obstacle.floorIndex) || 0));
    const y = Number.isFinite(obstacle.floorY) ? obstacle.floorY : obstacle.y + obstacle.h;
    let best = 0, distance = Infinity;
    building.floorYs.forEach((floorY, index) => {
      const delta = Math.abs(floorY - y);
      if (delta < distance) { distance = delta; best = index; }
    });
    return best;
  }

  function isPowered(obstacle) {
    if (!obstacle || obstacle.dead || obstacle.disabledPermanently || obstacle.powered === false) return false;
    const owner = (game.buildings || []).find(building => building.id === obstacle.buildingId);
    if (owner?.powerDisabled === true) return false;
    return obstacle.active !== false;
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('EnvironmentSoundSystem dt must be non-negative');
    if (game.state && game.state !== 'playing') return 0;
    let emitted = 0;
    for (const obstacle of game.obstacles || []) {
      if (!obstacle || !GENERATOR_TYPES.has(obstacle.type)) continue;
      const wasActive = activeStates.get(obstacle) === true;
      const active = isPowered(obstacle);
      if (active && !wasActive && !timers.has(obstacle)) timers.set(obstacle, .65 + hashId(obstacle.id) * 1.25);
      if (!active && wasActive && !obstacle.powerCutNoiseSent) {
        const x = obstacle.x + (obstacle.w || 0) * .5;
        const floorY = Number.isFinite(obstacle.floorY) ? obstacle.floorY : ground;
        emitNoise({ type: 'noise', source: 'environment', sourceId: obstacle.id,
          kind: 'generator-shutdown', x, y: floorY - 32, floorY,
          radius: obstacle.type === 'tesla_generator' ? 760 : 620,
          intensity: .9, life: 3.2, buildingId: obstacle.buildingId ?? null,
          floorIndex: resolveFloorIndex(obstacle) });
        emitted++;
      }
      activeStates.set(obstacle, active);
      if (!active) { timers.set(obstacle, 0); continue; }
      let timer = (timers.get(obstacle) ?? (.65 + hashId(obstacle.id) * 1.25)) - dt;
      if (timer <= 0) {
        const x = obstacle.x + (obstacle.w || 0) * .5;
        const floorY = Number.isFinite(obstacle.floorY) ? obstacle.floorY : ground;
        const tesla = obstacle.type === 'tesla_generator';
        emitNoise({ type: 'noise', source: 'environment', sourceId: obstacle.id,
          kind: 'generator-hum', x, y: floorY - (tesla ? 48 : 34), floorY,
          radius: tesla ? 560 : 470, intensity: tesla ? .52 : .44,
          life: 2.8, buildingId: obstacle.buildingId ?? null,
          floorIndex: resolveFloorIndex(obstacle), material: 'metal' });
        emitted++;
        // One startup/operating cue is enough for AI; continuous generator
        // ambience is represented by the masking field, not repeated alerts.
        timer = Infinity;
      }
      timers.set(obstacle, timer);
    }
    return emitted;
  }

  function reset() {
    for (const obstacle of game.obstacles || []) {
      if (obstacle && GENERATOR_TYPES.has(obstacle.type)) {
        timers.set(obstacle, .65 + hashId(obstacle.id) * 1.25);
        activeStates.set(obstacle, isPowered(obstacle));
      }
    }
  }
  return Object.freeze({ update, reset });
}

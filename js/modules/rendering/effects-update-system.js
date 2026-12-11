/**
 * Advances transient visual entities independently from rendering.
 * Compaction is in-place to avoid allocating replacement arrays each frame.
 */
export function createEffectsUpdateSystem({ game } = {}) {
  if (!game || !Array.isArray(game.particles) || !Array.isArray(game.muzzleFlashes) ||
      !Array.isArray(game.visualFx)) {
    throw new TypeError('EffectsUpdateSystem requires particle, muzzle-flash and visual-effect collections');
  }

  function compact(array, keep) {
    let write = 0;
    for (let read = 0; read < array.length; read += 1) {
      const item = array[read];
      if (!keep(item)) continue;
      array[write] = item;
      write += 1;
    }
    array.length = write;
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('EffectsUpdateSystem dt must be non-negative');

    const { particles, muzzleFlashes, visualFx } = game;
    for (const particle of particles) {
      particle.x += particle.vx * 60 * dt;
      particle.y += particle.vy * 60 * dt;
      particle.vy += 12 * dt;
      particle.life -= dt;
    }
    compact(particles, particle => particle.life > 0);

    for (const flash of muzzleFlashes) flash.life -= dt;
    compact(muzzleFlashes, flash => flash.life > 0);

    for (const effect of visualFx) {
      effect.life -= dt;
      if (effect.kind === 'casing') {
        effect.x += (effect.vx || 0) * 60 * dt;
        effect.y += (effect.vy || 0) * 60 * dt;
        effect.vy = (effect.vy || 0) + 13 * dt;
        effect.rot += (effect.spin || 0) * dt;
        if (Number.isFinite(effect.floorY) && effect.y >= effect.floorY - 1) {
          effect.y = effect.floorY - 1;
          if ((effect.bounceCount || 0) < 1 && Math.abs(effect.vy) > .9) { effect.vy *= -.24; effect.vx *= .55; effect.bounceCount = 1; }
          else { effect.vy = 0; effect.vx *= .82; effect.spin *= .55; }
        }
      } else if (effect.kind === 'metalImpactSparks') {
      } else if (effect.kind === 'rocketSmoke' || effect.kind === 'rocketFlame') {
        effect.x += (effect.vx || 0) * 60 * dt;
        effect.y += (effect.vy || 0) * 60 * dt;
        effect.radius = (effect.radius || 6) + dt * (effect.kind === 'rocketSmoke' ? 18 : 5);
      }
    }
    compact(visualFx, effect => effect.life > 0);
  }

  return Object.freeze({ update });
}

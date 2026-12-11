// Projectile motion primitives shared by player and enemy projectile loops.
// World collision, damage and explosion ownership remain with the game coordinator.
export function advanceProjectileMotion(projectile, dt, { gravity = false } = {}) {
  if (!projectile || typeof projectile !== 'object') throw new TypeError('projectile is required');
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');

  const previous = { x: projectile.x, y: projectile.y };
  const step = 60 * dt;
  const acceleration = gravity && Number.isFinite(projectile.gravity) ? projectile.gravity : 0;
  projectile.x += projectile.vx * step;
  // Integrate constant acceleration over the whole frame. The half-step term
  // matches the ballistic aim solver and avoids frame-size-dependent arcs.
  projectile.y += projectile.vy * step + 0.5 * acceleration * step * step;
  if (acceleration) projectile.vy += acceleration * step;
  projectile.life -= dt;
  return previous;
}

export function advancePlayerProjectile(projectile, dt, { gravity = false } = {}) {
  return advanceProjectileMotion(projectile, dt, { gravity });
}

export function advanceEnemyProjectile(projectile, dt) {
  advanceProjectileMotion(projectile, dt, { gravity: true });
}

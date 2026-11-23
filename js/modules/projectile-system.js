// Projectile motion primitives shared by player and enemy projectile loops.
// World collision, damage and explosion ownership remain with the game coordinator.
export function advanceProjectileMotion(projectile, dt, { gravity = false } = {}) {
  if (!projectile || typeof projectile !== 'object') throw new TypeError('projectile is required');
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');

  const previous = { x: projectile.x, y: projectile.y };
  const step = 60 * dt;
  projectile.x += projectile.vx * step;
  projectile.y += projectile.vy * step;
  if (gravity && projectile.gravity) projectile.vy += projectile.gravity * step;
  projectile.life -= dt;
  return previous;
}

export function advancePlayerProjectile(projectile, dt) {
  return advanceProjectileMotion(projectile, dt);
}

export function advanceEnemyProjectile(projectile, dt) {
  advanceProjectileMotion(projectile, dt, { gravity: true });
}

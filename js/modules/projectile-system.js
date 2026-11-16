// Projectile motion primitives shared by player and enemy projectile loops.
// Projectiles delegate world collision through the coordinator; impact callbacks remain source-aware.
export function advancePlayerProjectile(projectile, dt) {
  const previous = { x: projectile.x, y: projectile.y };
  const step = 60 * dt;
  projectile.x += projectile.vx * step;
  projectile.y += projectile.vy * step;
  projectile.life -= dt;
  return previous;
}

export function advanceEnemyProjectile(projectile, dt) {
  const step = 60 * dt;
  projectile.x += projectile.vx * step;
  projectile.y += projectile.vy * step;
  if (projectile.gravity) projectile.vy += projectile.gravity * step;
  projectile.life -= dt;
}

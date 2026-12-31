/** Shared policy for player contact with solid world geometry. Decorative props opt out explicitly. */
export function resolveObstacleContactPolicy(obstacle = {}) {
  const type = String(obstacle.type || 'obstacle');
  const damaging = obstacle.damageOnContact !== false;
  const barrier = type === 'jump_barrier';
  const amount = Number(obstacle.contactDamage);
  return Object.freeze({
    damaging,
    damage: Number.isFinite(amount) && amount > 0 ? amount : 1,
    cause: barrier ? 'field-barrier' : 'obstacle-contact',
    barrier
  });
}

/** Centralized enemy damage/death state transitions. Rewards remain owned by the game. */
export function applyDamage(target, amount) {
  if (!target || target.dead || target.deathProcessed) return { applied: 0, hpBefore: target?.hp, hpAfter: target?.hp, lethal: false };
  const hpBefore = Number(target.hp);
  if (!Number.isFinite(hpBefore)) return { applied: 0, hpBefore, hpAfter: hpBefore, lethal: false };
  const requested = Math.max(0, Number(amount) || 0);
  const hpAfter = Math.max(0, hpBefore - requested);
  target.hp = hpAfter;
  return { applied: hpBefore - hpAfter, hpBefore, hpAfter, lethal: hpAfter <= 0 };
}

/** Atomically claim the one allowed death transition for an enemy. */
export function claimDeath(target) {
  if (!target || target.dead || target.deathProcessed) return false;
  target.dead = true;
  target.deathProcessed = true;
  return true;
}

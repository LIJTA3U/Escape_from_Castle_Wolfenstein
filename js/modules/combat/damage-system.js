/** Centralized enemy damage/death state transitions. Rewards remain owned by the game. */
export function applyDamage(target, amount, source = 'weapon') {
  if (!target || target.dead || target.deathProcessed) return { applied: 0, hpBefore: target?.hp, hpAfter: target?.hp, lethal: false };
  const hpBefore = Number(target.hp);
  if (target.storyBossManaged && target.type === 14) {
    if (target.scribePhaseShiftActive || target.scribeBlackSunAbsorbing) return { applied: 0, hpBefore, hpAfter: hpBefore, lethal: false, blocked: target.scribeBlackSunAbsorbing ? 'black-sun-charge' : 'phase-shift' };
    if (target.scribeShieldActive && !['rail', 'tesla', 'panzerfaust'].includes(source)) return { applied: 0, hpBefore, hpAfter: hpBefore, lethal: false, blocked: 'scribe-shield' };
  }
  if (!Number.isFinite(hpBefore)) return { applied: 0, hpBefore, hpAfter: hpBefore, lethal: false };
  const rawDamage = Math.max(0, Number(amount) || 0);
  // Automatic turrets have a reinforced receiver: ordinary firearm rounds
  // deal only 70% damage. Rail and explosive weapon classes remain unscaled.
  const multiplier = (target.type === 5 || target.type === 6) && source === 'bullet' ? 0.7 : 1;
  const requested = rawDamage * multiplier;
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

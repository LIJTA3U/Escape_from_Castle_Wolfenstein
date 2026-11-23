/** Consecutive enemy kills without taking any player damage. */
export function getNoDamageKillMultiplier(kills) {
  const count = Math.max(0, Math.floor(Number(kills) || 0));
  if (count < 3) return 1;
  if (count < 5) return 1.05;
  if (count < 10) return 1.10;
  return Number((1.15 + Math.floor((count - 10) / 5) * 0.05).toFixed(2));
}

export function isNoDamageKillMilestone(kills) {
  const count = Math.max(0, Math.floor(Number(kills) || 0));
  return count === 3 || count === 5 || (count >= 10 && (count - 10) % 5 === 0);
}

export function createNoDamageKillStreakSystem() {
  let kills = 0;
  function registerKill() {
    kills += 1;
    const multiplier = getNoDamageKillMultiplier(kills);
    return Object.freeze({ kills, multiplier, milestone: isNoDamageKillMilestone(kills) });
  }
  function reset() { kills = 0; }
  function getState() { return Object.freeze({ kills, multiplier: getNoDamageKillMultiplier(kills) }); }
  return Object.freeze({ registerKill, reset, getState });
}

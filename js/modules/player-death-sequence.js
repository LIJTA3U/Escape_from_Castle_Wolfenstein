/** Advance a frozen five-second player death tableau and finish the run once. */
export function updatePlayerDeathSequence(game, dt, { updateEffects = () => {}, updateHud = () => {} } = {}) {
  const sequence = game?.deathSequence;
  if (!sequence) return false;
  game.gameClock = (Number(game.gameClock) || 0) + dt;
  sequence.remaining = Math.max(0, sequence.remaining - dt);
  updateEffects(dt);
  updateHud({ dt });
  if (sequence.remaining <= 0) {
    const complete = sequence.onComplete;
    game.deathSequence = null;
    complete?.();
  }
  return true;
}

/** Advance a frozen five-second player death tableau and finish the run once. */
export function updatePlayerDeathSequence(game, dt, { updateEffects = () => {}, updateHud = () => {} } = {}) {
  const sequence = game?.deathSequence;
  if (!sequence) return false;
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  game.gameClock = (Number(game.gameClock) || 0) + step;
  sequence.elapsed = Math.max(0, Number(sequence.elapsed) || 0) + step;
  sequence.remaining = Math.max(0, (Number(sequence.remaining) || 0) - step);
  updateEffects(step);
  updateHud({ dt: step });
  if (sequence.remaining <= 0 && !sequence.completed) {
    sequence.completed = true;
    const complete = sequence.onComplete;
    game.deathSequence = null;
    complete?.();
  }
  return true;
}

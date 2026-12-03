/**
 * Short, interruptible self-destruct interaction for the Totenkopf rocket control room.
 * It owns interaction timing only; the chapter director remains the source of truth.
 */
export function createRocketSabotageSequence({
  chapterDirector,
  durationSeconds = 4.5,
  canInteract = () => false,
  isInterrupted = () => false,
  onProgress = () => {},
  onInterrupted = () => {},
  onCompleted = () => {}
} = {}) {
  if (!chapterDirector || typeof chapterDirector.dispatch !== 'function' || typeof chapterDirector.getSnapshot !== 'function') {
    throw new TypeError('Rocket sabotage sequence requires a Chapter 1 director');
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new RangeError('Rocket sabotage duration must be a positive finite number');
  }
  if (typeof canInteract !== 'function' || typeof isInterrupted !== 'function' ||
      typeof onProgress !== 'function' || typeof onInterrupted !== 'function' || typeof onCompleted !== 'function') {
    throw new TypeError('Rocket sabotage callbacks must be functions');
  }

  let status = 'idle';
  let elapsed = 0;
  let interruptedReason = null;

  function canStart() {
    const { main, phase } = chapterDirector.getSnapshot();
    return phase === 'rocketControlReached' && main.rocketControlReached === true &&
      main.selfDestructArmed !== true && main.rocketDestroyed !== true && canInteract() === true;
  }

  function getSnapshot() {
    return Object.freeze({
      status,
      elapsed,
      duration: durationSeconds,
      progress: Math.max(0, Math.min(1, elapsed / durationSeconds)),
      interruptedReason
    });
  }

  function interrupt(reason = 'interrupted') {
    if (status !== 'running') return false;
    status = 'idle';
    elapsed = 0;
    interruptedReason = String(reason || 'interrupted');
    onInterrupted(interruptedReason, getSnapshot());
    return true;
  }

  function begin() {
    if (status === 'completed' || status === 'running' || !canStart()) return false;
    status = 'running';
    elapsed = 0;
    interruptedReason = null;
    onProgress(0, getSnapshot());
    return true;
  }

  function update(deltaSeconds) {
    if (status !== 'running') return getSnapshot();
    const dt = Number(deltaSeconds);
    if (!Number.isFinite(dt) || dt <= 0) return getSnapshot();

    const snapshot = chapterDirector.getSnapshot();
    if (snapshot.main.selfDestructArmed || snapshot.main.rocketDestroyed || snapshot.phase !== 'rocketControlReached') {
      interrupt('mission-state-changed');
      return getSnapshot();
    }
    if (canInteract() !== true) {
      interrupt('left-control-console');
      return getSnapshot();
    }
    if (isInterrupted() === true) {
      interrupt('player-interrupted');
      return getSnapshot();
    }

    elapsed = Math.min(durationSeconds, elapsed + dt);
    onProgress(elapsed / durationSeconds, getSnapshot());
    if (elapsed < durationSeconds) return getSnapshot();

    // Commit the console action first, then the one-shot destruction transaction.
    if (!chapterDirector.dispatch('rocket-self-destruct-armed', { source: 'rocket-control-console' }) ||
        !chapterDirector.dispatch('rocket-system-destroyed', { source: 'rocket-control-console', launchPrevented: true })) {
      status = 'idle';
      elapsed = 0;
      interruptedReason = 'commit-rejected';
      onInterrupted(interruptedReason, getSnapshot());
      return getSnapshot();
    }

    status = 'completed';
    elapsed = durationSeconds;
    onCompleted(chapterDirector.getSnapshot());
    return getSnapshot();
  }

  function reset() {
    if (status === 'running') interrupt('reset');
    status = 'idle';
    elapsed = 0;
    interruptedReason = null;
    return getSnapshot();
  }

  return Object.freeze({ begin, update, interrupt, reset, getSnapshot });
}

import { createStoryGameplayRuntime } from './story-game-runtime.js';

/** Late-bound browser adapters keep the story composition out of game.js. */
export function createStoryCinematicSafetyAdapter({ ground = 590, getCollisionGraph = () => null } = {}) {
  function isPositionSafe(box, actor) {
    const graph = getCollisionGraph();
    if (!graph || !box || !actor) return false;
    const floorIndex = Math.max(0, Number(actor.floorIndex) || 0);
    const floorY = ground - floorIndex * 156;
    const centerX = box.x + box.w * .5;
    const centerY = box.y + box.h * .5;
    const excludedActor = actor?.storyNpcId === 'ludwig-kessler' ? actor : null;
    return !graph.traceWorldImpact(centerX, centerY, centerX, centerY, floorY,
      box.w * .42, box.h * .42, excludedActor);
  }
  function hasLineOfSight(x1, y1, x2, y2, floorY) {
    const graph = getCollisionGraph();
    return !!graph && !graph.segmentBlockedByWorld(x1, y1, x2, y2, floorY);
  }
  return Object.freeze({ isPositionSafe, hasLineOfSight });
}

export function createStoryGameplayBridge({
  game, progressionSystem, eventJournal, documentRef, windowRef, width, ground,
  spawnBuilding, spawnEnemy, perceptionEventBus, playerBox, rectHit,
  createPlayerState, getSeed, setSeed, addParticles, tone, playExplosion,
  playWaterSound, playWindSound, playChainSound, playSawmillWood, playSawmillMechanism,
  setNotice = () => {}, audioManager, getInputCommands = () => null,
  getGameLifecycle = () => null, getMenuController = () => null,
  cinematicSafety
} = {}) {
  if (!audioManager || !cinematicSafety) throw new TypeError('StoryGameplayBridge requires shared audio and collision adapters');
  return createStoryGameplayRuntime({
    game, progressionSystem, eventJournal, documentRef, windowRef, width, ground,
    spawnBuilding, spawnEnemy, perceptionEventBus, playerBox, rectHit,
    createPlayerState, getSeed, setSeed, addParticles, tone, playExplosion,
    playWaterSound, playWindSound, playChainSound, playSawmillWood, playSawmillMechanism,
    setNotice,
    playAchievementSound: () => tone(880, .11, 'triangle', .04),
    playScribeVoice: index => audioManager.sfxScribeVoice?.(index),
    setInputLock: locked => getInputCommands()?.setLocked?.(locked),
    setSceneMix: mix => {
      audioManager.setBattleMusicActive(false);
      audioManager.setMusicState('explore');
      audioManager.setCinematicMix(mix);
    },
    pauseGame: () => { audioManager.pauseMusic(); getGameLifecycle()?.pause?.(); },
    onChapterResults: snapshot => getMenuController()?.showOverlay('chapterComplete', snapshot),
    isPositionSafe: cinematicSafety.isPositionSafe,
    hasLineOfSight: cinematicSafety.hasLineOfSight
  });
}

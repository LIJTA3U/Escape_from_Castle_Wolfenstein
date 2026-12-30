import { createStoryGameplayRuntime } from './story-game-runtime.js';
import { createStoryEnvironmentAudioDirector } from '../audio/story-environment-audio-director.js';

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
  const storyEnvironmentAudio = createStoryEnvironmentAudioDirector({ game,
    playCastle: (weight, roll) => roll > .55 ? audioManager.sfxRiverWind(.22 + weight * .16) : audioManager.sfxAmbient('distant-steps', .24),
    playPerimeter: (weight, roll) => roll > .55 ? audioManager.sfxAmbient('distant-steps', .26 + weight * .12) : audioManager.sfxAmbient('machine', .22),
    playRiver: (weight, roll) => roll > .48 ? audioManager.sfxRiverWash(.24 + weight * .22) : audioManager.sfxRiverWind(.22 + weight * .18),
    playSawmill: (weight, roll) => roll > .52 ? audioManager.sfxSawmillWood(.25 + weight * .2) : audioManager.sfxSawmillMechanism(.22 + weight * .18)
  });
  return createStoryGameplayRuntime({
    game, progressionSystem, eventJournal, documentRef, windowRef, width, ground,
    spawnBuilding, spawnEnemy, perceptionEventBus, playerBox, rectHit,
    createPlayerState, getSeed, setSeed, addParticles, tone, playExplosion,
    playWaterSound, playWindSound, playChainSound, playSawmillWood, playSawmillMechanism,
    setNotice, updateStoryAudio: dt => storyEnvironmentAudio.update(dt),
    playAchievementSound: () => tone(880, .11, 'triangle', .04),
    playScribeVoice: index => audioManager.sfxScribeVoice?.(index),
    setInputLock: locked => getInputCommands()?.setLocked?.(locked),
    setSceneMix: mix => {
      audioManager.setBattleMusicActive(false);
      audioManager.setMusicState('explore');
      audioManager.setCinematicMix(mix);
    },
    playCinematicCue: (cue, context = {}) => {
      const level = Math.max(.08, Math.min(.5, (Number(context.mix) || .72) * .42));
      switch (cue) {
        case 'wind-bed': audioManager.sfxRiverWind?.(level); break;
        case 'camera-focus': audioManager.sfxAmbient?.('distant-steps', level * .82); break;
        case 'kessler-reveal': audioManager.sfxMetalImpact?.(level * 1.15); break;
        case 'dialogue-room': audioManager.sfxSawmillMechanism?.(level); break;
        case 'paper-reveal':
        case 'folder-handoff': audioManager.sfxSawmillWood?.(level); break;
        case 'sawmill-machinery': audioManager.sfxSawmillMechanism?.(level * 1.12); break;
        case 'sawmill-winddown': audioManager.sfxRiverWind?.(level * .82); break;
        case 'scene-resolve': audioManager.sfxDoor?.(); break;
        default: break;
      }
    },
    pauseGame: () => { audioManager.pauseMusic(); getGameLifecycle()?.pause?.(); },
    onChapterResults: snapshot => getMenuController()?.showOverlay('chapterComplete', snapshot),
    isPositionSafe: cinematicSafety.isPositionSafe,
    hasLineOfSight: cinematicSafety.hasLineOfSight
  });
}

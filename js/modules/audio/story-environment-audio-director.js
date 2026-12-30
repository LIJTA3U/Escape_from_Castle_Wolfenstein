import { getStoryEnvironmentBlend } from '../story/story-environment-progression.js';

/** Sparse location-specific audio cues follow the same continuous campaign blend as the scenery. */
export function createStoryEnvironmentAudioDirector({
  game, random = Math.random,
  playCastle = () => {}, playPerimeter = () => {}, playRiver = () => {}, playSawmill = () => {}
} = {}) {
  if (!game) throw new TypeError('StoryEnvironmentAudioDirector requires game state');
  let cueTimer = 2.5;
  let lastZone = '';
  let lastBlend = getStoryEnvironmentBlend(0, null);
  function update(dt = 0) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Story environment audio dt must be non-negative');
    if (game.mode !== 'story' || game.state !== 'playing') return lastBlend;
    lastBlend = getStoryEnvironmentBlend(game.distance, game.storyRiverState);
    const zone = Object.entries(lastBlend).filter(([key]) => ['castle','perimeter','river','sawmill'].includes(key))
      .sort((a,b) => b[1] - a[1])[0]?.[0] || 'castle';
    if (zone !== lastZone) {
      lastZone = zone;
      cueTimer = Math.min(cueTimer, 2.0);
    }
    cueTimer -= dt;
    if (cueTimer <= 0) {
      const roll = random();
      if (lastBlend.sawmill > .42) playSawmill(lastBlend.sawmill, roll);
      else if (lastBlend.river > .34) playRiver(lastBlend.river, roll);
      else if (lastBlend.perimeter > .28) playPerimeter(lastBlend.perimeter, roll);
      else playCastle(lastBlend.castle, roll);
      cueTimer = 10.5 + Math.max(0, Math.min(.999, random())) * 7.5;
    }
    return lastBlend;
  }
  function reset() { cueTimer = 2.5; lastZone = ''; lastBlend = getStoryEnvironmentBlend(0, null); }
  return Object.freeze({ update, reset, getState: () => lastBlend });
}

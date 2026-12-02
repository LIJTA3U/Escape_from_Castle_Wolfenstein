// Backwards-compatible facade for older integrations. New game code uses AudioManager.
import { createAudioManager } from './audio-manager.js';

export function createAudioRuntime(options) {
  return createAudioManager(options);
}

export { createAudioManager };

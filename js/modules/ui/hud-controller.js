import { buildHudSnapshot, renderHudSnapshot } from './hud-system.js';

/** Bridges live game state to the DOM-only HUD renderer. */
export function createHudController({
  game,
  documentRef = globalThis.document,
  isHidden = () => false,
  getSignature = () => ({}),
  buildSnapshot = buildHudSnapshot,
  renderSnapshot = renderHudSnapshot
} = {}) {
  if (!game || !documentRef) throw new TypeError('HudController requires game state and a document');

  function update() {
    const snapshot = buildSnapshot({
      distance: game.distance,
      score: game.score,
      runKills: game.runKills,
      player: game.player,
      weapon: game.weapons[game.weaponIndex],
      weaponIndex: game.weaponIndex,
      grenadeLimit: 2,
      worldSpeed: game.worldSpeed,
      keys: game.keys,
      hidden: isHidden(),
      notice: game.notice,
      signature: getSignature() || {}
    });
    return renderSnapshot(snapshot, documentRef);
  }

  return Object.freeze({ update });
}

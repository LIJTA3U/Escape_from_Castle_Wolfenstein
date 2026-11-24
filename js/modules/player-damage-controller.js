import { applyPlayerDamage } from './player-damage-system.js';

/** Player hit reaction, invulnerability and run termination orchestration. */
export function createPlayerDamageController({
  game,
  applyDamage = applyPlayerDamage,
  noDamageKillStreak,
  recordSystem,
  getGameLifecycle = () => null,
  showOverlay = () => {},
  addParticles = () => {},
  tone = () => {},
  navigatorRef = globalThis.navigator,
  setNotice = message => { game.notice = message; }
} = {}) {
  if (!game || !game.player || !noDamageKillStreak || !recordSystem || typeof applyDamage !== 'function') {
    throw new TypeError('PlayerDamageController requires game, streak, records and damage dependencies');
  }

  function hurt() {
    const result = applyDamage(game.player, {
      cooldown: game.damageCooldown,
      cooldownDuration: 1.1,
      invulnerabilityDuration: 1.2,
      armorDamage: 25
    });
    if (!result.applied) return false;
    noDamageKillStreak.reset();
    game.damageCooldown = result.cooldown;
    if (result.armorAbsorbed) setNotice('БРОНЯ ПОГЛОТИЛА УРОН');
    else setNotice(game.notice);
    game.flash = 0.24;
    game.shake = 8;
    navigatorRef?.vibrate?.(18);
    tone(78, 0.25, 'sawtooth', 0.08);
    addParticles(game.player.x + 20, game.player.y - 45, '#e36f65', 12);
    if (result.defeated) {
      recordSystem.save(game.score, game.distance);
      getGameLifecycle()?.gameOver?.();
      showOverlay('gameover');
    }
    return true;
  }

  return Object.freeze({ hurt });
}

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
  setNotice = message => { game.notice = message; },
  updateHud = () => {}
} = {}) {
  if (!game || !game.player || !noDamageKillStreak || !recordSystem || typeof applyDamage !== 'function') {
    throw new TypeError('PlayerDamageController requires game, streak, records and damage dependencies');
  }

  function hurt(damage = 1) {
    const hitScale = Math.max(1, Math.floor(Number(damage) || 1));
    const result = applyDamage(game.player, {
      cooldown: game.damageCooldown,
      cooldownDuration: 1.1,
      invulnerabilityDuration: 1.2,
      armorDamage: 25 * hitScale,
      healthDamage: hitScale
    });
    if (!result.applied) return false;
    noDamageKillStreak.reset();
    game.damageCooldown = result.cooldown;
    // World-only impact cue; the classic HUD portrait keeps its existing flash path.
    game.player.damagePulse = 0.62;
    game.player.damagePulseKind = result.armorAbsorbed ? 'armor' : 'health';
    if (result.armorAbsorbed) setNotice('БРОНЯ ПОГЛОТИЛА УРОН');
    else setNotice(game.notice);
    game.flash = 0.24;
    game.shake = 8;
    navigatorRef?.vibrate?.(18);
    tone(78, 0.25, 'sawtooth', 0.08);
    addParticles(game.player.x + 20, game.player.y - 45, '#e36f65', 12);
    if (result.defeated) {
      // applyPlayerDamage already clamps HP; enforce the terminal value here as
      // well so third-party damage adapters cannot leave a fractional remnant.
      game.player.hp = 0;
      const savedRun = recordSystem.save(game.score, game.distance);
      getGameLifecycle()?.gameOver?.();
      // The game-over lifecycle stops world ticks. Do not rely on the throttled
      // HUD phase to publish the final 0% state: it may never run again.
      updateHud();
      showOverlay('gameover', savedRun);
    }
    return true;
  }

  return Object.freeze({ hurt });
}

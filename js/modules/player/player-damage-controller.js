import { applyPlayerDamage } from './player-damage-system.js';
import { triggerPlayerPortraitReaction } from './player-state.js';
import { PLAYER_DEATH_PRESENTATION_DURATION } from './player-death-sequence.js';

const isExplosiveCause = value => /explosion|blast|mine|grenade|panzer|rocket|barrel|bomb|dynamite|artillery/i.test(String(value || ''));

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
  updateHud = () => {},
  tryCheckpointRespawn = () => false
} = {}) {
  if (!game || !game.player || !noDamageKillStreak || !recordSystem || typeof applyDamage !== 'function') {
    throw new TypeError('PlayerDamageController requires game, streak, records and damage dependencies');
  }

  function hurt(damage = 1, cause = 'weapon') {
    if (game.deathSequence) return false;
    const hitScale = Math.max(1, Math.floor(Number(damage) || 1));
    const result = applyDamage(game.player, {
      cooldown: game.damageCooldown,
      cooldownDuration: 1.1,
      invulnerabilityDuration: 1.2,
      armorDamage: 25 * hitScale,
      healthDamage: hitScale
    });
    if (!result.applied) return false;
    game.player.lastDamageCause = cause;
    game.player.lastDamageEvent = Object.freeze({ cause: String(cause || 'weapon'), damage: result.applied,
      armorAbsorbed: !!result.armorAbsorbed, at: Number(game.gameClock) || 0 });
    noDamageKillStreak.reset();
    game.damageCooldown = result.cooldown;
    // World-only impact cue; the classic HUD portrait keeps its existing flash path.
    game.player.damagePulse = 0.62;
    game.player.damagePulseKind = result.armorAbsorbed ? 'armor' : 'health';
    const causeKey = String(cause || '').toLowerCase();
    triggerPlayerPortraitReaction(game.player, /dog|bite|fang/.test(causeKey) ? 'dogBite'
      : /electric|tesla|looper|loper/.test(causeKey) ? 'electric'
        : isExplosiveCause(causeKey) ? 'explosion' : 'damage', .62);
    if (result.armorAbsorbed) setNotice('БРОНЯ ПОГЛОТИЛА УРОН');
    else setNotice(game.notice);
    game.flash = 0.24;
    game.shake = result.defeated ? 2 : 8;
    navigatorRef?.vibrate?.(18);
    tone(78, 0.25, 'sawtooth', 0.08);
    const lethalExplosive = !!result.defeated && (isExplosiveCause(cause) || isExplosiveCause(game.player.lastDamageCause) || hitScale >= 4);
    if (!lethalExplosive) addParticles(game.player.x + 20, game.player.y - 45, '#e36f65', 12);
    if (result.defeated) {
      // applyPlayerDamage already clamps HP; enforce the terminal value here as
      // well so third-party damage adapters cannot leave a fractional remnant.
      game.player.hp = 0;
      if (!game.deathSequence) {
        const savedRun = game.mode === 'story' ? null : recordSystem.save(game.score, game.distance);
        const cx = game.player.x + game.player.w * .5;
        const floorY = Number.isFinite(game.player.y) ? game.player.y : 590;
        const explosive = lethalExplosive;
        game.player.deathPose = true;
        game.deathSequence = { elapsed: 0, remaining: PLAYER_DEATH_PRESENTATION_DURATION, duration: PLAYER_DEATH_PRESENTATION_DURATION,
          savedRun, explosive, cause: String(cause || 'weapon'), completed: false };
        game.visualFx ||= [];
        if (explosive) addParticles(cx, floorY - 38, '#a6aaa2', 24);
        game.visualFx.push({ kind: explosive ? 'playerAshPile' : 'playerDeathBlood',
          x: cx, y: floorY, life: PLAYER_DEATH_PRESENTATION_DURATION, max: PLAYER_DEATH_PRESENTATION_DURATION, radius: explosive ? 28 : 38,
          followPlayer: game.player.onGround === false });
        game.keys && Object.keys(game.keys).forEach(key => { game.keys[key] = false; });
        game.deathSequence.onComplete = () => {
          if (game.mode === 'story' && tryCheckpointRespawn() === true) {
            setNotice('КОНТРОЛЬНАЯ ТОЧКА ВОССТАНОВЛЕНА', 3.2);
            updateHud();
            return;
          }
          const finalRecord = savedRun || recordSystem.save(game.score, game.distance);
          getGameLifecycle()?.gameOver?.();
          updateHud();
          showOverlay('gameover', finalRecord);
        };
        updateHud();
      }
    }
    return true;
  }

  return Object.freeze({ hurt });
}

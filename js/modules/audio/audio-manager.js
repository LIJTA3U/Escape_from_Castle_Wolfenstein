import { createAudioSystem } from './audio-system.js';
import { createWeaponAudio } from '../weapons/weapon-audio.js';

const MUSIC_STATE_VOLUME = Object.freeze({ explore: .31, alert: .36, combat: .43, boss: .48, menu: .22 });
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));

/**
 * The single browser-facing audio facade: music playback, mute/volume state,
 * Web Audio effects and weapon Foley all pass through this manager.
 */
export function createAudioManager({
  isEnabled = () => true,
  visualRandomRange = (min, max) => min + Math.random() * (max - min),
  musicUrl = new URL('../../../assets/audio/Black_Sun_Citadel_Siege_Overture.mp3', import.meta.url).href,
  battleMusicUrl = new URL('../../../assets/audio/IRON_HORIZON_Breach_Protocol.mp3', import.meta.url).href,
  musicVolume = .34,
  createMusicElement = null
} = {}) {
  let enabledOverride = null;
  let musicRequested = false;
  let musicPausedByGame = false;
  let musicState = 'explore';
  let battleMusicActive = false;
  let lastBattlePlayAttempt = -Infinity;
  let baseMusicVolume = clamp01(musicVolume);

  const enabled = () => enabledOverride == null ? !!isEnabled() : enabledOverride;
  const audioSystem = createAudioSystem(enabled);
  const tone = (frequency = 220, duration = .08, type = 'square', volume = .035) =>
    audioSystem.tone(frequency, duration, type === 'metal' ? 'square' : type, volume);
  const sweepTone = (from, to, duration, type = 'sawtooth', volume = .025, delay = 0) =>
    audioSystem.sweep(from, to, duration, type, volume, delay);
  const weaponAudio = createWeaponAudio({ tone, sweep: sweepTone });

  function makeMusicElement() {
    if (typeof createMusicElement === 'function') return createMusicElement(musicUrl);
    const AudioCtor = globalThis.Audio || globalThis.window?.Audio;
    if (typeof AudioCtor !== 'function') return null;
    try { return new AudioCtor(musicUrl); } catch { return null; }
  }

  const music = makeMusicElement();
  const battleMusic = (() => {
    if (typeof createMusicElement === 'function') return createMusicElement(battleMusicUrl);
    const AudioCtor = globalThis.Audio || globalThis.window?.Audio;
    if (typeof AudioCtor !== 'function') return null;
    try { return new AudioCtor(battleMusicUrl); } catch { return null; }
  })();
  if (battleMusic) { battleMusic.loop = true; battleMusic.preload = 'auto'; battleMusic.volume = 0; battleMusic.muted = !enabled(); }
  if (music) {
    music.loop = true;
    music.preload = 'auto';
    music.volume = baseMusicVolume * (MUSIC_STATE_VOLUME[musicState] / .34);
    music.muted = !enabled();
  }

  function applyMusicVolume() {
    if (music) music.volume = clamp01(baseMusicVolume * ((MUSIC_STATE_VOLUME[musicState] || .34) / .34) * (battleMusicActive ? .16 : 1));
    if (battleMusic) battleMusic.volume = clamp01(baseMusicVolume * (battleMusicActive ? .86 : 0));
  }

  function attemptMusicPlayback() {
    if (!enabled() || !musicRequested || musicPausedByGame) return null;
    let result = null;
    if (music) {
      music.muted = false;
      try { result = music.play?.() ?? null; result?.catch?.(() => {}); } catch { result = null; }
    }
    if (battleMusic && battleMusicActive) {
      battleMusic.muted = false;
      // Battle state is evaluated every simulation tick. If a browser rejects
      // the first play() request, retry at a bounded cadence rather than
      // waiting for another state transition that may never happen.
      const now = Date.now();
      try {
        if (battleMusic.paused !== false && now - lastBattlePlayAttempt >= 900) {
          lastBattlePlayAttempt = now;
          const battleResult = battleMusic.play?.();
          battleResult?.catch?.(() => { if (battleMusic.dataset) battleMusic.dataset.playBlocked = '1'; });
        }
      } catch { /* browser autoplay policy; retry on the next cadence */ }
    }
    return result;
  }

  function ensureAudio() {
    const context = audioSystem.ensure();
    musicRequested = true;
    if (battleMusicActive) lastBattlePlayAttempt = -Infinity;
    musicPausedByGame = false;
    attemptMusicPlayback();
    return context;
  }

  function playMusic() {
    musicRequested = true;
    musicPausedByGame = false;
    return attemptMusicPlayback();
  }

  function pauseMusic() {
    musicPausedByGame = true;
    music?.pause?.();
    battleMusic?.pause?.();
  }

  function resumeMusic() {
    musicPausedByGame = false;
    return attemptMusicPlayback();
  }

  function stopMusic({ reset = false } = {}) {
    musicRequested = false;
    musicPausedByGame = false;
    music?.pause?.();
    battleMusic?.pause?.();
    if (reset) {
      if (music && Number.isFinite(music.currentTime)) music.currentTime = 0;
      if (battleMusic && Number.isFinite(battleMusic.currentTime)) battleMusic.currentTime = 0;
    }
  }

  function setEnabled(value) {
    enabledOverride = !!value;
    audioSystem.setEnabled(enabledOverride);
    for (const element of [music, battleMusic]) if (element) {
      element.muted = !enabledOverride;
      if (!enabledOverride) element.pause?.();
    }
    if (enabledOverride) attemptMusicPlayback();
  }

  function setMusicVolume(value) {
    baseMusicVolume = clamp01(value);
    applyMusicVolume();
  }

  function setMusicState(nextState) {
    if (!Object.hasOwn(MUSIC_STATE_VOLUME, nextState)) return false;
    musicState = nextState;
    applyMusicVolume();
    return true;
  }

  function setBattleMusicActive(active) {
    const next = !!active;
    if (battleMusicActive === next) {
      if (next) attemptMusicPlayback();
      return false;
    }
    battleMusicActive = next;
    if (next) lastBattlePlayAttempt = -Infinity;
    applyMusicVolume();
    if (next) attemptMusicPlayback();
    else {
      battleMusic?.pause?.();
      if (battleMusic && Number.isFinite(battleMusic.currentTime)) battleMusic.currentTime = 0;
    }
    return true;
  }

  function sfxRailCannon() { weaponAudio.railCannonShot(); }
  function sfxShot(kind = 0) {
    sweepTone(kind === 2 ? 105 : kind === 3 ? 185 : 145, kind === 2 ? 42 : 65, .075, 'sawtooth', .035);
    sweepTone(900, 180, .045, 'triangle', .014, .006);
  }
  function sfxSuppressedShot() {
    // Dry, compact mechanical report with minimal low-frequency tail.
    sweepTone(210, 82, .045, 'triangle', .012);
    sweepTone(760, 260, .026, 'sine', .005, .004);
    tone(62, .018, 'square', .003);
  }
  function sfxTesla() {
    for (let index = 0; index < 4; index++) {
      sweepTone(120 + visualRandomRange(0, 90), 520 + visualRandomRange(0, 320), .09, 'sawtooth', .018, index * .065);
      sweepTone(1500, 420, .045, 'square', .009, index * .065);
    }
  }
  function sfxGeist() {
    sweepTone(900, 180, .24, 'sine', .025);
    sweepTone(220, 880, .18, 'triangle', .017, .06);
    sweepTone(1700, 620, .12, 'sine', .009, .12);
  }
  function sfxGold() {
    sweepTone(620, 980, .16, 'sine', .025);
    sweepTone(880, 1320, .19, 'triangle', .018, .11);
    sweepTone(1320, 1760, .22, 'sine', .012, .22);
  }
  function sfxDoor() {
    tone(92, .16, 'square', .045);
    sweepTone(180, 72, .24, 'sawtooth', .025, .04);
    tone(420, .045, 'square', .018);
  }
  function sfxHeadshot() {
    sweepTone(980, 260, .11, 'triangle', .04);
    tone(1450, .045, 'sine', .018, .025);
  }
  function sfxLauncher() {
    sweepTone(125, 48, .28, 'sawtooth', .065);
    sweepTone(480, 105, .20, 'square', .025, .035);
    sweepTone(75, 32, .38, 'triangle', .055, .025);
    sweepTone(1100, 220, .15, 'sawtooth', .018, .04);
  }
  function sfxPanzerLoad() {
    sweepTone(420, 185, .19, 'metal', .028);
    tone(680, .035, 'square', .012, .06);
  }
  function sfxRocketFlight() {
    sweepTone(260, 105, .32, 'sawtooth', .019);
    sweepTone(720, 330, .24, 'triangle', .009, .04);
  }
  function sfxRocketImpact() {
    sweepTone(380, 74, .12, 'triangle', .038);
    tone(58, .15, 'square', .026);
  }
  function sfxDogBark() {
    sweepTone(510, 175, .105, 'sawtooth', .038);
    sweepTone(390, 120, .085, 'square', .026, .055);
    tone(92, .055, 'triangle', .016, .018);
  }
  function sfxDogGrowl() {
    sweepTone(145, 62, .28, 'sawtooth', .046);
    sweepTone(205, 78, .22, 'triangle', .026, .035);
    sweepTone(360, 115, .13, 'sawtooth', .014, .12);
  }
  function sfxDogBite() {
    sweepTone(240, 68, .075, 'square', .04);
    tone(56, .09, 'sawtooth', .036, .018);
    tone(780, .018, 'triangle', .012, .04);
  }
  function sfxExplosion() {
    sweepTone(92, 28, .46, 'sawtooth', .075);
    sweepTone(420, 58, .32, 'triangle', .035, .018);
    tone(48, .38, 'square', .05);
  }
  function sfxRadioChatter() {
    // Short, quiet HF static, a tuning sweep and a pair of narrow carrier beeps.
    // It is intentionally sparse: the room should feel occupied, not noisy.
    audioSystem.noise(.24, .012, 1850);
    sweepTone(1320, 360, .19, 'sawtooth', .012, .04);
    tone(740, .028, 'square', .006, .16);
    tone(510, .022, 'triangle', .005, .205);
  }

  function sfxKnifeDraw() {
    sweepTone(360, 1120, .13, 'triangle', .025);
    sweepTone(1850, 620, .075, 'sawtooth', .012, .035);
    tone(92, .045, 'square', .018, .06);
  }
  function sfxKnifeSwing(step = 1) {
    const variation = Math.max(1, Math.min(3, Math.round(step)));
    const low = variation === 1 ? 620 : variation === 2 ? 840 : 470;
    const high = variation === 1 ? 170 : variation === 2 ? 260 : 118;
    sweepTone(low, high, variation === 3 ? .19 : .14, 'sawtooth', .022);
    sweepTone(low * 1.65, high * 1.8, .075, 'triangle', .011, .018);
    if (variation === 3) tone(72, .07, 'square', .016, .025);
  }
  function sfxKnifeHit() {
    sweepTone(980, 240, .065, 'triangle', .028);
    tone(78, .075, 'square', .03);
    sweepTone(1450, 720, .045, 'sine', .009, .02);
  }

  function dispose() {
    stopMusic();
    audioSystem.dispose();
    for (const element of [music, battleMusic]) if (element) {
      element.removeAttribute?.('src');
      element.load?.();
    }
  }

  return Object.freeze({
    ensureAudio, tone, sweepTone,
    playMusic, pauseMusic, resumeMusic, stopMusic, setEnabled, setMusicVolume, setMusicState, setBattleMusicActive,
    get musicState() { return musicState; },
    get musicElement() { return music; },
    get battleMusicElement() { return battleMusic; },
    get battleMusicActive() { return battleMusicActive; },
    dispose,
    sfxRailCannon, sfxShot, sfxSuppressedShot, sfxTesla, sfxGeist, sfxGold, sfxDoor, sfxRadioChatter,
    sfxHeadshot, sfxLauncher, sfxPanzerLoad, sfxRocketFlight,
    sfxRocketImpact, sfxExplosion, sfxDogBark, sfxDogGrowl, sfxDogBite,
    sfxKnifeDraw, sfxKnifeSwing, sfxKnifeHit,
    sfxReloadStart: index => weaponAudio.reloadStart(index),
    sfxMagazineSwap: index => weaponAudio.magazineSwap(index),
    sfxEmptyClick: index => weaponAudio.emptyClick(index)
  });
}

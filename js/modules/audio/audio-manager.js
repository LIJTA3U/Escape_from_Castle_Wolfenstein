import { createAudioSystem } from './audio-system.js';
import { createWeaponAudio } from '../weapons/weapon-audio.js';
import { resolveSurfaceMaterial } from '../world/surface-materials.js';

const MUSIC_STATE_VOLUME = Object.freeze({ explore: .31, alert: .36, combat: .43, boss: .48, menu: .22 });
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));

/**
 * The single browser-facing audio facade: music playback, mute/volume state,
 * Web Audio effects and weapon Foley all pass through this manager.
 */
export function createAudioManager({
  isEnabled = () => true,
  visualRandomRange = (min, max) => min + Math.random() * (max - min),
  musicUrl = new URL('../../../assets/audio/overture.mp3', import.meta.url).href,
  battleMusicUrl = new URL('../../../assets/audio/combat_theme.mp3?v=4.77.0', import.meta.url).href,
  menuMusicUrl = new URL('../../../assets/audio/main_menu_theme.mp3?v=4.77.0', import.meta.url).href,
  musicVolume = .34,
  createMusicElement = null
} = {}) {
  let enabledOverride = null;
  let musicRequested = false;
  let menuMusicRequested = false;
  let menuUnlockBound = false;
  let musicPausedByGame = false;
  let musicState = 'explore';
  let battleMusicActive = false;
  let lastBattlePlayAttempt = -Infinity;
  let baseMusicVolume = clamp01(musicVolume);
  let cinematicMix = 1;

  const enabled = () => enabledOverride == null ? !!isEnabled() : enabledOverride;
  const audioSystem = createAudioSystem(enabled);
  const tone = (frequency = 220, duration = .08, type = 'square', volume = .035, priority = 0) =>
    audioSystem.tone(frequency, duration, type === 'metal' ? 'square' : type, volume, priority);
  const sweepTone = (from, to, duration, type = 'sawtooth', volume = .025, delay = 0, priority = 0) =>
    audioSystem.sweep(from, to, duration, type, volume, delay, priority);
  const weaponAudio = createWeaponAudio({ tone, sweep: sweepTone });

  function makeMusicElement(url) {
    if (typeof createMusicElement === 'function') return createMusicElement(url);
    const AudioCtor = globalThis.Audio || globalThis.window?.Audio;
    if (typeof AudioCtor !== 'function') return null;
    try { return new AudioCtor(url); } catch { return null; }
  }

  const music = makeMusicElement(musicUrl);
  const battleMusic = makeMusicElement(battleMusicUrl);
  const menuMusic = makeMusicElement(menuMusicUrl);
  if (battleMusic) { battleMusic.loop = true; battleMusic.preload = 'auto'; battleMusic.volume = 0; battleMusic.muted = !enabled(); }
  if (music) {
    music.loop = true;
    music.preload = 'auto';
    music.volume = baseMusicVolume * (MUSIC_STATE_VOLUME[musicState] / .34);
    music.muted = !enabled();
  }
  if (menuMusic) { menuMusic.loop = true; menuMusic.preload = 'auto'; menuMusic.volume = baseMusicVolume * .68; menuMusic.muted = !enabled(); }

  function applyMusicVolume() {
    if (music) music.volume = clamp01(baseMusicVolume * ((MUSIC_STATE_VOLUME[musicState] || .34) / .34) * (battleMusicActive ? .16 : 1) * cinematicMix);
    if (battleMusic) battleMusic.volume = clamp01(baseMusicVolume * (battleMusicActive ? .86 : 0) * cinematicMix);
    if (menuMusic) menuMusic.volume = clamp01(baseMusicVolume * .68 * cinematicMix);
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

  function clearMenuGestureUnlock() {
    if (!menuUnlockBound) return;
    const documentRef = globalThis.document || globalThis.window?.document;
    documentRef?.removeEventListener?.('pointerdown', retryMenuMusicFromGesture, true);
    documentRef?.removeEventListener?.('keydown', retryMenuMusicFromGesture, true);
    menuUnlockBound = false;
  }

  function retryMenuMusicFromGesture() {
    if (!menuMusicRequested || !enabled()) { clearMenuGestureUnlock(); return; }
    let result = null;
    try { if (menuMusic) { menuMusic.muted = false; result = menuMusic.play?.() ?? null; } } catch { result = null; }
    if (result?.then) result.then(() => clearMenuGestureUnlock()).catch(() => {});
    else if (!menuMusic || menuMusic.paused === false) clearMenuGestureUnlock();
  }

  function armMenuGestureUnlock() {
    if (menuUnlockBound) return;
    const documentRef = globalThis.document || globalThis.window?.document;
    if (!documentRef?.addEventListener) return;
    menuUnlockBound = true;
    documentRef.addEventListener('pointerdown', retryMenuMusicFromGesture, { once: true, capture: true });
    documentRef.addEventListener('keydown', retryMenuMusicFromGesture, { once: true, capture: true });
  }

  function attemptMenuMusicPlayback() {
    if (!enabled() || !menuMusicRequested || !menuMusic) return null;
    menuMusic.muted = false;
    try {
      const result = menuMusic.play?.() ?? null;
      result?.catch?.(() => armMenuGestureUnlock());
      return result;
    } catch {
      armMenuGestureUnlock();
      return null;
    }
  }

  function playMenuMusic() {
    menuMusicRequested = true;
    musicRequested = false;
    musicPausedByGame = true;
    music?.pause?.();
    battleMusic?.pause?.();
    audioSystem.suspend();
    return attemptMenuMusicPlayback();
  }

  function pauseMenuMusic({ reset = false } = {}) {
    menuMusicRequested = false;
    clearMenuGestureUnlock();
    menuMusic?.pause?.();
    if (reset && menuMusic && Number.isFinite(menuMusic.currentTime)) menuMusic.currentTime = 0;
  }

  function ensureAudio() {
    pauseMenuMusic({ reset: true });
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
    pauseMenuMusic();
    musicPausedByGame = true;
    music?.pause?.();
    battleMusic?.pause?.();
    audioSystem.suspend();
  }

  function resumeMusic() {
    musicPausedByGame = false;
    audioSystem.resume();
    return attemptMusicPlayback();
  }

  function stopMusic({ reset = false } = {}) {
    pauseMenuMusic({ reset });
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
    for (const element of [music, battleMusic, menuMusic, ...scribeVoices.values()]) if (element) {
      element.muted = !enabledOverride;
      if (!enabledOverride) element.pause?.();
    }
    if (enabledOverride) { attemptMusicPlayback(); attemptMenuMusicPlayback(); }
  }

  function setMusicVolume(value) {
    baseMusicVolume = clamp01(value);
    applyMusicVolume();
  }

  function setCinematicMix(value) {
    cinematicMix = clamp01(value);
    applyMusicVolume();
    return cinematicMix;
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
    const profiles = [
      { low: 118, end: 42, body: .045, crack: 1180, tail: 310, noise: .045, cutoff: 2100 },
      { low: 174, end: 72, body: .052, crack: 1480, tail: 420, noise: .052, cutoff: 2800 },
      { low: 82, end: 31, body: .105, crack: 760, tail: 210, noise: .072, cutoff: 1150 },
      { low: 146, end: 55, body: .071, crack: 1040, tail: 260, noise: .06, cutoff: 1850 }
    ];
    const p = profiles[Math.max(0, Math.min(3, Math.floor(Number(kind) || 0)))] || profiles[0];
    sweepTone(p.low, p.end, p.body, 'sawtooth', .035 + (kind === 2 ? .012 : 0));
    audioSystem.noise?.(kind === 2 ? .12 : .065, p.noise, p.cutoff);
    sweepTone(p.crack, p.tail, kind === 2 ? .075 : .04, 'triangle', .018, .004);
    tone(p.low * .52, kind === 2 ? .095 : .045, 'square', .012, .008);
  }
  function sfxMetalImpact(intensity = 1) {
    const gain = Math.max(.45, Math.min(1.6, Number(intensity) || 1));
    audioSystem.noise?.(.09, .052 * gain, 3400);
    sweepTone(1850, 620, .095, 'triangle', .025 * gain);
    sweepTone(960, 1740, .055, 'triangle', .018 * gain, .018);
  }
  function sfxFootstep(surface = 'stone', room = 'outdoor', distant = false, distance = 0) {
    const profile = resolveSurfaceMaterial(surface);
    const material = profile.footstep === 'metal' ? [118, 760, .045] : profile.footstep === 'wood' ? [88, 330, .055] : profile.footstep === 'glass' ? [420, 1450, .025] : profile.footstep === 'gravel' ? [92, 420, .065] : [72, 210, .052];
    const sourceDistance = Math.max(0, Number(distance) || (distant ? 920 : 0));
    const distanceScale = 1 / (1 + sourceDistance / 720);
    const materialAttenuation = .44 + Math.max(.25, Math.min(1, Number(profile.attenuation) || .5)) * .56;
    const scale = (distant ? .52 : room === 'interior' ? .68 : 1) * distanceScale * materialAttenuation;
    const priority = sourceDistance > 1100 ? -4 : sourceDistance > 620 ? -3 : distant ? -2 : -1;
    audioSystem.noise?.(material[2], .038 * scale, profile.sparks ? 2700 : profile.footstep === 'glass' ? 4200 : 1250, priority);
    tone(material[0], material[2] * 1.4, 'triangle', .025 * scale, priority);
    if (room === 'interior' && !distant) sweepTone(material[1], material[1] * .72, .11, 'sine', .009 * scale, .055, priority);
  }
  function sfxAmbient(kind = 'machine', intensity = 1) {
    const volume = Math.max(.25, Math.min(1.3, Number(intensity) || 1));
    if (kind === 'metal-creak') {
      sweepTone(410, 88, .62, 'sawtooth', .017 * volume);
      audioSystem.noise?.(.25, .011 * volume, 780);
    } else if (kind === 'electric-crackle') {
      audioSystem.noise?.(.12, .028 * volume, 4200);
      sweepTone(210, 1450, .18, 'sawtooth', .021 * volume);
      sweepTone(1800, 740, .1, 'square', .01 * volume, .06);
    } else if (kind === 'distant-steps') {
      sfxFootstep('stone', 'outdoor', true, 920);
      sfxFootstep('stone', 'outdoor', true, 920);
      tone(58, .2, 'sine', .007 * volume, .24);
    } else {
      sweepTone(67, 55, .8, 'sine', .018 * volume);
      sweepTone(124, 92, .48, 'triangle', .008 * volume, .18);
      audioSystem.noise?.(.25, .009 * volume, 460);
    }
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
  function sfxRiverWash(gain = 1) {
    const level = clamp01(gain);
    if (!level) return;
    audioSystem.noise(.48, .007 * level, 640);
    tone(78, .34, 'sine', .0045 * level);
  }
  function sfxRiverWind(gain = 1) {
    const level = clamp01(gain);
    if (!level) return;
    audioSystem.noise(.72, .0045 * level, 330);
  }
  function sfxBridgeChain(gain = 1) {
    const level = clamp01(gain);
    if (!level) return;
    sweepTone(420, 150, .28, 'metal', .018 * level);
    tone(66, .22, 'triangle', .012 * level);
  }
  function sfxSawmillWood(gain = 1) {
    const level = clamp01(gain);
    if (!level) return;
    // Sparse wood creak / settling timber; short and filtered by caller distance.
    sweepTone(118, 72, .24, 'triangle', .008 * level);
    tone(48, .16, 'sine', .0035 * level, .07);
  }
  function sfxSawmillMechanism(gain = 1) {
    const level = clamp01(gain);
    if (!level) return;
    // A restrained, cooling motor pulse rather than a continuous loud loop.
    sweepTone(164, 92, .31, 'sawtooth', .007 * level);
    tone(310, .045, 'metal', .006 * level, .11);
  }

  // Current user-supplied AI voice assets. The previous WAV bank is retired.
  const scribeVoiceFiles = [
    'Du bist weit gekommen, Blazkowicz. Doch diese Brücke wird dein Grab.mp3',
    'Du wirst diese Brücke niemals lebend verlassen..mp3',
    'Knie nieder! Die Nachtsonne erwacht!.mp3',
    'umbra-vigilat.mp3', 'scutum-tenebris.mp3', 'non-transibis.mp3'
  ];
  const scribeVoices = new Map();
  let activeScribeVoice = null;
  function sfxScribeVoice(index = 0) {
    if (!enabled()) return false;
    const file = scribeVoiceFiles[Math.max(0, Math.min(scribeVoiceFiles.length - 1, Math.floor(Number(index) || 0)))];
    const url = new URL(`../../../assets/audio/scribe/${file}?v=4.77.0`, import.meta.url).href;
    let voice = scribeVoices.get(file);
    if (!voice) {
      const AudioCtor = globalThis.Audio || globalThis.window?.Audio;
      if (typeof AudioCtor !== 'function') return false;
      try { voice = new AudioCtor(url); voice.preload = 'auto'; scribeVoices.set(file, voice); } catch { return false; }
    }
    try {
      if (activeScribeVoice && activeScribeVoice !== voice) {
        activeScribeVoice.pause?.();
        activeScribeVoice.currentTime = 0;
      }
      voice.pause?.(); voice.currentTime = 0; voice.volume = .54;
      activeScribeVoice = voice;
      const clearActive = () => { if (activeScribeVoice === voice) activeScribeVoice = null; };
      voice.onended = clearActive; voice.onerror = clearActive;
      const result = voice.play?.(); result?.catch?.(() => { clearActive(); });
      return true;
    } catch { activeScribeVoice = null; return false; }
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
  function sfxBayonetSwing() {
    // Longer, heavier steel thrust: a brief air cut followed by the rifle's metal resonance.
    sweepTone(760, 155, .115, 'sawtooth', .027);
    sweepTone(1680, 420, .09, 'triangle', .016, .025);
    tone(96, .08, 'square', .013, .018);
  }
  function sfxBayonetHit() {
    sweepTone(1480, 370, .085, 'metal', .032);
    tone(118, .11, 'square', .035, .006);
    sweepTone(620, 1080, .055, 'triangle', .014, .04);
  }

  function dispose() {
    stopMusic();
    audioSystem.dispose();
    for (const element of [music, battleMusic, menuMusic, ...scribeVoices.values()]) if (element) {
      element.removeAttribute?.('src');
      element.load?.();
    }
  }

  return Object.freeze({
    ensureAudio, tone, sweepTone,
    playMusic, playMenuMusic, pauseMenuMusic, pauseMusic, resumeMusic, stopMusic, setEnabled, setMusicVolume, setMusicState, setBattleMusicActive, setCinematicMix,
    get musicState() { return musicState; },
    get musicElement() { return music; },
    get menuMusicElement() { return menuMusic; },
    get battleMusicElement() { return battleMusic; },
    get battleMusicActive() { return battleMusicActive; },
    dispose,
    sfxRailCannon, sfxShot, sfxSuppressedShot, sfxTesla, sfxGeist, sfxGold, sfxDoor, sfxRadioChatter, sfxScribeVoice,
    sfxRiverWash, sfxRiverWind, sfxBridgeChain, sfxSawmillWood, sfxSawmillMechanism,
    sfxMetalImpact, sfxFootstep, sfxAmbient,
    sfxHeadshot, sfxLauncher, sfxPanzerLoad, sfxRocketFlight,
    sfxRocketImpact, sfxExplosion, sfxDogBark, sfxDogGrowl, sfxDogBite,
    sfxKnifeDraw, sfxKnifeSwing, sfxKnifeHit, sfxBayonetSwing, sfxBayonetHit,
    sfxReloadStart: index => weaponAudio.reloadStart(index),
    sfxMagazineSwap: index => weaponAudio.magazineSwap(index),
    sfxEmptyClick: index => weaponAudio.emptyClick(index)
  });
}

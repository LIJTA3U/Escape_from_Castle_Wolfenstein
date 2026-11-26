import { createAudioSystem } from './audio-system.js';
import { createWeaponAudio } from './weapon-audio.js';

/** Owns browser audio initialization and the game's synthesized sound palette. */
export function createAudioRuntime({
  isEnabled = () => true,
  visualRandomRange = (min, max) => min + Math.random() * (max - min)
} = {}) {
  const audioSystem = createAudioSystem(isEnabled);
  const tone = (frequency = 220, duration = .08, type = 'square', volume = .035) =>
    audioSystem.tone(frequency, duration, type === 'metal' ? 'square' : type, volume);
  const sweepTone = (from, to, duration, type = 'sawtooth', volume = .025, delay = 0) =>
    audioSystem.sweep(from, to, duration, type, volume, delay);
  const weaponAudio = createWeaponAudio({ tone, sweep: sweepTone });

  function sfxRailCannon() { weaponAudio.railCannonShot(); }
  function sfxShot(kind = 0) {
    sweepTone(kind === 2 ? 105 : kind === 3 ? 185 : 145, kind === 2 ? 42 : 65, .075, 'sawtooth', .035);
    sweepTone(900, 180, .045, 'triangle', .014, .006);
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

  return Object.freeze({
    ensureAudio: () => audioSystem.ensure(), tone, sweepTone,
    sfxRailCannon, sfxShot, sfxTesla, sfxGeist, sfxGold, sfxDoor,
    sfxHeadshot, sfxLauncher, sfxPanzerLoad, sfxRocketFlight,
    sfxRocketImpact, sfxExplosion, sfxDogBark, sfxDogGrowl, sfxDogBite,
    sfxReloadStart: index => weaponAudio.reloadStart(index),
    sfxMagazineSwap: index => weaponAudio.magazineSwap(index),
    sfxEmptyClick: index => weaponAudio.emptyClick(index)
  });
}

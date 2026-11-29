#!/usr/bin/env python3
"""Generate an original, loopable dark military-orchestral game cue (no sampled source audio)."""
from pathlib import Path
import math
import numpy as np
import soundfile as sf

SR = 44100
BPM = 100
BEAT = 60.0 / BPM
BAR = BEAT * 4
BARS = 40
DURATION = BAR * BARS
N = int(round(DURATION * SR))
LEFT = np.zeros(N, dtype=np.float32)
RIGHT = np.zeros(N, dtype=np.float32)


def midi_hz(note):
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def add_note(start, duration, note, amplitude, voice='strings', pan=0.0, attack=None, release=None, detune=0.0):
    start_i = max(0, int(start * SR))
    end_i = min(N, int((start + duration) * SR))
    if end_i <= start_i:
        return
    t = np.arange(end_i - start_i, dtype=np.float32) / SR
    freq = midi_hz(note)
    phase = (2 * np.pi * freq * (1.0 + detune) * t).astype(np.float32)
    if voice == 'strings':
        vibrato = 1.0 + 0.0025 * np.sin(2 * np.pi * 4.7 * t)
        mod_phase = (2 * np.pi * freq * t * vibrato).astype(np.float32)
        signal = (0.62 * np.sin(mod_phase) + 0.22 * np.sin(2 * mod_phase + .15) +
                  0.10 * np.sin(3 * mod_phase + .4) + 0.045 * np.sin(4 * mod_phase + .7))
        atk = attack if attack is not None else .07
        rel = release if release is not None else .14
        sustain = .82
    elif voice == 'brass':
        signal = (0.48 * np.sin(phase) + 0.31 * np.sin(2 * phase + .11) +
                  0.18 * np.sin(3 * phase + .2) + 0.09 * np.sin(4 * phase + .3) +
                  0.035 * np.sin(5 * phase + .5))
        signal = np.tanh(signal * 1.8)
        atk = attack if attack is not None else .045
        rel = release if release is not None else .22
        sustain = .68
    elif voice == 'organ':
        signal = .55 * np.sin(phase) + .28 * np.sin(2 * phase) + .16 * np.sin(3 * phase)
        atk = attack if attack is not None else .16
        rel = release if release is not None else .28
        sustain = .78
    elif voice == 'bass':
        signal = .78 * np.sin(phase) + .19 * np.sin(2 * phase + .2) + .06 * np.sin(3 * phase)
        atk = attack if attack is not None else .012
        rel = release if release is not None else .10
        sustain = .95
    elif voice == 'bell':
        signal = (np.sin(phase) + .46 * np.sin(2.71 * phase + .2) +
                  .22 * np.sin(4.13 * phase + .55) + .12 * np.sin(6.7 * phase + .9)) / 1.8
        atk = attack if attack is not None else .006
        rel = release if release is not None else .62
        sustain = .4
    elif voice == 'alarm':
        glide = np.linspace(0, 1, len(t), dtype=np.float32)
        glide_phase = 2 * np.pi * (freq * t + (freq * .035) * t * glide)
        signal = .7 * np.sin(glide_phase) + .22 * np.sin(2 * glide_phase + .12)
        atk = attack if attack is not None else .045
        rel = release if release is not None else .18
        sustain = .5
    else:
        signal = np.sin(phase)
        atk, rel, sustain = .02, .10, .8

    envelope = np.ones_like(t)
    if atk > 0:
        envelope *= np.minimum(1.0, t / atk)
    if rel > 0:
        remaining = np.maximum(0.0, duration - t)
        release_env = np.minimum(1.0, remaining / rel)
        envelope *= np.where(t > duration - rel, release_env, 1.0)
    # A gentle held-level contour keeps staccato voices controlled and avoids clicks.
    envelope *= sustain + (1.0 - sustain) * np.exp(-t * 1.5)
    signal = signal.astype(np.float32) * envelope * np.float32(amplitude)

    pan = float(np.clip(pan, -1.0, 1.0))
    l_gain = math.sqrt((1.0 - pan) * .5)
    r_gain = math.sqrt((1.0 + pan) * .5)
    LEFT[start_i:end_i] += signal * np.float32(l_gain)
    RIGHT[start_i:end_i] += signal * np.float32(r_gain)


def add_kick(start, amplitude=.19, length=.42, pan=0.0):
    start_i = max(0, int(start * SR)); end_i = min(N, int((start + length) * SR))
    if end_i <= start_i: return
    t = np.arange(end_i - start_i, dtype=np.float32) / SR
    freq = 83.0 * np.exp(-t * 6.2) + 34.0
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 8.5)
    signal = (np.sin(phase) + .25 * np.sin(phase * 2.01)) * env * amplitude
    pan = float(np.clip(pan, -1, 1)); lg = math.sqrt((1-pan)*.5); rg = math.sqrt((1+pan)*.5)
    LEFT[start_i:end_i] += signal.astype(np.float32) * lg
    RIGHT[start_i:end_i] += signal.astype(np.float32) * rg


def add_snare(start, amplitude=.075, length=.22, pan=0.0):
    start_i = max(0, int(start * SR)); end_i = min(N, int((start + length) * SR))
    if end_i <= start_i: return
    t = np.arange(end_i - start_i, dtype=np.float32) / SR
    # Deterministic noise with a simple high-pass contour; no external samples.
    rng = np.random.default_rng(int(start * 10000) + 941)
    noise = rng.standard_normal(len(t)).astype(np.float32)
    hp = np.concatenate(([0.0], np.diff(noise))).astype(np.float32)
    tone = np.sin(2 * np.pi * (188.0 - 65.0 * (t / length)) * t).astype(np.float32)
    env = np.exp(-t * 19.0)
    signal = (0.66 * hp + .34 * tone) * env * amplitude
    pan = float(np.clip(pan, -1, 1)); lg = math.sqrt((1-pan)*.5); rg = math.sqrt((1+pan)*.5)
    LEFT[start_i:end_i] += signal * np.float32(lg)
    RIGHT[start_i:end_i] += signal * np.float32(rg)


# D-Phrygian / minor-key harmonic bed: original progression, unrelated to the uploaded melody.
progression = [
    (38, [50, 53, 56, 57]),   # Dm(add b9)
    (34, [46, 50, 53]),      # Bb
    (36, [48, 51, 55]),      # Cm
    (33, [45, 49, 52, 58]),  # A7(b9)
    (43, [50, 53, 58]),      # Gm
    (39, [46, 51, 55]),      # Eb
    (34, [46, 50, 53]),      # Bb
    (33, [45, 49, 52, 58]),  # A7(b9)
]

# Long low drone and distant choir-like organ; the top note shifts slowly by bar.
for bar in range(BARS):
    root, chord = progression[bar % len(progression)]
    start = bar * BAR
    add_note(start, BAR * 1.08, root - 12, .046, 'organ', pan=-.14, attack=.35, release=.5)
    if bar % 2 == 0:
        add_note(start + .02, BAR * 1.6, chord[0] + 12, .018, 'organ', pan=.18, attack=.55, release=.7)

# Staccato low strings: alternating root/fifth eighths make a restrained march ostinato.
for bar in range(2, BARS):
    root, chord = progression[bar % len(progression)]
    for step in range(8):
        start = bar * BAR + step * (BEAT / 2)
        note = root if step % 2 == 0 else (root + 7)
        add_note(start, BEAT * .34, note, .043, 'strings', pan=(-.20 if step % 2 else .16), attack=.018, release=.08)
        if bar >= 16 and step in (3, 7):
            add_note(start, BEAT * .20, note + 12, .018, 'strings', pan=.25, attack=.01, release=.06)

# Muted brass pulses; the harmony is voiced as compact, descending military calls.
for bar in range(4, BARS):
    root, chord = progression[bar % len(progression)]
    start = bar * BAR
    intensity = .7 if bar < 12 else .9 if bar < 24 else 1.0
    for beat in (0, 2.5):
        at = start + beat * BEAT
        add_note(at, BEAT * .72, root, .075 * intensity, 'brass', pan=-.12, attack=.05, release=.18)
        add_note(at, BEAT * .64, chord[1], .045 * intensity, 'brass', pan=.12, attack=.06, release=.19)
        if bar >= 12:
            add_note(at + .012, BEAT * .5, chord[-1], .023 * intensity, 'brass', pan=.28, attack=.07, release=.16)

# An original horn motif, deliberately angular and not derived from the reference track.
melody = [62, 63, 69, 65, 60, 58, 65, 64, 62, 69, 70, 65, 63, 60, 58, 57]
for bar in range(4, BARS):
    if bar % 2 == 1:
        idx = ((bar - 4) // 2) % len(melody)
        base = melody[idx]
        start = bar * BAR + .06
        add_note(start, BEAT * .72, base, .036 if bar < 12 else .048, 'brass', pan=.34, attack=.05, release=.22)
        if bar >= 20:
            add_note(start + BEAT, BEAT * .46, base - 5, .024, 'brass', pan=-.25, attack=.04, release=.16)

# Alarm-like metallic interval: two alternating notes, sparse and pitched as an original warning signal.
for bar in range(0, BARS, 4):
    if bar in (0, 4, 8, 12, 16, 20, 24, 28):
        t0 = bar * BAR + .16
        add_note(t0, BEAT * .9, 86 if bar % 8 == 0 else 84, .026, 'alarm', pan=-.32, attack=.04, release=.2)
        add_note(t0 + BEAT * 1.35, BEAT * .75, 85 if bar % 8 == 0 else 83, .022, 'alarm', pan=.32, attack=.04, release=.18)

# Heavy military percussion is introduced gradually and peaks in the final third.
for bar in range(8, BARS):
    start = bar * BAR
    level = .65 if bar < 16 else .82 if bar < 24 else 1.0
    add_kick(start, .15 * level, .4, pan=-.08)
    add_kick(start + 2 * BEAT, .115 * level, .34, pan=.06)
    if bar >= 12:
        add_snare(start + BEAT, .052 * level, .18, pan=.18)
        add_snare(start + 3 * BEAT, .067 * level, .21, pan=-.16)
    if bar >= 24 and bar % 2 == 1:
        # Short double-stroke roll leading into the next bar.
        add_snare(start + 3.25 * BEAT, .042, .12, pan=.08)
        add_snare(start + 3.55 * BEAT, .048, .12, pan=-.08)

# Bell/metallic impacts punctuate section changes without copying any sampled sound.
for bar in (7, 15, 23, 31, 39):
    t0 = bar * BAR + 3 * BEAT
    add_note(t0, .85, 74 if bar in (7, 23) else 77, .035, 'bell', pan=.4 if bar % 2 else -.4)
    add_note(t0 + .22, .65, 73 if bar in (7, 23) else 76, .016, 'bell', pan=-.4 if bar % 2 else .4)

# The extended closing movement (bars 32–39) introduces a fresh upper-string answer,
# then returns to the A-dominant warning chord so the loop resolves naturally to D minor.
for bar in range(32, 40):
    root, chord = progression[bar % len(progression)]
    start = bar * BAR
    if bar % 2 == 0:
        add_note(start + BEAT * .5, BEAT * .68, chord[-1] + 12, .026, 'strings', pan=-.28, attack=.035, release=.16)
        add_note(start + BEAT * 2.5, BEAT * .42, chord[1] + 12, .021, 'strings', pan=.30, attack=.025, release=.13)
    else:
        add_note(start + BEAT * 1.5, BEAT * .78, root + 19, .031, 'brass', pan=.22, attack=.055, release=.20)
    if bar >= 36:
        add_note(start + BEAT * 3.0, BEAT * .30, root + 12, .018, 'bell', pan=-.15 if bar % 2 else .15)

# A restrained stereo echo provides room depth; the final A-dominant bar resolves into D minor on loop.
base_l = LEFT.copy(); base_r = RIGHT.copy()
for delay_s, gain, swap in ((.17, .18, True), (.31, .10, False), (.49, .055, True)):
    shift = int(delay_s * SR)
    if swap:
        LEFT[shift:] += base_r[:-shift] * gain
        RIGHT[shift:] += base_l[:-shift] * gain
    else:
        LEFT[shift:] += base_l[:-shift] * gain
        RIGHT[shift:] += base_r[:-shift] * gain

# Gentle saturation and peak normalization; no hard limiter artifacts.
LEFT[:] = np.tanh(LEFT * 1.35)
RIGHT[:] = np.tanh(RIGHT * 1.35)
peak = max(float(np.max(np.abs(LEFT))), float(np.max(np.abs(RIGHT))), 1e-6)
target_peak = 0.84
scale = target_peak / peak
stereo = np.column_stack((LEFT * scale, RIGHT * scale)).astype(np.float32)

out = Path(__file__).resolve().parents[1] / 'assets' / 'audio' / 'Black_Sun_Citadel_Siege_Overture.wav'
sf.write(out, stereo, SR, subtype='PCM_16')
print(f'Wrote {out} ({DURATION:.2f}s / {BARS} bars, {SR} Hz, peak={target_peak:.2f})')

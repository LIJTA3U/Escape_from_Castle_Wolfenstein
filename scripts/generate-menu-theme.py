#!/usr/bin/env python3
"""Generate the original Perimeter Blackout main-menu soundtrack.

The composition is synthesized from oscillators, shaped noise and procedural
percussion. It does not sample, transcribe or reuse the supplied reference.
Requires numpy, scipy and ffmpeg. Run from the repository root.
"""
from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "audio" / "Perimeter_Blackout_Menu_Theme.mp3"
SR = 44_100
BPM = 100
BEAT = 60.0 / BPM
BAR = 4 * BEAT
BARS = 32
DURATION = BAR * BARS
N = int(round(DURATION * SR))
RNG = np.random.default_rng(431)


def filt(data: np.ndarray, cutoff: float, kind: str = "lowpass") -> np.ndarray:
    return sosfilt(butter(3, cutoff, btype=kind, fs=SR, output="sos"), data)


def midi_hz(note: float) -> float:
    return 440.0 * 2.0 ** ((note - 69.0) / 12.0)


def add_voice(dst: np.ndarray, start: float, duration: float, midi: float,
              amp: float, *, drive: float = 1.0, upper: bool = False) -> None:
    first = max(0, int(start * SR))
    count = min(int(duration * SR), N - first)
    if count <= 0:
        return
    t = np.arange(count, dtype=np.float32) / SR
    freq = midi_hz(midi)
    phase = 2 * np.pi * freq * t
    # A deliberately original, detuned industrial-string voice.
    raw = (np.sin(phase) + 0.52 * np.sin(2.01 * phase + 0.17) +
           0.27 * np.sin(3.0 * phase + 0.41) + 0.12 * np.sin(5.03 * phase))
    if upper:
        raw += 0.20 * np.sin(7.0 * phase + 0.2)
    wave = np.tanh(raw * drive)
    attack = min(0.018, duration * 0.12)
    release = min(0.11 if upper else 0.16, duration * 0.38)
    env = np.ones(count, dtype=np.float32)
    a = max(1, int(attack * SR))
    r = max(1, int(release * SR))
    env[:a] *= np.linspace(0, 1, a, dtype=np.float32)
    env[-r:] *= np.linspace(1, 0, r, dtype=np.float32)
    if not upper:
        wave = filt(wave, 1_450 if midi < 48 else 2_100)
    dst[first:first + count] += wave * env * amp


def add_kick(dst: np.ndarray, start: float, amp: float = 0.68) -> None:
    first = int(start * SR)
    count = min(int(0.38 * SR), N - first)
    if count <= 0:
        return
    t = np.arange(count, dtype=np.float32) / SR
    phase = 2 * np.pi * (42.0 * t + 78.0 * (1 - np.exp(-t * 18.0)) / 18.0)
    body = np.sin(phase) * np.exp(-t * 9.0)
    click = RNG.normal(0, 1, count).astype(np.float32) * np.exp(-t * 115.0)
    dst[first:first + count] += (body + 0.10 * click) * amp


def add_snare(dst: np.ndarray, start: float, amp: float = 0.28) -> None:
    first = int(start * SR)
    count = min(int(0.29 * SR), N - first)
    if count <= 0:
        return
    t = np.arange(count, dtype=np.float32) / SR
    noise = RNG.normal(0, 1, count).astype(np.float32)
    noise = filt(noise, 1_000, "highpass")
    noise *= np.exp(-t * 19.0)
    ring = (np.sin(2 * np.pi * 185 * t) + 0.36 * np.sin(2 * np.pi * 310 * t)) * np.exp(-t * 24)
    dst[first:first + count] += (0.7 * noise + 0.3 * ring) * amp


def add_hat(dst: np.ndarray, start: float, amp: float = 0.08, length: float = 0.075) -> None:
    first = int(start * SR)
    count = min(int(length * SR), N - first)
    if count <= 0:
        return
    t = np.arange(count, dtype=np.float32) / SR
    noise = RNG.normal(0, 1, count).astype(np.float32)
    noise = filt(noise, 6_200, "highpass")
    envelope = np.exp(-t * (46 if length < 0.1 else 18))
    dst[first:first + count] += noise * envelope * amp


def add_impact(dst: np.ndarray, start: float, amp: float = 0.30) -> None:
    first = int(start * SR)
    count = min(int(1.05 * SR), N - first)
    if count <= 0:
        return
    t = np.arange(count, dtype=np.float32) / SR
    hit = np.zeros(count, dtype=np.float32)
    for hz, level, decay in ((173, 1.0, 5.0), (287, .62, 7.2),
                             (431, .42, 9.0), (719, .27, 12.0),
                             (1_037, .17, 15.0)):
        hit += level * np.sin(2 * np.pi * (hz + 7 * np.sin(t * 3.2)) * t) * np.exp(-t * decay)
    air = RNG.normal(0, 1, count).astype(np.float32)
    air = filt(air, 1_500, "highpass") * np.exp(-t * 32)
    dst[first:first + count] += (hit * .22 + air * .12) * amp


# Main industrial-string and low-frequency pulse beds.
mono = np.zeros(N, dtype=np.float32)
time = np.arange(N, dtype=np.float32) / SR
# Dark sub-drone in D, A and the uneasy half-step above the tonic.
drone = (0.105 * np.sin(2 * np.pi * 36.71 * time) +
         0.060 * np.sin(2 * np.pi * 55.00 * time + .18) +
         0.034 * np.sin(2 * np.pi * 82.41 * time + .58) +
         0.020 * np.sin(2 * np.pi * 110.0 * time + 1.1))
drone *= (0.80 + 0.20 * np.sin(2 * np.pi * 0.085 * time))
mono += drone

# Filtered machinery air, with a slow irregular pulse.
wind = RNG.normal(0, 1, N).astype(np.float32)
wind = filt(wind, 310)
wind *= (0.16 + 0.08 * np.sin(2 * np.pi * .047 * time + .9))
mono += wind * .12

# Eight-bar riff cells: D / F / G / C with a descending B-flat answer.
roots = [38, 41, 43, 36, 38, 34, 41, 36]
pattern = [
    (0.00, 0.37, 0), (0.75, 0.20, 0), (1.50, 0.31, 7),
    (2.00, 0.36, 0), (2.75, 0.18, 3), (3.25, 0.42, -2),
]
for bar in range(BARS):
    root = roots[(bar // 2 + (bar // 8)) % len(roots)]
    if bar < 3:
        intensity = .0
    elif bar < 8:
        intensity = .50
    elif bar < 24:
        intensity = .80 if bar % 8 < 6 else .94
    elif bar < 29:
        intensity = 1.0
    else:
        intensity = .56
    start_bar = bar * BAR
    if intensity:
        for beat, length, offset in pattern:
            # Rotate one hit every other bar so the pattern breathes.
            if bar % 2 and beat == .75:
                continue
            note = root + offset
            add_voice(mono, start_bar + beat * BEAT, length * BEAT,
                      note, .17 * intensity, drive=2.8)
            if intensity > .75 and beat in (0.0, 2.0):
                add_voice(mono, start_bar + beat * BEAT, .29 * BEAT,
                          note + 12, .052 * intensity, drive=2.3, upper=True)
        # A low power-chord swell on the first beat of alternate bars.
        if bar % 2 == 0:
            add_voice(mono, start_bar + .02, 1.35 * BEAT, root + 7,
                      .045 * intensity, drive=1.8, upper=True)

    # A sparse, original four-note warning motif in the upper register.
    if bar >= 4 and bar % 2 == 0:
        motif = [62, 65, 67, 70, 69, 65, 64, 62]
        idx = (bar // 2) % len(motif)
        add_voice(mono, start_bar + 1.12 * BEAT, .48 * BEAT,
                  motif[idx], .038 * intensity, drive=1.5, upper=True)

    if bar >= 2:
        # Heavy half-time drums grow in after the opening briefing bars.
        drum_scale = .65 if bar < 8 else (1.0 if bar < 28 else .62)
        add_kick(mono, start_bar + 0.00 * BEAT, .60 * drum_scale)
        if bar >= 8 or bar % 2 == 1:
            add_kick(mono, start_bar + 2.00 * BEAT, .52 * drum_scale)
        if bar >= 5:
            add_snare(mono, start_bar + 1.00 * BEAT, .23 * drum_scale)
            add_snare(mono, start_bar + 3.00 * BEAT, .28 * drum_scale)
        for half in range(8):
            if bar >= 8 or half in (2, 6):
                add_hat(mono, start_bar + half * .5 * BEAT,
                        (.045 if half % 2 else .066) * drum_scale,
                        .09 if half % 2 else .12)
    if bar in (3, 7, 11, 15, 19, 23, 27, 31):
        add_impact(mono, start_bar + (0.0 if bar % 4 == 3 else 3.65) * BEAT,
                   .26 if bar < 8 else .38)

# Add a quiet metallic echo trail and a subtle stereo width without using samples.
delay_a = int(.115 * SR)
delay_b = int(.237 * SR)
left = mono.copy()
right = mono.copy()
left[delay_a:] += mono[:-delay_a] * .105
left[delay_b:] += mono[:-delay_b] * .050
right[int(.143 * SR):] += mono[:-int(.143 * SR)] * .095
right[delay_b:] += mono[:-delay_b] * .070
# Small difference in the high harmonic wind keeps headphones wide but centered.
right += .014 * np.sin(2 * np.pi * 83.1 * time + .7)

stereo = np.column_stack((left, right))
# Smooth loop boundary using a one-second equal-power circular crossfade.
fade_n = int(1.0 * SR)
theta = np.linspace(0, np.pi / 2, fade_n, dtype=np.float32)[:, None]
blend = stereo[-fade_n:] * np.cos(theta) + stereo[:fade_n] * np.sin(theta)
stereo = np.concatenate((blend, stereo[fade_n:-fade_n]), axis=0)
# Soft saturation and mastering headroom.
stereo = np.tanh(stereo * 1.42)
peak = float(np.max(np.abs(stereo))) or 1.0
stereo = stereo * (0.88 / peak)

OUT.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as temp_dir:
    wav_path = Path(temp_dir) / "perimeter-blackout.wav"
    sf.write(wav_path, stereo, SR, subtype="PCM_16")
    subprocess.run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(wav_path), "-codec:a", "libmp3lame", "-b:a", "192k",
        "-joint_stereo", "1", str(OUT)
    ], check=True)

print(f"Wrote {OUT} ({OUT.stat().st_size:,} bytes), source duration {DURATION:.1f}s, loop duration {len(stereo) / SR:.1f}s")

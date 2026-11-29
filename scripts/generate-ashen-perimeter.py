#!/usr/bin/env python3
"""Create an original industrial-metal combat loop for the escape-campaign finale.
No external samples or melodic material are used.
"""
from pathlib import Path
import math
import numpy as np
import soundfile as sf

SR = 44100
BPM = 132
BEAT = 60.0 / BPM
BAR = BEAT * 4
BARS = 32
DURATION = BAR * BARS
N = int(round(DURATION * SR))
L = np.zeros(N, dtype=np.float32)
R = np.zeros(N, dtype=np.float32)
rng = np.random.default_rng(46021)

def hz(note):
    return 440.0 * 2.0 ** ((note - 69) / 12.0)

def pan_add(start, signal, pan=0.0):
    i = max(0, int(start * SR))
    if i >= N: return
    signal = np.asarray(signal, dtype=np.float32)
    length = min(len(signal), N - i)
    if length <= 0: return
    pan = float(np.clip(pan, -1.0, 1.0))
    gl = math.sqrt((1.0 - pan) * 0.5)
    gr = math.sqrt((1.0 + pan) * 0.5)
    L[i:i+length] += signal[:length] * gl
    R[i:i+length] += signal[:length] * gr

def guitar(start, duration, note, amp=0.12, pan=0.0, mute=True, octave=0):
    count = min(N - int(start * SR), max(1, int(duration * SR)))
    if count <= 0: return
    t = np.arange(count, dtype=np.float32) / SR
    f = hz(note + octave)
    phase = (f * t) % 1.0
    phase2 = ((f * 1.006) * t + .13) % 1.0
    saw1 = 2.0 * phase - 1.0
    saw2 = 2.0 * phase2 - 1.0
    raw = .48 * saw1 + .31 * saw2 + .20 * np.sin(2*np.pi*f*t) + .11*np.sin(2*np.pi*f*2.01*t+.2)
    raw = np.tanh(raw * (3.4 if mute else 2.7))
    attack = .003 if mute else .012
    release = min(.09 if mute else .15, duration * .45)
    env = np.minimum(1, t / max(attack, .001))
    if release > 0:
        env *= np.clip((duration - t) / release, 0, 1)
    if mute:
        env *= .82 + .18 * np.exp(-t * 16)
    else:
        env *= .70 + .30 * np.exp(-t * 2.8)
    pan_add(start, raw * env * amp, pan)

def bass(start, duration, note, amp=.22, pan=0):
    count = min(N - int(start * SR), max(1, int(duration * SR)))
    if count <= 0: return
    t = np.arange(count, dtype=np.float32) / SR
    f = hz(note)
    phase = 2*np.pi*f*t
    raw = .74*np.sin(phase) + .24*np.sin(2*phase+.1) + .12*np.sin(3*phase+.3)
    raw = np.tanh(raw*2.0)
    env = np.minimum(1, t/.006) * np.clip((duration-t)/.11, 0, 1)
    pan_add(start, raw*env*amp, pan)

def kick(start, amp=.28, length=.36):
    count = min(N-int(start*SR), int(length*SR))
    if count <= 0: return
    t = np.arange(count, dtype=np.float32)/SR
    phase = 2*np.pi*np.cumsum(92*np.exp(-t*8.5)+31)/SR
    body = np.sin(phase) + .22*np.sin(phase*1.98)
    click = rng.standard_normal(count).astype(np.float32)*np.exp(-t*190)*.12
    env = np.exp(-t*10.5)
    pan_add(start, (body*env+click)*amp, -.06)

def snare(start, amp=.16, length=.24, pan=.12):
    count = min(N-int(start*SR), int(length*SR))
    if count <= 0: return
    t = np.arange(count, dtype=np.float32)/SR
    noise = rng.standard_normal(count).astype(np.float32)
    hp = np.concatenate(([0.0], np.diff(noise))).astype(np.float32)
    tone = np.sin(2*np.pi*(192-42*t/length)*t)
    env = np.exp(-t*19)
    pan_add(start, (hp*.72+tone*.28)*env*amp, pan)

def hat(start, amp=.035, length=.075, pan=.35):
    count = min(N-int(start*SR), int(length*SR))
    if count <= 0: return
    t = np.arange(count, dtype=np.float32)/SR
    noise = rng.standard_normal(count).astype(np.float32)
    hp = np.concatenate(([0.0], np.diff(noise))).astype(np.float32)
    pan_add(start, hp*np.exp(-t*54)*amp, pan)

def clang(start, note, amp=.10, length=.65, pan=-.25):
    count=min(N-int(start*SR),int(length*SR))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR
    f=hz(note)
    raw=(np.sin(2*np.pi*f*t)+.53*np.sin(2*np.pi*f*2.73*t+.4)+.26*np.sin(2*np.pi*f*4.11*t+.8)+.12*np.sin(2*np.pi*f*6.37*t))
    transient=rng.standard_normal(count).astype(np.float32)*np.exp(-t*65)*.3
    env=np.exp(-t*4.5)*(1-np.exp(-t*45))
    pan_add(start,(raw*env+transient)*amp,pan)

# Original D-Phrygian riff; syncopated accents and rests are intentionally not
# derived from the supplied reference recording.
roots = [38, 39, 34, 36, 38, 41, 34, 33]  # D, Eb, Bb, C, D, F, Bb, A
riff_a = [0, None, 0, 7, None, 3, 0, None, 10, None, 7, 3, None, 0, 5, None]
riff_b = [0, 0, None, 3, 7, None, 10, 7, None, 5, 3, None, 0, None, 7, 10]

# Sub-bass drone and distant industrial harmonic bed.
for bar in range(BARS):
    root = roots[(bar // 4) % len(roots)]
    at = bar * BAR
    bass(at, BAR * .98, root - 12, .105, -.08)
    bass(at + BAR * .5, BAR * .34, root - 5, .075, .10)
    if bar % 4 == 0:
        clang(at + .03, root + 24, .055, .95, .48)

# Four linked sections: sparse ignition, full drive, half-time breakdown, final push.
for bar in range(BARS):
    section = 0 if bar < 4 else 1 if bar < 14 else 2 if bar < 22 else 3
    root = roots[(bar // 2) % len(roots)]
    pattern = riff_a if (bar % 4 in (0, 1)) else riff_b
    if section == 0:
        density = .50
    elif section == 2:
        density = .72
    else:
        density = 1.0
    for step, offset in enumerate(pattern):
        if offset is None or (section == 0 and step % 4 in (1, 3)):
            continue
        start = bar*BAR + step*(BEAT/4)
        duration = BEAT*.19 if step % 4 else BEAT*.28
        note = root + offset
        amp = (.073 if section == 0 else .13 if section in (1,3) else .095)
        guitar(start, duration, note, amp, pan=(-.34 if step%2==0 else .28), mute=True)
        if section >= 1 and step in (0, 6, 12):
            guitar(start, duration*.9, note+12, amp*.32, pan=.48, mute=True)
    # Broad chord stabs mark each four-bar change.
    if bar % 4 == 0 and section >= 1:
        guitar(bar*BAR + BEAT*1.5, BEAT*.48, root+12, .09, -.12, mute=False)
        guitar(bar*BAR + BEAT*3.0, BEAT*.34, root+7, .07, .16, mute=False)

# Mechanical drums. The first phrase leaves space; the final phrase adds double kicks and tom-like impacts.
for bar in range(2, BARS):
    section = 1 if bar < 14 else 2 if bar < 22 else 3
    level = .78 if section == 1 else .68 if section == 2 else 1.0
    start = bar*BAR
    if section == 2:
        for beat in (0, 2): kick(start+beat*BEAT, .21*level, .32)
        snare(start+3*BEAT, .12*level, .25, -.18)
    else:
        for beat in (0, 1.5, 2.5):
            if section == 3 or beat in (0,2.5): kick(start+beat*BEAT, .27*level, .34)
        snare(start+BEAT, .15*level, .22, .18)
        snare(start+3*BEAT, .18*level, .24, -.2)
    for sub in range(8):
        if section != 2 or sub % 2 == 0:
            hat(start+sub*(BEAT/2), .028*(1.0 if section==3 else .76), .055, -.4 if sub%2 else .42)
    if section == 3 and bar % 2 == 1:
        for offset in (3.0, 3.25, 3.5, 3.75):
            snare(start+offset*BEAT, .06, .105, -.1 if offset%0.5 else .1)

# Industrial impacts, reverse-like swells and short dissonant warning calls.
for bar in (3, 7, 13, 21, 29, 31):
    at = bar*BAR + 3.25*BEAT
    clang(at, 74 if bar%2 else 77, .12, .9, .55 if bar%4 else -.55)
    clang(at+.19, 61 if bar%2 else 63, .055, .54, -.35 if bar%4 else .35)
for bar in (6, 12, 20, 28):
    at = bar*BAR + 3*BEAT
    count=int(.45*SR)
    t=np.arange(count,dtype=np.float32)/SR
    noise=rng.standard_normal(count).astype(np.float32)
    swell=np.cumsum(noise)*.0015
    swell=np.tanh(swell*3)*np.linspace(0,1,count,dtype=np.float32)
    pan_add(at,swell*.035,-.2)
    clang(at+.42, 84 if bar%2 else 82, .075, .7, .25)

# A short, distinct lead motif in the final third, with no recognizable borrowed melody.
lead = [74, 75, 81, 77, 72, 70, 77, 76]
for bar in range(22, 32):
    if bar % 2 == 0:
        note=lead[((bar-22)//2)%len(lead)]
        guitar(bar*BAR + .25*BEAT, .72*BEAT, note, .055, .35, mute=False)
        guitar(bar*BAR + 2.6*BEAT, .36*BEAT, note-5, .032, -.32, mute=False)

# Soft loop tail and saturation with enough headroom for browser playback.
fade = int(.035*SR)
L[:fade] *= np.linspace(0,1,fade,dtype=np.float32)
R[:fade] *= np.linspace(0,1,fade,dtype=np.float32)
L[-fade:] *= np.linspace(1,0,fade,dtype=np.float32)
R[-fade:] *= np.linspace(1,0,fade,dtype=np.float32)
L[:] = np.tanh(L*1.5)
R[:] = np.tanh(R*1.5)
peak=max(float(np.max(np.abs(L))),float(np.max(np.abs(R))),1e-8)
L *= .9/peak
R *= .9/peak
out=Path(__file__).resolve().parents[1]/'assets'/'audio'/'ASHEN_PERIMETER_Last_Checkpoint.wav'
sf.write(out,np.column_stack((L,R)),SR,subtype='PCM_16')
print(f'Wrote {out} ({DURATION:.2f}s, {BPM} BPM, {BARS} bars)')

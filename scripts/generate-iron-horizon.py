#!/usr/bin/env python3
"""Generate an original, aggressive industrial-metal combat cue.
No samples, riffs, melodies or stems are taken from the reference recording.
"""
from pathlib import Path
import math
import numpy as np
import soundfile as sf

SR = 44100
BPM = 160
BEAT = 60.0 / BPM
BAR = BEAT * 4
BARS = 32
DURATION = BAR * BARS
N = int(round(DURATION * SR))
L = np.zeros(N, dtype=np.float32)
R = np.zeros(N, dtype=np.float32)
rng = np.random.default_rng(47026)

def hz(note): return 440.0 * 2.0 ** ((note - 69) / 12.0)

def pan_add(start, signal, pan=0.0):
    i = max(0, int(start * SR))
    if i >= N: return
    signal = np.asarray(signal, dtype=np.float32)
    count = min(len(signal), N - i)
    if count <= 0: return
    p = max(-1.0, min(1.0, float(pan)))
    L[i:i+count] += signal[:count] * math.sqrt((1-p)*0.5)
    R[i:i+count] += signal[:count] * math.sqrt((1+p)*0.5)

def guitar(start, duration, note, amp=.16, pan=0.0, palm=True, octave=0):
    count = min(N-int(start*SR), max(1, int(duration*SR)))
    if count <= 0: return
    t = np.arange(count, dtype=np.float32)/SR
    f = hz(note+octave)
    p1 = (f*t) % 1.0
    p2 = ((f*1.0043)*t+.19) % 1.0
    raw = (.44*(2*p1-1) + .36*(2*p2-1) + .17*np.sin(2*np.pi*f*t)
           + .12*np.sin(2*np.pi*f*2.005*t+.4) + .07*np.sin(2*np.pi*f*3.01*t+.8))
    raw = np.tanh(raw*(5.2 if palm else 3.8))
    attack = .0025 if palm else .012
    release = min(.075 if palm else .16, duration*.45)
    env = np.minimum(1,t/max(.001,attack)) * np.clip((duration-t)/max(.001,release),0,1)
    if palm: env *= .82 + .18*np.exp(-t*18)
    else: env *= .72 + .28*np.exp(-t*1.7)
    pan_add(start, raw*env*amp, pan)

def bass(start, duration, note, amp=.24, pan=0):
    count=min(N-int(start*SR),max(1,int(duration*SR)))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR; f=hz(note)
    raw=.72*np.sin(2*np.pi*f*t)+.25*np.sin(4*np.pi*f*t+.2)+.13*np.sin(6*np.pi*f*t+.5)
    raw=np.tanh(raw*2.7)
    env=np.minimum(1,t/.004)*np.clip((duration-t)/.09,0,1)
    pan_add(start,raw*env*amp,pan)

def kick(start, amp=.34, length=.30):
    count=min(N-int(start*SR),int(length*SR))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR
    phase=2*np.pi*np.cumsum(112*np.exp(-t*10)+38)/SR
    body=np.sin(phase)+.18*np.sin(phase*2.01)
    click=rng.standard_normal(count).astype(np.float32)*np.exp(-t*230)*.16
    pan_add(start,(body*np.exp(-t*12)+click)*amp,-.05)

def snare(start, amp=.19, length=.22, pan=.12):
    count=min(N-int(start*SR),int(length*SR))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR
    noise=rng.standard_normal(count).astype(np.float32)
    hp=np.concatenate(([0.0],np.diff(noise))).astype(np.float32)
    tone=np.sin(2*np.pi*(205-55*t/length)*t)
    pan_add(start,(hp*.66+tone*.38)*np.exp(-t*22)*amp,pan)

def hat(start, amp=.045, length=.055, pan=.36):
    count=min(N-int(start*SR),int(length*SR))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR
    noise=rng.standard_normal(count).astype(np.float32)
    hp=np.concatenate(([0.0],np.diff(noise))).astype(np.float32)
    pan_add(start,hp*np.exp(-t*68)*amp,pan)

def metal_hit(start, note=53, amp=.12, length=.72, pan=-.25):
    count=min(N-int(start*SR),int(length*SR))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR; f=hz(note)
    partial=(np.sin(2*np.pi*f*t)+.58*np.sin(2*np.pi*f*2.71*t+.4)
             +.31*np.sin(2*np.pi*f*4.13*t+.8)+.18*np.sin(2*np.pi*f*6.4*t))
    transient=rng.standard_normal(count).astype(np.float32)*np.exp(-t*74)*.42
    env=np.exp(-t*4.7)*(1-np.exp(-t*52))
    pan_add(start,(partial*env+transient)*amp,pan)

def riser(start, duration, amp=.08, pan=0):
    count=min(N-int(start*SR),int(duration*SR))
    if count<=0:return
    t=np.arange(count,dtype=np.float32)/SR
    noise=rng.standard_normal(count).astype(np.float32)
    smooth=np.convolve(noise,np.ones(45,dtype=np.float32)/45,mode='same')
    env=np.clip(t/duration,0,1)**1.8
    wobble=.5+.5*np.sin(2*np.pi*(11*t+3*t*t))
    pan_add(start,(noise*.35+smooth*1.8)*env*wobble*amp,pan)

# D Phrygian / tritone tension; this original ostinato is not derived from BFG.
roots=[40,41,40,47,38,40,34,36]
patterns=[
 [0,None,0,0,None,3,0,None,0,7,None,5,0,None,10,None],
 [0,0,None,3,0,None,7,5,0,None,10,7,None,3,0,None],
 [0,None,0,7,0,None,3,10,0,None,7,None,5,3,None,0],
 [0,0,0,None,3,0,None,7,10,None,7,3,0,None,5,0]
]
# Sub-bass and industrial room tone.
for bar in range(BARS):
    root=roots[(bar//4)%len(roots)]
    at=bar*BAR
    bass(at,BAR*.99,root-12,.16,-.08)
    if bar%2==0:bass(at+BEAT*2,BAR*.48,root-5,.095,.1)
    if bar%4==0:metal_hit(at+.02,root+24,.075,1.05,.48)

# Main distorted riff: left/right doubles with slight tuning drift.
for bar in range(BARS):
    section=0 if bar<2 else 1 if bar<14 else 2 if bar<24 else 3 if bar<28 else 4
    root=roots[(bar//2)%len(roots)]
    pattern=patterns[(bar//2)%len(patterns)]
    density=.52 if section==0 else .92 if section==2 else 1.0
    for step,offset in enumerate(pattern):
        if offset is None or (section==0 and step%4 in (1,3)) or (section==3 and step%2==1):
            continue
        at=bar*BAR+step*(BEAT/4)
        duration=BEAT*(.18 if step%4 else .30)
        note=root+offset
        amp=.095 if section==0 else .17 if section in (1,4) else .19 if section==2 else .13
        guitar(at,duration,note,amp,-.32 if step%2==0 else .24,True)
        if section>=1 and step in (0,4,8,12):
            guitar(at+.004,duration*.92,note+12,amp*.27,.46,True)
        # A low octave double thickens the first hit of each bar.
        if step==0 and section>=1:guitar(at,duration*.95,note-12,amp*.55,-.08,True)
    if section in (1,2,4) and bar%2==0:
        guitar(bar*BAR+BEAT*1.5,BEAT*.42,root+12,.105,-.18,False)
        guitar(bar*BAR+BEAT*3.0,BEAT*.38,root+7,.09,.18,False)

# Driving double-kick drums, snare impacts and mechanical hi-hat grids.
for bar in range(BARS):
    section=0 if bar<2 else 1 if bar<14 else 2 if bar<24 else 3 if bar<28 else 4
    at=bar*BAR
    if section==0:
        kick(at,.21);kick(at+BEAT*2,.21)
        for beat in (1,3):snare(at+beat*BEAT,.11,.21)
        continue
    if section==3: # short half-time break; guitar drops out but industry percussion remains
        kick(at,.34);kick(at+BEAT*2,.31);snare(at+BEAT*2,.18,.3,-.17)
        metal_hit(at+BEAT*3,45,.15,.8,.42)
        continue
    for beat in range(8):
        # Double-kick eighths with extra syncopated 16th notes in the final push.
        if beat%2==0 or section in (2,4):kick(at+beat*(BEAT/2),.28 if section!=4 else .34,.26)
    if section in (2,4):
        for sub in (3,7,11,15):kick(at+sub*(BEAT/4),.16 if section==2 else .21,.19)
    snare(at+BEAT,.18,.23,.18);snare(at+BEAT*3,.20,.24,-.2)
    for step in range(16):
        if step%2==0 or (section==4 and step in (3,7,11,15)):
            hat(at+step*(BEAT/4),.044 if step%4 else .062,.06,.33 if step%2==0 else -.28)

# Forged-metal strikes, impact accents, short noise swells and a low cinematic stop.
for bar in (3,7,11,15,19,23,27,31):
    at=bar*BAR
    metal_hit(at,46+(bar%3)*5,.16 if bar>=7 else .11,.9,-.42 if bar%2 else .42)
    if bar>=7:riser(at+BEAT*2,.42,.045,.15)
for bar in (13,23,31):
    at=bar*BAR
    metal_hit(at+BEAT*3,58,.21,1.1,.5)
# Short stop before the last 4-bar push.
for bar in range(24,28):
    start=bar*BAR
    riser(start+BAR*.55,BAR*.43,.035,-.2)

# Brief final sustained chord and hard transient; loop ends on a decisive downbeat tail.
last=(BARS-1)*BAR
guitar(last+BEAT*2,BEAT*1.8,40,.11,-.3,False)
guitar(last+BEAT*2,BEAT*1.8,47,.09,.3,False)
metal_hit(last+BEAT*3,52,.24,1.4,0)

# Gentle master saturation and normalization, no limiter pumping.
peak=max(float(np.max(np.abs(L))),float(np.max(np.abs(R))),1e-6)
gain=min(.92/peak,1.8)
L=np.tanh(L*gain*1.08)*.92
R=np.tanh(R*gain*1.08)*.92
stereo=np.stack([L,R],axis=1)
out=Path(__file__).resolve().parents[1]/'assets'/'audio'/'IRON_HORIZON_Breach_Protocol.wav'
sf.write(out,stereo,SR,subtype='PCM_16')
print(f'Wrote {out} ({DURATION:.2f}s, {BPM} BPM)')

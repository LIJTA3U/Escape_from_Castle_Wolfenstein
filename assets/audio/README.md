# Black Sun Citadel: Siege Overture

`Black_Sun_Citadel_Siege_Overture.mp3` (ID3 title: **Black Sun Citadel: Siege Overture**) is an original 96-second looping cue composed for Escape from Castle Wolfenstein.

The previous attached reference informed only broad atmosphere: ominous military tension, a low sustained drone, heavy repeating orchestral motion, and brief alarm-like brass/metal accents. The composition uses a new harmonic progression, original melodic phrases and fully synthesized sound; it does not contain samples, stems, or a transcription from the reference recording.

## In-game use

`js/modules/audio/audio-manager.js` loads the MP3 and loops it while a run is active. The adaptive music director selects one of four intensity states: `explore`, `alert`, `combat`, and `boss`. Pause/menu stops playback. The sound toggle mutes both the music and synthesized effects.

## Regeneration

The source generator is `scripts/generate-original-soundtrack.py`. It requires Python 3, NumPy and SoundFile. The script writes a temporary WAV; convert it to the shipped MP3 with FFmpeg:

```bash
python3 scripts/generate-original-soundtrack.py
ffmpeg -y -i assets/audio/Black_Sun_Citadel_Siege_Overture.wav -codec:a libmp3lame -b:a 192k assets/audio/Black_Sun_Citadel_Siege_Overture.mp3
rm assets/audio/Black_Sun_Citadel_Siege_Overture.wav
```


# Iron Horizon: Breach Protocol

`IRON_HORIZON_Breach_Protocol.mp3` is the original high-intensity combat cue (approximately 48 seconds, 160 BPM). It uses a fast syncopated low-register industrial-metal riff, double-kick propulsion, clipped mechanical percussion, distorted bass and a short breakdown before the final surge. It is intentionally much more aggressive and rhythmically dense than the slower atmospheric exploration cue above. The attached reference informed only broad genre/energy traits; no samples, stems, riffs or melodies were copied or transcribed.

## In-game trigger

The battle music director starts this cue after more than five seconds with at least three engaged nearby enemies, or immediately when the Ubermutant fight begins. `audio-manager.js` crossfades the exploration music down and returns to it after combat.

## Regeneration

```bash
python3 scripts/generate-iron-horizon.py
ffmpeg -y -i assets/audio/IRON_HORIZON_Breach_Protocol.wav -codec:a libmp3lame -b:a 192k -metadata title="Iron Horizon: Breach Protocol" -metadata artist="Original Game Score" assets/audio/IRON_HORIZON_Breach_Protocol.mp3
rm assets/audio/IRON_HORIZON_Breach_Protocol.wav
```

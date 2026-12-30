# Overture

`overture.mp3` (ID3 title: **Black Sun Citadel: Siege Overture**) is an original 96-second looping cue composed for Escape from Castle Wolfenstein.

The previous attached reference informed only broad atmosphere: ominous military tension, a low sustained drone, heavy repeating orchestral motion, and brief alarm-like brass/metal accents. The composition uses a new harmonic progression, original melodic phrases and fully synthesized sound; it does not contain samples, stems, or a transcription from the reference recording.

## In-game use

`js/modules/audio/audio-manager.js` loads the MP3 and loops it while a run is active. The adaptive music director selects one of four intensity states: `explore`, `alert`, `combat`, and `boss`. Pause/menu stops playback. The sound toggle mutes both the music and synthesized effects.

## Regeneration

The source generator is `scripts/generate-original-soundtrack.py`. It requires Python 3, NumPy and SoundFile. The script writes a temporary WAV; convert it to the shipped MP3 with FFmpeg:

```bash
python3 scripts/generate-original-soundtrack.py
ffmpeg -y -i assets/audio/overture.wav -codec:a libmp3lame -b:a 192k assets/audio/overture.mp3
rm assets/audio/overture.wav
```


# Combat theme (developer-supplied)

The runtime expects the developer's locally supplied `combat_theme.mp3` at `assets/audio/combat_theme.mp3`. The source archive intentionally does not substitute another track or include a silent placeholder. Copy the working 3:06 master from the local development machine to this exact path before running the game. The file is not renamed or transcoded by the project.

## In-game trigger

The battle music director starts this cue after more than five seconds with at least three engaged nearby enemies, or immediately when the Ubermutant fight begins. `audio-manager.js` crossfades the exploration music down and returns to it after combat.


# Main menu theme

`main_menu_theme.mp3` is the menu-theme file supplied in the current project archive. The audio manager loads this exact filename through a module-relative URL; do not rename the asset independently of `menuMusicUrl`. The previously referenced `Perimeter_Blackout_Menu_Theme.mp3` file was not present in the package, which caused the browser 404.


The active battle-music URL is `assets/audio/combat_theme.mp3`. The audio master must be present at that exact path in the local project. If an archive is transferred without this user-supplied file, copy the existing master into `assets/audio/combat_theme.mp3` before launching.


# Scribe voice bank

The Scribe encounter uses the current user-supplied MP3 files in `assets/audio/scribe/`. The superseded Scribe WAV bank has been removed. The six runtime lines are mapped in `js/modules/audio/audio-manager.js`; the additional timestamped MP3 remains included as a supplied source asset but is not assigned to a dialogue line because its intended text is not identified by its filename.

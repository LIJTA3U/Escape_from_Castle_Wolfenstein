# R60 implementation status

- Runtime/package version bumped to 4.53.0.
- Player visual rig reduced to 55% of its previous 1.5x scale (0.825x total) in both Sprite and Canvas modes. The transform is shared by the hands, melee knife and held weapon, and remains anchored to the boot baseline.
- Crouched acceleration/deceleration reduced to smooth start/stop transitions without changing the crouch movement speed cap.
- Achievement archive profile now displays persistent lifetime enemy kills. Each unique enemy death increments the persistent `totalKills` counter once; legacy progression saves migrate with a value of zero.
- Added `jump_barrier`, a 76x62px vertical field obstacle. Its collision volume can be cleared with a normal running jump; it is also available to the developer spawn API.
- MG 42 random spawn threshold is now 3% after the 680m gate.
- Added deterministic developer commands: `spawnEnemyFormation`, `spawnRandomEnemy`, `spawnMG42Nest`, `spawnJumpBarrier`, and `spawnFuelBarrel`.
- Updated asset cache-busting references and release metadata.

## External audio dependency

The active battle-music URL remains `assets/audio/combat_theme.mp3`. The supplied R59 archive in this workspace does not contain that MP3, although the project documentation and user indicate it exists on the user's PC. The file was not fabricated or replaced. Keep/copy the user's working master at that exact path when applying this source update. `npm run check` stops at the missing audio asset in this archive until it is present.

# QA Report — Stage 4.13

## Changes verified
- SS normal ranged wind-up: 2.8 s.
- SS suppressing-fire wind-up: 2.25 s.
- Attack runtime and visible wind-up indicator use the same configured durations.
- Platform ID renamed from `castlevania_step` to `gothic_step` throughout runtime code, debug API, tests and README.
- Persistent top-10 records use browser `localStorage`; records contain score, distance and ISO timestamp.
- Game-over screen displays best score and top five records.
- Developer API: `WolfGame.getRecords()`, `WolfGame.getBestRecord()`, `WolfGame.clearRecords()`.

## Automated checks
- `npm run check`: passed.
- `npm test`: 185 tests passed, 0 failed.

## Notes
Records are local to the current browser profile/device; they are not synchronized between devices and can be cleared by browser storage settings or `WolfGame.clearRecords()`.

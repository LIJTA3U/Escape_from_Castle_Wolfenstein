# Scribe Veil-caster sprite atlas

`scribe-veil-atlas.png` is an original 4×4 RGBA sprite atlas created for this project. It is not extracted from Wolfenstein 2009 or another commercial game. The visual direction is a dark, gaunt occult officer in a long black coat, with a red-black Veil casting effect.

- Atlas: 512×768 PNG, 4 columns × 4 rows.
- Cell: 128×192; floor anchor: y=184.
- Row 1: idle variations.
- Row 2: walking cycle.
- Row 3: Veil spell casting.
- Row 4: hit recoil and defeat.
- Runtime selection and image loading: `js/modules/enemies/scribe-sprite-atlas.js`.
- Canvas fallback remains active while the sprite is loading or if loading fails.

## Animation runtime

The runtime explicitly selects idle, walk, Veil-cast/phase-shift, hit-recoil and defeat frames. The boss controller advances hit/stun timers and a short repositioning stride so the hit and walk rows are played rather than remaining unreachable states.

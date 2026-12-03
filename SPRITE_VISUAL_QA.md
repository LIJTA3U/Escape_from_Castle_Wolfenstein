# Sprite visual QA — R29

## Evidence available

- The user-provided gameplay screenshot shows the prior Sprite problem: Blazkowicz and his weapon are visually separated, with the gun floating to the right of the character.
- The current `blazkowicz-full-atlas.png` is a 6×7 sheet of 128×112 cells. The equipped weapon sheet is 5×7 cells of 192×96.
- A static source-art composite was generated for standing player frame 24 with each of the seven real weapon atlas rows, using the new per-weapon grip and scale. The composite is an atlas-level check only and is not proof of final game-camera alignment.
- Automated tests cover unique grip metadata, common body pivot, the single weapon atlas draw path, crouch/full-body composition and frame-24 firearm removal.

## Live browser QA status

**Not completed.** Chromium is present in the environment, but attempts to launch a local browser session stalled before the local HTTP server received a page request. The browser could not be used to capture or inspect the requested gameplay states. No browser screenshot is claimed for standing, walk/run, crouch, weapon firing, ladder traversal, platform drop, broken windows, enemy overlap, Geist states, bridge states or the Kessler scene.

## Required capture matrix for the next browser pass

- Player: idle, walk, run, crouch idle, crouch walk, jump, falling, landing, ladder up/down, platform drop.
- Weapon: Luger, MP40, shotgun, MP-43, Panzerfaust, Rail Cannon and Tesla; each in idle, aim, fire and reload poses.
- Environment: intact exterior window, shattered aperture from both sides, broken aperture on each storey, enemy path through doors/windows, dog pack around cover.
- Geist: idle, move, attack tell, attack, damage, death, disappear, reappear.
- UI: comic at desktop/mobile viewport and long dialogue, HUD eyes across pickup/reaction/damage, undamaged death portrait.
- Future Story Mode: bridge raised, prompt, motor motion/collider sync, lower deck crossing, Kessler actor and all caption/dialogue overlays.

## Exit criteria

Do not mark a row visually accepted from a unit test or source-code inspection alone. Store captures from the running game, annotate viewport and state, and record a pass/fail for the visible result. If text still clips, or the weapon does not meet the glove at native scale, that row fails.


## R29.1 comic text check

- Dialogue content: `COMIC_DIALOGUE_LINES` in `js/modules/ui/comic-intro.js`.
- All six overlay anchors were moved upward against the oval reading areas of the static illustration; actual balloon bounds were checked against the 1536×1024 WebP art.
- A static text-on-art preview is stored in `qa/comic-intro-r29.1-static-preview.png`. It uses the actual comic art and adjusted text-box percentages, but is not a browser capture. Chromium timed out before requesting the local page, so browser verification remains open.

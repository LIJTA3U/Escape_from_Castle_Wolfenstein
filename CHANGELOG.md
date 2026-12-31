## R78 — classic mobile Wolfenstein HUD and castle grass masking · runtime 4.77.0

- Preserved the original blue, beveled Wolfenstein 3D HUD on landscape phones. Expanded the status bar to roughly 68% of viewport width, increased portrait/readout sizing, and retained the original pixel-art face, weapon icon and in-game values.
- Moved HUD-mode/player-render switches to the upper-right safe area, away from the lower-right fire cluster; removed the transformed-parent positioning issue that placed them over HUD cells.
- Sprite-mode castles now extend a few pixels below the ground edge while staying clipped before the road plane. A separate irregular foreground turf lip masks the original PNG foundation in both Story and Endless; in Story it fades with the castle transition, without repainting road stones or covering later actor/combat passes.
- Bumped the release/cache version to 4.77.0 and added regression tests for the mobile HUD layout and castle foreground mask.

## R77 — landscape-only touch controls, compact mobile HUD and castle foreground layers · runtime 4.76.0

- Mobile gameplay is landscape-only. Portrait phones display an orientation gate rather than rotating the game shell or compressing the playfield.
- Touching the gameplay canvas aims at the touch point and fires; dragging the captured pointer updates the aim direction. The redundant right aim stick is hidden.
- Repositioned action controls into separated thumb rows with a fixed upper-left pause button; the left movement stick stays in the lower-left.
- Reduced the mobile retro HUD to a narrow centered strip and hid secondary indicators so most of the road and enemy lanes remain visible. Added mobile control guidance to the main menu and pause screen.
- Story and Endless now use one clipped castle-background pass. Castle sprites and masonry supports stop above the grass lip, leaving grass and road foreground layers unobstructed.
- Bumped the stored touch-layout version so older overlapping button positions are replaced with the new landscape defaults. Fixed the editor's dynamic menu insertion and reset defaults; added touch aim/fire, viewport-orientation and castle clipping regression tests.

## R76 — mobile viewport HUD, radial weapon selector and weapon scale · runtime 4.74.0

- Increased held Panzerfaust, Rail Cannon and Tesla Gun render scale by 20% in both vector and sprite-atlas rendering, preserving the grip anchor.
- Moved the Story castle behind transition architecture, vegetation and terrain so the road/grass foreground remains unobstructed.
- Replaced the oversized mobile action panel with a compact translucent control cluster, reduced dual-stick opacity/footprint, hid desktop/classic HUD panels on touch devices, and retained safe-area spacing.
- Added touch actions for weapon drop, peek and pause plus a Doom-style seven-slot quick weapon wheel wired to the existing selectWeapon command.

## R80 — castle side extensions, clean road plane, non-braking obstacle hits and mobile action deck · runtime 4.73.0

- Replaced the castle's broad sloped soil shoulders with simple straight masonry side extensions on both outer curtain walls. Both extensions reach the exact walkable ground baseline. The castle sprite is clipped at the road plane, and the old opaque ground-lip slab has been removed so castle earth can no longer cover the main road.
- Obstacle contact now applies its configured damage without setting `worldSpeed` or player horizontal velocity to zero. A failed vault contact still cancels upward lift so the player falls back, but it does not brake forward movement. Dedicated river-bank and authored boundary constraints remain unchanged.
- Consolidated touch actions into a compact PUBG-like thumb cluster: a large fire button, jump, crouch, melee, reload, grenade, interact and knife. The left movement stick and a separate upper-right aim zone remain independently multi-touch capable. Removed the duplicate touch action pad.
- Projectile world collision now treats open doorways as actual portals in exterior walls and interior divider lines. Closed doors remain opaque and continue to block shots.
- Added regression coverage for ground/upper-floor contact damage without movement slowdown and projectile passage through open exterior/interior doors. Updated castle render-layer assertions for the road-plane clip.
- Browser verification: the real 211-module runtime boots in Chromium; Story castle Sprite mode renders with its side extensions reaching the road plane and an uninterrupted foreground road; phone-landscape touch simulation confirms movement and fire can be held by separate pointers and released independently. No page or console errors.

## R79 — contact damage, attached locomotion weapons and empowered Scribe shield · runtime 4.72.0

- Restored player contact damage for solid obstacles and run-up vault walls. Damage is centralized in `world/obstacle-contact-policy.js`; decorative props can opt out explicitly and obstacle-specific contact damage remains configurable.
- Canvas weapon arms and held weapons now inherit the same gait bob as the torso, removing the independent floating offset during running.
- Castle side buttresses now terminate at the exact ground plane on both outer edges. The foreground ground lip begins at/below the walkable ground baseline and no longer paints over the road.
- During Black Sun charging, the Scribe is invulnerable to every weapon class, stays stationary, and suppresses its own attacks and new summons while energy streams play. On returning, the empowered directional shield persists and reflects incoming front-facing bullets using the existing shield ricochet pipeline.
- Mobile controls retain multi-pointer ownership and now have regression coverage for simultaneous movement and fire; responsive control layout is checked at phone and tablet viewports.
- Architecture documentation now defines the world-contact policy boundary and opt-out contract.

## R78 — Story world art, checkpoints, light destruction and player rig polish · runtime 4.72.0

- Destructible light fixtures now use distinct break/extinguish/shatter animations and effect palettes rather than sharing a generic impact burst.
- Story game-over retry retains the last game mode and restores the campaign from its saved checkpoint instead of starting Endless. Each activated Story checkpoint gets a visible, persistent beacon and an activation flash; the beacon is included in the world snapshot.
- Castle Sprite mode uses a layered ground installation: paired sloped side supports, a sunken fortress baseline, a natural irregular soil/stone lip, and foreground ground/vegetation in front of the plinth. The fortress fades out during the river-to-Black-Forest transition.
- Blazkowicz's weapon renderer now uses compact in-hand scales for the MP-43 (44×18), Panzerfaust (42×17) and Rail Cannon (44×18) while recalculating the support grip against the same hand pivot. The strike-frame knife origin is aligned to the actual fist instead of a generic offset.
- The sawmill has its own timber-framed industrial facade and props. Its forest backdrop is layered with a dense pine canopy, bushes, ferns and foreground grass; the transition from river is smooth and now reads its durable `riverCrossedDistance` instead of restarting the blend every frame.
- Kessler's scene is proximity-triggered automatically once the player reaches the open workshop bay.
- Active asset cache-busting/runtime version advanced to 4.72.0.

## R77 — woodland transition completion and compact weapon grips · runtime 4.70.0

- Castle side support shoulders now render in both Story and Endless Sprite castle paths. The original castle backdrop fades with the Black Forest/sawmill transition, so its alpine ridgeline no longer remains behind the mill yard.
- Shortened the post-bridge blend to 520 m so the sawmill clearing is fully forested on arrival while the intermediate transition remains smooth.
- Reduced the Sprite projections of MP-43, Panzerfaust and Rail Cannon. The weapon's primary and support grip anchors are recalculated from the same hand pivots, so the smaller guns remain attached during the full-body run frames.
- Knife rendering uses the same per-frame fist pivot as the firearm mount and a slightly clearer steel silhouette, eliminating the fixed-point drift during running melee frames.

## R76 — castle wing foundations, woodland transition and visual polish · runtime 4.70.0

- Added separate sloped rock/earth shoulders beneath the left and right castle curtain-wall wings. The supports are painted behind the castle sprite, then the irregular foreground embankment/soil lip overlaps their lower edge; side wings now physically meet the ground visually instead of floating above the central plinth.
- Shortened the continuous river-to-Black-Forest/sawmill transition from 700 m to 520 m, while retaining a long smooth blend. The river/mountain backdrop has fully faded out by the sawmill clearing.
- Browser review captures now explicitly distinguish the active player sprite path from the Canvas fallback and hide completed chapter overlays during weapon/knife grip screenshots.

## R75 — sawmill atmosphere, hand-attached weapon rig and Story progression · runtime 4.70.0

- Story checkpoints now appear as visible, persistent beacon posts beside each newly activated checkpoint. They are included in checkpoint world snapshots and restored with the set-piece.
- The game-over retry action remembers the last run mode. A Story death retries the campaign from its saved checkpoint instead of starting Endless.
- Destructible light sources now receive distinct fixture-specific effects (torch extinguish, glass lamp shatter, industrial short, signal burst, chandelier crash, candelabra extinguish, searchlight break) rather than one generic impact effect.
- Kessler's scene starts automatically after the player reaches him inside the sawmill yard. The sawmill debug hook is now exposed consistently from the Story bridge.
- Sawmill visuals use an authored timber-processing hall, dense layered Black Forest canopy, shrubs, grass, fern clusters, distant log sheds, log racks and timber carts. Grass is drawn after the ground fill so it remains visible. The bridge-to-sawmill biome crossfade now reaches the mill clearing by the 8.8 km arrival instead of leaving the screenshot dominated by open mountains.
- Held weapons use a frame-specific hand pivot during running/walking. MP-43, Panzerfaust and Rail Cannon have smaller render bounds/scales; the knife sprite is cropped to its opaque blade/hilt and placed directly at the fist.
- The Story/Endless castle sprite is sunk into its ground plane, placed behind transition trees and terrain, and overlapped by a natural embankment contour rather than a flat plinth.
- Active asset cache-busting version is 4.70.0.

## R74 — grounded fortress, Panzerfaust rocket-jump and Scribe encounter polish · runtime 4.67.0

- Reordered the Story castle layers so the detailed fortress sits behind transition vegetation and foreground terrain. The sprite baseline is sunk 50 source pixels into the terrain; an irregular earth-and-stone embankment, broken rock seams and sparse grass overlap its lower edge to visibly seat the keep instead of leaving a straight floating plinth. Endless retains the same fortress scale and now uses the shared footing.
- Added a small Panzerfaust rocket-jump impulse when a near-vertical downward rocket detonates at the logical ground while Blazkowicz is airborne. Horizontal shots and grounded firing do not propel the player; a short cooldown prevents repeated impulses.
- Removed Scribe-specific attack-name labels. The Scribe now uses the same compact attack-progress indicator as other enemies while retaining warning timing in its combat state.
- Recalculated the Scribe arena bounds continuously from the live bridge deck, preventing stale scroll clamps from freezing player movement. Looper/Sniffer summons are constrained to the offscreen incoming lane and cannot spawn visibly beside the boss.
- Updated browser smoke coverage to boot the real 210-module game graph in Chromium, render the Sprite castle, instantiate the Story Scribe arena, exercise forward movement during the lock, check offscreen summon placement, and execute a ground-detonating Panzerfaust rocket-jump. No browser console/page errors were recorded.

## R73 — Blazkowicz scale, castle footing, field barrier and Thule/Scribe combat · runtime 4.66.0

- Blazkowicz and his held weapon now scale together at 1.15 around the boot baseline, placing his visible Sprite silhouette approximately 5% above Kessler's standing height.
- The Story castle sprite is no longer sunk/cropped above the ground. A deeper stepped earth-and-stone footing fills the transparent underside and meets the terrain baseline.
- `jump_barrier` now inflicts one point of contact damage with a field-hit notice and electrical particles; jumping clear still avoids contact.
- Scribe combat now displays pre-attack countdowns for shadow orbs, Veil shifts and empowered double orbs. The pre-fight weapon crate is enlarged to 88×62.
- Rail Cannon/Panzerfaust projectiles and Tesla beams inherit the player's logical raised-bridge floor. Scribe's Veil shield accepts Rail, Tesla and Panzerfaust damage while phase-shift invulnerability remains intact; Tesla damage against the Scribe is exactly 1.25 HP per hit.
- Replaced the Thulian pickup icon with a crystal-free, gear-edged metal sun-disc and visible engraved bezels. Collecting it displays Blazkowicz's timed dialogue bubble.
- Bumped the active runtime/cache version to 4.66.0.

## R72 — balanced castle wings, mirrored masonry details and German Empire banners · runtime 4.65.0

- Corrected the right curtain-wall support-height calculation so the left and right walls now follow matching mirrored height steps. Matched the flanking tower dimensions, palette and opposing light/shadow treatment; aligned the facade bays, shoulder towers, watchtowers and parapet details around the central axis.
- Added paired historical German Empire black-white-red horizontal tricolour banners to both outer tower groups. The banners carry no crest, emblem or additional political insignia. The procedural Canvas backdrop retains its existing matching tricolour banners; Canvas drawing and the shared Sprite/Canvas toggle were not replaced.
- Increased the detailed sprite masonry pass with mirrored arrow slits, stone joints, recessed panels, frost ledges and symmetrical buttress details. Regenerated the transparent 832×584 detailed and distant PNGs from the deterministic pixel-art generator.
- Bumped the active runtime/cache version to 4.65.0 and regenerated the asset manifest.

## R71 — Castle sprite rebuilt from the Old Blood frontal approach · runtime 4.64.0

- Replaced the previous generic, too-symmetrical fantasy-keep treatment with a new composition grounded in the actual frontal Castle Wolfenstein approach: one dominant central keep, a tall ribbed crown, two flanking tower groups, curtain walls running out toward the valley, snowy Alpine cliff shoulders and the foreground cable-car support with suspended lines.
- Rebuilt both transparent 832×584 RGBA LODs from the same deterministic pixel-art generator. The distant version retains the same distinctive three-part tower skyline and cable-car valley while reducing fine masonry detail.
- Left the procedural Canvas `drawCastle()` untouched. The shared player render-mode toggle still selects the PNG castle only in Sprite mode, with the original Canvas draw path retained as fallback and as the active Canvas-mode version.
- Updated castle asset cache version, runtime/package version to 4.64.0, and regenerated the asset manifest.

# Changelog

## R70 — Old Blood-reference castle LOD redraw and sprite-matched BJ portrait facial hair · runtime 4.63.0

- Re-searched Castle Wolfenstein in *Wolfenstein: The Old Blood* and redrew both transparent pixel-art LODs from the actual architectural silhouette: monumental squared keep, very strong vertical buttresses, tall square bastions, defensive curtain walls, narrow recessed windows and cold Alpine stone/snow highlights. The earlier conical-roof/fairytale castle emphasis is removed. Both images remain 832×584 RGBA with a shared bottom baseline.
- Kept the shared render-mode wiring intact: `getWorldRenderMode` reads `renderRuntime.player.getRenderMode()`. Sprite mode selects the detailed/distant PNG; Canvas mode continues to call the original procedural `drawCastle()` unchanged. The sprite-loading fallback still uses Canvas. The existing Story/Endless `(160, GROUND)` anchor and Endless parallax are untouched.
- Rebuilt the Canvas-only HUD portrait details using colours sampled from the full-body Blazkowicz sprite atlas: chestnut swept hair, sprite-matched skin tones, sideburns, a short moustache and compact jaw/chin facial hair. The original Canvas size, eyes, brow animation, blink, damage, death and action-reaction layers are preserved.
- Added tests for actual PNG dimensions/alpha and separate LOD files, exact shared render-mode wiring and preserved Canvas fallback, sprite-sampled face palette and visible moustache/beard pixels. `npm run check` passed: 921/921 tests; 212 JavaScript files syntax-checked; 210 runtime modules loaded with relative imports resolved and no cycles; 19 local resource references resolved; 40 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough remains a separate acceptance step.

## R69 — dual pixel-art castle renderer, continuous environment layers and resumable cinematic director · runtime 4.62.0

- Added two original transparent 832×584 RGBA pixel-art castle assets: detailed fortress and simplified distant silhouette. Both share baseline y=584. A new renderer reads the same render-mode toggle as the player: Sprite mode uses the PNG LODs; Canvas mode keeps the procedural castle unchanged. Endless retains the existing repeating parallax positions; Story uses the same x=160/GROUND anchor, with distance affecting only scale/opacity.
- Refined the Canvas-only Blazkowicz HUD portrait hair silhouette, facial proportions and sprite-matched skin/hair tones. Existing eyes, gaze, brows, blink, damage masks, death and action reactions remain in the Canvas draw path at the same size.
- Added continuous environment blend weights for castle/perimeter/river/sawmill, with independent terrain, vegetation, distant architecture, light and atmospheric layers. A Story-only audio director follows the same blend and schedules local ambience cues; it is silent in Endless and while paused.
- Extracted reusable camera/actor/audio presentation into `cinematic-director.js`. The Kessler scene uses per-beat actor animation, eased camera framing, one-shot audio cues and a controlled music mix. The typewriter dialogue and scene step/line/elapsed timeline are saved at roughly one-second intervals; Continue reconstructs the sawmill actor and resumes the saved beat rather than aborting the in-progress scene. Skip and normal completion share the same CampaignSave commit path.
- Added castle PNG generation documentation and regression coverage for sprite-vs-Canvas selection, shared baseline, detailed/distant LOD, normalized location blend, sound gating, cinematic director snapshots and Kessler scene resume. `npm run check` passed: 919/919 tests; 212 JavaScript files syntax-checked; 210 runtime modules loaded with relative imports resolved and no cycles; 19 local resource references resolved; 40 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough is not recorded as completed.

## R68 — unified castle anchor, sprite-matched HUD hair, gameplay reference and run-up vault wall · runtime 4.61.0

- Story Mode now draws the castle landmark at the same screen-space anchor and ground baseline as Endless Mode; the campaign can retain distance-based recession without a different initial placement.
- Centralized Blazkowicz hair tones sampled from the full-body Sprite atlas and shared the same palette between the Canvas world rig and the Canvas-only retro HUD portrait. The HUD still uses a 2D canvas context and does not embed or draw the Sprite atlas.
- Replaced the short README with a code-derived gameplay reference: input map, movement/jump rules, weapon parameters, player damage, enemy archetypes, stealth and perception, dog AI, building/platform/world systems, story progression, boss/Kessler timings, saving, audio and milestone rewards. Timing fields that are configuration coefficients rather than seconds are explicitly identified.
- Added `runup_vault_wall` (104×214) to later-run procedural obstacle selection and developer tools. Passing it requires at least 0.55 s of run charge, speed 13.2 or higher and the dedicated stronger −17.3 run-up jump; a standing/ordinary jump is stopped at the wall. The passed-wall token prevents repeated collision on the far side.
- Completed the Scribe medallion state contract: drop and collection flags are present in the default CampaignSave schema, the post-defeat reward is unique, and a collected medallion is restored to the player after loading without creating a duplicate reward.
- Added regression coverage for common castle placement, Canvas portrait palette, run-up wall generation/physics and Scribe medallion drop/collection/save rehydration. `npm run check` passed: 913/913 tests; 208 JavaScript files syntax-checked; 206 runtime modules loaded with relative imports resolved and no cycles; 17 local resource references resolved; 37 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough remains a separate acceptance step.

## R67 — raised 1,250 m river bridge, Scribe encounter/audio and projectile physics · runtime 4.60.0

- Rebuilt the Chapter I river as an actual gorge: the continuous ground slab is removed over the channel, only the two banks retain terrain, and the water plane sits below the elevated bridge. The 1,250 m span has 420 px approach/exit ramps, a deeper truss, high guard rails and piers descending toward the water. Bridge and water rendering now use full entity bounds for viewport culling so a long structure does not disappear when its left edge passes the camera.
- Bridge rendering, ramp landing, river collision and crossing completion share one surface profile. Unsupported movement over the gap removes ordinary ground support and leads to the lower water; landing on the bridge is allowed while jumping. Castle baseline is lowered while its screen-space anchor remains stable. Story environment backgrounds blend continuously over distance bands.
- Connected the supplied six Scribe dialogue MP3s and removed the deprecated Scribe WAV bank. The additional timestamped MP3 remains included but is not assigned to a line because its filename does not identify its text. Voice playback is serialized and each line is limited to one occurrence per encounter/cooldown.
- Scribe projectiles use dedicated Veil orbs/trails, Scribe animation states explicitly select idle/walk/cast/hit/defeat cells, and a restored encounter selects only the type-14 Scribe actor—not its summoned allies. The pre-fight supply crate is recreated until opened; the boss arena applies forward and reverse movement clamps.
- Tesla beam tracing stops before opaque world geometry; ballistic projectile motion integrates gravity consistently across frame sizes. The Tesla Gun itself remains an instantaneous electrical ray rather than a gravity-driven bullet.
- Added regression coverage for river terrain gap, long-span culling, ramp geometry, water collision, arena bounds, save rehydration, MP3 mapping, dialogue rate limits, animation states, line-of-sight and projectile gravity. `npm run check` passed: 908/908 tests; 208 JavaScript files syntax-checked; 206 runtime modules loaded with relative imports resolved and no cycles; 17 local resource references resolved; 37 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R65 — persistent story world, campaign restore, location transitions and river bridge · runtime 4.58.0

- Story-authored buildings, scenery, objectives, bridge/sawmill pieces, documents and boss set-pieces are now explicitly persistent across procedural searchlight-route cleanup, camera-distance retirement and checkpoint snapshot filtering. Ordinary scenery still uses a wider off-screen grace window before cleanup.
- The six-panel Russian prologue now opens on the first Story Mode start only. It remains absent from the initial main menu, pauses the new run while visible, resumes gameplay on dismissal and remains manually accessible from the menu/API.
- Added a smooth 1.8-second crossfade between the perimeter, river valley and sawmill backdrops. The castle stays anchored at its established lower-left skyline position while easing down in scale as the campaign progresses.
- Rebuilt the river bridge span to fit the 1280 px world view, clarified its abutments, girders, braces, deck plates and railings, and aligned the visible deck plane with its collision surface. Older serialized bridge layouts are normalized when adopted.
- Campaign restore now accepts snapshot-less 2,000 m autosave metadata, restores its distance/floor/player position and advances stale phase metadata without rewinding committed story facts or overwriting the semantic checkpoint. Campaign storage retries in a compact form when an optional world snapshot exceeds the localStorage quota.
- Added regression tests for story set-piece retention, route cleanup, story snapshot inclusion, quota fallback, snapshot-less campaign continuation, one-time comic playback, castle recession and bridge geometry. `npm run check` passed: 893/893 tests; 208 JavaScript files syntax-checked; 206 runtime modules loaded with relative imports resolved and no cycles; 17 local resource references resolved; 36 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R64 — player scale and weapon grip correction, persistent archive, Wolfenstein vertical set-pieces · runtime 4.57.0

- Increased Blazkowicz's complete Canvas/Sprite render rig by exactly 5% around the boot baseline. The generated full-body atlas remains at its canonical source scale (0.50); the visible player silhouette now measures about 90 px, matching the standard soldier's 91 px gameplay height without inflating the hitbox.
- Reduced the held Luger sprite bounds to 24×14.5 px and moved its source grip anchor to the centre of the wooden handle. Canvas mode now shares one `canvasPistol` rig for gun origin/scale, wrist endpoints and drawn palms; trigger and support hands resolve to the same coordinates as their arms rather than independently guessed offsets.
- Made the opened Black Sun archive and its uncollected documents persistent across camera culling and floor transitions. `secret-archive-state.js` owns the reward anchor, recreation, deduplication and retention policy; the folder is re-anchored to its building/floor and is released only after collection.
- Added `iron_bunker_pylon`, a tall reinforced-concrete bunker obstruction with full actor/projectile/sight blocking, and `armoured_lift_platform`, a moving riveted cargo lift with guide rails, chains and a warning beacon. Both use the shared world geometry/platform registries and have dedicated Wolfenstein-style rendering.
- Centralized platform type membership in `world-generation.js` and consumed it in collision, landing, pickup carrying, player traversal and enemy flank/navigation rules. Replaced overlapping procedural spawn thresholds with exclusive probability bands; this fixes rare lift/step encounter branches that could previously be shadowed by earlier `roll < threshold` checks.
- Added regression coverage for pistol hand alignment, player/enemy relative height, archive persistence/recreation/deduplication, the two new vertical set-pieces, platform registration and non-overlapping spawn bands. Documentation remains consolidated in README, ARCHITECTURE and this changelog; no per-release QA/audit documents were added.
- `npm run check` passed: 886/886 tests; 207 JavaScript files syntax-checked; 205 runtime modules loaded with relative imports resolved and no cycles; 17 local resource references resolved; 36 manifest resources have matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R63 — refined player rig, MG 42 emplacement, weapon attachments and audio · runtime 4.56.0

- Switched the in-game overture to `assets/audio/overture.mp3` and removed the obsolete `Black_Sun_Citadel_Siege_Overture.mp3` duplicate.
- Increased Blazkowicz by another 10% relative to R62 and reduced the Luger display scale by 5%, preserving its hand pivot.
- Rebuilt the MG 42 emplacement as a timber-reinforced, sandbagged fighting bay with a proper gunner recess, receiver, barrel jacket, sights, belt, ammunition can and traversing support. The living operator now receives the same visible wind-up warning used by other enemies.
- Re-timed crouch-walking to a four-frame low gait; recalibrated the knife to the authored fist pose, the Luger suppressor to the muzzle axis, and the MP-43 bayonet to the weapon muzzle in Canvas and Sprite paths.
- Matched the Scribe's six voiced lines one-to-one with the six bundled WAVs. Kept documentation consolidated in README, ARCHITECTURE and this changelog; no separate QA/audit report files are added.
- `npm run check` passed: 879/879 tests; 206 JavaScript files; 204 runtime modules with resolved imports and no cycles; 17 local resource references; 36 manifest resources with matching checksums; both player animation atlases passed grid/alpha/anchor/bounds validation. Browser visual playthrough was not performed.

## R62 — living MG 42 operators, replacement gunners and portrait polish · runtime 4.55.0

- MG 42 emplacements now spawn a real Wehrmacht infantryman or SS soldier as a normal enemy actor. The operator has the standard enemy health, projectile hit detection, death, score and kill tracking; the emplacement remains a separate destructible world obstacle.
- When the operator is killed, the nest stops firing. A nearby living Wehrmacht infantryman or SS soldier (never a shield bearer) can occupy the seat; the replacement is bound to the nest, takes over the gun and resumes its six-round burst cycle after a short re-aim delay. If no eligible soldier is nearby, the gun remains unmanned and silent.
- Seated operators use a lowered/crouched render pose and remain attached to the emplacement as the world scrolls. Destroying the nest releases a surviving operator back to normal enemy AI.
- Increased the portrait's facial consistency with a final aligned eye/brow pass, smoothly interpolated blink/squint states and a dedicated closed-eye fatal expression. Earlier reaction layers remain for distinct gameplay emotions.
- Added R62 regression tests for real operator creation, replacement recruitment, faction restrictions and portrait eye/brow rendering. Full validation: 875/875 tests; 206 JS files; 204 runtime modules without cycles; 35 asset-manifest checksums; two animation atlases.

## R61 — Runtime 4.54.0

- Increased the complete Blazkowicz rig by 10% from R60 (0.825 → 0.9075) in Canvas and Sprite renderers; held weapons, hands and melee overlays remain in the same transformed rig.
- Fixed `WolfGame.spawnMG42Nest(offset)`: the developer command searches forward for the nearest valid placement in 24px increments, up to 960px, while the procedural obstacle spawner keeps its strict collision/spacing rules.
- Increased the classic HUD portrait cell by 10px on desktop/tablet, taking the width from the VISIBILITY column; compact mobile portrait widths are unchanged.
- Increased generated-light keep-out margins around doors and chests by 10px, and staggered interaction activation radii (light switches 58px, chests 72px, doors 78px) so nearby E-key targets are less likely to compete; authored gameplay anchors remain intact.
- Consolidated project history into this single changelog. README is now a game overview and documentation index; obsolete per-release changelog, audit, QA and implementation-status files are removed.

## Historical releases

## R57 — weapon render-mode separation, Blazkowicz atlas, MG 42 and run kill achievements · runtime 4.50.0

- Restored the procedural Canvas weapon models as the default Canvas path. The supplied Luger, knife and MP-40 PNGs are now used only by the explicit Sprite renderer; the knife image loader is Sprite-mode-only. The weapon atlas is lazy-loaded only after Sprite mode is selected, so Canvas mode makes no weapon-PNG requests.
- Rebuilt the Blazkowicz full-body player atlas with one source scale (`0.50`), a common ground anchor (`108`) and removal of detached sprite-sheet/grid marks. The bayonet attack uses a six-frame strike cycle. Sprite action selection now includes the mapped jump/landing, climb, pickup/reach, throw, hit and death poses; equipped-weapon atlas owns firearm fire/reload animation.
- Added the MG 42 nest obstacle with a sandbag/steel emplacement and seated Wehrmacht infantry or SS operator (never the shield bearer). It begins firing after six seconds, fires six rounds at 95 ms intervals, then repeats after a six-second cooldown. Five direct Luger hits destroy it; destruction awards 250 points and the `ТИШИНА НА ПЕРИМЕТРЕ` achievement.
- Added a per-run enemy kill counter to the live game state, HUD and game-over result. New runs reset the counter. The 100th uniquely claimed enemy death unlocks `Жуткий Билли`.
- Added R57 regression coverage for mode isolation, action frames, MG 42 timing/collision/destruction/spawn and run-kill reset/achievement behavior. Full release check: 855/855 tests; 206 JS files; 204 runtime modules without cycles; 17 local references; 36 checksums; two animation atlases.

## R56 — runtime bootstrap, menu audio, weapon sprites, reactive HUD and console API · runtime 4.49.0

- Fixed `ReferenceError: Cannot access 'segmentBlockedByPerception' before initialization`: the perception blocker binding now occurs after the system graph's `const` destructuring.
- Connected the main-menu track to the exact supplied filename `assets/audio/main_menu_theme.mp3`. The nonexistent historical `Perimeter_Blackout_Menu_Theme.mp3` URL is no longer requested; no asset rename was made.
- Added the original Luger P08, knife and MP-40 PNGs from the supplied sprite archive. Luger and MP-40 are used in Canvas and Sprite render paths; their alpha crops and rig dimensions preserve proportions and closely match the prior held-weapon size. The knife uses the shared combat-knife renderer.
- Added priority-aware HUD portrait reactions with three deterministic variants. New automatic reactions include confirmed spotted, headshot and incoming-projectile near miss, alongside the existing damage/weapon/pickup/explosion reactions.
- Added `WolfGame.getRuntimeSnapshot()`, `WolfGame.equipWeapon()`, `WolfGame.triggerPortraitReaction()` and `WolfGame.clearProjectiles()`, plus updated `list()` and `help()` output.
- Added eight R56 regression tests.

## R55 — acoustic masking, dynamic light perception and electric interior fixtures · runtime 4.47.0

- Added local ambient sound masking by running generators. Quiet player footsteps, door movement and small switch sounds lose localization strength near machinery; the model attenuates across floors/buildings and behind occlusion. Gunfire, explosions and glass break remain loud and are not masked.
- Applied the same acoustic masking to human guards and canine hearing. Player footsteps, doors, broken glass, light-switch clicks, broken lamps and power cuts remain distinct investigation stimuli, not exact visual target acquisition.
- Generator operation emits one start/operating cue rather than repeatedly resetting AI search; continuous generator noise is represented by the local masking field. Generator shutdown/power cut remains a strong, separate cue. Disabled circuits no longer provide a masking field.
- Connected light exposure to AI detection speed and Canvas light pools. Active fixtures brighten rooms; switched-off/broken fixtures and power-disabled buildings lose both their rendered glow and their stealth exposure contribution.
- Ordinary barracks, checkpoints, factories, bunkers and industrial buildings now use wall, ceiling and industrial electric lamps. Gothic chapel/crypt/Black Sun interiors retain their deliberate chandeliers/candelabra. Legacy `wall_torch` records remain readable but are no longer generated in ordinary layouts.
- Fixed a layout reservation bug that could place two generated lamps at the same coordinate. Wall/ceiling fixtures can sit above floor furniture, while doors, windows, stairs, ladders, chests and other fixtures remain protected from overlap.
- Added 14 R55 regression tests for acoustic propagation/masking, canine hearing, generator state transitions, light rendering and perception, and fixture archetypes. Full verification:

## R54 — Geist faction reactions, stealth lights, Tesla perception and projectile physics · runtime 4.46.0

- Fixed broken-window/stair traversal ownership: while `stairTravel` is active, stale `windowExitTransit` cannot reset the player's vertical position or floor.
- Added class-specific hostile reactions to Geist: rifle soldiers/SS units fire on him; Hunter, Sniffer, Looper and Ubermutant attack his actor; dogs retreat; the SS commander role raises a cooldown-gated alarm. Turrets and Geist are excluded from each other's target lists.
- Added up to two wall-torch/signal-lamp fixtures per floor where a room has safe layout space. E silently switches the closest light; projectiles break it. Fixture state now affects both the interior renderer and stealth exposure.
- Split AI/sound perception occlusion from physical collision. Tesla generators are transparent to AI sight/hearing but remain solid to actors and projectiles; same-building noise events are no longer discarded.
- Audited projectile physics: ballistic integration is frame-subdivision invariant; enemy projectile hit ordering resolves the nearest actor/player/world contact; grenades detonate on walls and acid/shadow-trail projectiles stop and leave hazards at the contact point. Cover durability and door collision paths remain active.
- Added 17 R54 regression tests. `npm run check`: **824/824 tests**, 201 JavaScript files, 199 runtime modules without cycles, 16 local resource references, 32 asset checksums and two animation atlases verified.
- Headless Chromium did not complete navigation in this container; browser visual/end-to-end QA is **not claimed** for R54.


## R53 — Geist faction combat, unified player sprites, true window apertures and campaign autosave · runtime 4.45.0

- Geist now acquires the nearest visible eligible enemy on the same floor, commits to that target through wind-up/strike, and applies enemy damage through the shared damage pipeline. Geist-caused deaths do not award player score, loot, kill streak progress or kill callbacks.
- Replaced split upper/lower Blazkowicz sprite composition with one full 128×112 atlas cell per pose. Weapon and same-pose hand overlays are drawn after the body in the same coordinate space.
- Anchored exterior-window objects and broken apertures to their owning building/floor after world movement. Broken panes punch a jagged transparent opening out of an offscreen facade bitmap via `destination-out`; visible frame fragments and shards remain around the passage.
- Added Story Campaign autosaves at each newly crossed 2,000 m milestone, including a world snapshot, distance, floor, player position and chapter phase. Continue selects the newest valid autosave/checkpoint snapshot. CampaignSave v5 and the existing storage key remain compatible.
- Added seven R53 regression tests. `npm run check`: **807/807 tests**, 199 JavaScript files, 197 runtime modules/no cycles, 16 local resource references, 32 asset checksums and two animation atlases verified.
- Chromium headless was available but did not complete navigation in this container; browser visual/end-to-end QA is therefore **not claimed** for R53.

## R52 — checkpoint recovery hardening · runtime 4.43.0

- Added strict structural validation for serialized campaign world snapshots before any live game-state mutation. Invalid player coordinates, malformed collections, invalid entity records, scalar containers or weapon collections are rejected atomically.
- Corrupt v1 checkpoint snapshots are cleared and rebuilt from durable chapter/checkpoint facts through the existing deterministic restore path. Re-activating the same checkpoint can now attach the rebuilt snapshot.
- Added regression tests for malformed collection types, invalid entity records, atomic restore rejection, legacy partial snapshot compatibility and checkpoint snapshot replacement.
- Updated live package, entry-point cache-busting, asset URLs, in-game build labels and replay metadata to 4.43.0.
- Verification: `npm run check` and Chromium Story/Endless boot/input smoke;

## R51 — supply, bayonet overlay and save backup · runtime 4.41.0

- Reduced MP-43 bayonet appearance to a 1% chance per roadside supply opportunity; removed the previous guaranteed timer drop.
- Removed duplicate arm/hand geometry from the bayonet overlay so the existing rig draws exactly two arms.
- Added a previous-generation campaign-save backup and recovery path for corrupted primary save data.
- Prevented oversized checkpoint snapshots from silently dropping all pickups and hazards; over-budget snapshots now fail safely after compaction of disposable roaming enemies.

## R50 Stage 2 — thrown weapons, tactical AI and conductive world · runtime 4.41.0

- Added speed/mass-scaled physical throws for all seven weapons (`X`). At max sprint speed every slot can kill a standard 5 HP SS soldier on a clean hit; Luger P08 reaches 5.424 damage. Thrown weapons recover as pickups with their original ammo/reserve. Added the one-time “ЛЕТЯЩИЙ АРСЕНАЛ” achievement for thrown-weapon kills.
- Resolved swept thrown-weapon collision ordering so walls block targets behind them and weapons/pickups stop at the impact point.
- Completed R49 Stage 2 material profiles, metal-conduction graph (distance/building/floor bounded, with insulation breaks), SS squad roles (suppression/flank/exit denial/support), floor-aware dog sound/scent perception and the Loper counter-window after electrical discharge or failed leap. Connected seeded replay recording/playback to actual input-bus held states, triggers and aim; live input is locked during playback.
- Expanded animation atlas validation to include alpha bounds, sole baseline/center and adjacent-frame bounds; replaced the Story map save marker with a classic floppy-disk icon. CampaignSave, records and achievement storage keys/schemas remain backward compatible.
- Verification: `npm run check` — **791/791 tests**, 199 JS files checked, 32 asset checksums match, two configured player atlases pass. Chromium smoke: Story and Endless launch, replay records real keyboard/aim input; 0 page/console errors and 0 failed local resource requests.



## R49 — materials, metal conduction, squad roles and replay · runtime 4.40.0

- Fixed the Scribe Black Sun crash on non-extensible game-state objects.
- Improved MP-43 bayonet sprite thrust animation; damage increased to 3.
- Renamed `jump_barrier` to `low_stone_barricade`.
- Prevented premature building-garrison retirement while any part of the player remains inside the building threshold; retained building-linked loot.
- Added canonical surface material profiles, low-priority footsteps and a 32-voice audio budget.
- Extended optional combat/performance telemetry.
- Added deterministic replay helper, asset manifest/checksum validation and player-atlas grid/alpha checks.
- Added regression tests for exterior window damage and traversal constraints.

## R48 — expressive combat, jump sprite and ambience · runtime 4.39.0

- Added weapon-specific ballistic shot profiles, shared brass casing FX with per-weapon tint/size/physics, recoil on the shared weapon rig, per-weapon reload atlas frames and metallic impact sparks/sound.
- Fixed Blazkowicz airborne pose selection: jump up/apex/down/landing now draw whole-body cells from the companion action atlas with a fixed 128×112 destination/floor anchor. Sprite background remains alpha-transparent; no body-part splice is used in jump poses.
- HUD portrait now distinguishes weapon switching, dog bite, electric/Loper hit and explosion in addition to existing fire/reload/melee/pickup/jump/damage reactions. Damage cause now reaches the common portrait router.
- Added MP-43 bayonet pickup. It becomes available after slot 3 is unlocked, can be collected once and gives the MP-43 a separate F/V close attack with dedicated animation/audio. Damage is 2.5 versus knife 2.0 (1.25×).
- Wired the existing room/material-aware ambience after AudioManager initialization; this removes a TDZ ordering bug and enables stone/wood/metal footfalls, quieter interior reflections, distant steps, machine hum, metal creaks and electrical crackle.
- Made missing pickup bob phases robust (`undefined` no longer causes `NaN` overlap coordinates); registered `mp43_bayonet` in the standard developer pickup API; extended read-only player snapshot for QA.
- Added 10 R48 regression tests; full `npm run check`: **773/773**. Loper/dog/physics focused regression subset: **62/62**. Chromium checked Story start, sprite jump, MP-43 and bayonet collection/attack, fire/reload and audio update path; console/page errors and failed requests 0. Native-origin storage persistence is not claimed due container navigation policy.
- Runtime/package/cache-busting updated to 4.39.0. CampaignSave, progression and achievement storage schemas unchanged.

## R47 — Stage 1: combat fixes, enemy AI foundation and movement · runtime 4.34.0

- Исправлен `ReferenceError: visualFx is not defined` при отражении Tesla-разряда от щита: эффект теперь записывается через `game.visualFx`.
- Исправлена очистка Книжника при перезапуске забега. RunSession вызывает `resetForRun()` у story runtime: контроллер сбрасывает собственную ссылку на босса, `fightActive`, фазовые таймеры, блокировку игрока, его снаряды, временные ящики и призывы. Это предотвращает невидимого «осиротевшего» босса, продолжающего атаковать после очистки `game.enemies`.
- Стартовое здоровье Бласковица увеличено с 2 до 3; максимум 5 не менялся.
- Спрыгивание с поддерживаемой платформы теперь выполняется обычной клавишей прыжка без обязательного приседания. Для обычной поверхности Space по-прежнему выполняет прыжок вверх.
- Добавлено новое препятствие `jump_barrier` (96×36): низкая разрушенная каменная преграда, которую можно перепрыгнуть стандартным прыжком. Оно добавлено в процедурный пул и имеет отдельную отрисовку.
- Расширен AI Лопера: предупреждение перед прыжком, прыжок с ограниченным наведением на позицию игрока, атака тесла-диском по земле, время восстановления и выразительная анимационная фаза прыжка/зарядки. Индикатор подготовки теперь отображается также для прыжка Лопера и ближних атак, которые ранее не попадали в общий фильтр.
- Улучшено поведение собак: прыжок на игрока теперь слегка упреждает движение цели, но ограничивает прогноз скорости, поэтому уклонение игрока может сорвать бросок. Существующие слух, запах, память цели, обход препятствий и координация стаи сохранены.
- Возвращены исторические флаги Германской Империи на замок: чёрно-бело-красный горизонтальный триколор без эмблем и дополнительных знаков.
- Исправлены устаревшие QA-ожидания для названия достижения, отсутствующего извлечённого каталога кадров и исторических флагов; добавлены R47 regression tests.
- Runtime/package/cache-busting обновлён до 4.34.0. Схемы CampaignSave, ID достижений и глобальное хранилище не менялись.

## R46 — Scribe Endless spawn, unified movement poses and P08 suppressor · runtime 4.33.0

- Исправлен Endless debug spawn Книжника: вызов `WolfGame.spawnScribe()` теперь немедленно создаёт живого type-14 босса через существующую систему, а не только арену и ящик, открытие которого ранее было обязательным условием появления. Ящик остаётся дополнительной наградой; API проверяет, что актёр включён в `game.enemies`.
- Строка `СТАРТ · ВНЕШНИЙ ПЕРИМЕТР` и кнопка `ЦЕЛИ` объединены в одну горизонтальную полосу без переноса. Полный текст текущей цели и список из 12 пунктов остаются в раскрываемом журнале. Ширина адаптирована для desktop и мобильного landscape shell.
- Устранена склейка Бласковица по верхней части бедра: walk/run рисуют целые кадры 128×112 без подстановки низа другого спрайта; idle при удерживаемом оружии использует цельную ready-позу. Для ходьбы и бега настроены отдельные hand pivot оружия. Единая ячейка и floor anchor сохранены.
- Глушитель Люгера перемещён с корпуса на дульную часть P08; цилиндрический металлический элемент с воротником, торцевой заглушкой, бликами и технологическими полосами приведён к одному виду в Sprite-atlas и Canvas режимах.
- Обновлены регрессионные тесты на немедленный спавн, цельную отрисовку, одну строку целей и позицию глушителя.
- Package/runtime/cache-busting: 4.33.0. CampaignSave, ключи достижений и рекордов не менялись.
- Проверка: `npm run check` — 754/754 теста; 191 JavaScript-файл, 189 runtime-модулей, 15 локальных ресурсов. Chromium walkthrough проверил Endless + spawnScribe, Story + journal, Sprite walk/idle, Luger suppressor renderer и viewport 430×932/390×844/360×800/768×1024. Прямой localhost navigation заблокирован политикой контейнера; интерактивный проход выполнен через локальную маршрутизацию реальных ресурсов и in-memory storage shim.

## R45 — режимы, анимация и sprite Bookman · runtime 4.32.0

- Исправлена причина появления Story задач в Endless: authored `display:inline-flex` перебивал нативный `hidden` на `storyMissionToggle`. Добавлен явный `[hidden] { display:none !important }`.
- Выбранный режим фиксируется после сброса RunSession и до checkpoint restore; добавлена проверка соответствия `game.mode` выбранному режиму и немедленное обновление Story-only UI.
- Walk цикл Бласковица расширен до четырёх фаз; для всех кадров сохранены единые размеры ячейки 128×112 и опорная линия пола y=108.
- Книжник переведён на sprite-first renderer: отдельный оригинальный 4×4 atlas (idle/walk/cast/hit/defeat), сохранён Canvas fallback при загрузке.
- Ubermutant усилен до 40 HP.
- Добавлен управляемый спуск с платформ S/↓ + Space с временной блокировкой повторного прилипания к поверхности.
- Достижения получили более тематические уникальные глифы; справка дополнена тактикой, оружием, сохранениями и вертикальным перемещением.
- Добавлен отдельный Story save badge с названиями контрольных точек, не дублирующий здание Ausgang.
- Package/runtime/cache-busting обновлены до 4.32.0. Существующие ID достижений и CampaignSave v5 не изменялись.

## R44 — browser launch fix, opening comic and main-menu soundtrack · runtime 4.31.0

- Подтверждена и воспроизведена в Chromium первопричина «игра запускается без ошибки, но остаётся под меню»: позднее правило `#overlay.pcMenuOverlay { display:flex }` имело ту же специфичность, что раннее `#overlay.hidden`, и визуально переопределяло скрытое состояние. Добавлен явный приоритет `display:none !important`; контроллер удаляет menu-классы, проверяет computed display и сообщает диагностическую ошибку, если оверлей не исчез.
- Вступительный комикс больше не перекрывает первый запуск автоматически. Его шесть реплик заменены на новые русские тексты; длинные реплики на узких экранах вынесены в независимую прокручиваемую расшифровку.
- Кнопки «Управление и клавиши» и «Открыть справку» теперь открывают разные интерфейсы: раскладку клавиш и отдельный диалог полевого руководства. Обе кнопки стали заметными и получили увеличенную сенсорную область; повтор комикса вынесен из скрытого футера.
- Исправлен Story API: `getStoryStatus()` обращался к отсутствующему `sawmill.getSnapshot()`. Добавлен read-only snapshot API системы лесопилки.
- Исправлен архив: список достижений запрашивался до вставки динамической разметки, поэтому карточки отсутствовали без ошибки. Теперь DOM-контейнер находится после создания разметки; в Chromium отображаются все 24 определения и фильтры.
- Исправлена ориентация viewport: общий поворот игрового shell больше не применяется к главному меню и архиву в портретной ориентации. Исправлены вертикальное переполнение мобильного меню и ширина кнопки выхода из комикса.
- Добавлена оригинальная зацикленная композиция **Perimeter Blackout Menu Theme** (75,8 с, stereo MP3 44,1 kHz/192 kbps), отдельная от фоновых треков боя и игрового процесса. Трек создан процедурным синтезом, без сэмплирования прикреплённой пользователем композиции.
- Добавлен read-only `WolfGame.getPlayerSnapshot()` для диагностики фактического состояния игрока (позиция, этаж, здоровье, world offset, дистанция и направление).
- Runtime/package version: `4.31.0`. CampaignSave v5, ключи локальных сохранений и внутренние ID достижений не переименовывались и не очищались.
- Проверка: `npm run check` — 744/744 теста; 190 JS-файлов, 188 runtime-модулей, относительные импорты разрешены, циклов нет, 14 ссылок на локальные ресурсы валидны. Реальный Chromium walkthrough проверил Endless, New Story, Continue с тестовым сохранением CampaignSave v5, управление игроком, паузу, общий архив, фильтры, личные рекорды, возвраты и мобильные размеры.

Краткая история выпусков. Полное описание игры, сюжета, механик, характеристик оружия, управления, таймингов, режимов и документации находится в `README.md`.

## R43 — launch lifecycle, full-screen operative archive and mobile UI · runtime 4.30.0

- Исправлены подтверждённые дефекты R42 в цепочке старта: чистое значение checkpoint больше не считается сохранённым прогрессом; продолжение доступно только при реальном состоянии кампании; восстановление Story checkpoint выполняется до `playing`; ошибка восстановления останавливает запуск и сохраняет меню видимым.
- `GameLifecycle` блокирует повторные старты и повторный reset уже идущего забега. Проверяется результат перехода, первый render выполняется до скрытия меню; синхронные ошибки, `unhandledrejection` и ошибки ресурсов выводятся через читаемую диагностическую панель с повтором/возвратом.
- Архив оперативника заменён единым полноэкранным разделом с профилем, достижениями, фильтрами и личными рекордами из существующих stores. Убрана техническая строка с названием checkpoint.
- Архив доступен из меню и паузы. Контекст возврата явный; в архиве из паузы блокируется игровой ввод, «В паузу» не возобновляет мир, «Продолжить игру» вызывает один `resume()` без перезапуска уровня; WebAudio переводится в pause/resume.
- Добавлены responsive-перестроения архива, safe-area и touch targets; cache-busting keys и package version обновлены до 4.30.0.
- Добавлены R43 regression tests; изменены устаревшие UI/version assertions. `npm run check`: 739 тестов, 0 ошибок. HTTP `GET /` возвращает 200; интерактивный браузерный walkthrough не подтверждён: локальный Chromium блокирует как HTTP, так и `file://` с `ERR_BLOCKED_BY_ADMINISTRATOR`.

## R42 — startup, Scribe, achievements and mobile UI · runtime 4.29.0

- Исправлен запуск: в `index.html` явно загружаются `game.js` и `game-bootstrap.js` в правильном порядке; bootstrap теперь показывает диагностическую панель при ошибке.
- Исправлена ещё одна блокирующая ошибка Story runtime: `story-river-system` теперь предоставляет `getBridgeScene()`, требуемый мостовым боссом/сценой.
- Книжник зарегистрирован как уникальный архетип босса, исключён из обычного enemy update lookup, имеет отдельную модель/хитбоксы и управляемую фазу боя.
- Добавлены `WolfGame.spawnScribe()` / `WolfGame.spawnBookman()` для Endless Mode и однократное глобальное достижение «РАЗРУШИТЕЛЬ ПОКРОВА» за убийство Книжника.
- Архив достижений встроен в главное меню, доступен из паузы с возвратом в паузу; фильтры и мобильные touch/scroll состояния проверяются тестами.
- Уточнён текст вступительного комикса и меню: Ричард Уэсли назван Агентом Один, описание папки сокращено для мобильного баллона, имя «Мёртвая голова» используется последовательно; убрана отдельная плашка «Операция „Внешний периметр“».
- Runtime/package/cache version обновлён до 4.29.0.
- `npm run check`: 729 тестов, 0 ошибок; браузерный walkthrough остаётся непроверенным из-за тайм-аута Chromium.

## R41 — Bookman / Scribe bridge boss · runtime 4.28.0

- Добавлена основа Книжника, Black Sun phase, Endless debug-spawn, боссовое состояние CampaignSave v5 и achievement hook.

## R40 — Campaign reset, bridge and sawmill · runtime 4.26.0

- Исправлен сброс objective ledger новой кампании.
- Поднят мост над водой и расширена лесопилка.
- Уточнены формулировки главы I и добавлены регрессионные проверки.

## R39 — video review and presentation · runtime 4.25.0

- Обновлены Story-биомы, сворачиваемый журнал миссии, PC-меню, фасады Totenkopf и сцена Кесслера.

## R38–R36 — maintenance and Chapter I polish · runtimes 4.23.0–4.21.0

- Исправления Story state facade и ракетной шахты; Sprite rig/weapon attachment, Geist attack, смерть и HUD; баланс собак и регрессионные проверки.

История релизов R30–R60 сохранена в этом едином журнале; архитектурные и механические детали вынесены в тематическую документацию.

## R47 Stage 2A / 2B — runtime 4.35.0
- Extended the Scribe's Black Sun phase with shielded energy absorption and an empowered paired Shadow volley that leaves five-second damaging ground traces.
- Added distinct Black Sun dimension rendering, portal/energy effects, percentage health display, and six generated synthetic German voice clips through the shared audio manager.
- Fixed checkpoint snapshots dropping distant authored Totenkopf buildings; added deterministic adoption/rebuild fallback for older partial snapshots.
- Replaced rounded bridge-forest blobs with layered spruce silhouettes and added a short atmospheric blend between Story backdrop zones.
- Kept CampaignSave v5 and snapshot v1 compatibility.

## R58 / 4.51.0 — Sprite attachment, HUD and Loper polish

- Recalibrated Luger and MP40 Sprite-mode grip anchors to the visible handle pixels; Canvas weapons remain unchanged.
- Restored the compact HUD portrait width at desktop/tablet and mobile breakpoints.
- Increased Blazkowicz Sprite-mode size uniformly by 8%, anchored at the feet.
- Added unique gear/skull achievement icons for the MG 42 nest and 100-kill run achievements.
- Limited Loper pursuit to 100 metres from spawn and stopped its attack/navigation after the limit.
- Reworked Loper Tesla charge visuals to keep short filaments attached to the generator disc.
- Added six R58 regression tests; full release checks pass.


## R60 / 4.53.0

- Reduced Blazkowicz's complete visual rig to 55% of the previous 1.5x scale in Canvas and Sprite modes; weapon and knife share the same transform.
- Smoothed crouch acceleration and deceleration.
- Added persistent lifetime enemy-kill statistics to the achievement archive.
- Added a jumpable 76x62 field barrier and raised MG 42 nest probability to 3%.
- Added WolfGame spawn commands for deterministic formations, seeded-random enemy sets, MG 42 nests, jump barriers and fuel barrels.
- Updated release/cache versions. The user-supplied combat_theme.mp3 remains an external local asset and must be present at assets/audio/combat_theme.mp3.

## R66 — Story set-piece reliability

- Kessler's first physical interaction now starts the meeting cutscene immediately; cinematic positioning tolerates stale sawmill actor anchors while retaining floor alignment.
- River crossing is now a 500 m authored bridge span (6,667+ world pixels), with water below the bank plane and broad stone-to-steel approach ramps.
- Scribe encounter is positioned in the playable opening section of the long bridge and arena bounds are local to the fight rather than spanning the full bridge.
- Four-tread vertical-platform staircases use a shorter run and gentler rise so the top tread is reachable with a normal jump.
- Castle landmark retains its established screen-space anchor.

## R73 — Castle, lighting, Totenkopf and weapon-impact fixes

- Rebuilt the lower castle sprite foundation so the curtain walls and keep visibly connect to the Alpine ridge; retained the shared Story/Endless landmark anchor.
- Clipped the lower procedural castle plinth in Story Mode while leaving Endless presentation unchanged.
- Updated the HUD portrait to a clean side-parted hairstyle and sparse five-o'clock shadow without a beard or moustache silhouette.
- Added a dedicated shattering animation and electrical/glass sound cue when searchlights and interior fixtures are destroyed, including Tesla and Panzerfaust impact paths.
- Made Rail Cannon stop on radio bunkers as well as Tesla generators so their damage handlers receive the hit; added radio-bunker targeting to Tesla Gun.
- Added reserve V2 silhouettes inside the Totenkopf launch shaft and a player-triggered V2 destruction blast that updates the shaft's persistent destroyed presentation.
- Added regression coverage for objective impacts, Rail Cannon blocking and V2 destruction.
- Full release checks: 926 tests pass; asset manifest and animation atlases validate.


## 4.75.0 — Mobile HUD and touch layout
- Kept the field and classic HUD available on touch screens with compact safe-area-aware placement.
- Added a versioned local touch-layout editor for the movement stick, aim area, and combat actions.
- Moved mobile PAUSE to the upper-left safe-area corner and retained the HUD/render-mode toggles in the upper-right HUD stack.
- Deepened castle landmark placement consistently in Canvas and sprite rendering without moving the playfield or player.

## 4.75.0
- Kept the existing game composition root, input binding, Story/Endless modes, save data and gameplay systems.
- Added `js/modules/input/touch-settings-storage.js`: versioned, clamped localStorage persistence for touch layout preferences.
- Added `js/modules/input/touch-layout-editor.js`: editor UI, pointer-captured drag operations, control sizing/opacity, reset/save/cancel/exit and orientation re-application.
- Retained `js/modules/input/touch-input.js` as the gameplay touch input owner. Its per-pointer held-source model and blur/cancel cleanup remain in use.
- Updated mobile HUD placement and control layout in `styles.css`; the HUD/render toggles remain in the upper-right stack and mobile PAUSE is anchored to the upper-left safe area.
- Composited the castle landmark before its sprite terrain shoulders and subsequent landscape layers in both Story and Endless background paths. The original ground anchor, scale and 50px sprite sink are retained.
- Updated runtime/package/cache versions to 4.75.0 and added the new modules to the existing composition root.
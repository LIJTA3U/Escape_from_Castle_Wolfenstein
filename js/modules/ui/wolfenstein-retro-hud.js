import { BLAZKOWICZ_SKIN } from '../player/player-visual-palette.js';

const HUD_MODE_KEY = 'escape-from-castle-wolfenstein.hud-mode.v1';
const HUD_BLAZKOWICZ_HAIR = Object.freeze({ base: '#39291f', mid: '#57402e', highlight: '#806044' });
// Very light five-o'clock shadow only; the portrait must not use the sprite's dark beard pixels.
const HUD_BLAZKOWICZ_STUBBLE = '#a27e63';


/** Pixel-art BJ portrait with live health expression and periodic blinking. */
export function drawRetroBlazkowiczFace(canvas, { health = 100, time = 0, hurt = false, newWeapon = false, reaction = '', reactionVariant = 0, reactionProgress = 0, dead = false } = {}) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return false;
  const w = canvas.width || 48, h = canvas.height || 48;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#09154b'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#152c82'; ctx.fillRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#3653b3'; ctx.fillRect(3, 3, w - 6, 2);
  ctx.fillStyle = '#07103a'; ctx.fillRect(3, h - 5, w - 6, 2);

  // The face artwork is authored on a 48x48 pixel grid. Scale that grid to
  // the full backing canvas (96x96 in the HUD) so a high-DPI canvas does not
  // accidentally render a half-size portrait inside its status cell.
  ctx.save();
  ctx.scale(w / 48, h / 48);
  // Match the in-world sprite's head scale: use nearly the full portrait cell
  // instead of leaving the face as a small icon in the middle of the HUD tile.
  ctx.translate(24, 24);
  ctx.scale(1.35, 1.12);
  ctx.translate(-24, -24);

  // The portrait is drawn entirely with Canvas primitives. Its eye, brow,
  // cheek and ear placements are symmetric around the nose so the HUD uses a
  // clear front-facing view rather than a side-profile crop from the world atlas.
  const low = health <= 30;
  const faceState = dead || health <= 0 ? 'dead' : health <= 20 ? 'critical' : health <= 40 ? 'severe' : health <= 60 ? 'hurt' : health <= 80 ? 'tense' : 'normal';
  const phase = ((time % 5.4) + 5.4) % 5.4;
  // One very short natural blink; the resting face stays visibly open.
  const blink = faceState !== 'critical' && faceState !== 'dead' && phase > 5.29 && phase < 5.37;
  const painBlink = faceState === 'dead';
  const gaze = Math.sin(time * .82) > .72 ? 1 : 0;
  const irisBlue = '#4f86ae';
  const browBrown = HUD_BLAZKOWICZ_HAIR.mid;
  const pupil = '#1f2833';
  const pixel = (x, y, pw, ph, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, pw, ph); };

  // Front-facing HUD interpretation of the sprite's short, swept-back brown
  // hair: a raised crown, a visible left part and an uneven fringe. The face is
  // narrower at the jaw and uses the sprite's warmer, less saturated skin tones.
  // The atlas shows a short, close-cut dark chestnut style, brushed back from
  // a shallow side part, with a square brow and a compact beard/stubble line.
  // Keep the asymmetrical sweep so this reads as the same soldier, not a generic
  // round-haired front-facing icon.
  pixel(11, 8, 26, 5, HUD_BLAZKOWICZ_HAIR.base);
  pixel(13, 5, 22, 4, HUD_BLAZKOWICZ_HAIR.mid);
  pixel(18, 4, 15, 2, HUD_BLAZKOWICZ_HAIR.highlight);
  pixel(11, 10, 5, 12, HUD_BLAZKOWICZ_HAIR.base);
  pixel(13, 10, 6, 3, HUD_BLAZKOWICZ_HAIR.mid);
  pixel(17, 8, 8, 4, HUD_BLAZKOWICZ_HAIR.base);
  pixel(21, 8, 10, 3, HUD_BLAZKOWICZ_HAIR.mid);
  pixel(27, 9, 8, 3, HUD_BLAZKOWICZ_HAIR.base);
  pixel(32, 11, 5, 8, HUD_BLAZKOWICZ_HAIR.base);
  pixel(15, 12, 6, 2, HUD_BLAZKOWICZ_HAIR.base);
  pixel(20, 10, 8, 2, HUD_BLAZKOWICZ_HAIR.highlight);
  pixel(28, 12, 6, 2, HUD_BLAZKOWICZ_HAIR.base);

  // Sprite-sampled warm skin, with the temples and lower cheek kept darker.
  pixel(13, 13, 22, 17, BLAZKOWICZ_SKIN.base);
  pixel(15, 12, 18, 18, BLAZKOWICZ_SKIN.mid);
  pixel(18, 12, 12, 17, BLAZKOWICZ_SKIN.highlight);
  pixel(15, 28, 18, 5, BLAZKOWICZ_SKIN.base);
  pixel(18, 32, 12, 3, '#9a765c');
  pixel(13, 17, 3, 12, '#8a6048');
  pixel(32, 17, 3, 12, '#8a6048');
  pixel(15, 29, 4, 6, '#a0785c');
  pixel(29, 29, 4, 6, '#a0785c');
  pixel(17, 31, 14, 5, '#a67c60');
  pixel(19, 34, 10, 4, '#9a7156');
  // Ears, square jaw, neck and the upper edge of the field jacket.
  pixel(9, 19, 5, 9, BLAZKOWICZ_SKIN.base); pixel(34, 19, 5, 9, BLAZKOWICZ_SKIN.base);
  pixel(10, 21, 2, 4, BLAZKOWICZ_SKIN.highlight); pixel(36, 21, 2, 4, BLAZKOWICZ_SKIN.highlight);
  pixel(18, 37, 12, 7, BLAZKOWICZ_SKIN.base);
  pixel(15, 42, 18, 3, '#364034');
  pixel(17, 40, 4, 3, '#56604b'); pixel(27, 40, 4, 3, '#56604b');
  // Heavy brows, blue eyes, square nose and mouth. Eyes close briefly while idle.
  pixel(14, 13, 8, 1, low ? '#241a16' : browBrown);
  pixel(25, 13, 8, 1, low ? '#241a16' : browBrown);

  // Very light five-o'clock shadow only: no moustache or shaped chin beard.
  // Sparse, low-contrast pixels preserve the rugged face without a beard silhouette.
  for (const [sx, sy] of [[15,29],[18,31],[21,32],[25,32],[29,31],[32,29],[17,27],[30,27]]) {
    pixel(sx, sy, 1, 1, HUD_BLAZKOWICZ_STUBBLE);
  }
  // A clear side part separates the swept-back crown into two hair planes.
  pixel(24, 5, 2, 1, HUD_BLAZKOWICZ_HAIR.highlight);
  pixel(23, 6, 2, 2, HUD_BLAZKOWICZ_HAIR.base);
  pixel(25, 7, 5, 2, HUD_BLAZKOWICZ_HAIR.mid);

  const pickupGrin = !!newWeapon && !painBlink;
  if (['radio', 'tesla', 'grenade', 'fire', 'reload', 'melee', 'lowAmmo', 'pickup', 'jump', 'impact', 'metal', 'bayonet', 'heal', 'medallion', 'weaponChange', 'dogBite', 'electric', 'explosion', 'damage', 'kill', 'headshot', 'nearMiss', 'spotted', 'secret', 'grenadeThrow', 'stoneThrow'].includes(reaction)) {
    pixel(15, 17, 7, 4, '#e8d9bf'); pixel(26, 17, 7, 4, '#e8d9bf');
    pixel(17, 17, 3, 4, irisBlue); pixel(28, 17, 3, 4, irisBlue);
    pixel(18, 18, 2, 3, pupil); pixel(29, 18, 2, 3, pupil);
    pixel(18, 31, 13, 4, '#402327');
    if (reaction === 'grenade') { pixel(20, 31, 9, 2, '#f1ddbd'); pixel(31, 18, 2, 2, '#c58a43'); }
    if (reaction === 'fire') { pixel(17, 30, 13, 4, '#321e21'); pixel(21, 31, 7, 2, '#e8d4b8'); pixel(35, 18, 3, 2, '#ffd27a'); }
    if (reaction === 'reload') { pixel(17, 31, 13, 2, '#57372f'); pixel(20, 33, 7, 2, '#b78c6b'); pixel(35, 25, 3, 3, '#c6a567'); }
    if (reaction === 'melee' || reaction === 'bayonet') { pixel(14, 14, 8, 2, '#31231f'); pixel(25, 14, 8, 2, '#31231f'); pixel(18, 31, 13, 4, '#372024'); if(reaction === 'bayonet') pixel(35, 27, 4, 2, '#d7e5df'); }
    if (reaction === 'lowAmmo') { pixel(15, 16, 7, 3, '#ede0c5'); pixel(26, 16, 7, 3, '#ede0c5'); pixel(18, 31, 12, 4, '#2e2022'); pixel(20, 32, 8, 2, '#d0b095'); }
    if (reaction === 'jump') { pixel(15, 16, 7, 3, '#e8d9bf'); pixel(26, 16, 7, 3, '#e8d9bf'); pixel(21, 31, 7, 2, '#9a624e'); }
    if (reaction === 'metal' || reaction === 'impact') { pixel(15, 16, 7, 3, '#e8d9bf'); pixel(26, 16, 7, 3, '#e8d9bf'); pixel(18, 31, 12, 3, '#4b2929'); }
    if (reaction === 'heal' || reaction === 'medallion') { pixel(15, 17, 7, 4, '#e8d9bf'); pixel(26, 17, 7, 4, '#e8d9bf'); pixel(18, 31, 12, 2, '#75473d'); pixel(21, 33, 7, 2, BLAZKOWICZ_SKIN.light); if(reaction==='medallion'){pixel(36,29,3,3,'#c7d7de');pixel(37,25,2,4,'#e5e9d8');} }
    if (reaction === 'tesla') { pixel(34, 25, 3, 3, '#8cecff'); pixel(37, 21, 2, 3, '#d6ffff'); pixel(20, 30, 8, 5, '#402327'); }
    if (reaction === 'radio') { pixel(22, 30, 7, 5, '#402327'); pixel(24, 31, 3, 2, '#f0d9b8'); }
    if (reaction === 'weaponChange') { pixel(13, 14, 9, 2, '#30231f'); pixel(26, 14, 9, 2, '#30231f'); pixel(35, 26, 4, 4, '#aeb8a6'); }
    if (reaction === 'dogBite') { pixel(14, 13, 8, 3, '#30231f'); pixel(25, 13, 8, 3, '#30231f'); pixel(16, 29, 15, 5, '#5d2222'); pixel(20, 32, 7, 2, '#ede0c5'); }
    if (reaction === 'electric') { pixel(35, 22, 3, 3, '#8cecff'); pixel(38, 18, 2, 4, '#d6ffff'); pixel(15, 18, 7, 3, '#e8ffff'); pixel(26, 18, 7, 3, '#e8ffff'); }
    if (reaction === 'explosion') { pixel(12, 12, 10, 4, '#e8d9bf'); pixel(25, 12, 10, 4, '#e8d9bf'); pixel(15, 30, 15, 5, '#321e21'); pixel(36, 16, 4, 4, '#ffd27a'); }
  } else if (pickupGrin) {
    // Reaction only: keep the original portrait art, but make a weapon pickup
    // read as a brief predatory grin rather than only an eye colour change.
    pixel(14, 15, 9, 3, '#30231f'); pixel(25, 15, 9, 3, '#30231f');
    pixel(15, 18, 7, 3, '#e7d4b1'); pixel(26, 18, 7, 3, '#e7d4b1');
    pixel(17, 18, 3, 3, irisBlue); pixel(28, 18, 3, 3, irisBlue);
    pixel(18, 18, 2, 3, pupil); pixel(29, 18, 2, 3, pupil);
    pixel(18, 31, 12, 3, '#4b2929'); pixel(20, 31, 8, 2, '#f1ddbd');
    pixel(21, 33, 7, 1, '#e8d0a9');
  } else if ((hurt && health > 20) || blink || painBlink) {
    // Damage reaction: squeezed eyes and a short pain grimace.
    pixel(15, 19, 7, 2, '#68453b'); pixel(26, 19, 7, 2, '#68453b');
    if (hurt) {
      pixel(18, 31, 12, 3, '#3a2024'); pixel(21, 31, 7, 2, '#dfc7a6');
      pixel(23, 33, 3, 2, '#995b52');
    }
  } else {
    pixel(15 + gaze, 17, 7, 5, '#e8d9bf'); pixel(26 + gaze, 17, 7, 5, '#e8d9bf');
    pixel(17 + gaze, 17, 3, 5, irisBlue); pixel(28 + gaze, 17, 3, 5, irisBlue);
    pixel(18 + gaze, 18, 2, 4, pupil); pixel(29 + gaze, 18, 2, 4, pupil);
  }
  pixel(23, 21, 3, 8, BLAZKOWICZ_SKIN.shadow); pixel(22, 27, 5, 2, BLAZKOWICZ_SKIN.light);
  pixel(19, 31, 10, 2, low ? '#542f31' : '#75473d');
  pixel(21, 34, 7, 1, BLAZKOWICZ_SKIN.highlight);
  // Fine stubble only; the portrait has no facial scars or permanent marks.
  for (const [x, y] of [[15,29],[18,33],[20,35],[27,35],[30,33],[32,29],[17,32],[29,31],
    [16,30],[31,30],[19,32],[28,32],[22,35],[25,35]]) pixel(x, y, 1, 1, HUD_BLAZKOWICZ_STUBBLE);
  // Health-dependent expressions echo Doom's animated status face without
  // adding scars: relaxed -> tense -> grimace -> severe pain -> defeated.
  if (faceState === 'tense') {
    // Tension moves the brows slightly down but does not cover the open eyes.
    pixel(14, 15, 8, 1, '#3d302b'); pixel(25, 15, 8, 1, '#3d302b');
    pixel(19, 32, 10, 2, '#593b35');
  } else if (faceState === 'hurt') {
    // Moderate damage changes the mouth and cheek tension; the eyes stay open.
    pixel(14, 15, 8, 1, '#302522'); pixel(25, 15, 8, 1, '#302522');
    pixel(18, 31, 13, 3, '#4e3432'); pixel(21, 34, 7, 2, '#d18b70');
  } else if (faceState === 'severe') {
    // Low health tightens the brow, but leaves a visible strip of sclera/iris;
    // only critical/dead states use fully squeezed eyes.
    pixel(14, 14, 8, 2, '#302522'); pixel(25, 14, 8, 2, '#302522');
    pixel(15, 18, 7, 3, '#e8d9bf'); pixel(26, 18, 7, 3, '#e8d9bf');
    pixel(17, 18, 3, 3, irisBlue); pixel(28, 18, 3, 3, irisBlue);
    pixel(18, 19, 2, 2, pupil); pixel(29, 19, 2, 2, pupil);
    pixel(18, 29, 13, 4, '#4b2d2e'); pixel(21, 33, 7, 2, '#c87965');
    pixel(13, 25, 3, 2, BLAZKOWICZ_SKIN.shadow); pixel(32, 25, 3, 2, BLAZKOWICZ_SKIN.shadow);
  } else if (faceState === 'critical') {
    // Critical health leaves both eyes open; pain is carried by blood and mouth.
    pixel(15, 17, 7, 4, '#e8d9bf'); pixel(26, 17, 7, 4, '#e8d9bf');
    pixel(17, 17, 3, 4, irisBlue); pixel(28, 17, 3, 4, irisBlue);
    pixel(18, 18, 2, 3, pupil); pixel(29, 18, 2, 3, pupil);
    pixel(18, 29, 13, 5, '#251e25'); pixel(21, 30, 7, 3, '#a45b54');
    pixel(15, 25, 4, 2, '#9d6f59'); pixel(28, 25, 4, 2, '#9d6f59');
  } else if (faceState === 'dead') {
    pixel(13, 18, 9, 3, '#68453b'); pixel(25, 18, 9, 3, '#68453b');
    pixel(18, 30, 13, 4, '#211c23'); pixel(21, 31, 7, 2, '#744c48');
  }
  // Cumulative damage is retained on the death portrait at its maximum tier.
  // A fresh HUD redraw after respawn starts clean from the restored health value.
  const showHealthDamage = health > 0 || faceState === 'dead';
  const damageHealth = faceState === 'dead' ? 0 : health;
  if (showHealthDamage && damageHealth <= 80) {
    pixel(12, 24, 3, 3, '#a84e48'); pixel(13, 27, 2, 2, '#85373a');
  }
  if (showHealthDamage && damageHealth <= 60) {
    pixel(10, 24, 4, 4, '#9d4541'); pixel(12, 28, 3, 3, '#7d3036');
    pixel(13, 31, 2, 3, '#692c34'); pixel(14, 23, 2, 2, '#c16a59');
  }
  if (showHealthDamage && damageHealth <= 40) {
    pixel(31, 22, 4, 4, '#b44340'); pixel(33, 26, 3, 5, '#853036');
    pixel(32, 31, 2, 3, '#692b34'); pixel(9, 23, 4, 5, '#8e373a');
    pixel(12, 27, 3, 5, '#a34743'); pixel(15, 31, 2, 3, '#702b33');
    pixel(22, 27, 3, 3, '#a84440');
  }
  if (showHealthDamage && damageHealth <= 20) {
    pixel(8, 22, 5, 6, '#71313a'); pixel(10, 28, 4, 5, '#96373d');
    pixel(13, 32, 3, 4, '#672630'); pixel(31, 21, 5, 6, '#71313a');
    pixel(33, 27, 4, 6, '#96373d'); pixel(32, 33, 3, 4, '#672630');
    pixel(20, 28, 6, 3, '#873238'); pixel(22, 31, 4, 4, '#67252f');
    pixel(14, 12, 3, 2, '#8c3039'); pixel(29, 13, 3, 2, '#8c3039');
  }
  // The pickup reaction must be the final facial layer: the standard mouth and
  // health-expression pass above otherwise paints over the grin in the same frame.
  if (pickupGrin) {
    pixel(14, 15, 9, 3, '#30231f'); pixel(25, 15, 9, 3, '#30231f');
    pixel(15, 18, 7, 3, '#e7d4b1'); pixel(26, 18, 7, 3, '#e7d4b1');
    pixel(17, 18, 3, 3, irisBlue); pixel(28, 18, 3, 3, irisBlue);
    pixel(18, 18, 2, 3, pupil); pixel(29, 18, 2, 3, pupil);
    pixel(17, 30, 3, 2, '#7b4538'); pixel(30, 30, 3, 2, '#7b4538');
    pixel(18, 31, 12, 4, '#4b2929');
    pixel(20, 31, 8, 2, '#f1ddbd'); pixel(21, 33, 7, 1, '#e8d0a9');
    pixel(19, 35, 10, 1, '#6d4038');
  }
  // New reactions have distinct silhouettes instead of sharing one generic
  // open-mouth frame. Variant selection is deterministic and cycles on repeats.
  const variant = Math.abs(Math.floor(Number(reactionVariant) || 0)) % 3;
  const progress = Math.max(0, Math.min(1, Number(reactionProgress) || 0));
  if (reaction && faceState !== 'dead') {
    if (reaction === 'kill' || reaction === 'headshot' || reaction === 'secret') {
      pixel(14, 14, 8, 2, '#30231f'); pixel(25, 14, 8, 2, '#30231f');
      pixel(18, 31, 13, 3, '#4b2929'); pixel(20, 31, 9, 2, '#f1ddbd');
      if (reaction === 'headshot') { pixel(35, 18, 3, 3, '#e7c68b'); pixel(12, 18, 3, 3, '#e7c68b'); }
      if (reaction === 'secret') { pixel(20, 29, 9, 3, '#402327'); pixel(22, 30, 5, 1, '#f1ddbd'); }
    } else if (reaction === 'nearMiss' || reaction === 'spotted') {
      pixel(14, 13, 8, 2, '#30231f'); pixel(25, 13, 8, 2, '#30231f');
      pixel(14, 17, 8, 6, '#f0e2c6'); pixel(26, 17, 8, 6, '#f0e2c6');
      pixel(17, 18, 3, 4, irisBlue); pixel(29, 18, 3, 4, irisBlue);
      pixel(18, 19, 2, 3, pupil); pixel(30, 19, 2, 3, pupil);
      pixel(21, 31, 8, 5, '#321e21');
      if (reaction === 'nearMiss') pixel(36, 22, 2, 5, '#91c7d6');
      else pixel(11, 28, 3, 2, BLAZKOWICZ_SKIN.shadow);
    } else if (reaction === 'grenadeThrow' || reaction === 'stoneThrow') {
      pixel(15, 16, 7, 5, '#eee2cd'); pixel(26, 16, 7, 5, '#eee2cd');
      pixel(17, 17, 3, 4, irisBlue); pixel(28, 17, 3, 4, irisBlue);
      pixel(19, 30, 10, 5, '#2b2023'); pixel(22, 31, 5, 2, '#bc7e67');
    }
    if (variant === 1) {
      pixel(13, 14, 10, 2, '#30231f'); pixel(25, 15, 9, 1, '#51392e');
      pixel(17, 19, 3, 2, '#1f2833'); pixel(29, 18, 2, 3, '#1f2833');
      pixel(19, 33, 11, 2, reaction === 'kill' || reaction === 'secret' ? '#e8d0a9' : '#3a2024');
    } else if (variant === 2) {
      pixel(14, 12, 8, 2, '#30231f'); pixel(26, 14, 8, 2, '#30231f');
      pixel(16, 17, 7, 5, '#f0e2c6'); pixel(27, 17, 7, 5, '#f0e2c6');
      pixel(18, 18, 2, 4, pupil); pixel(29, 18, 2, 4, pupil);
      pixel(21, 30, 8, 5, '#321e21');
      if (progress < .38) { pixel(21, 32, 8, 1, '#e8d9bf'); }
    }
  }
  // Death is the terminal expression and wins over transient reactions. The
  // maximal damage overlay above remains visible, including for a fresh fatal hit.
  if (faceState === 'dead') {
    pixel(14, 18, 8, 3, '#68453b'); pixel(25, 18, 8, 3, '#68453b');
    pixel(16, 20, 5, 1, '#3a2927'); pixel(27, 20, 5, 1, '#3a2927');
    pixel(18, 30, 13, 4, '#211c23'); pixel(21, 31, 7, 2, '#744c48');
    pixel(20, 35, 9, 1, '#5e3b39');
  }

  // Final, coherent eye/brow pass. The earlier reaction layers provide the
  // pixel-art texture; this pass keeps both eyes anatomically aligned and
  // interpolates blinks/squints smoothly instead of stacking conflicting bars.
  const blinkCycle = ((time % 4.8) + 4.8) % 4.8;
  const blinkPulse = blinkCycle > 4.48 && blinkCycle < 4.72
    ? Math.sin(((blinkCycle - 4.48) / .24) * Math.PI) : 0;
  const eyeClose = faceState === 'dead' ? 1
    : faceState === 'critical' ? .34
      : hurt ? .46 : blinkPulse * .92;
  const eyeOpen = Math.max(.08, 1 - eyeClose);
  // Repaint a clean skin strip first so older reaction variants cannot leave
  // duplicated eyebrows or mismatched eye whites behind.
  pixel(13, 12, 22, 12, BLAZKOWICZ_SKIN.highlight);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const browY = faceState === 'dead' ? 17 : faceState === 'critical' ? 13.5 : faceState === 'hurt' ? 13 : 12.5;
  ctx.strokeStyle = faceState === 'dead' ? '#68453b' : '#51392e';
  ctx.lineWidth = faceState === 'dead' ? 2.2 : 1.8;
  ctx.beginPath(); ctx.moveTo(14.5, browY + (faceState === 'dead' ? 1 : 0));
  ctx.quadraticCurveTo(18.5, browY - (faceState === 'dead' ? 1 : 1.8), 22, browY + .2);
  ctx.moveTo(26, browY + .2); ctx.quadraticCurveTo(29.5, browY - (faceState === 'dead' ? 1 : 1.8), 33.5, browY + (faceState === 'dead' ? 1 : 0));
  ctx.stroke();
  if (faceState !== 'dead') {
    for (const eyeX of [18.5, 29.5]) {
      ctx.save(); ctx.translate(eyeX, 19.2); ctx.scale(1, eyeOpen); ctx.translate(-eyeX, -19.2);
      ctx.fillStyle = '#eee1c9'; ctx.beginPath(); ctx.ellipse(eyeX, 19.2, 3.65, 2.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = irisBlue; ctx.beginPath(); ctx.ellipse(eyeX + (gaze ? .7 : 0), 19.3, 1.55, 2.0, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pupil; ctx.beginPath(); ctx.ellipse(eyeX + (gaze ? .7 : 0), 19.3, .72, 1.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(eyeX - .65, 18.3, .7, .7);
      ctx.restore();
    }
  } else {
    ctx.strokeStyle = '#51392e'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(15, 19); ctx.quadraticCurveTo(18.5, 21, 22, 19);
    ctx.moveTo(26, 19); ctx.quadraticCurveTo(29.5, 21, 33, 19); ctx.stroke();
    pixel(12, 22, 4, 4, '#8e373a'); pixel(31, 23, 3, 4, '#96373d');
    pixel(19, 30, 12, 5, '#211c23'); pixel(21, 32, 7, 2, '#5e3b39');
  }
  ctx.restore();
  return true;
}

/** Detailed pixel-sized silhouettes; each slot reads as its actual weapon. */
export function drawRetroWeaponIcon(canvas, weaponName = '') {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return false;
  const w = canvas.width || 80, h = canvas.height || 42;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (w !== 80 || h !== 42) ctx.scale(w / 80, h / 42);
  const ink = '#111a20', dark = '#273238', steel = '#8f9b98', metal = '#a6b0ac', light = '#d6ded3';
  const mid = '#53615f', wood = '#79563b', brass = '#bd9a61', glow = '#8cecff';
  const rect = (x, y, rw, rh, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, rw, rh); };
  const stroke = (x1, y1, x2, y2, color = light, width = 1.4) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  const name = String(weaponName).toLowerCase();
  if (/panzer|faust|rocket/.test(name)) {
    // Panzerfaust: broad launcher tube, flared rear, shaped-charge nose and fins.
    rect(10, 14, 58, 14, ink); rect(14, 16, 50, 10, mid); rect(18, 15, 39, 2, steel);
    pathPanzer(ctx, ink); // small tapered cup/warhead on the nose
    stroke(64, 15, 64, 27, light, 1.4); rect(8, 13, 5, 16, dark);
    rect(16, 27, 8, 7, wood); rect(42, 27, 7, 6, wood);
    stroke(18, 29, 18, 34, brass, 1); stroke(44, 28, 44, 33, brass, 1);
    pathFill(ctx, [[28,14],[34,7],[43,8],[40,14]], wood);
    pathFill(ctx, [[28,28],[34,35],[43,34],[40,28]], wood);
    rect(29, 17, 27, 2, '#b4c0ac'); rect(30, 23, 24, 1, '#82918b');
  } else if (/rail/.test(name)) {
    // Rail cannon: long twin rails, raised capacitors, stock and energy emitter.
    rect(7, 17, 65, 8, ink); rect(11, 18, 57, 5, dark); rect(6, 19, 8, 3, steel);
    rect(18, 13, 38, 3, mid); rect(18, 11, 35, 2, steel); rect(20, 25, 9, 7, wood);
    rect(37, 25, 7, 6, dark); rect(13, 15, 49, 1, light); rect(59, 15, 11, 2, glow);
    rect(61, 18, 10, 5, '#367e99'); rect(68, 19, 5, 3, glow);
    for (let i=0;i<4;i++){ rect(24+i*8, 9, 3, 7, brass); rect(25+i*8, 8, 1, 9, light); }
    stroke(12, 26, 20, 33, steel, 1.2); rect(12, 31, 11, 3, wood);
  } else if (/tesla/.test(name)) {
    // Tesla gun: insulated grip, receiver and visible induction coils at the muzzle.
    rect(9, 16, 48, 12, ink); rect(13, 18, 41, 8, dark); rect(5, 19, 13, 6, mid);
    rect(22, 12, 29, 3, steel); rect(55, 17, 18, 10, ink); rect(59, 19, 13, 6, mid);
    rect(15, 28, 8, 9, dark); rect(16, 30, 6, 6, wood); rect(36, 28, 8, 8, dark);
    for (let i=0;i<5;i++){ rect(35+i*5, 16, 2, 12, brass); rect(36+i*5, 17, 1, 10, '#d7a06c'); }
    rect(68, 19, 6, 6, glow); rect(72, 20, 4, 4, '#f2ffff');
    stroke(61, 15, 65, 10, glow, 1.4); stroke(68, 15, 72, 11, glow, 1.4);
  } else if (/shotgun|breach/.test(name)) {
    // Double barrels, wooden stock, ribbed pump and trigger guard.
    rect(5, 14, 66, 4, ink); rect(5, 21, 66, 4, ink);
    rect(8, 15, 55, 2, steel); rect(8, 22, 55, 2, steel);
    rect(4, 13, 9, 13, dark); rect(14, 15, 10, 10, mid);
    rect(23, 18, 19, 5, dark); rect(17, 27, 20, 7, wood); rect(40, 26, 8, 5, dark);
    rect(3, 16, 4, 8, light); rect(69, 13, 4, 13, steel);
    stroke(36, 25, 40, 31, brass, 1.2); stroke(38, 31, 48, 31, steel, 1);
    for(let i=0;i<4;i++) rect(25+i*4, 19, 1, 4, steel);
  } else if (/mp-?43|assault/.test(name)) {
    // MP-43: sloped stock, stamped receiver, magazine and straight barrel.
    rect(3, 19, 72, 6, ink); rect(8, 20, 54, 4, mid); rect(3, 17, 19, 9, wood);
    rect(25, 13, 30, 5, steel); rect(30, 14, 21, 2, '#c0c8bf');
    rect(56, 17, 19, 3, metal); rect(63, 14, 10, 4, dark);
    rect(31, 25, 8, 11, dark); rect(33, 27, 4, 7, wood);
    rect(24, 16, 5, 4, brass); rect(26, 11, 2, 5, steel); stroke(12, 30, 28, 30, brass, 1);
  } else if (/mp40|smg|machine/.test(name)) {
    // MP40: folding stock, tubular receiver, barrel and straight stick magazine.
    rect(8, 16, 54, 10, ink); rect(13, 18, 43, 6, dark); rect(5, 18, 12, 5, wood);
    rect(55, 18, 17, 4, steel); rect(66, 17, 8, 6, dark); rect(71, 18, 4, 4, light);
    rect(20, 12, 28, 4, mid); rect(23, 10, 21, 2, steel);
    for(let i=0;i<5;i++) rect(23+i*4, 17, 2, 8, steel);
    rect(32, 26, 8, 12, dark); rect(34, 27, 4, 9, steel);
    rect(47, 26, 9, 8, wood); stroke(22, 29, 31, 29, brass, 1);
    rect(12, 13, 3, 5, steel); rect(47, 12, 3, 5, steel);
  } else {
    // Luger P08: toggle-knee receiver and sharply raked wooden pistol grip.
    rect(9, 19, 42, 5, ink); rect(12, 17, 35, 3, steel); rect(42, 18, 20, 4, dark);
    rect(15, 20, 18, 4, mid); rect(20, 13, 16, 5, dark);
    stroke(22, 16, 24, 9, light, 1.6); stroke(24, 9, 34, 9, light, 1.6); stroke(34, 9, 36, 16, light, 1.6);
    rect(23, 7, 3, 3, brass); rect(33, 7, 3, 3, brass);
    pathFill(ctx, [[20,23],[30,23],[36,38],[29,39],[18,27]], ink);
    pathFill(ctx, [[22,25],[28,25],[33,36],[29,37]], wood);
    stroke(24, 27, 31, 35, brass, 1); stroke(26, 28, 33, 36, brass, 1);
    stroke(27, 23, 38, 24, steel, 1.2); stroke(28, 24, 28, 31, light, 1);
    rect(58, 17, 7, 2, light); rect(60, 16, 2, 3, brass);
  }
  ctx.restore();
  return true;
}

function pathFill(ctx, points, color) {
  ctx.fillStyle = color; ctx.beginPath(); points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.closePath(); ctx.fill();
}
function pathPanzer(ctx, color) {
  pathFill(ctx, [[63,14],[72,17],[77,21],[72,25],[63,28]], color);
  pathFill(ctx, [[72,17],[78,21],[72,25]], '#c8b47e');
}

export function createWolfensteinHudController({ game, documentRef = globalThis.document,
  storage = null, windowRef = globalThis.window, getSignature = () => ({}) } = {}) {
  if (!game || !documentRef?.getElementById) throw new TypeError('Wolfenstein HUD requires game state and a document');
  const byId = id => documentRef.getElementById(id);
  const panel = byId('classicHud');
  const toggleButton = byId('hudModeToggle');
  const classicToggleButton = byId('retroHudModeToggle');
  const modernTopbar = byId('topbar');
  let persistence = storage;
  if (!persistence) { try { persistence = windowRef?.localStorage || null; } catch { persistence = null; } }
  let mode = 'classic';
  try { const saved = persistence?.getItem(HUD_MODE_KEY); if (saved === 'classic' || saved === 'field') mode = saved; } catch { /* storage can be disabled */ }

  const elements = {
    score: byId('retroScore'), kills: byId('retroKills'), armor: byId('retroArmor'),
    health: byId('retroHealth'), healthFill: byId('retroHealthFill'), ammo: byId('retroAmmo'),
    grenades: byId('retroGrenades'), clips: byId('retroClips'), noise: byId('retroNoise'),
    visibility: byId('retroVisibility'), noiseFill: byId('retroNoiseFill'), visibilityFill: byId('retroVisibilityFill'),
    weapon: byId('retroWeaponName'), distance: byId('retroDistance'),
    sprint: byId('retroSprint'), sprintFill: byId('retroSprintFill')
  };
  function applyMode() {
    const classic = mode === 'classic';
    documentRef.body?.classList?.toggle('classic-hud-active', classic);
    if (panel) panel.hidden = !classic;
    if (modernTopbar) modernTopbar.classList.toggle('field-hud-active', !classic);
    if (toggleButton) {
      toggleButton.textContent = classic ? 'HUD: WOLF 3D' : 'HUD: FIELD';
      toggleButton.setAttribute('aria-pressed', String(classic));
      toggleButton.title = 'Переключить интерфейс (F2)';
    }
    if (classicToggleButton) {
      classicToggleButton.textContent = classic ? 'FIELD' : 'WOLF 3D';
      classicToggleButton.setAttribute('aria-pressed', String(classic));
      classicToggleButton.title = classic ? 'Вернуться к полевому HUD' : 'Включить Wolfenstein 3D HUD';
    }
  }
  function update() {
    const player = game.player || {};
    const weapon = game.weapons?.[game.weaponIndex] || {};
    const maxHp = Math.max(1, Number(player.maxHp) || 1);
    const hp = Math.max(0, Math.min(maxHp, Number(player.hp) || 0));
    const health = Math.round(hp / maxHp * 100);
    const ammo = weapon.ammo === Infinity ? '∞' : Math.max(0, Math.floor(Number(weapon.ammo) || 0));
    const distance = Math.max(0, Math.floor(Number(game.distance) || 0));
    if (elements.score) elements.score.textContent = Math.floor(Math.max(0, game.score || 0)).toString().padStart(6, '0');
    if (elements.kills) elements.kills.textContent = Math.floor(Math.max(0, Number(game.runKills) || 0)).toString().padStart(3, '0');
    if (elements.armor) elements.armor.textContent = Math.floor(Math.max(0, player.armor || 0)).toString().padStart(2, '0');
    if (elements.health) elements.health.textContent = `${health}%`;
    if (elements.healthFill) elements.healthFill.style.width = `${health}%`;
    if (elements.ammo) elements.ammo.textContent = String(ammo);
    if (elements.clips) elements.clips.textContent = weapon.reloads === Infinity ? '∞' : String(Math.max(0, Math.floor(Number(weapon.reloads) || 0)));
    const signature = (typeof getSignature === 'function' ? getSignature() : {}) || {};
    const noise = Math.max(0, Math.min(100, Math.round(Number(signature.noiseLevel) || 0)));
    const visibility = Math.max(0, Math.min(100, Math.round(Number(signature.visibilityLevel) || 0)));
    if (elements.noise) elements.noise.textContent = `${noise}%`;
    if (elements.visibility) elements.visibility.textContent = `${visibility}%`;
    if (elements.noiseFill) elements.noiseFill.style.width = `${noise}%`;
    if (elements.visibilityFill) elements.visibilityFill.style.width = `${visibility}%`;
    if (elements.grenades) elements.grenades.textContent = `${Math.max(0, player.grenades || 0)}/2`;
    if (elements.weapon) elements.weapon.textContent = String(weapon.name || 'LUGER P08').toUpperCase();
    if (elements.distance) elements.distance.textContent = `${distance.toString().padStart(4, '0')} M`; 
    const sprint = Number.isFinite(Number(player.sprintEnergy)) ? Math.max(0, Math.min(1, Number(player.sprintEnergy))) : 1;
    const sprintPercent = Math.round(sprint * 100);
    if (elements.sprint) elements.sprint.textContent = player.exhausted > 0 ? 'REST' : `${sprintPercent}%`;
    if (elements.sprintFill) elements.sprintFill.style.width = `${sprintPercent}%`;
    const portrait = byId('classicHudFace');
    const reactionTimer = Math.max(0, Number(player.portraitReactionTimer) || 0);
    const reaction = reactionTimer > 0 ? (player.portraitReaction || '') : '';
    const reactionDuration = Math.max(.001, Number(player.portraitReactionDuration) || reactionTimer || .001);
    drawRetroBlazkowiczFace(portrait, { health, time: Number(game.gameClock) || 0,
      hurt: (Number(game.flash) || 0) > .12, newWeapon: (Number(player.weaponPickupGlareTimer) || 0) > 0,
      reaction, reactionVariant: player.portraitReactionVariant,
      reactionProgress: Math.max(0, Math.min(1, 1 - reactionTimer / reactionDuration)),
      dead: hp <= 0 || player.alive === false || !!player.deathPose || !!game.deathSequence });
    drawRetroWeaponIcon(byId('classicWeaponIcon'), weapon.name || 'Luger P08');
    if (panel) { panel.dataset.health = health <= 25 ? 'critical' : health <= 50 ? 'low' : 'normal';
      panel.dataset.noise = noise >= 70 ? 'high' : noise >= 35 ? 'medium' : 'low';
      panel.dataset.visibility = visibility >= 70 ? 'high' : visibility >= 35 ? 'medium' : 'low'; }
  }
  function setMode(nextMode) {
    if (!['classic', 'field'].includes(nextMode)) throw new RangeError(`Unknown HUD mode: ${nextMode}`);
    mode = nextMode;
    try { persistence?.setItem(HUD_MODE_KEY, mode); } catch { /* storage can be disabled */ }
    applyMode(); update();
    return mode;
  }
  function toggle() { return setMode(mode === 'classic' ? 'field' : 'classic'); }
  const onKeyDown = event => {
    if (event.code !== 'F2' || event.repeat) return;
    event.preventDefault?.();
    toggle();
  };
  const onClick = () => toggle();
  windowRef?.addEventListener?.('keydown', onKeyDown);
  toggleButton?.addEventListener?.('click', onClick);
  classicToggleButton?.addEventListener?.('click', onClick);
  applyMode(); update();
  return Object.freeze({ update, toggle, setMode, get mode() { return mode; },
    dispose() { windowRef?.removeEventListener?.('keydown', onKeyDown); toggleButton?.removeEventListener?.('click', onClick); classicToggleButton?.removeEventListener?.('click', onClick); } });
}

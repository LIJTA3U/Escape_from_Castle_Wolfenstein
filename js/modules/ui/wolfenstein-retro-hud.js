import { BLAZKOWICZ_HAIR } from '../player/player-visual-palette.js';

const HUD_MODE_KEY = 'escape-from-castle-wolfenstein.hud-mode.v1';


/** Pixel-art BJ portrait with live health expression and periodic blinking. */
export function drawRetroBlazkowiczFace(canvas, { health = 100, time = 0, hurt = false, newWeapon = false, portraitImage = null, reaction = '' } = {}) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return false;
  const w = canvas.width || 48, h = canvas.height || 48;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#09154b'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#152c82'; ctx.fillRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#3653b3'; ctx.fillRect(3, 3, w - 6, 2);
  ctx.fillStyle = '#07103a'; ctx.fillRect(3, h - 5, w - 6, 2);

  // The head crop comes from the user's supplied Blazkowicz sprite sheet, so
  // the HUD portrait shares his actual hair, profile, nose and jaw rather than
  // using a generic hand-built face. Health/reaction pixels are layered below.
  const portraitReady = portraitImage && portraitImage.complete !== false &&
    (portraitImage.naturalWidth || portraitImage.width || 0) > 0 && typeof ctx.drawImage === 'function';
  if (portraitReady) {
    ctx.imageSmoothingEnabled = false;
    // Idle frame 0 supplies the same profile without a baked rifle crossing the jaw (33x44 at 48,2).
    // Draw it directly from the 42-frame player atlas; Canvas remains responsible
    // for the HUD scaling, blink/reaction overlay and health-dependent injuries.
    ctx.drawImage(portraitImage, 48, 2, 33, 44, 0, 0, w, h);
    const px = (x, y, pw, ph, color) => { ctx.fillStyle = color; ctx.fillRect(x * w / 64, y * h / 64, pw * w / 64, ph * h / 64); };
    // Wolfenstein-style progressive damage is painted on the same player's
    // profile: first a cheek cut, then temple bruising and finally broad blood
    // marks along the cheek/jaw. The eye and nose are never repainted.
    if (health <= 80 && health > 0) {
      px(43, 33, 2, 2, '#9e4540'); px(45, 35, 2, 3, '#743037');
      px(35, 42, 2, 2, '#8d4a3e');
    }
    if (health <= 60 && health > 0) {
      px(39, 34, 4, 3, '#a74642'); px(43, 37, 4, 3, '#7c3036');
      px(47, 40, 2, 3, '#5e2831'); px(32, 45, 4, 2, '#734238');
    }
    if (health <= 40 && health > 0) {
      px(45, 32, 4, 3, '#9b383b'); px(48, 35, 3, 5, '#702a31');
      px(33, 43, 5, 3, '#9c3d3d'); px(37, 46, 3, 4, '#672630');
      px(43, 46, 5, 2, '#5d3030');
    }
    if (health <= 20 && health > 0) {
      px(31, 40, 5, 5, '#71313a'); px(34, 45, 4, 6, '#96373d');
      px(39, 49, 4, 4, '#672630'); px(48, 38, 5, 5, '#71313a');
      px(51, 43, 4, 6, '#96373d'); px(43, 48, 6, 3, '#4e282b');
    }
    if (health <= 0) {
      px(33, 34, 17, 7, '#4b252a'); px(38, 42, 13, 8, '#672630');
      px(44, 49, 8, 4, '#3c2226');
    }
    // Canvas-painted injuries become progressively larger and more legible as
    // health falls. They stay on the cheek/temple/jaw, away from the visible eye.
    const woundLine = (points, color, width) => {
      ctx.save(); ctx.scale(w / 64, h / 64); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#351f25'; ctx.lineWidth = width + 1.5;
      ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
      ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
      ctx.stroke(); ctx.restore();
    };
    if (health <= 80 && health > 0) {
      woundLine([[43, 32], [46, 35], [48, 39]], '#b84b48', 1.7);
    }
    if (health <= 60 && health > 0) {
      ctx.save(); ctx.scale(w / 64, h / 64);
      ctx.fillStyle = 'rgba(83,38,47,.68)'; ctx.beginPath(); ctx.ellipse(46, 37, 4.3, 3.2, -.25, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      woundLine([[42, 36], [45, 39], [50, 42]], '#c1544d', 2.2);
    }
    if (health <= 40 && health > 0) {
      woundLine([[48, 37], [50, 42], [52, 47]], '#b63840', 2.8);
      woundLine([[40, 43], [44, 46], [46, 50]], '#87333a', 2.1);
      px(47, 42, 3, 5, '#a5363d'); px(50, 46, 2, 4, '#6d2933');
    }
    if (health <= 20 && health > 0) {
      ctx.save(); ctx.scale(w / 64, h / 64);
      ctx.fillStyle = 'rgba(65,29,39,.82)'; ctx.beginPath(); ctx.ellipse(49, 43, 6.3, 4.8, .45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      woundLine([[39, 35], [44, 39], [49, 44], [53, 49]], '#c13d43', 3.2);
      woundLine([[44, 48], [48, 52], [51, 54]], '#752833', 2.6);
    }
    if (reaction === 'radio' || reaction === 'tesla' || reaction === 'grenade') {
      // Small status glints communicate reactions without changing anatomy.
      if (reaction === 'tesla') { px(52, 27, 2, 2, '#8cecff'); px(55, 25, 1, 2, '#d6ffff'); }
      if (reaction === 'grenade') { px(45, 39, 3, 1, '#e8d9bf'); }
    }
    return true;
  }

  const low = health <= 30;
  const faceState = health <= 0 ? 'dead' : health <= 20 ? 'critical' : health <= 40 ? 'severe' : health <= 60 ? 'hurt' : health <= 80 ? 'tense' : 'normal';
  const phase = ((time % 5.4) + 5.4) % 5.4;
  // One very short natural blink; the resting face stays visibly open.
  const blink = faceState !== 'critical' && faceState !== 'dead' && phase > 5.29 && phase < 5.37;
  const painBlink = faceState === 'dead';
  const gaze = Math.sin(time * .82) > .72 ? 1 : 0;
  const pixel = (x, y, pw, ph, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, pw, ph); };

  // Short dark-blond/light-brown crop, using the exact same palette as the in-world sprite.
  pixel(11, 6, 26, 7, BLAZKOWICZ_HAIR.base);
  pixel(13, 4, 22, 4, BLAZKOWICZ_HAIR.mid);
  pixel(16, 3, 17, 3, BLAZKOWICZ_HAIR.highlight);
  pixel(9, 9, 5, 6, BLAZKOWICZ_HAIR.mid);
  pixel(32, 8, 6, 7, BLAZKOWICZ_HAIR.base);
  pixel(12, 10, 24, 25, '#b77f60');
  pixel(14, 11, 20, 25, '#d6a17b');
  pixel(12, 16, 3, 14, '#a56f56');
  pixel(33, 16, 3, 14, '#a56f56');
  pixel(15, 31, 18, 6, '#9a624e');
  pixel(17, 35, 14, 3, '#805044');
  // Ears and neck.
  pixel(8, 19, 5, 9, '#b77f60'); pixel(35, 19, 5, 9, '#b77f60');
  pixel(9, 21, 2, 5, '#d6a17b'); pixel(37, 21, 2, 5, '#d6a17b');
  pixel(18, 37, 12, 7, '#b77f60');
  pixel(15, 43, 18, 2, '#4d5148');
  // Heavy brows, blue eyes, square nose and mouth. Eyes close briefly while idle.
  pixel(14, 13, 8, 1, low ? '#3d302b' : '#51392e');
  pixel(25, 13, 8, 1, low ? '#3d302b' : '#51392e');
  const pickupGrin = !!newWeapon && !painBlink;
  if (reaction === 'radio' || reaction === 'tesla' || reaction === 'grenade') {
    pixel(15, 17, 7, 4, '#e8d9bf'); pixel(26, 17, 7, 4, '#e8d9bf');
    pixel(18, 17, 2, 4, '#20232a'); pixel(29, 17, 2, 4, '#20232a');
    pixel(18, 31, 13, 4, '#402327');
    if (reaction === 'grenade') { pixel(20, 31, 9, 2, '#f1ddbd'); pixel(31, 18, 2, 2, '#c58a43'); }
    if (reaction === 'tesla') { pixel(34, 25, 3, 3, '#8cecff'); pixel(37, 21, 2, 3, '#d6ffff'); pixel(20, 30, 8, 5, '#402327'); }
    if (reaction === 'radio') { pixel(22, 30, 7, 5, '#402327'); pixel(24, 31, 3, 2, '#f0d9b8'); }
  } else if (pickupGrin) {
    // Reaction only: keep the original portrait art, but make a weapon pickup
    // read as a brief predatory grin rather than only an eye colour change.
    pixel(14, 15, 9, 3, '#30231f'); pixel(25, 15, 9, 3, '#30231f');
    pixel(15, 18, 7, 3, '#e7d4b1'); pixel(26, 18, 7, 3, '#e7d4b1');
    pixel(17, 18, 3, 3, '#c77a32'); pixel(28, 18, 3, 3, '#c77a32');
    pixel(18, 18, 2, 3, '#20232a'); pixel(29, 18, 2, 3, '#20232a');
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
    pixel(17 + gaze, 17, 3, 5, '#4f86ae'); pixel(28 + gaze, 17, 3, 5, '#4f86ae');
    pixel(18 + gaze, 18, 2, 4, '#1f2833'); pixel(29 + gaze, 18, 2, 4, '#1f2833');
  }
  pixel(23, 21, 3, 8, '#a86d53'); pixel(22, 27, 5, 2, '#d39a76');
  pixel(19, 31, 10, 2, low ? '#542f31' : '#75473d');
  pixel(21, 34, 7, 1, '#e0b08b');
  // Fine stubble only; the portrait has no facial scars or permanent marks.
  for (const [x, y] of [[15,29],[18,33],[20,35],[27,35],[30,33],[32,29],[17,32],[29,31]]) pixel(x, y, 1, 1, '#6c4a3e');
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
    pixel(17, 18, 3, 3, '#4f86ae'); pixel(28, 18, 3, 3, '#4f86ae');
    pixel(18, 19, 2, 2, '#1f2833'); pixel(29, 19, 2, 2, '#1f2833');
    pixel(18, 29, 13, 4, '#4b2d2e'); pixel(21, 33, 7, 2, '#c87965');
    pixel(13, 25, 3, 2, '#a56f56'); pixel(32, 25, 3, 2, '#a56f56');
  } else if (faceState === 'critical') {
    // Critical health leaves both eyes open; pain is carried by blood and mouth.
    pixel(15, 17, 7, 4, '#e8d9bf'); pixel(26, 17, 7, 4, '#e8d9bf');
    pixel(17, 17, 3, 4, '#4f86ae'); pixel(28, 17, 3, 4, '#4f86ae');
    pixel(18, 18, 2, 3, '#1f2833'); pixel(29, 18, 2, 3, '#1f2833');
    pixel(18, 29, 13, 5, '#251e25'); pixel(21, 30, 7, 3, '#a45b54');
    pixel(15, 25, 4, 2, '#9d6f59'); pixel(28, 25, 4, 2, '#9d6f59');
  } else if (faceState === 'dead') {
    pixel(13, 18, 9, 3, '#68453b'); pixel(25, 18, 9, 3, '#68453b');
    pixel(18, 30, 13, 4, '#211c23'); pixel(21, 31, 7, 2, '#744c48');
  }
  // Fresh, health-scaled combat wounds (not permanent scars). Their size and
  // density rise as health falls, echoing the readable Doom status-face states.
  if (health <= 80 && health > 0) {
    pixel(12, 24, 3, 3, '#a84e48'); pixel(13, 27, 2, 2, '#85373a');
  }
  if (health <= 60 && health > 0) {
    pixel(10, 24, 4, 4, '#9d4541'); pixel(12, 28, 3, 3, '#7d3036');
    pixel(13, 31, 2, 3, '#692c34'); pixel(14, 23, 2, 2, '#c16a59');
  }
  if (health <= 40 && health > 0) {
    pixel(31, 22, 4, 4, '#b44340'); pixel(33, 26, 3, 5, '#853036');
    pixel(32, 31, 2, 3, '#692b34'); pixel(9, 23, 4, 5, '#8e373a');
    pixel(12, 27, 3, 5, '#a34743'); pixel(15, 31, 2, 3, '#702b33');
    pixel(22, 27, 3, 3, '#a84440');
  }
  if (health <= 20 && health > 0) {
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
    pixel(17, 18, 3, 3, '#c77a32'); pixel(28, 18, 3, 3, '#c77a32');
    pixel(18, 18, 2, 3, '#20232a'); pixel(29, 18, 2, 3, '#20232a');
    pixel(17, 30, 3, 2, '#7b4538'); pixel(30, 30, 3, 2, '#7b4538');
    pixel(18, 31, 12, 4, '#4b2929');
    pixel(20, 31, 8, 2, '#f1ddbd'); pixel(21, 33, 7, 1, '#e8d0a9');
    pixel(19, 35, 10, 1, '#6d4038');
  }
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
    for (let i=0;i<5;i++){ ctx.strokeStyle=brass; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(37+i*5, 22, 2, 8, 0, 0, Math.PI*2); ctx.stroke(); }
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
  } else if (/storm|rifle/.test(name)) {
    // Storm Rifle: stock, long barrel, upper receiver and sights.
    rect(3, 19, 72, 6, ink); rect(8, 20, 54, 4, mid); rect(3, 17, 19, 9, wood);
    rect(25, 13, 30, 5, steel); rect(30, 14, 21, 2, '#c0c8bf');
    rect(56, 17, 19, 3, metal); rect(63, 14, 10, 4, dark);
    rect(31, 25, 8, 11, dark); rect(33, 27, 4, 7, wood);
    rect(24, 16, 5, 4, brass); rect(26, 11, 2, 5, steel); stroke(12, 30, 28, 30, brass, 1);
  } else if (/smg|trench|machine/.test(name)) {
    // Trench SMG: compact receiver, vented barrel jacket, vertical magazine and stock.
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
  let portraitImage = null;
  try {
    if (typeof documentRef.createElement === 'function') {
      portraitImage = documentRef.createElement('img');
      portraitImage.decoding = 'async';
      portraitImage.src = new URL('../../../assets/sprites/blazkowicz/blazkowicz-full-atlas.png', import.meta.url).href;
    }
  } catch { portraitImage = null; }
  let persistence = storage;
  if (!persistence) { try { persistence = windowRef?.localStorage || null; } catch { persistence = null; } }
  let mode = 'classic';
  try { const saved = persistence?.getItem(HUD_MODE_KEY); if (saved === 'classic' || saved === 'field') mode = saved; } catch { /* storage can be disabled */ }

  const elements = {
    score: byId('retroScore'), armor: byId('retroArmor'),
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
    const reaction = (Number(player.portraitReactionTimer) || 0) > 0 ? (player.portraitReaction || '') : '';
    drawRetroBlazkowiczFace(portrait, { health, time: Number(game.gameClock) || 0,
      hurt: (Number(game.flash) || 0) > .12, newWeapon: (Number(player.weaponPickupGlareTimer) || 0) > 0,
      portraitImage, reaction });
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

import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { createWeaponRenderer } from '../js/modules/weapon-renderer.js';

// This is an offline asset-generation script. It calls the same vector model
// as Canvas mode, then writes its pixels to a transparent PNG atlas. The game
// itself only loads and draws the PNG; no Canvas-to-image work happens at run time.
const require = createRequire(import.meta.url);
let Canvas;
try {
  ({ Canvas } = require('skia-canvas'));
} catch {
  // The execution sandbox may expose a shared installation outside the
  // project. A normal developer install should use the local dev dependency.
  try {
    ({ Canvas } = createRequire('/opt/nvm/versions/node/v22.16.0/lib/node_modules/skia-canvas/package.json')('skia-canvas'));
  } catch {
    throw new Error('Weapon atlas generation requires skia-canvas. Run `npm install --save-dev skia-canvas` first.');
  }
}
const CELL_W = 192;
const CELL_H = 96;
const COLUMNS = 5;
const ROWS = 7;
const canvas = new Canvas(CELL_W * COLUMNS, CELL_H * ROWS);
const ctx = canvas.getContext('2d');
ctx.clearRect(0, 0, canvas.width, canvas.height);
const weapons = Array.from({ length: ROWS }, (_, index) => ({
  ammo: index === 4 ? 1 : 24,
  suppressed: false
}));
const player = { facing: 1, weaponThrown: false, fireAnim: 0, reloadAnim: 0,
  reloadTarget: -1, panzerLoadTimer: 0, crouch: false };
const game = { player, weapons, weaponIndex: 0, enemies: [], covers: [], obstacles: [], pickups: [],
  bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
  buildings: [], unlocked: Array(ROWS).fill(true), gameClock: 0, distance: 0, score: 0,
  worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0,
  flash: 0, shake: 0, notice: '', state: 'playing', mouseAim: 0, mouseAimActive: false };
// No DOM image is provided, so the renderer deliberately takes its original
// drawHeldWeaponVector fallback. The output is therefore a pixel capture of
// the existing Canvas models, not newly invented replacement weapon art.
const renderer = createWeaponRenderer({ ctx, game, documentRef: null, playerX: 210, ground: 590, getAimAngle: () => 0 });
const states = [
  { name: 'idle', pose: { x: 0, y: 0, angle: 0 }, aim: 0 },
  { name: 'aim', pose: { x: 0, y: -1, angle: -0.035 }, aim: -0.045 },
  { name: 'fire', pose: { x: -4, y: -1, angle: -0.075 }, aim: 0 },
  { name: 'reload', pose: { x: -2, y: 3, angle: 0.13 }, aim: 0 },
  { name: 'empty', pose: { x: 0, y: 0, angle: 0 }, aim: 0 }
];
for (let row = 0; row < ROWS; row += 1) {
  game.weaponIndex = row;
  for (let column = 0; column < COLUMNS; column += 1) {
    const state = states[column];
    const isEmptyPanzer = row === 4 && column === 4;
    const isOtherEmptyCell = column === 4 && row !== 4;
    weapons[row].ammo = row === 4 ? (isEmptyPanzer ? 0 : 1) : 24;
    player.weaponThrown = false;
    player.fireAnim = column === 2 ? 0.18 : 0;
    player.reloadAnim = column === 3 && row !== 4 ? 0.82 : 0;
    player.reloadTarget = row;
    player.panzerLoadTimer = column === 3 && row === 4 ? 0.23 : 0;
    const selected = isOtherEmptyCell ? states[0] : state;
    renderer.beginFrame();
    ctx.save();
    ctx.translate(column * CELL_W, row * CELL_H);
    // Canvas model pivot is x+39,y-50. (57,98) places it at cell centre (96,48).
    renderer.drawHeldWeapon(57, 98, 0, {
      weaponIndex: row, spriteArms: true, spriteAnchor: 'canvas', spriteSnapshot: true,
      spritePose: selected.pose, aimAngle: selected.aim,
      panzerLoadProgress: column === 3 && row === 4 ? 0.5 : 1
    });
    ctx.restore();
    renderer.endFrame();
  }
}
const png = await canvas.toBuffer('png');
await writeFile(new URL('../assets/sprites/weapons/weapons-atlas.png', import.meta.url), png);
console.log(`Generated ${COLUMNS}x${ROWS} Canvas-derived transparent atlas (${png.length} bytes).`);

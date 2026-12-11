import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createBuildingRenderer } from '../js/modules/world/building-renderer.js';

const portraitPath = fileURLToPath(new URL('../assets/sprites/portraits/wilhelm-strasse-tno-pixel.png', import.meta.url));

test('Totenkopf rocket-command building renders a dedicated vertical shaft and in-shaft V2', () => {
  const labels = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient,
    fillText: text => labels.push(String(text)), measureText: () => ({ width: 0 }), imageSmoothingEnabled: false }, {
    get(target, key) { return key in target ? target[key] : noop; },
    set(target, key, value) { target[key] = value; return true; }
  });
  const game = { player: { x: 0, y: 590, w: 42, h: 70 }, enemies: [], covers: [], obstacles: [], pickups: [],
    bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [],
    buildings: [], unlocked: [], weapons: [], weaponIndex: 0, gameClock: 1, distance: 0, score: 0,
    worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0,
    flash: 0, shake: 0, notice: '', state: 'playing', mouseAim: null, mouseAimActive: false };
  const building = { id: 2, x: 100, w: 1040, top: 270, buildingType: 4, storyFacilityId: 'totenkopf',
    storyRole: 'rocket-command', storyLabel: 'RAKETENLEITSTELLE', floorYs: [590, 430], doors: [], rooms: [],
    stairLinks: [], decor: [], storyRocketSilo: { id: 'totenkopf-v2-launch-shaft', centerX: 687,
      left: 571, width: 232, topY: 158, bottomY: 572, rocketDestroyed: false } };
  game.buildings.push(building);
  const renderer = createBuildingRenderer({ ctx, game, width: 1280, height: 720, ground: 590, documentRef: null });
  renderer.drawBuilding(building);
  assert.ok(labels.includes('TOTENKOPF · V2 LAUNCH HALL'));
  assert.ok(labels.includes('VERTICAL LAUNCH SHAFT / SERVICE GANTRY'));
  assert.equal(labels.filter(label => label === 'V2').length, 1, 'missile body is inside the shaft');
  labels.length = 0;
  building.storyRocketSilo.rocketDestroyed = true;
  renderer.drawBuilding(building);
  assert.equal(labels.filter(label => label === 'V2').length, 0, 'destroyed missile does not reappear after renderer refresh');
});

test('Wilhelm Strasse portrait is present as a transparent RGBA PNG asset', () => {
  assert.equal(existsSync(portraitPath), true);
  const data = readFileSync(portraitPath);
  assert.deepEqual([...data.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(data.readUInt32BE(16), 256);
  assert.equal(data.readUInt32BE(20), 256);
  assert.equal(data[25], 6, 'PNG colour type 6 provides RGBA alpha channel');
});

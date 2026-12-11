import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingRenderer } from '../js/modules/world/building-renderer.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';

function recordingContext() {
  const labels = [];
  const calls = [];
  const gradients = () => ({ addColorStop() {} });
  const context = new Proxy({
    createLinearGradient: gradients, createRadialGradient: gradients,
    measureText: text => ({ width: String(text).length * 5 }),
    fillText: text => labels.push(String(text)),
    fillRect: (...args) => calls.push(['fillRect', ...args]),
    strokeRect: (...args) => calls.push(['strokeRect', ...args]),
    beginPath: () => calls.push(['beginPath']),
    stroke: () => calls.push(['stroke']),
    fill: () => calls.push(['fill']),
    save() {}, restore() {},
    drawImage() {},
    setTransform() {}, clearRect() {}, translate() {}, scale() {}, rotate() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    arc() {}, ellipse() {}, closePath() {}
  }, {
    get(target, key) { return key in target ? target[key] : () => {}; },
    set(target, key, value) { target[key] = value; return true; }
  });
  return { context, labels, calls };
}

const roles = [
  { role: 'industrial-approach', type: 1, title: 'TOTENKOPF · AUSSENWACHE', unique: 'NORTH GATE / ARMOURED SECURITY BLOCK' },
  { role: 'rocket-command', type: 4, title: 'TOTENKOPF · V2 LAUNCH HALL', unique: 'VERTICAL LAUNCH SHAFT / SERVICE GANTRY' },
  { role: 'tesla-laboratory', type: 8, title: 'TOTENKOPF · HOCHSPANNUNG', unique: 'TESLA TEST HALL / INSULATED COIL CHAMBER' },
  { role: 'radio-bunker', type: 5, title: 'TOTENKOPF · FUNKZENTRALE', unique: 'LONG RANGE RADIO / REINFORCED COMMAND BUNKER' }
];

test('all four Totenkopf authored facilities use complete bespoke shells, not generic archetype shells', () => {
  for (const [index, item] of roles.entries()) {
    const { context, labels, calls } = recordingContext();
    const game = { player: { x: 0, y: 590, w: 42, h: 72 }, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [], hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [], weaponIndex: 0, gameClock: 1, distance: 6000, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing', mouseAim: null, mouseAimActive: false };
    const building = createBuildingBlueprint(index + 1, 120, item.type, 590, () => .99);
    Object.assign(building, { storyFacilityId: 'totenkopf', storyRole: item.role, storyLabel: item.role.toUpperCase() });
    game.buildings.push(building);
    const renderer = createBuildingRenderer({ ctx: context, game, width: 1280, height: 720, ground: 590, documentRef: null });
    renderer.drawBuilding(building);
    assert.ok(labels.includes(item.title), `${item.role} must draw its own architectural identity`);
    assert.ok(labels.includes(item.unique), `${item.role} must draw its own distinguishing subtitle`);
    assert.ok(calls.length > 10, `${item.role} must render a complete architectural shell`);
    assert.ok(building.doors.every(door => Number.isFinite(door.x) && Number.isFinite(door.floor)), 'the original traversable door blueprint is retained');
  }
});

test('Totenkopf facility rendering dispatches before generic building archetype drawing', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  const dispatch = source.indexOf("if(b.storyFacilityId==='totenkopf'){drawTotenkopfFacilityBuilding(b);return;}");
  const generic = source.indexOf('if(b.singleStorey){', dispatch);
  assert.ok(dispatch >= 0 && generic > dispatch);
  assert.match(source, /function drawTotenkopfIndustrialGatehouse/);
  assert.match(source, /function drawTotenkopfRocketCommandHall/);
  assert.match(source, /function drawTotenkopfTeslaTestHall/);
  assert.match(source, /function drawTotenkopfRadioBunker/);
  assert.doesNotMatch(source.slice(source.indexOf('function drawBuildingUncached'), source.indexOf('function drawBrokenExteriorOpenings')), /drawTotenkopfFacilitySignature\(b\)/);
});

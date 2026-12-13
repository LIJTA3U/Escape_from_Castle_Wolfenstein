import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { drawCombatKnife } from '../js/modules/combat/knife-renderer.js';
import { drawRetroBlazkowiczFace } from '../js/modules/ui/wolfenstein-retro-hud.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { advanceEnemyBuildingNavigation } from '../js/modules/enemies/enemy-navigation.js';

const quiet = () => {};

function makeCanvasSpy(width = 48, height = 48) {
  const fills = [];
  const calls = [];
  const values = { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key in values) return values[key];
      if (key === 'fillRect') return (x, y, w, h) => fills.push({ color: values.fillStyle, x, y, w, h });
      if (key === 'save' || key === 'restore' || key === 'translate' || key === 'scale' || key === 'rotate') {
        return (...args) => calls.push({ method: key, args });
      }
      return (...args) => calls.push({ method: key, args });
    },
    set(_target, key, value) { values[key] = value; return true; }
  });
  return { canvas: { width, height, getContext: () => ctx }, ctx, fills, calls };
}

test('player and SS knife fighters use the same shared knife renderer and no legacy SS gun silhouette', async () => {
  const player = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const humanoid = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(player, /import \{ drawCombatKnife \} from '\.\.\/combat\/knife-renderer\.js'/);
  assert.match(humanoid, /import \{ drawCombatKnife \} from '(?:\.\.\/){1,2}combat\/knife-renderer\.js'/);
  assert.match(player, /drawCombatKnife\(ctx,/);
  assert.match(humanoid, /drawCombatKnife\(ctx,\{x:x\+44\.5,y:y-69/);
  assert.doesNotMatch(humanoid, /ctx\.fillRect\(x\+9,y-75,49,6\)/);

  const spy = makeCanvasSpy();
  assert.equal(drawCombatKnife(spy.ctx, { x: 12, y: 30 }), true);
  assert.ok(spy.calls.some(call => call.method === 'translate' && call.args[0] === 12 && call.args[1] === 30));
  assert.ok(spy.calls.some(call => call.method === 'lineTo' && call.args[1] === -34), 'blade tip geometry is drawn');
});

test('weapon pickup keeps the predatory grin active for the full 3.5-second timer', async () => {
  const pickup = await readFile(new URL('../js/modules/world/pickup-system.js', import.meta.url), 'utf8');
  const hud = await readFile(new URL('../js/modules/ui/wolfenstein-retro-hud.js', import.meta.url), 'utf8');
  assert.match(pickup, /player\.weaponPickupGlareTimer\s*=\s*3\.5/);
  assert.match(hud, /newWeapon:\s*\(Number\(player\.weaponPickupGlareTimer\)\s*\|\|\s*0\)\s*>\s*0/);
  assert.match(hud, /const pickupGrin = !!newWeapon && !painBlink/);
  assert.match(hud, /if \(pickupGrin\) \{[\s\S]*?pixel\(18, 31, 12, 4, '#4b2929'\)/);
});

test('Blazkowicz portrait rests with open eyes at normal and moderately damaged health', () => {
  for (const health of [100, 80, 60, 40]) {
    const spy = makeCanvasSpy();
    drawRetroBlazkowiczFace(spy.canvas, { health, time: 1.2, hurt: false, newWeapon: false });
    const expectedHeight = health <= 40 ? 3 : 5;
    assert.ok(spy.fills.some(fill => fill.color === '#e8d9bf' && fill.y === (health <= 40 ? 18 : 17) && fill.h === expectedHeight),
      `health ${health} should retain visible eye whites`);
  }
  const spy = makeCanvasSpy();
  drawRetroBlazkowiczFace(spy.canvas, { health: 100, time: 1.2, hurt: false });
  assert.ok(spy.fills.some(fill => fill.color === '#4f86ae' && fill.h === 5), 'blue irises stay fully visible at rest');
});

test('SS faces receive restrained cheek, eye and jaw details without altering body scale', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /Faces deliberately differ by unit family/);
  assert.match(source, /ctx\.fillStyle='#e4d6c5'/);
  assert.match(source, /ctx\.fillStyle='#263039'/);
  assert.match(source, /Firm eyebrows and clear eyes sit below the raised cap visor/);
  assert.match(source, /ctx\.ellipse\(x\+38,y-138,23,3\.2/);
  assert.match(source, /ctx\.scale\(ss\?\.8316:\.74844,\.6666\)/);
});

test('Grenadier launcher arm includes a connected piston actuator, rails, pivots and feed details', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  assert.match(source, /Exposed elbow actuator bridges the organic upper arm to the mechanical forearm/);
  assert.match(source, /ctx\.lineTo\(x\+72,y-58\)/);
  assert.match(source, /Exposed Winter-Soldier-style prosthetic rails run under the integrated cannon/);
  assert.match(source, /Articulated knuckle collars, recessed bolts and a ribbed cable/);
  assert.match(source, /Cannon feed block and heat-sink ribs/);
});

test('committed enemy stair traversal continues even when a firing-position hold is requested', () => {
  const building = createBuildingBlueprint('r3-stair-commit', 220, 0, 590, () => .99);
  const link = building.stairLinks[0];
  const enemy = {
    type: 0, x: building.x + link.fromX - 31, y: building.floorYs[link.fromFloor],
    floorY: building.floorYs[link.fromFloor], w: 62, h: 91, floorIndex: link.fromFloor,
    buildingId: building.id, alerted: true,
    buildingNavTransition: { fromX: link.fromX, toX: link.toX,
      fromY: building.floorYs[link.fromFloor], toY: building.floorYs[link.toFloor],
      fromFloor: link.fromFloor, toFloor: link.toFloor, time: .35, duration: .92 }
  };
  const previousTime = enemy.buildingNavTransition.time;
  advanceEnemyBuildingNavigation(enemy, { dt: .12,
    player: { x: building.x + 450, y: building.floorYs[1], w: 42, floorIndex: 1 },
    buildings: [building], ground: 590, holdFirePosition: true });
  assert.ok(enemy.buildingNavTransition.time > previousTime, 'stair timer cannot freeze behind LOS/hold-fire lock');
  assert.ok(enemy.floorY < enemy.buildingNavTransition.fromY && enemy.floorY > enemy.buildingNavTransition.toY,
    'enemy remains between floors while using the visible stair interpolation');
});

test('enemy update suppresses attacks on the same tick a stair transition begins', async () => {
  const source = await readFile(new URL('../js/modules/enemies/enemy-update-system.js', import.meta.url), 'utf8');
  const navCall = source.lastIndexOf('aiSystem.updateBuildingNavigation(enemy, {');
  const transitionGate = source.indexOf('if (enemy.buildingNavTransition)', navCall);
  const attackCall = source.indexOf('runAttack(', navCall);
  assert.ok(navCall >= 0 && transitionGate > navCall && attackCall > transitionGate,
    'transition gate must be after route planning and before any attack dispatcher');
  const gate = source.slice(transitionGate, attackCall);
  assert.match(gate, /enemy\.aim = 0/);
  assert.match(gate, /enemy\.attackPending = false/);
  assert.match(gate, /continue/);
});

test('destroyed secret archive masonry stops rendering while its state object remains retained', () => {
  const calls = [];
  const values = {};
  const ctx = new Proxy({}, {
    get(_target, key) { return key in values ? values[key] : (...args) => calls.push(key); },
    set(_target, key, value) { values[key] = value; return true; }
  });
  const game = { obstacles: [], player: {}, enemies: [], covers: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [] };
  const environment = createEnvironmentRenderer({ ctx, game, documentRef: null });
  environment.drawObstacle({ type: 'secret_weak_wall', x: 20, y: 300, w: 18, h: 122, hp: 0, dead: true });
  assert.equal(calls.length, 0, 'retained destroyed wall must not cover the open archive');
  environment.drawObstacle({ type: 'secret_weak_wall', x: 20, y: 300, w: 18, h: 122, hp: 9, maxHp: 9, dead: false });
  assert.ok(calls.includes('fillRect'), 'intact weak wall remains visible and destructible');
});

test('three-storey archive is part of the fortress render cache and open portal reflects wall destruction', async () => {
  const buildingRenderer = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  const population = await readFile(new URL('../js/modules/world/building-population.js', import.meta.url), 'utf8');
  assert.match(buildingRenderer, /drawSecretArchiveRoom\(b\);[\s\S]*?ctx\.restore\(\);return;/);
  assert.match(buildingRenderer, /secretRoom: building\.secretRoom \? \[building\.secretRoom\.id, building\.secretRoom\.wallDestroyed, building\.secretRoom\.wallX, building\.secretRoom\.portalWidth/);
  assert.match(buildingRenderer, /if\(room\.wallDestroyed\)\{/);
  assert.match(buildingRenderer, /drawSecretArchivePortal\(ctx,b\)/);
  assert.match(population, /buildingType === 6 && !archiveAlreadySpawned/);
  assert.match(population, /wallDestroyed:\s*false/);
  assert.match(population, /createSecretArchiveDocumentPickup\(building\)/);
  const archiveState = await readFile(new URL('../js/modules/world/secret-archive-state.js', import.meta.url), 'utf8');
  assert.match(archiveState, /kind:\s*'secret_documents'[\s\S]*?guaranteed:\s*true/);
});

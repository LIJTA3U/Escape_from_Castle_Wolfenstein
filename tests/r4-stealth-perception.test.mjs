import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDogPerceptionSystem } from '../js/modules/enemies/dog-perception.js';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { createPlayerSignatureSystem } from '../js/modules/player/player-signature-system.js';
import { evaluateEnemyAwareness, isPlayerHiddenFromEnemy, reportEnemiesToNoise } from '../js/modules/enemies/enemy-perception.js';
import { getEnemyTargeting } from '../js/modules/enemies/enemy-targeting-system.js';
import { createEnemySpawnSystem } from '../js/modules/enemies/enemy-spawn.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const GROUND = 590;
const dog = (x, floorY = GROUND) => ({ type: 7, x, y: floorY, floorY, w: 70, h: 64, dead: false });

function guard(overrides = {}) {
  return { type: 0, x: 400, y: GROUND, floorY: GROUND, w: 62, h: 91,
    alerted: false, awarenessState: 'patrol', guardLookDir: 1, ...overrides };
}

test('autoScent:false relies exclusively on stance-aware events from the player signature bus', () => {
  const eventDriven = createDogPerceptionSystem({ autoScent: false });
  eventDriven.update(0.5, { x: 100, y: GROUND, w: 42, h: 86 });
  assert.equal(eventDriven.scentTrail.length, 0, 'disabled automatic scent must remain disabled');

  eventDriven.emitScent({ x: 120, y: 560, floorY: GROUND, range: 296, ttl: 9, strength: 0.24, source: 'player' });
  assert.equal(eventDriven.scentTrail.length, 1, 'explicit perception events still populate the trail');
  assert.equal(eventDriven.scentTrail[0].radius, 296);
  assert.equal(eventDriven.scentTrail[0].strength, 0.24);

  const standalone = createDogPerceptionSystem({ autoScent: true });
  standalone.update(0.2, { x: 100, y: GROUND, w: 42, h: 86, crouch: true });
  assert.equal(standalone.scentTrail.length, 1, 'standalone automatic scent remains available');
  assert.equal(standalone.scentTrail[0].strength, 0.24);
});

test('player signature stance events reach dogs without an implicit duplicate trail', () => {
  const bus = createPerceptionEventBus();
  const senses = createDogPerceptionSystem({ autoScent: false });
  bus.subscribe('scent', event => {
    if (event.source === 'player') senses.emitScent(event);
  });
  const signature = createPlayerSignatureSystem({ eventBus: bus, ground: GROUND });
  const player = { x: 100, y: GROUND, w: 42, h: 86, crouch: true, vx: 0 };
  signature.update(0.016, { player, game: { worldSpeed: 0, keys: {} }, covers: [], obstacles: [] });
  assert.equal(senses.scentTrail.length, 1, 'the shared bus produces one authoritative trail point');
  assert.equal(senses.scentTrail[0].strength, 0.24, 'crouch stance strength is preserved through event normalization');
  assert.equal(senses.scentTrail[0].radius, 296, 'the per-event smell radius survives the event bus');
  assert.equal(senses.scentTrail[0].life, 9.72, 'the per-event lifetime survives the event bus');
  assert.ok(senses.sense(dog(130)).scent, 'nearby dogs can follow the emitted crouched trail');
  senses.update(0.2, player);
  assert.equal(senses.scentTrail.length, 1, 'disabled auto scent does not duplicate the event-driven trail');
  signature.destroy();
});

test('dog scent strength, radius, age and floor all affect detection', () => {
  const senses = createDogPerceptionSystem({ autoScent: false });
  senses.emitScent({ x: 100, y: 560, floorY: GROUND, range: 296, life: 9, strength: 0.24, source: 'player' });
  assert.ok(senses.sense(dog(120)).scent, 'a close dog can find a crouched trail');
  assert.equal(senses.sense(dog(240)).scent, null, 'weak crouched scent does not carry implausibly far');
  assert.equal(senses.sense(dog(120, GROUND - 140)).scent, null, 'scent does not leak across storeys');

  senses.clear();
  senses.emitScent({ x: 100, y: 560, floorY: GROUND, range: 410, life: 9, strength: 1, source: 'player' });
  assert.ok(senses.sense(dog(240)).scent, 'a strong running/sprinting trail has a longer useful range');
  senses.update(9.1, null);
  assert.equal(senses.sense(dog(120)).scent, null, 'expired scent cannot be followed');
});

test('regular guard sight is directional and begins suspicion only inside the forward cone', () => {
  const enemy = guard({ x: 400 });
  const behind = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false,
    dx: 231, playerX: 200, playerY: 545, enemyEyeY: 519, range: 760, dt: 0.2 });
  assert.equal(behind.visualContact, false);
  assert.equal(behind.state, 'patrol');
  assert.equal(enemy.alerted, false);

  const ahead = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false,
    dx: -219, playerX: 650, playerY: 545, enemyEyeY: 519, range: 760, dt: 0.2 });
  assert.equal(ahead.visualContact, true);
  assert.equal(ahead.state, 'suspicion');
  assert.equal(enemy.guardLookDir, 1);
});

test('a guard can see behind only after actually turning toward that direction', () => {
  const enemy = guard({ guardLookDir: 1 });
  let result = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false,
    dx: 231, playerX: 200, range: 760, dt: 0.1 });
  assert.equal(result.visualContact, false);
  enemy.guardLookDir = -1;
  result = evaluateEnemyAwareness(enemy, { sameLevel: true, hidden: false,
    dx: 231, playerX: 200, range: 760, dt: 0.1 });
  assert.equal(result.visualContact, true);
  assert.equal(enemy.guardLookDir, -1);
});

test('special hunter perception remains independent of the ordinary infantry vision cone', () => {
  const hunter = guard({ type: 4, guardLookDir: 1 });
  const result = evaluateEnemyAwareness(hunter, { sameLevel: true, hidden: false,
    dx: 231, playerX: 200, range: 760, dt: 0.1 });
  assert.equal(result.visualContact, true, 'special mutants retain their specialised omnidirectional acquisition');
});

test('sound investigation turns a guard toward the uncertain sound sector, not the exact player position', () => {
  const enemy = guard({ x: 400, guardLookDir: 1 });
  const count = reportEnemiesToNoise([enemy], { x: 160, y: GROUND - 24, floorY: GROUND,
    radius: 700, life: 1.5, sequence: 2, kind: 'footstep', source: 'player' }, { ground: GROUND });
  assert.equal(count, 1);
  assert.equal(enemy.awarenessState, 'search');
  assert.equal(enemy.guardLookDir, -1, 'the guard turns toward the approximate search sector');
  assert.notEqual(enemy.investigateX, 160, 'hearing does not reveal the exact emitter position');
});

test('world geometry blocks visual acquisition when the shared occlusion resolver reports a wall', () => {
  const enemy = guard();
  const player = { x: 500, y: GROUND, w: 42, h: 86, crouch: false };
  const playerBox = { x: 500, y: GROUND - 86, w: 42, h: 86 };
  let rayStartY = null;
  const shared = { player, enemy, playerBox, isCovered: () => false,
    isDoorBlocked: (_x1, y1) => { rayStartY = y1; return false; } };
  assert.equal(isPlayerHiddenFromEnemy({ ...shared, isWorldBlocked: () => true }), true);
  assert.equal(isPlayerHiddenFromEnemy({ ...shared, isWorldBlocked: () => false }), false);
  assert.equal(rayStartY, enemy.y - enemy.h * 0.78, 'sight uses an eye-height ray rather than a chest-height ray');
});

test('targeting publishes eye and body-center heights for the vision cone calculation', () => {
  const enemy = guard();
  const player = { x: 500, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const playerBox = { x: 500, y: GROUND - 86, w: 42, h: 86 };
  const facts = getEnemyTargeting(enemy, playerBox, player, GROUND, false, 760);
  assert.equal(facts.playerCenterY, playerBox.y + playerBox.h * 0.46);
  assert.equal(facts.enemyEyeY, enemy.y - enemy.h * 0.78);
});

test('spawned regular infantry carry a persistent direction that the renderer can mirror', async () => {
  const game = { distance: 1000, enemies: [], buildings: [], player: { x: 100, y: GROUND, w: 42, h: 86 } };
  const spawn = createEnemySpawnSystem({ game, enemyTypes, width: 1280, ground: GROUND, random: () => 0.5 });
  const soldier = spawn.spawnEnemy(0, 0, { x: 20, ignoreCap: true });
  assert.equal(soldier.guardLookDir, -1, 'a newly spawned guard initially faces the approaching player');
  const ss = spawn.spawnEnemy(0, 8, { x: 100, ignoreCap: true });
  assert.equal(ss.guardLookDir, -1, 'SS patrols share the directional guard vision contract');

  const renderer = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(renderer, /ctx\.scale\(facingDir,1\)/);
  const graphSource = await readFile(new URL('../js/modules/enemies/ai-system-graph.js', import.meta.url), 'utf8');
  assert.match(graphSource, /isWorldBlocked:\s*enemy\.type\s*===\s*10\s*\?\s*null\s*:\s*isPerceptionBlocked/);
  assert.match(graphSource, /isPerceptionBlocked, emitPerceptionAlarm/);
});

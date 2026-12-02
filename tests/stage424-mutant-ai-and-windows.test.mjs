import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createExteriorWindowObjects, createExteriorWindowSystem } from '../js/modules/world/exterior-window-system.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';
import { classifyEnemyHit, getEnemyHitboxes } from '../js/modules/combat/combat-hitboxes.js';
import { applyDamage } from '../js/modules/combat/damage-system.js';
import { reportEnemyUnderFire } from '../js/modules/enemies/enemy-perception.js';
import { advanceEnemyNavigation } from '../js/modules/enemies/enemy-navigation.js';
import { createDogAISystem } from '../js/modules/enemies/dog-ai.js';
import { getTeslaDamageMultiplier } from '../js/modules/player/player-actions.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { enemyTypes } from '../js/modules/core/game-config.js';

const GROUND = 590;
const quiet = () => {};

function canvasRecorder() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key === 'symbol') return undefined;
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

function rendererFixture() {
  const recorder = canvasRecorder();
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  return { recorder, renderer: createEnemyRenderer({ ctx: recorder.ctx, game, enemyTypes, rand: () => 0 }) };
}

test('exterior windows keep a visible clearance from every same-floor exterior door', () => {
  for (let type = 0; type <= 8; type += 1) {
    const building = createBuildingBlueprint(500 + type, 200, type, GROUND, () => 0.5);
    const windows = createExteriorWindowObjects(building);
    if (building.floorYs.length < 2) {
      assert.equal(windows.length, 0, `${building.archetype} is single-storey and has no exterior windows`);
      continue;
    }
    assert.ok(windows.length > 0, `${building.archetype} retains upper-floor exterior windows`);
    for (const window of windows) {
      for (const door of building.doors.filter(item => item.floor === window.floorIndex && item.outer)) {
        const windowLeft = window.x - building.x;
        const windowRight = windowLeft + window.w;
        const doorLeft = door.x - (door.width ?? 48) * 0.5;
        const doorRight = door.x + (door.width ?? 48) * 0.5;
        const horizontalGap = Math.max(0, Math.max(windowLeft - doorRight, doorLeft - windowRight));
        assert.ok(horizontalGap >= 6,
          `${building.archetype} ${window.wallSide} window is ${horizontalGap}px from its exit door`);
        assert.ok(horizontalGap - 2 >= 4, 'window frame/shadow overdraw also remains outside the doorway');
      }
    }
  }
});

test('a broken exterior pane retains its original aligned portal and leaves adjacent masonry solid', () => {
  const building = createBuildingBlueprint(611, 100, 0, GROUND, () => 0.5);
  const windowObject = createExteriorWindowObjects(building).find(item => item.floorIndex === 1);
  const game = { buildings: [building], obstacles: [windowObject], covers: [], visualFx: [], score: 0, notice: '' };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  const windows = createExteriorWindowSystem({ game, addParticles: quiet, tone: quiet });
  const localX = windowObject.x - building.x;
  windows.damageExteriorWindow(windowObject, { damage: 2 }, { x: windowObject.x + windowObject.w / 2, y: windowObject.y + windowObject.h / 2 });
  const opening = building.brokenExteriorWindows[0];
  assert.equal(opening.localX, localX);
  assert.equal(opening.w, windowObject.w);
  assert.equal(opening.h, windowObject.h);
  assert.equal(opening.y, windowObject.y);
  for (const offset of [2, windowObject.w / 2, windowObject.w - 2]) {
    assert.equal(collision.pointBlockedByBuildingGeometry(building.x + localX + offset,
      opening.y + opening.h * 0.5), false, `pane width offset ${offset} is open`);
  }
  assert.equal(collision.pointBlockedByBuildingGeometry(building.x + localX + windowObject.w + 3,
    windowObject.y - 12, 0, 4), true, 'masonry above the enlarged escape aperture remains solid');
});

test('shield bearer headshot target follows the scaled helmet and stays compact', () => {
  const enemy = { type: 12, x: 100, y: GROUND, w: 82, h: 120, shieldVisualScale: 0.8 };
  const { head, body } = getEnemyHitboxes(enemy);
  assert.ok(head.w <= 36 && head.h <= 30);
  assert.ok(head.y < body.y, 'helmet is a separate critical zone above the torso');
  const center = { x: head.x + head.w / 2, y: head.y + head.h / 2, w: 2, h: 2 };
  assert.equal(classifyEnemyHit(center, enemy), 'head');
  const shieldEdge = { x: enemy.x + 80, y: enemy.y - 70, w: 3, h: 3 };
  assert.notEqual(classifyEnemyHit(shieldEdge, enemy), 'head', 'shots on the shield rim cannot become headshots');
});

test('turrets take 70% firearm damage but full Panzerfaust/Rail damage', () => {
  const make = () => ({ type: 5, hp: 100, dead: false });
  const bullet = make();
  const panzer = make();
  const rail = make();
  assert.equal(applyDamage(bullet, 20, 'bullet').applied, 14);
  assert.equal(applyDamage(panzer, 20, 'panzerfaust').applied, 20);
  assert.equal(applyDamage(rail, 20, 'rail').applied, 20);
  const heavy = { type: 6, hp: 100, dead: false };
  assert.equal(applyDamage(heavy, 10, 'bullet').applied, 7);
  assert.equal(getEnemyHitboxes({ type: 5, x: 0, y: GROUND, w: 100, h: 92 }).body.w, 84);
});

test('being hit while unseen gives mobile enemies the shooter coordinates and a pursuit timer', () => {
  const player = { x: 120, y: GROUND, w: 42, h: 86, floorIndex: 1 };
  for (const type of [0, 3, 4, 7, 8, 9, 10, 11, 12, 13]) {
    const enemy = { type, x: 500, y: GROUND - 165, w: 62, h: 100, floorY: GROUND - 166, alerted: false };
    const known = reportEnemyUnderFire(enemy, player, { duration: 5, ground: GROUND });
    assert.equal(known.x, 141);
    assert.equal(known.floorY, GROUND - 145 * 1.15 * 1.15);
    assert.equal(enemy.alerted, true);
    assert.equal(enemy.investigateTimer, 5);
    assert.equal(enemy.investigateX, 141);
  }
});

test('an alerted dog resumes investigating the shooter after a stun interruption', () => {
  const player = { x: 120, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const dog = { type: 7, x: 400, y: GROUND, w: 52, h: 58, floorY: GROUND,
    stun: 1, dogState: 'patrol', dogSearchTimer: 4, dogAlerted: false };
  reportEnemyUnderFire(dog, player, { duration: 5, ground: GROUND });
  const ai = createDogAISystem({ random: () => 0.5 });
  ai.update(dog, { dt: 0.1, player: null, visible: false, sameLevel: true });
  assert.equal(dog.dogState, 'stunned');
  dog.stun = 0;
  ai.update(dog, { dt: 0.1, player: null, visible: false, sameLevel: true });
  assert.equal(dog.dogState, 'investigate');
  assert.equal(dog.dogLastSeenX, 141);
  assert.ok(dog.dogSearchTimer > 0);
});

test('turret Tesla damage is exactly 125% while firearms stay at 70%', () => {
  for (const type of [5, 6]) {
    assert.equal(getTeslaDamageMultiplier({ type }), 1.25);
    const turret = { type, hp: 100, dead: false };
    assert.equal(applyDamage(turret, 20, 'bullet').applied, 14);
  }
});

test('turrets remember the last-known target without acquiring movement state', () => {
  const player = { x: 200, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const turret = { type: 5, x: 500, y: GROUND, w: 100, h: 92 };
  reportEnemyUnderFire(turret, player, { duration: 4, ground: GROUND });
  assert.deepEqual(turret.turretKnownTarget, { x: 221, y: 547, floorY: GROUND });
  assert.equal(turret.x, 500, 'turrets remain stationary');
  assert.equal(turret.turretTargetTimer, 4);
});

test('Grenadier, Hunter and Looper locomotion has distinct animated poses without resizing', () => {
  for (const type of [3, 4]) {
    const { recorder, renderer } = rendererFixture();
    const stationary = { type, x: 100, y: GROUND, w: 78, h: 152, runPhase: 0, walkBlend: 0, aim: 0,
      attackPhase: 0, meleeWindup: 0, meleeRecover: 0 };
    renderer.drawMutant(stationary);
    const idle = recorder.calls.map(call => JSON.stringify(call)).join('|');
    recorder.calls.length = 0;
    const walking = { ...stationary, runPhase: 1.2, walkBlend: 1 };
    renderer.drawMutant(walking);
    const animated = recorder.calls.map(call => JSON.stringify(call)).join('|');
    assert.notEqual(animated, idle, `mutant type ${type} changes its limb pose while walking`);
    assert.equal(walking.w, stationary.w);
    assert.equal(walking.h, stationary.h);
  }
  const { recorder, renderer } = rendererFixture();
  const looper = { type: 9, x: 100, y: GROUND, w: 104, h: 140, floorY: GROUND, attackPhase: 0, charging: true };
  renderer.drawLooper(looper);
  const idle = recorder.calls.map(call => JSON.stringify(call)).join('|');
  recorder.calls.length = 0;
  renderer.drawLooper({ ...looper, runPhase: 1.4, walkBlend: 1 });
  assert.notEqual(recorder.calls.map(call => JSON.stringify(call)).join('|'), idle,
    'Looper shuffles with a lurching torso and out-of-phase arms');
});

test('Grenadier and Hunter pursuit speeds mirror SS speed and one-fifth/one-third gait cadence respectively', () => {
  const outcomes = new Map();
  for (const type of [3, 4, 8]) {
    const enemy = { type, x: 400, y: GROUND, w: 60, h: 100, alerted: true, investigateX: 100,
      investigateTimer: 4, stun: 0, walkBlend: 0, runPhase: 0 };
    const before = enemy.x;
    advanceEnemyNavigation(enemy, { dt: 0.1, sameLevel: true, visible: false, playerX: 100 });
    outcomes.set(type, { moved: before - enemy.x, phase: enemy.runPhase });
  }
  assert.ok(Math.abs(outcomes.get(3).moved - 8.4) < 1e-9);
  assert.ok(Math.abs(outcomes.get(8).moved - 8.4) < 1e-9);
  assert.ok(Math.abs(outcomes.get(4).moved - 5.6) < 1e-9);
  assert.ok(outcomes.get(4).phase < outcomes.get(3).phase);
});

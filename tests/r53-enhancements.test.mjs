import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { createEnemyRewardSystem } from '../js/modules/enemies/enemy-rewards.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { createEnvironmentUpdateSystem } from '../js/modules/world/environment-update-system.js';
import { createExteriorWindowObjects } from '../js/modules/world/exterior-window-system.js';
import { createCampaignSaveSystem } from '../js/modules/story/campaign-save.js';
import { createStoryChapterDirector } from '../js/modules/story/story-chapter-director.js';
import { drawPlayerSpriteComposition, PLAYER_SPRITE_CELL } from '../js/modules/player/rendering/player-sprite-compositor.js';

const GROUND = 590;
const intersects = (a, b) => !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const makePlayerBox = x => ({ x, y: 504, w: 42, h: 86 });
const makeMemoryStorage = () => {
  const values = new Map();
  return { values, getItem: key => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, String(value)) };
};

function makeAttackRuntime(playerBox) {
  return createEnemyAttackRuntime({ hurt: () => {}, addParticles: () => {}, tone: () => {}, sweepTone: () => {},
    sfxTesla: () => {}, sfxGeist: () => {}, launchEnemyAttack: () => {}, segmentBlockedByWorld: () => false,
    playerBox, ground: GROUND });
}

function makeEnemyUpdate({ game, pb, damageEnemy, blocked = false }) {
  const player = game.player;
  const aiSystem = {
    update: actor => ({ dx: (actor.x + actor.w * .5) - (player.x + player.w * .5), sameLevel: true,
      hidden: false, canAttack: true, recentVisualContact: true, state: 'alert', range: 780 }),
    updateBuildingNavigation: () => {}
  };
  return createEnemyUpdateSystem({
    game, enemyTypes: Array.from({ length: 14 }, () => ({ range: 780 })), aiSystem,
    attackRuntime: makeAttackRuntime(() => pb), playerBox: () => pb, hiddenBy: () => false,
    hurt: () => {}, damageEnemy, addParticles: () => {}, sfxGeist: () => {}, tone: () => {},
    resolveActorCoverCollision: () => {}, rectHit: intersects,
    dogAISystem: { update: () => null }, dogPackSystem: { coordinate: () => new Map() },
    isWorldBlocked: () => blocked, sfxDogBark: () => {}, sfxDogGrowl: () => {}, sfxDogBite: () => {}
  });
}

test('Geist selects a nearby human opponent and strikes it without damaging the player', () => {
  const player = { x: 500, y: GROUND, w: 42, h: 86, hp: 100, floorIndex: 0 };
  const pb = makePlayerBox(player.x);
  const geist = { type: 10, x: 100, y: GROUND, w: 48, h: 54, floorY: GROUND, floorIndex: 0,
    hp: 2, maxHp: 2, stun: 0, diving: false, diveTime: 0, diveCooldown: 0, diveHit: false,
    geistBlinkState: null, geistAttackCooldown: 0, geistAttackState: null, flightPhase: 0, aim: 0 };
  const guard = { type: 0, x: 172, y: GROUND, w: 42, h: 54, floorY: GROUND, floorIndex: 0,
    hp: 5, maxHp: 5, stun: 0, dead: false };
  const game = { player, enemies: [geist, guard], buildings: [], covers: [], obstacles: [], enemyBullets: [],
    visualFx: [], pickups: [], bullets: [], particles: [], muzzleFlashes: [], damageCooldown: 0, worldSpeed: 0,
    score: 0, notice: '' };
  let playerHits = 0;
  const enemyDamage = [];
  const update = makeEnemyUpdate({ game, pb, damageEnemy: (actor, amount, source) => {
    enemyDamage.push({ actor, amount, source });
    actor.hp -= amount;
    return { applied: amount, hpAfter: actor.hp, lethal: actor.hp <= 0 };
  } });

  update.update({ dt: .1, scroll: 0, pb });
  assert.equal(geist.geistAttackState, 'windup');
  assert.equal(geist.geistTargetKind, 'enemy');
  assert.equal(geist._geistTargetActor, guard, 'target is committed for the complete attack');
  update.update({ dt: .2, scroll: 0, pb });
  update.update({ dt: .2, scroll: 0, pb });
  assert.equal(geist.geistAttackState, 'strike');
  for (let i = 0; i < 5 && enemyDamage.length === 0; i += 1) update.update({ dt: .1, scroll: 0, pb });

  assert.equal(enemyDamage.length, 1);
  assert.equal(enemyDamage[0].actor, guard);
  assert.equal(enemyDamage[0].amount, 2);
  assert.equal(enemyDamage[0].source, 'geist');
  assert.equal(playerHits, 0);
  assert.equal(player.hp, 100);
});

test('Geist-caused deaths do not grant the player score, loot, kill streaks or achievements', () => {
  const guard = { type: 0, x: 80, y: GROUND, floorY: GROUND, w: 42, h: 54, hp: 2, maxHp: 2, dead: false };
  const game = { enemies: [guard], buildings: [], obstacles: [], covers: [], pickups: [], visualFx: [],
    score: 0, flash: 0, shake: 0, notice: '' };
  let streaks = 0, playerKillCallbacks = 0;
  const rewards = createEnemyRewardSystem({ game, enemyTypes: Array.from({ length: 14 }, (_, type) => ({ color: '#fff', hp: 2, type })),
    addParticles: () => {}, playGoldSound: () => {}, noDamageKillStreak: { registerKill: () => { streaks++; return { kills: 1, multiplier: 1, milestone: false }; } },
    onEnemyKilled: () => { playerKillCallbacks++; } });
  const death = createEnemyDeathSystem({ awardDeathRewards: rewards.awardDeathRewards });
  assert.equal(death.damageEnemy(guard, 2, 'geist').lethal, true);
  assert.equal(game.score, 0);
  assert.equal(streaks, 0);
  assert.equal(playerKillCallbacks, 0);
  assert.equal(guard.deathSource, 'geist');
});

test('exterior windows stay anchored to their building after the building moves in the same frame', () => {
  const building = { id: 'test-facade', x: 200, w: 480, top: 180, floorYs: [GROUND, 370],
    geometry: { outerWall: 28 }, exteriorWindowAnchors: [{ floor: 1, side: 'left', index: 0, center: 14, width: 18, height: 100 }] };
  const [window] = createExteriorWindowObjects(building);
  assert.ok(window);
  const localX = window.localX;
  building.x = 160;
  building.floorYs[1] = 350;
  const game = { player: { x: 100, y: GROUND }, buildings: [building], covers: [], obstacles: [window], pickups: [], hazards: [] };
  const update = createEnvironmentUpdateSystem({ game, worldSpawnSystem: { updateObstacleAnimation() {} },
    scanSearchlights() {}, getPlayerTarget() {}, getSearchlightPose() {}, pointInSearchlight() {},
    isWorldBlocked() {}, ground: GROUND, width: 1280 });
  update.update({ dt: 1 / 60, scroll: 40 });
  assert.equal(window.x, building.x + localX);
  assert.equal(window.floorY, 350);
  assert.equal(window.y, 350 - window.h - 4);
});

test('broken exterior windows use a transparent offscreen facade cut-out, not a dark overlay', async () => {
  const source = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /needsBitmap = b\?\.buildingType === 6 \|\| \(b\?\.brokenExteriorWindows \|\| \[\]\)\.length > 0/);
  assert.match(source, /globalCompositeOperation = 'destination-out'/);
  assert.match(source, /drawBrokenExteriorOpenings\(b, \{ cutout: true \}\)/);
  assert.doesNotMatch(source, /rgba\(5,9,12,\.54\)/);
});

test('Story Campaign autosaves at each newly crossed 2000-metre milestone and persists the world snapshot', () => {
  const storage = makeMemoryStorage();
  const save = createCampaignSaveSystem({ storage, now: () => new Date('2026-12-10T12:00:00.000Z') });
  assert.equal(save.setAutosave({ distance: 1999, floorIndex: 1, playerY: 370 }), false);
  const firstSnapshot = { version: 1, id: 'snapshot-2000' };
  assert.equal(save.setAutosave({ distance: 2000, floorIndex: 1, playerY: 370, worldSnapshot: firstSnapshot }), true);
  assert.equal(save.getState().autosaveState.milestone, 2000);
  assert.equal(save.setAutosave({ distance: 2999, worldSnapshot: { version: 1 } }), false);
  assert.equal(save.setAutosave({ distance: 4000, floorIndex: 0, playerY: GROUND,
    worldSnapshot: { version: 1, id: 'snapshot-4000' } }), true);
  const restored = createCampaignSaveSystem({ storage }).getState();
  assert.equal(restored.autosaveState.milestone, 4000);
  assert.equal(restored.autosaveState.worldSnapshot.id, 'snapshot-4000');
});

test('Story Chapter Director captures and announces exactly one autosave for each 2000-metre threshold', () => {
  const save = createCampaignSaveSystem({ storage: makeMemoryStorage() });
  const captures = [], saved = [], events = [];
  const director = createStoryChapterDirector({ campaignSave: save,
    onAutosaveActivated: (milestone, context) => { captures.push({ milestone, context }); return { version: 1, milestone }; },
    onAutosaveSaved: milestone => saved.push(milestone),
    onStoryEvent: (type, payload) => events.push({ type, payload }) });
  director.updateDistance(1999, 'story', { floorIndex: 1, playerY: 370 });
  director.updateDistance(2000, 'story', { floorIndex: 1, playerY: 370 });
  director.updateDistance(3999, 'story', { floorIndex: 1, playerY: 370 });
  director.updateDistance(4000, 'story', { floorIndex: 0, playerY: GROUND });
  director.updateDistance(4200, 'endless');
  assert.deepEqual(captures.map(item => item.milestone), [2000, 4000]);
  assert.deepEqual(saved, [2000, 4000]);
  assert.deepEqual(events.filter(item => item.type === 'campaign-autosaved').map(item => item.payload.milestone), [2000, 4000]);
  assert.equal(save.getState().autosaveState.worldSnapshot.milestone, 4000);
});

test('Sprite compositor always draws one 128x112 full-body frame before weapon and hand overlays', () => {
  const draws = [];
  const atlas = { draw: (_ctx, frame, x, y, w, h) => draws.push({ frame, x, y, w, h }) };
  let order = [];
  const frame = { animation: 'crouchWalk', sx: 256, sy: 560, sw: 128, sh: 112 };
  assert.deepEqual(PLAYER_SPRITE_CELL, { width: 128, height: 112 });
  assert.equal(drawPlayerSpriteComposition({ ctx: {}, atlas, frame, armed: true, x: 10, top: 20,
    drawWeapon: () => { order.push('weapon'); return { rotation: .2 }; },
    drawHands: ({ frame: handsFrame, weaponPose }) => { assert.equal(handsFrame, frame); assert.equal(weaponPose.rotation, .2); order.push('hands'); }
  }), true);
  assert.equal(draws.length, 1);
  assert.deepEqual([draws[0].frame, draws[0].x, draws[0].y, draws[0].w, draws[0].h], [frame, 10, 20, 128, 112]);
  assert.deepEqual(order, ['weapon', 'hands']);
});

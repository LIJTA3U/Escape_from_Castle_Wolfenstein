import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingLootSystem } from '../js/modules/world/building-loot.js';
import { createPlayerActions, getTeslaDamageMultiplier } from '../js/modules/player/player-actions.js';
import { formatRocketAmmo } from '../js/modules/weapons/ammo-format.js';
import { buildHudSnapshot } from '../js/modules/ui/hud-system.js';
import { enemyTypes, weapons } from '../js/modules/core/game-config.js';

const quiet = () => {};

function openChestAtFloor(floorYs, floor) {
  const game = { pickups: [], visualFx: [], obstacles: [], covers: [] };
  const loot = createBuildingLootSystem({ game, ground: 590, random: () => 0,
    sfxDoor: quiet, addParticles: quiet, onNoise: quiet });
  const building = { id: 9, x: 200, floorYs, rooms: floorYs.map((_y, floor) => ({ floor, x0: 20, x1: 420 })) };
  const chest = { id: 'test-chest', x: 120, floor, opened: false };
  loot.openChest(building, chest);
  return game.pickups[0];
}

test('secret documents are restricted to the top floor of multi-storey buildings', () => {
  assert.equal(openChestAtFloor([590, 423], 0)?.kind, 'ammo', 'ground floor must not yield documents');
  assert.equal(openChestAtFloor([590, 423], 1)?.kind, 'secret_documents', 'top floor of a two-storey building may yield documents');
  assert.equal(openChestAtFloor([590, 423, 256], 1)?.kind, 'ammo', 'middle floor of a three-storey building must not yield documents');
  assert.equal(openChestAtFloor([590, 423, 256], 2)?.kind, 'secret_documents', 'highest floor of a three-storey building may yield documents');
  assert.equal(openChestAtFloor([590], 0)?.kind, 'ammo', 'single-storey buildings do not contain the rare document drop');
});

test('Tesla Gun multipliers match infantry, mutant, turret and Ubermutant classes', () => {
  for (const type of [0, 1, 2, 8, 12, 3, 4, 9, 10, 13]) {
    assert.equal(getTeslaDamageMultiplier({ type }, enemyTypes), 0.7, `enemy type ${type} receives 70% damage`);
  }
  for (const type of [5, 6]) {
    assert.equal(getTeslaDamageMultiplier({ type }, enemyTypes), 1.25, `turret type ${type} receives 125% damage`);
  }
  assert.equal(getTeslaDamageMultiplier({ type: 11 }, enemyTypes), 1.5, 'Ubermutant keeps its existing 150% Tesla weakness');
  assert.equal(getTeslaDamageMultiplier({ type: 7 }, enemyTypes), 1, 'war dogs retain standard Tesla damage');
});

function fireTeslaAt(enemyList) {
  const player = { x: 0, y: 590, w: 42, h: 80, facing: 1, floorIndex: 0,
    reloadTimer: 0, panzerLoadTimer: 0, crouch: false };
  const game = { state: 'playing', player, weapons: weapons.map(weapon => ({ ...weapon })), weaponIndex: 6,
    attackCooldown: 0, enemies: enemyList, keys: {}, visualFx: [], muzzleFlashes: [], bullets: [],
    mouseAimActive: false, mouseAim: null };
  const applied = [];
  const actions = createPlayerActions({ game, ground: 590,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (_ground, floor) => 590 - floor * 193,
    getPlayerMuzzlePose: () => ({ pivotX: 40, pivotY: 550, originX: 50, originY: 548 }),
    segmentBlockedByWorld: () => false,
    damageEnemy: (target, damage, source) => applied.push({ target, damage, source }) });
  actions.shoot();
  return applied;
}

test('Tesla Gun applies class multipliers in real shots and preserves chain falloff', () => {
  const makeTarget = (type, x) => ({ type, x, y: 590, w: 50, h: 80, floorY: 590, dead: false, stun: 0 });
  const soldier = makeTarget(0, 140);
  assert.deepEqual(fireTeslaAt([soldier]).map(hit => [hit.damage, hit.source]), [[1.7 * 0.7, 'tesla']]);

  const turret = makeTarget(5, 140);
  assert.equal(fireTeslaAt([turret])[0].damage, 1.7 * 1.25);
  const ubermutant = makeTarget(11, 140);
  assert.equal(fireTeslaAt([ubermutant])[0].damage, 1.7 * 1.5);

  const first = makeTarget(0, 140);
  const second = makeTarget(5, 260);
  const chain = fireTeslaAt([first, second]);
  assert.equal(chain.length, 2);
  assert.equal(chain[0].damage, 1.7 * 0.7);
  assert.equal(chain[1].damage, 1.1 * 1.25, 'second target keeps the existing chain falloff before the 125% turret multiplier');
});

test('Tesla Gun stuns once after 2.5 seconds of continuous contact, then only slows movement', () => {
  const enemy = { type: 0, x: 140, y: 590, w: 50, h: 80, floorY: 590, dead: false, stun: 0 };
  const player = { x: 0, y: 590, w: 42, h: 80, facing: 1, floorIndex: 0,
    reloadTimer: 0, panzerLoadTimer: 0, crouch: false };
  const game = { state: 'playing', player, gameClock: 0,
    weapons: weapons.map(weapon => ({ ...weapon })), weaponIndex: 6, attackCooldown: 0,
    enemies: [enemy], obstacles: [], keys: {}, visualFx: [], muzzleFlashes: [], bullets: [] };
  const actions = createPlayerActions({ game, ground: 590,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (_ground, floor) => 590 - floor * 193,
    getPlayerMuzzlePose: () => ({ pivotX: 40, pivotY: 550, originX: 50, originY: 548 }),
    segmentBlockedByWorld: () => false, damageEnemy: () => {} });

  actions.fireTesla(50, 548, 0);
  for (let tick = 1; tick <= 4; tick += 1) {
    game.gameClock = tick * .5;
    actions.fireTesla(50, 548, 0);
  }
  assert.equal(enemy.stun, 0, 'brief contact does not lock the target');
  assert.ok(enemy.teslaSlowTimer > 0, 'each contact still applies movement slow');
  game.gameClock = 2.5;
  actions.fireTesla(50, 548, 0);
  assert.equal(enemy.stun, .72, 'only 2.5 seconds of continuous exposure grants one short stun');
  const firstStun = enemy.stun;
  game.gameClock = 2.8;
  actions.fireTesla(50, 548, 0);
  assert.equal(enemy.stun, firstStun, 'later contacts do not keep resetting the stun');
  assert.equal(enemy.teslaStunDelivered, true);
  enemy.stun = 0; // the original stun has naturally elapsed
  game.gameClock = 4;
  actions.fireTesla(50, 548, 0);
  for (let tick = 1; tick <= 5; tick += 1) {
    game.gameClock = 4 + tick * .5;
    actions.fireTesla(50, 548, 0);
  }
  assert.equal(enemy.stun, 0, 'a later, separate beam cannot earn a second lifetime stun');
  assert.equal(enemy.teslaStunDelivered, true);
});

test('Panzerfaust count uses correct rocket wording and does not display a misleading magazine fraction', () => {
  assert.equal(formatRocketAmmo(0), 'НЕТ РАКЕТ');
  assert.equal(formatRocketAmmo(1), '1 РАКЕТА');
  assert.equal(formatRocketAmmo(2), '2 РАКЕТЫ');
  assert.equal(formatRocketAmmo(4), '4 РАКЕТЫ');
  assert.equal(formatRocketAmmo(5), '5 РАКЕТ');
  assert.equal(formatRocketAmmo(11), '11 РАКЕТ');
  assert.equal(formatRocketAmmo(22), '22 РАКЕТЫ');

  const snapshot = buildHudSnapshot({ player: { hp: 5, maxHp: 5 }, weaponIndex: 4,
    weapon: { ...weapons[4], ammo: 4 } });
  assert.equal(snapshot.ammo, '4 РАКЕТЫ');
});

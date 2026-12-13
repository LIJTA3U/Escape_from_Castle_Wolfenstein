import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLAYER_WEAPON_HAND_RIG } from '../js/modules/weapons/weapon-sprite-atlas.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingRenderer } from '../js/modules/world/building-renderer.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createSecretArchiveSystem } from '../js/modules/progression/secret-archive-system.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { createRandomSystem } from '../js/modules/core/random-system.js';

const mutantTypes = [3, 4, 9, 13];

test('Sprite mode composites the weapon-neutral grip upper torso over crouch legs and restores hands over the weapon', async () => {
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /const weaponCompatibleAction/);
  assert.match(source, /drawHands: \(\{ x: handX, top: handTop, weaponPose \}\)/);
  assert.match(source, /ctx\.rotate\(Number\(weaponPose\.rotation\)/);
  assert.doesNotMatch(source, /drawHeldWeapon\(x,y,7,\{spriteAtlas:true/);
  const generator = await readFile(new URL('../scripts/generate-player-full-atlas.py', import.meta.url), 'utf8');
  assert.match(generator, /weapon-neutral/);
  assert.match(generator, /weaponEmbedded': False/);
  assert.match(generator, /environmentEmbedded': False/);
});

test('weapon-specific sprites use calibrated in-hand scales and preserve the canonical grip pivot', () => {
  assert.ok(PLAYER_WEAPON_HAND_RIG.longGun.scaleX > .51 && PLAYER_WEAPON_HAND_RIG.longGun.scaleX < .53);
  assert.ok(PLAYER_WEAPON_HAND_RIG.pistol.scaleX > .34 && PLAYER_WEAPON_HAND_RIG.pistol.scaleX < .36);
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.longGun.pivot, { x: 86, y: 45 });
  assert.deepEqual(PLAYER_WEAPON_HAND_RIG.longGun.grip, { x: 57, y: 49 });
});

test('weapon-neutral body atlas is a shipped full-resolution RGBA asset for the revised weapon compositor', async () => {
  const atlas = await readFile(new URL('../assets/sprites/blazkowicz/blazkowicz-full-atlas.png', import.meta.url));
  assert.equal(atlas.readUInt32BE(16), 768);
  assert.equal(atlas.readUInt32BE(20), 784);
  assert.ok(atlas.length > 100_000, 'the full-body player atlas must remain present in the distribution');
});

test('Iron Bastion is a unique two-storey building with seven defenders and at least two random mutants', () => {
  const samples = [];
  for (const seed of [0x901, 0x902, 0x903, 0x904]) {
    const rng = createRandomSystem({ seed });
    const game = { buildingSerial: 1, buildings: [], enemies: [], pickups: [], obstacles: [], covers: [], notice: '' };
    const population = createBuildingPopulationSystem({ game, random: rng.next, rand: rng.range,
      createBuildingBlueprint, chooseBuildingType: () => 9,
      spawnEnemy: (_offset, type, meta) => { const enemy = { type, ...meta }; game.enemies.push(enemy); return enemy; } });
    const building = population.spawnBuilding();
    assert.equal(building.storeys, 2);
    assert.equal(building.singleStorey, false);
    assert.equal(game.enemies.length, 7);
    assert.ok(game.enemies.filter(enemy => mutantTypes.includes(enemy.type)).length >= 2);
    assert.ok(game.enemies.every(enemy => building.floorYs.includes(enemy.floorY)));
    samples.push(game.enemies.map(enemy => `${enemy.type}:${enemy.floorIndex}:${Math.round(enemy.x - building.x)}`).sort().join('|'));
  }
  assert.ok(new Set(samples).size > 1, 'mutant composition and placement vary between seeds');
});

test('Iron Bastion has a dedicated two-storey visual renderer', () => {
  const calls = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, { get(target, key) {
    if (key in target) return target[key];
    if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
    return (...args) => calls.push([String(key), ...args]);
  }, set(target, key, value) { target[key] = value; return true; } });
  const game = { player: {}, enemies: [], covers: [], obstacles: [], pickups: [], bullets: [], enemyBullets: [],
    hazards: [], particles: [], muzzleFlashes: [], visualFx: [], drops: [], buildings: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 1, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0, runCharge: 0,
    spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0, notice: '', state: 'playing' };
  const building = createBuildingBlueprint(90, 300, 9, 590, () => .5);
  game.buildings.push(building);
  const renderer = createBuildingRenderer({ ctx, game, documentRef: null });
  renderer.drawBuilding(building);
  assert.ok(calls.some(([name, text]) => name === 'fillText' && String(text).includes('IRON COMMAND POST')));
  assert.ok(calls.some(([name]) => name === 'strokeRect'), 'the Bastion draws its own watchtower and gallery geometry');
});

test('WolfGame developer console can spawn the Iron Bastion by name', async () => {
  const source = await readFile(new URL('../js/modules/ui/developer-console.js', import.meta.url), 'utf8');
  assert.match(source, /iron_bastion:\s*9/);
  assert.match(source, /type > 9/);
  assert.match(source, /iron_bastion/);
});

test('lost secret archive documents are restored when the hidden wall is destroyed', () => {
  const building = { id: 7, x: 900, w: 1160, floorYs: [590, 445, 300], secretRoom: {
    id: 'black-sun-archive-7', floor: 2, wallDestroyed: false, wallX: 179, portalWidth: 46
  } };
  const wall = { id: 'secret-archive-wall-7', type: 'secret_weak_wall', x: 1033, y: 174, w: 46, h: 122,
    hp: 1, maxHp: 1, floorY: 300, buildingId: 7, dead: false };
  const game = { buildings: [building], obstacles: [wall], pickups: [], visualFx: [], score: 0, gameClock: 12, notice: '' };
  const system = createSecretArchiveSystem({ game });
  assert.equal(system.damageSecretWall(wall, { kind: 'bullet', damage: 1 }), true);
  assert.equal(game.pickups.length, 1);
  assert.equal(game.pickups[0].kind, 'secret_documents');
  assert.equal(game.pickups[0].floorIndex, 2);
  assert.equal(game.pickups[0].x, building.x + 115);
  assert.equal(game.pickups[0].y, building.floorYs[2] - 84);
  assert.equal(game.pickups[0].guaranteed, true);
});

test('already-open archive rooms restore missing documents but do not respawn collected documents', () => {
  const building = { id: 8, x: 1200, floorYs: [590, 445, 300], secretRoom: {
    id: 'black-sun-archive-8', floor: 2, wallDestroyed: true, documentsCollected: false
  } };
  const game = { player: { hp: 100 }, buildings: [building], pickups: [], weapons: [], unlocked: [],
    score: 0, notice: '', gameClock: 1 };
  let overlap = false;
  const system = createPickupSystem({ game, rectHit: () => overlap,
    applyAmmoPickup: () => ({ added: 0 }), collectWeaponPickup: () => false });
  system.update({ dt: 0, playerBox: { x: 0, y: 0, w: 1, h: 1 } });
  assert.equal(game.pickups.length, 1, 'a previously opened archive repairs its missing reward');
  overlap = true;
  const item = game.pickups[0];
  system.update({ dt: 0, playerBox: { x: item.x, y: item.y, w: item.w, h: item.h } });
  assert.equal(building.secretRoom.documentsCollected, true);
  assert.equal(game.pickups.length, 0);
  overlap = false;
  system.update({ dt: 0, playerBox: { x: 0, y: 0, w: 1, h: 1 } });
  assert.equal(game.pickups.length, 0, 'collected documents do not respawn');
});

test('comic dialogue preserves the new Wesley, Kessler and sawmill mission continuity', async () => {
  const source = await readFile(new URL('../js/modules/ui/comic-intro.js', import.meta.url), 'utf8');
  assert.match(source, /Уэсли\.\.\. Я не смог спасти тебя/);
  assert.match(source, /связного Кесслера у лесопилки/);
  assert.match(source, /передай ему папку/);
  assert.match(source, /За мостом река — лесопилка/);
  assert.doesNotMatch(source, /я встретил Кесслера|Кесслер подошёл ко мне/i);
});

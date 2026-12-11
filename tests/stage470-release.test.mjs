import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createPerceptionEventBus } from '../js/modules/core/perception-event-bus.js';
import { reportEnemiesToNoise, reportEnemyNearMiss } from '../js/modules/enemies/enemy-perception.js';
import { resolveEnemyPlayerContact } from '../js/modules/world/cover-system.js';
import { findPickupPlacement, isPickupPlacementClear } from '../js/modules/world/pickup-placement.js';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createPlayerProjectileSystem } from '../js/modules/player/player-projectile-system.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createSecretArchiveSystem } from '../js/modules/progression/secret-archive-system.js';
import { createProgressionSystem, ACHIEVEMENT_DEFINITIONS } from '../js/modules/progression/progression-system.js';
import { weapons, enemyTypes } from '../js/modules/core/game-config.js';

const quiet = () => {};


test('broken exterior window render uses the exact original pane rectangle without extending into doorways', async () => {
  const source = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /The cut-out is applied to an offscreen building bitmap/);
  assert.match(source, /globalCompositeOperation = 'destination-out'/, 'the wall bitmap is punched through to true transparency');
  assert.match(source, /fragment|shard/i);
  assert.doesNotMatch(source, /rgba\(5,9,12,\.54\)/, 'a dark painted polygon is not a real opening');
  assert.doesNotMatch(source, /strokeRect\(x\+\.5/);
});

test('Grenadier launcher terminates in an integrated mechanical forearm with no hand', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  assert.match(source, /Left arm is a heavy claw; right arm is visibly fused to a steel grenade launcher/);
  assert.match(source, /Small, riveted elbow guard and a reinforced cuff/);
  assert.match(source, /Layered shoulder and forearm plates follow the launcher-side arm/);
  assert.match(source, /Cannon feed block and heat-sink ribs sit above the forearm receiver/);
  assert.match(source, /integrated cannon is the terminal tool/);
  assert.doesNotMatch(source, /Mechanical gripping hand/);
  assert.doesNotMatch(source, /ctx\.strokeStyle='#a18b78';ctx\.lineWidth=18/);
  const bruteBlock = source.slice(source.indexOf('if(brute){'), source.indexOf('// Mutant hunter:', source.indexOf('if(brute){')));
  assert.doesNotMatch(bruteBlock, /ctx\.scale\(-1,1\)/);
  assert.doesNotMatch(source, /purpose-built metallic prosthesis/);
  assert.doesNotMatch(source, /★|☆/);
});

test('outer-window frame overdraw now retains a visible masonry gap from entrance portals', async () => {
  const source = await readFile(new URL('../js/modules/world/building-generation.js', import.meta.url), 'utf8');
  assert.match(source, /side === 'left' \? 8 : blueprint\.w - 8/);
  const { createBuildingBlueprint } = await import('../js/modules/world/building-generation.js');
  const { createExteriorWindowObjects } = await import('../js/modules/world/exterior-window-system.js');
  for (let type = 0; type <= 9; type++) {
    const building = createBuildingBlueprint(1000 + type, 200, type, 590, () => .5);
    const panes = createExteriorWindowObjects(building);
    if (building.floorYs.length < 2) assert.equal(panes.length, 0, `${building.archetype} has no single-storey exterior windows`);
    for (const pane of panes) {
      assert.ok(pane.floorIndex >= 1, `${building.archetype} pane only appears on an upper storey`);
      for (const door of building.doors.filter(item => item.outer && item.floor === pane.floorIndex)) {
        const paneLeft = pane.x - building.x - 2;
        const paneRight = pane.x - building.x + pane.w + 2;
        const doorLeft = door.x - door.width / 2 - 5;
        const doorRight = door.x + door.width / 2 + 5;
        const gap = Math.max(0, Math.max(paneLeft - doorRight, doorLeft - paneRight));
        assert.ok(gap >= 4, `${building.archetype} visual pane/door clearance: ${gap}px`);
      }
    }
  }
});

test('perception events carry typed coordinates, source, range and TTL; hearing produces an uncertain search area', () => {
  const bus = createPerceptionEventBus();
  const emitted = bus.emit({ type: 'noise', kind: 'footstep', x: 120, y: 540,
    floorY: 590, source: 'player', range: 520, ttl: 3.4 });
  assert.equal(Object.isFrozen(emitted), true);
  assert.deepEqual([emitted.type, emitted.x, emitted.y, emitted.floorY, emitted.source, emitted.range, emitted.ttl],
    ['noise', 120, 540, 590, 'player', 520, 3.4]);
  const soldier = { type: 0, x: 360, y: 590, w: 42, h: 78, alerted: false };
  assert.equal(reportEnemiesToNoise([soldier], emitted), 1);
  assert.equal(soldier.awarenessState, 'search');
  assert.equal(soldier.lastKnownPlayer, undefined);
  assert.notEqual(soldier.investigateX, emitted.x, 'hearing estimates a sector rather than the emitter coordinate');
});

test('a bullet whizz alerts a nearby enemy without granting exact player coordinates', () => {
  const player = { x: 100, y: 590, w: 42, h: 86 };
  const enemy = { type: 0, x: 245, y: 590, w: 42, h: 78 };
  const heard = reportEnemyNearMiss(enemy, player, { shot: { x: 220, y: 530, vx: 18, vy: -2, floorY: 590 } });
  assert.equal(enemy.awarenessState, 'alert');
  assert.ok(heard.radius >= 105);
  assert.equal(enemy.lastKnownPlayer, null);
  assert.ok(Math.abs(enemy.investigateX - (player.x + player.w * .5)) > 1);
});

test('enemy contact is resolved by moving the enemy to a free side, never by locking player motion', () => {
  const playerBox = { x: 150, y: 520, w: 42, h: 70 };
  const enemy = { x: 152, y: 590, floorY: 590, w: 42, h: 70 };
  const cover = { x: 140, w: 80, h: 50, blocksActors: true };
  const blockers = [
    { x: 108, y: 590, floorY: 590, w: 42, h: 70, dead: false },
    { x: 192, y: 590, floorY: 590, w: 42, h: 70, dead: false }
  ];
  const before = { ...playerBox };
  assert.equal(resolveEnemyPlayerContact(enemy, playerBox, { covers: [cover], enemies: [enemy, ...blockers] }), true);
  const enemyBox = { x: enemy.x, y: 520, w: enemy.w, h: enemy.h };
  const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  assert.equal(intersects(enemyBox, playerBox), false);
  assert.equal(intersects(enemyBox, { x: cover.x, y: 540, w: cover.w, h: 50 }), false);
  assert.deepEqual(playerBox, before, 'player position is never pushed or frozen by flank contact');
  assert.ok(Math.abs(enemy.x - 152) > 24, 'a blocked immediate exit triggers a wider free-position search');
  assert.equal(resolveEnemyPlayerContact({ ...enemy, x: 500 }, playerBox), false);
});

test('pickup placement avoids obstacle volumes and only permits an explicitly supporting platform', () => {
  const obstacle = { type: 'crate', x: 90, y: 500, w: 70, h: 90 };
  const pickup = { x: 104, y: 540, w: 28, h: 28, kind: 'ammo' };
  assert.equal(isPickupPlacementClear(pickup, { obstacles: [obstacle], covers: [], ground: 590 }), false);
  const placed = findPickupPlacement(pickup, { obstacles: [obstacle], covers: [], ground: 590, searchRadius: 180, searchStep: 12 });
  assert.ok(placed);
  assert.equal(isPickupPlacementClear(placed, { obstacles: [obstacle], covers: [], ground: 590 }), true);
  const platform = { id: 'lift-a', type: 'fortress_lift', x: 80, w: 130, h: 30, platformY: 500 };
  const elevated = { x: 122, y: 470, w: 28, h: 28, kind: 'health', platformId: 'lift-a' };
  assert.equal(isPickupPlacementClear(elevated, { obstacles: [platform], covers: [], ground: 590 }), true);
  assert.equal(isPickupPlacementClear({ ...elevated, platformId: null }, { obstacles: [platform], covers: [], ground: 590 }), false);
});

test('Tesla Gun destroys a searchlight when the ray reaches it before other targets', () => {
  const light = { type: 'searchlight', x: 120, y: 500, w: 60, h: 90, floorY: 590, dead: false, hp: 4 };
  const player = { x: 0, y: 590, w: 42, h: 80, facing: 1, floorIndex: 0, reloadTimer: 0, panzerLoadTimer: 0, crouch: false };
  const game = { state: 'playing', player, weapons: weapons.map(item => ({ ...item })), weaponIndex: 6,
    attackCooldown: 0, enemies: [], obstacles: [light], keys: {}, visualFx: [], muzzleFlashes: [],
    bullets: [], score: 0, notice: '', mouseAimActive: false, mouseAim: null };
  const actions = createPlayerActions({ game, ground: 590,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (_ground, floor) => 590 - floor * 193,
    getPlayerMuzzlePose: () => ({ pivotX: 40, pivotY: 550, originX: 50, originY: 548 }),
    segmentBlockedByWorld: () => false, addParticles: quiet, sfxTesla: quiet });
  actions.shoot();
  assert.equal(light.dead, true);
  assert.equal(light.hp, 0);
  assert.match(game.notice, /ПРОЖЕКТОР УНИЧТОЖЕН/);
});

test('stone throw is a separate decoy action with its own short-range cue', () => {
  const events = [];
  const visuals = [];
  const player = { x: 100, y: 590, w: 42, h: 86, facing: 1, floorIndex: 0, onGround: true, crouch: false };
  const game = { state: 'playing', player, gameClock: 2, weapons: weapons.map(item => ({ ...item })),
    weaponIndex: 0, attackCooldown: 0, meleeCooldown: 0, bullets: [], keys: {}, visualFx: [], muzzleFlashes: [] };
  const actions = createPlayerActions({ game, ground: 590,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (_ground, floor) => 590 - floor * 193,
    emitNoise: event => events.push(event), emitVisual: event => visuals.push(event), tone: quiet });
  assert.equal(actions.throwStone(), true);
  assert.equal(game.bullets[0].kind, 'thrownStone');
  assert.equal(game.bullets[0].damage, 0);
  assert.equal(game.bullets[0].launched, false);
  assert.equal(game.bullets[0].releaseDelay, .32);
  assert.equal(events[0].kind, 'stone-throw');
  assert.equal(events[0].source, 'player');
  assert.equal(events[0].radius, 95);
  assert.equal(visuals[0].kind, 'stone-throw');
});

test('the three-storey Black Sun Keep guarantees the secret archive and the document achievement', () => {
  const game = { buildingSerial: 0, buildings: [], obstacles: [], covers: [], pickups: [], enemies: [],
    weapons: weapons.map(item => ({ ...item })), notice: '', score: 0, visualFx: [], gameClock: 0 };
  const population = createBuildingPopulationSystem({ game, width: 1280, ground: 590,
    random: () => .5, createBuildingBlueprint, chooseBuildingType: () => 6, spawnEnemy: () => null,
    rand: () => 0 });
  population.spawnBuilding(6, 0);
  const building = game.buildings[0];
  const wall = game.obstacles.find(item => item.type === 'secret_weak_wall');
  const documents = game.pickups.filter(item => item.kind === 'secret_documents');
  assert.ok(building.secretRoom);
  assert.equal(building.secretRoom.floor, 2);
  assert.ok(wall && wall.hp > 0);
  assert.equal(documents.length, 1);
  assert.equal(documents[0].guaranteed, true);
  assert.ok(documents[0].x > building.x + building.secretRoom.left);
  assert.ok(documents[0].x + documents[0].w < building.x + building.secretRoom.right);

  const sounds = [];
  const archive = createSecretArchiveSystem({ game, emitNoise: event => sounds.push(event), addParticles: quiet, tone: quiet });
  archive.damageSecretWall(wall, { kind: 'rail', damage: 9 }, { x: wall.x + 8, y: wall.y + 60 });
  assert.equal(wall.dead, true);
  assert.equal(building.secretRoom.wallDestroyed, true);
  assert.equal(sounds[0].kind, 'secret-wall-collapse');

  const storage = { value: null, getItem() { return this.value; }, setItem(_key, value) { this.value = value; }, removeItem() { this.value = null; } };
  const progression = createProgressionSystem(storage, () => new Date('2026-11-28T12:00:00.000Z'));
  const achievement = progression.recordAction('secret_documents');
  assert.equal(achievement.id, 'secret_archive');
  assert.ok(ACHIEVEMENT_DEFINITIONS.some(item => item.action === 'secret_documents'));
});

test('Blazkowicz keeps the earlier organic field-soldier silhouette with a short sandy haircut and detailed face', async () => {
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /function drawBlazkowiczFace/);
  assert.match(source, /square jaw|broad jaw/);
  assert.match(source, /blue eyes|#5b87a4/);
  assert.match(source, /Small fabric details|fabric seams/);
  assert.doesNotMatch(source, /function drawBlazkowiczFieldKit/);
  assert.match(source, /drawBlazkowiczFace\(0,0,1\)/);
  assert.match(source, /ctx\.translate\(x\+31,y-78\)/);
});

test('new Iron Horizon combat cue is bundled separately from the slower exploration score', async () => {
  const explorationPath = new URL('../assets/audio/Black_Sun_Citadel_Siege_Overture.mp3', import.meta.url);
  const exploration = await stat(explorationPath);
  assert.ok(exploration.size > 800_000);
  const audioSource = await readFile(new URL('../js/modules/audio/audio-manager.js', import.meta.url), 'utf8');
  assert.match(audioSource, /combat_theme\.mp3/);
  assert.doesNotMatch(audioSource, /IRON_HORIZON_Breach_Protocol\.mp3/);
});


test('thrown stone impact publishes a loud finite-life sound at the landing point', () => {
  const game = { bullets: [{ kind: 'thrownStone', type: 'thrownStone', x: 140, y: 586,
    vx: 7.4, vy: 0, gravity: .28, w: 9, h: 8, floorY: 590, life: 3.2, damage: 0, decoy: true }],
    enemies: [], enemyBullets: [], visualFx: [], player: { x: 80, y: 590, w: 42, h: 80 } };
  const noises = [];
  const system = createPlayerProjectileSystem({ game, ground: 590,
    advanceProjectile(projectile) { const previous = { x: projectile.x, y: projectile.y }; projectile.x += projectile.vx * .016; return previous; },
    sweptRect: () => ({ x: 0, y: 0, w: 0, h: 0 }), traceWorldImpact: () => null, resolveWorldImpact: () => {},
    getRailEnemyHits: () => [], classifyEnemyHit: () => null, damageEnemy: () => {}, detonatePanzerRocket: () => {},
    canRailPenetrateWorldImpact: () => false, registerRailObstaclePenetration: () => false,
    filterRailHitsBeforeImpact: () => [], registerRailEnemyHit: () => {}, addParticles: () => {},
    emitNoise: event => noises.push(event)
  });
  system.update(.016);
  assert.equal(noises.length, 1);
  assert.equal(noises[0].kind, 'stone-impact');
  assert.equal(noises[0].source, 'player');
  assert.equal(noises[0].range, 510);
  assert.equal(noises[0].ttl, 3.8);
  assert.equal(game.visualFx[0].kind, 'stoneImpact');
  assert.equal(game.bullets.length, 0, 'the rock is removed after its impact event');
});

test('a shotgun pellet can damage at most two different enemies on its path', () => {
  const enemies = [0, 1, 2].map(index => ({ type: 0, x: 100 + index * 55, y: 590, w: 40, h: 70,
    floorY: 590, dead: false, alerted: false, fireCooldown: 1 }));
  const pellet = { kind: 'shotgunPellet', x: 40, y: 545, vx: 100, vy: 0, w: 8, h: 4,
    floorY: 590, life: 1, damage: 1, color: '#d8d0b1' };
  const game = { bullets: [pellet], enemies, enemyBullets: [], visualFx: [], score: 0,
    player: { x: 0, y: 590, w: 42, h: 80 } };
  const hits = [];
  const system = createPlayerProjectileSystem({ game, ground: 590,
    advanceProjectile(projectile) { const previous = { x: projectile.x, y: projectile.y }; projectile.x += 150; return previous; },
    sweptRect: (x1, y1, x2, y2, w, h) => ({ x: x1, y: y1, w: x2 - x1 + w, h }),
    traceWorldImpact: () => null, resolveWorldImpact: () => {}, getRailEnemyHits: () => [],
    classifyEnemyHit: () => 'body', damageEnemy: (enemy, amount) => hits.push({ enemy, amount }),
    detonatePanzerRocket: () => {}, canRailPenetrateWorldImpact: () => false,
    registerRailObstaclePenetration: () => false, filterRailHitsBeforeImpact: () => [],
    registerRailEnemyHit: () => {}, addParticles: () => {}
  });
  system.update(.016);
  assert.equal(hits.length, 2);
  assert.equal(new Set(hits.map(hit => hit.enemy)).size, 2);
  assert.equal(pellet.enemyHitCount, 2);
  assert.equal(pellet.life, 0);
});

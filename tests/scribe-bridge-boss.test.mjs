import test from 'node:test';
import assert from 'node:assert/strict';
import { createScribeBridgeBossSystem } from '../js/modules/story/scribe-bridge-boss.js';
import { createEnemyDeathSystem } from '../js/modules/enemies/enemy-death.js';
import { getEnemyHitboxes } from '../js/modules/combat/combat-hitboxes.js';
import { collectWeaponPickup } from '../js/modules/weapons/weapon-inventory.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { createCampaignSaveSystem, CAMPAIGN_SAVE_VERSION } from '../js/modules/story/campaign-save.js';
import { createProgressionSystem } from '../js/modules/progression/progression-system.js';
import { getEnemyArchetype } from '../js/modules/enemies/enemy-archetypes.js';

const overlaps = (a, b) => !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function makeEncounter(mode = 'story', { progressionSystem = null, onAchievementUnlocked = () => {} } = {}) {
  const save = { boss: { scribeSpawned: false, scribeDefeated: false, phaseTwoStarted: false,
    phaseTwoCompleted: false, scribeHp: 60, preBattleCrateOpened: false,
    blackSunCrateOpened: false, ghostsSpawned: 0 } };
  const player = { x: 900, y: 490, w: 42, h: 72, hp: 3, maxHp: 5, armor: 0, maxArmor: 100,
    weaponThrown: false, weaponPickupGlareTimer: 0, blackSunPhaseActive: false, blackSunPhaseRemaining: 0 };
  const deck = { id: 'chapter1-river-bridge', x: 800, y: 390, w: 900, h: 245, platformY: 490, active: true };
  const game = { mode, player, distance: 7900, worldSpeed: 0, notice: '', gameClock: 0,
    enemies: [], obstacles: [], pickups: [], enemyBullets: [], visualFx: [], particles: [],
    unlocked: [true, false, false, false, false, false, false], weaponIndex: 0,
    weapons: Array.from({ length: 7 }, (_, index) => ({ kind: index === 5 ? 'rail' : index === 6 ? 'tesla' : 'weapon',
      ammo: index === 5 ? 1 : 0, mag: index === 5 ? 1 : 45, maxAmmo: index === 5 ? 4 : 45, reloads: 0 })) };
  const storyRuntime = { getCampaignSave: () => save, debug: { setBossState: patch => { Object.assign(save.boss, patch); return save.boss; } } };
  const river = { getBridgeScene: () => ({ active: deck.active, deck, platformY: deck.platformY, riverCrossed: false }) };
  const spawned = [];
  const spawnEnemy = (offset, type, meta = {}) => {
    const dimensions = type === 10 ? { w: 48, h: 54 } : type === 13 ? { w: 96, h: 112 } : { w: 90, h: 92 };
    const enemy = { id: `summon-${spawned.length}`, type, x: meta.x ?? (1280 + offset), y: meta.floorY ?? 490,
      floorY: meta.floorY ?? 490, w: dimensions.w, h: dimensions.h, hp: 20, maxHp: 20,
      dead: false, buildingId: null, ...meta };
    game.enemies.push(enemy); spawned.push(enemy); return enemy;
  };
  const system = createScribeBridgeBossSystem({ game, storyRuntime, river, spawnEnemy,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    rectHit: overlaps, addParticles: (...args) => game.particles.push(args), tone: () => {},
    setNotice: message => { game.notice = message; }, ground: 590, progressionSystem, onAchievementUnlocked });
  return { game, save, player, deck, system, spawned };
}

function openPreBattleCrate(encounter) {
  encounter.system.update(0);
  const crate = encounter.game.obstacles.find(item => item.id === 'chapter1-scribe-prebattle-supplies');
  assert.ok(crate, 'pre-fight supply crate appears on the lowered bridge');
  assert.equal(encounter.system.handleInteract(), true);
  assert.equal(encounter.save.boss.preBattleCrateOpened, true);
  return crate;
}

test('Scribe is a Story-only bridge boss with 60 HP and waits for the lowered bridge and supply crate', () => {
  const story = makeEncounter('story');
  openPreBattleCrate(story);
  story.system.update(0);
  const boss = story.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  assert.ok(boss);
  assert.equal(boss.type, 14);
  assert.equal(boss.hp, 60);
  assert.equal(boss.maxHp, 60);
  assert.equal(story.player.storyBossLock.active, true);
  assert.ok(story.player.storyBossLock.maxDistance - story.player.storyBossLock.minDistance > 50,
    'the full 850px bridge arena remains playable; the lock is derived from deck endpoints');
  assert.equal(story.player.storyBossLock.leftWorldX, story.deck.x + 38);
  assert.equal(story.player.storyBossLock.rightWorldX, story.deck.x + story.deck.w - 38);
  assert.ok(getEnemyHitboxes(boss).body && getEnemyHitboxes(boss).head, 'boss is hittable by the shared projectile hitbox pipeline');

  const endless = makeEncounter('endless');
  endless.system.update(0);
  assert.equal(endless.game.enemies.length, 0);
  assert.equal(endless.game.obstacles.length, 0);
  assert.throws(() => endless.system.debugSpawn(), /Story Mode only/);
});

test('Scribe encounter also starts from the authored bridge entrance marker if the supply crate is skipped', () => {
  const encounter = makeEncounter();
  encounter.system.update(0);
  encounter.player.x = encounter.deck.x + 540;
  encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  assert.ok(boss, 'reaching the bridge encounter marker must not leave the boss encounter permanently dormant');
  assert.equal(encounter.save.boss.scribeSpawned, true);
});

test('pre-fight supply crate unlocks Rail Cannon with two charges, ammo belt, one health and armor', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter);
  assert.equal(encounter.game.unlocked[5], true);
  assert.equal(encounter.game.weapons[5].ammo, 2);
  assert.equal(encounter.game.weaponIndex, 5);
  assert.deepEqual(encounter.game.pickups.map(item => item.kind), ['ammo_belt', 'health', 'armor']);
  assert.equal(encounter.player.weaponThrown, false);
});

test('Scribe attacks with Veil orbs, shields itself and allies, and uses temporary invulnerable phase shifts', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter);
  encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  assert.ok(encounter.game.enemies.some(enemy => enemy.storyBossSummon && enemy.type === 13), 'a Sniffer is summoned from behind the player');
  assert.equal(boss.scribeShieldActive, true, 'Scribe can shield itself even before a nearby ally is present');
  encounter.system.update(2.5);
  const shadowOrb = encounter.game.enemyBullets.find(bullet => bullet.type === 'scribeShadow' && bullet.ownerId === 'chapter1-scribe-boss');
  assert.ok(shadowOrb);
  assert.equal(shadowOrb.r, 10, 'projectile collision radius matches its 20x20 shadow orb visual');
  assert.equal(boss.scribePhaseShiftActive, false);
  encounter.system.update(2.4);
  assert.equal(boss.scribePhaseShiftActive, true);
  assert.ok(boss.scribeAfterimageTimer > 0);
  assert.ok(['UMBRA VIGILAT.', 'SCUTUM TENEBRIS!', 'NON TRANSIBIS.',
    'Knie nieder.', 'Du gehörst mir.', 'Haltet die Stellung!'].includes(boss.scribeDialogue));
});

test('Scribe shield blocks ordinary damage, Rail Cannon pierces it, and Veil phase blocks even Rail', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter); encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  const death = createEnemyDeathSystem({ awardDeathRewards: () => { throw new Error('story boss must not use ordinary enemy rewards'); } });
  boss.scribePhaseShiftActive = false; boss.scribeShieldActive = true;
  const blocked = death.damageEnemy(boss, 12, 'bullet');
  assert.equal(blocked.blocked, 'scribe-shield');
  assert.equal(boss.hp, 60);
  const rail = death.damageEnemy(boss, 12, 'rail');
  assert.equal(rail.applied, 12);
  assert.equal(boss.hp, 48);
  boss.scribePhaseShiftActive = true;
  const phaseBlocked = death.damageEnemy(boss, 12, 'rail');
  assert.equal(phaseBlocked.blocked, 'phase-shift');
  assert.equal(boss.hp, 48);
});

test('at half health Scribe moves to the Black Sun dimension for 15 seconds and spawns exactly 15 Geists', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter); encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  boss.scribePhaseShiftActive = false; boss.hp = 30;
  encounter.system.update(.1);
  assert.equal(encounter.save.boss.phaseTwoStarted, true);
  assert.equal(encounter.player.blackSunPhaseActive, true);
  assert.equal(encounter.player.blackSunPhaseActive, true, 'the renderer reads Black Sun state from the extensible player actor');
  assert.ok(encounter.game.obstacles.some(item => item.id === 'chapter1-scribe-blacksun-supplies'));
  for (let i = 0; i < 15; i += 1) encounter.system.update(.87);
  assert.equal(encounter.save.boss.ghostsSpawned, 15);
  assert.equal(encounter.spawned.filter(enemy => enemy.type === 10 && enemy.storyBossId === 'chapter1-scribe-boss').length, 15);
  assert.ok(encounter.player.blackSunPhaseRemaining > 0 && encounter.player.blackSunPhaseRemaining < 15);
  assert.equal(encounter.game.pickups.length, 3, 'the first crate supplies remain on the bridge; Tesla crate has not been opened');
  const blackSunCrate = encounter.game.obstacles.find(item => item.id === 'chapter1-scribe-blacksun-supplies');
  encounter.player.x = blackSunCrate.x - 4;
  assert.equal(encounter.system.handleInteract(), true);
  assert.equal(encounter.save.boss.blackSunCrateOpened, true);
  assert.equal(encounter.game.unlocked[6], true);
  assert.equal(encounter.game.weaponIndex, 6);
  assert.deepEqual(encounter.game.pickups.slice(-3).map(item => item.kind), ['ammo_belt', 'health', 'armor']);
  encounter.system.update(3);
  assert.equal(encounter.player.blackSunPhaseActive, false);
  assert.equal(encounter.save.boss.phaseTwoCompleted, true);
  assert.equal(encounter.player.blackSunPhaseActive, false);
  assert.ok(boss.scribeEmpowered, 'the Scribe retains energy gathered under the shield');
  for (let i = 0; i < 6; i += 1) encounter.system.update(.55);
  assert.equal(encounter.game.enemyBullets.filter(bullet => bullet.type === 'scribeShadowTrail').length, 2,
    'the empowered phase opens with a paired shadow volley after its reposition window');
});

test('Black Sun encounter never adds properties to a non-extensible game state', () => {
  const encounter = makeEncounter();
  Object.preventExtensions(encounter.game);
  openPreBattleCrate(encounter); encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  boss.scribePhaseShiftActive = false; boss.hp = 30;
  assert.doesNotThrow(() => encounter.system.update(.1));
  assert.equal(encounter.player.blackSunPhaseActive, true);
  assert.equal(Object.hasOwn(encounter.game, 'blackSunWorldActive'), false);
});

test('boss death clears the bridge arena lock and removes controlled summons and owner projectiles', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter); encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  assert.ok(encounter.player.storyBossLock);
  const death = createEnemyDeathSystem({ awardDeathRewards: () => { throw new Error('boss reward must use the story boss commit'); } });
  boss.scribeShieldActive = false; boss.scribePhaseShiftActive = false;
  death.damageEnemy(boss, 60, 'rail');
  assert.equal(boss.dead, true);
  encounter.game.enemyBullets.push({ ownerId: 'chapter1-scribe-boss', dead: false, life: 3 });
  encounter.system.update(0);
  assert.equal(encounter.save.boss.scribeDefeated, true);
  assert.ok(encounter.game.pickups.some(pickup => pickup.kind === 'thulian_medallion'),
    'Story boss defeat drops the empty Thulian medallion');
  assert.equal(encounter.player.storyBossLock, null);
  assert.equal(encounter.player.blackSunPhaseActive, false);
  assert.equal(encounter.game.enemyBullets.some(item => item.ownerId === 'chapter1-scribe-boss'), false);
  assert.ok(encounter.game.enemies.filter(enemy => enemy.storyBossId === 'chapter1-scribe-boss' && enemy !== boss).every(enemy => enemy.dead));
});

test('shared Rail Cannon pickup now grants two charges rather than one', () => {
  const weapons = [{}, { }, { }, {}, {}, { kind: 'rail', mag: 1, ammo: 0, maxAmmo: 4 }];
  const unlocked = [true, false, false, false, false, false];
  const player = { weaponThrown: false };
  assert.equal(collectWeaponPickup({ weaponIndex: 5, weapons, unlocked, player }), true);
  assert.equal(weapons[5].ammo, 2);
});

test('WolfGame Endless debug encounter opens its Rail crate, spawns the visible Scribe and defeats it once for the global achievement', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const progression = createProgressionSystem(storage, () => new Date('2026-12-06T12:00:00.000Z'));
  const notifications = [];
  const encounter = makeEncounter('endless', { progressionSystem: progression, onAchievementUnlocked: item => notifications.push(item) });

  const spawned = encounter.system.debugSpawnEndless();
  assert.ok(spawned.deck.debugOnly);
  assert.equal(spawned.crate.id, 'chapter1-scribe-prebattle-supplies');
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossManaged && enemy.type === 14);
  assert.ok(boss, 'debug spawn must insert a live type-14 Scribe actor immediately, without a crate interaction');
  assert.equal(spawned.actor, boss);
  assert.equal(encounter.system.getSnapshot().active, true);
  assert.equal(encounter.system.getSnapshot().spawned, true);
  const repeated = encounter.system.debugSpawnEndless();
  assert.equal(repeated.actor, boss, 'repeating the debug command reuses the active boss');
  assert.equal(encounter.game.enemies.filter(enemy => enemy.storyBossManaged && enemy.type === 14).length, 1,
    'the debug command must not create duplicate Scribe actors');
  assert.equal(encounter.system.handleInteract(), true, 'the optional Endless Rail crate is still usable with the shared E interaction');
  assert.equal(encounter.game.unlocked[5], true);
  assert.equal(encounter.game.weapons[5].ammo, 2);
  encounter.system.update(0);
  assert.deepEqual(getEnemyArchetype(14), { family: 'boss', subtype: 'scribe', role: 'veil-caster', unique: true });
  const hitboxes = getEnemyHitboxes(boss);
  assert.ok(hitboxes.head && hitboxes.body);
  assert.ok(hitboxes.head.y < hitboxes.body.y, 'boss head and robe hitboxes are aligned with its tall silhouette');

  boss.scribeShieldActive = false;
  boss.scribePhaseShiftActive = false;
  const death = createEnemyDeathSystem({ awardDeathRewards: () => { throw new Error('Scribe must commit through the story-boss reward path'); } });
  assert.equal(death.damageEnemy(boss, 60, 'rail').lethal, true);
  encounter.system.update(0);
  encounter.system.update(0);
  const achievement = progression.getAchievements().find(item => item.id === 'scribe_slayer');
  assert.equal(achievement.unlocked, true);
  assert.equal(notifications.length, 1, 'boss achievement notification is delivered exactly once');
  assert.equal(notifications[0].id, 'scribe_slayer');
});

test('type-14 Story boss is excluded from the procedural enemy update/type lookup path', async () => {
  const { readFile } = await import('node:fs/promises');
  const updateSource = await readFile(new URL('../js/modules/enemies/enemy-update-system.js', import.meta.url), 'utf8');
  const skipAt = updateSource.indexOf("if (enemy.storyBossManaged === true) continue;");
  assert.ok(skipAt >= 0, 'boss-managed actor must bypass the normal enemy update loop');
  assert.ok(skipAt < updateSource.indexOf('enemyTypes[enemy.type].range'), 'boss bypass occurs before the fixed enemyTypes lookup');
  const hitboxes = getEnemyHitboxes({ type: 14, x: 100, y: 490, w: 88, h: 166, attackPhase: 0 });
  assert.deepEqual(hitboxes.head, { x: 121, y: 321, w: 46, h: 48 });
  assert.deepEqual(hitboxes.body, { x: 107, y: 362, w: 74, h: 126 });
});

test('R40 campaign saves migrate to the Scribe boss schema without losing existing campaign flags', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const legacy = { version: 4, chapterId: 'chapter-1', phase: 'riverCrossed', alertState: 'EVACUATION',
    main: { rocketDestroyed: true }, escape: { riverCrossed: false }, bridgeProgress: 1,
    completedObjectives: ['destroy-v2'], ending: { chapterComplete: false } };
  values.set('escape-from-castle-wolfenstein.campaign.v1', JSON.stringify(legacy));
  const system = createCampaignSaveSystem({ storage });
  const save = system.reload();
  assert.equal(CAMPAIGN_SAVE_VERSION, 5);
  assert.equal(save.version, 5);
  assert.equal(save.main.rocketDestroyed, true);
  assert.equal(save.boss.scribeHp, 60);
  assert.equal(save.boss.scribeDefeated, false);
  assert.deepEqual(save.completedObjectives, ['destroy-v2']);
});


test('Scribe shadow orb uses shared projectile collision and applies the explicit Veil damage cause', () => {
  const player = { x: 200, y: 590, w: 42, h: 72, invuln: 0, crouch: false };
  const bullet = { type: 'scribeShadow', ownerType: 14, ownerId: 'chapter1-scribe-boss', x: 210, y: 545,
    vx: 0, vy: 0, w: 20, h: 20, r: 10, damage: 1.5, floorY: 590, life: 3.2, dead: false };
  const game = { player, covers: [], obstacles: [], enemyBullets: [bullet], hazards: [], visualFx: [], damageCooldown: 0 };
  const hurtCalls = [];
  const system = createEnemyProjectileSystem({ game, ground: 590, width: 1280, height: 720,
    getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getPlayerFloor: () => 590, rectHit: overlaps,
    advanceProjectile: (item, dt) => { item.x += item.vx * dt * 60; item.y += item.vy * dt * 60; item.life -= dt; },
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false,
    hurt: (...args) => hurtCalls.push(args), addParticles: () => {}, tone: () => {}, applyBlast: () => {} });
  system.update(.016);
  assert.equal(bullet.dead, true);
  assert.deepEqual(hurtCalls[0], [1.5, 'shadow']);
  assert.ok(game.visualFx.some(effect => effect.kind === 'scribeShadowImpact'));
});


test('Scribe dialogue lines map one-to-one to the six bundled voice files', async () => {
  const { readFile } = await import('node:fs/promises');
  const boss = await readFile(new URL('../js/modules/story/scribe-bridge-boss.js', import.meta.url), 'utf8');
  const audio = await readFile(new URL('../js/modules/audio/audio-manager.js', import.meta.url), 'utf8');
  for (const [line, index] of [
    ['UMBRA VIGILAT.', 0], ['SCUTUM TENEBRIS!', 1], ['NON TRANSIBIS.', 2],
    ['Knie nieder.', 3], ['Du gehörst mir.', 4], ['Haltet die Stellung!', 5]
  ]) {
    assert.match(boss, new RegExp(`line: '${line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}', voice: ${index}`));
  }
  assert.match(audio, /umbra-vigilat\.wav', 'scutum-tenebris\.wav', 'non-transibis\.wav'/);
  assert.match(audio, /knie-nieder\.wav', 'du-gehoerst-mir\.wav', 'haltet-die-stellung\.wav'/);
});

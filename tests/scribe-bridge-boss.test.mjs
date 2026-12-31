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
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { getTeslaHitDamage } from '../js/modules/player/player-actions.js';
import { createPlayerProjectiles } from '../js/modules/player/player-combat.js';
import { clampWorldSpeedToStoryBossArena } from '../js/modules/player/player-update-system.js';

const overlaps = (a, b) => !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function makeEncounter(mode = 'story', { progressionSystem = null, onAchievementUnlocked = () => {}, playVoice = () => {} } = {}) {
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
    setNotice: message => { game.notice = message; }, ground: 590, progressionSystem, onAchievementUnlocked, playVoice });
  return { game, save, player, deck, system, spawned, storyRuntime, river, spawnEnemy };
}

function openPreBattleCrate(encounter) {
  encounter.system.update(0);
  const crate = encounter.game.obstacles.find(item => item.id === 'chapter1-scribe-prebattle-supplies');
  assert.ok(crate, 'pre-fight supply crate appears on the lowered bridge');
  encounter.player.x = crate.x + crate.w * .5 - encounter.player.w * .5;
  encounter.player.y = crate.floorY;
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
    'the complete long bridge arena remains playable; the lock is derived from deck endpoints');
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

test('an active Scribe is rehydrated into the visible bridge scene after a save reload', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter);
  encounter.system.update(0);
  const original = encounter.game.enemies.find(enemy => enemy.type === 14 && enemy.storyBossId === 'chapter1-scribe-boss');
  assert.ok(original);
  assert.equal(encounter.save.boss.scribeSpawned, true);
  assert.equal(encounter.save.boss.scribeDefeated, false);
  original.hp = 37;
  encounter.save.boss.scribeHp = 37;
  encounter.game.enemies = encounter.game.enemies.filter(enemy => enemy !== original);
  // Simulate Continue restoring the player to the normal camera anchor while
  // the authored bridge set-piece and CampaignSave boss flags remain present.
  encounter.player.x = 210;
  encounter.player.y = encounter.deck.platformY;
  const restored = createScribeBridgeBossSystem({ game: encounter.game,
    storyRuntime: encounter.storyRuntime, river: encounter.river, spawnEnemy: encounter.spawnEnemy,
    playerBox: () => ({ x: encounter.player.x, y: encounter.player.y - encounter.player.h,
      w: encounter.player.w, h: encounter.player.h }), rectHit: overlaps,
    addParticles: () => {}, tone: () => {}, setNotice: message => { encounter.game.notice = message; }, ground: 590 });
  restored.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.type === 14 && enemy.storyBossId === 'chapter1-scribe-boss');
  assert.ok(boss, 'restore must rebuild the story-managed Scribe actor if the world snapshot omitted it');
  assert.equal(boss.hp, 37);
  assert.ok(boss.x >= 0 && boss.x < 1280, `rehydrated Scribe must be in the camera view (x=${boss.x})`);
  assert.equal(boss.dead, false);
  assert.equal(encounter.player.storyBossLock?.active, true);
});

test('Scribe arena movement bounds follow the scrolling bridge instead of freezing the player', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter);
  encounter.system.update(0);
  const first = { ...encounter.player.storyBossLock };
  // Move the deck left by 100 world pixels while the camera advances the
  // matching 7.5 metres. Its world-distance boundaries must remain stable.
  encounter.deck.x -= 100;
  encounter.game.distance += 7.5;
  encounter.game.worldSpeed = 5;
  encounter.system.update(1 / 60);
  const refreshed = encounter.player.storyBossLock;
  assert.ok(Math.abs(refreshed.minDistance - first.minDistance) < 1e-8);
  assert.ok(Math.abs(refreshed.maxDistance - first.maxDistance) < 1e-8);
  clampWorldSpeedToStoryBossArena(encounter.game, 1 / 60);
  assert.equal(encounter.game.worldSpeed, 5, 'the stale arena clamp no longer zeros valid forward movement');
});

test('resetting the Scribe encounter clears summon cadence and the next Sniffer still spawns beyond the viewport', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter);
  encounter.system.update(0);
  assert.equal(encounter.spawned[0]?.type, 13);
  encounter.system.update(1.4);
  encounter.system.resetForRun();
  encounter.storyRuntime.debug.setBossState({ scribeSpawned: false, scribeDefeated: false,
    phaseTwoStarted: false, phaseTwoCompleted: false, scribeHp: 60, preBattleCrateOpened: false,
    blackSunCrateOpened: false, ghostsSpawned: 0 });
  openPreBattleCrate(encounter);
  encounter.system.update(0);
  const nextSniffer = encounter.spawned.at(-1);
  assert.equal(nextSniffer.type, 13);
  assert.equal(nextSniffer.allowVisibleSpawn, false);
  assert.ok(nextSniffer.x > 1280, `the reset encounter summon is beyond the viewport (x=${nextSniffer.x})`);
});

test('Scribe voice lines are unique per encounter and never fire as a rapid repeating loop', () => {
  const voiceEvents = [];
  const encounter = makeEncounter('story', { playVoice: index => voiceEvents.push(index) });
  openPreBattleCrate(encounter);
  encounter.system.update(0);
  // Let shield, orb, teleport and dual-orb attack cycles run several times.
  for (let frame = 0; frame < 240; frame += 1) encounter.system.update(1 / 12);
  assert.ok(voiceEvents.length > 0);
  assert.equal(new Set(voiceEvents).size, voiceEvents.length, 'each authored line is spoken at most once per encounter');
  assert.ok(voiceEvents.length <= 6, 'voice events are bounded by the six authored MP3 lines');
});

test('pre-fight supply crate is enlarged and unlocks Rail Cannon with two charges, ammo belt, health and armor', () => {
  const encounter = makeEncounter();
  const crate = openPreBattleCrate(encounter);
  assert.equal(crate.w, 88);
  assert.equal(crate.h, 62);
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
  assert.ok(encounter.game.enemies.some(enemy => enemy.storyBossSummon && enemy.type === 13), 'a Sniffer is summoned for the encounter');
  const summonMeta = encounter.spawned[0];
  assert.equal(summonMeta.allowVisibleSpawn, false, 'the spawn request forbids placement in the visible viewport');
  assert.ok(summonMeta.x > 1280, 'the Sniffer enters from beyond the right edge rather than popping behind the Scribe');
  assert.equal(boss.aim, 0, 'the neutral attack bar is idle until a telegraph begins');
  assert.equal(boss.scribeShieldActive, true, 'Scribe can shield itself even before a nearby ally is present');
  encounter.system.update(.85);
  assert.equal(boss.scribeAttackWarning?.kind, 'shadow-orb', 'the Scribe displays a countdown before casting its first orb');
  assert.ok(boss.scribeAttackWarning.remaining > 0 && boss.scribeAttackWarning.remaining <= 1.55);
  assert.ok(boss.aim > 0 && boss.aim <= 3, 'Scribe warning state drives the same generic progress meter used by other enemies');
  // The initial Sniffer appears at encounter start; the next controlled ally is scheduled at 3.25s.
  encounter.system.update(2.5);
  const looperSummon = encounter.spawned.find(enemy => enemy.type === 9);
  assert.ok(looperSummon, 'the next summon is a Looper');
  assert.equal(looperSummon.allowVisibleSpawn, false);
  assert.ok(looperSummon.x > 1280, 'Looper placement is behind the invisible screen boundary, not beside the boss');
  const shadowOrb = encounter.game.enemyBullets.find(bullet => bullet.type === 'scribeShadow' && bullet.ownerId === 'chapter1-scribe-boss');
  assert.ok(shadowOrb);
  assert.equal(shadowOrb.r, 10, 'projectile collision radius matches its 20x20 shadow orb visual');
  assert.equal(boss.scribePhaseShiftActive, false);
  encounter.system.update(2.4);
  assert.equal(boss.scribePhaseShiftActive, true);
  assert.ok(boss.scribeAfterimageTimer > 0);
  assert.equal(boss.dialogueTimer, 0, 'dialogue UI expires instead of leaving stale lines on screen');
  encounter.system.update(3);
  assert.ok([
    'Du bist weit gekommen, Blazkowicz. Doch diese Brücke wird dein Grab.',
    'Du wirst diese Brücke niemals lebend verlassen.', 'Knie nieder! Die Nachtsonne erwacht!',
    'UMBRA VIGILAT.', 'SCUTUM TENEBRIS!', 'NON TRANSIBIS.'
  ].includes(boss.scribeDialogue), 'a new unique line can play after the minimum voice gap');
});

test('Scribe shield blocks ordinary rounds but Rail, Tesla and Panzerfaust damage it; Veil phase blocks all', () => {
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
  const tesla = death.damageEnemy(boss, 1.25, 'tesla');
  assert.equal(tesla.applied, 1.25);
  const panzerfaust = death.damageEnemy(boss, 2.5, 'panzerfaust');
  assert.equal(panzerfaust.applied, 2.5);
  assert.equal(boss.hp, 44.25);
  boss.scribePhaseShiftActive = true;
  const phaseBlocked = death.damageEnemy(boss, 12, 'rail');
  assert.equal(phaseBlocked.blocked, 'phase-shift');
  assert.equal(boss.hp, 44.25);
  boss.scribePhaseShiftActive = false; boss.scribeBlackSunAbsorbing = true;
  const chargingBlocked = death.damageEnemy(boss, 12, 'rail');
  assert.equal(chargingBlocked.blocked, 'black-sun-charge', 'Black Sun charging is fully invulnerable to every weapon class');
  assert.equal(boss.hp, 44.25);
  assert.equal(getTeslaHitDamage(boss, 1.7), 1.25, 'Tesla Gun applies exactly 1.25 HP per hit against the Scribe');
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
  assert.equal(boss.scribeShieldActive, true, 'the Scribe keeps a directional shield after returning');
  assert.equal(boss.scribeReflectiveShield, true, 'the empowered shield is configured to reflect front-facing bullets');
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
  const medallions = encounter.game.pickups.filter(pickup => pickup.kind === 'thulian_medallion');
  assert.equal(medallions.length, 1, 'Story boss defeat drops exactly one empty Thulian medallion');
  assert.equal(medallions[0].id, 'chapter1-scribe-thulian-medallion');
  assert.equal(encounter.save.boss.scribeMedallionDropped, true, 'the campaign records the one-time drop');
  assert.equal(encounter.player.storyBossLock, null);
  assert.equal(encounter.player.blackSunPhaseActive, false);
  assert.equal(encounter.game.enemyBullets.some(item => item.ownerId === 'chapter1-scribe-boss'), false);
  assert.ok(encounter.game.enemies.filter(enemy => enemy.storyBossId === 'chapter1-scribe-boss' && enemy !== boss).every(enemy => enemy.dead));
});

test('the dropped Thulian medallion can be collected once and its ownership survives a boss-runtime reload', () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter); encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  boss.scribeShieldActive = false; boss.scribePhaseShiftActive = false;
  const death = createEnemyDeathSystem({ awardDeathRewards: () => {} });
  death.damageEnemy(boss, 60, 'rail');
  encounter.system.update(0);
  const medallion = encounter.game.pickups.find(item => item.kind === 'thulian_medallion');
  assert.ok(medallion);
  const pickup = createPickupSystem({ game: encounter.game, rectHit: overlaps,
    applyAmmoPickup: () => ({ added: 0 }), collectWeaponPickup: () => false });
  pickup.update({ dt: 0, playerBox: { x: medallion.x, y: medallion.y, w: medallion.w, h: medallion.h } });
  assert.equal(encounter.player.hasThulianMedallion, true);
  assert.match(encounter.player.medallionPickupLine, /Туллийский медальон/);
  assert.ok(encounter.player.medallionPickupLineTimer >= 5);
  assert.equal(encounter.game.pickups.some(item => item.kind === 'thulian_medallion'), false);
  encounter.system.update(0);
  assert.equal(encounter.save.boss.scribeMedallionCollected, true);

  // Simulate a fresh player object after checkpoint restoration; campaign state is authoritative.
  encounter.player.hasThulianMedallion = false;
  encounter.system.resetForRun();
  encounter.system.update(0);
  assert.equal(encounter.player.hasThulianMedallion, true);
  assert.equal(encounter.game.pickups.some(item => item.kind === 'thulian_medallion'), false,
    'a collected medallion is never dropped a second time');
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


test('Scribe dialogue lines map to the supplied MP3 voice bank and the old WAV bank is retired', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const boss = await readFile(new URL('../js/modules/story/scribe-bridge-boss.js', import.meta.url), 'utf8');
  const audio = await readFile(new URL('../js/modules/audio/audio-manager.js', import.meta.url), 'utf8');
  const lines = [
    ['Du bist weit gekommen, Blazkowicz. Doch diese Brücke wird dein Grab.', 0],
    ['Du wirst diese Brücke niemals lebend verlassen.', 1],
    ['Knie nieder! Die Nachtsonne erwacht!', 2],
    ['UMBRA VIGILAT.', 3], ['SCUTUM TENEBRIS!', 4], ['NON TRANSIBIS.', 5]
  ];
  for (const [line, index] of lines) {
    assert.match(boss, new RegExp(`line: '${line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}', voice: ${index}`));
  }
  for (const file of [
    'Du bist weit gekommen, Blazkowicz. Doch diese Brücke wird dein Grab.mp3',
    'Du wirst diese Brücke niemals lebend verlassen..mp3',
    'Knie nieder! Die Nachtsonne erwacht!.mp3', 'umbra-vigilat.mp3',
    'scutum-tenebris.mp3', 'non-transibis.mp3'
  ]) assert.ok(audio.includes(file), `audio manager must map ${file}`);
  assert.doesNotMatch(audio, /assets\/audio\/scribe\/[^'`]+\.wav/i);
  const files = await readdir(new URL('../assets/audio/scribe/', import.meta.url));
  assert.ok(files.filter(file => file.toLowerCase().endsWith('.wav')).length === 0,
    'the Scribe asset directory must contain no legacy WAV voice files');
  assert.ok(files.filter(file => file.toLowerCase().endsWith('.mp3')).length >= 6);
});


test('Rail Cannon and Panzerfaust projectiles inherit the raised bridge floor instead of floorIndex zero', () => {
  const player = { x: 210, y: 490, w: 42, h: 72, floorIndex: 0, onGround: true,
    bypassRouteId: 'chapter1-river-bridge', storyRouteFloorY: 490 };
  const make = (weaponIndex, kind) => createPlayerProjectiles({
    weapon: { speed: 20, spread: 0, damage: 7, color: '#fff', kind },
    weaponIndex, player, angle: 0, groundY: 590, randomRange: () => 0
  })[0];
  assert.equal(make(5, 'rail').floorY, 490);
  assert.equal(make(4, 'rocket').floorY, 490);
});

test('the Thulian medallion reward is a 48 px crystal-free engraved disc and its pickup dialogue is rendered', async () => {
  const encounter = makeEncounter();
  openPreBattleCrate(encounter); encounter.system.update(0);
  const boss = encounter.game.enemies.find(enemy => enemy.storyBossId === 'chapter1-scribe-boss');
  boss.scribeShieldActive = false; boss.scribePhaseShiftActive = false;
  const death = createEnemyDeathSystem({ awardDeathRewards: () => {} });
  death.damageEnemy(boss, 60, 'rail'); encounter.system.update(0);
  const medallion = encounter.game.pickups.find(item => item.kind === 'thulian_medallion');
  assert.equal(medallion.w, 48);
  assert.equal(medallion.h, 48);
  const renderer = await (await import('node:fs/promises')).readFile(new URL('../js/modules/world/environment-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /Crystal-free Thule relic/);
  assert.match(renderer, /there is deliberately no crystal/);
  const playerRenderer = await (await import('node:fs/promises')).readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.match(playerRenderer, /drawMedallionPickupDialogue/);
  assert.match(playerRenderer, /medallionPickupLineTimer/);
  const bossRenderer = await (await import('node:fs/promises')).readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-bosses.js', import.meta.url), 'utf8');
  assert.doesNotMatch(bossRenderer, /drawScribeAttackWarning|warningVisible|warning\.label/);
  assert.match(bossRenderer, /drawScribeModel/);
});

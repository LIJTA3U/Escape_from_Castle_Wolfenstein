import { createEffectsUpdateSystem } from '../rendering/effects-update-system.js';
import { createPlayerProjectileSystem } from '../player/player-projectile-system.js';
import { createRecordSystem } from '../progression/record-system.js';
import { createProgressionUpdateSystem } from '../progression/progression-update-system.js';
import { createEnemyDeathSystem } from '../enemies/enemy-death.js';
import { createEnemyRewardSystem } from '../enemies/enemy-rewards.js';
import { createNoDamageKillStreakSystem } from '../progression/no-damage-kill-streak.js';
import { createCoverDestructionSystem } from '../world/cover-destruction.js';
import { segmentBlockedByCover } from '../world/cover-system.js';
import { advancePlayerProjectile, advanceEnemyProjectile } from './projectile-system.js';
import { createPlayerProjectileImpactSystem } from '../player/player-projectile-impact.js';
import { createEnemyProjectileSystem } from '../enemies/enemy-projectile-system.js';
import { createEnemyAttackProjectiles } from '../enemies/enemy-attack-system.js';
import { createExplosionSystem } from './explosion-system.js';
import { createPlayerDamageController } from '../player/player-damage-controller.js';
import { createEnvironmentDestructionSystem, PANZER_BLAST_RADIUS } from '../world/environment-destruction.js';
import { createTeslaGeneratorSystem } from '../weapons/tesla-generator-system.js';
import { createRadioControlSystem } from './radio-control-system.js';
import { createSecretArchiveSystem } from '../progression/secret-archive-system.js';
import { createMG42DestructionSystem } from '../world/mg42-destruction-system.js';
import { classifyEnemyHit } from './combat-hitboxes.js';
import { getBuildingFloorY } from '../world/building-geometry.js';
import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';
import { applyLooperCounterWindowDamage } from './looper-counter-window.js';
import { applyAmmoPickup, collectWeaponPickup } from '../weapons/weapon-inventory.js';
import {
  canRailPenetrateWorldImpact, filterRailHitsBeforeImpact, getRailEnemyHits,
  registerRailEnemyHit, registerRailObstaclePenetration, RAIL_CANNON_DAMAGE
} from '../weapons/rail-cannon.js';

/** Resolve the player's logical floor for hostile projectile collision. */
export function getCombatPlayerFloor(player, ground = 590, floorY = getBuildingFloorY) {
  if (!player) return ground;
  const logicalFloor = getPlayerLogicalFloorY(player, ground);
  if (Number.isFinite(logicalFloor)) return logicalFloor;
  const traversing = player.climbTargetY != null || !!player.stairBuildingId;
  return traversing ? player.y : floorY(ground, player.floorIndex || 0);
}

/** Combat graph owns damage, rewards, projectiles, destruction and combat FX. */
export function createCombatSystemGraph({
  game, width: W = 1280, height: H = 720, ground: GROUND = 590,
  enemyTypes, progressionSystem, random = Math.random, rand = (min, max) => min + random() * (max - min),
  visualRand = random, rectHit, playerBox, sweptRect,
  getPlayer = () => game.player, getDamageCooldown = () => game.damageCooldown || 0,
  getBuildingFloorY: floorY = getBuildingFloorY,
  addParticles = () => {}, tone = () => {}, sweepTone = () => {},
  sfxGold = () => {}, sfxHeadshot = () => {}, sfxLauncher = () => {},
  sfxRocketImpact = () => {}, sfxExplosion = () => {}, sfxTesla = () => {}, sfxGeist = () => {}, sfxMetalImpact = () => {},
  dogPerceptionSystem, perceptionEventBus, emitPerceptionNoise = () => {},
  eventJournal, getActiveSeed = () => null,
  getGameLifecycle = () => null, showOverlay = () => {}, updateHud = () => {},
  setNotice = (message) => { game.notice = message; },
  onAchievementUnlocked = null,
  tryCheckpointRespawn = () => false,
  worldGraph
} = {}) {
  if (!game || !worldGraph || typeof worldGraph.segmentBlockedByWorld !== 'function') {
    throw new TypeError('CombatSystemGraph requires game state and the world graph');
  }
  if (!dogPerceptionSystem || !perceptionEventBus || typeof playerBox !== 'function' || typeof rectHit !== 'function') {
    throw new TypeError('CombatSystemGraph requires player collision and perception dependencies');
  }

  const coverDestructionSystem = createCoverDestructionSystem({ game, ground: GROUND, addParticles, tone });
  const { damageCover, damageCoversInBlast, destroyCover, findCoverOnSegment, ensureCoverDurability } = coverDestructionSystem;
  const noDamageKillStreak = createNoDamageKillStreakSystem();
  const progressionUpdateSystem = createProgressionUpdateSystem({ game, progressionSystem,
    applyAmmoPickup, tone: (...args) => tone(...args), setNotice, onAchievementUnlocked });
  const recordSystem = createRecordSystem();
  let explosionSystem = null;
  const playerDamageController = createPlayerDamageController({ game, noDamageKillStreak, recordSystem,
    getGameLifecycle, showOverlay, addParticles, tone, updateHud, setNotice, tryCheckpointRespawn });
  const hurt = (damage = 1, cause = 'weapon') => playerDamageController.hurt(damage, cause);
  function trackAchievement(action) {
    const unlockedAchievement = progressionSystem.recordAction(action);
    if (unlockedAchievement) {
      if (typeof onAchievementUnlocked === 'function') onAchievementUnlocked(unlockedAchievement);
      else setNotice(`ДОСТИЖЕНИЕ: ${unlockedAchievement.title}`, 4.5);
      tone(880, .11, 'triangle', .04);
    }
    return unlockedAchievement;
  }

  const enemyRewardSystem = createEnemyRewardSystem({ game, enemyTypes, ground: GROUND, rand, random, addParticles,
    noDamageKillStreak, playGoldSound: sfxGold,
    playUberDeathSound: () => sweepTone(240, 42, .65, 'sawtooth', .07),
    onDynamiteDeath: enemy => {
      const player = getPlayer();
      const cx = enemy.x + enemy.w * .5, fy = enemy.floorY ?? GROUND;
      game.visualFx.push({ kind: 'snifferExplosion', x: cx, y: fy - 42, life: .62, max: .62 });
      addParticles(cx, fy - 38, '#ffb45f', 24); addParticles(cx, fy - 38, '#8c9b72', 13);
      sweepTone(180, 38, .34, 'sawtooth', .065);
      if (Math.abs(player.y - fy) < 68 && Math.abs((player.x + player.w * .5) - cx) < 112 && getDamageCooldown() <= 0) hurt();
      if (explosionSystem) explosionSystem.applyBlast({ x: cx, y: fy - 40 },
        { radius: 128, floorY: fy, maxFloorDelta: 58, maxDamage: 3, minDamage: 1, particleColor: '#b4a078', particleCount: 5 });
      game.shake = Math.max(game.shake, 3.5);
    },
    onEnemyKilled: enemy => {
      if (enemy.type === 8 && enemy.deathSource === 'knife') trackAchievement('ss_knife_kill');
      if (enemy.deathSource === 'thrown_weapon') trackAchievement('thrown_weapon_kill');
      if (enemy.type === 12) trackAchievement('shield_kill');
      if (enemy.type === 13) trackAchievement('sniffer_kill');
      else if (enemy.type === 11) trackAchievement('uber_kill');
      if (enemy.type === 7) trackAchievement('dog_kill');
      if (enemy.type === 10) trackAchievement('geist_kill');
      if (enemy.type === 5 || enemy.type === 6) trackAchievement('turret_kill');
      if (noDamageKillStreak.getState().kills >= 10) trackAchievement('clean_streak');
    }
  });
  const enemyDeathSystem = createEnemyDeathSystem({ awardDeathRewards: enemyRewardSystem.awardDeathRewards,
    onEnemyKilled: () => {
      game.runKills = Math.max(0, Math.floor(Number(game.runKills) || 0)) + 1;
      progressionSystem?.recordKill?.(1);
      if (game.runKills === 100) trackAchievement('run_100_kills');
    },
    onEvent: (type, data) => eventJournal?.record(type, { seed: getActiveSeed(), ...data }) });
  const killEnemy = enemyDeathSystem.killEnemy;
  const applyEnemyDamage = enemyDeathSystem.damageEnemy;
  const damageEnemy = (enemy, amount, source = 'weapon') => applyLooperCounterWindowDamage(
    enemy, amount, (target, dealt) => applyEnemyDamage(target, dealt, source), target => {
      game.visualFx.push({ kind: 'looperCounterHit', x: target.x + target.w * .5,
        y: (target.floorY ?? GROUND) - 38, life: .42, max: .42 });
      setNotice('КОНТРАТАКА ПО ЛОПЕРУ · УРОН ×1,5');
    }
  );

  explosionSystem = createExplosionSystem({ getEnemies: () => game.enemies, damageEnemy, addParticles });
  const applyBlast = explosionSystem.applyBlast;
  const environmentDestructionSystem = createEnvironmentDestructionSystem({ game, ground: GROUND,
    panzerBlastRadius: PANZER_BLAST_RADIUS, emitNoise: emitPerceptionNoise, addParticles, applyBlast,
    segmentBlockedByWorld: worldGraph.segmentBlockedByWorld, hurt, damageCoversInBlast,
    sfxRocketImpact, sfxExplosion, tone });
  const { detonatePanzerRocket, detonateBarrel, destroyObstacle } = environmentDestructionSystem;
  const teslaGeneratorSystem = createTeslaGeneratorSystem({ game, ground: GROUND, applyBlast,
    segmentBlockedByWorld: worldGraph.segmentBlockedByWorld, addParticles, hurt, trackAchievement, tone });
  const damageTeslaGenerator = teslaGeneratorSystem.damageTeslaGenerator;
  const damageTeslaGeneratorsInBlast = teslaGeneratorSystem.damageTeslaGeneratorsInBlast;
  const radioControlSystem = createRadioControlSystem({ game, addParticles, trackAchievement, tone,
    emitRadio: event => perceptionEventBus.emit({ ...event, type: 'radio', source: 'radio-control-center' }) });
  const damageRadioControlCenter = radioControlSystem.damageRadioControlCenter;

  const enemyProjectileSystem = createEnemyProjectileSystem({ game, ground: GROUND, width: W, height: H,
    getPlayerBox: playerBox,
    getPlayerFloor: () => getCombatPlayerFloor(getPlayer(), GROUND, floorY),
    rectHit, advanceProjectile: advanceEnemyProjectile, segmentBlockedByWorld: worldGraph.segmentBlockedByWorld,
    traceWorldImpact: worldGraph.traceWorldImpact, damageEnemy,
    segmentBlockedByCover, segmentBlockedByClosedDoor: worldGraph.segmentBlockedByClosedDoor,
    hurt, addParticles, tone, applyBlast, visualRandom: visualRand, damageCover, damageCoversInBlast,
    damageTeslaGeneratorsInBlast,
    findCoverOnSegment, destroyCover,
    onExplosion: event => emitPerceptionNoise({ ...event,
      source: ['grenadier-cover-grenade', 'ss-antitank-grenade'].includes(event.kind) ? 'enemy' : 'player' }) });

  const secretArchiveSystem = createSecretArchiveSystem({ game, addParticles, tone, emitNoise: emitPerceptionNoise });
  const damageSecretWall = secretArchiveSystem.damageSecretWall;
  const mg42DestructionSystem = createMG42DestructionSystem({ game, ground: GROUND, addParticles, tone,
    trackAchievement, emitNoise: emitPerceptionNoise });
  const damageMG42Nest = mg42DestructionSystem.damageMG42Nest;
  const playerProjectileImpactSystem = createPlayerProjectileImpactSystem({ game, ground: GROUND,
    detonatePanzerRocket, detonateBarrel, addParticles, tone, damageTeslaGenerator,
    damageExteriorWindow: worldGraph.damageExteriorWindow, damageRadioControlCenter, damageSecretWall,
    damageMG42Nest, emitNoise: emitPerceptionNoise, damageCover, damageCoversInBlast, sfxMetalImpact });
  const resolvePlayerProjectileImpact = playerProjectileImpactSystem.resolveWorldImpact;
  const playerProjectileSystem = createPlayerProjectileSystem({ game, ground: GROUND, width: W, height: H,
    advanceProjectile: advancePlayerProjectile, sweptRect, traceWorldImpact: worldGraph.traceWorldImpact,
    resolveWorldImpact: resolvePlayerProjectileImpact, getRailEnemyHits, classifyEnemyHit,
    damageEnemy, detonatePanzerRocket, canRailPenetrateWorldImpact, registerRailObstaclePenetration,
    filterRailHitsBeforeImpact, registerRailEnemyHit, railDamage: RAIL_CANNON_DAMAGE,
    addParticles, visualRandom: visualRand, random, emitNoise: emitPerceptionNoise,
    onHeadshot: () => { sfxHeadshot(); trackAchievement('headshot'); },
    onShieldRicochet: ({ x, y, returnedToPlayer, angle }) => {
      game.visualFx.push({ kind: 'shieldImpact', x, y, angle, returnedToPlayer, life: .34, max: .34 });
      sweepTone(returnedToPlayer ? 620 : 470, returnedToPlayer ? 150 : 210, .14, 'triangle', .042);
      tone(returnedToPlayer ? 820 : 540, .045, 'square', .024);
      setNotice(returnedToPlayer ? 'ЩИТ ОТРАЗИЛ СНАРЯД · РИКОШЕТ В ВАС' : 'ЩИТ ОТРАЗИЛ СНАРЯД', 2.2);
    }
  });
  const effectsUpdateSystem = createEffectsUpdateSystem({ game });

  return Object.freeze({
    coverDestructionSystem, damageCover, damageCoversInBlast, destroyCover, findCoverOnSegment, ensureCoverDurability,
    noDamageKillStreak, progressionUpdateSystem, recordSystem,
    playerDamageController, hurt, trackAchievement,
    enemyRewardSystem, enemyDeathSystem, killEnemy, damageEnemy,
    explosionSystem, applyBlast, environmentDestructionSystem, detonatePanzerRocket, detonateBarrel, destroyObstacle,
    teslaGeneratorSystem, damageTeslaGenerator, radioControlSystem, damageRadioControlCenter, mg42DestructionSystem, damageMG42Nest,
    enemyProjectileSystem, secretArchiveSystem, damageSecretWall, playerProjectileImpactSystem,
    resolvePlayerProjectileImpact, playerProjectileSystem, effectsUpdateSystem
  });
}

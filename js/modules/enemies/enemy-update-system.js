import { BUILDING_EDGE_MARGIN } from '../world/building-geometry.js';
import { getCoversInMeleeReach } from '../world/cover-destruction.js';
import { advanceEnemyStatus } from './enemy-status-system.js';
import { createDogAISystem } from './dog-ai.js';
import { createDogPackSystem } from './dog-pack-system.js';
import { updateShieldFacing } from './shield-soldier.js';
import { isPlayerInsideEnemyBuilding, updateEnemyOffscreenLifecycle } from './enemy-lifecycle.js';
import { findPlayerCover, isCoveredFromEnemy, resolveEnemyPlayerContact } from '../world/cover-system.js';
import { createEnemyFlankPlanner } from './enemy-flank-planner.js';
import { createEnemyCoverMeleeController } from './enemy-cover-melee-controller.js';
import { createEnemyTacticalSurroundSystem } from './enemy-tactical-surround-system.js';
import { getEnemyFamily } from './enemy-archetypes.js';
import { getPlayerLogicalFloorY, isEnemyOnPlayerFloor } from '../player/player-floor-utils.js';
import { alignEnemiesToStoryBridgeFloor } from './enemy-bridge-floor.js';
import { createEnemyMovementStage } from './enemy-update-movement-stage.js';
import { createEnemyDogUpdateStage } from './enemy-update-dog-stage.js';
import { createEnemySSSquadBehaviorStage } from './enemy-update-ss-squad-stage.js';
import { createEnemyUpdatePreparationStage } from './enemy-update-preparation-stage.js';
import { cleanupEnemyActors } from './enemy-update-cleanup-stage.js';
import { resolveEnemySeparation } from './enemy-separation.js';
import { createEnemySpatialIndex } from './enemy-spatial-index.js';
import { createDogWorldOverlapResolver } from './dog-world-overlap.js';
import { findVisibleGeistThreat, createActorTargetProxy, shouldCommanderRaiseGeistAlarm } from './geist-threat-system.js';

/** Per-enemy simulation coordinator; decisions and attack rules live in dedicated systems. */
export function createEnemyUpdateSystem({
  game,
  enemyTypes,
  aiSystem,
  attackRuntime,
  ground = 590,
  playerBox,
  hiddenBy,
  hurt,
  addParticles,
  sfxGeist,
  tone,
  resolveActorCoverCollision,
  rectHit,
  dogAISystem = createDogAISystem(),
  dogPerceptionSystem = null,
  dogPackSystem = createDogPackSystem(),
  isWorldBlocked = () => false,
  isPerceptionBlocked = isWorldBlocked, emitPerceptionAlarm = () => {},
  canShootDirect = null,
  width = 1280,
  random = Math.random,
  destroyObstacle = () => false,
  buildingExitQueue = null,
  damageCover = () => ({ damaged: false, destroyed: false }),
  damageEnemy = () => ({ applied: 0 }),
  sfxDogBark = () => {},
  sfxDogGrowl = () => {},
  sfxDogBite = () => {}
} = {}) {
  const requiredCollections = ['enemies', 'buildings', 'covers', 'obstacles', 'enemyBullets', 'visualFx'];
  const requiredAttackMethods = [
    'updateDog', 'updateHunter', 'updateSniffer', 'updateLooper', 'updateUberMutant', 'updateRanged', 'updateSSKnife'
  ];
  if (!game || !game.player || requiredCollections.some(name => !Array.isArray(game[name])) ||
      !Array.isArray(enemyTypes) || typeof aiSystem?.update !== 'function' ||
      typeof aiSystem?.updateBuildingNavigation !== 'function' ||
      requiredAttackMethods.some(name => typeof attackRuntime?.[name] !== 'function') ||
      typeof playerBox !== 'function' || typeof hiddenBy !== 'function' ||
      typeof hurt !== 'function' || typeof addParticles !== 'function' ||
      typeof sfxGeist !== 'function' || typeof tone !== 'function' ||
      typeof resolveActorCoverCollision !== 'function' || typeof rectHit !== 'function' ||
      typeof damageEnemy !== 'function' || typeof dogAISystem?.update !== 'function' || typeof dogPackSystem?.coordinate !== 'function' || typeof isWorldBlocked !== 'function' ||
      typeof sfxDogBark !== 'function' || typeof sfxDogGrowl !== 'function' || typeof sfxDogBite !== 'function' ||
      (dogPerceptionSystem && (typeof dogPerceptionSystem.update !== 'function' || typeof dogPerceptionSystem.sense !== 'function'))) {
    throw new TypeError('Enemy update requires game collections and AI/attack/collision dependencies');
  }

  const resolveDogWorldOverlap = createDogWorldOverlapResolver({ isWorldBlocked, ground, getCovers: () => game.covers });
  const enemyTacticalSurround = createEnemyTacticalSurroundSystem({ ground, maxFlankers: 3, minThreats: 2 });
  const enemyFlankPlanner = createEnemyFlankPlanner({ ground, isWorldBlocked });
  const coverMeleeController = createEnemyCoverMeleeController({ ground, damageCover, addParticles, tone });
  const familyControllers = attackRuntime.families || {};
  const runAttack = (family, familyMethod, legacyMethod, ...args) => {
    const method = familyControllers[family]?.[familyMethod];
    return typeof method === 'function' ? method(...args) : attackRuntime[legacyMethod](...args);
  };
  const hasDirectShot = (enemy, target, targetBox) => {
    if (typeof canShootDirect !== 'function') return false;
    const range = Number(enemyTypes[enemy.type]?.range) || 0;
    const dx = Math.abs((targetBox.x + targetBox.w * .5) - (enemy.x + enemy.w * .5));
    return range > 0 && dx <= range && canShootDirect(enemy, target, targetBox) === true;
  };
  const prepareTick = createEnemyUpdatePreparationStage({
    game, ground, dogPerceptionSystem, enemyTacticalSurround, dogPackSystem, hiddenBy
  });
  const movementStage = createEnemyMovementStage({
    game, ground, width, isWorldBlocked, findOccludingBuilding: findOutdoorBuildingBetween,
    hurt, addParticles, sfxGeist, tone, random, playerBox, damageEnemy, rectHit
  });
  const dogUpdateStage = createEnemyDogUpdateStage({
    game, ground, aiSystem, dogAISystem, dogPerceptionSystem,
    attack: (enemy, options) => runAttack('beast', 'updateDog', 'updateDog', enemy, options),
    clampToBuilding, resolveActorCoverCollision, isWorldBlocked,
    sfxDogBark, sfxDogGrowl, sfxDogBite
  });
  const updateSSSquadBehavior = createEnemySSSquadBehaviorStage({ ground, enemyTypes, addParticles, tone });
  const geistPlayerTarget = Object.freeze({ kind: 'player' });
  const geistTargetLocks = new WeakMap();

  function enemyTargetBox(actor) {
    const floorY = Number.isFinite(actor?.floorY) ? actor.floorY : Number.isFinite(actor?.y) ? actor.y : ground;
    const h = Math.max(24, Number(actor?.h) || 54);
    return { x: actor.x, y: floorY - h, w: Math.max(18, Number(actor?.w) || 42), h };
  }

  function resolveGeistTarget(geist, pb, playerFloorY, enemySpatialIndex) {
    const locked = geistTargetLocks.get(geist);
    const attackCommitted = geist.geistAttackState === 'windup' || geist.geistAttackState === 'strike' || geist.diving;
    let committed = attackCommitted ? locked : null;
    if (attackCommitted && committed === undefined) {
      committed = geist.geistTargetKind === 'enemy' ? (geist._geistTargetActor ?? null) : geistPlayerTarget;
    }
    if (committed === geistPlayerTarget) return { kind: 'player', box: pb, floorY: playerFloorY };
    if (committed && typeof committed === 'object') {
      const box = enemyTargetBox(committed);
      return { kind: 'enemy', actor: committed, box,
        floorY: Number.isFinite(committed.floorY) ? committed.floorY : committed.y ?? ground };
    }
    if (attackCommitted && geist.geistTargetKind === 'enemy') {
      return { kind: 'enemy', actor: null, box: null, floorY: NaN };
    }

    const geistFloor = Number.isFinite(geist.floorY) ? geist.floorY : ground;
    const centerX = geist.x + geist.w * .5;
    const sourceY = geist.y - Math.max(24, geist.h * .72);
    const candidates = enemySpatialCandidates(geist, geistFloor, centerX, sourceY, enemySpatialIndex);
    if (candidates.length) {
      candidates.sort((a, b) => a.distance - b.distance);
      const chosen = candidates[0].actor;
      return { kind: 'enemy', actor: chosen, box: enemyTargetBox(chosen),
        floorY: Number.isFinite(chosen.floorY) ? chosen.floorY : chosen.y ?? ground };
    }
    return { kind: 'player', box: pb, floorY: playerFloorY };
  }

  function enemySpatialCandidates(geist, geistFloor, centerX, sourceY, enemySpatialIndex) {
    const possible = enemySpatialIndex.queryAabb({ left: centerX - 148, right: centerX + 148 }, {
      floorY: geistFloor, floorTolerance: 72, exclude: geist
    });
    const result = [];
    for (const actor of possible) {
      if (!actor || actor.dead || actor.storyBossManaged === true || actor.type === 5 || actor.type === 6 || actor.type === 10 ||
          !Number.isFinite(actor.x) || !Number.isFinite(actor.w)) continue;
      const floorY = Number.isFinite(actor.floorY) ? actor.floorY : Number.isFinite(actor.y) ? actor.y : ground;
      if (Math.abs(floorY - geistFloor) >= 72) continue;
      const box = enemyTargetBox(actor);
      const targetX = box.x + box.w * .5;
      const targetY = box.y + box.h * .5;
      const distance = Math.abs(targetX - centerX);
      if (distance > 148 || isWorldBlocked(centerX, sourceY, targetX, targetY, geistFloor)) continue;
      result.push({ actor, distance });
    }
    return result;
  }

  function update({ dt, scroll = 0, pb = playerBox(), signature = null } = {}) {
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll)) {
      throw new RangeError('Enemy update requires finite dt and scroll');
    }
    // Building/world geometry is already scrolled for this frame while enemy
    // coordinates are not. Project by the pending scroll before floor sync,
    // then let the usual movement stage apply that same scroll exactly once.
    alignEnemiesToStoryBridgeFloor(game.enemies, game.obstacles, { ground, scroll });
    const tick = prepareTick({ dt, scroll, pb, signature });
    const { player, enemies, buildings, covers, obstacles, enemyBullets, visualFx, state,
      damageCooldown, sightRangeScale, detectionRate, enemyWorldScroll, hiddenCache, hiddenByEnemy,
      ssRoles, dogRoles, playerFloorY } = tick;
    const enemySpatialIndex = createEnemySpatialIndex(enemies, { ground });

    for (const enemy of enemies) {
      // A claimed death must stop all simulation immediately; otherwise a dog
      // latch or a pending Hunter wind-up can still damage the player this tick.
      if (!enemy || enemy.dead) continue;
      // Story boss actors are advanced by their dedicated encounter controller.
      // They intentionally sit outside the procedural enemyTypes registry.
      if (enemy.storyBossManaged === true) continue;
      if (enemy.type === 8) enemy.ssRole = ssRoles.get(enemy)?.role ?? 'commander-suppressor';
      const geistThreat = findVisibleGeistThreat(enemy, enemies, { ground, maxDistance: 620, floorTolerance: 78, isBlocked: isPerceptionBlocked });
      enemy.hostileGeistTarget = geistThreat || null;
      if (shouldCommanderRaiseGeistAlarm(enemy, geistThreat, dt)) {
        const sourceX = enemy.x + enemy.w * .5;
        const sourceY = (enemy.floorY ?? ground) - (enemy.h || 70) * .58;
        emitPerceptionAlarm({ source: 'geist-commander', kind: 'geist-sighting', x: geistThreat.x + geistThreat.w * .5,
          y: (geistThreat.floorY ?? geistThreat.y) - (geistThreat.h || 72) * .5, floorY: geistThreat.floorY ?? ground,
          range: 1080, ttl: 5.5, witnessX: sourceX, witnessY: sourceY });
        enemy.alerted = true; enemy.awarenessState = 'alert';
        state.notice = 'КОМАНДИР ЗАМЕТИЛ GEIST · ПОДНЯТА ТРЕВОГА';
      }
      const geistTargetProxy = geistThreat ? createActorTargetProxy(geistThreat, ground) : null;

      const playerFloorY = getPlayerLogicalFloorY(player, ground);
      const geistTarget = enemy.type === 10 ? resolveGeistTarget(enemy, pb, playerFloorY, enemySpatialIndex) : null;
      movementStage.update(enemy, { dt, scroll, enemyWorldScroll, player, playerBox: pb,
        geistTarget, buildings, visualFx, damageCooldown });

      // A living MG42 operator remains a real, damageable enemy, but its
      // movement/attack AI is owned by the emplacement until it is displaced.
      if (enemy.seatedMG42 && enemy.mg42NestId) {
        const nest = obstacles.find(item => item?.id === enemy.mg42NestId && item.type === 'mg42_nest' && !item.dead);
        if (nest && nest.operator === enemy && !enemy.dead) {
          enemy.x = nest.x + 34;
          enemy.floorY = ground;
          enemy.y = ground;
          enemy.crouch = true;
          enemy.walkBlend = 0;
          enemy.aim = 1;
          enemy.attackPending = false;
          enemy.mg42SeatFacing = nest.aimFacing === 1 ? 1 : -1;
          enemy.guardLookDir = enemy.mg42SeatFacing;
          continue;
        }
        enemy.seatedMG42 = false;
        enemy.mg42NestId = null;
        enemy.crouch = false;
        enemy.aim = 0;
      }

      enemy.enemyFamily = getEnemyFamily(enemy.type);
      advanceEnemyStatus(enemy, dt);
      if (enemy.type === 7) resolveDogWorldOverlap.resolve(enemy, dt);
      enemySpatialIndex.update(enemy);
      enemy.geistSenseTimer = Math.max(0, (enemy.geistSenseTimer || 0) - dt);
      // Stair travel owns the actor for its full interpolation. Advance it before
      // perception/attack controllers and suppress attacks until a landing is reached.
      if (enemy.buildingNavTransition) {
        aiSystem.updateBuildingNavigation(enemy, { dt, player, buildings, ground, holdFirePosition: false });
        enemy.aim = 0;
        enemy.attackPending = false;
        enemy.walkBlend = enemy.buildingNavTransition ? 0.82 : 0;
        enemy.runPhase = (enemy.runPhase || 0) + dt * 5.2;
        if (enemy.type === 8) { enemy.knifeWindup = 0; enemy.knifeSwing = 0; }
        if (enemy.type === 3) enemy.grenadierGrenadeBusy = false;
        continue;
      }
      // Enemy has been scrolled/moved for this tick; refresh any pack prepass concealment.
      hiddenCache.delete(enemy);
      let ai = null;
      let flankActive = (enemy.type === 7 || enemy.type === 8) && !!enemy.flankPlan?.active;
      const dogStageResult = dogUpdateStage.update(enemy, {
        dt, scroll, enemyWorldScroll, player, buildings, covers, obstacles, pb, hiddenByEnemy,
        dogRoles, damageCooldown, state, sightRangeScale, detectionRate
      });
      if (dogStageResult) ai = dogStageResult.ai;

      enemy.navBlockedCooldown = Math.max(0, (enemy.navBlockedCooldown || 0) - dt);
      const navigationStart = { x: enemy.x + enemy.w * .5, y: enemy.y - enemy.h * .5, floorY: enemy.floorY ?? ground };
      const hiddenBeforeDecision = hiddenByEnemy(enemy);
      const looperPursuitExpired = enemy.type === 9 && Number.isFinite(enemy.looperSpawnDistance) &&
        (Number(game.distance) || 0) - enemy.looperSpawnDistance >= 100;
      if (looperPursuitExpired) {
        enemy.looperPursuitExpired = true; enemy.investigateTimer = 0; enemy.investigateX = null;
        enemy.charging = false; enemy.leaping = false; enemy.leapTellTimer = 0;
        enemy.aim = 0; enemy.walkBlend = 0; enemy.attackPending = false;
      }
      // Flanking owns movement while active. Other AI/navigation layers must not
      // overwrite its waypoints or roll its movement back against the same cover.
      flankActive = looperPursuitExpired ? false : enemyFlankPlanner.update(enemy, {
        dt, player, playerBox: pb, covers, obstacles,
        sameLevel: isEnemyOnPlayerFloor(enemy, player, ground, 72),
        worldSpeed: game.worldSpeed || 0,
canShootDirect: hasDirectShot
      });
      if (!ai && !looperPursuitExpired && (enemy.type === 4 || enemy.type === 9 || enemy.type === 13)) {
        // These archetypes need floor-aware targeting before their bespoke attack
        // runtime. Reuse this decision below rather than calculating AI twice.
        ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings, sightRangeScale, detectionRate,
          hidden: enemy.type === 10 && enemy.geistSenseTimer > 0 ? false : hiddenBeforeDecision });
      }
      const coverMeleeActive = !looperPursuitExpired && !flankActive && coverMeleeController.update(enemy, {
        dt, player, covers, sameLevel: ai?.sameLevel ?? true, state,
        hasVisualKnowledge: !!ai?.recentVisualContact
      });
      if (enemy.type === 4 && !flankActive && !coverMeleeActive) {
        runAttack('mutant', 'updateHunter', 'updateHunter', enemy, {
          dt, player: geistTargetProxy || player, hostileTarget: geistThreat,
          hidden: geistThreat ? false : (ai.hidden || !ai.canAttack), sameLevel: geistThreat ? true : ai.sameLevel,
          damageCooldown: geistThreat ? 0 : damageCooldown, state
        });
      }
      if (enemy.type === 13 && !flankActive && !coverMeleeActive) {
        runAttack('mutant', 'updateSniffer', 'updateSniffer', enemy, {
          dt, player: geistTargetProxy || player, hostileTarget: geistThreat,
          hidden: geistThreat ? false : (hiddenBeforeDecision || ai.hidden || !ai.canAttack), sameLevel: geistThreat ? true : ai.sameLevel,
          damageCooldown: geistThreat ? 0 : damageCooldown, state, visualFx
        });
      }
      if (enemy.type === 9 && !flankActive && !looperPursuitExpired) {
        runAttack('mutant', 'updateLooper', 'updateLooper', enemy, {
          dt, player: geistTargetProxy || player, hostileTarget: geistThreat,
          hidden: geistThreat ? false : ai.hidden, sameLevel: geistThreat ? true : ai.sameLevel,
          damageCooldown: geistThreat ? 0 : damageCooldown, enemyBullets, state
        });
      }

      clampToBuilding(enemy, buildings, ground);
      const playerInsideHome = isPlayerInsideEnemyBuilding(enemy, player, pb, buildings, ground);
      if (updateEnemyOffscreenLifecycle(enemy, { dt, playerInsideHome })) enemy.dead = true;
      if (enemy.dead) continue;

      if (!ai) ai = looperPursuitExpired
        ? Object.freeze({ dx: (enemy.x + enemy.w * .5) - (player.x + player.w * .5), sameLevel: false, hidden: true, canAttack: false, visible: false, recentVisualContact: false, range: 0, targetX: enemy.x + enemy.w * .5, intent: 'patrol' })
        : aiSystem.update(enemy, { dt, player, playerBox: pb, buildings, sightRangeScale, detectionRate,
          hidden: enemy.type === 10 && enemy.geistSenseTimer > 0 ? false : hiddenBeforeDecision });
      const { dx, sameLevel } = ai;
      if (enemy.type === 10 && geistTarget?.kind !== 'enemy' && sameLevel && !ai.hidden && !enemy.diving &&
          !enemy.geistBlinkState && (enemy.geistBlinkCooldown || 0) <= 0 &&
          Math.abs(dx) > 145 && Math.abs(dx) < 620 && enemy.stun <= 0) {
        // Geist deliberately rematerializes behind the player's facing direction.
        const playerFacing = player.facing || 1;
        enemy.geistBlinkExitSide = playerFacing > 0 ? -1 : 1;
        enemy.geistBlinkOriginX = enemy.x;
        enemy.geistBlinkState = 'vanish';
        enemy.geistBlinkTimer = .18;
        enemy.attackPending = false;
        enemy.attackTimer = 0;
        enemy.aim = 0;
        enemy.diving = false;
        visualFx.push({ kind: 'geistVanish', x: enemy.x + enemy.w * .5, y: enemy.y - 44, life: .2, max: .2, radius: 58 });
        sfxGeist();
        tone(420, .12, 'sawtooth', .042);
        state.notice = 'GEIST ИСЧЕЗАЕТ В ЭЛЕКТРИЧЕСКОМ ИСКАЖЕНИИ';
      }
      if (enemy.type === 10) {
        runAttack('supernatural', 'updateGeist', 'updateGeist', enemy, {
          dt, player, playerBox: pb, dx, sameLevel, hidden: ai.hidden,
          canAttack: !!ai.canAttack, damageCooldown,
          hostileTarget: geistTarget, visualFx, ground
        });
        if (enemy.geistAttackState === 'windup' || enemy.geistAttackState === 'strike' || enemy.diving) {
          geistTargetLocks.set(enemy, enemy.geistTargetKind === 'enemy'
            ? (enemy._geistTargetActor ?? geistTarget?.actor ?? null) : geistPlayerTarget);
        } else geistTargetLocks.delete(enemy);
      }
      if (enemy.type === 8) {
        updateSSSquadBehavior(enemy, ssRoles.get(enemy), {
          dt, ai, dx, sameLevel, player, pb, covers, enemyBullets, visualFx, state,
          allowSquadMovement: !flankActive && !enemy.worldOccludedByBuildingId
        });
      }
      if (enemy.type === 3 && !flankActive) {
        const grenadeWindup = runAttack('mutant', 'updateGrenadier', 'updateGrenadierCoverGrenade', enemy, {
          dt, player, covers, enemyBullets, visualFx, sameLevel, hidden: ai.hidden, state,
          hasVisualKnowledge: !!ai.recentVisualContact
        }) ?? false;
        enemy.grenadierGrenadeBusy = grenadeWindup;
      }
      if (enemy.type === 11) {
        runAttack('boss', 'updateUbermutant', 'updateUberMutant', enemy, {
          dt, player: geistTargetProxy || player, hidden: geistThreat ? false : ai.hidden,
          damageCooldown: geistThreat ? 0 : damageCooldown,
          dx: geistThreat ? (enemy.x + enemy.w * .5) - (geistThreat.x + geistThreat.w * .5) : dx,
          sameLevel: geistThreat ? true : sameLevel,
          covers, obstacles, enemyBullets, visualFx, state,
          hasVisualKnowledge: !!geistThreat || !!ai?.recentVisualContact,
          isCurrentlyHidden: () => geistThreat ? false : hiddenByEnemy(enemy),
          onObstacleDestroyed: (target, source) => {
            if (covers.includes(target)) {
              const strikeX = source.x + source.w * .5;
              const strikeFloor = source.floorY ?? ground;
              const reach = 166;
              let struck = 0;
              // One registered knife contact damages every cover object within
              // the boss's horizontal melee arc on the same floor. Snapshot the
              // list because a 10-point hit can remove an item from the live array.
              for (const cover of getCoversInMeleeReach(covers, strikeX, strikeFloor, { radius: reach, floorTolerance: 54 })) {
                const result = damageCover(cover, 10, { source: 'uber-mutant-melee',
                  impact: { x: Math.max(cover.x, Math.min(cover.x + cover.w, strikeX)), y: strikeFloor - cover.h * .5 } });
                if (!result.damaged) continue;
                struck += 1;
                const cx = cover.x + cover.w * .5, cy = strikeFloor - cover.h * .5;
                visualFx.push({ kind: 'uberCoverKnifeStrike', x: cx, y: cy, facing: source.lookDir || 1, life: .32, max: .32, radius: 44 });
                visualFx.push({ kind: 'uberObstacleBreak', x: cx, y: cy, life: .55, max: .55, radius: 54 });
                addParticles(cx, cy, '#b9a58a', result.destroyed ? 22 : 8);
              }
              if (struck) tone(78, .18, 'sawtooth', .05);
              return struck > 0;
            }
            return destroyObstacle(target, source);
          }
        });
      }

      const followingLastKnownPosition = !!hiddenBeforeDecision && enemy.investigateTimer > 0 &&
        Number.isFinite(enemy.investigateX);
      const rememberedFloorY = Number.isFinite(enemy.investigateFloorY)
        ? enemy.investigateFloorY : Number.isFinite(enemy.lastKnownPlayer?.floorY)
          ? enemy.lastKnownPlayer.floorY : null;

      const directFireLock = !flankActive && !enemy.worldOccludedByBuildingId &&
        enemy.type !== 7 && enemy.type !== 9 && enemy.type !== 10 && enemy.type !== 11 && enemy.type !== 13 &&
        !!ai.canAttack && !!ai.visible && hasDirectShot(enemy, player, pb);
      if (!flankActive && !looperPursuitExpired) aiSystem.updateBuildingNavigation(enemy, {
        dt,
        player,
        buildings,
        ground,
        targetX: enemy.type === 7 && enemy.dogAlerted ? enemy.dogLastSeenX
          : enemy.type === 8 && enemy.ssRole === 'flanker' && enemy.ssSquadAlerted ? enemy.ssFlankTargetX
            : enemy.type === 8 && enemy.ssRole === 'route-blocker' && enemy.ssSquadAlerted ? enemy.ssBlockTargetX
            : followingLastKnownPosition ? enemy.investigateX : null,
        targetFloorY: enemy.type === 7 && enemy.dogAlerted ? enemy.dogLastSeenY
          : enemy.type === 8 && (enemy.ssRole === 'flanker' || enemy.ssRole === 'route-blocker') && enemy.ssSquadAlerted ? (player.floorIndex > 0 ? player.y : ground)
            : followingLastKnownPosition ? rememberedFloorY : null,
        holdFirePosition: directFireLock,
        onDoorOpened: (room, door) => {
          state.notice = enemy.type === 8 ? 'БОЕЦ СС ОТКРЫВАЕТ ДВЕРЬ' : 'СОЛДАТ ОТКРЫВАЕТ ДВЕРЬ';
          visualFx.push({ kind: 'doorDust', x: room.x + door.x, y: enemy.floorY - 28, life: .24, max: .24 });
        },
        playDoorSound: () => game.playDoorSound?.(),
        canExitBuilding: (actor, building, door, direction) => buildingExitQueue?.canRelease(actor, building, door, direction) ?? true
      });
      // Navigation may begin a stair interpolation in this very update. Do not
      // let the actor fire once from the first stair tread before the next tick's
      // committed-transition branch takes ownership of it.
      if (enemy.buildingNavTransition) {
        enemy.aim = 0;
        enemy.attackPending = false;
        enemy.walkBlend = 0.82;
        enemy.runPhase = (enemy.runPhase || 0) + dt * 5.2;
        if (enemy.type === 8) { enemy.knifeWindup = 0; enemy.knifeSwing = 0; }
        if (enemy.type === 3) enemy.grenadierGrenadeBusy = false;
        continue;
      }
      // Closed doors are solid to every archetype, not just the room-navigation
      // specialists. Roll back any attack/pursuit step that crossed a sealed portal.
      if (enemy.worldOccludedByBuildingId) {
        // Bespoke attack controllers can contain short pursuit lunges. While a
        // building separates this patrol from the player, keep the actor anchored
        // to the scroll-adjusted starting position instead of letting those
        // lunges produce visible back-and-forth wall jitter.
        enemy.x = navigationStart.x - enemy.w * .5;
        enemy.y = navigationStart.floorY;
        enemy.walkBlend = 0;
        enemy.aim = 0;
      }
      const navigationEnd = { x: enemy.x + enemy.w * .5, y: enemy.y - enemy.h * .5 };
      if (!flankActive && Math.abs((enemy.floorY ?? ground) - navigationStart.floorY) < 48 &&
          Math.abs(navigationEnd.x - navigationStart.x) > 0.5 &&
          isWorldBlocked(navigationStart.x, navigationStart.y, navigationEnd.x, navigationEnd.y, navigationStart.floorY, null, null, enemy.w * .34, enemy.h * .34)) {
        enemy.x = navigationStart.x - enemy.w * .5;
        enemy.y = navigationStart.floorY;
        enemy.walkBlend = 0;
      }
      clampToBuilding(enemy, buildings, ground);
      hiddenCache.delete(enemy);

      if (enemy.type === 12) updateShieldFacing(enemy, pb.x + pb.w * 0.5, dt);
      const hidden = hiddenByEnemy(enemy);
      const enemyRange = ai?.range ?? enemyTypes[enemy.type].range * (enemy.type === 7 || enemy.type === 10 ? 1 : sightRangeScale);
      let turretCanAttackMemory = false;
      let turretTargetX = pb.x + pb.w * 0.5;
      let turretTargetY = pb.y + pb.h * 0.5;
      let turretTargetFloor = playerFloorY;
      if (enemy.type === 5 || enemy.type === 6) {
        enemy.turretTargetTimer = Math.max(0, (enemy.turretTargetTimer || 0) - dt);
        if (enemy.turretTargetTimer <= 0) enemy.turretKnownTarget = null;
        const centerX = enemy.x + enemy.w * 0.5;
        const muzzleY = enemy.y - (enemy.type === 6 ? 64 : 58);
        const directlyVisible = sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden;
        const remembered = enemy.turretTargetTimer > 0 ? enemy.turretKnownTarget : null;
        if (!directlyVisible && remembered) {
          turretTargetX = remembered.x;
          turretTargetY = remembered.y;
          turretTargetFloor = remembered.floorY;
          const targetDistance = Math.hypot(turretTargetX - centerX, turretTargetY - muzzleY);
          turretCanAttackMemory = Math.abs((enemy.floorY ?? ground) - turretTargetFloor) < 76 &&
            targetDistance < enemyRange &&
            !isWorldBlocked(centerX, muzzleY, turretTargetX, turretTargetY, turretTargetFloor);
        }
        if (directlyVisible || turretCanAttackMemory) {
          enemy.turretAttackTarget = { x: turretTargetX, y: turretTargetY, floorY: turretTargetFloor };
        } else {
          enemy.turretAttackTarget = null;
        }
        const aimX = enemy.turretAttackTarget?.x ?? pb.x + pb.w * 0.5;
        const aimY = enemy.turretAttackTarget?.y ?? pb.y + pb.h * 0.5;
        enemy.turretFacing = Math.sign(aimX - centerX) || enemy.turretFacing || -1;
        enemy.turretBob = Math.sin((game.gameClock || 0) * 3.2 + (enemy.attackPhase || 0)) * .8;
        const desiredAngle = Math.atan2(aimY - muzzleY, Math.max(1, Math.abs(aimX - centerX)));
        const clampedAngle = Math.max(-0.42, Math.min(0.42, desiredAngle));
        enemy.turretAimAngle += (clampedAngle - (enemy.turretAimAngle || 0)) * Math.min(1, dt * 8);
      }
      const geistBlinking = enemy.type === 10 && !!enemy.geistBlinkState;
      const visible = !flankActive && !geistBlinking && (enemy.type === 5 || enemy.type === 6
        ? (!!enemy.turretAttackTarget && (turretCanAttackMemory || (sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden)))
        : enemy.type === 8
          ? sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden && (ai.canAttack ?? true)
          : enemy.type !== 7 && enemy.type !== 9 && enemy.type !== 10 && enemy.type !== 11 && enemy.type !== 13 &&
            sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden && (ai.canAttack ?? true));
      const blockingPlayerCover = findPlayerCover(player, covers);
      const coverAttackVisible = !flankActive && !geistBlinking && enemy.type !== 7 && enemy.type !== 8 &&
        enemy.type !== 10 && enemy.type !== 11 && enemy.type !== 13 && enemy.type !== 4 &&
        !!blockingPlayerCover && !!enemy.alerted && !!ai.recentVisualContact && sameLevel &&
        Math.abs(dx) > 40 && Math.abs(dx) < enemyRange &&
        isCoveredFromEnemy(player, covers, enemy.x + enemy.w * .5, { groundY: ground });
      const geistCombatVisible = !!geistThreat && enemy.type !== 5 && enemy.type !== 6 && enemy.type !== 11 &&
        Math.abs((geistThreat.x + geistThreat.w * .5) - (enemy.x + enemy.w * .5)) <= (enemyTypes[enemy.type]?.range || 620);
      const geistCombatDx = geistThreat ? (geistThreat.x + geistThreat.w * .5) - (enemy.x + enemy.w * .5) : dx;
      if (geistThreat && [0, 1, 2, 3, 4, 8, 12].includes(enemy.type)) {
        enemy.lookDir = Math.sign(geistCombatDx) || enemy.lookDir || 1;
        enemy.facingPlayer = geistCombatDx < 0;
      }
      runAttack((enemy.type === 5 || enemy.type === 6) ? 'turret' : 'soldier', 'updateRanged', 'updateRanged', enemy, {
        dt, visible: (visible || coverAttackVisible || geistCombatVisible) && !flankActive && !(enemy.type === 3 && enemy.grenadierGrenadeBusy),
        attackCover: coverAttackVisible,
        dx: geistCombatVisible ? geistCombatDx : (enemy.type === 5 || enemy.type === 6) && enemy.turretAttackTarget
          ? (enemy.x + enemy.w * 0.5) - enemy.turretAttackTarget.x : dx,
        enemyType: enemyTypes[enemy.type]
      });
      if (!flankActive) runAttack('soldier', 'updateSSKnife', 'updateSSKnife', enemy, {
        dt, sameLevel, hidden, dx, player, damageCooldown, state, visualFx
      });

      // Field cover is solid to enemy actors, not merely a sight/projectile blocker.
      resolveActorCoverCollision(enemy, covers, {
        groundY: ground,
        playerCenterX: pb.x + pb.w * .5,
        floorTolerance: 58,
        padding: 2,
        isPositionOccupied: (box, source) => enemySpatialIndex.isOccupied(box, source) ||
          (game.player && Math.abs((game.player.y ?? ground) - (source.floorY ?? ground)) < 44 &&
          box.x < game.player.x + game.player.w - 3 && box.x + box.w > game.player.x + 3)
      });
      enemySpatialIndex.update(enemy);
      // Dogs are validated by their own swept movement solver above. Do not
      // run a second overlap/recovery pass after their attack controller.
      // Dogs use their dedicated latch/bite state machine; do not push them away
      // from the player after that state machine has committed to a bite.
      const enemyTouchedPlayer = enemy.type === 7 ? false : resolveEnemyPlayerContact(enemy, pb, {
        covers, enemies, groundY: ground, padding: 8, maxSearch: 480,
        movable: enemy.type !== 5 && enemy.type !== 6,
        isPositionOccupied: enemySpatialIndex.isOccupied
      });
      enemySpatialIndex.update(enemy);
      if (!flankActive && enemy.type !== 7 && sameLevel && damageCooldown <= 0 &&
          enemyTouchedPlayer && !hiddenBeforeDecision) {
        hurt();
      }
      enemy.fireCooldown -= dt;
    }

    // R0: resolve local crowding after all individual AI decisions. This never
    // overrides a committed flank crossing or a player-contact state.
    resolveEnemySeparation(enemies, { ground, player, isWorldBlocked });

    // Independent cleanup stage keeps the shared enemy array identity intact.
    cleanupEnemyActors(enemies);
    game.meleeCooldown = state.meleeCooldown;
    game.notice = state.notice;
  }

  return Object.freeze({ update, tacticalSurround: enemyTacticalSurround });



}


export function findOutdoorBuildingBetween(enemy, player, buildings, ground = 590) {
  if (!enemy || !player || !Array.isArray(buildings) || enemy.buildingId) return null;
  const enemyFloor = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
  const playerFloor = getPlayerLogicalFloorY(player, ground);
  if (Math.abs(enemyFloor - playerFloor) > 72) return null;
  const enemyCenter = enemy.x + enemy.w * .5;
  const playerCenter = player.x + player.w * .5;
  const low = Math.min(enemyCenter, playerCenter), high = Math.max(enemyCenter, playerCenter);
  for (const building of buildings) {
    if (!building || building.dead || enemy.buildingId === building.id) continue;
    const left = building.x + 2, right = building.x + building.w - 2;
    // Both actors must be outdoors on opposite sides. Being inside the same
    // building is handled by building navigation, not by this hold state.
    if (!(enemyCenter < left && playerCenter > right) && !(playerCenter < left && enemyCenter > right)) continue;
    if (right <= low || left >= high) continue;
    const floors = building.floorYs || [ground];
    if (!floors.some(floor => Math.abs(floor - enemyFloor) <= 72 && Math.abs(floor - playerFloor) <= 72)) continue;
    return building;
  }
  return null;
}

export function clampEnemyToBuildingFloor(enemy, buildings, ground = 590) {
  if (!enemy.buildingId) return;
  const home = buildings.find(building => building.id === enemy.buildingId);
  if (!home) return;
  const margin = BUILDING_EDGE_MARGIN;
  enemy.x = Math.max(home.x + margin, Math.min(home.x + home.w - enemy.w - margin, enemy.x));
  // Preserve all storeys, not just ground and first floor. During a stair run,
  // the actor switches its logical floor at the midpoint of the interpolation.
  const maxFloor = Math.max(0, (home.floorYs?.length || 1) - 1);
  let floorIndex = Number.isInteger(enemy.floorIndex) ? enemy.floorIndex : 0;
  if (enemy.buildingNavTransition) {
    const transition = enemy.buildingNavTransition;
    const progress = transition.duration > 0 ? transition.time / transition.duration : 1;
    floorIndex = progress < .5 ? transition.fromFloor : transition.toFloor;
  }
  floorIndex = Math.max(0, Math.min(maxFloor, floorIndex));
  enemy.floorIndex = floorIndex;
  enemy.navFloor = floorIndex;
  if (enemy.buildingNavTransition) {
    enemy.y = enemy.type === 10
      ? enemy.floorY - 76 + Math.sin(Number(enemy.flightPhase) || 0) * 13
      : enemy.floorY;
    return;
  }
  enemy.floorY = home.floorYs?.[floorIndex] ?? ground;
  enemy.y = enemy.type === 10
    ? enemy.floorY - 76 + Math.sin(Number(enemy.flightPhase) || 0) * 13
    : enemy.floorY;
}

// Shared building-floor clamp used by dedicated actor stages.
const clampToBuilding = clampEnemyToBuildingFloor;

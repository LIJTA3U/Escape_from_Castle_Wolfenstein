import { BUILDING_EDGE_MARGIN } from './building-geometry.js';
import { advanceEnemyStatus } from './enemy-status-system.js';
import { createDogAISystem, DOG_AI_CONFIG } from './dog-ai.js';
import { createDogPackSystem } from './dog-pack-system.js';
import { updateShieldFacing } from './shield-soldier.js';
import { isPlayerInsideEnemyBuilding, updateEnemyOffscreenLifecycle } from './enemy-lifecycle.js';
import { findPlayerCover, isCoveredFromEnemy } from './cover-system.js';
import { assignSSSquadRoles, getSSFlankTargetX } from './ss-squad-system.js';
import { getPlayerLogicalFloorY, isEnemyOnPlayerFloor } from './player-floor-utils.js';
import { createEnemyFlankPlanner } from './enemy-flank-planner.js';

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
  isWorldBlocked = () => false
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
      typeof dogAISystem?.update !== 'function' || typeof dogPackSystem?.coordinate !== 'function' || typeof isWorldBlocked !== 'function' ||
      (dogPerceptionSystem && (typeof dogPerceptionSystem.update !== 'function' || typeof dogPerceptionSystem.sense !== 'function'))) {
    throw new TypeError('Enemy update requires game collections and AI/attack/collision dependencies');
  }

  const enemyFlankPlanner = createEnemyFlankPlanner({ ground, isWorldBlocked });

  function update({ dt, scroll = 0, pb = playerBox() } = {}) {
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll)) {
      throw new RangeError('Enemy update requires finite dt and scroll');
    }
    const player = game.player;
    const enemies = game.enemies;
    const buildings = game.buildings;
    const covers = game.covers;
    const obstacles = game.obstacles;
    const enemyBullets = game.enemyBullets;
    const visualFx = game.visualFx;
    const state = { meleeCooldown: game.meleeCooldown, notice: game.notice };
    const damageCooldown = game.damageCooldown;
    const hiddenCache = new Map();
    const hiddenByEnemy = enemy => {
      if (!hiddenCache.has(enemy)) hiddenCache.set(enemy, !!hiddenBy(enemy, pb));
      return hiddenCache.get(enemy);
    };
    const playerFloorY = getPlayerLogicalFloorY(player, ground);
    dogPerceptionSystem?.update(dt, player, { scroll, floorY: playerFloorY });
    const ssRoles = assignSSSquadRoles(enemies);
    const dogRoles = dogPackSystem.coordinate(enemies, player, {
      ground,
      canSee: enemy => isEnemyOnPlayerFloor(enemy, player, ground, 72) &&
        Math.abs((enemy.x + enemy.w * 0.5) - (player.x + player.w * 0.5)) < DOG_AI_CONFIG.sightRange &&
        !hiddenByEnemy(enemy)
    });

    for (const enemy of enemies) {
      // A claimed death must stop all simulation immediately; otherwise a dog
      // latch or a pending Hunter wind-up can still damage the player this tick.
      if (!enemy || enemy.dead) continue;

      if (enemy.buildingId) {
        enemy.x -= scroll;
      } else if (enemy.type === 7) {
        if (enemy.stun <= 0) enemy.x -= scroll * .82;
      } else if (enemy.type === 10) {
        enemy.flightPhase += dt * 3.4;
        const geistFloor = enemy.floorY ?? ground;
        if (enemy.diving) {
          enemy.diveTime += dt;
          enemy.x -= 285 * dt;
          enemy.y = geistFloor - 72 - Math.sin(Math.min(1, enemy.diveTime / .72) * Math.PI) * 24;
          if (!enemy.diveHit && Math.abs(enemy.x - player.x) < 64 &&
              Math.abs((enemy.y - 12) - (player.y - 48)) < 55) {
            if (damageCooldown <= 0) hurt();
            enemy.diveHit = true;
            addParticles(enemy.x + 14, enemy.y - 15, '#8ef7ef', 18);
            sfxGeist();
          }
          if (enemy.diveTime > .72) {
            enemy.diving = false;
            enemy.diveCooldown = 2.7;
            enemy.diveHit = false;
            enemy.x -= 35;
            enemy.y = geistFloor - 76;
          }
        } else {
          enemy.x -= scroll * .72 + 11 * dt;
          enemy.y = geistFloor - 76 + Math.sin(enemy.flightPhase) * 13;
        }
      } else {
        enemy.x -= scroll * .82;
      }

      advanceEnemyStatus(enemy, dt);
      // Enemy has been scrolled/moved for this tick; refresh any pack prepass concealment.
      hiddenCache.delete(enemy);
      let ai = null;
      if (enemy.type === 7) {
        clampToBuilding(enemy, buildings, ground);
        resolveActorCoverCollision(enemy, covers, {
          groundY: ground, playerCenterX: pb.x + pb.w * .5, floorTolerance: 58, padding: 3
        });
        const dogMovementStartX = enemy.x;
        const dogMovementFloor = enemy.floorY ?? ground;
        ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings, hidden: hiddenByEnemy(enemy) });
        const visibleToDog = ai.sameLevel && !ai.hidden && Math.abs(ai.dx) < DOG_AI_CONFIG.sightRange;
        const scrollDelta = enemy.buildingId ? scroll : (enemy.stun <= 0 ? scroll * .82 : 0);
        const dogRoom = enemy.buildingId
          ? buildings.find(building => building.id === enemy.buildingId)
          : null;
        const patrolBounds = dogRoom ? {
          minX: dogRoom.x + 34,
          maxX: dogRoom.x + dogRoom.w - enemy.w - 34
        } : null;
        const senses = dogPerceptionSystem?.sense(enemy, {
          isWorldBlocked
        }) || { heard: null, scent: null };
        const packRole = dogRoles.get(enemy) || { role: 'solo', targetX: null, canAttack: true };
        const dogDecision = dogAISystem.update(enemy, {
          dt, player, visible: visibleToDog, sameLevel: ai.sameLevel,
          scrollDelta, patrolBounds, heard: senses.heard, scent: senses.scent,
          packRole: packRole.role, packTargetX: packRole.targetX, packCanAttack: packRole.canAttack
        });
        const blockedPortal = enemy.buildingNavBlockedDoor;
        const targetAcrossBlockedPortal = blockedPortal && !blockedPortal.open &&
          blockedPortal.floor === (enemy.floorIndex || 0) &&
          (dogDecision.targetX - ((dogRoom?.x ?? 0) + blockedPortal.x)) *
            (enemy.buildingNavBlockedDirection || 1) > 0;
        const doorWait = (enemy.dogBlockedDoorCooldown || 0) > 0 || targetAcrossBlockedPortal;
        enemy.dogBlockedDoorCooldown = Math.max(0, (enemy.dogBlockedDoorCooldown || 0) - dt);
        attackRuntime.updateDog(enemy, {
          dt, player, hidden: !dogDecision.canAttack || doorWait, visible: dogDecision.visible && !doorWait,
          canAttack: dogDecision.canAttack && !doorWait,
          // A closed portal is a navigation boundary, not a target to push into.
          targetX: doorWait ? dogMovementStartX + enemy.w * 0.5 : dogDecision.targetX,
          sameLevel: ai.sameLevel, damageCooldown, state
        });
        const dogStartCenter = dogMovementStartX + enemy.w * .5;
        const dogEndCenter = enemy.x + enemy.w * .5;
        if (Math.abs(dogEndCenter - dogStartCenter) > .01
          && isWorldBlocked(dogStartCenter, dogMovementFloor - 34,
            dogEndCenter, dogMovementFloor - 34, dogMovementFloor)) {
          enemy.x = dogMovementStartX;
          enemy.y = dogMovementFloor;
          enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, 1.25);
          enemy.dogState = 'search';
          enemy.dogAlerted = false;
          enemy.dogWindup = 0;
          enemy.dogLeap = 0;
          enemy.dogLeapTargetX = null;
          enemy.dogLatch = 0;
        }
      }
      const hiddenBeforeDecision = hiddenByEnemy(enemy);
      // Flanking is an optional ground-infantry overlay. Dogs, SS squad tactics,
      // building room routes and bespoke mutant movement remain owned by their
      // existing systems. The planner yields to normal AI as soon as cover clears.
      enemyFlankPlanner.update(enemy, {
        dt, player, playerBox: pb, covers,
        sameLevel: isEnemyOnPlayerFloor(enemy, player, ground, 72),
        worldSpeed: game.worldSpeed || 0
      });
      if (!ai && (enemy.type === 4 || enemy.type === 9 || enemy.type === 13)) {
        // These archetypes need floor-aware targeting before their bespoke attack
        // runtime. Reuse this decision below rather than calculating AI twice.
        ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings, hidden: hiddenBeforeDecision });
      }
      if (enemy.type === 4) {
        attackRuntime.updateHunter(enemy, {
          dt, player, hidden: ai.hidden, sameLevel: ai.sameLevel, damageCooldown, state
        });
      }
      if (enemy.type === 13) {
        attackRuntime.updateSniffer(enemy, {
          dt, player, hidden: hiddenBeforeDecision || ai.hidden, sameLevel: ai.sameLevel,
          damageCooldown, state, visualFx
        });
      }
      if (enemy.type === 9) {
        attackRuntime.updateLooper(enemy, {
          dt, player, hidden: ai.hidden, sameLevel: ai.sameLevel, damageCooldown, enemyBullets, state
        });
      }

      clampToBuilding(enemy, buildings, ground);
      const playerInsideHome = isPlayerInsideEnemyBuilding(enemy, player, pb, buildings, ground);
      if (updateEnemyOffscreenLifecycle(enemy, { dt, playerInsideHome })) enemy.dead = true;
      if (enemy.dead) continue;

      if (!ai) ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings });
      const { dx, sameLevel } = ai;
      if (enemy.type === 8) {
        updateSSSquadBehavior(enemy, ssRoles.get(enemy), { dt, ai, dx, sameLevel, player, pb, covers, enemyBullets, visualFx, state });
      }
      if (enemy.type === 11) {
        attackRuntime.updateUberMutant(enemy, {
          dt, player, hidden: ai.hidden, damageCooldown, dx, sameLevel,
          covers, obstacles, enemyBullets, visualFx, state, isCurrentlyHidden: () => hiddenByEnemy(enemy)
        });
      }

      const followingLastKnownPosition = !!hiddenBeforeDecision && enemy.investigateTimer > 0 &&
        Number.isFinite(enemy.investigateX);
      const rememberedFloorY = Number.isFinite(enemy.investigateFloorY)
        ? enemy.investigateFloorY : Number.isFinite(enemy.lastKnownPlayer?.floorY)
          ? enemy.lastKnownPlayer.floorY : null;

      aiSystem.updateBuildingNavigation(enemy, {
        dt,
        player,
        buildings,
        ground,
        targetX: enemy.type === 7 && enemy.dogAlerted ? enemy.dogLastSeenX
          : enemy.type === 8 && enemy.ssRole === 'flanker' && enemy.ssSquadAlerted ? enemy.ssFlankTargetX
            : followingLastKnownPosition ? enemy.investigateX : null,
        targetFloorY: enemy.type === 7 && enemy.dogAlerted ? enemy.dogLastSeenY
          : enemy.type === 8 && enemy.ssRole === 'flanker' && enemy.ssSquadAlerted ? (player.floorIndex > 0 ? player.y : ground)
            : followingLastKnownPosition ? rememberedFloorY : null,
        onDoorOpened: (room, door) => {
          state.notice = enemy.type === 8 ? 'БОЕЦ СС ОТКРЫВАЕТ ДВЕРЬ' : 'СОЛДАТ ОТКРЫВАЕТ ДВЕРЬ';
          visualFx.push({ kind: 'doorDust', x: room.x + door.x, y: enemy.floorY - 28, life: .24, max: .24 });
        },
        playDoorSound: () => game.playDoorSound?.()
      });
      clampToBuilding(enemy, buildings, ground);
      hiddenCache.delete(enemy);

      if (enemy.type === 12) updateShieldFacing(enemy, pb.x + pb.w * 0.5, dt);
      const hidden = hiddenByEnemy(enemy);
      let turretCanAttackMemory = false;
      let turretTargetX = pb.x + pb.w * 0.5;
      let turretTargetY = pb.y + pb.h * 0.5;
      let turretTargetFloor = playerFloorY;
      if (enemy.type === 5 || enemy.type === 6) {
        enemy.turretTargetTimer = Math.max(0, (enemy.turretTargetTimer || 0) - dt);
        if (enemy.turretTargetTimer <= 0) enemy.turretKnownTarget = null;
        const centerX = enemy.x + enemy.w * 0.5;
        const muzzleY = enemy.y - (enemy.type === 6 ? 64 : 58);
        const directlyVisible = sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyTypes[enemy.type].range && !hidden;
        const remembered = enemy.turretTargetTimer > 0 ? enemy.turretKnownTarget : null;
        if (!directlyVisible && remembered) {
          turretTargetX = remembered.x;
          turretTargetY = remembered.y;
          turretTargetFloor = remembered.floorY;
          const targetDistance = Math.hypot(turretTargetX - centerX, turretTargetY - muzzleY);
          turretCanAttackMemory = Math.abs((enemy.floorY ?? ground) - turretTargetFloor) < 76 &&
            targetDistance < enemyTypes[enemy.type].range &&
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
      const enemyRange = enemyTypes[enemy.type].range;
      const visible = enemy.type === 5 || enemy.type === 6
        ? (!!enemy.turretAttackTarget && (turretCanAttackMemory || (sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden)))
        : enemy.type !== 7 && enemy.type !== 9 && enemy.type !== 11 && enemy.type !== 13 &&
          sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden;
      attackRuntime.updateRanged(enemy, {
        dt, visible, dx: (enemy.type === 5 || enemy.type === 6) && enemy.turretAttackTarget
          ? (enemy.x + enemy.w * 0.5) - enemy.turretAttackTarget.x : dx,
        enemyType: enemyTypes[enemy.type]
      });
      attackRuntime.updateSSKnife(enemy, {
        dt, sameLevel, hidden, dx, player, damageCooldown, state, visualFx
      });

      // Field cover is solid to enemy actors, not merely a sight/projectile blocker.
      resolveActorCoverCollision(enemy, covers, {
        groundY: ground,
        playerCenterX: pb.x + pb.w * .5,
        floorTolerance: 58,
        padding: 2
      });
      if (enemy.type !== 7 && sameLevel && !hiddenByEnemy(enemy) &&
          rectHit(pb, { x: enemy.x, y: enemy.y - enemy.h, w: enemy.w, h: enemy.h }) &&
          damageCooldown <= 0) {
        hurt();
      }
      enemy.fireCooldown -= dt;
    }

    // Remove dead actors after the stable iteration pass without replacing the live collection.
    let write = 0;
    for (let read = 0; read < enemies.length; read += 1) {
      const enemy = enemies[read];
      if (enemy && !enemy.dead) enemies[write++] = enemy;
    }
    enemies.length = write;
    game.meleeCooldown = state.meleeCooldown;
    game.notice = state.notice;
  }

  return Object.freeze({ update });


  function updateSSSquadBehavior(enemy, team, { dt, ai, dx, sameLevel, player, pb, covers, enemyBullets, visualFx, state }) {
    if (!enemy || enemy.dead || enemy.stun > 0) return;
    const playerCenter = player.x + player.w * .5;
    const enemyCenter = enemy.x + enemy.w * .5;
    const hidden = !!ai.hidden;
    const visible = sameLevel && !hidden && Math.abs(dx) < (enemyTypes[8]?.range ?? 760);
    const members = team?.members ?? [enemy];
    enemy.ssRole = team?.role ?? 'commander-suppressor';

    enemy.ssCoverGrenadeCooldown = Math.max(0, (enemy.ssCoverGrenadeCooldown || 0) - dt);
    enemy.ssSignalPulse = Math.max(0, (enemy.ssSignalPulse || 0) - dt);
    enemy.ssSquadAlertTimer = Math.max(0, (enemy.ssSquadAlertTimer || 0) - dt);
    if (visible) {
      const firstSignal = !members.some(member => member.ssSquadAlerted && member.ssSquadAlertTimer > 0);
      for (const member of members) {
        member.alerted = true;
        member.ssSquadAlerted = true;
        member.ssSquadAlertTimer = Math.max(member.ssSquadAlertTimer || 0, 5.5);
        member.ssSawPlayer = true;
        member.ssLastSeenX = playerCenter;
        member.ssLastSeenFloor = player.floorIndex || 0;
      }
      if (firstSignal) {
        const commander = team?.commander ?? enemy;
        commander.ssSignalPulse = .62;
        visualFx.push({ kind: 'ssSquadSignal', x: commander.x + commander.w * .5, y: commander.y - commander.h - 12, life: .52, max: .52 });
        tone(290, .075, 'square', .024);
        state.notice = 'БОЙЦЫ СС: КОМАНДНАЯ КООРДИНАЦИЯ';
      }
    } else {
      enemy.ssSquadAlerted = (enemy.ssSquadAlertTimer || 0) > 0;
    }

    const playerCover = player.crouch ? findPlayerCover(player, covers) : null;
    const behindCover = !!playerCover && sameLevel && isCoveredFromEnemy(player, covers, enemyCenter, {
      peeking: !!player.peekState?.active, groundY: ground
    });

    // The commander-suppressor announces the anti-armour grenade after seeing
    // the player enter cover. The full eight-second tell gives time to relocate.
    let grenadeWindupStartedThisTick = false;
    if (enemy.ssRole === 'commander-suppressor' && behindCover && enemy.ssSawPlayer &&
        !(enemy.ssCoverGrenadeTimer > 0) && enemy.ssCoverGrenadeCooldown <= 0) {
      enemy.ssCoverGrenadeTarget = playerCover;
      enemy.ssCoverGrenadeTimer = 8;
      grenadeWindupStartedThisTick = true;
      enemy.ssSawPlayer = false;
      enemy.ssCoverGrenadeState = 'windup';
      visualFx.push({ kind: 'ssGrenadeTell', x: enemyCenter, y: enemy.y - 92, life: .5, max: .5 });
      addParticles(enemyCenter, enemy.y - 72, '#d6a04c', 7);
      tone(430, .08, 'square', .032);
      state.notice = 'БОЕЦ СС ГОТОВИТ ПРОТИВОТАНКОВУЮ ГРАНАТУ · 8 СЕК';
    }

    if (enemy.ssCoverGrenadeTimer > 0) {
      const targetCover = enemy.ssCoverGrenadeTarget;
      if (!targetCover || !covers.includes(targetCover)) {
        enemy.ssCoverGrenadeTimer = 0;
        enemy.ssCoverGrenadeTarget = null;
        enemy.ssCoverGrenadeState = '';
      } else {
        if (!grenadeWindupStartedThisTick) {
          enemy.ssCoverGrenadeTimer = Math.max(0, enemy.ssCoverGrenadeTimer - dt);
        }
        if (enemy.ssCoverGrenadeTimer <= 0) {
          const targetX = targetCover.x + targetCover.w * .5;
          const targetY = ground - targetCover.h * .52;
          const startX = enemyCenter;
          const startY = enemy.y - 78;
          const travelTime = Math.max(.5, Math.min(1.15, Math.abs(targetX - startX) / 520));
          const frames = travelTime * 60;
          const gravity = .19;
          const deltaX = targetX - startX;
          const deltaY = targetY - startY;
          enemyBullets.push({ type: 'ssATGrenade', x: startX, y: startY,
            vx: deltaX / frames, vy: (deltaY - .5 * gravity * frames * frames) / frames,
            gravity, r: 10, life: travelTime + .25, fuse: travelTime,
            targetX, targetY, targetCover, floorY: ground, launched: true });
          enemy.ssCoverGrenadeState = 'thrown';
          enemy.ssCoverGrenadeTarget = null;
          enemy.ssCoverGrenadeCooldown = 17;
          visualFx.push({ kind: 'ssGrenadeLaunch', x: startX, y: startY, life: .34, max: .34 });
          addParticles(startX, startY, '#b4aa8c', 7);
          tone(180, .12, 'sawtooth', .035);
          state.notice = 'БОЕЦ СС БРОСИЛ ПРОТИВОТАНКОВУЮ ГРАНАТУ!';
        }
      }
    }

    // A second fighter peels toward the near edge of the player's cover while
    // the commander-suppressor maintains pressure with a faster firing cadence.
    enemy.ssSuppressing = enemy.ssRole !== 'flanker' && visible && Math.abs(dx) > 125;
    if (enemy.ssRole === 'flanker' && enemy.ssSquadAlerted && enemy.stun <= 0) {
      const coverTarget = playerCover && behindCover ? playerCover : null;
      enemy.ssFlankTargetX = getSSFlankTargetX(enemy, player, coverTarget);
      if (!enemy.buildingId && sameLevel && !enemy.attackPending && Math.abs(dx) > 115) {
        const delta = enemy.ssFlankTargetX - enemyCenter;
        if (Math.abs(delta) > 18) {
          enemy.x += Math.sign(delta) * Math.min(Math.abs(delta), 76 * dt);
          enemy.runPhase = (enemy.runPhase || 0) + dt * 5.2;
          enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 2.5);
        }
      }
    }
  }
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
    enemy.floorY = enemy.y = enemy.floorY;
    return;
  }
  enemy.floorY = home.floorYs?.[floorIndex] ?? ground;
  enemy.y = enemy.floorY;
}

// Backward-compatible local alias used by the update loop.
const clampToBuilding = clampEnemyToBuildingFloor;

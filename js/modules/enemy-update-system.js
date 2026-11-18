import { advanceEnemyStatus } from './enemy-status-system.js';
import { createDogAISystem, DOG_AI_CONFIG } from './dog-ai.js';
import { createDogPackSystem } from './dog-pack-system.js';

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
    'updateDog', 'updateHunter', 'updateLooper', 'updateUberMutant', 'updateRanged', 'updateSSKnife'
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
    const hiddenByEnemy = enemy => hiddenBy(enemy, pb);
    dogPerceptionSystem?.update(dt, player, { scroll, floorY: player.climbTargetY != null || player.stairBuildingId || player.floorIndex === 1 ? player.y : ground });
    const dogRoles = dogPackSystem.coordinate(enemies, player, {
      canSee: enemy => Math.abs((enemy.floorY ?? ground) - player.y) < 72 &&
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
      let ai = null;
      if (enemy.type === 7) {
        clampToBuilding(enemy, buildings, ground);
        ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings });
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
        attackRuntime.updateDog(enemy, {
          dt, player, hidden: !dogDecision.canAttack, visible: dogDecision.visible,
          canAttack: dogDecision.canAttack, targetX: dogDecision.targetX,
          sameLevel: ai.sameLevel, damageCooldown, state
        });
      }
      const hiddenBeforeDecision = hiddenByEnemy(enemy);
      if (enemy.type === 4) {
        attackRuntime.updateHunter(enemy, {
          dt, player, hidden: hiddenBeforeDecision, damageCooldown, state
        });
      }
      if (enemy.type === 9) {
        attackRuntime.updateLooper(enemy, {
          dt, player, hidden: hiddenBeforeDecision, damageCooldown, enemyBullets, state
        });
      }

      clampToBuilding(enemy, buildings, ground);
      if (enemy.x + enemy.w < 0) enemy.dead = true;
      if (enemy.dead) continue;

      if (!ai) ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings });
      const { dx, sameLevel } = ai;
      if (enemy.type === 11) {
        attackRuntime.updateUberMutant(enemy, {
          dt, player, hidden: ai.hidden, damageCooldown, dx, sameLevel,
          covers, obstacles, enemyBullets, visualFx, state, isCurrentlyHidden: () => hiddenByEnemy(enemy)
        });
      }

      aiSystem.updateBuildingNavigation(enemy, {
        dt,
        player,
        buildings,
        ground,
        targetX: enemy.type === 7 && enemy.dogAlerted ? enemy.dogLastSeenX : null,
        targetFloorY: enemy.type === 7 && enemy.dogAlerted ? enemy.dogLastSeenY : null,
        onDoorOpened: (room, door) => {
          state.notice = 'БОЕЦ СС ОТКРЫВАЕТ ДВЕРЬ';
          visualFx.push({ kind: 'doorDust', x: room.x + door.x, y: enemy.floorY - 28, life: .24, max: .24 });
        },
        playDoorSound: () => game.playDoorSound?.()
      });
      clampToBuilding(enemy, buildings, ground);

      const hidden = hiddenByEnemy(enemy);
      const enemyRange = enemyTypes[enemy.type].range;
      const visible = enemy.type !== 7 && enemy.type !== 9 && enemy.type !== 11 &&
        sameLevel && Math.abs(dx) > 40 && Math.abs(dx) < enemyRange && !hidden;
      attackRuntime.updateRanged(enemy, {
        dt, visible, dx, enemyType: enemyTypes[enemy.type]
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
}

function clampToBuilding(enemy, buildings, ground) {
  if (!enemy.buildingId) return;
  const home = buildings.find(building => building.id === enemy.buildingId);
  if (!home) return;
  const margin = 34;
  enemy.x = Math.max(home.x + margin, Math.min(home.x + home.w - enemy.w - margin, enemy.x));
  // Stair transitions use a real interpolated floor coordinate; do not snap
  // them back to either storey while the actor is on the stair run.
  if (enemy.buildingNavTransition) {
    enemy.y = enemy.floorY;
    return;
  }
  enemy.floorY = home.floorYs[enemy.floorY < ground - 10 ? 1 : 0] ?? ground;
  enemy.y = enemy.floorY;
}

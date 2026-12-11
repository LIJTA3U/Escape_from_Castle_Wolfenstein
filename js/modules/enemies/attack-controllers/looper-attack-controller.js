import { getEnemyMovementScale } from '../enemy-status-system.js';

/**
 * RtCW-inspired Loper combat: high-speed leap approaches followed by a warned
 * ground-conducted Tesla discharge. The disc, not a generic gun, is the source
 * of the attack. Timers are actor-owned so pause/slow effects remain coherent.
 */
export function createLooperAttackController(options = {}) {
  const { ground = 590, hurt, damageEnemy = () => ({ applied: 0 }), addParticles, sfxTesla } = options;
  function updateLooper(enemy, { dt, player, hidden, sameLevel, damageCooldown, enemyBullets, state, hostileTarget = null }) {
    if (enemy.type !== 9 || enemy.dead || enemy.stun > 0) return;
    const floor = Number(enemy.floorY) || ground;
    const playerCenter = player.x + player.w * .5;
    const enemyCenter = enemy.x + enemy.w * .5;
    const dx = playerCenter - enemyCenter;
    const gap = Math.abs(dx);
    const onSameLevel = typeof sameLevel === 'boolean' ? sameLevel : Math.abs((player.floorY ?? ground) - floor) < 62;
    const direction = Math.sign(dx) || -1;
    enemy.looperCounterWindowTimer = Math.max(0, (Number(enemy.looperCounterWindowTimer) || 0) - dt);
    enemy.looperCounterWindowOpen = enemy.looperCounterWindowTimer > 0;
    enemy.leapCooldown = Math.max(0, (Number(enemy.leapCooldown) || 0) - dt);
    enemy.teslaCooldown = Math.max(0, (Number(enemy.teslaCooldown) || 0) - dt);
    enemy.leapTellTimer = Math.max(0, (Number(enemy.leapTellTimer) || 0) - dt);
    enemy.attackPhase = (Number(enemy.attackPhase) || 0) + dt;

    if (enemy.charging) {
      enemy.chargeTimer = Math.max(0, (Number(enemy.chargeTimer) || 0) - dt);
      enemy.aim = Math.max(.02, 1 - enemy.chargeTimer / .72);
      if (enemy.chargeTimer <= 0) {
        // A visible expanding floor pulse gives the player a readable escape window.
        enemyBullets.push({ type: 'teslaPulse', x: enemyCenter, y: floor - 7,
          vx: 0, vy: 0, life: .62, maxLife: .62, age: 0, hit: false, floorY: floor,
          buildingId: enemy.buildingId ?? null, floorIndex: enemy.floorIndex || 0,
          targetActorRef: hostileTarget || null, sourceId: enemy.id, ownerType: 'looper' });
        enemy.looperCounterWindowTimer = 1.15;
        enemy.looperCounterWindowOpen = true;
        enemy.looperCounterWindowStartedAt = Number(enemy.attackPhase) || 0;
        enemy.visualCounterUntil = enemy.looperCounterWindowTimer;
        state.visualFx?.push({ kind: 'looperCounterWindow', x: enemyCenter, y: floor - 18, radius: 54, life: 1.15, max: 1.15 });
        state.notice = 'ЛОПЕР УЯЗВИМ ПОСЛЕ РАЗРЯДА · КОНТРАТАКУЙТЕ';
        enemy.charging = false;
        enemy.aim = 0;
        enemy.teslaCooldown = 2.8;
        enemy.recoverTimer = .52;
        sfxTesla();
        addParticles(enemyCenter, floor - 8, '#7ceaff', 20);
        addParticles(enemyCenter, floor - 3, '#d7fbff', 9);
      }
      return;
    }

    enemy.recoverTimer = Math.max(0, (Number(enemy.recoverTimer) || 0) - dt);
    if (enemy.recoverTimer > 0) {
      enemy.walkBlend = 0;
      return;
    }

    // Close-range disc attack: the generator visibly lowers before it discharges.
    if (!enemy.leaping && onSameLevel && !hidden && gap > 48 && gap < 205 && enemy.teslaCooldown <= 0) {
      enemy.charging = true;
      enemy.chargeTimer = .72;
      enemy.aim = .02;
      enemy.facing = direction;
      enemy.walkBlend = 0;
      state.notice = 'ЛОПЕР ОПУСКАЕТ ТЕСЛА-ГЕНЕРАТОР';
      addParticles(enemyCenter, floor - 18, '#8cecff', 5);
      return;
    }

    // Telegraph the leap briefly; the player can track its direction and dodge.
    if (!enemy.leaping && !enemy.charging && onSameLevel && !hidden && gap > 170 && gap < 470 && enemy.leapCooldown <= 0) {
      enemy.leapTellTimer = .42;
      enemy.leapDirection = direction;
      enemy.facing = direction;
      enemy.leapCooldown = 2.6;
      enemy.aim = .02;
    }
    if (enemy.leapTellTimer > 0) {
      enemy.aim = Math.max(.02, 1 - enemy.leapTellTimer / .42);
      if (enemy.leapTellTimer <= .08 && !enemy.leaping) {
        enemy.leaping = true;
        enemy.leapTime = 0;
        enemy.leapStartX = enemy.x;
        enemy.leapTargetX = playerCenter - enemy.w * .5;
        enemy.leapDirection = enemy.leapDirection || direction;
        enemy.facing = enemy.leapDirection;
        enemy.aim = 0;
        sfxTesla();
        addParticles(enemyCenter, floor - 34, '#a7f0ff', 10);
      }
    }

    if (enemy.leaping) {
      enemy.leapTime = (Number(enemy.leapTime) || 0) + dt;
      const duration = .78;
      const t = Math.min(1, enemy.leapTime / duration);
      const startX = Number.isFinite(enemy.leapStartX) ? enemy.leapStartX : enemy.x;
      const targetX = Number.isFinite(enemy.leapTargetX) ? enemy.leapTargetX : playerCenter - enemy.w * .5;
      // Small amount of steering, not homing: it can miss a player who dodges.
      const steer = Math.max(0, 1 - t) * Math.sign((player.x + player.w * .5) - (enemy.x + enemy.w * .5)) * 16 * dt * 60;
      enemy.x = startX + (targetX - startX) * t + steer;
      enemy.y = floor - Math.sin(t * Math.PI) * 158;
      enemy.walkBlend = 0;
      if (t >= 1) {
        const landingGap = Math.abs((enemy.x + enemy.w * .5) - playerCenter);
        const sameLandingFloor = Math.abs((player.floorY ?? ground) - floor) < 62;
        if (landingGap < 94 && sameLandingFloor && !hidden && damageCooldown <= 0) {
          if (hostileTarget) damageEnemy(hostileTarget, 1, 'mutant-friendly-fire');
          else hurt(1, 'electric');
          addParticles(playerCenter, player.y - 24, '#a7f0ee', 13);
        }
        enemy.y = floor;
        enemy.leaping = false;
        enemy.leapTellTimer = 0;
        enemy.leapCooldown = 2.15;
        enemy.teslaCooldown = Math.max(enemy.teslaCooldown, .65);
        enemy.recoverTimer = .22;
        if (landingGap >= 94 || !sameLandingFloor || hidden) {
          enemy.looperCounterWindowTimer = 1.35;
          enemy.looperCounterWindowOpen = true;
          state.visualFx?.push({ kind: 'looperCounterWindow', x: enemy.x + enemy.w * .5,
            y: floor - 18, radius: 62, life: 1.35, max: 1.35 });
          state.notice = 'ЛОПЕР ПРОМАХНУЛСЯ · ОКНО ДЛЯ КОНТРАТАКИ';
        }
      }
    }
  }
  return updateLooper;
}

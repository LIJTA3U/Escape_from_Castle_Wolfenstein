import { findPlayerCover, isCoveredFromEnemy } from '../world/cover-system.js';
import { getSSFlankTargetX, getSSRouteBlockTargetX } from './ss-squad-system.js';
import { getEnemyMovementScale } from './enemy-status-system.js';

/** SS squad coordination stage: alert propagation, role behavior and cover pressure. */
export function createEnemySSSquadBehaviorStage({ ground = 590, enemyTypes = [], addParticles = () => {}, tone = () => {} } = {}) {
  function updateSSSquadBehavior(enemy, team, {
    dt, ai, dx, sameLevel, player, pb, covers, enemyBullets, visualFx, state, allowSquadMovement = true
  }) {
    if (!enemy || enemy.dead || enemy.stun > 0) return;
    const playerCenter = player.x + player.w * .5;
    const enemyCenter = enemy.x + enemy.w * .5;
    const hidden = !!ai.hidden;
    const visible = sameLevel && !hidden && Math.abs(dx) < (ai?.range ?? enemyTypes[8]?.range ?? 760);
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
          enemyBullets.push({ type: 'ssATGrenade', ownerType: enemy.type, ownerId: enemy.id ?? null, x: startX, y: startY,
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
    enemy.ssSuppressing = !['flanker', 'route-blocker'].includes(enemy.ssRole) && visible && Math.abs(dx) > 125;
    if (allowSquadMovement && enemy.ssRole === 'route-blocker' && enemy.ssSquadAlerted && enemy.stun <= 0) {
      enemy.ssBlockTargetX = getSSRouteBlockTargetX(enemy, player);
      enemy.ssHoldingRoute = false;
      if (!enemy.buildingId && sameLevel && !enemy.attackPending) {
        const delta = enemy.ssBlockTargetX - enemyCenter;
        if (Math.abs(delta) > 20) {
          enemy.x += Math.sign(delta) * Math.min(Math.abs(delta), 64 * getEnemyMovementScale(enemy) * dt);
          enemy.runPhase = (enemy.runPhase || 0) + dt * 4.7;
          enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 2.2);
        } else {
          enemy.ssHoldingRoute = true;
          enemy.walkBlend = Math.max(0, (enemy.walkBlend || 0) - dt * 3);
        }
      }
    }

    if (allowSquadMovement && enemy.ssRole === 'flanker' && enemy.ssSquadAlerted && enemy.stun <= 0) {
      const coverTarget = playerCover && behindCover ? playerCover : null;
      enemy.ssFlankTargetX = getSSFlankTargetX(enemy, player, coverTarget);
      if (!enemy.buildingId && sameLevel && !enemy.attackPending && Math.abs(dx) > 115) {
        const delta = enemy.ssFlankTargetX - enemyCenter;
        if (Math.abs(delta) > 18) {
          enemy.x += Math.sign(delta) * Math.min(Math.abs(delta), 76 * getEnemyMovementScale(enemy) * dt);
          enemy.runPhase = (enemy.runPhase || 0) + dt * 5.2;
          enemy.walkBlend = Math.min(1, (enemy.walkBlend || 0) + dt * 2.5);
        }
      }
    }
  }
  return updateSSSquadBehavior;
}

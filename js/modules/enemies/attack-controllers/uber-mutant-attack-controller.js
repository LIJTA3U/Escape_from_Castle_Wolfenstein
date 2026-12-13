import { WORLD_PLATFORM_TYPES } from '../../world/world-generation.js';

import { getEnemyMovementScale } from '../enemy-status-system.js';

/** Dedicated controller for uber mutant combat. */
export function createUberMutantAttackController(options = {}) {
  const { ground = 590, playerBox, segmentBlockedByWorld, hurt, damageEnemy = () => ({ applied: 0 }), addParticles, sweepTone, tone,
    launchEnemyAttack = () => {} } = options;
  function updateUberMutant(enemy, {
      dt, player, hidden, damageCooldown, dx, sameLevel, covers, obstacles,
      enemyBullets, visualFx, state, hasVisualKnowledge = false, isCurrentlyHidden = () => hidden,
      onObstacleDestroyed = () => false
    }) {
      if (!enemy || enemy.dead || enemy.type !== 11 || enemy.stun > 0) return;
      const actorTarget = player?.actorRef || null;
      const getTargetBox = () => actorTarget
        ? { x: actorTarget.x, y: (actorTarget.floorY ?? actorTarget.y ?? ground) - (actorTarget.h || 54),
          w: actorTarget.w || 42, h: actorTarget.h || 54 }
        : playerBox();
      const applyTargetDamage = amount => actorTarget
        ? damageEnemy(actorTarget, amount, 'mutant-friendly-fire')
        : hurt();
      const gap = Math.abs(dx);
      const visible = sameLevel && !hidden && gap < 760;
      const alerted = enemy.alerted || Number.isFinite(enemy.investigateX);
      // Old saves/tests and scripted bosses may not carry the newly introduced timers.
      for (const key of ['uberBreakTimer', 'uberBreakCooldown', 'uberKnifeThrowTimer',
        'uberKnifeThrowCooldown', 'uberLowerSlashTimer', 'uberLowerSlashCooldown',
        'uberOverheadTimer', 'uberMeleeTimer']) {
        if (!Number.isFinite(enemy[key])) enemy[key] = 0;
      }
      // dx is enemy-center minus player-center; negative dx means the player is to the right.
      const towardPlayer = dx === 0 ? (enemy.lookDir || -1) : -Math.sign(dx);
      enemy.lookDir = towardPlayer;
      enemy.uberKnifeCooldown = Math.max(0, (enemy.uberKnifeCooldown || 0) - dt);
      enemy.uberMeleeCooldown = Math.max(0, (enemy.uberMeleeCooldown || 0) - dt);
      enemy.uberKnifeThrowCooldown = Math.max(0, (enemy.uberKnifeThrowCooldown || 0) - dt);
      enemy.uberKnifeRestoreTimer = Math.max(0, (enemy.uberKnifeRestoreTimer || 0) - dt);
      enemy.uberLowerSlashCooldown = Math.max(0, (enemy.uberLowerSlashCooldown || 0) - dt);
      enemy.uberBreakCooldown = Math.max(0, (enemy.uberBreakCooldown || 0) - dt);
      enemy.runPhase = (enemy.runPhase || 0) + dt * 2.2;
      if (enemy.uberKnifeRestoreTimer <= 0) {
        enemy.uberKnifeLeftThrown = false;
        enemy.uberKnifeRightThrown = false;
      }
  
      if (!enemy.uberRage && enemy.hp <= Math.max(5, enemy.maxHp * .28)) {
        enemy.uberRage = true; enemy.aim = 0; enemy.attackPending = false;
        visualFx.push({ kind: 'uberRage', x: enemy.x + enemy.w * .5, y: enemy.y - 80, life: .62, max: .62 });
        sweepTone(190, 54, .42, 'sawtooth', .06);
        tone(72, .3, 'square', .045);
        state.notice = 'UBERMUTANT ВПАЛ В ЯРОСТЬ!';
      }
  
      // A throw can begin only after an actual damaging hit while in the red rage phase.
      // The pending flag is consumed once the wind-up starts, so ordinary timers never
      // generate free knives and several hits during the cooldown coalesce into one response.
      const knifeThrowWasActive = (enemy.uberKnifeThrowTimer || 0) > 0;
      enemy.uberKnifeThrowTimer = Math.max(0, (enemy.uberKnifeThrowTimer || 0) - dt);
      if (!knifeThrowWasActive && !enemy.uberKnifeThrowTimer && enemy.uberRage &&
          enemy.uberDamageKnifePending && visible && sameLevel && gap > 125 && gap < 625 &&
          enemy.uberKnifeThrowCooldown <= 0 && enemy.uberMeleeTimer <= 0 && enemy.uberBreakTimer <= 0 &&
          enemy.uberOverheadTimer <= 0 && enemy.uberLowerSlashTimer <= 0) {
        enemy.uberKnifeThrowSide = towardPlayer < 0 ? 'left' : 'right';
        enemy.uberKnifeThrowTimer = .42;
        enemy.uberKnifeThrowCooldown = 2.6;
        enemy.uberDamageKnifePending = false;
        enemy.aim = 0;
        visualFx.push({ kind: 'uberKnifeThrowTell', x: enemy.x + enemy.w * .5, y: enemy.y - 150,
          facing: towardPlayer, life: .42, max: .42 });
        tone(280, .08, 'triangle', .035);
      }
      if (knifeThrowWasActive) {
        enemy.aim = 0;
        enemy.attackPending = false;
        if (enemy.uberKnifeThrowTimer <= .001) {
          const side = enemy.uberKnifeThrowSide || (towardPlayer < 0 ? 'left' : 'right');
          const direction = towardPlayer;
          const startX = enemy.x + (side === 'left' ? 3 : enemy.w - 3);
          const startY = enemy.y - 91;
          const targetX = player.x + player.w * .5;
          const targetY = player.y - 45;
          const frames = Math.max(22, Math.min(58, Math.abs(targetX - startX) / 16));
          const gravity = .045;
          enemyBullets.push({ type: 'knife', x: startX, y: startY,
            vx: (targetX - startX) / frames, vy: (targetY - startY - .5 * gravity * frames * frames) / frames,
            gravity, r: 8, life: frames / 60 + .5, floorY: enemy.floorY ?? ground, thrownByUber: true,
            ...(actorTarget ? { targetActorRef: actorTarget, damage: 2 } : {}) });
          if (side === 'left') enemy.uberKnifeLeftThrown = true; else enemy.uberKnifeRightThrown = true;
          enemy.uberKnifeRestoreTimer = 2.35;
          visualFx.push({ kind: 'uberKnifeThrow', x: startX, y: startY, facing: direction, life: .28, max: .28 });
          tone(120, .12, 'sawtooth', .045);
          state.notice = 'УБЕРМУТАНТ БРОСАЕТ НОЖ';
        }
      }
  
      // Find the first destructible non-building obstacle between the boss and the player.
      // Platforming geometry, doors, windows and building-owned objects are never candidates.
      const playerCenter = player.x + player.w * .5;
      const bossCenter = enemy.x + enemy.w * .5;
      const minX = Math.min(playerCenter, bossCenter), maxX = Math.max(playerCenter, bossCenter);
      const platformTypes = new Set(['bypass_route', ...WORLD_PLATFORM_TYPES, 'secret_exit']);
      const coverTarget = (covers || []).filter(item => item && item.blocksActors !== false &&
        item.x < maxX - 14 && item.x + item.w > minX + 14 && item.h >= 28)
        .sort((a,b) => Math.abs((a.x+a.w*.5)-bossCenter)-Math.abs((b.x+b.w*.5)-bossCenter))[0];
      const obstacleTarget = (obstacles || []).filter(item => item && !item.dead && !item.buildingId &&
        item.type !== 'exterior_window' && !platformTypes.has(item.type) &&
        item.x < maxX - 14 && item.x + item.w > minX + 14 &&
        ['barrel','mine','debris','concrete','sandbag','halftrack','pillar','electric','flame','barbed','caltrops','searchlight','searchlight_arc','signal_mast','gothic_column','reliquary_arch','tesla_generator'].includes(item.type))
        .sort((a,b)=>Math.abs((a.x+a.w*.5)-bossCenter)-Math.abs((b.x+b.w*.5)-bossCenter))[0];
      const blockingCover = coverTarget && (coverTarget.blocksSight !== false || coverTarget.blocksActors !== false) ? coverTarget : null;
      const nearObstacle = obstacleTarget && !segmentBlockedByWorld(bossCenter, enemy.y-enemy.h*.45,
        obstacleTarget.x+obstacleTarget.w*.5, (enemy.floorY??ground)-Math.min(42,obstacleTarget.h*.45), enemy.floorY??ground)
        ? null : obstacleTarget;
      const breakTarget = blockingCover || nearObstacle;
      const coverEdgeGap = blockingCover ? Math.max(0, blockingCover.x - bossCenter, bossCenter - (blockingCover.x + blockingCover.w)) : Infinity;
      const coverInKnifeReach = !!blockingCover && coverEdgeGap <= 150;
  
      if (enemy.uberBreakTimer > 0) {
        enemy.uberBreakTimer = Math.max(0, enemy.uberBreakTimer - dt);
        enemy.aim = 0; enemy.attackPending = false;
        if (enemy.uberBreakTimer <= .001 && !enemy.uberBreakHit) {
          enemy.uberBreakHit = true;
          const target = enemy.uberBreakTarget;
          const coverStrike = !!target && !!covers?.includes(target);
          if (target && !target.dead) {
            const destroyed = onObstacleDestroyed(target, enemy);
            if (!destroyed) {
              visualFx.push({ kind: 'uberObstacleBreak', x: target.x + target.w*.5, y: (enemy.floorY??ground)-Math.min(42,target.h*.4), life: .5, max: .5, radius: 46 });
            }
            enemy.uberBreakCooldown = coverStrike ? 5.25 : 4.2;
            sweepTone(coverStrike ? 510 : 210, coverStrike ? 95 : 65, .23, 'sawtooth', .055);
            tone(55, .22, 'square', .055);
            state.notice = coverStrike
              ? 'УБЕРМУТАНТ РАЗРУБИЛ УКРЫТИЯ НОЖАМИ'
              : target.type === 'mine' ? 'УБЕРМУТАНТ РАЗДАВИЛ МИНУ · ВЗРЫВ!' : 'УБЕРМУТАНТ РАЗРУШИЛ ПРЕПЯТСТВИЕ';
          }
          enemy.uberBreakTarget = null;
          enemy.uberBreakIsCover = false;
        }
        if (enemy.uberBreakTimer <= 0) enemy.uberBreakCooldown = Math.max(enemy.uberBreakCooldown || 0, 1.0);
      } else if (alerted && hasVisualKnowledge && sameLevel && coverInKnifeReach && enemy.uberBreakCooldown <= 0 &&
          enemy.uberMeleeTimer <= 0 && enemy.uberLowerSlashTimer <= 0 && enemy.uberOverheadTimer <= 0) {
        // At close range the boss switches from suppressive fire to a dedicated
        // dual-knife strike against the cover instead of punching it.
        enemy.uberBreakTarget = blockingCover;
        enemy.uberBreakIsCover = true;
        enemy.lookDir = towardPlayer;
        enemy.uberBreakTimer = .82;
        enemy.uberBreakDuration = enemy.uberBreakTimer;
        enemy.uberBreakHit = false;
        enemy.aim = 0; enemy.attackPending = false;
        visualFx.push({ kind: 'uberCoverKnifeTell', x: bossCenter, y: enemy.y - 126,
          facing: enemy.lookDir, life: enemy.uberBreakTimer, max: enemy.uberBreakTimer,
          targetX: blockingCover.x + blockingCover.w * .5 });
        state.notice = 'УБЕРМУТАНТ ПОДНИМАЕТ НОЖИ ДЛЯ УДАРА ПО УКРЫТИЮ';
      } else if (alerted && sameLevel && !blockingCover && gap > 115 && gap < 610 && nearObstacle &&
          enemy.uberBreakCooldown <= 0 && enemy.uberMeleeTimer <= 0 && enemy.uberLowerSlashTimer <= 0) {
        enemy.uberBreakTarget = nearObstacle;
        enemy.uberBreakIsCover = false;
        enemy.uberBreakTimer = 1.02;
        enemy.uberBreakDuration = enemy.uberBreakTimer;
        enemy.uberBreakHit = false;
        enemy.aim = 0; enemy.attackPending = false;
        visualFx.push({ kind: 'uberObstacleBreakTell', x: bossCenter, y: enemy.y - 126,
          life: enemy.uberBreakTimer, max: enemy.uberBreakTimer,
          targetX: nearObstacle.x + nearObstacle.w * .5 });
        state.notice = 'УБЕРМУТАНТ ЗАНОСИТ РУКИ ДЛЯ УДАРА ПО ПРЕПЯТСТВИЮ';
      } else if (alerted && sameLevel && blockingCover && !coverInKnifeReach && hasVisualKnowledge &&
          gap > 115 && gap < 610 && enemy.uberBreakCooldown <= 0) {
        // While the cover is still outside knife reach, suppress it with the
        // chest-mounted machine gun. Normal projectile collision damages the
        // cover; once the boss closes the final distance it uses the knives.
        enemy.aim = (enemy.aim || 0) + dt;
        if (enemy.aim >= .72 && enemy.fireCooldown <= 0) {
          launchEnemyAttack(enemy);
          enemy.fireCooldown = 1.45;
          enemy.aim = 0;
          visualFx.push({ kind: 'muzzleFlash', x: bossCenter + towardPlayer * 22, y: enemy.y - 94, life: .12, max: .12 });
          state.notice = 'УБЕРМУТАНТ ПОДАВЛЯЕТ УКРЫТИЕ ПУЛЕМЁТНЫМ ОГНЁМ';
        }
      }
  
      if (enemy.uberRage) {
        enemy.aim = 0; enemy.attackPending = false;
        const verticalBlock = !!breakTarget;
        if (!enemy.uberBreakTimer && visible && !verticalBlock && gap > 76) {
          enemy.x -= Math.sign(dx) * 245 * getEnemyMovementScale(enemy) * dt;
          enemy.runPhase += dt * 12;
          enemy.walkBlend = 1;
        }
      } else if (visible && !enemy.uberBreakTimer && !enemy.uberKnifeThrowTimer && !(blockingCover && !coverInKnifeReach && hasVisualKnowledge)) {
        if (enemy.uberApproach && gap > 122 && !breakTarget) {
          const blocked = segmentBlockedByWorld(enemy.x + enemy.w * .5, enemy.y - 95,
            player.x + player.w * .5, player.y - 45, enemy.floorY ?? ground);
          if (!blocked) {
            enemy.x -= Math.sign(dx) * 58 * getEnemyMovementScale(enemy) * dt;
            enemy.walkBlend = 1;
            enemy.runPhase += dt * 3.2;
          }
        }
        if (enemy.uberKnifeThrowTimer <= 0 && enemy.uberBreakTimer <= 0) {
          enemy.aim += dt;
          if (enemy.aim >= 3.5 && enemy.fireCooldown <= 0) {
            launchEnemyAttack(enemy);
            enemy.fireCooldown = 2.8;
            enemy.aim = 0;
          }
        }
      } else {
        enemy.aim = Math.max(0, enemy.aim - dt * .8);
      }
  
      // Upper and lower knives are separate close-range patterns. The lower pair
      // performs a cross-cut with its own tell, contact frame and recovery window.
      enemy.uberMeleeDuration = Math.max(.5, Number(enemy.uberMeleeDuration) || .76);
      enemy.uberMeleeTimer = Math.max(0, (enemy.uberMeleeTimer || 0) - dt);
      enemy.uberLowerSlashDuration = Math.max(.55, Number(enemy.uberLowerSlashDuration) || .82);
      enemy.uberLowerSlashTimer = Math.max(0, (enemy.uberLowerSlashTimer || 0) - dt);
      if (visible && player.onGround && gap >= 72 && gap < 148 && enemy.uberLowerSlashCooldown <= 0 &&
          enemy.uberLowerSlashTimer <= 0 && enemy.uberMeleeTimer <= 0 && enemy.uberOverheadTimer <= 0 && enemy.uberBreakTimer <= 0) {
        enemy.lookDir = dx > 0 ? 1 : -1;
        enemy.uberLowerSlashTimer = enemy.uberLowerSlashDuration;
        enemy.uberLowerSlashHit = false;
        enemy.uberLowerSlashCooldown = 2.35;
        enemy.aim = 0; enemy.attackPending = false;
        visualFx.push({ kind: 'uberLowerKnifeTell', x: bossCenter, y: enemy.y - 72, facing: enemy.lookDir, life: .26, max: .26 });
        sweepTone(260, 135, .15, 'sawtooth', .04);
        state.notice = 'УБЕРМУТАНТ ЗАНОСИТ НИЖНИЕ НОЖИ';
      }
      if (enemy.uberLowerSlashTimer > 0) {
        enemy.aim = 0; enemy.attackPending = false;
        const progress = 1 - enemy.uberLowerSlashTimer / enemy.uberLowerSlashDuration;
        if (!enemy.uberLowerSlashHit && progress >= .52) {
          enemy.uberLowerSlashHit = true;
          const box = getTargetBox();
          const targetX = box.x + box.w * .5;
          const targetY = box.y + box.h * .6;
          const blocked = segmentBlockedByWorld(bossCenter + enemy.lookDir*26, enemy.y - 62, targetX, targetY, enemy.floorY ?? ground);
          visualFx.push({ kind: 'uberLowerKnifeSlash', x: targetX, y: player.y - 38, facing: enemy.lookDir, life: .32, max: .32 });
          addParticles(targetX, player.y - 38, '#c94a55', 14);
          sweepTone(480, 94, .2, 'sawtooth', .05);
          if (!isCurrentlyHidden() && !blocked && sameLevel && player.onGround &&
              Math.abs(targetX - bossCenter) < 156 && (actorTarget || damageCooldown <= 0)) {
            applyTargetDamage(2); state.notice = actorTarget ? 'УБЕРМУТАНТ АТАКУЕТ GEIST' : 'УБЕРМУТАНТ РАССЁК НИЖНИМИ НОЖАМИ';
          } else state.notice = 'УБЕРМУТАНТ ПРОМАХНУЛСЯ НИЖНИМИ НОЖАМИ';
        }
      }
  
      // Original upper-hand dual-knife combo remains as the next close-range option.
      if (visible && player.onGround && gap < 154 && enemy.uberMeleeCooldown <= 0 &&
          enemy.uberMeleeTimer <= 0 && enemy.uberLowerSlashTimer <= 0 && enemy.uberOverheadTimer <= 0 && enemy.uberBreakTimer <= 0) {
        enemy.lookDir = dx > 0 ? 1 : -1;
        enemy.uberMeleeTimer = enemy.uberMeleeDuration;
        enemy.uberMeleeHit = false;
        enemy.uberMeleeCooldown = 1.42;
        enemy.aim = 0; enemy.attackPending = false;
        visualFx.push({ kind: 'uberKnifeTell', x: bossCenter, y: enemy.y - 132, facing: enemy.lookDir, life: .24, max: .24 });
        sweepTone(300, 170, .13, 'sawtooth', .035);
        state.notice = 'УБЕРМУТАНТ ПОДНИМАЕТ ОБА НОЖА';
      }
      if (enemy.uberMeleeTimer > 0) {
        enemy.aim = 0;
        enemy.attackPending = false;
        const progress = 1 - enemy.uberMeleeTimer / enemy.uberMeleeDuration;
        if (!enemy.uberMeleeHit && progress >= .48) {
          enemy.uberMeleeHit = true;
          const currentPlayerBox = getTargetBox();
          const playerCenterX = currentPlayerBox.x + currentPlayerBox.w * .5;
          const mutantCenterX = enemy.x + enemy.w * .5;
          const playerCenterY = currentPlayerBox.y + currentPlayerBox.h * .5;
          const blocked = segmentBlockedByWorld(mutantCenterX, enemy.y - 96, playerCenterX, playerCenterY, enemy.floorY ?? ground);
          visualFx.push({ kind: 'uberKnifeCross', x: playerCenterX, y: player.y - 45, facing: enemy.lookDir || 1, life: .3, max: .3 });
          addParticles(playerCenterX, player.y - 45, '#c94a55', 12);
          sweepTone(510, 105, .2, 'sawtooth', .052);
          tone(84, .12, 'square', .035);
          if (!isCurrentlyHidden() && !blocked && sameLevel && player.onGround &&
              Math.abs(playerCenterX - mutantCenterX) < 158 && (actorTarget || damageCooldown <= 0)) {
            applyTargetDamage(3); state.notice = actorTarget ? 'УБЕРМУТАНТ АТАКУЕТ GEIST' : 'УБЕРМУТАНТ РАССЁК ВАС ДВУМЯ НОЖАМИ';
          } else state.notice = 'УБЕРМУТАНТ ПРОМАХНУЛСЯ НОЖАМИ';
        }
      }
  
      enemy.uberOverheadTimer = Math.max(0, (enemy.uberOverheadTimer || 0) - dt);
      if (!hidden && !player.onGround && sameLevel && gap < 116 && enemy.uberKnifeCooldown <= 0 &&
          enemy.uberOverheadTimer <= 0 && enemy.uberMeleeTimer <= 0 && enemy.uberLowerSlashTimer <= 0 && enemy.uberBreakTimer <= 0) {
        enemy.uberKnifeCooldown = 1.05;
        enemy.uberOverheadTimer = .46;
        enemy.uberOverheadHit = false;
        visualFx.push({ kind: 'uberOverheadTell', x: bossCenter, y: enemy.y - 180, life: .22, max: .22 });
      }
      if (enemy.uberOverheadTimer > 0 && !enemy.uberOverheadHit && enemy.uberOverheadTimer <= .22) {
        enemy.uberOverheadHit = true;
        visualFx.push({ kind: 'knifeArc', x: bossCenter, y: enemy.y - 174, life: .28, max: .28 });
        addParticles(player.x + player.w * .5, player.y - 45, '#c94a55', 10);
        sweepTone(420, 110, .16, 'sawtooth', .04);
        const currentPlayerBox = getTargetBox();
        if (!isCurrentlyHidden() && Math.abs(currentPlayerBox.x + currentPlayerBox.w * .5 - bossCenter) < 126 && (actorTarget || damageCooldown <= 0)) {
          applyTargetDamage(2); state.notice = actorTarget ? 'УБЕРМУТАНТ АТАКУЕТ GEIST' : 'УДЕРЖИВАЙТЕСЬ: УБЕРМУТАНТ НАНЁС УДАР СВЕРХУ';
        }
      }
    }
  return updateUberMutant;
}

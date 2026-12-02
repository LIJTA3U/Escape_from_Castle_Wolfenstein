import { findPlayerCover, isCoveredFromEnemy } from '../../world/cover-system.js';

/** Dedicated controller for grenadier cover grenade combat. */
export function createGrenadierCoverController(options = {}) {
  const { ground = 590, tone } = options;
  function updateGrenadierCoverGrenade(enemy, {
      dt, player, covers, enemyBullets, visualFx, sameLevel, hidden, state, hasVisualKnowledge = false
    } = {}) {
      if (!enemy || enemy.dead || enemy.type !== 3 || enemy.stun > 0 || !player) return false;
      enemy.grenadierGrenadeCooldown = Math.max(0, (enemy.grenadierGrenadeCooldown || 0) - dt);
      const centerX = enemy.x + enemy.w * .5;
      const targetCover = findPlayerCover(player, covers);
      const covered = !!targetCover && isCoveredFromEnemy(player, covers, centerX, { groundY: ground });
      const gap = Math.abs((player.x + player.w * .5) - centerX);
  
      if (enemy.grenadierGrenadeTimer > 0) {
        enemy.grenadierGrenadeTimer = Math.max(0, enemy.grenadierGrenadeTimer - dt);
        enemy.aim = 0;
        if (!enemy.grenadierGrenadeCover || !covers.includes(enemy.grenadierGrenadeCover) || !sameLevel) {
          enemy.grenadierGrenadeTimer = 0;
          enemy.grenadierGrenadeCover = null;
          return true;
        }
        if (enemy.grenadierGrenadeTimer <= 0) {
          const floorY = enemy.floorY ?? ground;
          const cover = enemy.grenadierGrenadeCover;
          const coverCenter = cover.x + cover.w * .5;
          const targetSide = centerX <= coverCenter ? 1 : -1;
          // Land just beyond the far edge, never on the player's body. The
          // longer arc gives the player a real reaction window and avoids the
          // former near-instant high-speed snap onto a crouched target.
          const targetX = targetSide > 0 ? cover.x + cover.w + 24 : cover.x - 24;
          const startX = centerX + (targetX < centerX ? -12 : 12);
          const startY = enemy.y - 62;
          const targetY = floorY - 8;
          const frames = Math.max(66, Math.min(108, Math.abs(targetX - startX) / 4.6));
          const gravity = .18;
          const vx = (targetX - startX) / frames;
          const vy = (targetY - startY - .5 * gravity * frames * frames) / frames;
          enemyBullets.push({ type: 'grenadierGrenade', ownerType: enemy.type, ownerId: enemy.id ?? null, x: startX, y: startY, vx, vy, gravity,
            r: 9, life: frames / 60 + .4, fuse: frames / 60, targetX, targetY,
            floorY, launched: true, targetCover: enemy.grenadierGrenadeCover });
          visualFx.push({ kind: 'grenadierGrenadeLaunch', x: startX, y: startY, life: .28, max: .28, radius: 18 });
          enemy.grenadierGrenadeCooldown = 7.5;
          enemy.grenadierGrenadeCover = null;
          state.notice = 'МУТАНТ-ГРЕНАДЁР ЗАКИДЫВАЕТ ГРАНАТУ ЗА УКРЫТИЕ';
          tone(150, .11, 'sawtooth', .045);
        }
        return true;
      }
  
      if (sameLevel && covered && enemy.alerted && hasVisualKnowledge && gap > 135 && gap < 560 &&
          enemy.grenadierGrenadeCooldown <= 0) {
        enemy.grenadierGrenadeCover = targetCover;
        enemy.grenadierGrenadeTimer = 1.35;
        enemy.aim = 0;
        const landingX = centerX <= targetCover.x + targetCover.w * .5 ? targetCover.x + targetCover.w + 24 : targetCover.x - 24;
        visualFx.push({ kind: 'grenadierGrenadeTell', x: centerX + (enemy.facingPlayer ? -14 : 14), y: enemy.y - 62, life: 1.35, max: 1.35 });
        state.notice = 'ГРЕНАДЁР ГОТОВИТ БРОСОК ЗА УКРЫТИЕ';
        tone(220, .08, 'triangle', .035);
        return true;
      }
      return false;
    }
  return updateGrenadierCoverGrenade;
}

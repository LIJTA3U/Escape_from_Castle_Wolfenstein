import { chooseSnifferAttack, SNIFFER_ATTACK_WINDUP } from '../enemy-attack-system.js';
import { getEnemyMovementScale } from '../enemy-status-system.js';

/** Dedicated controller for sniffer combat. */
export function createSnifferAttackController(options = {}) {
  const { hurt, damageEnemy = () => ({ applied: 0 }), addParticles, tone, random = Math.random } = options;
  function updateSniffer(enemy, { dt, player, hidden, sameLevel, damageCooldown, state, visualFx = [], hostileTarget = null }) {
      if (!enemy || enemy.dead || enemy.type !== 13 || enemy.stun > 0) return;
      const floorY = enemy.floorY ?? 590;
      const playerCenter = player.x + player.w * .5;
      const center = enemy.x + enemy.w * .5;
      const dx = playerCenter - center;
      const gap = Math.abs(dx);
      const direction = Math.sign(dx) || enemy.sniffFacing || -1;
      const movementScale = getEnemyMovementScale(enemy);
      const wasWindingUp = (enemy.sniffWindup || 0) > 0 || enemy.snifferState === 'windup';
  
      const gaitState = enemy.snifferState || 'sniff';
      const gaitSpeed = gaitState === 'charge' ? 7.2 : gaitState === 'stalk' ? 5.6 : 2.2;
      enemy.sniffPhase = (enemy.sniffPhase || 0) + dt * gaitSpeed;
      enemy.sniffCooldown = Math.max(0, (enemy.sniffCooldown || 0) - dt);
      enemy.sniffRecover = Math.max(0, (enemy.sniffRecover || 0) - dt);
      enemy.sniffFacing = direction;
      enemy.sniffCrouch = Math.max(0, (enemy.sniffCrouch || 0) - dt * 2.6);
  
      if (!sameLevel || hidden) {
        enemy.snifferState = 'sniff';
        enemy.quadrupedRun = false;
        enemy.sniffWindup = 0;
        enemy.sniffCrouch = 0;
        enemy.y = floorY;
        return;
      }
  
      if (wasWindingUp) {
        const total = enemy.sniffVariant === 'lungeClaw' ? SNIFFER_ATTACK_WINDUP.lungeClaw : SNIFFER_ATTACK_WINDUP.rake;
        enemy.snifferState = 'windup';
        enemy.sniffWindup = Math.max(0, (enemy.sniffWindup || 0) - dt);
        const progress = Math.max(0, Math.min(1, 1 - enemy.sniffWindup / total));
        // The shoulder cage drops and the forelimbs brace on the ground throughout the tell.
        enemy.sniffCrouch = Math.max(enemy.sniffCrouch, Math.min(1, progress * 1.35));
        const currentGap = Math.abs(playerCenter - (enemy.x + enemy.w * .5));
        const braceRange = enemy.sniffVariant === 'lungeClaw' ? 88 : 74;
        if (currentGap > braceRange) {
          enemy.x += direction * Math.min(48 * movementScale * dt, Math.max(0, currentGap - braceRange));
        }
        if (enemy.sniffWindup <= .001) {
          const impactGap = Math.abs(playerCenter - (enemy.x + enemy.w * .5));
          const range = enemy.sniffVariant === 'lungeClaw' ? 118 : 98;
          if (impactGap < range && damageCooldown <= 0) {
            if (hostileTarget) damageEnemy(hostileTarget, 1, 'mutant-friendly-fire');
            else hurt();
            if (enemy.sniffVariant === 'lungeClaw') {
              if (!hostileTarget) { player.knockbackVelocity = direction * 460;
                player.knockbackTime = .16; }
              state.notice = 'НЮХАЧ ВПИЛСЯ КОГТЯМИ';
            } else {
              state.notice = 'НЮХАЧ РАЗОРВАЛ КОГТЯМИ';
            }
            addParticles(playerCenter, player.y - 36, '#91a37a', 12);
          } else {
            state.notice = 'НЮХАЧ ПРОМАХНУЛСЯ';
            addParticles(center, floorY - 24, '#777e6c', 7);
          }
          visualFx.push({ kind: 'snifferSlash', x: center + direction * 35, y: floorY - 54,
            facing: direction, attack: enemy.sniffVariant, life: .32, max: .32 });
          tone(enemy.sniffVariant === 'lungeClaw' ? 74 : 106, .11, 'sawtooth', .035);
          enemy.sniffRecover = .48;
          enemy.sniffCooldown = enemy.sniffVariant === 'lungeClaw' ? 1.7 : 1.3;
          enemy.snifferState = 'recover';
          enemy.sniffVariant = null;
          enemy.sniffCrouch = .85;
        }
      } else if (enemy.sniffRecover > 0) {
        enemy.snifferState = 'recover';
        enemy.quadrupedRun = false;
        enemy.y = floorY;
        enemy.sniffCrouch = Math.max(enemy.sniffCrouch, enemy.sniffRecover / .48 * .75);
      } else if (gap < 142 && enemy.sniffCooldown <= 0) {
        enemy.sniffVariant = chooseSnifferAttack(random);
        enemy.sniffWindup = enemy.sniffVariant === 'lungeClaw'
          ? SNIFFER_ATTACK_WINDUP.lungeClaw : SNIFFER_ATTACK_WINDUP.rake;
        enemy.snifferState = 'windup';
        enemy.quadrupedRun = false;
        enemy.sniffCrouch = .08;
        enemy.attackPhase = (enemy.attackPhase || 0) + Math.PI * .5;
        visualFx.push({ kind: 'snifferTell', x: center, y: floorY - 64, life: .55, max: .55 });
        state.notice = 'НЮХАЧ ОПУСКАЕТ КОРПУС · ГОТОВИТ ВЫПАД';
        tone(170, .075, 'triangle', .024);
      } else {
        // The Sniffer never rises into a bipedal run: it gallops low on both hands
        // and hind legs, accelerating as it closes the gap to the player.
        enemy.snifferState = gap < 220 ? 'stalk' : 'charge';
        if (gap > 62 && gap < 760) {
          const speed = enemy.snifferState === 'charge' ? 278 : 188;
          const step = Math.min(speed * movementScale * dt, Math.max(0, gap - 76));
          enemy.x += direction * step;
        }
        // Keep the collision body planted; the renderer animates a low-amplitude
        // sinusoidal shoulder/hip motion from the same continuous phase.
        enemy.y = floorY;
        enemy.quadrupedRun = true;
      }
  
      if (enemy.dynamiteVariant && enemy.hp <= 1 && !enemy.dynamiteFusing) {
        enemy.dynamiteFusing = true;
        enemy.dynamiteFuse = .38;
        visualFx.push({ kind: 'snifferFuse', x: enemy.x + enemy.w * .5, y: floorY - 70, life: .38, max: .38 });
        tone(720, .04, 'square', .03);
      }
      if (enemy.dynamiteFusing) enemy.dynamiteFuse = Math.max(0, enemy.dynamiteFuse - dt);
    }
  return updateSniffer;
}

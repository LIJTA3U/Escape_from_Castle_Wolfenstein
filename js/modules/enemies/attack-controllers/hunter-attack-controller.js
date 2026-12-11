import { chooseHunterMeleeVariant } from '../enemy-attack-system.js';
import { isEnemyOnPlayerFloor } from '../../player/player-floor-utils.js';

/** Dedicated controller for hunter combat. */
export function createHunterAttackController(options = {}) {
  const { ground = 590, hurt, damageEnemy = () => ({ applied: 0 }), addParticles, random = Math.random } = options;
  function updateHunter(enemy, { dt, player, hidden, sameLevel, damageCooldown, state, hostileTarget = null }) {
      if (!enemy || enemy.dead || enemy.type !== 4 || enemy.stun > 0 || hidden) return;
      const distance = Math.abs(enemy.x - player.x);
      const onSameLevel = typeof sameLevel === 'boolean' ? sameLevel : isEnemyOnPlayerFloor(enemy, player, ground, 66);
      enemy.meleeAnim = Math.max(0, (enemy.meleeAnim || 0) - dt);
      if (distance < 106 && onSameLevel) {
        enemy.meleeCooldown = Math.max(0, (enemy.meleeCooldown || 0) - dt);
        if (enemy.meleeWindup > 0) {
          enemy.meleeWindup -= dt;
          enemy.meleeAnim = Math.max(enemy.meleeAnim, .08);
          if (enemy.meleeWindup <= 0) {
            if (distance < (enemy.meleeVariant === 'doubleClaw' ? 112 : 100) && damageCooldown <= 0) {
              if (hostileTarget) damageEnemy(hostileTarget, 1, 'mutant-friendly-fire');
              else hurt();
              const away = player.x + player.w * .5 >= enemy.x + enemy.w * .5 ? 1 : -1;
              if (enemy.meleeVariant === 'powerPunch') {
                if (!hostileTarget) { player.knockbackVelocity = away * 1140; player.knockbackTime = .28; }
                state.notice = 'МУТАНТ-ОХОТНИК ОБРУШИЛ ТЯЖЁЛЫЙ КУЛАК';
                addParticles(player.x + player.w * .5, player.y - 42, '#a6d56d', 16);
              } else if (enemy.meleeVariant === 'doubleClaw') {
                state.notice = 'МУТАНТ-ОХОТНИК ПРОВЁЛ ДВОЙНОЙ РАЗРЫВАЮЩИЙ УДАР';
                addParticles(player.x + player.w * .5, player.y - 44, '#b5cd82', 14);
              } else {
                state.notice = enemy.meleeVariant === 'leftSwipe'
                  ? 'МУТАНТ-ОХОТНИК РАССЁК СЛЕВА НАПРАВО'
                  : 'МУТАНТ-ОХОТНИК РАССЁК СПРАВА НАЛЕВО';
                addParticles(player.x + player.w * .5, player.y - 38, '#a6d56d', 10);
              }
              enemy.meleeImpact = .22;
            }
            enemy.meleeCooldown = enemy.meleeVariant === 'doubleClaw' ? 1.9 : 1.55;
            enemy.meleeRecover = .22;
            enemy.meleePose = enemy.meleeVariant;
            enemy.meleeVariant = null;
          }
        } else if (enemy.meleeCooldown <= 0 && (enemy.meleeRecover || 0) <= 0) {
          enemy.meleeVariant = chooseHunterMeleeVariant(random);
          enemy.meleePose = enemy.meleeVariant;
          const durations = { powerPunch: .46, leftSwipe: .30, rightSwipe: .30, doubleClaw: .39 };
          enemy.meleeWindup = durations[enemy.meleeVariant];
          enemy.meleeAnim = enemy.meleeWindup;
          enemy.meleePhase = 0;
          enemy.aim = 0;
          state.notice = ({ powerPunch: 'МУТАНТ-ОХОТНИК ЗАНОСИТ ТЯЖЁЛЫЙ КУЛАК', leftSwipe: 'МУТАНТ-ОХОТНИК ГОТОВИТ ЛЕВЫЙ РУБЯЩИЙ УДАР', rightSwipe: 'МУТАНТ-ОХОТНИК ГОТОВИТ ПРАВЫЙ РУБЯЩИЙ УДАР', doubleClaw: 'МУТАНТ-ОХОТНИК РАСКРЫВАЕТ ОБЕ КОГТИСТЫЕ РУКИ' })[enemy.meleeVariant];
        }
        enemy.meleeRecover = Math.max(0, (enemy.meleeRecover || 0) - dt);
      } else {
        enemy.meleeWindup = 0; enemy.meleeVariant = null;
        enemy.meleeRecover = Math.max(0, (enemy.meleeRecover || 0) - dt);
      }
    }
  return updateHunter;
}

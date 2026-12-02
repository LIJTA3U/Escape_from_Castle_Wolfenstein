import { findPlayerCover, isCoveredFromEnemy } from '../world/cover-system.js';

/**
 * Hunter and Sniffer can claw a cover that hides their target. Their wind-up and
 * recovery are deliberately 1.25x their ordinary melee cadence; dogs and Geist
 * are never eligible for cover destruction.
 */
export function createEnemyCoverMeleeController({
  ground = 590,
  damageCover = () => ({ damaged: false, destroyed: false }),
  addParticles = () => {},
  tone = () => {}
} = {}) {
  function update(enemy, { dt, player, covers, sameLevel, state, hasVisualKnowledge = false } = {}) {
    if (!enemy || enemy.dead || ![4, 13].includes(enemy.type) || enemy.stun > 0 || !player ||
        !Array.isArray(covers) || !sameLevel || !enemy.alerted || !hasVisualKnowledge) return false;

    const cover = findPlayerCover(player, covers);
    if (!cover || !covers.includes(cover) || !isCoveredFromEnemy(player, covers, enemy.x + enemy.w * .5, { groundY: ground })) {
      enemy.coverMeleeTarget = null;
      enemy.coverMeleeWindup = 0;
      return false;
    }

    const center = enemy.x + enemy.w * .5;
    const nearestX = Math.max(cover.x, Math.min(cover.x + cover.w, center));
    const gap = Math.abs(center - nearestX);
    if (gap > 178 || Math.abs((enemy.floorY ?? ground) - (cover.floorY ?? ground)) > 58) return false;

    enemy.coverMeleeTarget = cover;
    enemy.coverMeleeCooldown = Math.max(0, (enemy.coverMeleeCooldown || 0) - dt);
    if (enemy.coverMeleeWindup > 0) {
      enemy.coverMeleeWindup = Math.max(0, enemy.coverMeleeWindup - dt);
      enemy.aim = 0;
      enemy.walkBlend = 0;
      if (enemy.coverMeleeWindup <= 0) {
        if (covers.includes(cover)) {
          const result = damageCover(cover, 1, { source: enemy.type === 4 ? 'hunter-melee' : 'sniffer-melee',
            impact: { x: nearestX, y: (cover.floorY ?? ground) - cover.h * .55 } });
          addParticles(nearestX, (cover.floorY ?? ground) - cover.h * .55,
            enemy.type === 4 ? '#9aaf75' : '#9da875', 5);
          tone(enemy.type === 4 ? 105 : 92, .075, 'sawtooth', .028);
          state.notice = result.destroyed ? 'УКРЫТИЕ РАЗБИТО УДАРАМИ' : 'ВРАГ РАЗРУШАЕТ ВАШЕ УКРЫТИЕ';
        }
        enemy.coverMeleeCooldown = (enemy.type === 4 ? 1.55 : 1.3) * 1.25;
        enemy.coverMeleeImpact = .18;
      }
      return true;
    }

    if (enemy.coverMeleeCooldown <= 0) {
      enemy.coverMeleeWindup = (enemy.type === 4 ? .46 : .34) * 1.25;
      enemy.coverMeleePose = enemy.type === 4 ? 'coverSmash' : 'coverRake';
      enemy.aim = 0;
      enemy.walkBlend = 0;
      state.notice = enemy.type === 4 ? 'МУТАНТ-ОХОТНИК БЬЁТ ПО УКРЫТИЮ' : 'SNIFFER РАЗРЫВАЕТ УКРЫТИЕ';
      tone(145, .055, 'triangle', .025);
    }
    return true;
  }
  return Object.freeze({ update });
}

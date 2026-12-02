import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';

/** Small local coordinator: one dog commits to an attack while nearby packmates flank. */
const ATTACKING = new Set(['windup', 'leap', 'latched']);

export function createDogPackSystem({ coordinationRange = 520, flankDistance = 112 } = {}) {
  function coordinate(enemies, player, { canSee = () => false, ground = 590 } = {}) {
    const center = player.x + player.w * 0.5;
    const floorY = getPlayerLogicalFloorY(player, ground);
    const candidates = enemies.filter(enemy => !enemy.dead && enemy.type === 7 &&
      Math.abs((enemy.floorY ?? floorY) - floorY) < 72 &&
      Math.abs((enemy.x + enemy.w * 0.5) - center) <= coordinationRange);
    const active = candidates.find(enemy => ATTACKING.has(enemy.dogState));
    const visible = candidates.filter(enemy => canSee(enemy));
    const alerted = candidates.filter(enemy => enemy.dogAlerted);
    const leader = active || visible.slice().sort((a, b) =>
      Math.abs((a.x + a.w * 0.5) - center) - Math.abs((b.x + b.w * 0.5) - center))[0] || alerted.slice().sort((a, b) =>
      Math.abs((a.x + a.w * 0.5) - center) - Math.abs((b.x + b.w * 0.5) - center))[0] || candidates.slice().sort((a, b) =>
      Math.abs((a.x + a.w * 0.5) - center) - Math.abs((b.x + b.w * 0.5) - center))[0] || null;
    const roles = new Map();
    let flankIndex = 0;
    for (const enemy of candidates) {
      if (enemy === leader) {
        roles.set(enemy, { role: 'pursuer', targetX: center, canAttack: true });
        enemy.dogPackRole = 'pursuer';
        continue;
      }
      // Alternate left/right staging points so packmates do not stack on one flank.
      const side = flankIndex++ % 2 === 0 ? -1 : 1;
      const targetX = center + side * flankDistance;
      roles.set(enemy, { role: 'flanker', targetX, canAttack: false });
      enemy.dogPackRole = 'flanker';
    }
    return roles;
  }

  return Object.freeze({ coordinate });
}

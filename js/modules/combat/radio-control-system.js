import { triggerPlayerPortraitReaction } from '../player/player-state.js';

/** Destructible rooftop radio command centre with score and unique achievement. */
export function createRadioControlSystem({
  game,
  addParticles = () => {},
  trackAchievement = () => {},
  tone = () => {},
  emitRadio = () => {}
} = {}) {
  if (!game || !Array.isArray(game.obstacles)) {
    throw new TypeError('RadioControlSystem requires live game obstacles');
  }

  function damageRadioControlCenter(center, projectile = {}) {
    if (!center || center.type !== 'radio_control_center' || center.dead) return false;
    const damage = Math.max(0.25, Number(projectile.damage) || 1);
    center.hp = Math.max(0, (Number(center.hp) || center.maxHp || 6) - damage);
    center.hitFlash = 0.18;
    const cx = center.x + center.w * 0.5;
    const cy = center.y + center.h * 0.5;
    addParticles(cx, cy, '#d4c49a', 5);
    addParticles(cx, cy, '#9de3d5', 3);
    if (center.hp > 0) {
      game.notice = 'РАДИОЦЕНТР ПОВРЕЖДЁН';
      return true;
    }

    center.dead = true;
    center.deadTimer = 4.5;
    if (game.player) triggerPlayerPortraitReaction(game.player, 'radio', 2.15);
    game.score += 500;
    game.notice = 'ЦЕНТР РАДИОУПРАВЛЕНИЯ УНИЧТОЖЕН · +500';
    trackAchievement('radio_control_center');
    game.visualFx.push(
      { kind: 'radioControlBlast', x: cx, y: cy, life: 0.62, max: 0.62, radius: 92 },
      { kind: 'blast', x: cx, y: cy, life: 0.42, max: 0.42, radius: 64 }
    );
    addParticles(cx, cy, '#f4d18c', 24);
    addParticles(cx, cy, '#b8d5d0', 18);
    addParticles(cx, cy, '#66756e', 14);
    game.shake = Math.max(game.shake || 0, 3.8);
    tone(72, 0.24, 'sawtooth', 0.06);
    tone(480, 0.08, 'square', 0.022);
    emitRadio({ kind: 'radio-control-destroyed', x: cx, y: cy, floorY: center.floorY ?? game.player?.y ?? 590, range: 1280, ttl: 7.5 });
    return true;
  }

  return Object.freeze({ damageRadioControlCenter });
}

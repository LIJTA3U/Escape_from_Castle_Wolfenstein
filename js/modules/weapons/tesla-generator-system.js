import { BUILDING_FLOOR_SPACING } from '../world/building-geometry.js';
import { triggerPlayerPortraitReaction } from '../player/player-state.js';
/** Destructible Tesla-lab power generators with shared radial damage and progression. */
export function createTeslaGeneratorSystem({
  game,
  ground = 590,
  applyBlast = () => [],
  segmentBlockedByWorld = () => false,
  addParticles = () => {},
  hurt = () => {},
  trackAchievement = () => {},
  tone = () => {}
} = {}) {
  if (!game || !Array.isArray(game.obstacles) || typeof applyBlast !== 'function') {
    throw new TypeError('TeslaGeneratorSystem requires game state and blast dependencies');
  }

  function damageTeslaGenerator(generator, projectile = {}, { suppressEnemyBlast = false } = {}) {
    if (!generator || generator.type !== 'tesla_generator' || generator.dead) return false;
    const damage = Math.max(0.25, Number(projectile.damage) || 1);
    generator.hp = Math.max(0, (Number(generator.hp) || generator.maxHp || 8) - damage);
    generator.hitFlash = 0.18;
    const cx = generator.x + generator.w * 0.5;
    const cy = ground - (generator.h || 108) * 0.54;
    addParticles(cx, cy, '#8deeff', 7);
    addParticles(cx, cy, '#d4faff', 3);

    if (generator.hp > 0) {
      game.notice = 'ГЕНЕРАТОР ТЕСЛА ПОВРЕЖДЁН';
      return true;
    }

    generator.dead = true;
    if (game.player) triggerPlayerPortraitReaction(game.player, 'tesla', 2.25);
    game.score += 300;
    game.notice = 'ГЕНЕРАТОР ТЕСЛА УНИЧТОЖЕН · +300';
    trackAchievement('tesla_generator');
    const radius = 138;
    game.visualFx.push(
      { kind: 'teslaGeneratorBlast', x: cx, y: cy, life: .58, max: .58, radius },
      { kind: 'blast', x: cx, y: cy, life: .5, max: .5, radius }
    );
    addParticles(cx, cy, '#e9ffff', 24);
    addParticles(cx, cy, '#7ceaf3', 30);
    addParticles(cx, cy, '#efb56c', 12);
    game.shake = Math.max(game.shake || 0, 5.5);
    game.flash = Math.max(game.flash || 0, .055);
    tone(62, .28, 'sawtooth', .065);

    // A rocket already applies its own radial damage immediately afterwards;
    // retain the generator's self-damage and unique visuals without double-hitting enemies.
    if (!suppressEnemyBlast) {
      applyBlast({ x: cx, y: cy }, {
        radius,
        floorY: generator.floorY ?? ground,
        maxFloorDelta: 62,
        maxDamage: 6,
        minDamage: 1,
        damageType: 'tesla_generator',
        particleColor: '#8deeff',
        particleCount: 5,
        isBlocked: (ax, ay, bx, by) => segmentBlockedByWorld(ax, ay, bx, by, generator.floorY ?? ground, generator)
      });
    }

    const actor = game.player;
    const playerX = actor.x + actor.w * 0.5;
    const playerY = actor.y - (actor.h || 80) * 0.5;
    const playerFloor = actor.climbTargetY != null || actor.stairBuildingId
      ? actor.y : ground - Math.max(0, Number(actor.floorIndex) || 0) * BUILDING_FLOOR_SPACING;
    const blastFloor = generator.floorY ?? ground;
    if (Math.abs(playerFloor - blastFloor) <= 62 && Math.hypot(playerX - cx, playerY - cy) <= radius &&
        !segmentBlockedByWorld(cx, cy, playerX, playerY, blastFloor, generator)) {
      hurt();
    }
    return true;
  }

  function damageTeslaGeneratorsInBlast(center, {
    radius = 142, floorY = ground, damage = 3.5, source = 'grenade'
  } = {}) {
    if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y) ||
        !Number.isFinite(radius) || radius <= 0) return 0;
    let damaged = 0;
    for (const generator of game.obstacles) {
      if (!generator || generator.type !== 'tesla_generator' || generator.dead ||
          Math.abs((generator.floorY ?? ground) - floorY) > 68) continue;
      const left = generator.x, right = generator.x + generator.w;
      const top = (generator.floorY ?? ground) - (generator.h || 108);
      const bottom = generator.floorY ?? ground;
      const closestX = Math.max(left, Math.min(right, center.x));
      const closestY = Math.max(top, Math.min(bottom, center.y));
      const distance = Math.hypot(center.x - closestX, center.y - closestY);
      if (distance > radius || segmentBlockedByWorld(center.x, center.y,
          generator.x + generator.w * .5, (generator.floorY ?? ground) - (generator.h || 108) * .54,
          floorY, generator)) continue;
      const falloff = Math.max(0, 1 - distance / radius);
      const amount = Math.max(.5, damage * (.45 + falloff * .55));
      if (damageTeslaGenerator(generator, { kind: source, damage: amount }, { suppressEnemyBlast: true })) {
        damaged += 1;
      }
    }
    return damaged;
  }

  return Object.freeze({ damageTeslaGenerator, damageTeslaGeneratorsInBlast });
}

/**
 * Player projectile world-impact resolution.
 * Owns impact side effects while the game coordinator retains projectile travel/order.
 */
export function createPlayerProjectileImpactSystem({
  game,
  ground = 590,
  detonatePanzerRocket,
  detonateBarrel,
  addParticles,
  tone,
  damageTeslaGenerator = () => false,
  damageExteriorWindow = () => false,
  damageRadioControlCenter = () => false,
  damageSecretWall = () => false,
  damageCover = () => ({ damaged: false, destroyed: false }),
  damageCoversInBlast = () => []
}) {
  if (!game || typeof detonatePanzerRocket !== 'function' ||
      typeof detonateBarrel !== 'function' || typeof addParticles !== 'function' ||
      typeof tone !== 'function') {
    throw new TypeError('Player projectile impact system requires game state and impact callbacks');
  }

  function resolveWorldImpact(projectile, impact) {
    if (!impact) return false;
    const object = impact.object;

    if (projectile.kind === 'panzerRocket') {
      projectile.x = impact.x;
      projectile.y = impact.y;
      if (['searchlight','searchlight_arc'].includes(object?.type) && !object.dead) {
        object.hp = 0;
        object.dead = true;
        game.score += 35;
        game.notice = 'ПРОЖЕКТОР УНИЧТОЖЕН';
      }
      if (object?.type === 'barrel' && !object.dead) object.dead = true;
      if (object?.type === 'tesla_generator' && !object.dead) {
        damageTeslaGenerator(object, projectile, { suppressEnemyBlast: true });
      }
      if (object?.type === 'radio_control_center' && !object.dead) {
        damageRadioControlCenter(object, projectile);
      }
      if (object?.type === 'secret_weak_wall' && !object.dead) {
        damageSecretWall(object, projectile, impact);
      }
      if (object?.type === 'exterior_window' && !object.dead) {
        damageExteriorWindow(object, projectile, impact);
      }
      detonatePanzerRocket(projectile);
      return true;
    }

    projectile.life = 0;
    if (object?.type === 'tesla_generator' && !object.dead) {
      damageTeslaGenerator(object, projectile);
    } else if (object?.type === 'radio_control_center' && !object.dead) {
      damageRadioControlCenter(object, projectile);
    } else if (object?.type === 'secret_weak_wall' && !object.dead) {
      damageSecretWall(object, projectile, impact);
    } else if (object?.type === 'exterior_window' && !object.dead) {
      damageExteriorWindow(object, projectile, impact);
    } else if (['searchlight','searchlight_arc'].includes(object?.type) && !object.dead) {
      object.hp = (object.hp ?? 2) - 1;
      addParticles(impact.x, impact.y, '#ffe7a0', 10);
      game.visualFx.push({ kind: 'searchlightSpark', x: impact.x, y: impact.y, life: .28, max: .28 });
      if (object.hp <= 0) {
        object.dead = true;
        game.score += 35;
        game.notice = 'ПРОЖЕКТОР УНИЧТОЖЕН';
        addParticles(object.x + object.w * .5, ground - object.h + 25, '#ffcf78', 24);
        game.visualFx.push({ kind: 'blast', x: object.x + object.w * .5, y: ground - object.h + 25, life: .42, max: .42, radius: 58 });
        tone(75, .2, 'sawtooth', .05);
      }
    } else if (object?.type === 'barrel' && !object.dead) {
      detonateBarrel(object);
    } else if (impact.kind === 'cover') {
      // Field covers belong to the player. Small-arms, rail and rocket impacts
      // may spark against them but never reduce their durability.
      addParticles(impact.x, impact.y, '#9ba6a8', 4);
    } else {
      addParticles(impact.x, impact.y, '#b3a68b', 4);
    }
    return true;
  }

  return Object.freeze({ resolveWorldImpact });
}

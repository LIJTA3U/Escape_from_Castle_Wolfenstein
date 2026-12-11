import { resolveSurfaceMaterial } from '../world/surface-materials.js';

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
  sfxMetalImpact = () => {},
  damageTeslaGenerator = () => false,
  damageExteriorWindow = () => false,
  damageRadioControlCenter = () => false,
  damageSecretWall = () => false,
  damageMG42Nest = () => false,
  emitNoise = () => {},
  damageCover = () => ({ damaged: false, destroyed: false }),
  damageCoversInBlast = () => []
}) {
  if (!game || typeof detonatePanzerRocket !== 'function' ||
      typeof detonateBarrel !== 'function' || typeof addParticles !== 'function' ||
      typeof tone !== 'function') {
    throw new TypeError('Player projectile impact system requires game state and impact callbacks');
  }

  function breakInteriorLight(object, impact) {
    if (!object || object.type !== 'interior_light' || object.broken) return false;
    object.active = false; object.broken = true;
    const x = impact?.x ?? object.worldX ?? object.x ?? 0;
    const y = impact?.y ?? object.worldY ?? object.y ?? ground - 80;
    addParticles(x, y, '#e5c27b', 8);
    addParticles(x, y, '#6c7776', 5);
    game.visualFx.push({ kind: 'interiorLightBreak', x, y, life: .34, max: .34, radius: 30 });
    const building = (game.buildings || []).find(item => item.interiorLayout?.decor?.includes(object));
    emitNoise({ type: 'noise', source: 'player', kind: 'light-shatter', x, y,
      floorY: building?.floorYs?.[object.floor] ?? game.player?.y ?? ground,
      radius: 310, intensity: .8, life: 2.4, buildingId: building?.id ?? object.buildingId ?? null,
      floorIndex: Math.max(0, Math.floor(Number(object.floor) || 0)) });
    game.notice = 'СВЕТИЛЬНИК РАЗБИТ';
    tone(115, .055, 'triangle', .025);
    return true;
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
      if (object?.type === 'mg42_nest' && !object.dead) damageMG42Nest(object, projectile, impact);
      if (object?.type === 'exterior_window' && !object.dead) {
        damageExteriorWindow(object, projectile, impact);
      }
      if (object?.type === 'interior_light') breakInteriorLight(object, impact);
      detonatePanzerRocket(projectile);
      return true;
    }

    projectile.life = 0;
    const inferredMaterial = object?.material || (object && ['tesla_generator','searchlight','searchlight_arc','spotlight','projector','signal_mast','gothic_lamp','barrel','halftrack','radio_control_center'].includes(object.type) ? 'metal' : object?.type);
    const surfaceMaterial = resolveSurfaceMaterial(inferredMaterial || 'stone');
    const metalObject = !!object && surfaceMaterial.sparks;
    if (metalObject) {
      const weaponType = Number.isInteger(projectile.type) ? projectile.type : projectile.weaponIndex;
      const intensity = projectile.kind === 'rail' || weaponType === 5 ? 1.55 : projectile.kind === 'shotgun' || projectile.kind === 'shotgunPellet' || weaponType === 2 ? 1.2 : 1;
      game.visualFx.push({kind:'metalImpactSparks',x:impact.x,y:impact.y,life:.32,max:.32,radius:14+intensity*8,count:8+Math.round(intensity*3),rotation:Math.atan2(projectile.vy||0,projectile.vx||1),material:surfaceMaterial.id});
      addParticles(impact.x,impact.y,surfaceMaterial.impactColor,4+Math.round(intensity*3)); sfxMetalImpact(intensity);
    }
    if (object?.type === 'interior_light') {
      breakInteriorLight(object, impact);
    } else if (object?.type === 'tesla_generator' && !object.dead) {
      damageTeslaGenerator(object, projectile);
    } else if (object?.type === 'radio_control_center' && !object.dead) {
      damageRadioControlCenter(object, projectile);
    } else if (object?.type === 'secret_weak_wall' && !object.dead) {
      damageSecretWall(object, projectile, impact);
    } else if (object?.type === 'mg42_nest' && !object.dead) {
      damageMG42Nest(object, projectile, impact);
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

import { resolveSurfaceMaterial } from '../world/surface-materials.js';
import { createInteriorLightBreakEffect } from '../world/interior-light-fixtures.js';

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
    game.visualFx.push(createInteriorLightBreakEffect(object, x, y));
    const building = (game.buildings || []).find(item => item.interiorLayout?.decor?.includes(object));
    emitNoise({ type: 'noise', source: 'player', kind: 'light-shatter', x, y,
      floorY: building?.floorYs?.[object.floor] ?? game.player?.y ?? ground,
      radius: 310, intensity: .8, life: 2.4, buildingId: building?.id ?? object.buildingId ?? null,
      floorIndex: Math.max(0, Math.floor(Number(object.floor) || 0)) });
    game.notice = 'СВЕТИЛЬНИК РАЗБИТ';
    tone(128, .075, 'triangle', .032); tone(760, .035, 'square', .012);
    return true;
  }

  function destroyTotenkopfRocket(rocket, impact) {
    if (!rocket || rocket.type !== 'totenkopf_v2' || rocket.destroyed) return false;
    rocket.destroyed = true; rocket.dead = true; rocket.hp = 0;
    const building = (game.buildings || []).find(item => item.id === rocket.buildingId);
    if (building?.storyRocketSilo) building.storyRocketSilo.rocketDestroyed = true;
    const x = impact?.x ?? rocket.x + rocket.w * .5;
    const y = impact?.y ?? rocket.y + rocket.h * .62;
    game.score = (game.score || 0) + 500;
    game.notice = 'РАКЕТА V2 УНИЧТОЖЕНА';
    game.visualFx.push({ kind: 'totenkopfRocketBlast', x, y, life: .95, max: .95, radius: 172 });
    addParticles(x, y, '#f2d59b', 34); addParticles(x, y - 38, '#59636a', 24); addParticles(x, y - 58, '#e58a48', 18);
    game.shake = Math.max(game.shake || 0, 9); game.flash = Math.max(game.flash || 0, .12);
    tone(58, .38, 'sawtooth', .075); tone(740, .08, 'square', .025);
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
        object.dead = true; object.deadTimer = 1.2;
        game.score += 35;
        game.notice = 'ПРОЖЕКТОР УНИЧТОЖЕН';
        const lx = object.x + object.w * .5, ly = Number.isFinite(object.y) ? object.y + object.h * .42 : ground - object.h * .56;
        addParticles(lx, ly, '#ffe3a0', 18); addParticles(lx, ly, '#8b9690', 10);
        game.visualFx.push({ kind: 'searchlightBreak', x: lx, y: ly, life: .82, max: .82, radius: 64, fixtureKind: object.type });
        tone(92, .19, 'sawtooth', .045); tone(740, .055, 'triangle', .025);
      }
      if (object?.type === 'barrel' && !object.dead) object.dead = true;
      if (object?.type === 'totenkopf_v2' && !object.destroyed) {
        destroyTotenkopfRocket(object, impact);
      }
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
    if (object?.type === 'totenkopf_v2' && !object.destroyed) {
      destroyTotenkopfRocket(object, impact);
    } else if (object?.type === 'interior_light') {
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
        const lx = object.x + object.w * .5, ly = Number.isFinite(object.y) ? object.y + object.h * .42 : ground - object.h * .56;
        addParticles(lx, ly, '#ffcf78', 20); addParticles(lx, ly, '#7d8988', 12);
        game.visualFx.push({ kind: 'searchlightBreak', x: lx, y: ly, life: .82, max: .82, radius: 64, fixtureKind: object.type });
        tone(92, .19, 'sawtooth', .045); tone(740, .055, 'triangle', .025);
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

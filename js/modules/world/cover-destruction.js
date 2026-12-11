import { resolveSurfaceMaterial } from './surface-materials.js';

/** Material durability for field cover. Ordinary timber always takes at least five bullets. */
export const COVER_MATERIALS = Object.freeze({
  wood: Object.freeze({ hp: 7, debris: '#a98558', label: 'ДЕРЕВО' }),
  foliage: Object.freeze({ hp: 5, debris: '#637b4e', label: 'РАСТИТЕЛЬНОСТЬ' }),
  sandbag: Object.freeze({ hp: 10, debris: '#aa9a76', label: 'МЕШКИ С БЕТОНОМ' }),
  concrete: Object.freeze({ hp: 16, debris: '#8b9290', label: 'БЕТОН' }),
  stone: Object.freeze({ hp: 18, debris: '#9a978b', label: 'КАМЕНЬ' }),
  steel: Object.freeze({ hp: 24, debris: '#82939a', label: 'СТАЛЬ' })
});

export function inferCoverMaterial(cover) {
  if (!cover) return 'wood';
  if (Object.hasOwn(COVER_MATERIALS, cover.material)) return cover.material;
  if (cover.armouredEmplacement || cover.armouredWreck) return 'steel';
  if (cover.bunker) return 'concrete';
  if (cover.bush) return 'foliage';
  if (cover.type === 'gothic_column' || cover.type === 'reliquary_arch' || cover.material === 'stone') return 'stone';
  if (cover.kind === 'vertical-stone-cover') return 'stone';
  if (cover.kind === 'sandbag' || cover.material === 'sandbag') return 'sandbag';
  if (cover.high) return 'concrete';
  return 'wood';
}

export function getCoversInMeleeReach(covers, centerX, floorY = 590, { radius = 166, floorTolerance = 54 } = {}) {
  if (!Array.isArray(covers) || !Number.isFinite(centerX) || !Number.isFinite(floorY) ||
      !Number.isFinite(radius) || radius < 0 || !Number.isFinite(floorTolerance) || floorTolerance < 0) return [];
  return covers.filter(cover => {
    if (!cover || cover.dead || !Number.isFinite(cover.x) || !Number.isFinite(cover.w)) return false;
    if (Math.abs((cover.floorY ?? floorY) - floorY) > floorTolerance) return false;
    const edgeDistance = Math.max(0, cover.x - centerX, centerX - (cover.x + cover.w));
    return edgeDistance <= radius;
  });
}

export function ensureCoverDurability(cover) {
  if (!cover || typeof cover !== 'object') return null;
  const material = inferCoverMaterial(cover);
  cover.material = material;
  const profile = COVER_MATERIALS[material];
  if (!Number.isFinite(cover.maxHp) || cover.maxHp < 5) cover.maxHp = profile.hp;
  if (!Number.isFinite(cover.hp)) cover.hp = cover.maxHp;
  cover.hp = Math.max(0, Math.min(cover.maxHp, cover.hp));
  return cover;
}

function distanceToCover(center, cover, ground) {
  const left = cover.x, right = cover.x + cover.w;
  const top = ground - cover.h, bottom = ground;
  const closestX = Math.max(left, Math.min(right, center.x));
  const closestY = Math.max(top, Math.min(bottom, center.y));
  return Math.hypot(center.x - closestX, center.y - closestY);
}

/**
 * Owns cover damage and removal. Enemy weapons use normal per-hit damage; their
 * slower rate is enforced by their attack controllers, not by weakening hits.
 */
export function createCoverDestructionSystem({
  game,
  ground = 590,
  addParticles = () => {},
  tone = () => {},
  onDestroyed = () => {}
} = {}) {
  if (!game || !Array.isArray(game.covers)) {
    throw new TypeError('CoverDestructionSystem requires the live cover collection');
  }

  for (const cover of game.covers) ensureCoverDurability(cover);

  function removeCover(cover) {
    const coverIndex = game.covers.indexOf(cover);
    if (coverIndex >= 0) game.covers.splice(coverIndex, 1);
    if (Array.isArray(game.obstacles)) {
      const obstacleIndex = game.obstacles.indexOf(cover);
      if (obstacleIndex >= 0) game.obstacles.splice(obstacleIndex, 1);
    }
  }

  function destroyCover(cover, { source = 'explosion', silent = false } = {}) {
    if (!cover || cover.dead || !game.covers.includes(cover)) return false;
    ensureCoverDurability(cover);
    cover.hp = 0;
    cover.dead = true;
    const x = cover.x + cover.w * 0.5;
    const y = (cover.floorY ?? ground) - cover.h * 0.48;
    const material = resolveSurfaceMaterial(cover.material);
    const coverProfile = COVER_MATERIALS[cover.material];
    const profile = { ...material, label: coverProfile?.label || material.id.toUpperCase() };
    removeCover(cover);
    if (!silent) {
      addParticles(x, y, profile.debrisColor, profile.debrisCount);
      addParticles(x, y + 8, profile.impactColor, Math.max(6, Math.round(profile.debrisCount * .45)));
      game.visualFx?.push({ kind: 'coverDebris', x, y, life: .72, max: .72, radius: Math.max(38, cover.w * .42), material: cover.material });
      game.shake = Math.max(Number(game.shake) || 0, cover.material === 'steel' ? 4 : profile.hardness > 1 ? 2.8 : 2.1);
      tone(cover.material === 'steel' ? 62 : profile.hardness > 1 ? 82 : 104, .16, 'sawtooth', .045);
    }
    game.notice = `${profile.label} · УКРЫТИЕ УНИЧТОЖЕНО`;
    onDestroyed(cover, source);
    return true;
  }

  function damageCover(cover, damage = 1, { source = 'projectile', force = false, impact = null, silent = false } = {}) {
    if (!cover || cover.dead || !game.covers.includes(cover)) return { damaged: false, destroyed: false, hp: cover?.hp ?? 0 };
    ensureCoverDurability(cover);
    if (force && source !== 'grenadier-grenade') return { damaged: true, destroyed: destroyCover(cover, { source, silent }), hp: 0 };
    const requestedAmount = Math.max(0, Number(damage) || 0);
    // Grenadier grenades are positional pressure, never a cover-breaching tool.
    // Leave at least one HP even on an already cracked object; repeated blasts
    // therefore cannot finish it off either.
    const amount = source === 'grenadier-grenade'
      ? Math.min(requestedAmount, Math.max(0, cover.hp - 1))
      : requestedAmount;
    if (amount <= 0) return { damaged: false, destroyed: false, hp: cover.hp };
    cover.hp = source === 'grenadier-grenade'
      ? Math.max(1, cover.hp - amount)
      : Math.max(0, cover.hp - amount);
    cover.hitFlash = .18;
    cover.lastDamageSource = source;
    const x = Number.isFinite(impact?.x) ? impact.x : cover.x + cover.w * .5;
    const y = Number.isFinite(impact?.y) ? impact.y : ground - cover.h * .55;
    const ratio = cover.hp / cover.maxHp;
    const profile = COVER_MATERIALS[cover.material];
    if (!silent) {
      addParticles(x, y, profile.debris, cover.material === 'steel' ? 5 : 4);
      game.visualFx?.push({ kind: 'coverImpact', x, y, life: .2, max: .2, radius: 12, material: cover.material, damageRatio: 1 - ratio });
      tone(cover.material === 'steel' ? 240 : cover.material === 'wood' ? 170 : 125, .035, 'triangle', .016);
    }
    if (cover.hp <= 0) return { damaged: true, destroyed: destroyCover(cover, { source, silent }), hp: 0 };
    game.notice = `${profile.label} · ПРОЧНОСТЬ ${Math.ceil(cover.hp)}/${cover.maxHp}`;
    return { damaged: true, destroyed: false, hp: cover.hp };
  }

  function damageCoversInBlast(center, radius, {
    damage = 6,
    floorY = ground,
    maxFloorDelta = 58,
    source = 'explosion',
    forceTarget = null,
    targetDamage = damage
  } = {}) {
    if (!center || !Number.isFinite(radius) || radius <= 0) return [];
    const results = [];
    for (const cover of [...game.covers]) {
      if (!cover || cover.dead) continue;
      const coverFloor = cover.floorY ?? ground;
      if (Math.abs(coverFloor - floorY) > maxFloorDelta) continue;
      ensureCoverDurability(cover);
      if (cover === forceTarget) {
        results.push({ cover, ...damageCover(cover, targetDamage, { source }) });
        continue;
      }
      const closest = { x: center.x, y: center.y };
      const dist = distanceToCover(closest, cover, coverFloor);
      if (dist > radius) continue;
      const falloff = Math.max(.18, 1 - dist / radius);
      results.push({ cover, ...damageCover(cover, Math.max(1, damage * falloff), { source }) });
    }
    return results;
  }

  function findCoverOnSegment(x1, y1, x2, y2, covers = game.covers, {
    floorY = ground, halfWidth = 0, halfHeight = 0, stepSize = 4
  } = {}) {
    if (!Array.isArray(covers)) return null;

    const length = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(length / Math.max(1, stepSize)));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      for (const cover of covers) {
        if (!cover || cover.dead || cover.blocksProjectiles === false) continue;
        ensureCoverDurability(cover);
        const coverFloor = cover.floorY ?? ground;
        if (Math.abs(floorY - coverFloor) > 58) continue;
        if (x + halfWidth >= cover.x && x - halfWidth <= cover.x + cover.w &&
            y + halfHeight >= coverFloor - cover.h && y - halfHeight <= coverFloor) return { cover, x, y };
      }
    }
    return null;
  }

  return Object.freeze({ damageCover, damageCoversInBlast, destroyCover, findCoverOnSegment, ensureCoverDurability });
}

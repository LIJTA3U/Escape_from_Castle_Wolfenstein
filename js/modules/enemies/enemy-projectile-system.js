import { createInteriorLightBreakEffect } from '../world/interior-light-fixtures.js';
import { triggerPlayerPortraitReaction } from '../player/player-state.js';
import { createConductiveNetwork } from '../world/conductive-network.js';

const NEAR_MISS_EXCLUDED_TYPES = new Set(['grenade', 'grenadierGrenade', 'ssATGrenade']);
/**
 * Hostile projectile, player grenade, Tesla pulse and persistent hazard updates.
 * The game coordinator retains frame ordering and supplies collision/damage callbacks.
 */
function segmentRectEntryT(x1, y1, x2, y2, rect) {
  const dx = x2 - x1, dy = y2 - y1;
  let tMin = 0, tMax = 1;
  const clip = (p, q) => {
    if (Math.abs(p) < 1e-9) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > tMax) return false; if (r > tMin) tMin = r; }
    else { if (r < tMin) return false; if (r < tMax) tMax = r; }
    return true;
  };
  if (!clip(-dx, x1 - rect.left) || !clip(dx, rect.right - x1) ||
      !clip(-dy, y1 - rect.top) || !clip(dy, rect.bottom - y1)) return null;
  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

function segmentParameter(x1, y1, x2, y2, x, y) {
  const dx = x2 - x1, dy = y2 - y1;
  const denom = dx * dx + dy * dy;
  return denom > 1e-9 ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / denom)) : 0;
}

function actorBounds(actor) {
  const floorY = Number.isFinite(actor?.floorY) ? actor.floorY : Number.isFinite(actor?.y) ? actor.y : 590;
  const height = Math.max(24, Number(actor?.h) || 54);
  return { left: Number(actor?.x) || 0, right: (Number(actor?.x) || 0) + Math.max(18, Number(actor?.w) || 42),
    top: floorY - height, bottom: floorY + 2, floorY };
}

export function createEnemyProjectileSystem({
  game, ground = 590, width = 1600, height = 900,
  getPlayerBox, getPlayerFloor, rectHit, advanceProjectile,
  segmentBlockedByWorld, traceWorldImpact = null, segmentBlockedByCover, segmentBlockedByClosedDoor,
  hurt, damageEnemy = () => ({ applied: 0 }), addParticles, tone, applyBlast, visualRandom = Math.random, onExplosion = () => {},
  damageCover = () => ({ damaged: false, destroyed: false }),
  damageCoversInBlast = () => [], damageTeslaGeneratorsInBlast = () => 0,
  findCoverOnSegment = null, destroyCover = () => false
}) {
  const required = { getPlayerBox, getPlayerFloor, rectHit, advanceProjectile,
    segmentBlockedByWorld, segmentBlockedByCover, segmentBlockedByClosedDoor,
    hurt, addParticles, tone, applyBlast };
  if (!game || Object.entries(required).some(([key, value]) => typeof value !== 'function')) {
    throw new TypeError('Enemy projectile system requires game state and collision/damage callbacks');
  }

  function update(dt, playerBox = getPlayerBox()) {
    const player = game.player;
    const covers = game.covers;
    const traversing = player.climbTargetY != null || !!player.stairBuildingId;
    const floorTolerance = traversing ? 100 : 55;
    let conductiveNetwork = null;
    for (const b of game.enemyBullets) {
      if (b.type === 'teslaPulse') {
        b.age += dt; b.life -= dt;
        const actorTarget = b.targetActorRef && !b.targetActorRef.dead ? b.targetActorRef : null;
        const box = getPlayerBox();
        const targetX = actorTarget ? actorTarget.x + (actorTarget.w || 0) * .5 : box.x + box.w * .5;
        const targetY = actorTarget ? (actorTarget.floorY ?? actorTarget.y ?? ground) - (actorTarget.h || 54) * .5
          : player.y - (player.crouch ? 34 : 54);
        const targetFloor = actorTarget ? (actorTarget.floorY ?? actorTarget.y ?? ground) : getPlayerFloor();
        const radius = 170 * Math.min(1, b.age / b.maxLife);
        const gap = Math.abs(targetX - b.x);
        const sameFloor = Math.abs(targetFloor - (b.floorY ?? ground)) < floorTolerance;
        const blocked = segmentBlockedByWorld(b.x, b.y, targetX, targetY, b.floorY ?? ground) ||
          segmentBlockedByCover(b.x, b.y, targetX, targetY, covers,
            { groundY: ground, floorY: b.floorY ?? ground, halfWidth: 8, halfHeight: 8 });
        if (blocked && !conductiveNetwork) conductiveNetwork = createConductiveNetwork(game);
        const conductiveHit = blocked && conductiveNetwork?.hasPath(
          { x: b.x, y: b.floorY ?? b.y }, { x: targetX, y: targetY }, {
            fromContext: { buildingId: b.buildingId ?? null, floorIndex: b.floorIndex ?? player.floorIndex ?? 0, floorY: b.floorY ?? ground },
            toContext: { buildingId: player.buildingId ?? null, floorIndex: player.floorIndex ?? 0, floorY: getPlayerFloor() }
          });
        const targetAboveFloor = actorTarget ? targetY < (b.floorY ?? ground) - 18 : player.y > (b.floorY ?? ground) - 42;
        if (!b.hit && sameFloor && (!blocked || conductiveHit) && gap < radius && gap > radius - 34 && targetAboveFloor) {
          if (actorTarget) damageEnemy(actorTarget, 1, 'mutant-friendly-fire');
          else if (game.damageCooldown <= 0) hurt(1, conductiveHit ? 'electric-conduction' : 'electric');
          b.hit = true;
        }
        if (b.life <= 0) b.dead = true;
        continue;
      }

      const f = dt * 60;
      let impactFloor = b.floorY ?? ground;
      if (b.type === 'playergrenade' && b.supportPlatformId != null) {
        const support = game.obstacles?.find(obstacle => obstacle.id === b.supportPlatformId && !obstacle.dead);
        const overlapsSupport = support && b.x + (b.r || 8) > support.x + 4 &&
          b.x - (b.r || 8) < support.x + support.w - 4;
        impactFloor = overlapsSupport && Number.isFinite(support.platformY)
          ? support.platformY : (b.fallbackFloorY ?? ground);
        b.floorY = impactFloor;
      }
      if (b.type === 'grenadierGrenade') {
        b.fuse = Math.max(0, (b.fuse ?? b.life) - dt);
        advanceProjectile(b, dt);
        if (visualRandom(0, 1) < .68) {
          addParticles(b.x, b.y, '#aa9b7c', 2);
          game.visualFx.push({ kind: 'grenadierGrenadeSmoke', x: b.x, y: b.y, life: .24, max: .24 });
        }
        if (b.fuse <= 0 || b.life <= 0) {
          const x = Number.isFinite(b.targetX) ? b.targetX : b.x;
          const y = Number.isFinite(b.targetY) ? b.targetY : impactFloor - 10;
          b.x = x; b.y = y; b.dead = true;
          const blastRadius = 148;
          damageCoversInBlast({ x, y }, blastRadius, { damage: 2, floorY: impactFloor, source: 'grenadier-grenade',
            forceTarget: b.targetCover || null, targetDamage: 2.5 });
          damageTeslaGeneratorsInBlast({ x, y }, {
            radius: blastRadius, floorY: impactFloor, damage: 3.2, source: 'grenadier-grenade'
          });
          const playerCenterX = player.x + player.w * .5;
          const playerCenterY = player.y - (player.crouch ? 28 : 42);
          const sameFloor = Math.abs(getPlayerFloor() - impactFloor) < floorTolerance;
          const playerDistance = Math.hypot(playerCenterX - x, playerCenterY - y);
          addParticles(x, y, '#ffb45e', 26);
          addParticles(x, y, '#a99a7c', 22);
          addParticles(x, y, '#d94b32', 12);
          game.visualFx.push({ kind: 'blast', x, y, life: .54, max: .54, radius: blastRadius },
            { kind: 'coverDebris', x, y, life: .46, max: .46, radius: 42 });
          game.shake = Math.max(game.shake, 5);
          game.flash = Math.max(game.flash, .06);
          game.notice = 'ГРЕНАДА ВЗОРВАЛАСЬ ЗА УКРЫТИЕМ · СМЕНИТЕ ПОЗИЦИЮ';
          tone(68, .24, 'sawtooth', .058);
          onExplosion({ x, y, floorY: impactFloor, radius: 900, kind: 'grenadier-cover-grenade' });
          // Grenadier ammunition is a player-threat/cover-pressure weapon only.
          // It must never damage or stun allied/enemy units in the blast radius.
          // Intact cover blocks the direct blast path. The grenade still
          // pressures the position with debris and a close explosion, but it
          // cannot deal unavoidable point-blank damage through solid cover.
          const blastShielded = segmentBlockedByCover(x, y, playerCenterX, playerCenterY, covers,
            { groundY: ground, floorY: impactFloor, halfWidth: 2, halfHeight: 2 });
          if (sameFloor && !blastShielded && playerDistance <= blastRadius &&
              game.damageCooldown <= 0 && player.invuln <= 0) hurt(1, 'explosion');
        }
        continue;
      }
      if (b.type === 'ssATGrenade') {
        b.fuse -= dt;
        advanceProjectile(b, dt);
        if (visualRandom(0, 1) < .72) {
          addParticles(b.x, b.y, '#9b9581', 2);
          game.visualFx.push({ kind: 'ssGrenadeSmoke', x: b.x, y: b.y, life: .2, max: .2 });
        }
        if (b.fuse <= 0 || b.life <= 0) {
          const x = Number.isFinite(b.targetX) ? b.targetX : b.x;
          const y = Number.isFinite(b.targetY) ? b.targetY : impactFloor - 18;
          b.x = x; b.y = y; b.dead = true;
          const targetCover = b.targetCover;
          // SS anti-tank grenades are a dedicated cover-busting action: unlike
          // their rifle fire, the grenade destroys its marked cover outright.
          if (targetCover && covers.includes(targetCover)) {
            const destroyed = destroyCover(targetCover, { source: 'ss-antitank-grenade' });
            // Preserve the projectile system's standalone contract as well as
            // the injected durability system used by the full game runtime.
            if (!destroyed) {
              targetCover.dead = true;
              targetCover.hp = 0;
              const coverIndex = covers.indexOf(targetCover);
              if (coverIndex >= 0) covers.splice(coverIndex, 1);
              const obstacleIndex = game.obstacles?.indexOf(targetCover) ?? -1;
              if (obstacleIndex >= 0) game.obstacles.splice(obstacleIndex, 1);
            }
          }
          const blastRadius = 154;
          damageTeslaGeneratorsInBlast({ x, y }, {
            radius: blastRadius, floorY: impactFloor, damage: 3.8, source: 'ss-antitank-grenade'
          });
          const playerCenterX = player.x + player.w * .5;
          const playerCenterY = player.y - (player.crouch ? 28 : 42);
          const sameFloor = Math.abs(getPlayerFloor() - impactFloor) < floorTolerance;
          const closeToBlast = Math.hypot(playerCenterX - x, playerCenterY - y) <= blastRadius;
          addParticles(x, y, '#ffb45e', 30); addParticles(x, y, '#b5a58a', 24);
          addParticles(x, y, '#d94b32', 14);
          game.visualFx.push({ kind: 'blast', x, y, life: .62, max: .62, radius: blastRadius },
            { kind: 'coverDebris', x, y, life: .72, max: .72, radius: 60 });
          game.shake = Math.max(game.shake, 7); game.flash = Math.max(game.flash, .075);
          game.notice = 'ПРОТИВОТАНКОВАЯ ГРАНАТА УНИЧТОЖИЛА УКРЫТИЕ';
          tone(58, .32, 'sawtooth', .072);
          onExplosion({ x, y, floorY: impactFloor, radius: 1000, kind: 'ss-antitank-grenade' });
          if (sameFloor && closeToBlast && game.damageCooldown <= 0 && player.invuln <= 0) hurt(1, 'explosion');
        }
        continue;
      }
      if (b.type === 'playergrenade') {
        // Player-thrown grenades bounce on the actual support surface, not the
        // nominal building storey. The support ID follows a moving lift during flight.
        b.fuse -= dt;
        advanceProjectile(b, dt);
        if (b.y >= impactFloor - 10 && b.vy >= 0) {
          b.y = impactFloor - 10;
          b.touchedGround = true;
          b.bounces = (b.bounces || 0) + 1;
          b.vy = -Math.abs(b.vy) * .38;
          b.vx *= .72;
          if (Math.abs(b.vy) < 2.2) { b.vy = 0; b.vx *= .84; }
        }
        if (b.fuse <= 0 || b.life <= 0) {
          // Once it has contacted a surface, finish the short bounce at floor
          // level so the timed explosion cannot visually hang in mid-air.
          if (b.touchedGround) b.y = impactFloor - 10;
          b.dead = true;
          const blastRadius = 142;
          onExplosion({ x: b.x, y: b.y, floorY: impactFloor, radius: 900, kind: 'grenade-explosion' });
          addParticles(b.x, b.y, '#f08b42', 28); addParticles(b.x, b.y, '#c6b69a', 18);
          game.visualFx.push({ kind: 'blast', x: b.x, y: b.y, life: .52, max: .52, radius: blastRadius });
          game.shake = Math.max(game.shake, 6); game.flash = Math.max(game.flash, .07);
          tone(62, .24, 'sawtooth', .055);
          const blastOptions = {
            radius: blastRadius, floorY: impactFloor, maxFloorDelta: 68,
            damageType: 'explosion', particleColor: '#e3b16d', particleCount: 8,
            damageForTarget: hit => Math.max(1, Math.ceil(4 * hit.falloff) + 2),
            onTarget: ({ enemy }) => {
              enemy.stun = Math.max(enemy.stun, 1.25);
              enemy.hit = .16;
              // Only a confirmed player-grenade kill triggers the celebratory
              // Wolfenstein-style face; ordinary hits keep the combat focus.
              if (enemy.dead || enemy.deathProcessed || Number(enemy.hp) <= 0) {
                triggerPlayerPortraitReaction(player, 'grenade', 2.0);
              }
            }
          };
          applyBlast({ x: b.x, y: b.y }, blastOptions);
          // A grenade's radial blast can damage nearby laboratory generators.
          // Their own terminal burst suppresses a second enemy blast because
          // the grenade already resolved its full area damage this tick.
          damageTeslaGeneratorsInBlast({ x: b.x, y: b.y }, {
            radius: blastRadius, floorY: impactFloor, damage: 3.5, source: 'grenade'
          });
        }
        continue;
      }

      const previous = { x: b.x, y: b.y };
      advanceProjectile(b, dt);
      const projectileRadius = b.r || 5;
      const targetActor = b.targetActorRef && !b.targetActorRef.dead ? b.targetActorRef : null;
      let targetHitT = null;
      let targetBounds = null;
      if (targetActor && Math.abs((targetActor.floorY ?? targetActor.y ?? ground) - impactFloor) < floorTolerance) {
        const raw = actorBounds(targetActor);
        targetBounds = { left: raw.left - projectileRadius, right: raw.right + projectileRadius,
          top: raw.top - projectileRadius, bottom: raw.bottom + projectileRadius };
        targetHitT = segmentRectEntryT(previous.x, previous.y, b.x, b.y, targetBounds);
      }
      const playerHitT = player.invuln <= 0 && Math.abs(getPlayerFloor() - impactFloor) < floorTolerance
        ? segmentRectEntryT(previous.x, previous.y, b.x, b.y, {
          left: playerBox.x - projectileRadius, right: playerBox.x + playerBox.w + projectileRadius,
          top: playerBox.y - projectileRadius, bottom: playerBox.y + playerBox.h + projectileRadius
        }) : null;
      const sweptWorldImpact = typeof traceWorldImpact === 'function'
        ? traceWorldImpact(previous.x, previous.y, b.x, b.y, impactFloor, projectileRadius, projectileRadius)
        : null;
      const worldHitT = sweptWorldImpact ? segmentParameter(previous.x, previous.y, b.x, b.y,
        sweptWorldImpact.x, sweptWorldImpact.y) : Infinity;
      const nearestActorHitT = targetHitT == null ? Infinity : targetHitT;
      const nearestPlayerHitT = playerHitT == null ? Infinity : playerHitT;
      if (!b.playerNearMissed && player.invuln <= 0 && playerHitT == null && !NEAR_MISS_EXCLUDED_TYPES.has(b.type) &&
          Math.abs(getPlayerFloor() - impactFloor) < floorTolerance) {
        const margin = 16;
        const nearMissT = segmentRectEntryT(previous.x, previous.y, b.x, b.y, {
          left: playerBox.x - projectileRadius - margin,
          right: playerBox.x + playerBox.w + projectileRadius + margin,
          top: playerBox.y - projectileRadius - margin,
          bottom: playerBox.y + playerBox.h + projectileRadius + margin
        });
        if (nearMissT != null && nearMissT < worldHitT - 1e-6) {
          b.playerNearMissed = true;
          triggerPlayerPortraitReaction(player, 'nearMiss', .52);
        }
      }
      if (targetHitT != null && targetHitT <= Math.min(worldHitT, nearestPlayerHitT) + 1e-6) {
        const hitX = previous.x + (b.x - previous.x) * targetHitT;
        const hitY = previous.y + (b.y - previous.y) * targetHitT;
        damageEnemy(targetActor, Number.isFinite(b.damage) ? b.damage : 1, 'mutant-friendly-fire');
        b.dead = true;
        addParticles(hitX, hitY, b.type === 'acid' ? '#a6d56d' : '#b9e8e4', 7);
        game.visualFx.push({ kind: 'friendlyFireHit', x: hitX, y: hitY, life: .22, max: .22, radius: 16 });
        continue;
      }
      if (sweptWorldImpact && sweptWorldImpact.kind !== 'cover' &&
          worldHitT < Math.min(nearestActorHitT, nearestPlayerHitT) - 1e-6) {
        const hitX = sweptWorldImpact.x;
        const hitY = sweptWorldImpact.y;
        if (sweptWorldImpact.kind === 'obstacle' && sweptWorldImpact.object?.type === 'interior_light') {
          const fixture = sweptWorldImpact.object;
          fixture.active = false; fixture.broken = true;
          game.visualFx.push(createInteriorLightBreakEffect(fixture, hitX, hitY));
        }
        if (b.type === 'grenade') {
          b.x = hitX; b.y = hitY; b.dead = true;
          addParticles(hitX, hitY, '#f08b42', 16);
          addParticles(hitX, hitY, '#a99a7c', 10);
          game.visualFx.push({ kind: 'blast', x: hitX, y: hitY, life: .42, max: .42, radius: 90 });
          game.shake = Math.max(game.shake, 3);
          damageTeslaGeneratorsInBlast({ x: hitX, y: hitY }, { radius: 90, floorY: impactFloor, damage: 2.2, source: 'grenade-wall-impact' });
          if (targetActor && Math.abs((targetActor.floorY ?? targetActor.y ?? ground) - impactFloor) < floorTolerance &&
              Math.hypot((targetActor.x + (targetActor.w || 0) * .5) - hitX, (targetActor.y - (targetActor.h || 54) * .5) - hitY) < 90) {
            damageEnemy(targetActor, 1.5, 'mutant-friendly-fire');
          }
          const playerCenterX = player.x + player.w * .5;
          const playerCenterY = player.y - (player.crouch ? 28 : 42);
          if (Math.abs(getPlayerFloor() - impactFloor) < floorTolerance &&
              Math.hypot(playerCenterX - hitX, playerCenterY - hitY) < 82 &&
              game.damageCooldown <= 0 && player.invuln <= 0) hurt(1, 'explosion');
        } else if (b.type === 'acid' || b.type === 'scribeShadowTrail') {
          // Acid/shadow projectiles splatter at the obstruction and leave a
          // floor hazard at that x-coordinate instead of continuing through it.
          game.hazards.push({ type: b.type === 'scribeShadowTrail' ? 'shadow' : 'acid',
            x: hitX - 22, y: impactFloor - 9, w: 48, h: 10,
            life: b.type === 'scribeShadowTrail' ? 5 : 2.4, tick: 0, floorY: impactFloor, damage: 1 });
          b.dead = true;
          addParticles(hitX, hitY, b.type === 'scribeShadowTrail' ? '#9276ef' : '#a6d56d', 9);
        } else {
          b.dead = true;
          addParticles(hitX, hitY, '#c3a46c', 4);
        }
        continue;
      }
      if (b.type === 'grenade' && b.launched && visualRandom(0, 1) < .7) {
        addParticles(b.x, b.y, '#b5a18a', 2);
        game.visualFx.push({ kind: 'muzzleSmoke', x: b.x, y: b.y, life: .22, max: .22 });
      }
      if (b.type === 'grenade' && b.y >= impactFloor - 12) {
        b.dead = true; addParticles(b.x, impactFloor - 10, '#f08b42', 16);
        if (targetActor && Math.abs((targetActor.floorY ?? targetActor.y ?? ground) - impactFloor) < floorTolerance &&
            Math.abs((targetActor.x + (targetActor.w || 0) * .5) - b.x) < 90) {
          damageEnemy(targetActor, 1.5, 'mutant-friendly-fire');
        }
        damageTeslaGeneratorsInBlast({ x: b.x, y: impactFloor - 10 }, {
          radius: 90, floorY: impactFloor, damage: 2.2, source: 'grenade'
        });
        game.visualFx.push({ kind: 'blast', x: b.x, y: impactFloor - 10, life: .42, max: .42, radius: 90 });
        game.shake = Math.max(game.shake, 3);
        if (Math.abs((player.x + player.w / 2) - b.x) < 82 && Math.abs(player.y - impactFloor) < (traversing ? 100 : 70)) hurt(1, 'explosion');
        continue;
      }
      const r = b.r || 5;
      const box = { x: b.x - r, y: b.y - r, w: r * 2, h: r * 2 };
      const coverImpact = typeof findCoverOnSegment === 'function'
        ? findCoverOnSegment(previous.x, previous.y, b.x, b.y, covers,
            { floorY: impactFloor, halfWidth: r, halfHeight: r }) : null;
      if (coverImpact || segmentBlockedByCover(previous.x, previous.y, b.x, b.y, covers,
          { groundY: ground, floorY: impactFloor, halfWidth: r, halfHeight: r })) {
        // Dogs have no projectile weapon and Geist must phase through cover;
        // SS infantry can only break cover with their dedicated grenade toss.
        if (coverImpact?.cover && ![7, 8, 10].includes(b.ownerType)) {
          damageCover(coverImpact.cover, 1, { source: 'enemy-projectile', impact: coverImpact });
        }
        b.dead = true; addParticles(b.x, b.y, '#c3a46c', 3); continue;
      }
      if (segmentBlockedByClosedDoor(previous.x, previous.y, b.x, b.y, impactFloor)) {
        b.dead = true; addParticles(b.x, b.y, '#b7a98b', 4); continue;
      }
      if (playerHitT != null && playerHitT <= worldHitT + 1e-6) {
        const hitX = previous.x + (b.x - previous.x) * playerHitT;
        const hitY = previous.y + (b.y - previous.y) * playerHitT;
        b.dead = true;
        const impactDamage = Number.isFinite(b.damage) ? b.damage : b.type === 'beam' ? 2 : 1;
        hurt(impactDamage, b.type === 'scribeShadow' ? 'shadow' : 'weapon');
        if (b.type === 'scribeShadow') {
          addParticles(hitX, hitY, '#67caff', 12);
          game.visualFx.push({ kind: 'scribeShadowImpact', x: hitX, y: hitY, life: .34, max: .34, radius: 34 });
        }
        if (b.type === 'shieldRicochet' && b.returnedToPlayer) game.notice = 'РИКОШЕТ ОТ ЩИТА ПОПАЛ В ВАС';
        if (b.type === 'acid') game.hazards.push({ type: 'acid', x: hitX - 20, y: impactFloor - 8,
          w: 44, h: 9, life: 1.7, tick: 0, floorY: impactFloor });
        continue;
      }
      if ((b.type === 'acid' || b.type === 'scribeShadowTrail') && b.y >= impactFloor - 20) {
        game.hazards.push({ type: b.type === 'scribeShadowTrail' ? 'shadow' : 'acid',
          x: b.x - 22, y: impactFloor - 9, w: 48, h: 10,
          life: b.type === 'scribeShadowTrail' ? 5 : 2.4, tick: 0, floorY: impactFloor, damage: 1 });
        b.dead = true; addParticles(b.x, impactFloor - 11, b.type === 'scribeShadowTrail' ? '#9276ef' : '#a6d56d', 9); continue;
      }
    }

    for (const h of game.hazards) {
      h.life -= dt; h.tick -= dt;
      if (Math.abs((h.floorY ?? ground) - player.y) < (traversing ? 100 : 60) && h.tick <= 0 &&
          rectHit(playerBox, { x: h.x, y: h.y - h.h / 2, w: h.w, h: h.h }) && game.damageCooldown <= 0) {
        hurt(); h.tick = .65;
      }
    }
    compactInPlace(game.hazards, hazard => hazard.life > 0);
    compactInPlace(game.enemyBullets, bullet => !bullet.dead && bullet.life > 0 &&
      bullet.x > -80 && bullet.x < width + 100 && bullet.y > -100 && bullet.y < height + 100);
  }

  return Object.freeze({ update });
}

function compactInPlace(items, keep) {
  let write = 0;
  for (let read = 0; read < items.length; read += 1) {
    const item = items[read];
    if (!keep(item)) continue;
    items[write++] = item;
  }
  items.length = write;
}

/**
 * Hostile projectile, player grenade, Tesla pulse and persistent hazard updates.
 * The game coordinator retains frame ordering and supplies collision/damage callbacks.
 */
export function createEnemyProjectileSystem({
  game, ground = 590, width = 1600, height = 900,
  getPlayerBox, getPlayerFloor, rectHit, advanceProjectile,
  segmentBlockedByWorld, segmentBlockedByCover, segmentBlockedByClosedDoor,
  hurt, addParticles, tone, applyBlast, visualRandom = Math.random, onExplosion = () => {},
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
    for (const b of game.enemyBullets) {
      if (b.type === 'teslaPulse') {
        b.age += dt; b.life -= dt;
        const box = getPlayerBox();
        const targetX = box.x + box.w * .5;
        const targetY = player.y - (player.crouch ? 34 : 54);
        const radius = 170 * Math.min(1, b.age / b.maxLife);
        const gap = Math.abs(targetX - b.x);
        const sameFloor = Math.abs(getPlayerFloor() - (b.floorY ?? ground)) < floorTolerance;
        const blocked = segmentBlockedByWorld(b.x, b.y, targetX, targetY, b.floorY ?? ground) ||
          segmentBlockedByCover(b.x, b.y, targetX, targetY, covers,
            { groundY: ground, floorY: b.floorY ?? ground, halfWidth: 8, halfHeight: 8 });
        if (!b.hit && sameFloor && !blocked && gap < radius && gap > radius - 34 &&
            player.y > (b.floorY ?? ground) - 42 && game.damageCooldown <= 0) {
          hurt(); b.hit = true;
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
                player.portraitReaction = 'grenade';
                player.portraitReactionTimer = Math.max(player.portraitReactionTimer || 0, 2.0);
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
      if (b.type === 'grenade' && b.launched && visualRandom(0, 1) < .7) {
        addParticles(b.x, b.y, '#b5a18a', 2);
        game.visualFx.push({ kind: 'muzzleSmoke', x: b.x, y: b.y, life: .22, max: .22 });
      }
      if (b.type === 'grenade' && b.y >= impactFloor - 12) {
        b.dead = true; addParticles(b.x, impactFloor - 10, '#f08b42', 16);
        damageTeslaGeneratorsInBlast({ x: b.x, y: impactFloor - 10 }, {
          radius: 90, floorY: impactFloor, damage: 2.2, source: 'grenade'
        });
        game.visualFx.push({ kind: 'blast', x: b.x, y: impactFloor - 10, life: .42, max: .42, radius: 90 });
        game.shake = Math.max(game.shake, 3);
        if (Math.abs((player.x + player.w / 2) - b.x) < 82 && Math.abs(player.y - impactFloor) < (traversing ? 100 : 70)) hurt(1, 'explosion');
        continue;
      }
      if (b.type === 'acid' && b.y >= impactFloor - 20) {
        game.hazards.push({ type: 'acid', x: b.x - 22, y: impactFloor - 9, w: 48, h: 10,
          life: 2.4, tick: 0, floorY: impactFloor });
        b.dead = true; addParticles(b.x, impactFloor - 11, '#a6d56d', 7); continue;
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
      if (segmentBlockedByClosedDoor(b.x - b.vx * f, b.y - b.vy * f, b.x, b.y, impactFloor)) {
        b.dead = true; addParticles(b.x, b.y, '#b7a98b', 4); continue;
      }
      if (player.invuln <= 0 && Math.abs(getPlayerFloor() - impactFloor) < floorTolerance && rectHit(box, playerBox)) {
        b.dead = true; hurt(Number.isFinite(b.damage) ? b.damage : b.type === 'beam' ? 2 : 1);
        if (b.type === 'shieldRicochet' && b.returnedToPlayer) game.notice = 'РИКОШЕТ ОТ ЩИТА ПОПАЛ В ВАС';
        if (b.type === 'acid') game.hazards.push({ type: 'acid', x: b.x - 20, y: impactFloor - 8,
          w: 44, h: 9, life: 1.7, tick: 0, floorY: impactFloor });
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

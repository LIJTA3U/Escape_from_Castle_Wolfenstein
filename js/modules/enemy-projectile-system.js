/**
 * Hostile projectile, player grenade, Tesla pulse and persistent hazard updates.
 * The game coordinator retains frame ordering and supplies collision/damage callbacks.
 */
export function createEnemyProjectileSystem({
  game, ground = 590, width = 1600, height = 900,
  getPlayerBox, getPlayerFloor, rectHit, advanceProjectile,
  segmentBlockedByWorld, segmentBlockedByCover, segmentBlockedByClosedDoor,
  hurt, damageEnemy, addParticles, tone, applyBlast, visualRandom = Math.random
}) {
  const required = { getPlayerBox, getPlayerFloor, rectHit, advanceProjectile,
    segmentBlockedByWorld, segmentBlockedByCover, segmentBlockedByClosedDoor,
    hurt, damageEnemy, addParticles, tone };
  if (!game || Object.entries(required).some(([key, value]) => typeof value !== 'function')) {
    throw new TypeError('Enemy projectile system requires game state and collision/damage callbacks');
  }

  function update(dt, playerBox = getPlayerBox()) {
    const player = game.player;
    const covers = game.covers;
    for (const b of game.enemyBullets) {
      if (b.type === 'teslaPulse') {
        b.age += dt; b.life -= dt;
        const box = getPlayerBox();
        const targetX = box.x + box.w * .5;
        const targetY = player.y - (player.crouch ? 34 : 54);
        const radius = 170 * Math.min(1, b.age / b.maxLife);
        const gap = Math.abs(targetX - b.x);
        const sameFloor = Math.abs(getPlayerFloor() - (b.floorY ?? ground)) < 55;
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

      const f = dt * 60, impactFloor = b.floorY ?? ground;
      if (b.type === 'playergrenade') {
        // Player-thrown grenades bounce and damage enemies, but never collide with their owner.
        b.fuse -= dt; advanceProjectile(b, dt);
        if (b.y >= impactFloor - 10) {
          b.y = impactFloor - 10; b.bounces = (b.bounces || 0) + 1;
          b.vy = -Math.abs(b.vy) * .38; b.vx *= .72;
          if (Math.abs(b.vy) < 2.2) { b.vy = 0; b.vx *= .84; }
        }
        if (b.fuse <= 0 || b.life <= 0) {
          b.dead = true;
          const blastRadius = 142;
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
            }
          };
          if (typeof applyBlast === 'function') {
            applyBlast({ x: b.x, y: b.y }, blastOptions);
          } else {
            for (const e of game.enemies) {
              if (e.dead || Math.abs((e.floorY ?? ground) - impactFloor) > 68) continue;
              const ex = e.x + e.w * .5, ey = e.y - e.h * .48;
              const d = Math.hypot(ex - b.x, ey - b.y);
              if (d <= blastRadius) {
                damageEnemy(e, Math.max(1, Math.ceil(4 * (1 - d / blastRadius)) + 2), 'explosion');
                e.stun = Math.max(e.stun, 1.25); e.hit = .16;
                addParticles(ex, ey, '#e3b16d', 8);
              }
            }
          }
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
        game.visualFx.push({ kind: 'blast', x: b.x, y: impactFloor - 10, life: .42, max: .42, radius: 90 });
        game.shake = Math.max(game.shake, 3);
        if (Math.abs((player.x + player.w / 2) - b.x) < 82 && Math.abs(player.y - impactFloor) < 70) hurt();
        continue;
      }
      if (b.type === 'acid' && b.y >= impactFloor - 20) {
        game.hazards.push({ type: 'acid', x: b.x - 22, y: impactFloor - 9, w: 48, h: 10,
          life: 2.4, tick: 0, floorY: impactFloor });
        b.dead = true; addParticles(b.x, impactFloor - 11, '#a6d56d', 7); continue;
      }
      const r = b.r || 5;
      const box = { x: b.x - r, y: b.y - r, w: r * 2, h: r * 2 };
      if (segmentBlockedByCover(previous.x, previous.y, b.x, b.y, covers,
          { groundY: ground, floorY: impactFloor, halfWidth: r, halfHeight: r })) {
        b.dead = true; addParticles(b.x, b.y, '#c3a46c', 3); continue;
      }
      if (segmentBlockedByClosedDoor(b.x - b.vx * f, b.y - b.vy * f, b.x, b.y, impactFloor)) {
        b.dead = true; addParticles(b.x, b.y, '#b7a98b', 4); continue;
      }
      if (player.invuln <= 0 && Math.abs(getPlayerFloor() - impactFloor) < 58 && rectHit(box, playerBox)) {
        b.dead = true; hurt();
        if (b.type === 'acid') game.hazards.push({ type: 'acid', x: b.x - 20, y: impactFloor - 8,
          w: 44, h: 9, life: 1.7, tick: 0, floorY: impactFloor });
      }
    }

    for (const h of game.hazards) {
      h.life -= dt; h.tick -= dt;
      if (Math.abs((h.floorY ?? ground) - player.y) < 60 && h.tick <= 0 &&
          rectHit(playerBox, { x: h.x, y: h.y - h.h / 2, w: h.w, h: h.h }) && game.damageCooldown <= 0) {
        hurt(); h.tick = .65;
      }
    }
    game.hazards = game.hazards.filter(h => h.life > 0);
    game.enemyBullets = game.enemyBullets.filter(b => !b.dead && b.life > 0 &&
      b.x > -80 && b.x < width + 100 && b.y > -100 && b.y < height + 100);
  }

  return Object.freeze({ update });
}

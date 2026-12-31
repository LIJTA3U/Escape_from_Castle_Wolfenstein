import { createShieldRicochet, isShieldFrontProjectile, SHIELD_SOLDIER_TYPE } from '../enemies/shield-soldier.js';
import { getEnemyShieldHitbox, rectanglesIntersect } from '../combat/combat-hitboxes.js';
import { reportEnemyUnderFire, reportEnemyNearMiss, reportNearbyEnemyFire, reportNearbyEnemyNearMiss } from '../enemies/enemy-perception.js';
import { createEnemySpatialIndex } from '../enemies/enemy-spatial-index.js';
import { triggerPlayerPortraitReaction } from './player-state.js';


const ENEMY_RETURN_FIRE_DELAY = 0.18;
const ENEMY_RETURN_FIRE_BOOST_INTERVAL = 0.85;

/**
 * A first confirmed hit can make a ranged enemy answer sooner, but a sustained
 * stream of bullets must not keep reapplying that delay and lock out retaliation.
 * Pending attacks are committed and must complete without being modified.
 */
function primeEnemyReturnFire(enemy) {
  if (!enemy || enemy.dead || enemy.attackPending || (enemy.stun || 0) > 0 ||
      (enemy.returnFireBoostCooldown || 0) > 0) return false;

  enemy.returnFireBoostCooldown = ENEMY_RETURN_FIRE_BOOST_INTERVAL;
  const cooldown = Number(enemy.fireCooldown);
  if (Number.isFinite(cooldown)) {
    enemy.fireCooldown = Math.min(Math.max(0, cooldown), ENEMY_RETURN_FIRE_DELAY);
  }
  return true;
}

function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared)) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/**
 * Player projectile simulation, collision arbitration and enemy-hit resolution.
 * Damage/death/rewards remain delegated to the shared enemy-death transaction;
 * world-object impacts remain delegated to player-projectile-impact-system.
 */
export function createPlayerProjectileSystem({
  game, ground = 590, width = 1280, height = 720,
  advanceProjectile, sweptRect, traceWorldImpact, resolveWorldImpact,
  getRailEnemyHits, classifyEnemyHit, damageEnemy, detonatePanzerRocket,
  canRailPenetrateWorldImpact, registerRailObstaclePenetration,
  filterRailHitsBeforeImpact, registerRailEnemyHit, railDamage = 7,
  addParticles, onHeadshot = () => {}, onShieldRicochet = () => {}, emitNoise = () => {}, visualRandom = Math.random, random = Math.random
} = {}) {
  const required = {
    advanceProjectile, sweptRect, traceWorldImpact, resolveWorldImpact,
    getRailEnemyHits, classifyEnemyHit, damageEnemy, detonatePanzerRocket,
    canRailPenetrateWorldImpact, registerRailObstaclePenetration,
    filterRailHitsBeforeImpact, registerRailEnemyHit, addParticles
  };
  if (!game || !Array.isArray(game.bullets) || !Array.isArray(game.enemies) ||
      Object.entries(required).some(([, value]) => typeof value !== 'function')) {
    throw new TypeError('PlayerProjectileSystem requires game state and collision/combat dependencies');
  }

  function deflectFromShield(enemy, projectile, x = projectile.x, y = projectile.y) {
    const ricochet = createShieldRicochet({ enemy, projectile, x, y, player: game.player,
      floorY: projectile.floorY ?? enemy.floorY ?? ground, random });
    if (!ricochet) return false;
    game.enemyBullets.push(ricochet);
    projectile.life = 0;
    enemy.shieldFlash = 0.28;
    addParticles(x, y, '#fff0ad', 8);
    addParticles(x, y, '#9ba9a5', 5);
    onShieldRicochet({ enemy, projectile, x, y, returnedToPlayer: ricochet.returnedToPlayer, angle: Math.atan2(ricochet.vy, ricochet.vx) });
    return true;
  }

  function applyPanzerRocketJump(projectile) {
    const player = game.player;
    if (!projectile?.rocketJumpEligible || !player || player.onGround !== false ||
        (Number(player.rocketJumpCooldown) || 0) > 0) return false;
    const playerCenter = (Number(player.x) || 0) + (Number(player.w) || 42) * .5;
    const floorY = Number.isFinite(projectile.floorY) ? projectile.floorY : ground;
    const feetY = Number.isFinite(player.y) ? player.y : floorY;
    // The launcher needs to be close to the player's feet and support surface;
    // distant rockets remain ordinary explosives and cannot propel the player.
    if (Math.abs(projectile.x - playerCenter) > 142 || floorY - feetY < -8 || floorY - feetY > 220) return false;
    const currentVelocity = Number(player.vy) || 0;
    player.vy = Math.max(-17.2, Math.min(-9.8, currentVelocity - 3.2));
    player.onGround = false;
    player.crouchJump = false;
    player.jumpAnimPhase = 'up';
    player.rocketJumpCooldown = .82;
    player.rocketJumpActiveTimer = .24;
    game.visualFx.push({ kind: 'rocketJumpBurst', x: playerCenter, y: floorY - 12,
      life: .32, max: .32, radius: 42 });
    addParticles(playerCenter, floorY - 10, '#f4a04d', 12);
    addParticles(playerCenter, floorY - 14, '#d7d4ca', 7);
    return true;
  }

  function createThrownWeaponPickup(projectile, x = projectile.x, y = projectile.y) {
    if (!projectile || projectile.pickupCreated) return false;
    projectile.pickupCreated = true;
    const floorY = Number.isFinite(projectile.floorY) ? projectile.floorY : ground;
    const w = 30, h = 30;
    const pickup = {
      x: Math.max(-40, Math.min(width - w + 40, x - w * .5)),
      y: floorY - h, w, h, kind: 'weapon', weapon: projectile.weaponIndex,
      ammo: Math.max(0, Math.floor(Number(projectile.ammo) || 0)),
      reloads: Math.max(0, Math.floor(Number(projectile.reloads) || 0)),
      stayOnSurface: true, bob: 0, buildingId: projectile.buildingId ?? null,
      floorIndex: projectile.floorIndex || 0, fromThrownWeapon: true,
      dead: false, gone: false
    };
    game.pickups.push(pickup);
    game.visualFx.push({ kind: 'weaponDropImpact', x, y: floorY - 5, weapon: projectile.weaponIndex, life: .36, max: .36 });
    return true;
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('PlayerProjectileSystem dt must be non-negative');
    const bullets = game.bullets;
    const enemies = game.enemies;
    // Enemies have completed their movement phase immediately before projectile
    // resolution. Build one local broad phase for this tick and reuse it for
    // every pellet, rail pass, direct hit and near-miss reaction.
    const enemyIndex = createEnemySpatialIndex(enemies, { ground });

    for (const projectile of bullets) {
      let projectileDt = dt;
      if (projectile.kind === 'thrownStone' && projectile.launched === false) {
        const delayBefore = Math.max(0, Number(projectile.releaseDelay) || 0);
        projectile.releaseDelay = Math.max(0, delayBefore - dt);
        if (projectile.releaseDelay > 0) continue;
        // Release from the hand at the end of the forward arm snap, not from
        // the pistol muzzle or the edge of the player on the first frame.
        const actor = game.player || {};
        const direction = projectile.launchFacing || actor.facing || 1;
        projectile.x = actor.x + (direction > 0 ? 49 : 19);
        projectile.y = actor.y - (actor.crouch ? 43 : 54);
        projectile.vx = direction * 7.0;
        projectile.vy = -6.8;
        projectile.launched = true;
        projectileDt = Math.max(0, dt - delayBefore);
      }
      if (projectile.kind === 'thrownStone' && projectile.launched === false) continue;
      const ballistic = projectile.kind === 'thrownWeapon' || projectile.kind === 'thrownStone' && projectile.launched;
      if (projectile.kind === 'thrownWeapon') projectile.gravity = projectile.gravity || .14;
      if (projectile.kind === 'thrownStone' && projectile.launched) projectile.gravity = projectile.gravity || .28;
      const previous = advanceProjectile(projectile, projectileDt, { gravity: ballistic });
      const previousX = previous.x, previousY = previous.y;

      if (projectile.kind === 'thrownWeapon') {
        projectile.angle = (Number(projectile.angle) || 0) + (Number(projectile.spin) || 0) * projectileDt;
      }

      if (projectile.kind === 'thrownStone') {
        projectile.angle = (projectile.angle || 0) + (projectile.spin || 0) * projectileDt;
        projectile.angle = Math.atan2(projectile.vy, projectile.vx);
        const impact = traceWorldImpact(previousX, previousY, projectile.x, projectile.y,
          projectile.floorY ?? ground, projectile.w * .5, projectile.h * .5);
        const floorHit = projectile.y + projectile.h * .5 >= (projectile.floorY ?? ground);
        if (impact || floorHit) {
          projectile.y = impact?.y ?? (projectile.floorY ?? ground) - projectile.h * .5;
          projectile.life = 0;
          emitNoise({ x: projectile.x, y: projectile.y, floorY: projectile.floorY ?? ground,
            radius: 510, range: 510, kind: 'stone-impact', source: 'player', level: 54, life: 3.8, ttl: 3.8 });
          game.visualFx.push({ kind: 'stoneImpact', x: projectile.x, y: projectile.y, life: .34, max: .34, radius: 16 });
          addParticles(projectile.x, projectile.y, '#aaa69a', 5);
        }
        continue;
      }

      if (projectile.kind === 'panzerRocket') {
        projectile.angle = Math.atan2(projectile.vy, projectile.vx);
        projectile.trailTimer = (projectile.trailTimer || 0) - dt;
        if (projectile.trailTimer <= 0) {
          projectile.trailTimer = .026;
          const backX = projectile.x - Math.cos(projectile.angle) * 26;
          const backY = projectile.y - Math.sin(projectile.angle) * 26;
          game.visualFx.push(
            { kind: 'rocketSmoke', x: backX, y: backY,
              vx: -Math.cos(projectile.angle) * .5 + visualRandom(-.35, .35),
              vy: -Math.sin(projectile.angle) * .5 + visualRandom(-.35, .35),
              life: visualRandom(.42, .7), max: .7, radius: visualRandom(5, 10) },
            { kind: 'rocketFlame', x: backX, y: backY,
              vx: -Math.cos(projectile.angle) * .7, vy: -Math.sin(projectile.angle) * .7,
              life: .12, max: .12, radius: visualRandom(5, 9) }
          );
          addParticles(backX, backY, visualRandom(0, 1) < .55 ? '#d1cec4' : '#ed843d', 2);
        }
      }

      const sweptBox = sweptRect(previousX, previousY, projectile.x, projectile.y, projectile.w, projectile.h);
      if (projectile.kind === 'rail') {
        projectile.previousX = previousX;
        projectile.previousY = previousY;
      }
      const candidateEnemies = enemyIndex.queryAabb({
        left: sweptBox.x - 150, right: sweptBox.x + sweptBox.w + 150
      }, { floorY: projectile.floorY ?? ground, floorTolerance: 96 });
      const railHits = projectile.kind === 'rail'
        ? getRailEnemyHits({ projectile, sweptBox, enemies: candidateEnemies, classifyEnemyHit,
          floorY: projectile.floorY ?? ground })
        : [];
      const ignoredWorldObjects = projectile.kind === 'rail' ? (projectile.railPiercedObjects || []) : null;
      let worldHit = traceWorldImpact(previousX, previousY, projectile.x, projectile.y,
        projectile.floorY ?? ground, projectile.w * .5, projectile.h * .5,
        null, ignoredWorldObjects);
      // Radio command centres and Tesla generators are mounted inside their
      // facility shells. Retry the swept trace with only that target's own
      // building geometry omitted; doors, covers, other obstacles and other
      // buildings still stop the projectile normally.
      const objectiveTargets = (game.obstacles || []).filter(target => {
        if (!target || target.dead || target.hp <= 0 ||
            !['tesla_generator', 'radio_control_center'].includes(target.type) ||
            Math.abs((target.floorY ?? ground) - (projectile.floorY ?? ground)) > 76) return false;
        const targetBox = target.type === 'radio_control_center' || target.worldY
          ? { x: target.x, y: target.y, w: target.w, h: target.h }
          : { x: target.x, y: (target.floorY ?? ground) - target.h, w: target.w, h: target.h };
        return rectanglesIntersect(sweptBox, targetBox);
      }).sort((a, b) => {
        const ax = a.x + a.w * .5, bx = b.x + b.w * .5;
        const ay = a.type === 'radio_control_center' || a.worldY ? a.y + a.h * .5 : (a.floorY ?? ground) - a.h * .54;
        const by = b.type === 'radio_control_center' || b.worldY ? b.y + b.h * .5 : (b.floorY ?? ground) - b.h * .54;
        const ap = (ax - previousX) * projectile.vx + (ay - previousY) * projectile.vy;
        const bp = (bx - previousX) * projectile.vx + (by - previousY) * projectile.vy;
        return ap - bp;
      });
      for (const target of objectiveTargets) {
        if (target.buildingId == null) continue;
        const objectiveHit = traceWorldImpact(previousX, previousY, projectile.x, projectile.y,
          projectile.floorY ?? ground, projectile.w * .5, projectile.h * .5,
          null, ignoredWorldObjects, target.buildingId);
        if (objectiveHit?.object === target) {
          worldHit = objectiveHit;
          break;
        }
      }
      let blockedByWorld = false;
      let thrownWeaponTarget = null;
      if (projectile.kind === 'thrownWeapon') {
        const ordered = [...candidateEnemies].filter(enemy => enemy && !enemy.dead)
          .sort((a, b) => {
            const project = enemy => ((enemy.x + enemy.w * .5) - previousX) * projectile.vx +
              ((enemy.y - enemy.h * .5) - previousY) * projectile.vy;
            return project(a) - project(b);
          });
        for (const enemy of ordered) {
          if (Math.abs((enemy.floorY ?? ground) - (projectile.floorY ?? ground)) > 76) continue;
          if (!classifyEnemyHit(sweptBox, enemy)) continue;
          const enemyProgress = ((enemy.x + enemy.w * .5) - previousX) * projectile.vx +
            ((enemy.y - enemy.h * .5) - previousY) * projectile.vy;
          const worldProgress = worldHit
            ? (worldHit.x - previousX) * projectile.vx + (worldHit.y - previousY) * projectile.vy
            : Infinity;
          if (enemyProgress <= worldProgress) thrownWeaponTarget = enemy;
          break;
        }
      }

      while (worldHit) {
        // A direct target hit wins only when its swept collision precedes the
        // wall; otherwise the world collision owns the thrown weapon impact.
        if (projectile.kind === 'thrownWeapon' && thrownWeaponTarget) break;
        if (projectile.kind === 'rail' && canRailPenetrateWorldImpact(worldHit, projectile) &&
            registerRailObstaclePenetration(projectile, worldHit.object)) {
          addParticles(worldHit.x, worldHit.y, '#a8f3ff', 6);
          game.visualFx.push({ kind: 'railPierce', x: worldHit.x, y: worldHit.y, life: .16, max: .16 });
          worldHit = traceWorldImpact(worldHit.x, worldHit.y, projectile.x, projectile.y,
            projectile.floorY ?? ground, projectile.w * .5, projectile.h * .5,
            null, projectile.railPiercedObjects);
          continue;
        }
        if (projectile.kind === 'thrownWeapon') {
          projectile.x = worldHit.x;
          projectile.y = worldHit.y;
        } else {
          resolveWorldImpact(projectile, worldHit);
        }
        blockedByWorld = true;
        break;
      }

      if (projectile.kind === 'panzerRocket' && !blockedByWorld) {
        const floorY = Number.isFinite(projectile.floorY) ? projectile.floorY : ground;
        const previousBottom = previousY + projectile.h * .5;
        const currentBottom = projectile.y + projectile.h * .5;
        const hitGround = projectile.vy > 0 && previousBottom < floorY && currentBottom >= floorY;
        if (hitGround) {
          projectile.y = floorY - projectile.h * .5;
          applyPanzerRocketJump(projectile);
          detonatePanzerRocket(projectile);
          projectile.life = 0;
          continue;
        }
      }

      if (projectile.kind === 'thrownWeapon') {
        let hitEnemy = thrownWeaponTarget;
        if (!hitEnemy && !blockedByWorld) {
          const ordered = [...candidateEnemies].filter(enemy => enemy && !enemy.dead)
            .sort((a, b) => {
              const ax = a.x + a.w * .5, bx = b.x + b.w * .5;
              const at = (ax - previousX) * projectile.vx + ((a.y - a.h * .5) - previousY) * projectile.vy;
              const bt = (bx - previousX) * projectile.vx + ((b.y - b.h * .5) - previousY) * projectile.vy;
              return at - bt;
            });
          for (const enemy of ordered) {
            if (Math.abs((enemy.floorY ?? ground) - (projectile.floorY ?? ground)) > 76) continue;
            if (!classifyEnemyHit(sweptBox, enemy)) continue;
            hitEnemy = enemy;
            break;
          }
        }
        if (hitEnemy) {
          // Stop the physical weapon at the target along the swept segment. The
          // swept hit test covers a whole fixed tick, so leaving the projectile
          // at the tick's far endpoint could visually carry it through a wall
          // that happened to be behind the enemy in that same tick.
          const segmentX = projectile.x - previousX;
          const segmentY = projectile.y - previousY;
          const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
          if (segmentLengthSquared > 0) {
            const targetX = hitEnemy.x + hitEnemy.w * .5;
            const targetY = hitEnemy.y - hitEnemy.h * .5;
            const progress = Math.max(0, Math.min(1,
              ((targetX - previousX) * segmentX + (targetY - previousY) * segmentY) / segmentLengthSquared));
            projectile.x = previousX + segmentX * progress;
            projectile.y = previousY + segmentY * progress;
          }
          const hitPart = classifyEnemyHit(sweptBox, hitEnemy);
          const dealt = projectile.damage * (hitPart === 'head' ? 1.35 : 1);
          damageEnemy(hitEnemy, dealt, 'thrown_weapon');
          hitEnemy.hit = .18;
          hitEnemy.stun = Math.max(Number(hitEnemy.stun) || 0, .48 + Math.min(.38, dealt * .035));
          primeEnemyReturnFire(hitEnemy);
          game.score += hitPart === 'head' ? 8 : 2;
          game.notice = hitPart === 'head' ? 'БРОШЕННОЕ ОРУЖИЕ · ПОПАДАНИЕ В ГОЛОВУ' : 'ПРЯМОЕ ПОПАДАНИЕ БРОШЕННЫМ ОРУЖИЕМ';
          addParticles(projectile.x, projectile.y, projectile.color || '#c8d0ca', 12);
          game.visualFx.push({ kind: 'thrownWeaponHit', x: projectile.x, y: projectile.y - 12, weapon: projectile.weaponIndex, life: .42, max: .42 });
          emitNoise({ x: projectile.x, y: projectile.y, floorY: projectile.floorY ?? ground, radius: 300,
            kind: 'thrown-weapon-impact', source: 'player', level: 48, life: 1.8 });
          createThrownWeaponPickup(projectile, projectile.x, projectile.floorY ?? ground);
          projectile.life = 0;
          continue;
        }
        const floorHit = projectile.y + projectile.h * .5 >= (projectile.floorY ?? ground) - 1;
        if (blockedByWorld || floorHit || projectile.life <= 0 || projectile.x < -80 || projectile.x > width + 80) {
          if (floorHit && !blockedByWorld) projectile.y = (projectile.floorY ?? ground) - projectile.h * .5;
          createThrownWeaponPickup(projectile, projectile.x, projectile.floorY ?? ground);
          projectile.life = 0;
          continue;
        }
        continue;
      }

      if (!blockedByWorld && ['bullet', 'rail', 'shotgunPellet'].includes(projectile.kind)) {
        // Resolve direct collision candidates before acoustic near-miss reactions.
        // A projectile can hit a target and pass close to its head/body in the
        // same swept frame; treating that hit as a near miss used to zero `aim`
        // just before damage was applied, visibly cancelling the target's attack.
        const directHitEnemies = new Set();
        if (projectile.kind === 'rail') {
          for (const hit of railHits) if (hit?.enemy && !hit.enemy.dead) directHitEnemies.add(hit.enemy);
        } else {
          for (const enemy of candidateEnemies) {
            if (!enemy || enemy.dead) continue;
            const directPart = classifyEnemyHit(sweptBox, enemy);
            const shieldSurfaceHit = enemy.type === SHIELD_SOLDIER_TYPE &&
              isShieldFrontProjectile(enemy, projectile.vx, previousX) &&
              rectanglesIntersect(sweptBox, getEnemyShieldHitbox(enemy));
            if (directPart || shieldSurfaceHit) directHitEnemies.add(enemy);
          }
        }
        const nearMissed = projectile.nearMissedEnemies || (projectile.nearMissedEnemies = new Set());
        for (const enemy of candidateEnemies) {
          if (!enemy || enemy.dead || nearMissed.has(enemy) || directHitEnemies.has(enemy)) continue;
          if (Math.abs((enemy.floorY ?? ground) - (projectile.floorY ?? ground)) > 76) continue;
          const headX = enemy.x + enemy.w * .5;
          const headY = enemy.y - enemy.h * .82;
          const bodyY = enemy.y - enemy.h * .52;
          const distance = Math.min(
            pointSegmentDistance(headX, headY, previousX, previousY, projectile.x, projectile.y),
            pointSegmentDistance(headX, bodyY, previousX, previousY, projectile.x, projectile.y)
          );
          if (distance > Math.max(30, enemy.w * .62)) continue;
          nearMissed.add(enemy);
          reportEnemyNearMiss(enemy, game.player, { duration: 3.5, ground, shot: { x: projectile.x, y: projectile.y, vx: projectile.vx, vy: projectile.vy, floorY: projectile.floorY } });
          const nearbyAllies = enemyIndex.queryAabb({
            left: enemy.x - 315, right: enemy.x + enemy.w + 315
          }, { floorY: enemy.floorY ?? ground, floorTolerance: 72 });
          reportNearbyEnemyNearMiss(enemies, enemy, game.player, { radius: 300, duration: 3.2, ground,
            candidateEnemies: nearbyAllies, excludeEnemies: directHitEnemies,
            shot: { x: projectile.x, y: projectile.y, vx: projectile.vx, vy: projectile.vy, floorY: projectile.floorY } });
          emitNoise({ type: 'noise', source: 'player', kind: 'bullet-whizz', x: projectile.x, y: projectile.y,
            floorY: projectile.floorY ?? ground, range: 420, ttl: 2.1, level: 76 });
        }
      }

      if (projectile.kind === 'rail') {
        const hittable = filterRailHitsBeforeImpact(railHits, projectile, blockedByWorld ? worldHit : null);
        for (const hit of hittable) {
          const enemy = hit.enemy;
          if (enemy.type === SHIELD_SOLDIER_TYPE && (hit.hitPart === 'shield' ||
              (hit.hitPart !== 'head' && isShieldFrontProjectile(enemy, projectile.vx, projectile.previousX)))) {
            deflectFromShield(enemy, projectile, projectile.x, projectile.y);
            break;
          }
          reportEnemyUnderFire(enemy, game.player, { duration: 5.2, ground });
          reportNearbyEnemyFire(enemies, enemy, game.player, { radius: 460, duration: 4.4, ground,
            candidateEnemies: enemyIndex.queryAabb({ left: enemy.x - 480, right: enemy.x + enemy.w + 480 },
              { floorY: enemy.floorY ?? ground, floorTolerance: 72 }) });
          damageEnemy(enemy, railDamage, 'rail');
          enemy.hit = .14;
          primeEnemyReturnFire(enemy);
          registerRailEnemyHit(projectile, enemy);
          addParticles(projectile.x, projectile.y, '#c8f5ff', 8);
          game.visualFx.push({ kind: 'railHit', x: projectile.x, y: projectile.y, life: .2, max: .2 });
          if (projectile.life <= 0) break;
        }
        continue;
      }
      if (blockedByWorld) continue;

      let struck = false;
      const shotgunPellet = projectile.kind === 'shotgunPellet';
      const hitEnemies = shotgunPellet ? (projectile.hitEnemies || (projectile.hitEnemies = new Set())) : null;
      const orderedEnemies = shotgunPellet ? [...candidateEnemies].sort((a, b) => {
        const ax = a.x + a.w * .5, bx = b.x + b.w * .5;
        const ap = (ax - previousX) * projectile.vx + ((a.y - a.h * .5) - previousY) * projectile.vy;
        const bp = (bx - previousX) * projectile.vx + ((b.y - b.h * .5) - previousY) * projectile.vy;
        return ap - bp;
      }) : enemies;
      for (const enemy of orderedEnemies) {
        // Shotgun pellets can pierce one target and hit one more, never a third.
        if (enemy.dead || (hitEnemies && hitEnemies.has(enemy))) continue;
        const hitPart = classifyEnemyHit(sweptBox, enemy);
        const shieldSurfaceHit = enemy.type === SHIELD_SOLDIER_TYPE &&
          isShieldFrontProjectile(enemy, projectile.vx, previousX) &&
          rectanglesIntersect(sweptBox, getEnemyShieldHitbox(enemy));
        if (!hitPart && !shieldSurfaceHit) continue;

        const scribeReflecting = enemy.storyBossManaged === true && enemy.type === 14 &&
          enemy.scribeEmpowered === true && enemy.scribeShieldActive === true;
        const shieldFacing = scribeReflecting
          ? { ...enemy, type: SHIELD_SOLDIER_TYPE, lookDir: enemy.facingPlayer ? -1 : 1 }
          : enemy;
        if ((enemy.type === SHIELD_SOLDIER_TYPE || scribeReflecting) && hitPart !== 'head' &&
            isShieldFrontProjectile(shieldFacing, projectile.vx, previousX)) {
          deflectFromShield(shieldFacing, projectile, projectile.x, projectile.y);
          if (scribeReflecting) {
            enemy.shieldFlash = .3;
            game.visualFx.push({ kind: 'scribeShieldRicochet', x: projectile.x, y: projectile.y, life: .34, max: .34, radius: 34 });
          }
          struck = true;
          break;
        }
        if (!hitPart) continue;

        if (projectile.kind === 'panzerRocket') {
          detonatePanzerRocket(projectile);
          struck = true;
          break;
        }

        const headshot = hitPart === 'head';
        const shotSide = Math.sign(projectile.x - (enemy.x + enemy.w * .5)) || 1;
        const uberBackstab = enemy.type === 11 && shotSide !== Math.sign(enemy.lookDir || 1);
        const dealt = projectile.damage * (headshot ? 2 : 1) * (uberBackstab ? 2 : 1);
        reportEnemyUnderFire(enemy, game.player, { duration: 4.8, ground });
        reportNearbyEnemyFire(enemies, enemy, game.player, { radius: 460, duration: 4.4, ground,
            candidateEnemies: enemyIndex.queryAabb({ left: enemy.x - 480, right: enemy.x + enemy.w + 480 },
              { floorY: enemy.floorY ?? ground, floorTolerance: 72 }) });
        damageEnemy(enemy, dealt, 'bullet');
        enemy.hit = .1;

        if (uberBackstab) {
          game.notice = 'УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН';
          game.visualFx.push({ kind: 'uberBackstab', x: projectile.x, y: projectile.y, life: .3, max: .3 });
        }
        if (headshot) {
          game.score += 8;
          game.notice = 'КРИТИЧЕСКОЕ ПОПАДАНИЕ В ГОЛОВУ';
          addParticles(projectile.x, projectile.y, '#ffe1a0', 13);
          game.visualFx.push(
            { kind: 'headshot', x: projectile.x, y: projectile.y, life: .52, max: .52 },
            { kind: 'headshotRing', x: projectile.x, y: projectile.y, life: .28, max: .28 }
          );
          triggerPlayerPortraitReaction(game.player, 'headshot', .78);
          onHeadshot({ projectile, enemy, x: projectile.x, y: projectile.y });
        }
        primeEnemyReturnFire(enemy);
        if (projectile.thrown) enemy.stun = Math.max(enemy.stun, .3);
        addParticles(projectile.x, projectile.y, projectile.color, 4);
        if (shotgunPellet) {
          hitEnemies.add(enemy);
          projectile.enemyHitCount = (projectile.enemyHitCount || 0) + 1;
          struck = true;
          if (projectile.enemyHitCount >= 2) { projectile.life = 0; break; }
          // Keep the pellet alive for the next nearest target on this swept segment.
          continue;
        }
        projectile.life = 0;
        struck = true;
        break;
      }
      if (struck) continue;
    }

    // Compact the active list in-place; projectile collection identity stays stable.
    let write = 0;
    for (let read = 0; read < bullets.length; read += 1) {
      const projectile = bullets[read];
      if (projectile.life > 0 && projectile.x > -80 && projectile.x < width + 80 &&
          projectile.y > -80 && projectile.y < height + 80) {
        bullets[write] = projectile;
        write += 1;
      }
    }
    bullets.length = write;
  }

  return Object.freeze({ update });
}


import { getEnemyMovementScale } from '../enemy-status-system.js';

/** Dedicated controller for dog combat. */
export function createDogAttackController(options = {}) {
  const { ground = 590, hurt, addParticles, tone, segmentBlockedByWorld = () => false } = options;
  function updateDog(enemy, {
      dt, player, hidden, visible = !hidden, canAttack = visible,
      targetX = player.x + player.w * 0.5, sameLevel = true,
      damageCooldown, state, covers = [], obstacles = []
    }) {
      if (!enemy || enemy.dead || enemy.type !== 7) return;
      const floorY = enemy.floorY ?? 590;
      const playerCenterX = player.x + player.w * 0.5;
      const attackState = ['windup', 'leap', 'latched', 'recover', 'obstacle-hop'].includes(enemy.dogState);
      if (enemy.stun <= 0 && (enemy.dogSeparationCooldown || 0) > 0) {
        enemy.dogSeparationCooldown = Math.max(0, enemy.dogSeparationCooldown - dt);
        enemy.aim = 0;
        enemy.y = floorY;
        return;
      }
      const moveSafely = (targetX, targetY = floorY) => {
        const startX = enemy.x, startY = enemy.y;
        const halfWidth = Math.max(8, (enemy.w || 70) * .47);
        const halfHeight = Math.max(9, (enemy.h || 64) * .46);
        const blocked = segmentBlockedByWorld(
          startX + (enemy.w || 70) * .5, startY - (enemy.h || 64) * .48,
          targetX + (enemy.w || 70) * .5, targetY - (enemy.h || 64) * .48,
          floorY, null, null, halfWidth, halfHeight);
        if (blocked) {
          enemy.dogWorldBlocked = true;
          enemy.dogBlockedFacing ??= enemy.facing || -1;
          enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, .48);
          const wasCommittedAttack = ['windup', 'leap', 'latched', 'obstacle-hop', 'recover'].includes(enemy.dogState);
          enemy.dogState = wasCommittedAttack ? 'recover' : 'search';
          enemy.dogWindup = 0; enemy.dogLeap = 0; enemy.dogLatch = 0;
          enemy.dogLeapTargetX = null; enemy.dogObstacleHop = null;
          return false;
        }
        enemy.x = targetX; enemy.y = targetY; enemy.dogWorldBlocked = false;
        enemy.dogBlockedFacing = null;
        return true;
      };
      const towardPlayer = Number.isFinite(targetX) ? targetX : playerCenterX;
      const centerX = enemy.x + enemy.w * 0.5;
      const delta = towardPlayer - centerX;
      const direction = Math.sign(delta) || enemy.facing || -1;
      const movementScale = getEnemyMovementScale(enemy);
      // A blocked canine pauses with a stable facing instead of receiving a
      // fresh approach direction from perception every frame. This cooldown
      // also covers failed obstacle-hop phases, not only the first chase step.
      if (enemy.stun <= 0 && (enemy.dogBlockedDoorCooldown || 0) > 0) {
        enemy.dogBlockedDoorCooldown = Math.max(0, enemy.dogBlockedDoorCooldown - dt);
        enemy.facing = enemy.dogBlockedFacing || enemy.facing || direction;
        enemy.dogState = 'search';
        enemy.dogObstacleHop = null;
        enemy.dogWindup = 0; enemy.dogLatch = 0; enemy.dogLeap = 0;
        enemy.dogLeapTargetX = null; enemy.aim = 0;
        enemy.y = floorY;
        return;
      }
      enemy.facing = direction;

      const findHoppableSurface = (fromCenter, toCenter) => {
        const low = Math.min(fromCenter, toCenter) - Math.max(8, enemy.w * .32);
        const high = Math.max(fromCenter, toCenter) + Math.max(8, enemy.w * .32);
        const candidates = [];
        for (const surface of [...(Array.isArray(covers) ? covers : []), ...(Array.isArray(obstacles) ? obstacles : [])]) {
          if (!surface || surface.dead || surface.blocksActors === false || !Number.isFinite(surface.x) ||
              !Number.isFinite(surface.w) || !Number.isFinite(surface.h) || surface.h > 68 || surface.h < 18) continue;
          if (Math.abs((surface.floorY ?? floorY) - floorY) > 58) continue;
          if (surface.x + surface.w < low || surface.x > high) continue;
          const edge = direction > 0 ? surface.x : surface.x + surface.w;
          candidates.push({ surface, edge, distance: Math.abs(edge - fromCenter) });
        }
        candidates.sort((a, b) => a.distance - b.distance);
        return candidates[0]?.surface ?? null;
      };

      const startObstacleHop = (blockedTargetX) => {
        const center = enemy.x + enemy.w * .5;
        const targetCenter = blockedTargetX + enemy.w * .5;
        const hopDirection = Math.sign(targetCenter - center) || direction;
        const blocker = findHoppableSurface(center, targetCenter);
        if (!blocker) return false;
        // Use the rendered dog width, not only the narrower swept collider, so
        // the sprite also clears the cover before the landing frame.
        const halfWidth = Math.max(18, enemy.w * .5);
        const startCenter = hopDirection > 0
          ? blocker.x - halfWidth - 6
          : blocker.x + blocker.w + halfWidth + 6;
        const endCenter = hopDirection > 0
          ? blocker.x + blocker.w + halfWidth + 6
          : blocker.x - halfWidth - 6;
        const startX = startCenter - enemy.w * .5;
        const endX = endCenter - enemy.w * .5;
        // Move to a safe take-off point first; the hop never starts inside a
        // crate, sandbag, bush or low obstacle.
        if (Math.abs(center - startCenter) > 4 && !moveSafely(startX, floorY)) return false;
        // A successful hop is the alternate route for the failed direct step;
        // clear that step's retry pause so the jump can actually begin.
        enemy.dogWorldBlocked = false;
        enemy.dogBlockedDoorCooldown = 0;
        enemy.dogBlockedFacing = null;
        enemy.dogObstacleHop = { startX, endX, direction: hopDirection,
          phase: 'ascend', phaseTime: 0, clearance: 78,
          crossDuration: Math.max(.34, Math.abs(endX - startX) / 245) };
        enemy.dogState = 'obstacle-hop';
        enemy.dogWindup = 0;
        enemy.aim = 0;
        return true;
      };

      if (enemy.stun > 0 && enemy.dogObstacleHop) {
        enemy.dogObstacleHop = null;
        enemy.y = floorY;
      }
  
      if (enemy.stun > 0) {
        enemy.dogState = 'stunned';
        enemy.dogLatch = 0;
        enemy.dogWindup = 0;
        enemy.aim = 0;
      } else if (enemy.dogState === 'stunned') {
        enemy.dogState = enemy.dogAlerted ? 'approach' : 'patrol';
      }
  
      // An already-started leap must not become a way to attack through newly
      // entered cover or across floors. Abort before moving/damaging this tick.
      if (enemy.stun <= 0 && ['leap', 'latched'].includes(enemy.dogState) && (!canAttack || !sameLevel)) {
        enemy.dogState = 'recover';
        enemy.dogRecover = Math.max(enemy.dogRecover || 0, .52);
        enemy.dogLatch = 0;
        enemy.dogWindup = 0;
        enemy.dogLeap = 0;
        enemy.dogLeapTargetX = null;
        enemy.aim = 0;
        enemy.y = floorY;
      }
  
      if (enemy.stun <= 0 && enemy.dogState === 'leap') {
        enemy.dogLeap += dt;
        const t = Math.min(1, enemy.dogLeap / .26);
        const leapTargetX = Number.isFinite(enemy.dogLeapTargetX)
          ? enemy.dogLeapTargetX : player.x + player.w - 18;
        const leapX = enemy.x + (leapTargetX - enemy.x) * Math.min(1, dt * 18 * movementScale);
        const leapY = floorY - Math.sin(t * Math.PI) * 43;
        if (!moveSafely(leapX, leapY)) {
          enemy.dogState = 'recover'; enemy.dogRecover = .62;
          enemy.dogLatch = 0; enemy.dogWindup = 0; enemy.dogLeap = 0;
          enemy.dogLeapTargetX = null; enemy.aim = 0; enemy.y = floorY;
          return;
        }
        if (t >= 1) {
          const playerStillInRange = Math.abs((enemy.x + enemy.w * .5) - playerCenterX) < 68;
          if (!player.onGround && player.y < floorY - 52) {
            enemy.dogState = 'recover'; enemy.dogRecover = .72;
            moveSafely(player.x + player.w + 28, floorY);
            state.notice = 'ВЫ ПЕРЕПРЫГНУЛИ ОВЧАРКУ!';
            addParticles(enemy.x, enemy.y - 28, '#c5a77b', 8);
          } else if (playerStillInRange && sameLevel && canAttack) {
            enemy.dogState = 'latched'; enemy.dogLatch = 2.0; enemy.dogBite = .12;
            enemy.biteAnim = .28;
            if (!moveSafely(player.x + player.w - 18, floorY)) {
              enemy.dogState = 'recover'; enemy.dogRecover = .62; enemy.dogLatch = 0;
              enemy.dogLeapTargetX = null; enemy.aim = 0; return;
            }
            state.notice = 'ОВЧАРКА ВЦЕПИЛАСЬ · F — ОТБРОСИТЬ';
          } else {
            enemy.dogState = 'recover'; enemy.dogRecover = .72;
            enemy.y = floorY;
            state.notice = 'ОВЧАРКА ПРОМАХНУЛАСЬ';
            addParticles(enemy.x + enemy.w * .5, floorY - 12, '#c5a77b', 6);
          }
        }
      } else if (enemy.stun <= 0 && enemy.dogState === 'latched' && !sameLevel) {
        enemy.dogState = 'recover';
        enemy.dogRecover = .48;
        enemy.dogLatch = 0;
        enemy.aim = 0;
      } else if (enemy.stun <= 0 && enemy.dogState === 'latched' && sameLevel && canAttack) {
        if (!moveSafely(player.x + player.w - 18, floorY)) {
          enemy.dogState = 'recover'; enemy.dogRecover = .62; enemy.dogLatch = 0;
          enemy.aim = 0; return;
        }
        enemy.dogLatch -= dt; enemy.dogBite -= dt; enemy.aim = 1;
        if (enemy.dogBite <= 0) {
          if (damageCooldown <= 0) {
            hurt(1, 'dog-bite'); addParticles(player.x + player.w - 1, player.y - 30, '#c85b48', 10);
            tone(58, .15, 'sawtooth', .06);
          }
          enemy.dogBite = .72; enemy.biteAnim = .32;
        }
        enemy.biteAnim = Math.max(0, (enemy.biteAnim || 0) - dt);
        if (enemy.dogLatch <= 0) {
          enemy.dogState = 'recover'; enemy.dogRecover = .48;
          moveSafely(enemy.x + direction * -38, floorY);
        }
      } else if (enemy.stun <= 0 && enemy.dogState === 'obstacle-hop') {
        const hop = enemy.dogObstacleHop;
        if (!hop) {
          enemy.dogState = enemy.dogAlerted ? 'approach' : 'patrol';
          enemy.y = floorY;
          return;
        }
        hop.phaseTime += dt * movementScale;
        if (hop.phase === 'ascend') {
          const t = Math.min(1, hop.phaseTime / .18);
          const eased = t * t * (3 - 2 * t);
          if (!moveSafely(enemy.x, floorY - hop.clearance * eased)) {
            enemy.dogObstacleHop = null; enemy.dogState = 'search'; enemy.y = floorY; return;
          }
          if (t >= 1) { hop.phase = 'cross'; hop.phaseTime = 0; }
        } else if (hop.phase === 'cross') {
          const t = Math.min(1, hop.phaseTime / hop.crossDuration);
          const eased = t * t * (3 - 2 * t);
          const x = hop.startX + (hop.endX - hop.startX) * eased;
          if (!moveSafely(x, floorY - hop.clearance)) {
            enemy.dogObstacleHop = null; enemy.dogState = 'search'; enemy.y = floorY; return;
          }
          if (t >= 1) { hop.phase = 'descend'; hop.phaseTime = 0; }
        } else {
          const t = Math.min(1, hop.phaseTime / .18);
          const eased = t * t * (3 - 2 * t);
          if (!moveSafely(hop.endX, floorY - hop.clearance * (1 - eased))) {
            enemy.dogObstacleHop = null; enemy.dogState = 'search'; enemy.y = floorY; return;
          }
          if (t >= 1) {
            enemy.dogObstacleHop = null;
            enemy.dogState = enemy.dogAlerted ? 'approach' : 'patrol';
          }
        }
        enemy.runPhase = (enemy.runPhase || 0) + dt * 9;
        enemy.aim = 0;
        return;
      } else if (enemy.stun <= 0 && enemy.dogState === 'recover') {
        enemy.dogRecover -= dt;
        const awayFromPlayer = Math.sign(centerX - playerCenterX) || -direction;
        moveSafely(enemy.x + awayFromPlayer * 70 * movementScale * dt, floorY);
        enemy.aim = 0;
        if (enemy.dogRecover <= 0) {
          enemy.dogState = enemy.dogAlerted ? 'approach' : 'patrol';
          enemy.dogLeapTargetX = null;
        }
      } else if (enemy.stun <= 0 && enemy.dogState === 'windup') {
        if (!canAttack || !sameLevel) {
          enemy.dogState = 'approach';
          enemy.dogWindup = 0;
          enemy.aim = 0;
        } else {
          enemy.dogWindup -= dt;
          if (!moveSafely(enemy.x + direction * Math.min(25 * movementScale * dt, Math.max(0, Math.abs(delta) - 78)), floorY)) {
            enemy.dogState = 'search'; enemy.dogWindup = 0; enemy.aim = 0; return;
          }
          enemy.aim = Math.max(0, 1 - enemy.dogWindup / .34);
          if (enemy.dogWindup <= 0) {
            enemy.dogState = 'leap';
            enemy.dogLeap = 0;
            const playerVelocity = Math.max(-18, Math.min(18, Number(player.vx) || 0));
            // Lead a moving target slightly, but cap the prediction so a quick
            // direction change can still make the dog miss its pounce.
            enemy.dogLeapTargetX = player.x + player.w - 18 + playerVelocity * 7;
            enemy.dogLeapDirection = direction;
            tone(360, .07, 'triangle', .035);
          }
        }
      } else if (enemy.stun <= 0 && ['approach', 'tracking', 'investigate'].includes(enemy.dogState) && enemy.dogAlerted) {
        if (!Number.isFinite(targetX)) {
          enemy.dogState = 'search';
        } else if (!canAttack || !sameLevel) {
          const trackSpeed = (enemy.dogState === 'investigate' ? 72 : (enemy.dogTrackSpeed || 92)) * movementScale;
          const trackStep = Math.min(Math.abs(delta), trackSpeed * dt);
          const nextX = enemy.x + direction * trackStep;
          if (!moveSafely(nextX, floorY)) {
            if (!startObstacleHop(nextX)) {
              enemy.dogState = 'search';
              enemy.dogBlockedFacing ??= enemy.facing || direction;
              enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, .82);
            }
            return;
          }
          enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.dogState === 'investigate' ? 5.2 : 7.2);
          enemy.aim = 0;
        } else if (Math.abs(delta) < 155) {
          enemy.dogState = 'windup'; enemy.dogWindup = .34; enemy.aim = 0;
          state.notice = 'ОВЧАРКА ЗАМЕТИЛА ВАС · ГОТОВИТСЯ К БРОСКУ';
          tone(190, .09, 'sawtooth', .025);
        } else {
          const chaseSpeed = Math.max(90, Math.min(260, (Math.abs(delta) - 82) * 2.1)) * movementScale;
          const nextX = enemy.x + direction * chaseSpeed * dt;
          if (!moveSafely(nextX, floorY)) {
            if (!startObstacleHop(nextX)) {
              enemy.dogState = 'search';
              enemy.dogBlockedFacing ??= enemy.facing || direction;
              enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, .82);
            }
            return;
          }
          enemy.runPhase = (enemy.runPhase || 0) + dt * 13;
          enemy.aim = 0;
        }
      } else if (enemy.stun <= 0 && !attackState && ['patrol', 'sit', 'lie', 'search', 'stunned'].includes(enemy.dogState)) {
        enemy.aim = 0;
        enemy.y = floorY;
      }
  
      enemy.facing = enemy.dogState === 'patrol'
        ? (enemy.dogPatrolDirection || enemy.facing || -1)
        : (enemy.dogState === 'leap' ? (enemy.dogLeapDirection || direction) : direction);
      if (enemy.dogState === 'leap') return;
      if (['sit', 'lie', 'stunned'].includes(enemy.dogState)) enemy.y = floorY;
      else enemy.y = floorY + Math.sin(enemy.runPhase || 0) * 1.1;
    }
  return updateDog;
}

import { resolveGeistBlinkDestination } from './enemy-blink.js';
import { getEnemyMovementScale } from './enemy-status-system.js';

/** World-space movement/occlusion stage, including Geist's materialisation sequence. */
export function createEnemyMovementStage({
  game, ground = 590, width = 1280, isWorldBlocked = () => false,
  findOccludingBuilding = () => null, hurt = () => {}, addParticles = () => {},
  sfxGeist = () => {}, tone = () => {}, random = Math.random,
  playerBox = () => null, damageEnemy = () => ({ applied: 0 }),
  rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
} = {}) {
  const rand = (min, max) => min + Math.max(0, Math.min(1, random())) * (max - min);

  function updateGeistBlink(enemy, dt, visualFx = game.visualFx) {
    if (!enemy.geistBlinkState) return false;
    enemy.geistBlinkTimer = Math.max(0, (enemy.geistBlinkTimer || 0) - dt);
    const floorY = enemy.floorY ?? ground;
    if (enemy.geistBlinkState === 'vanish' && enemy.geistBlinkTimer <= 0) {
      const player = game.player;
      const playerCenter = player.x + player.w * 0.5;
      const homeBuilding = enemy.buildingId ? (game.buildings || []).find(item => item.id === enemy.buildingId) : null;
      const bounds = homeBuilding ? { left: homeBuilding.x + 30, right: homeBuilding.x + homeBuilding.w - 30 } : null;
      const destination = resolveGeistBlinkDestination({
        enemy, player, enemies: game.enemies, width, ground, isWorldBlocked, minimumGap: 260, bounds
      });
      if (!destination) {
        enemy.x = Number.isFinite(enemy.geistBlinkOriginX) ? enemy.geistBlinkOriginX : enemy.x;
      } else {
        enemy.x = destination.x;
      }
      const materializedCenter = enemy.x + enemy.w * .5;
      enemy.y = floorY - 76;
      enemy.facingPlayer = materializedCenter < playerCenter;
      enemy.geistBlinkState = 'telegraph';
      enemy.geistBlinkTimer = .42;
      visualFx.push({ kind: 'geistDistortion', x: materializedCenter, y: floorY - 65, life: .46, max: .46, radius: 66 });
      sfxGeist();
      tone(620, .09, 'sawtooth', .034);
      return true;
    }
    if (enemy.geistBlinkState === 'telegraph' && enemy.geistBlinkTimer <= 0) {
      enemy.geistBlinkState = 'appear';
      enemy.geistBlinkTimer = .22;
      visualFx.push({ kind: 'geistAppear', x: enemy.x + enemy.w * .5, y: enemy.y - 34, life: .32, max: .32, radius: 46 });
      sfxGeist();
      tone(880, .065, 'square', .026);
      return true;
    }
    if (enemy.geistBlinkState === 'appear' && enemy.geistBlinkTimer <= 0) {
      enemy.geistBlinkState = null;
      enemy.geistBlinkCooldown = rand(7.2, 10.5);
      enemy.y = floorY - 76 + Math.sin(enemy.flightPhase) * 8;
      enemy.fireCooldown = Math.max(enemy.fireCooldown || 0, .35);
      return false;
    }
    return true;
  }

  function advanceGeistDive(enemy, { dt, scroll = 0, player, targetBox = null, targetActor = null,
    targetKind = 'player', targetFloorY = null, damageCooldown = 0, visualFx = game.visualFx } = {}) {
    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    const targetCenterForFacing = targetBox ? targetBox.x + targetBox.w * .5
      : player.x + (Number(player.w) || 42) * .5;
    const direction = targetCenterForFacing >= enemy.x + enemy.w * .5 ? 1 : -1;
    enemy.facingPlayer = direction > 0;
    enemy.diveTime = Math.max(0, Number(enemy.diveTime) || 0) + dt;
    const movement = direction * 285 * getEnemyMovementScale(enemy) * dt;
    const centerX = enemy.x + enemy.w * .5;
    const sourceY = enemy.y - Math.max(24, enemy.h * .72);
    const nextCenterX = centerX + movement;
    // Do not phase through a wall/closed obstruction during the lunge.
    if (!isWorldBlocked(centerX, sourceY, nextCenterX, sourceY, floorY)) enemy.x += movement;
    enemy.x -= scroll;
    enemy.y = floorY - 72 - Math.sin(Math.min(1, enemy.diveTime / .72) * Math.PI) * 24;

    const target = targetBox || (targetKind === 'player' ? playerBox?.() : null);
    const actorFloor = Number.isFinite(targetFloorY) ? targetFloorY
      : targetKind === 'enemy' && Number.isFinite(targetActor?.floorY) ? targetActor.floorY
        : Number.isFinite(player?.floorY) ? player.floorY : ground;
    if (!enemy.diveHit && target && Math.abs(actorFloor - floorY) < 72 && !(targetKind === 'enemy' && targetActor?.dead)) {
      // Human opponents are shorter than the player combat box. Lower the
      // supernatural contact volume for that target class, otherwise the
      // original high swipe would pass over soldiers' helmets and never hit.
      const hitTop = enemy.y - (targetKind === 'enemy' ? 30 : 58);
      const hitHeight = targetKind === 'enemy' ? 78 : 66;
      const hitZone = direction > 0
        ? { x: enemy.x + enemy.w * .28, y: hitTop, w: 78, h: hitHeight }
        : { x: enemy.x + enemy.w * .12 - 78, y: hitTop, w: 78, h: hitHeight };
      const targetX = target.x + target.w * .5;
      const targetY = target.y + target.h * .5;
      const blocked = isWorldBlocked(enemy.x + enemy.w * .5, enemy.y - 42, targetX, targetY, floorY);
      if (!blocked && rectHit(hitZone, target)) {
        let applied = 1;
        if (targetKind === 'enemy') {
          const result = damageEnemy(targetActor, 2, 'geist');
          applied = Number(result?.applied) || 0;
          if (applied > 0 && !targetActor.dead) {
            targetActor.hit = Math.max(Number(targetActor.hit) || 0, .22);
            targetActor.stun = Math.max(Number(targetActor.stun) || 0, .18);
          }
        } else if (damageCooldown <= 0) {
          hurt();
        } else {
          applied = 0;
        }
        enemy.diveHit = true;
        addParticles(targetX, targetY, targetKind === 'enemy' ? '#b7eee8' : '#8ef7ef', applied > 0 ? 18 : 8);
        sfxGeist();
        visualFx?.push?.({ kind: 'geistDistortion', x: targetX, y: targetY, life: .24, max: .24, radius: 34 });
        if (targetKind === 'enemy' && applied > 0) {
          visualFx?.push?.({ kind: 'geistEnemyHit', x: targetX, y: targetY, life: .34, max: .34, radius: 28 });
        }
      }
    }

    if (enemy.diveTime > .72) {
      enemy.diving = false;
      enemy.diveCooldown = 2.7;
      enemy.diveHit = false;
      enemy.x -= direction * 35;
      enemy.y = floorY - 76;
    }
  }

  function update(enemy, { dt, scroll = 0, enemyWorldScroll = scroll, player, playerBox: targetBox = null,
    geistTarget = null, buildings = game.buildings, visualFx = game.visualFx, damageCooldown = game.damageCooldown } = {}) {
    const occludingBuilding = enemy.buildingId || enemy.type === 10 ? null
      : findOccludingBuilding(enemy, player, buildings, ground);
    enemy.worldOccludedByBuildingId = occludingBuilding?.id ?? null;
    if (enemy.type === 10 && enemy.buildingId) {
      // Building residency must not cancel a committed Geist attack. The same
      // swept lunge and collision test runs indoors and outdoors.
      enemy.flightPhase += dt * 3.4;
      enemy.geistBlinkCooldown = Math.max(0, (enemy.geistBlinkCooldown || 0) - dt);
      if (enemy.diving) {
        advanceGeistDive(enemy, { dt, scroll, player, targetBox: geistTarget?.box ?? targetBox,
          targetActor: geistTarget?.actor ?? enemy._geistTargetActor ?? null,
          targetKind: geistTarget?.kind ?? enemy.geistTargetKind ?? 'player',
          targetFloorY: geistTarget?.floorY, damageCooldown, visualFx });
      } else {
        updateGeistBlink(enemy, dt, visualFx);
        enemy.x -= scroll;
        if (!enemy.geistBlinkState) {
          const floorY = enemy.floorY ?? ground;
          enemy.y = floorY - 76 + Math.sin(enemy.flightPhase) * 13;
        }
      }
    } else if (enemy.buildingId) {
      enemy.x -= scroll;
    } else if (occludingBuilding) {
      enemy.x -= scroll;
      enemy.walkBlend = 0;
      enemy.aim = 0;
    } else if (enemy.type === 7) {
      // Stun stops canine AI movement, not the camera movement of its world-space position.
      enemy.x -= enemyWorldScroll;
    } else if (enemy.type === 10) {
      enemy.flightPhase += dt * 3.4;
      enemy.geistBlinkCooldown = Math.max(0, (enemy.geistBlinkCooldown || 0) - dt);
      const geistFloor = enemy.floorY ?? ground;
      const blinkLocksMovement = updateGeistBlink(enemy, dt, visualFx);
      if (blinkLocksMovement || enemy.geistBlinkState) {
        // Blink telegraph and materialisation exclusively own position.
      } else if (enemy.diving) {
        advanceGeistDive(enemy, { dt, scroll, player, targetBox: geistTarget?.box ?? targetBox,
          targetActor: geistTarget?.actor ?? enemy._geistTargetActor ?? null,
          targetKind: geistTarget?.kind ?? enemy.geistTargetKind ?? 'player',
          targetFloorY: geistTarget?.floorY, damageCooldown, visualFx });
      } else {
        enemy.x -= scroll;
        enemy.y = geistFloor - 76 + Math.sin(enemy.flightPhase) * 13;
      }
    } else {
      enemy.x -= enemyWorldScroll;
    }
    return occludingBuilding;
  }

  return Object.freeze({ update, updateGeistBlink });
}

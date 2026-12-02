import { resolveGeistBlinkDestination } from './enemy-blink.js';
import { getEnemyMovementScale } from './enemy-status-system.js';

/** World-space movement/occlusion stage, including Geist's materialisation sequence. */
export function createEnemyMovementStage({
  game, ground = 590, width = 1280, isWorldBlocked = () => false,
  findOccludingBuilding = () => null, hurt = () => {}, addParticles = () => {},
  sfxGeist = () => {}, tone = () => {}, random = Math.random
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

  function update(enemy, { dt, scroll = 0, enemyWorldScroll = scroll, player,
    buildings = game.buildings, visualFx = game.visualFx, damageCooldown = game.damageCooldown } = {}) {
    const occludingBuilding = enemy.buildingId || enemy.type === 10 ? null
      : findOccludingBuilding(enemy, player, buildings, ground);
    enemy.worldOccludedByBuildingId = occludingBuilding?.id ?? null;
    if (enemy.type === 10 && enemy.buildingId) {
      // Geists still hover and animate their vanish/telegraph/appear cycle inside
      // buildings. Their destination is bounded to this building and ray-tested,
      // so the signature blink cannot teleport through a facade or closed wall.
      enemy.flightPhase += dt * 3.4;
      enemy.geistBlinkCooldown = Math.max(0, (enemy.geistBlinkCooldown || 0) - dt);
      if (enemy.diving) {
        enemy.diving = false;
        enemy.diveTime = 0;
        enemy.diveHit = false;
      }
      updateGeistBlink(enemy, dt, visualFx);
      enemy.x -= scroll;
      if (!enemy.geistBlinkState) {
        const floorY = enemy.floorY ?? ground;
        enemy.y = floorY - 76 + Math.sin(enemy.flightPhase) * 13;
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
        enemy.diveTime += dt;
        enemy.x -= 285 * getEnemyMovementScale(enemy) * dt;
        enemy.y = geistFloor - 72 - Math.sin(Math.min(1, enemy.diveTime / .72) * Math.PI) * 24;
        if (!enemy.diveHit && Math.abs(enemy.x - player.x) < 64 &&
            Math.abs((enemy.y - 12) - (player.y - 48)) < 55) {
          if (damageCooldown <= 0) hurt();
          enemy.diveHit = true;
          addParticles(enemy.x + 14, enemy.y - 15, '#8ef7ef', 18);
          sfxGeist();
        }
        if (enemy.diveTime > .72) {
          enemy.diving = false;
          enemy.diveCooldown = 2.7;
          enemy.diveHit = false;
          enemy.x -= 35;
          enemy.y = geistFloor - 76;
        }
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

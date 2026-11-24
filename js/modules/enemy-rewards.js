import { findPickupPlacement } from './pickup-placement.js';
import { decrementBuildingPopulation } from './building-rewards.js';

/** Score, drop tables and unique encounter rewards for a confirmed enemy death. */
export function createEnemyRewardSystem({
  game,
  enemyTypes,
  rand,
  random = Math.random,
  addParticles,
  playGoldSound,
  playUberDeathSound,
  onDynamiteDeath = () => {},
  onEnemyKilled = () => {},
  noDamageKillStreak = null
} = {}) {
  if (!game || !Array.isArray(enemyTypes)) {
    throw new TypeError('Enemy reward system requires game state and enemy definitions');
  }
  const randomRange = rand || ((min, max) => min + Math.random() * (max - min));
  const particles = addParticles || (() => {});
  const goldSound = playGoldSound || (() => {});
  const uberSound = playUberDeathSound || (() => {});
  const addPickup = (pickup, floor = 590) => {
    const placed = findPickupPlacement(pickup, { obstacles: game.obstacles, covers: game.covers,
      ground: floor, searchRadius: 120, searchStep: 12 });
    if (!placed) return false;
    game.pickups.push(placed);
    return true;
  };

  function awardDeathRewards(enemy) {
    if (!enemy || !Number.isInteger(enemy.type) || !enemyTypes[enemy.type]) return false;

    const baseKillScore = enemy.type === 13 ? (enemy.dynamiteVariant ? 38 : 28) : enemy.type === 7 ? 22 : enemy.type === 9 ? 42 : enemy.type >= 5 ? 35 : enemy.type >= 3 ? 25 : 15;
    const streak = noDamageKillStreak?.registerKill?.() || { kills: 0, multiplier: 1, milestone: false };
    game.score += Math.round(baseKillScore * streak.multiplier);
    if (streak.milestone) {
      game.notice = `СЕРИЯ БЕЗ УРОНА: ${streak.kills} УБИЙСТВА · ×${streak.multiplier.toFixed(2)}`;
    }
    particles(enemy.x + enemy.w * 0.5, (enemy.floorY ?? 590) - enemy.h * 0.5, enemyTypes[enemy.type].color, 12);

    if (enemy.type === 13 && enemy.dynamiteVariant && !enemy.dynamiteExplosionProcessed) {
      enemy.dynamiteExplosionProcessed = true;
      onDynamiteDeath(enemy);
    }

    if (enemy.buildingId) {
      decrementBuildingPopulation(game, enemy.buildingId, {
        bonus: 500,
        addParticles: particles,
        playRewardSound: goldSound
      });
    } else if (enemy.type !== 11) {
      const roll = random();
      if (roll < 0.16) {
        addPickup({
          x: enemy.x + randomRange(-8, 12),
          y: (enemy.floorY ?? 590) - randomRange(42, 95),
          w: 30, h: 30, kind: 'grenade', bob: randomRange(0, 6)
        }, enemy.floorY ?? 590);
      } else if (roll < 0.21 && !game.pickups.some(pickup => Math.abs(pickup.x - enemy.x) < 95)) {
        const available = Array.isArray(game.unlocked)
          ? game.unlocked.map((owned, index) => ({ owned, index }))
            .filter(item => item.index < (Number(game.distance) >= 1800 ? 7 : 6) && !item.owned).map(item => item.index)
          : [];
        const weaponPool = available.length ? available : [0, 1, 2, 3, 4, 5].concat(Number(game.distance) >= 1800 && !game.unlocked?.[6] ? [6] : []);
        addPickup({
          x: enemy.x,
          y: (enemy.floorY ?? 590) - randomRange(48, 105),
          w: 30, h: 30, kind: 'weapon',
          weapon: weaponPool[Math.floor(random() * weaponPool.length)],
          bob: randomRange(0, 6)
        }, enemy.floorY ?? 590);
      } else if (roll < 0.48 && !game.pickups.some(pickup => Math.abs(pickup.x - enemy.x) < 95)) {
        const itemRoll = random();
        addPickup({
          x: enemy.x,
          y: (enemy.floorY ?? 590) - randomRange(48, 105),
          w: 30, h: 30,
          kind: itemRoll < 0.58 ? 'ammo' : itemRoll < 0.82 ? 'health' : 'armor',
          bob: randomRange(0, 6)
        }, enemy.floorY ?? 590);
      }
    }

    if (enemy.type === 11 && !enemy.uberDeathDrops) {
      enemy.uberDeathDrops = true;
      const floor = enemy.floorY ?? 590;
      addPickup({ x: enemy.x + 12, y: floor - 54, w: 30, h: 30, kind: 'health', bob: 0 }, floor);
      addPickup({ x: enemy.x + 62, y: floor - 62, w: 30, h: 30, kind: 'armor', bob: 1 }, floor);
      game.score += 5000;
      particles(enemy.x + enemy.w * 0.5, floor - 90, '#b34ce0', 34);
      particles(enemy.x + enemy.w * 0.5, floor - 65, '#e4c6ff', 18);
      game.visualFx.push(
        { kind: 'uberDeath', x: enemy.x + enemy.w * 0.5, y: floor - 80, life: 2, max: 2 },
        { kind: 'uberDeathCore', x: enemy.x + enemy.w * 0.5, y: floor - 105, life: 1.25, max: 1.25 }
      );
      game.flash = Math.max(game.flash, 0.08);
      uberSound();
      game.notice = 'UBERMUTANT УНИЧТОЖЕН · ЖИЗНЬ + БРОНЯ';
    }

    onEnemyKilled(enemy);
    return true;
  }

  return Object.freeze({ awardDeathRewards });
}

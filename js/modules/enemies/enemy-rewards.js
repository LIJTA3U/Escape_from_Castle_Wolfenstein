import { findPickupPlacement } from '../world/pickup-placement.js';
import { decrementBuildingPopulation } from '../world/building-rewards.js';

/** Score, drop tables and unique encounter rewards for a confirmed enemy death. */
export function createEnemyRewardSystem({
  game,
  enemyTypes,
  ground = 590,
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
  let enemyForDrop = null;
  const addPickup = (pickup, floor = 590) => {
    const buildingId = pickup.buildingId ?? (enemyForDrop?.buildingId ?? null);
    const placed = findPickupPlacement({ ...pickup, ...(buildingId ? { buildingId } : {}) }, { obstacles: game.obstacles, covers: game.covers,
      ground, searchRadius: 120, searchStep: 12 });
    if (!placed) return false;
    game.pickups.push(placed);
    return true;
  };

  function awardDeathRewards(enemy, source = 'weapon') {
    if (!enemy || !Number.isInteger(enemy.type) || !enemyTypes[enemy.type]) return false;
    if (source === 'geist') {
      particles(enemy.x + enemy.w * 0.5, (enemy.floorY ?? ground) - enemy.h * 0.5, '#b7eee8', 16);
      if (enemy.buildingId) decrementBuildingPopulation(game, enemy.buildingId, { suppressReward: true, bonus: 0 });
      game.visualFx?.push?.({ kind: 'geistEnemyDeath', x: enemy.x + enemy.w * .5,
        y: (enemy.floorY ?? ground) - Math.max(24, enemy.h * .5), life: .48, max: .48, radius: 32 });
      return true;
    }
    enemyForDrop = enemy;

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

    let ssKnifeDropped = false;
    if (enemy.type === 8 && random() < 0.25) {
      ssKnifeDropped = addPickup({ x: enemy.x + enemy.w * .5 - 15,
        y: (enemy.floorY ?? 590) - 34, w: 30, h: 30, kind: 'knife', bob: randomRange(0, 6),
        dropSource: 'ss-knife' }, enemy.floorY ?? 590);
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
          y: (enemy.floorY ?? 590) - 34,
          w: 30, h: 30, kind: 'grenade', bob: randomRange(0, 6)
        }, enemy.floorY ?? 590);
      } else if (roll < 0.21 && !game.pickups.some(pickup => Math.abs(pickup.x - enemy.x) < 95)) {
        const available = Array.isArray(game.unlocked)
          ? game.unlocked.map((owned, index) => ({ owned, index }))
            .filter(item => item.index < (Number(game.distance) >= 1800 ? 7 : 6) && !item.owned).map(item => item.index)
          : [];
        if (available.length) addPickup({
          x: enemy.x,
          y: (enemy.floorY ?? 590) - 34,
          w: 30, h: 30, kind: 'weapon',
          weapon: available[Math.floor(random() * available.length)],
          bob: randomRange(0, 6)
        }, enemy.floorY ?? 590);
      } else if (roll < 0.48 && !game.pickups.some(pickup => Math.abs(pickup.x - enemy.x) < 95)) {
        const itemRoll = random();
        addPickup({
          x: enemy.x,
          y: (enemy.floorY ?? 590) - 34,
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

    if (ssKnifeDropped) game.notice = 'СС УРОНИЛ БОЕВОЙ НОЖ';
    onEnemyKilled(enemy);
    return true;
  }

  return Object.freeze({ awardDeathRewards });
}

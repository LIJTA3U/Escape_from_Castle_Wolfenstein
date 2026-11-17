import { applyDamage, claimDeath } from './damage-system.js';
import { decrementBuildingPopulation } from './building-rewards.js';

/** Unified damage/death/reward transaction. All sources must call this system. */
export function createEnemyDeathSystem({
  game, enemyTypes, rand, random = Math.random, addParticles, playGoldSound, playUberDeathSound
} = {}) {
  if (!game || !Array.isArray(enemyTypes)) throw new TypeError('enemy death system requires game state and enemy types');
  const randomRange = rand || ((a, b) => a + Math.random() * (b - a));
  const particles = addParticles || (() => {});
  const goldSound = playGoldSound || (() => {});
  const uberSound = playUberDeathSound || (() => {});

  function killEnemy(enemy, source = 'weapon') {
    if (!claimDeath(enemy)) return false;
    game.score += enemy.type === 7 ? 22 : enemy.type === 9 ? 42 : enemy.type >= 5 ? 35 : enemy.type >= 3 ? 25 : 15;
    particles(enemy.x + enemy.w * 0.5, (enemy.floorY ?? 590) - enemy.h * 0.5, enemyTypes[enemy.type].color, 12);

    if (enemy.buildingId) {
      decrementBuildingPopulation(game, enemy.buildingId, {
        bonus: 500,
        addParticles: particles,
        playRewardSound: goldSound
      });
    } else if (enemy.type !== 11) {
      const roll = random();
      if (roll < 0.16) game.pickups.push({ x: enemy.x + randomRange(-8, 12), y: (enemy.floorY ?? 590) - randomRange(42, 95), w: 30, h: 30, kind: 'grenade', bob: randomRange(0, 6) });
      else if (roll < 0.21 && !game.pickups.some(p => Math.abs(p.x - enemy.x) < 95)) {
        const available = Array.isArray(game.unlocked)
          ? game.unlocked.map((owned, index) => ({ owned, index })).filter(item => item.index < 6 && !item.owned).map(item => item.index)
          : [];
        const weaponPool = available.length ? available : [0, 1, 2, 3, 4, 5];
        game.pickups.push({ x: enemy.x, y: (enemy.floorY ?? 590) - randomRange(48, 105), w: 30, h: 30,
          kind: 'weapon', weapon: weaponPool[Math.floor(random() * weaponPool.length)], bob: randomRange(0, 6) });
      }
      else if (roll < 0.48 && !game.pickups.some(p => Math.abs(p.x - enemy.x) < 95)) {
        const itemRoll = random();
        game.pickups.push({ x: enemy.x, y: (enemy.floorY ?? 590) - randomRange(48, 105), w: 30, h: 30,
          kind: itemRoll < 0.58 ? 'ammo' : itemRoll < 0.82 ? 'health' : 'armor', bob: randomRange(0, 6) });
      }
    }

    if (enemy.type === 11 && !enemy.uberDeathDrops) {
      enemy.uberDeathDrops = true;
      const floor = enemy.floorY ?? 590;
      game.pickups.push(
        { x: enemy.x + 12, y: floor - 54, w: 30, h: 30, kind: 'health', bob: 0 },
        { x: enemy.x + 62, y: floor - 62, w: 30, h: 30, kind: 'armor', bob: 1 }
      );
      game.score += 5000;
      particles(enemy.x + enemy.w * 0.5, floor - 90, '#b34ce0', 34);
      particles(enemy.x + enemy.w * 0.5, floor - 65, '#e4c6ff', 18);
      game.visualFx.push(
        { kind: 'uberDeath', x: enemy.x + enemy.w * 0.5, y: floor - 80, life: 2, max: 2 },
        { kind: 'uberDeathCore', x: enemy.x + enemy.w * 0.5, y: floor - 105, life: 1.25, max: 1.25 }
      );
      game.flash = Math.max(game.flash, 0.08);
      playUberDeathSound();
      game.notice = 'UBERMUTANT УНИЧТОЖЕН · ЖИЗНЬ + БРОНЯ';
    }
    return true;
  }

  function damageEnemy(enemy, amount, source = 'weapon') {
    const result = applyDamage(enemy, amount);
    if (result.lethal) killEnemy(enemy, source);
    return result;
  }

  return Object.freeze({ killEnemy, damageEnemy });
}

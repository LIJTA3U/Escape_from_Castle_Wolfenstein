/** Applies distance milestone rewards in the deterministic world-update pipeline. */
export function createProgressionUpdateSystem({
  game,
  progressionSystem,
  applyAmmoPickup,
  tone = () => {},
  setNotice = message => { game.notice = message; },
  onAchievementUnlocked = null
} = {}) {
  if (!game || !progressionSystem || typeof progressionSystem.updateDistance !== 'function' ||
      typeof applyAmmoPickup !== 'function') {
    throw new TypeError('ProgressionUpdateSystem requires game, progression and ammo dependencies');
  }

  function update() {
    if (game.state !== 'playing') return 0;
    const milestones = progressionSystem.updateDistance(game.distance);
    for (const milestone of milestones) {
      game.score += milestone.points;
      const player = game.player;
      const weapon = game.weapons[game.weaponIndex];
      switch (milestone.reward) {
        case 'ammo':
          applyAmmoPickup(weapon);
          break;
        case 'armor':
          player.armor = Math.min(player.maxArmor, player.armor + 15);
          break;
        case 'health':
          player.hp = Math.min(player.maxHp, player.hp + 1);
          break;
        case 'grenade':
          player.grenades = Math.min(2, player.grenades + 1);
          break;
        case 'supply':
          player.armor = Math.min(player.maxArmor, player.armor + 10);
          player.hp = Math.min(player.maxHp, player.hp + 1);
          player.grenades = Math.min(2, player.grenades + 1);
          applyAmmoPickup(weapon);
          break;
        default:
          break;
      }
      if (milestone.achievementUnlocked && typeof onAchievementUnlocked === 'function') {
        const achievement = progressionSystem.getAchievements().find(item => item.id === milestone.id);
        if (achievement?.unlocked) onAchievementUnlocked(achievement);
      }
      setNotice(`РУБЕЖ ${milestone.distance} М · +${milestone.points} · ${milestone.rewardLabel.toUpperCase()}`, 4.5);
      tone(660, 0.12, 'triangle', 0.04);
    }
    return milestones.length;
  }

  return Object.freeze({ update });
}

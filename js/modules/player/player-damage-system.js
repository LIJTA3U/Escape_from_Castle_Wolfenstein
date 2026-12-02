/**
 * Player damage state transition.
 * Presentation (sound, particles, screen shake, vibration and game-over UI)
 * remains owned by the game layer.
 */
export function applyPlayerDamage(player, {
  cooldown = 0,
  invulnerability = 0,
  cooldownDuration = 1.1,
  invulnerabilityDuration = 1.2,
  armorDamage = 25,
  healthDamage = 1
} = {}) {
  const traversing = !!player && (player.stairBuildingId != null || player.stairTravel != null ||
    (Number(player.stairProgress) > 0 && Number(player.stairProgress) < 1) ||
    player.climbTargetY != null || player.climbBuildingId != null);
  if (!player || traversing || cooldown > 0 || (player.invuln ?? 0) > 0) {
    return { applied: false, blocked: true, reason: traversing ? 'traversal' : 'cooldown-or-invulnerability', armorAbsorbed: false, defeated: false };
  }

  const armorBefore = Math.max(0, Number(player.armor) || 0);
  const hpBefore = Math.max(0, Number(player.hp) || 0);
  let armorAbsorbed = false;

  if (armorBefore > 0) {
    player.armor = Math.max(0, armorBefore - Math.max(0, armorDamage));
    armorAbsorbed = true;
  } else {
    player.hp = Math.max(0, hpBefore - Math.max(1, Math.floor(Number(healthDamage) || 1)));
  }

  player.invuln = Math.max(0, invulnerabilityDuration);
  return {
    applied: true,
    blocked: false,
    armorAbsorbed,
    armorBefore,
    armorAfter: player.armor,
    hpBefore,
    hpAfter: player.hp,
    cooldown: Math.max(0, cooldownDuration),
    defeated: player.hp <= 0
  };
}

/** Pure HUD presentation model; DOM writes are kept in the browser entry point. */
export function buildHudSnapshot({
  distance = 0,
  score = 0,
  player,
  weapon,
  weaponIndex = 0,
  grenadeLimit = 2,
  worldSpeed = 0,
  keys = {},
  hidden = false,
  notice = ''
}) {
  const currentHp = Math.max(0, player?.hp || 0);
  const maxHp = Math.max(0, player?.maxHp || 0);
  const aimLabel = keys.aimUp ? ' · AIM ↑'
    : keys.aimDown ? ' · AIM ↓'
      : keys.aimUpDiag ? ' · AIM ↗'
        : keys.aimDownDiag ? ' · AIM ↘' : '';
  const mode = player?.exhausted > 0 ? 'EXHAUSTED'
    : player?.sprintEnergy < 1 ? `SPRINT ${Math.round((player?.sprintEnergy || 0) * 100)}%`
      : player?.climbTargetY != null || player?.stairBuildingId ? 'CLIMB'
        : player?.floorIndex === 1 ? '2ND FLOOR'
          : player?.crouch ? (player?.peekState?.active ? 'PEEKING' : hidden ? 'IN COVER' : 'CROUCH')
            : worldSpeed > 10 ? 'SPRINT'
              : worldSpeed > 1 ? 'WALK'
                : worldSpeed < -10 ? 'REVERSE RUN'
                  : worldSpeed < -1 ? 'BACK STEP' : 'STILL';
  const coverStatus = player?.crouch ? (hidden ? '▰ В УКРЫТИИ' : '▰ ПРИСЕДАНИЕ') : '';
  return {
    distance: `${Math.floor(distance).toString().padStart(4, '0')} m`,
    score: Math.floor(score).toString().padStart(6, '0'),
    grenades: `${player?.grenades || 0} / ${grenadeLimit}`,
    armor: String(Math.round(player?.armor || 0)),
    health: '♥'.repeat(currentHp) + '♡'.repeat(Math.max(0, maxHp - currentHp)),
    weapon: weapon?.name || '—',
    weaponColor: weapon?.color || '#fff',
    ammo: weaponIndex === 4
      ? `${weapon?.ammo ?? 0} / 2 РАКЕТЫ`
      : `${weapon?.ammo ?? 0} / ${weapon?.reloads === 0 ? '—' : (weapon?.reloads ?? 0)}`,
    mode: mode + aimLabel,
    status: notice || coverStatus
  };
}

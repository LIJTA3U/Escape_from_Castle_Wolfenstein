import { formatRocketAmmo } from '../weapons/ammo-format.js';

/** Pure HUD presentation model; DOM writes are kept in the browser entry point. */
export function buildHudSnapshot({
  distance = 0,
  score = 0,
  runKills = 0,
  player,
  weapon,
  weaponIndex = 0,
  grenadeLimit = 2,
  worldSpeed = 0,
  keys = {},
  hidden = false,
  notice = '',
  signature = {}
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
        : player?.floorIndex === 2 ? '3RD FLOOR'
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
    kills: Math.max(0, Math.floor(Number(runKills) || 0)).toString().padStart(3, '0'),
    grenades: `${player?.grenades || 0} / ${grenadeLimit}`,
    armor: String(Math.round(player?.armor || 0)),
    health: '♥'.repeat(currentHp) + '♡'.repeat(Math.max(0, maxHp - currentHp)),
    weapon: weapon?.name || '—',
    weaponColor: weapon?.color || '#fff',
    ammo: (weapon?.kind === 'rocket' || weaponIndex === 4 || /PANZERFAUST/i.test(weapon?.name || ''))
      ? formatRocketAmmo(weapon?.ammo)
      : weapon?.kind === 'rail'
        ? `${Math.max(0, Math.floor(Number(weapon?.ammo) || 0))} / ${Math.max(1, Math.floor(Number(weapon?.maxAmmo) || 4))} ВЫСТРЕЛА`
        : `${weapon?.ammo ?? 0} / ${weapon?.reloads === 0 ? '—' : (weapon?.reloads ?? 0)}`, 
    mode: mode + aimLabel,
    status: notice || coverStatus,
    noiseLevel: Math.max(0, Math.min(100, Math.round(signature.noiseLevel || 0))),
    visibilityLevel: Math.max(0, Math.min(100, Math.round(signature.visibilityLevel || 0))),
    position: signature.position || 'POS —'
  };
}

/** Render a previously computed HUD snapshot. No gameplay calculations occur here. */
export function renderHudSnapshot(snapshot, documentRef = document) {
  if (!snapshot || !documentRef?.getElementById) return false;
  const fields = ['distance', 'score', 'kills', 'grenades', 'armor', 'health', 'weapon', 'ammo', 'mode', 'status', 'noiseValue', 'visibilityValue', 'positionValue'];
  const elements = Object.fromEntries(fields.map(id => [id, documentRef.getElementById(id)]));
  for (const id of fields) if (elements[id]) elements[id].textContent = snapshot[id] ?? '';
  if (elements.weapon) elements.weapon.style.color = snapshot.weaponColor || '#fff';
  if (elements.noiseValue) elements.noiseValue.textContent = `${snapshot.noiseLevel ?? 0}%`;
  if (elements.visibilityValue) elements.visibilityValue.textContent = `${snapshot.visibilityLevel ?? 0}%`;
  const noiseBar = documentRef.getElementById('noiseBar');
  const visibilityBar = documentRef.getElementById('visibilityBar');
  if (noiseBar) noiseBar.style.width = `${snapshot.noiseLevel ?? 0}%`;
  if (visibilityBar) visibilityBar.style.width = `${snapshot.visibilityLevel ?? 0}%`;
  return true;
}

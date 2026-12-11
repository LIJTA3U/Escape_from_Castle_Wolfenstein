/** Stable small-team roles for nearby SS fighters. All roles are deterministic. */
export function assignSSSquadRoles(enemies, { linkRange = 520 } = {}) {
  const members = (Array.isArray(enemies) ? enemies : [])
    .map((enemy, index) => ({ enemy, index }))
    .filter(({ enemy }) => enemy && !enemy.dead && enemy.type === 8);
  const groups = [];
  const visited = new Set();

  for (const entry of members) {
    if (visited.has(entry.enemy)) continue;
    const queue = [entry];
    const group = [];
    visited.add(entry.enemy);
    while (queue.length) {
      const current = queue.shift();
      group.push(current);
      for (const candidate of members) {
        if (visited.has(candidate.enemy)) continue;
        const a = current.enemy, b = candidate.enemy;
        if ((a.buildingId ?? null) !== (b.buildingId ?? null) ||
            (a.floorIndex ?? 0) !== (b.floorIndex ?? 0)) continue;
        const ax = a.x + (a.w || 0) * .5, bx = b.x + (b.w || 0) * .5;
        if (Math.abs(ax - bx) > linkRange) continue;
        visited.add(b);
        queue.push(candidate);
      }
    }
    group.sort((a, b) => a.index - b.index);
    groups.push(group.map(item => item.enemy));
  }

  const roles = new Map();
  for (const group of groups) {
    group.forEach((enemy, index) => {
      const role = index === 0 ? 'commander-suppressor' : index === 1 ? 'flanker' : index === 2 ? 'route-blocker' : 'support';
      roles.set(enemy, { role, commander: group[0], members: group });
    });
  }
  return roles;
}

/** Select the near-side edge of a cover for a flanker to pressure. */
export function getSSFlankTargetX(enemy, player, cover = null) {
  const playerCenter = player.x + player.w * .5;
  const enemyCenter = enemy.x + enemy.w * .5;
  const side = Math.sign(enemyCenter - playerCenter) || 1;
  if (cover) {
    return side > 0
      ? cover.x + cover.w + enemy.w * .5 + 24
      : cover.x - enemy.w * .5 - 24;
  }
  return playerCenter + side * 118;
}

/** Place the designated third fighter on the player's likely retreat vector. */
export function getSSRouteBlockTargetX(enemy, player, offset = 142) {
  const playerCenter = player.x + player.w * .5;
  const retreatDirection = Math.sign(player.facing || 1);
  const enemyCenter = enemy.x + enemy.w * .5;
  // Avoid crossing the player's body: the blocker occupies the forward escape lane.
  return playerCenter + retreatDirection * offset + Math.sign(enemyCenter - playerCenter || 1) * 12;
}

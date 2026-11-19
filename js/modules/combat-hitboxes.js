/** Anatomical critical zones and body silhouettes for enemy sprites. */
export function specialHeadHitbox(e) {
  if (e.type === 7) {
    // drawWarDog mirrors around its center. The critical region follows the
    // visible muzzle and skull, not a fixed side of the world-space sprite.
    const facing = (e.facing ?? -1) < 0 ? -1 : 1;
    return {
      x: facing < 0 ? e.x - 12 : e.x + e.w - 18,
      y: e.y - 64,
      w: 30,
      h: 40
    };
  }
  if (e.type === 4) return { x: e.x + e.w * 0.17, y: e.y - e.h - 3, w: e.w * 0.66, h: Math.max(48, e.h * 0.43) }; // hunter: arms excluded
  return null;
}

/**
 * Return two disjoint regions. Grenadier coordinates follow the rendered skull
 * (including its small idle bob), rather than its shorter generic enemy body height.
 */
export function getEnemyHitboxes(e) {
  if (!e) return { body: null, head: null };
  const x = Number(e.x) || 0;
  const y = Number(e.y) || 0;
  const w = Number(e.w) || 0;
  const h = Number(e.h) || 0;
  const bob = e.type === 3 ? Math.sin((Number(e.attackPhase) || 0) * 4) * 1.5 : 0;

  const hitboxes = {
    human: { body: { x: x + 4, y: y - 68, w: Math.max(1, w - 8), h: 68 }, head: { x: x + 5, y: y - 112, w: Math.max(1, w - 10), h: 53 } },
    grenadier: {
      // Skull silhouette drawn from x+15..x+65 and y-151..y-91.
      head: { x: x + 13, y: y - 155 + bob, w: 54, h: 67 },
      // Arms, shoulders, plated torso and legs remain body hits, never head hits.
      body: { x: x - 39, y: y - 90 + bob, w: 121, h: 90 }
    },
    hunter: { body: { x: x - 2, y: y - h + 54, w: w + 4, h: h - 54 }, head: { x: x - 10, y: y - h - 8, w: w + 20, h: Math.max(86, h * 0.70) } },
    robot: { body: { x: x - 2, y: y - h + 52, w: w + 4, h: h - 52 }, head: { x: x - 11, y: y - h - 8, w: w + 22, h: Math.max(84, h * 0.68) } },
    // The broad lower silhouette covers torso and articulated legs; the
    // directional head zone above is the only region eligible for a headshot.
    dog: { body: { x: x - 7, y: y - 48, w: w + 14, h: 44 }, head: { x: x, y: y, w: 1, h: 1 } },
    looper: { body: { x: x + 5, y: y - 88, w: Math.max(1, w - 10), h: 86 }, head: { x: x + 10, y: y - 139, w: Math.max(1, w - 18), h: 57 } },
    // At the 0.375 renderer scale the visible Geist silhouette spans about
    // x+3..x+40 and y-54..y-2. These non-overlapping zones follow that model.
    geist: { body: { x: x + 3, y: y - 35, w: Math.min(37, Math.max(1, w - 3)), h: 33 },
      head: { x: x + 10, y: y - 54, w: Math.max(1, w - 26), h: 19 } },
    uber: { body: { x: x - 2, y: y - 139, w: w + 4, h: 137 }, head: { x: x + 22, y: y - 202, w: Math.max(1, w - 44), h: 66 } }
  };
  const selected = e.type === 7 ? hitboxes.dog
    : e.type === 3 ? hitboxes.grenadier
      : e.type === 4 ? hitboxes.hunter
        : e.type === 5 || e.type === 6 ? hitboxes.robot
          : e.type === 9 ? hitboxes.looper
            : e.type === 10 ? hitboxes.geist
              : e.type === 11 ? hitboxes.uber : hitboxes.human;
  const special = specialHeadHitbox(e);
  return { body: selected.body, head: special || selected.head };
}

/** Head has priority; the empty gap between head and torso cannot register as a hit. */
export function classifyEnemyHit(projectileRect, enemy) {
  const { body, head } = getEnemyHitboxes(enemy);
  if (!projectileRect || !body || !head) return null;
  const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  if (intersects(projectileRect, head)) return 'head';
  if (intersects(projectileRect, body)) return 'body';
  return null;
}

import { getGeistHitboxes } from '../enemies/geist-geometry.js';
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
  if (e.type === 4) {
    // The Hunter's skull is a compact central shape; the broad shoulders stay body hits.
    return { x: e.x + 20, y: e.y - 133, w: 38, h: 37 };
  }
  if (e.type === 12) {
    // Match the exact exposed strip of the rendered helmet/face. The shield
    // model is scaled around the body center and bobs vertically with runPhase.
    // Its plate starts at local y=-123, so the 35px strip above it is the only
    // frontal headshot region; shots touching the plate remain shield hits.
    const scale = Number.isFinite(e.shieldVisualScale) ? e.shieldVisualScale : 0.8;
    const center = e.x + e.w * 0.5;
    const bob = Math.sin((Number(e.runPhase) || 0) * 1.8) * 1.2 * scale;
    return {
      x: center - 20 * scale,
      y: e.y - 158 * scale + bob,
      w: 43 * scale,
      // Cover the complete visible helmet/face strip down to the physical shield
      // rim. The two rectangles meet edge-to-edge and never overlap.
      h: 35 * scale
    };
  }
  if (e.type === 14) {
    const center = e.x + e.w * .5;
    const bob = Math.sin((Number(e.attackPhase) || 0) * 1.7) * 1.4;
    return { x: center - 23, y: e.y - 169 + bob, w: 46, h: 48 };
  }
  if (e.type === 13) {
    const facing = (e.sniffFacing ?? -1) < 0 ? -1 : 1;
    const center = e.x + e.w * .5;
    const headCenter = center + facing * 5;
    return { x: headCenter - 25, y: e.y - 169, w: 50, h: 58 }; // perforated metal helmet and exposed jaw
  }
  return null;
}


/** World-space shield plate, including the portion extending beyond the soldier's body. */
export function getEnemyShieldHitbox(enemy) {
  if (enemy?.type !== 12 || !Number.isFinite(enemy.x) || !Number.isFinite(enemy.w)) return null;
  const scale = Number.isFinite(enemy.shieldVisualScale) ? enemy.shieldVisualScale : Number.isFinite(enemy.visualScale) ? enemy.visualScale : 0.8;
  const center = enemy.x + enemy.w * 0.5;
  const facing = Math.sign(enemy.shieldFacingVisual ?? enemy.lookDir ?? enemy.facingDir ?? -1) || -1;
  // The renderer bobs the complete soldier, helmet and slab together. Apply
  // that same animated offset here so the head and shield hitboxes remain
  // edge-aligned throughout the walking/turning animation.
  const bob = Math.sin((Number(enemy.runPhase) || 0) * 1.8) * 1.2 * scale;
  // Original shield plate spans local x=47..102 around the soldier's center
  // and y=-123..-14. Apply the same sprite scale and animated offset.
  const offsets = [47 - 41, 102 - 41].map(value => value * scale);
  const left = facing > 0 ? center + offsets[0] : center - offsets[1];
  return { x: left, y: enemy.y - 123 * scale + bob,
    w: (102 - 47) * scale, h: (123 - 14) * scale };
}

export function rectanglesIntersect(a, b) {
  return !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;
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
    hunter: { body: { x: x - 2, y: y - 104 + bob, w: w + 20, h: 104 - bob }, head: { x: x + 20, y: y - 133 + bob, w: 38, h: 37 } },
    turret: { body: { x: x + w * 0.08, y: y - h + 8, w: w * 0.84, h: h - 8 }, head: (() => {
      // Only the small sensor above the guns is a critical point; barrels and receiver are body hits.
      const heavy = e.type === 6;
      const angle = Math.max(-0.6, Math.min(0.6, Number(e.turretAimAngle) || 0));
      const facing = Math.sign(e.turretFacing ?? -1) || -1;
      const pivotY = y - (heavy ? 58 : 51);
      const recoilY = Math.max(0, Number(e.turretRecoil) || 0) * (heavy ? 11 : 8);
      const sensorOffset = heavy ? 49 : 31;
      const sensorX = x + w * 0.5 + Math.sin(angle) * sensorOffset;
      const sensorY = pivotY - Math.cos(angle) * sensorOffset + (Number(e.turretBob) || 0) + recoilY;
      return { x: sensorX - 6, y: sensorY - 6, w: 12, h: 12 };
    })() },
    shield: { body: { x: x + w * 0.17, y: y - 111 * (e.shieldVisualScale ?? .8), w: w * 0.66, h: 104 * (e.shieldVisualScale ?? .8) },
      head: { x: x + w * 0.5 - 20 * (e.shieldVisualScale ?? .8), y: y - 158 * (e.shieldVisualScale ?? .8) + Math.sin((Number(e.runPhase) || 0) * 1.8) * 1.2 * (e.shieldVisualScale ?? .8),
        w: 43 * (e.shieldVisualScale ?? .8), h: 35 * (e.shieldVisualScale ?? .8) } },
    // The broad lower silhouette covers torso and articulated legs; the
    // directional head zone above is the only region eligible for a headshot.
    dog: { body: { x: x - 7, y: y - 48, w: w + 14, h: 44 }, head: { x: x, y: y, w: 1, h: 1 } },
    looper: { body: { x: x + 5, y: y - 88, w: Math.max(1, w - 10), h: 86 }, head: { x: x + 10, y: y - 139, w: Math.max(1, w - 18), h: 57 } },
    // The widened Geist hit zones share the renderer's 1.10 horizontal scale.
    geist: getGeistHitboxes(e),
    uber: { body: { x: x - 2, y: y - 139, w: w + 4, h: 137 }, head: { x: x + 22, y: y - 202, w: Math.max(1, w - 44), h: 66 } },
    sniffer: { body: { x: x + 5, y: y - 111, w: Math.max(1, w - 10), h: 108 }, head: { x: x + 36, y: y - 169, w: 50, h: 58 } },
    scribe: { body: { x: x + 7, y: y - 128, w: Math.max(1, w - 14), h: 126 }, head: { x: x + w * .5 - 23, y: y - 169, w: 46, h: 48 } }
  };
  const selected = e.type === 7 ? hitboxes.dog
    : e.type === 3 ? hitboxes.grenadier
      : e.type === 4 ? hitboxes.hunter
        : e.type === 5 || e.type === 6 ? hitboxes.turret
          : e.type === 12 ? hitboxes.shield
            : e.type === 9 ? hitboxes.looper
            : e.type === 10 ? hitboxes.geist
              : e.type === 11 ? hitboxes.uber
              : e.type === 13 ? hitboxes.sniffer
                : e.type === 14 ? hitboxes.scribe : hitboxes.human;
  const special = specialHeadHitbox(e);
  return { body: selected.body, head: special || selected.head };
}

/** Head has priority; the empty gap between head and torso cannot register as a hit. */
export function classifyEnemyHit(projectileRect, enemy) {
  const { body, head } = getEnemyHitboxes(enemy);
  if (!projectileRect || !body || !head) return null;
  const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  if (intersects(projectileRect, head)) {
    if (enemy.type !== 4) return 'head';
    const shotX = projectileRect.x + projectileRect.w * 0.5;
    const shotY = projectileRect.y + projectileRect.h * 0.5;
    const headCenterX = enemy.x + 39;
    const headCenterY = enemy.y - 114.5;
    const nx = (shotX - headCenterX) / 19;
    const ny = (shotY - headCenterY) / 19;
    if (nx * nx + ny * ny <= 1) return 'head';
  }
  if (intersects(projectileRect, body)) return 'body';
  return null;
}

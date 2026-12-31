import { getPlayerLogicalFloorY } from './player-floor-utils.js';
/** Player weapon geometry and projectile construction; damage/impact remains in combat systems. */
const MUZZLE_DISTANCE = Object.freeze([18, 43, 57, 63, 70, 74, 78]);

export function getPlayerMuzzlePose(player, angle, weaponIndex) {
  const renderX = Number(player?.x) + (Number(player?.peekState?.offsetX) || 0);
  const facing = player?.facing === -1 ? -1 : 1;
  const pivotX = renderX + (facing === 1 ? 39 : 29);
  const pivotY = Number(player?.y) - (player?.crouch ? (player?.peekState?.active ? 49 : 38) : 50);
  const muzzle = MUZZLE_DISTANCE[weaponIndex] ?? MUZZLE_DISTANCE[0];
  return {
    pivotX,
    pivotY,
    muzzle,
    originX: pivotX + Math.cos(angle) * muzzle,
    originY: pivotY + Math.sin(angle) * muzzle
  };
}

export function createPlayerProjectiles({
  weapon,
  weaponIndex,
  player,
  angle,
  groundY = 590,
  randomRange = (min, max) => min + Math.random() * (max - min),
  maxCount = 90
}) {
  if (!weapon || !player || weaponIndex === 6 || maxCount <= 0) return [];
  const count = Math.min(maxCount, Math.max(1, Math.floor(weapon.pellets || 1)));
  const wide = weaponIndex === 4 ? 58 : weaponIndex === 5 ? 30 : weaponIndex === 2 ? 9 : weaponIndex === 1 ? 10 : weaponIndex === 3 ? 15 : 8;
  const thick = weaponIndex === 4 ? 15 : weaponIndex === 5 ? 2 : weaponIndex === 2 ? 7 : 4;
  // Story bypass decks keep floorIndex=0 by design. Projectiles must inherit
  // the same logical support surface as the player or raised-deck bosses are
  // rejected by the floor filter and rocket blast radius.
  const floorY = getPlayerLogicalFloorY(player, groundY);
  const pose = getPlayerMuzzlePose(player, angle, weaponIndex);
  const projectiles = [];

  for (let index = 0; index < count; index++) {
    const shotAngle = angle + randomRange(-weapon.spread, weapon.spread);
    const speed = weapon.speed;
    projectiles.push({
      x: pose.originX,
      y: pose.originY,
      vx: Math.cos(shotAngle) * speed,
      vy: Math.sin(shotAngle) * speed,
      angle: shotAngle,
      w: Math.abs(Math.cos(shotAngle)) * wide + Math.abs(Math.sin(shotAngle)) * thick,
      h: Math.abs(Math.sin(shotAngle)) * wide + Math.abs(Math.cos(shotAngle)) * thick,
      damage: weaponIndex === 5 ? 7 : weapon.damage,
      color: weapon.color,
      life: weaponIndex === 4 ? 1.3 : weaponIndex === 5 ? 1.7 : 1.5,
      type: weaponIndex,
      kind: weaponIndex === 4 ? 'panzerRocket' : weaponIndex === 5 ? 'rail' : weaponIndex === 2 ? 'shotgunPellet' : 'bullet',
      // A near-vertical downward Panzerfaust shot while airborne can kick the
      // player upward when its blast reaches the support surface.
      rocketJumpEligible: weaponIndex === 4 && player.onGround === false &&
        shotAngle > 0 && Math.abs(shotAngle - Math.PI * .5) <= .24,
      trailTimer: 0,
      floorY,
      railEnemyHits: 0,
      railHitEnemies: [],
      railObstaclePenetrations: weaponIndex === 5 ? 1 : 0,
      railPiercedObjects: []
    });
  }
  return projectiles;
}

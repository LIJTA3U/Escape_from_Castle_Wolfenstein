// Pure projectile factory for enemy attacks. Side effects (audio, particles, state changes)
// stay in game.js so this module does not depend on the live renderer/game globals.

export const SS_ATTACK_WINDUP = Object.freeze({ ranged: 2.8, suppressing: 2.25, knife: 0.18, coverGrenade: 8 });
export const SNIFFER_ATTACK_WINDUP = Object.freeze({ rake: 0.68, lungeClaw: 0.82 });

/** Keep the SS rifle tell synchronized with its actual ranged fire threshold. */
export function getSSRangedWindup(enemy) {
  return enemy?.ssSuppressing ? SS_ATTACK_WINDUP.suppressing : SS_ATTACK_WINDUP.ranged;
}
export function createEnemyAttackProjectiles(enemy, playerCenterX, groundY, random, playerCenterY = null) {
  const dir = playerCenterX < enemy.x + enemy.w * 0.5 ? -1 : 1;
  const x = dir < 0 ? enemy.x - 10 : enemy.x + enemy.w + 10;
  const y = enemy.y - (enemy.type === 10 ? 32 : enemy.type === 6 ? 64 : enemy.type === 5 ? 58 : 52);
  const floorY = enemy.floorY ?? groundY;
  const shots = [];
  const add = shot => shots.push(shot);

  if (enemy.type === 12) {
    // Close-pattern buckshot: five pellets fan out from the shield-side shotgun.
    const aim = Math.atan2((Number.isFinite(playerCenterY) ? playerCenterY : y) - y, playerCenterX - (enemy.x + enemy.w * 0.5));
    const spread = [-0.24, -0.12, 0, 0.12, 0.24];
    for (const offset of spread) {
      const angle = aim + offset + (random(0, 1) - 0.5) * 0.035;
      add({ type: 'shotgunPellet', x, y, vx: Math.cos(angle) * 12.2, vy: Math.sin(angle) * 12.2, r: 3.4, life: 1.75, floorY });
    }
  } else if (enemy.type === 11) {
    for (let i = 0; i < 6; i++) {
      const spread = (i - 2.5) * 0.045;
      add({type:'uberBullet',x:dir<0?enemy.x-6:enemy.x+enemy.w+6,y:enemy.y-98+(i%3-1)*5,vx:dir*13.8,vy:spread*13.8,r:4,life:2,floorY});
    }
  } else if (enemy.type === 3) {
    add({type:'grenade',x:dir<0?enemy.x-40:enemy.x+enemy.w+20,y:enemy.y-50,vx:dir*10.2,vy:-4.6,gravity:.22,r:9,life:2.5,floorY,launched:true});
  } else if (enemy.type === 4) {
    // Hunter fires a synchronized pair with a slight vertical separation.
    for (const offset of [-8, 8]) {
      add({type:'acid',x,y:y+4+offset,vx:dir*10.2,vy:.4+offset*.012,gravity:.035,r:7,life:2.2,floorY});
    }
  } else if (enemy.type === 5) {
    const muzzleX = enemy.x + enemy.w * .5 + dir * 65;
    const aim = Math.atan2((Number.isFinite(playerCenterY) ? playerCenterY : y) - y, playerCenterX - muzzleX);
    for (const spread of [-.12, 0, .12]) {
      const angle = aim + spread;
      add({ type: 'energy', x: muzzleX, y, vx: Math.cos(angle) * 13.5, vy: Math.sin(angle) * 13.5, r: 5, life: 2.1, floorY });
    }
  } else if (enemy.type === 6) {
    const muzzleX = enemy.x + enemy.w * .5 + dir * 77;
    const aim = Math.atan2((Number.isFinite(playerCenterY) ? playerCenterY : y) - y, playerCenterX - muzzleX);
    add({ type: 'beam', x: muzzleX, y, vx: Math.cos(aim) * 20, vy: Math.sin(aim) * 20, r: 10, life: 1.35, floorY });
  } else if (enemy.type === 8) {
    for(let i=0;i<4;i++) add({type:'bullet',x:dir<0?enemy.x-20:enemy.x+enemy.w+20,y:enemy.y-51+i*2,vx:dir*random(11,13),vy:random(-.10,.10),r:3,life:2,floorY});
  } else if (enemy.type === 1) {
    for(let i=0;i<3;i++) add({type:'bullet',x:dir<0?enemy.x-20:enemy.x+enemy.w+20,y:enemy.y-52+i*3,vx:dir*random(9.5,11),vy:random(-.08,.08),r:3,life:2,floorY});
  } else if (enemy.type === 2) {
    add({type:'bullet',x:dir<0?enemy.x-20:enemy.x+enemy.w+20,y:enemy.y-54,vx:dir*14,vy:random(-.04,.04),r:4,life:2.2,floorY});
  } else if (enemy.type !== 10) {
    add({type:'bullet',x:dir<0?enemy.x-12:enemy.x+enemy.w+12,y:enemy.y-48,vx:dir*random(8,10),vy:0,r:5,life:2,floorY});
  }
  return {dir, projectiles: shots};
}

/** Selects one of four visibly distinct Hunter melee attacks using the gameplay RNG. */
export function chooseHunterMeleeVariant(random = Math.random) {
  const roll = random();
  return roll < 0.25 ? 'powerPunch' : roll < 0.5 ? 'leftSwipe' : roll < 0.75 ? 'rightSwipe' : 'doubleClaw';
}

/** Sniffer claw patterns alternate between a short rake and a lunging cross-swipe. */
export function chooseSnifferAttack(random = Math.random) {
  return random() < 0.5 ? 'rake' : 'lungeClaw';
}

// Pure projectile factory for enemy attacks. Side effects (audio, particles, state changes)
// stay in game.js so this module does not depend on the live renderer/game globals.
export function createEnemyAttackProjectiles(enemy, playerCenterX, groundY, random) {
  const dir = playerCenterX < enemy.x + enemy.w * 0.5 ? -1 : 1;
  const x = dir < 0 ? enemy.x - 10 : enemy.x + enemy.w + 10;
  const y = enemy.y - (enemy.type === 10 ? 32 : enemy.type === 6 ? 70 : enemy.type === 5 ? 62 : 52);
  const floorY = enemy.floorY ?? groundY;
  const shots = [];
  const add = shot => shots.push(shot);

  if (enemy.type === 11) {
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
    for (const spread of [-.12,0,.12]) add({type:'energy',x,y:y+spread*80,vx:dir*13.5,vy:spread*4,r:5,life:2.1,floorY});
  } else if (enemy.type === 6) {
    add({type:'beam',x:dir<0?enemy.x-20:enemy.x+enemy.w+20,y:enemy.y-62,vx:dir*20,vy:0,r:10,life:1.35,floorY});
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

/** Selects one of the hunter's two equally likely melee attacks using the gameplay RNG. */
export function chooseHunterMeleeVariant(random = Math.random) {
  return random() < 0.5 ? 'powerPunch' : 'classic';
}

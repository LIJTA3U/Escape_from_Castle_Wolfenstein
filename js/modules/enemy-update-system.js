import { chooseHunterMeleeVariant } from './enemy-attack-system.js';
import { advanceEnemyStatus } from './enemy-status-system.js';
import { getEnemyTargeting } from './enemy-targeting-system.js';
/** Complete enemy runtime state machine. Physics is advanced only by the fixed-step game loop. */
import { evaluateEnemyAwareness } from './enemy-perception.js';
import { advanceEnemyNavigation, advanceEnemyBuildingNavigation } from './enemy-navigation.js';

export function createEnemyUpdateSystem({
  game, enemyTypes, ground = 590, width = 1280, playerBox, hiddenBy,
  hurt, addParticles, tone, sweepTone, sfxGeist, sfxTesla, launchEnemyAttack,
  segmentBlockedByWorld, resolveActorCoverCollision, rectHit, random = Math.random
} = {}) {
  if (!game || !Array.isArray(enemyTypes)) throw new TypeError('enemy update requires game state and enemy types');
  const update = ({ dt, scroll = 0, pb = playerBox() } = {}) => {
    const player = game.player, enemies = game.enemies, buildings = game.buildings;
    const covers = game.covers, obstacles = game.obstacles, enemyBullets = game.enemyBullets;
    const visualFx = game.visualFx;
    let meleeCooldown = game.meleeCooldown, notice = game.notice;
    const damageCooldown = game.damageCooldown;
    const GROUND = ground, W = width;
    const hiddenByEnemy = enemy => hiddenBy(enemy, pb);
 for(const e of enemies){
  if(e.buildingId)e.x-=scroll;
  else if(e.type===7){if(e.stun<=0){e.x-=scroll*.82;e.runPhase+=dt*13;}e.y=(e.floorY??GROUND)+Math.sin(e.runPhase)*1.4;}
 else if(e.type===10){

 e.flightPhase+=dt*3.4;

 const geistFloor=e.floorY??GROUND;

 if(e.diving){

   e.diveTime+=dt;
   e.x-=285*dt;

   // Geist атакует в воздухе
   e.y=geistFloor-72-
     Math.sin(
       Math.min(1,e.diveTime/.72)*Math.PI
     )*24;

   if(
     !e.diveHit &&
     Math.abs(e.x-player.x)<64 &&
     Math.abs((e.y-12)-(player.y-48))<55
   ){

     if(damageCooldown<=0)hurt();

     e.diveHit=true;

     addParticles(
       e.x+14,
       e.y-15,
       '#8ef7ef',
       18
     );

     sfxGeist();
   }

   if(e.diveTime>.72){

     e.diving=false;
     e.diveCooldown=2.7;
     e.diveHit=false;

     e.x-=35;
     e.y=geistFloor-76;
   }

 }else{

   // Плавное парение
   e.x-=scroll*.72+11*dt;

   e.y=geistFloor-76+
     Math.sin(e.flightPhase)*13;
 }
}
   else e.x-=scroll*.82;
  advanceEnemyStatus(e,dt);
  if(e.type===7){
    // The dog sprite and front-head hitbox both face the player from either side.
    e.facing=(e.x+e.w*.5)>=(player.x+player.w*.5)?-1:1;
    // Reliable attack-dog state machine: acquire, bark/wind up, leap, latch and maul.
    const dogGap=e.x-player.x;
    const dogSameFloor=Math.abs((e.floorY??GROUND)-player.y)<58;
    if(!dogSameFloor){
      // Dogs stay on their own storey and cannot bite through floors or leap between levels.
      e.dogState='approach';e.dogWindup=0;e.dogLatch=0;e.aim=0;
      e.x-=Math.max(0,Math.min(110,(dogGap-100)*.55))*dt;
      e.y=e.floorY??GROUND;
    } else if(hiddenByEnemy(e)){
      // A concealed player cannot be latched through a bunker or field barricade.
      e.dogState='approach';e.dogWindup=0;e.dogLatch=0;e.aim=0;
      e.x-=Math.max(0,Math.min(70,(dogGap-100)*.25))*dt;
      e.y=e.floorY??GROUND;
    } else if(e.stun>0){e.dogState='stunned';e.dogLatch=0;e.dogWindup=0;e.aim=0;}
    else {
      if(e.dogState==='stunned')e.dogState='approach';
      if(e.dogState==='approach'){
        e.x-=Math.max(0,Math.min(260,Math.max(90,(dogGap-82)*2.1)))*dt;
        if(dogGap<155){e.dogState='windup';e.dogWindup=.34;e.aim=0;notice='ОВЧАРКА ЗАМЕТИЛА ВАС · ГОТОВИТСЯ К БРОСКУ';tone(190,.09,'sawtooth',.025);}
      }else if(e.dogState==='windup'){
        e.dogWindup-=dt;e.x=Math.max(player.x+player.w+20,e.x-25*dt);e.aim=1-e.dogWindup/.34;
        if(e.dogWindup<=0){e.dogState='leap';e.dogLeap=0;tone(360,.07,'triangle',.035);}
      }else if(e.dogState==='leap'){
        e.dogLeap+=dt;const t=Math.min(1,e.dogLeap/.26),targetX=player.x+player.w-18;
        e.x+=(targetX-e.x)*Math.min(1,dt*18);e.y=(e.floorY??GROUND)-Math.sin(t*Math.PI)*43;
        if(t>=1){if(!player.onGround&&player.y<(e.floorY??GROUND)-52){e.dogState='recover';e.dogRecover=.72;e.x=player.x+player.w+28;e.y=e.floorY??GROUND;notice='ВЫ ПЕРЕПРЫГНУЛИ ОВЧАРКУ!';addParticles(e.x,e.y-28,'#c5a77b',8);}else{e.dogState='latched';e.dogLatch=2.0;e.dogBite=.12;e.biteAnim=.28;e.y=e.floorY??GROUND;e.x=targetX;notice='ОВЧАРКА ВЦЕПИЛАСЬ · F — ОТБРОСИТЬ';}}
      }else if(e.dogState==='latched'&&dogSameFloor){
        e.x=player.x+player.w-18;e.y=e.floorY??GROUND;e.dogLatch-=dt;e.dogBite-=dt;e.aim=1;
        if(e.dogBite<=0){if(damageCooldown<=0){hurt();addParticles(player.x+player.w-1,player.y-30,'#c85b48',10);tone(58,.15,'sawtooth',.06);}e.dogBite=.72;e.biteAnim=.32;} e.biteAnim=Math.max(0,(e.biteAnim||0)-dt);
        if(e.dogLatch<=0){e.dogState='recover';e.dogRecover=.48;e.x+=38;}
      }else if(e.dogState==='recover'){
        e.dogRecover-=dt;e.x+=70*dt;e.y=e.floorY??GROUND;e.aim=0;if(e.dogRecover<=0)e.dogState='approach';
      }
    }
    e.facing=(e.x+e.w*.5)>=(player.x+player.w*.5)?-1:1;
    if(e.dogState!=='leap')e.y=(e.floorY??GROUND)+Math.sin(e.runPhase)*1.1;
  }
  if(e.type===4&&e.stun<=0&&!hiddenByEnemy(e)){
    const hunterDistance=Math.abs(e.x-player.x);
    const hunterSameLevel=Math.abs((e.floorY??GROUND)-player.y)<66;
    if(hunterDistance<100&&hunterSameLevel){
      e.meleeCooldown=Math.max(0,(e.meleeCooldown||0)-dt);
      if(e.meleeWindup>0){
        e.meleeWindup-=dt;
        if(e.meleeWindup<=0){
          if(hunterDistance<100&&damageCooldown<=0){
            hurt();
            if(e.meleeVariant==='powerPunch'){
              const away=player.x+player.w*.5 >= e.x+e.w*.5 ? 1 : -1;
              player.knockbackVelocity=away*1140; player.knockbackTime=.28;
              notice='МУТАНТ-ОХОТНИК МОЩНО УДАРИЛ КУЛАКОМ · ОТБРАСЫВАНИЕ';
              addParticles(player.x+player.w*.5,player.y-42,'#a6d56d',16);
            }else notice='МУТАНТ-ОХОТНИК УДАРИЛ ВБЛИЗИ';
          }
          e.meleeCooldown=1.65; e.meleeVariant=null;
        }
      }else if(e.meleeCooldown<=0){
        e.meleeVariant=chooseHunterMeleeVariant(random);
        e.meleeWindup=e.meleeVariant==='powerPunch'?.42:.34; e.aim=0;
        notice=e.meleeVariant==='powerPunch'?'МУТАНТ-ОХОТНИК ЗАНОСИТ КУЛАК ДЛЯ МОЩНОГО УДАРА':'МУТАНТ-ОХОТНИК ЗАМЫХАЕТСЯ ДЛЯ УДАРА';
      }
    }else{e.meleeWindup=0;e.meleeVariant=null;}
  }
  if(e.type===9&&!e.dead&&e.stun<=0){
   e.leapCooldown-=dt;e.teslaCooldown-=dt;const gap=e.x-player.x,levelMatch=Math.abs((e.floorY??GROUND)-player.y)<62;
   if(e.charging){e.chargeTimer-=dt;if(e.chargeTimer<=0){enemyBullets.push({type:'teslaPulse',x:e.x+e.w*.48,y:e.y-7,vx:0,vy:0,life:.46,maxLife:.46,age:0,hit:false,floorY:e.floorY??GROUND});e.charging=false;e.teslaCooldown=2.65;sfxTesla();addParticles(e.x+e.w*.5,e.y-8,'#7ceaff',16);}}
   else if(!e.leaping&&levelMatch&&!hiddenByEnemy(e)&&gap>56&&gap<205&&e.teslaCooldown<=0){e.charging=true;e.chargeTimer=.62;e.aim=.01;notice='ЛОПЕР ЗАРЯЖАЕТ ТЕСЛА-ДИСК';}
   if(e.charging)e.aim=Math.max(.01,1-e.chargeTimer/.62);
   if(!e.charging&&!e.leaping&&levelMatch&&!hiddenByEnemy(e)&&gap>205&&gap<390&&e.leapCooldown<=0){e.leaping=true;e.leapTime=0;e.aim=0;sfxTesla();}
   if(e.leaping){e.leapTime+=dt;const t=Math.min(1,e.leapTime/.72);e.x-=205*dt;e.y=(e.floorY??GROUND)-Math.sin(t*Math.PI)*150;if(t>=1){if(Math.abs(e.x-player.x)<112&&levelMatch&&!hiddenByEnemy(e)&&damageCooldown<=0){hurt();addParticles(player.x+20,player.y-20,'#a7f0ee',12);}else if(Math.abs(e.x-player.x)<145){meleeCooldown=Math.max(meleeCooldown,.2);}e.y=e.floorY??GROUND;e.leaping=false;e.leapCooldown=2.35;e.teslaCooldown=Math.max(e.teslaCooldown,.7);}}
  }
  if(e.buildingId){const home=buildings.find(b=>b.id===e.buildingId);if(home){const margin=34;e.x=Math.max(home.x+margin,Math.min(home.x+home.w-e.w-margin,e.x));e.floorY=home.floorYs[e.floorY<GROUND-10?1:0]??GROUND;e.y=e.floorY;}}
  if(e.x+e.w<0)e.dead=true;if(e.dead)continue;
  const localHidden=hiddenByEnemy(e);
  const targeting=getEnemyTargeting(e,pb,player,GROUND,localHidden,enemyTypes[e.type]?.range||760);
  const {playerCenterX:playerTargetX,dx,sameLevel}=targeting;
  const awareness=evaluateEnemyAwareness(e,{sameLevel,hidden:localHidden,dx,range:enemyTypes[e.type]?.range||760,playerX:playerTargetX});
  const localVisible=awareness.visible;
  advanceEnemyNavigation(e,{dt,sameLevel,visible:localVisible,playerX:playerTargetX,player,buildings});
  if(e.type===11&&e.stun<=0){
   const gap=Math.abs(dx),uberVisible=sameLevel&&!localHidden&&gap<760;if(e.lookDir==null)e.lookDir=dx>0?-1:1;e.uberKnifeCooldown=Math.max(0,(e.uberKnifeCooldown||0)-dt);
   e.runPhase=(e.runPhase||0)+dt*2.2;
   if(!e.uberRage&&e.hp<=Math.max(5,e.maxHp*.28)){e.uberRage=true;e.aim=0;e.attackPending=false;const dir=dx>0?-1:1;enemyBullets.push({type:'knife',x:e.x+(dir<0?5:e.w-5),y:e.y-108,vx:dir*15,vy:-.35,gravity:.045,r:10,life:1.8,floorY:e.floorY??GROUND});visualFx.push({kind:'uberRage',x:e.x+e.w*.5,y:e.y-80,life:.62,max:.62});sweepTone(190,54,.42,'sawtooth',.06);tone(72,.3,'square',.045);notice='UBERMUTANT ВПАЛ В ЯРОСТЬ!';}
   if(e.uberRage){e.aim=0;e.attackPending=false;const verticalBlock=covers.some(c=>c.x<Math.max(e.x,player.x)+Math.min(e.w,player.w)&&c.x+c.w>Math.min(e.x,player.x)&&c.h>42)||obstacles.some(o=>o.type!=='bypass_route'&&o.type!=='bonus_platform'&&o.x<Math.max(e.x,player.x)+Math.min(e.w,player.w)&&o.x+o.w>Math.min(e.x,player.x)&&o.h>48);if(uberVisible&&!verticalBlock&&gap>76){e.x-=Math.sign(dx)*245*dt;e.runPhase+=dt*12;e.walkBlend=1;}}
   else if(uberVisible){
    if(e.uberApproach&&gap>122){
     const blocked=segmentBlockedByWorld(e.x+e.w*.5,e.y-95,player.x+player.w*.5,player.y-45,e.floorY??GROUND);
     if(!blocked){e.x-=Math.sign(dx)*58*dt;e.walkBlend=1;e.runPhase+=dt*3.2;}
    }
    e.aim+=dt;if(e.aim>=3.5&&e.fireCooldown<=0){launchEnemyAttack(e);e.fireCooldown=2.8;e.aim=0;}
   }else e.aim=Math.max(0,e.aim-dt*.8);
   // The overhead cleaver attack has a wind-up, visible swing and a timed hit frame.
   e.uberOverheadTimer=Math.max(0,(e.uberOverheadTimer||0)-dt);
   if(!localHidden&&!player.onGround&&sameLevel&&gap<116&&e.uberKnifeCooldown<=0&&e.uberOverheadTimer<=0){
    e.uberKnifeCooldown=1.05;e.uberOverheadTimer=.46;e.uberOverheadHit=false;
    visualFx.push({kind:'uberOverheadTell',x:e.x+e.w*.5,y:e.y-180,life:.22,max:.22});
   }
   if(e.uberOverheadTimer>0&&!e.uberOverheadHit&&e.uberOverheadTimer<=.22){
    e.uberOverheadHit=true;
    visualFx.push({kind:'knifeArc',x:e.x+e.w*.5,y:e.y-174,life:.28,max:.28});
    addParticles(player.x+player.w*.5,player.y-45,'#c94a55',10);
    sweepTone(420,110,.16,'sawtooth',.04);
    if(!hiddenByEnemy(e)&&Math.abs(playerBox().x+playerBox().w*.5-(e.x+e.w*.5))<126&&damageCooldown<=0){hurt();notice='УДЕРЖИВАЙТЕСЬ: УБЕРМУТАНТ НАНЁС УДАР СВЕРХУ';}
   }
  }

  advanceEnemyBuildingNavigation(e, {dt, player, buildings,
   onDoorOpened:(room,door)=>{notice='БОЕЦ СС ОТКРЫВАЕТ ДВЕРЬ';visualFx.push({kind:'doorDust',x:room.x+door.x,y:e.floorY-28,life:.24,max:.24});},
   playDoorSound:()=>tone(180,.08,'square',.025)
  });
  if(e.buildingId){const home=buildings.find(b=>b.id===e.buildingId);if(home){const margin=34;e.x=Math.max(home.x+margin,Math.min(home.x+home.w-e.w-margin,e.x));e.floorY=home.floorYs[e.floorY<GROUND-10?1:0]??GROUND;e.y=e.floorY;}}
  const hidden=hiddenByEnemy(e),visible=e.type!==7&&e.type!==9&&e.type!==11&&sameLevel&&Math.abs(dx)>40&&Math.abs(dx)<enemyTypes[e.type].range&&!hidden;
  if(e.attackPending){e.attackTimer-=dt;if(e.attackTimer<=0){launchEnemyAttack(e);e.attackPending=false;e.fireCooldown=enemyTypes[e.type].fire;e.aim=0;}}
  else if(visible&&e.stun<=0&&!(e.type===4&&Math.abs(dx)<112)){e.aim+=dt;const aimTime=e.type===11?3.5:e.type===10?1.9:e.type===8?1.45:e.type===6?1.7:e.type===3?1.7:e.type===1?1.0:3;if(e.aim>=aimTime&&e.fireCooldown<=0){
    e.facingPlayer=true;
    if(e.type===6){e.attackPending=true;e.attackTimer=.58;e.aim=0;}
    else {launchEnemyAttack(e);e.fireCooldown=enemyTypes[e.type].fire;e.aim=0;}
  }}else if(!e.attackPending&&e.type!==11)e.aim=0;
  if(e.type===8&&sameLevel&&!hiddenByEnemy(e)&&e.alerted&&e.stun<=0&&Math.abs(dx)<86){
   e.knifeCooldown=Math.max(0,(e.knifeCooldown||0)-dt);
   if(e.knifeCooldown<=0){e.knifeWindup=(e.knifeWindup||0)+dt;e.knifeSwing=Math.min(1,e.knifeWindup/.18);if(e.knifeWindup>=.18){tone(360,.045,'sawtooth',.035);visualFx.push({kind:'knifeArc',x:e.x+e.w*.5,y:e.y-54,life:.2,max:.2});if(damageCooldown<=0&&Math.abs(dx)<72){hurt();notice='УДАР НОЖОМ БОЙЦА СС';addParticles(player.x+player.w*.5,player.y-38,'#d75b4d',8);tone(105,.08,'sawtooth',.035);}e.knifeWindup=0;e.knifeSwing=0;e.knifeCooldown=.82;}}
  }else if(e.type===8){e.knifeWindup=0;e.knifeSwing=0;}
  // Field cover is solid to enemy actors, not merely a sight/projectile blocker.
  resolveActorCoverCollision(e,covers,{groundY:GROUND,playerCenterX:pb.x+pb.w*.5,floorTolerance:58,padding:2});
  if(e.type!==7&&sameLevel&&!hiddenByEnemy(e)&&rectHit(pb,{x:e.x,y:e.y-e.h,w:e.w,h:e.h})&&damageCooldown<=0)hurt();e.fireCooldown-=dt;
 }

 game.enemies = enemies.filter(e=>!e.dead);
    game.meleeCooldown = meleeCooldown;
    game.notice = notice;
  };
  return Object.freeze({ update });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgressionSystem, DISTANCE_MILESTONES, ACHIEVEMENT_DEFINITIONS } from '../js/modules/progression/progression-system.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';
import { SNIFFER_ATTACK_WINDUP } from '../js/modules/enemies/enemy-attack-system.js';
import { classifyEnemyHit, getEnemyHitboxes } from '../js/modules/combat/combat-hitboxes.js';
import { createEnvironmentRenderer } from '../js/modules/world/environment-renderer.js';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { getObstacleDimensions, createVerticalCover } from '../js/modules/world/world-generation.js';

function memoryStorage(){
  const values=new Map();
  return {getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
}

function canvasSpy(){
  const calls=[];
  const ctx=new Proxy({}, {get(_target,key){
    if(key==='createLinearGradient'||key==='createRadialGradient')return()=>({addColorStop(){}});
    return(...args)=>calls.push([String(key),...args]);
  },set(_target,key,value){calls.push(['set',String(key),value]);return true;}});
  return {ctx,calls};
}

test('progression persists special-action achievements and distance rewards between sessions',()=>{
  const storage=memoryStorage();
  const fixedNow=()=>new Date('2026-11-23T10:00:00.000Z');
  const progression=createProgressionSystem(storage,fixedNow);
  const headshot=progression.recordAction('headshot');
  assert.equal(headshot.id,'first_headshot');
  assert.equal(progression.recordAction('headshot'),null,'one achievement should unlock only once');
  assert.deepEqual(progression.updateDistance(499),[]);
  const reached=progression.updateDistance(620);
  assert.deepEqual(reached.map(item=>item.distance),[500]);
  assert.equal(reached[0].points,150);
  assert.deepEqual(progression.updateDistance(900),[],'the same milestone is claimed once per run');
  assert.equal(progression.getProgress().furthestDistance,900);

  const nextSession=createProgressionSystem(storage,fixedNow);
  assert.equal(nextSession.getProgress().unlockedCount,2);
  assert.ok(nextSession.getAchievements().find(item=>item.id==='first_mile').unlocked);
  assert.equal(nextSession.getProgress().furthestDistance,900);
  nextSession.reset();
  const secondRun=nextSession.updateDistance(620);
  assert.equal(secondRun.length,1,'the distance reward can be earned again on a new run');
  assert.equal(secondRun[0].achievementUnlocked,false,'persistent achievements are not re-awarded');
  nextSession.clear();
  assert.equal(nextSession.getProgress().unlockedCount,0);
  assert.equal(nextSession.getProgress().furthestDistance,0);
  assert.equal(ACHIEVEMENT_DEFINITIONS.length, DISTANCE_MILESTONES.length+22);
});

test('Sniffer charges toward the player on all fours and lowers its torso through the full attack warning',()=>{
  const runtime=createEnemyAttackRuntime({hurt(){},addParticles(){},tone(){},sweepTone(){},sfxTesla(){},launchEnemyAttack(){},segmentBlockedByWorld(){return false;},playerBox(){return{x:0,y:0,w:1,h:1};},random:()=>.9});
  const player={x:100,y:590,w:42,h:80};
  const enemy={type:13,x:700,y:590,w:98,h:136,floorY:590,hp:3,stun:0,sniffCooldown:0,sniffRecover:0,sniffWindup:0,sniffPhase:0,sniffFacing:-1,snifferState:'sniff'};
  runtime.updateSniffer(enemy,{dt:.5,player,hidden:false,sameLevel:true,damageCooldown:0,state:{notice:''},visualFx:[]});
  assert.equal(enemy.snifferState,'charge');
  assert.ok(enemy.x<700,'the four-legged runner should close distance to the player');
  assert.ok(enemy.sniffPhase>0,'the gait phase advances while running');

  enemy.x=200;enemy.sniffCooldown=0;enemy.sniffRecover=0;enemy.sniffWindup=0;enemy.snifferState='stalk';
  const visualFx=[];const state={notice:''};
  runtime.updateSniffer(enemy,{dt:.01,player,hidden:false,sameLevel:true,damageCooldown:0,state,visualFx});
  assert.equal(enemy.snifferState,'windup');
  assert.equal(enemy.sniffWindup,SNIFFER_ATTACK_WINDUP.lungeClaw);
  assert.ok(visualFx.some(effect=>effect.kind==='snifferTell'));
  assert.match(state.notice,/ОПУСКАЕТ КОРПУС/);
  runtime.updateSniffer(enemy,{dt:.25,player,hidden:false,sameLevel:true,damageCooldown:0,state,visualFx});
  assert.ok(enemy.sniffCrouch>.3,'shoulders and mask visibly sink before the lunge');
  assert.ok(enemy.sniffWindup>0,'the warning remains active until its full duration expires');
});

test('turret critical zone is limited to the small sensor above the gun',()=>{
  for(const type of [5,6]){
    const enemy={type,x:100,y:590,w:type===6?120:84,h:type===6?108:90,turretAimAngle:.2,turretRecoil:.1,turretBob:1};
    const {head}=getEnemyHitboxes(enemy);
    assert.ok(head.w<=14&&head.h<=14);
    const sensor={x:head.x+2,y:head.y+2,w:4,h:4};
    assert.equal(classifyEnemyHit(sensor,enemy),'head');
    const barrel={x:enemy.x+enemy.w*.5-30,y:enemy.y-64,w:4,h:4};
    assert.equal(classifyEnemyHit(barrel,enemy),'body');
  }
});

test('ammo pickup icon is drawn as a labeled brass cartridge crate',()=>{
  const {ctx,calls}=canvasSpy();
  const game={player:{},enemies:[],covers:[],obstacles:[],pickups:[],bullets:[],enemyBullets:[],hazards:[],particles:[],muzzleFlashes:[],visualFx:[],drops:[],buildings:[],unlocked:[],weapons:[],weaponIndex:0,gameClock:0};
  const renderer=createEnvironmentRenderer({ctx,game});
  renderer.drawPickup({x:20,y:30,w:30,h:30,kind:'ammo',bob:0});
  assert.ok(calls.some(([name,text])=>name==='fillText'&&text==='AMMO'));
  assert.ok(calls.some(([name])=>name==='roundRect'));
});

test('moving upper platform caches remain attached to the lift deck',()=>{
  const state={pickups:[{platformId:'lift-1',x:100,y:450,w:30,h:30}],obstacles:[]};
  const system=createWorldSpawnSystem({getState:()=>state,random:()=>.5,rand:(a,b)=>(a+b)/2,spawnEncounter(){},spawnCover(){},spawnPickup(){},spawnBuilding(){}});
  const lift={id:'lift-1',type:'clockwork_lift',phase:0,platformY:450,platformBaseY:520,platformTravel:140,platformSpeed:1};
  system.updateObstacleAnimation(.5,[lift]);
  assert.equal(state.pickups[0].y,lift.platformY-34);
});

test('menu exposes a standalone records screen and its progression API',async()=>{
  const {readFile}=await import('node:fs/promises');
  const menu=await readFile(new URL('../js/modules/ui/menu-controller.js',import.meta.url),'utf8');
  const game=await readFile(new URL('../js/modules/ui/developer-console.js',import.meta.url),'utf8');
  assert.match(menu,/id="recordsBtn"/);
  assert.match(menu,/kind === 'records'/);
  assert.match(menu,/АРХИВ ОПЕРАТИВНИКА/);
  assert.match(menu,/archiveProgressTrack/);
  assert.match(menu,/data-achievement-filter=\"all\"/);
  assert.match(game,/WolfGame\.getAchievements/);
  assert.match(game,/WolfGame\.getProgress/);
});

test('gothic bypass route is a traversable sloped alternative to jumping onto the platform',async()=>{
  const {createBuildingUpdateSystem}=await import('../js/modules/world/building-update-system.js');
  const route={id:'test-bypass',type:'bypass_route',x:100,y:590,w:382,h:145,platformY:445,transitionRampLength:382,linkedType:'gothic_step'};
  const player={x:145,y:590,w:42,h:80,vy:0,onGround:true,floorIndex:0,stairBuildingId:null,
    climbTargetY:null,bypassRouteId:null,verticalPlatformId:null};
  const game={player,buildings:[],obstacles:[route]};
  let reachedRoute=null;
  const system=createBuildingUpdateSystem({game,ground:590,playerBox:()=>({x:player.x,y:player.y-player.h,w:player.w,h:player.h}),
    getBuildingFloorY:(ground,floor)=>ground-floor*193,updateStairTraversal(){},onPlatformLand:obstacle=>{reachedRoute=obstacle.id;}});
  system.update({dt:1/60,scroll:0,previousPlayerY:590});
  assert.ok(player.y<590,'the player should be carried upward by the ramp profile');
  assert.equal(player.onGround,true);
  assert.equal(player.bypassRouteId,'test-bypass');
  assert.equal(reachedRoute,'test-bypass');
});

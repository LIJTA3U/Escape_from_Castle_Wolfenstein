import { getBuildingFloorY } from './modules/building-geometry.js';
import { weapons as GAME_WEAPONS, enemyTypes as GAME_ENEMY_TYPES } from './modules/game-config.js';
import { createWeaponRuntime, resetWeaponRuntime } from './modules/weapon-runtime.js';
import { createSimulation } from './modules/simulation.js';
import { createWorldUpdateSystem } from './modules/world-update-system.js';
import { createEffectsUpdateSystem } from './modules/effects-update-system.js';
import { createPlayerProjectileSystem } from './modules/player-projectile-system.js';
import { createGameLifecycle } from './modules/game-lifecycle.js';
import { createWeaponAudio } from './modules/weapon-audio.js';
import { createGameState } from './modules/game-state.js';
import { createGameLoop } from './modules/game-loop.js';
import { createEnemySpawnSystem } from './modules/enemy-spawn.js';
import { createEnemyDeathSystem } from './modules/enemy-death.js';
import { createEnemyRewardSystem } from './modules/enemy-rewards.js';
import { createBuildingPopulationSystem } from './modules/building-population.js';
import { createBuildingLootSystem } from './modules/building-loot.js';
import { createEnvironmentSpawnSystem } from './modules/environment-spawn.js';
import { createWorldCollisionSystem } from './modules/world-collision.js';
import { createEnemyUpdateSystem } from './modules/enemy-update-system.js';
import { createEnemyAISystem } from './modules/enemy-ai.js';
import { createEnemyAttackRuntime } from './modules/enemy-attack-runtime.js';
import { createDogAISystem } from './modules/dog-ai.js';
import { createDogPerceptionSystem } from './modules/dog-perception.js';
import { createDogPackSystem } from './modules/dog-pack-system.js';
import { createBuildingUpdateSystem } from './modules/building-update-system.js';
import { createEnvironmentUpdateSystem } from './modules/environment-update-system.js';
import { createEnvironmentCollisionSystem } from './modules/environment-collision-system.js';
import { scanSearchlights, isPlayerHiddenFromEnemy } from './modules/enemy-perception.js';
import { createInputCommandBus } from './modules/input-command-bus.js';
import { bindKeyboardInput } from './modules/keyboard-input.js';
import { bindMouseInput } from './modules/mouse-input.js';
import { drawUberMutantSprite } from './modules/uber-mutant-renderer.js';
import { createAudioSystem } from './modules/audio-system.js';
import { sweptRect } from './modules/geometry.js';
import { getSearchlightPose, pointInSearchlight } from './modules/spotlight-system.js';
import { classifyEnemyHit } from './modules/combat-hitboxes.js';
import { advancePlayerProjectile, advanceEnemyProjectile } from './modules/projectile-system.js';
import { createPlayerProjectileImpactSystem } from './modules/player-projectile-impact.js';
import { createEnemyProjectileSystem } from './modules/enemy-projectile-system.js';
import { createPlayerUpdateSystem } from './modules/player-update-system.js';
import { createPickupSystem } from './modules/pickup-system.js';
import { createWorldSpawnSystem } from './modules/world-spawn-system.js';
import { createEnemyAttackProjectiles } from './modules/enemy-attack-system.js';
import { createBuildingBlueprint, chooseBuildingType } from './modules/building-generation.js';
import { createExplosionSystem } from './modules/explosion-system.js';
import { applyPlayerDamage } from './modules/player-damage-system.js';
import { getPeekState, getPlayerCombatBox, isCoveredFromEnemy, resolveActorCoverCollision, findPlayerCover, pointBlockedByCover, segmentBlockedByCover } from './modules/cover-system.js';
import { getObstacleDimensions, createVerticalCover } from './modules/world-generation.js';
import { createPlayerState } from './modules/player-state.js';
import { createStairTravel, advanceStairTraversal as advancePlayerStairTraversal, advanceLadderTraversal, getPlayerRenderPose } from './modules/player-controller.js';
import { getPlayerMuzzlePose, createPlayerProjectiles } from './modules/player-combat.js';
import { buildHudSnapshot, renderHudSnapshot } from './modules/hud-system.js';
import { bindTouchInput } from './modules/touch-input.js';
import { createWorldRendererSystems } from './modules/world-renderer-systems.js';
import { createEnemyRenderer } from './modules/enemy-renderer.js';
import { createWeaponRenderer } from './modules/weapon-renderer.js';
import { createPlayerRenderer } from './modules/player-renderer.js';
import { createEnvironmentRenderer } from './modules/environment-renderer.js';
import { createBuildingRenderer } from './modules/building-renderer.js';
import { createEffectsRenderer } from './modules/effects-renderer.js';
import { createWorldRenderer } from './modules/world-renderer.js';
import { createRandomSystem, createRunSeedManager } from './modules/random-system.js';
import {
  canRailPenetrateWorldImpact, filterRailHitsBeforeImpact, getRailEnemyHits, registerRailEnemyHit,
  registerRailObstaclePenetration, RAIL_CANNON_DAMAGE
} from './modules/rail-cannon.js';
import {
  applyAmmoPickup, collectWeaponPickup, dropEmptyWeapon, findNextUnlockedWeapon
} from './modules/weapon-inventory.js';

(()=>{
'use strict';
const canvas=document.getElementById('game');let ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
const W=1280,H=720,GROUND=590,PLAYER_X=210;
const $=id=>document.getElementById(id);
function seedFromUrl(){
 try { return new URLSearchParams(window.location.search).get('seed'); }
 catch { return null; }
}
const runSeedManager = createRunSeedManager({ seed: seedFromUrl() });
let activeSeed = runSeedManager.getSeed();
const gameplayRandomSystem = createRandomSystem({seed:activeSeed});
const visualRandomSystem = gameplayRandomSystem.fork('visual-effects');
activeSeed = gameplayRandomSystem.getSeed();
const random = () => gameplayRandomSystem.next();
const rand = (min,max) => gameplayRandomSystem.range(min,max);
const visualRand = (min,max) => visualRandomSystem.range(min,max);
function resetRandomStreams(seed = activeSeed){
 activeSeed = gameplayRandomSystem.setSeed(seed);
 visualRandomSystem.setSeed(gameplayRandomSystem.fork('visual-effects').getSeed());
 return activeSeed;
}
let state='start',keys=Object.create(null),soundOn=true,audio=null;
let mouseAim=null,mouseAimActive=false,gameClock=0,hudTimer=0,nextBuildingDistance=520,buildingSerial=1;
let distance=0,score=0,worldSpeed=0,worldOffset=0,runCharge=0,spawnTimer=1.4,coverTimer=3.1,healthNext=520,flash=0,shake=0;
let enemies=[],covers=[],obstacles=[],pickups=[],bullets=[],enemyBullets=[],hazards=[],particles=[],muzzleFlashes=[],visualFx=[],drops=[],buildings=[],unlocked=[true,false,false,false,false,false,false];
let player=createPlayerState({x:PLAYER_X,y:GROUND}),weaponIndex=0,attackCooldown=0,meleeCooldown=0,damageCooldown=0,notice='',noticeTimer=0;
const PANZER_BLAST_RADIUS=146;
const initialWeaponReloads=index=>(index===1||index===6)?2:((index===4||index===5)?0:4);
const weapons=GAME_WEAPONS.map((definition,index)=>createWeaponRuntime(definition,{reloads:initialWeaponReloads(index)}));
const enemyTypes=GAME_ENEMY_TYPES;
const gameState = createGameState({
  state: { get: () => state, set: value => state = value },
  keys: { get: () => keys, set: value => keys = value },
  mouseAim: { get: () => mouseAim, set: value => mouseAim = value },
  mouseAimActive: { get: () => mouseAimActive, set: value => mouseAimActive = value },
  gameClock: { get: () => gameClock, set: value => gameClock = value },
  hudTimer: { get: () => hudTimer, set: value => hudTimer = value },
  nextBuildingDistance: { get: () => nextBuildingDistance, set: value => nextBuildingDistance = value },
  buildingSerial: { get: () => buildingSerial, set: value => buildingSerial = value },
  distance: { get: () => distance, set: value => distance = value },
  score: { get: () => score, set: value => score = value },
  worldSpeed: { get: () => worldSpeed, set: value => worldSpeed = value },
  worldOffset: { get: () => worldOffset, set: value => worldOffset = value },
  runCharge: { get: () => runCharge, set: value => runCharge = value },
  spawnTimer: { get: () => spawnTimer, set: value => spawnTimer = value },
  coverTimer: { get: () => coverTimer, set: value => coverTimer = value },
  healthNext: { get: () => healthNext, set: value => healthNext = value },
  flash: { get: () => flash, set: value => flash = value },
  shake: { get: () => shake, set: value => shake = value },
  enemies: { get: () => enemies, set: value => enemies = value },
  covers: { get: () => covers, set: value => covers = value },
  obstacles: { get: () => obstacles, set: value => obstacles = value },
  pickups: { get: () => pickups, set: value => pickups = value },
  bullets: { get: () => bullets, set: value => bullets = value },
  enemyBullets: { get: () => enemyBullets, set: value => enemyBullets = value },
  hazards: { get: () => hazards, set: value => hazards = value },
  particles: { get: () => particles, set: value => particles = value },
  muzzleFlashes: { get: () => muzzleFlashes, set: value => muzzleFlashes = value },
  visualFx: { get: () => visualFx, set: value => visualFx = value },
  drops: { get: () => drops, set: value => drops = value },
  buildings: { get: () => buildings, set: value => buildings = value },
  unlocked: { get: () => unlocked, set: value => unlocked = value },
  player: { get: () => player, set: value => player = value },
  weapons: { get: () => weapons, set: value => { if (value !== weapons) throw new TypeError("Weapon collection identity is fixed"); } },
  weaponIndex: { get: () => weaponIndex, set: value => weaponIndex = value },
  attackCooldown: { get: () => attackCooldown, set: value => attackCooldown = value },
  meleeCooldown: { get: () => meleeCooldown, set: value => meleeCooldown = value },
  damageCooldown: { get: () => damageCooldown, set: value => damageCooldown = value },
  notice: { get: () => notice, set: value => { notice = value; noticeTimer = value ? 3.5 : 0; } },
});

function reset(){dogPerceptionSystem?.clear?.();resetRandomStreams(runSeedManager.beginRun());player=createPlayerState({x:PLAYER_X,y:GROUND});distance=0;score=0;worldSpeed=0;worldOffset=0;runCharge=0;spawnTimer=1.2;coverTimer=2.5;healthNext=520;nextBuildingDistance=520;buildingSerial=1;flash=0;shake=0;enemies=[];covers=[];obstacles=[];pickups=[];bullets=[];enemyBullets=[];hazards=[];particles=[];muzzleFlashes=[];visualFx=[];drops=[];buildings=[];unlocked=[true,false,false,false,false,false,false];weaponIndex=0;mouseAim=null;mouseAimActive=false;Object.keys(keys).forEach(key=>delete keys[key]);inputCommands?.releaseAll?.();weapons.forEach((weapon,index)=>resetWeaponRuntime(weapon,GAME_WEAPONS[index],{reloads:initialWeaponReloads(index)}));attackCooldown=meleeCooldown=damageCooldown=0;gameClock=0;hudTimer=0;notice='';noticeTimer=0;updateHud()}
const audioSystem=createAudioSystem(()=>soundOn);
function ensureAudio(){audio=audioSystem.ensure()}
function tone(freq=220,duration=.08,type='square',vol=.035){audioSystem.tone(freq,duration,type==='metal'?'square':type,vol)}
function sweepTone(from,to,duration,type='sawtooth',vol=.025,delay=0){audioSystem.sweep(from,to,duration,type,vol,delay)}
const weaponAudio=createWeaponAudio({tone,sweep:sweepTone});
function sfxRailCannon(){weaponAudio.railCannonShot()}
function sfxShot(kind=0){sweepTone(kind===2?105:kind===3?185:145,kind===2?42:65,.075,'sawtooth',.035);sweepTone(900,180,.045,'triangle',.014,.006)}
function sfxTesla(){for(let i=0;i<4;i++){sweepTone(120+visualRand(0,90),520+visualRand(0,320),.09,'sawtooth',.018,i*.065);sweepTone(1500,420,.045,'square',.009,i*.065)}}
function sfxGeist(){sweepTone(900,180,.24,'sine',.025);sweepTone(220,880,.18,'triangle',.017,.06);sweepTone(1700,620,.12,'sine',.009,.12)}
function sfxGold(){sweepTone(620,980,.16,'sine',.025);sweepTone(880,1320,.19,'triangle',.018,.11);sweepTone(1320,1760,.22,'sine',.012,.22)}
function sfxDoor(){tone(92,.16,'square',.045);sweepTone(180,72,.24,'sawtooth',.025,.04);tone(420,.045,'square',.018)}
function sfxHeadshot(){sweepTone(980,260,.11,'triangle',.04);tone(1450,.045,'sine',.018,.025)}
function sfxLauncher() {
    sweepTone(125, 48, 0.28, 'sawtooth', 0.065);
    sweepTone(480, 105, 0.20, 'square', 0.025, 0.035);
    sweepTone(75, 32, 0.38, 'triangle', 0.055, 0.025);
    sweepTone(1100, 220, 0.15, 'sawtooth', 0.018, 0.04);
}

function rectHit(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function playerBox(){return getPlayerCombatBox(player,player.peekState||{active:false,offsetX:0})}
function playerRenderX(){return getPlayerRenderPose(player,GROUND).x}
function addParticles(x,y,color,n=8){const cap=180;if(particles.length>cap)particles.splice(0,particles.length-cap);for(let i=0;i<Math.min(n,cap-particles.length);i++)particles.push({x,y,vx:visualRand(-3,3),vy:visualRand(-4,1),life:visualRand(.25,.65),max:.65,color,size:visualRand(2,5)})}

const enemySpawnSystem = createEnemySpawnSystem({game:gameState, enemyTypes, width:W, ground:GROUND, random, rand});
const chooseEnemyType = enemySpawnSystem.chooseEnemyType;
const spawnEnemy = enemySpawnSystem.spawnEnemy;
const enemyRewardSystem = createEnemyRewardSystem({game:gameState, enemyTypes, rand, random, addParticles,
 playGoldSound:sfxGold, playUberDeathSound:()=>sweepTone(240,42,.65,'sawtooth',.07)});
const enemyDeathSystem = createEnemyDeathSystem({awardDeathRewards:enemyRewardSystem.awardDeathRewards});
const killEnemy = enemyDeathSystem.killEnemy;
const damageEnemy = enemyDeathSystem.damageEnemy;
const buildingPopulation = createBuildingPopulationSystem({game:gameState,width:W,ground:GROUND,random,rand,
 createBuildingBlueprint,chooseBuildingType,spawnEnemy});
const spawnBuilding = buildingPopulation.spawnBuilding;
const buildingLoot = createBuildingLootSystem({game:gameState,ground:GROUND,random,sfxDoor,addParticles,onNoise:event=>dogPerceptionSystem?.emitNoise(event)});
const interactDoor = buildingLoot.interactDoor;
// Browser-console developer API. Stable names and numeric IDs are documented in README.md.
window.WolfGame=window.WolfGame||{};
const DEBUG_ENEMY_NAMES={wehrmacht:0,infantry:0,assault:1,scout:2,grenadier:3,hunter:4,robot:5,heavyrobot:6,dog:7,ss:8,looper:9,geist:10,uber:11,ubermutant:11};
const DEBUG_WEAPON_NAMES={pistol:0,luger:0,mp40:1,machinegun:1,shotgun:2,rifle:3,panzerfaust:4,rail:5,railcannon:5,tesla:6};
const DEBUG_BUILDING_NAMES={barracks:0,factory:1,industrial:1,industrial_block:1,checkpoint:2,fieldpost:2,field_post:2,chapel:3,gothic:3,gothic_chapel:3,crypt:4,command:4,command_crypt:4};
window.WolfGame.spawnEnemy=function(kind='wehrmacht',xOffset=90,options={}){
 options=options||{};const key=String(kind).toLowerCase().replace(/[ _-]/g,'');const type=typeof kind==='number'?kind:(DEBUG_ENEMY_NAMES[key]??-1);
 if(!Number.isInteger(type)||type<0||type>=enemyTypes.length)throw new Error('Unknown enemy type: '+kind);
 if(typeof xOffset==='object'&&xOffset!==null){options=xOffset;xOffset=Number.isFinite(options.xOffset)?options.xOffset:90;}
 if(!Number.isFinite(xOffset))throw new TypeError('enemy spawn offset must be finite');
 const e=spawnEnemy(xOffset,type,options);if(e&&options.alerted!==false){e.alerted=true;e.facingPlayer=true;if(type===7){e.dogAlerted=true;e.dogState='approach';e.dogLastSeenX=player.x+player.w*.5;e.dogSearchTimer=5.5;}}
 return e;
};
window.WolfGame.spawnWeapon=function(kind='shotgun',xOffset=95){if(!Number.isFinite(xOffset))throw new TypeError('weapon spawn offset must be finite');const key=String(kind).toLowerCase().replace(/[ _-]/g,'');const index=typeof kind==='number'?kind:(DEBUG_WEAPON_NAMES[key]??weapons.findIndex(w=>w.name.toLowerCase().replace(/[ _-]/g,'').includes(key)));if(!Number.isInteger(index)||index<0||index>=weapons.length)throw new Error('Unknown weapon: '+kind);const item={x:W+xOffset,y:GROUND-75,w:30,h:30,kind:'weapon',weapon:index,bob:0};pickups.push(item);return item;};
window.WolfGame.spawnPickup=function(kind='health',xOffset=90,options={}){options=options||{};if(!Number.isFinite(xOffset))throw new TypeError('pickup spawn offset must be finite');const allowed=new Set(['health','ammo','armor','grenade','gold','gold_idol','gold_watch']);if(!allowed.has(String(kind)))throw new Error('Unknown pickup: '+kind);const floor=options.floor===1?getBuildingFloorY(GROUND,1):GROUND;const item={x:W+xOffset,y:floor-(Number.isFinite(options.height)?options.height:64),w:30,h:30,kind,value:options.value,bob:0};pickups.push(item);return item;};
window.WolfGame.spawnBuilding=function(kind=null,xOffset=220){const key=String(kind??'').toLowerCase().replace(/[ -]/g,'_');const type=kind==null?null:(typeof kind==='number'?kind:(DEBUG_BUILDING_NAMES[key]??-1));if(type!==null&&(!Number.isInteger(type)||type<0||type>4))throw new Error('Unknown building type: '+kind);return buildingPopulation.spawnBuilding(type,xOffset);};
window.WolfGame.setSeed=function(seed){activeSeed=runSeedManager.pin(seed);resetRandomStreams(activeSeed);startGame();return activeSeed;};
window.WolfGame.getSeed=()=>activeSeed;
window.WolfGame.getRandomState=()=>gameplayRandomSystem.getState();
window.WolfGame.list=function(){return {enemies:enemyTypes.map((e,i)=>({id:i,name:e.name||e.kind})),weapons:weapons.map((w,i)=>({id:i,name:w.name})),buildings:['barracks','factory','checkpoint','gothic_chapel','command_crypt'],pickups:['health','ammo','armor','grenade','gold','gold_idol','gold_watch']};};
window.WolfGame.help=()=>({spawnEnemy:"WolfGame.spawnEnemy('dog', 90) or WolfGame.spawnEnemy(7, 90, {alerted:false})",spawnWeapon:"WolfGame.spawnWeapon('tesla', 95)",spawnPickup:"WolfGame.spawnPickup('health', 90)",spawnBuilding:"WolfGame.spawnBuilding('gothic_chapel', 220)",seed:"WolfGame.setSeed(12345); WolfGame.getSeed()",list:"WolfGame.list()"});

function tryClimb(){
 if(player.climbTargetY!==null||player.stairBuildingId)return;
 const px=player.x+player.w*.5;
 const b=buildings.find(v=>{if(v.singleStorey)return false;const local=px-v.x;return v.x<px+110&&v.x+v.w>px-110&&((local>=v.stairStart-62&&local<=v.stairEnd+62)||Math.abs(local-v.ladderOffset)<38)});
 if(!b){notice='ПОДОЙДИ К ЛЕСТНИЦЕ ИЛИ СТУПЕНЯМ';noticeTimer=3.5;return;}
 const local=px-b.x;
 if(local>=b.stairStart-62&&local<=b.stairEnd+62){
   const center=Math.max(b.stairStart+4,Math.min(b.stairEnd-4,local));
   player.x=center-player.w*.5;
   player.stairBuildingId=b.id;
   player.stairTravel=createStairTravel(player,b,GROUND,1.05);
   player.stairProgress=0;
   player.onGround=true;player.vy=0;worldSpeed=0;
   notice=player.floorIndex===1?'СПУСК ПО СТУПЕНЯМ':'ПОДЪЁМ ПО СТУПЕНЯМ';noticeTimer=3.5;return;
  }
 const onUpper=player.floorIndex===1||player.y<GROUND-60||Math.abs(player.y-b.floorYs[1])<48;const target=onUpper?GROUND:b.floorYs[1];player.x=b.x+b.ladderOffset-player.w*.5;player.climbTargetY=target;player.climbStartY=player.y;player.onGround=false;player.vy=0;player.climbBuildingId=b.id;notice=onUpper?'СПУСК ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ':'ПОДЪЁМ ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ';noticeTimer=3.5;
}
function tryDescend(){
 if(player.stairBuildingId){notice='ВЫ УЖЕ НА ЛЕСТНИЦЕ';noticeTimer=3.5;return;}
 if(player.climbTargetY!==null){notice='ЗАВЕРШИТЕ ТЕКУЩИЙ ПЕРЕХОД';noticeTimer=3.5;return;}
 const b=buildings.find(b=>!b.singleStorey&&player.floorIndex===1&&Math.abs(player.y-b.floorYs[1])<45);
 if(!b){notice='НЕТ ДОСТУПНОЙ ЛЕСТНИЦЫ';noticeTimer=3.5;return;}
 // Start at the upper end and let the same explicit traversal state drive Z and W transitions.
 player.x=b.x+b.stairEnd-player.w*.5;
 player.stairBuildingId=b.id;
 player.stairTravel=createStairTravel(player,b,GROUND,1.05);
 player.stairProgress=0;
 player.floorIndex=1;player.onGround=true;player.vy=0;player.climbTargetY=null;
 worldSpeed=0;
 notice='СПУСК ПО СТУПЕНЯМ';noticeTimer=3.5;
}
function updateStairTraversal(dt=0){
 if(!player.stairBuildingId)return;
 const b=buildings.find(v=>v.id===player.stairBuildingId);
 const result=advancePlayerStairTraversal(player,b,dt,GROUND);
 if(result.completed)notice=player.floorIndex?'ВЫ ПОДНЯЛИСЬ НА ВТОРОЙ ЭТАЖ':'СПУСК ЗАВЕРШЁН';noticeTimer=3.5;
}

const buildingUpdateSystem = createBuildingUpdateSystem({
 game: gameState, ground: GROUND, playerBox, getBuildingFloorY, updateStairTraversal, addParticles
});

const environmentSpawnSystem = createEnvironmentSpawnSystem({ game: gameState, width: W, ground: GROUND, random, rand,
 getObstacleDimensions, createVerticalCover, spawnEnemy, chooseEnemyType });
const { spawnAreaClear, spawnCover, spawnObstacle, spawnEncounter, spawnPickup } = environmentSpawnSystem;

const worldCollisionSystem = createWorldCollisionSystem({ game: gameState, ground: GROUND,
 pointBlockedByCover: (x, y, covers, options) => pointBlockedByCover(x, y, covers, options) });
const { pointBlockedByClosedDoor, segmentBlockedByClosedDoor, pointBlockedByBuildingGeometry,
 traceWorldImpact, segmentBlockedByWorld } = worldCollisionSystem;
const explosionSystem = createExplosionSystem({ getEnemies: () => enemies, damageEnemy, addParticles });
const applyBlast = explosionSystem.applyBlast;

const enemyProjectileSystem = createEnemyProjectileSystem({
 game: gameState, ground: GROUND, width: W, height: H, getPlayerBox: playerBox,
 getPlayerFloor: () => player.climbTargetY !== null || player.stairBuildingId ? player.y
   : player.floorIndex === 1 ? getBuildingFloorY(GROUND, 1) : GROUND,
 rectHit, advanceProjectile: advanceEnemyProjectile, segmentBlockedByWorld, segmentBlockedByCover,
 segmentBlockedByClosedDoor, hurt, addParticles, tone, applyBlast, visualRandom: visualRand,
 onExplosion:event=>dogPerceptionSystem?.emitNoise(event)
});

function sfxPanzerLoad(){sweepTone(420,185,.19,'metal',.028);tone(680,.035,'square',.012,.06);}
function sfxRocketFlight(){sweepTone(260,105,.32,'sawtooth',.019);sweepTone(720,330,.24,'triangle',.009,.04);}
function sfxRocketImpact(){sweepTone(380,74,.12,'triangle',.038);tone(58,.15,'square',.026);}
function sfxExplosion(){sweepTone(92,28,.46,'sawtooth',.075);sweepTone(420,58,.32,'triangle',.035,.018);tone(48,.38,'square',.05);}
function detonatePanzerRocket(rocket){
 if(!rocket||rocket.exploded)return false;
 rocket.exploded=true;rocket.life=0;sfxRocketImpact();
 const x=rocket.x,y=rocket.y,floorY=rocket.floorY??GROUND;dogPerceptionSystem?.emitNoise({x,y,floorY,radius:1250,kind:'explosion',life:3.2});
 visualFx.push(
  {kind:'blast',x,y,life:.66,max:.66,radius:PANZER_BLAST_RADIUS},
  {kind:'rocketFireball',x,y,life:.34,max:.34,radius:54},
  {kind:'rocketSmoke',x:x-5,y:y+4,vx:-.65,vy:-.35,life:.82,max:.82,radius:24},
  {kind:'rocketSmoke',x:x+8,y:y-8,vx:.22,vy:-.5,life:.7,max:.7,radius:18}
 );
 addParticles(x,y,'#ffb15c',34);addParticles(x,y,'#ff5b32',22);addParticles(x,y,'#c9c5b9',28);addParticles(x,y,'#fff0b5',12);
 shake=Math.max(shake,7);flash=Math.max(flash,.085);sfxExplosion();
 applyBlast({x,y},{radius:PANZER_BLAST_RADIUS,floorY,maxFloorDelta:68,maxDamage:99,minDamage:1,
  damageType:'explosion',particleColor:'#e7a75d',particleCount:8,
  isBlocked:(ax,ay,bx,by)=>segmentBlockedByWorld(ax,ay,bx,by,floorY),
  onTarget:({enemy})=>{enemy.hit=.2;enemy.stun=Math.max(enemy.stun,1.05);}
 });
 return true;
}
const playerProjectileImpactSystem = createPlayerProjectileImpactSystem({
 game: gameState, ground: GROUND, detonatePanzerRocket, detonateBarrel, addParticles, tone
});
const resolvePlayerProjectileImpact = playerProjectileImpactSystem.resolveWorldImpact;
const playerProjectileSystem = createPlayerProjectileSystem({
 game: gameState, ground: GROUND, width: W, height: H,
 advanceProjectile: advancePlayerProjectile, sweptRect, traceWorldImpact,
 resolveWorldImpact: resolvePlayerProjectileImpact, getRailEnemyHits, classifyEnemyHit,
 damageEnemy, detonatePanzerRocket, canRailPenetrateWorldImpact,
 registerRailObstaclePenetration, filterRailHitsBeforeImpact, registerRailEnemyHit,
 railDamage: RAIL_CANNON_DAMAGE, addParticles, visualRandom: visualRand,
 onHeadshot: () => sfxHeadshot()
});
const effectsUpdateSystem = createEffectsUpdateSystem({ game: gameState });
const resolveEnemyHidden = (enemy, pb) => isPlayerHiddenFromEnemy({
 player,covers,enemy,playerBox:pb,peekActive:!!player.peekState?.active,
 isCovered:(sourcePlayer,sourceCovers,enemyX,options)=>isCoveredFromEnemy(sourcePlayer,sourceCovers,enemyX,options),
 isDoorBlocked:segmentBlockedByClosedDoor,
 // Attack dogs need a genuine line of sight; walls, doors and all solid cover block detection.
 isWorldBlocked:enemy.type===7?segmentBlockedByWorld:null
});
const enemyAISystem = createEnemyAISystem({ enemyTypes, ground: GROUND, hiddenBy: resolveEnemyHidden });
const enemyAttackRuntime = createEnemyAttackRuntime({
 hurt,addParticles,tone,sweepTone,sfxTesla,launchEnemyAttack,segmentBlockedByWorld,playerBox,random
});
const dogAISystem = createDogAISystem({ random });
const dogPerceptionSystem = createDogPerceptionSystem();
const dogPackSystem = createDogPackSystem();
const enemyUpdateSystem = createEnemyUpdateSystem({
 game:gameState,enemyTypes,aiSystem:enemyAISystem,attackRuntime:enemyAttackRuntime,dogAISystem,dogPerceptionSystem,dogPackSystem,isWorldBlocked:(ax,ay,bx,by,floor)=>segmentBlockedByWorld(ax,ay,bx,by,floor),
 ground:GROUND,playerBox,hiddenBy:resolveEnemyHidden,
 hurt,addParticles,sfxGeist,tone,resolveActorCoverCollision,rectHit
});
const playerUpdateSystem = createPlayerUpdateSystem({
  game: gameState,
  keys,
  ground: GROUND,
  tryClimb,
  advanceLadderTraversal,
  tone,
  onReloadComplete: () => tone(470,.1,'triangle',.035)
});
const pickupSystem = createPickupSystem({
  game: gameState, rectHit, applyAmmoPickup, collectWeaponPickup,
  playGoldSound: sfxGold, addParticles, tone
});
// Pass the live validated state view directly. A hand-built object with both
// shorthand values and same-named setters shadows its values with setter-only
// properties, making the timers undefined and silently disabling all spawning.
const worldSpawnSystem = createWorldSpawnSystem({
  getState: () => gameState,
  random, rand, spawnEncounter, spawnCover, spawnPickup, spawnBuilding
});
const environmentUpdateSystem = createEnvironmentUpdateSystem({
 game: gameState, worldSpawnSystem, scanSearchlights, ground: GROUND, width: W,
 getPlayerTarget:()=>({x:playerRenderX()+player.w*.5,y:player.y-45}),
 getSearchlightPose, pointInSearchlight,
 isWorldBlocked:(x1,y1,x2,y2,floorY,obstacle)=>segmentBlockedByWorld(x1,y1,x2,y2,floorY,obstacle)
});
function updatePlayerMotion(frame){playerUpdateSystem.updateMotion(frame)}

function updateBuildings(frame){buildingUpdateSystem.update(frame)}

function updatePlayerActions({dt}){playerUpdateSystem.updateActionTimers(dt,{fireHeld:!!keys.fire,fire:shoot})}

function updateSpawning({dt}){worldSpawnSystem.updateSpawning(dt)}

function updateEnvironment(frame){environmentUpdateSystem.update(frame)}

function updateEnemies(frame){
 player.peekState=getPeekState(player,covers,!!keys.peek);
 const pb=playerBox();frame.playerBox=pb;
 // Cover checks: cover must stand between player and threat. The overlap at player position makes full concealment.
 const hiddenBy=(enemy)=>isCoveredFromEnemy(player,covers,enemy.x+enemy.w*.5,{peeking:!!player.peekState?.active})||segmentBlockedByClosedDoor(enemy.x+enemy.w*.5,enemy.y-enemy.h*.55,pb.x+pb.w*.5,player.y-(player.crouch?34:54),enemy.floorY??GROUND);
 enemyUpdateSystem.update({dt:frame.dt,scroll:frame.scroll,pb});
}

const environmentCollisionSystem = createEnvironmentCollisionSystem({
 game:gameState,ground:GROUND,rectHit,hurt,detonateBarrel,addParticles,tone
});
function resolveEnvironmentCollisions(frame){environmentCollisionSystem.update({playerBox:frame.playerBox||playerBox()})}

function updatePickups({dt,playerBox:pb}){pickupSystem.update({dt,playerBox:pb});}
function updatePlayerProjectiles({dt}){playerProjectileSystem.update(dt);}
function updateEnemyProjectiles({dt,playerBox:pb}){enemyProjectileSystem.update(dt,pb);}
function updateEffects({dt}){effectsUpdateSystem.update(dt);}
function updateHudPhase({dt}){hudTimer-=dt;if(hudTimer<=0){updateHud();hudTimer=.08;}if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0){notice='';noticeTimer=0;updateHud();}}}

const worldUpdateSystem = createWorldUpdateSystem({systems:{
 playerMotion:updatePlayerMotion,
 buildings:updateBuildings,
 playerActions:updatePlayerActions,
 spawning:updateSpawning,
 environment:updateEnvironment,
 enemies:updateEnemies,
 environmentCollision:resolveEnvironmentCollisions,
 pickups:updatePickups,
 playerProjectiles:updatePlayerProjectiles,
 enemyProjectiles:updateEnemyProjectiles,
 effects:updateEffects,
 hud:updateHudPhase
}});
function updateWorld(dt){worldUpdateSystem.update(dt)}

function launchEnemyAttack(e){
 const targetBox=playerBox();const attack=createEnemyAttackProjectiles(e,targetBox.x+targetBox.w*.5,GROUND,rand);
 const dir=attack.dir;e.lookDir=dir;enemyBullets.push(...attack.projectiles);
 if(e.type===11){e.uberBurstCount=(e.uberBurstCount||0)+1;if(e.uberBurstCount>=2)e.uberApproach=true;sweepTone(145,62,.25,'sawtooth',.055);sweepTone(680,190,.16,'square',.018,.04);addParticles(dir<0?e.x-4:e.x+e.w+4,e.y-98,'#ffd66c',12);
 }else if(e.type===3){const mx=dir<0?e.x-40:e.x+e.w+20;addParticles(mx,e.y-50,'#e4b36c',7);sfxLauncher();
 }else if(e.type===4)tone(205,.1,'sawtooth',.025);
 else if(e.type===5)tone(165,.12,'square',.03);
 else if(e.type===6){addParticles(e.x-8,e.y-62,'#75d9ff',10);tone(85,.22,'sawtooth',.045);
 }else if(e.type===10){e.diving=true;e.diveTime=0;e.diveHit=false;e.aim=0;e.diveCooldown=2.7;sfxGeist();addParticles(e.x+28,e.y-42,'#91f4ee',9);
 }else if(e.type===8)tone(130,.08,'square',.028);
 else if(e.type===1)tone(155,.09,'square',.026);
 else if(e.type===2)tone(235,.1,'triangle',.03);
 else tone(105,.13,'sawtooth',.025);
}
function detonateBarrel(o){
 if(o.dead||o.type!=='barrel')return;
 o.dead=true;
 const cx=o.x+o.w/2,cy=GROUND-25,r=150;
 addParticles(cx,cy,'#ff5b32',30);addParticles(cx,cy,'#e8b56b',20);
 visualFx.push({kind:'blast',x:cx,y:cy,life:.55,max:.55,radius:r});
 shake=Math.max(shake,6);flash=Math.max(flash,.08);tone(58,.28,'sawtooth',.065);
 applyBlast({x:cx,y:cy},{radius:r,floorY:GROUND,maxFloorDelta:60,maxDamage:4,minDamage:1,
  damageType:'barrel',particleCount:0,
  damageForTarget:hit=>Math.max(1,Math.ceil(4*hit.falloff)),
  onTarget:({enemy})=>{enemy.stun=Math.max(enemy.stun,1.1);enemy.hit=.18;}
 });
 for(const other of obstacles){
  if(other!==o&&other.type==='barrel'&&!other.dead&&Math.abs(other.x+other.w/2-cx)<r*.72)detonateBarrel(other);
 }
 if(Math.abs(player.x+player.w/2-cx)<r&&Math.abs(player.y-cy)<95)hurt();
}
function hurt(){
  const result=applyPlayerDamage(player,{cooldown:damageCooldown,cooldownDuration:1.1,invulnerabilityDuration:1.2,armorDamage:25});
  if(!result.applied)return;
  damageCooldown=result.cooldown;
  if(result.armorAbsorbed)notice='БРОНЯ ПОГЛОТИЛА УРОН';noticeTimer=3.5;
  flash=.24;shake=8;
  if(navigator.vibrate)navigator.vibrate(18);
  tone(78,.25,'sawtooth',.08);
  addParticles(player.x+20,player.y-45,'#e36f65',12);
  if(result.defeated){gameLifecycle.gameOver();showOverlay('gameover')}
}
function getAimAngle(){
 if(keys.aimUp)return -Math.PI/2;
 if(keys.aimDown)return Math.PI/2;
 if(keys.aimUpDiag)return player.facing===-1?-3*Math.PI/4:-Math.PI/4;
 if(keys.aimDownDiag)return player.facing===-1?3*Math.PI/4:Math.PI/4;
 if(mouseAimActive&&mouseAim){
  const aimPose=getPlayerMuzzlePose(player,0,weaponIndex),ox=aimPose.pivotX,oy=aimPose.pivotY,dx=mouseAim.x-ox,dy=mouseAim.y-oy;
  if(Math.hypot(dx,dy)>18)return Math.atan2(dy,dx);
 }
 return player.facing===-1?Math.PI:0;
}
function makeTeslaArc(x1,y1,x2,y2){const points=[{x:x1,y:y1}],segments=7;for(let i=1;i<segments;i++){const t=i/segments;points.push({x:x1+(x2-x1)*t+visualRand(-13,13),y:y1+(y2-y1)*t+visualRand(-17,17)});}points.push({x:x2,y:y2});visualFx.push({kind:'teslaArc',points,life:.17,max:.17});}
function fireTesla(originX,originY,angle){
 const floor=player.floorIndex===1?getBuildingFloorY(GROUND,1):GROUND;
 const candidates=enemies.filter(e=>!e.dead&&Math.abs((e.floorY??GROUND)-floor)<65).map(e=>{const tx=e.x+e.w*.5,ty=e.y-e.h*.53,dx=tx-originX,dy=ty-originY,dist=Math.hypot(dx,dy),a=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(a-angle),Math.cos(a-angle)),projection=dx*Math.cos(angle)+dy*Math.sin(angle),perp=Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle));return{e,tx,ty,dist,projection,perp,diff};}).filter(v=>v.dist<370&&v.projection>10&&Math.abs(v.diff)<.62&&v.perp<72&&!segmentBlockedByWorld(originX,originY,v.tx,v.ty,floor)).sort((a,b)=>a.projection-b.projection);
 const chain=[];if(candidates.length)chain.push(candidates[0]);while(chain.length<3&&chain.length<candidates.length){const lastTarget=chain[chain.length-1];const next=candidates.find(v=>!chain.some(c=>c.e===v.e)&&Math.hypot(v.tx-lastTarget.tx,v.ty-lastTarget.ty)<156&&!segmentBlockedByWorld(lastTarget.tx,lastTarget.ty,v.tx,v.ty,floor));if(!next)break;chain.push(next);}
 let from={x:originX,y:originY};if(!chain.length){const end={x:originX+Math.cos(angle)*230,y:originY+Math.sin(angle)*230};makeTeslaArc(from.x,from.y,end.x,end.y);addParticles(originX,originY,'#8deeff',5);}
 chain.forEach((t,i)=>{makeTeslaArc(from.x,from.y,t.tx,t.ty);const e=t.e;damageEnemy(e,i===0?weapons[6].damage:1.1,'tesla');e.hit=.14;e.stun=Math.max(e.stun,e.type===7?1.35: .85-i*.08);addParticles(t.tx,t.ty,'#8deeff',7);from={x:t.tx,y:t.ty};});
 if(chain.length){addParticles(originX,originY,'#a4f7ff',7);sfxTesla();}else tone(310,.045,'sine',.012);
}
function shoot(){
 if(state==='start'){startGame();return}if(state!=='playing'||attackCooldown>0||player.reloadTimer>0||(weaponIndex===4&&player.panzerLoadTimer>0))return;
 const w=weapons[weaponIndex];if(w.ammo<=0){if(weaponIndex!==4&&weaponIndex!==5)reload();else melee();return}
 w.ammo--;attackCooldown=w.rate;if(weaponIndex===4){sfxLauncher();sfxRocketFlight();}
  else if(weaponIndex===5)sfxRailCannon();
  else sfxShot(weaponIndex);
 // Nearby Wehrmacht and SS react to gunfire even when the muzzle flash is above their floor.
 for(const foe of enemies){if(foe.dead||![0,1,2,8].includes(foe.type))continue;const floorMatch=(foe.floorY??GROUND)<GROUND-10?player.floorIndex===1:player.floorIndex===0;const d=Math.hypot((foe.x+foe.w*.5)-(player.x+player.w*.5),(foe.floorY??GROUND)-(player.y));if(floorMatch&&d<520){foe.alerted=true;foe.facingPlayer=true;foe.aim=Math.max(foe.aim||0,.35);foe.investigateX=playerBox().x+playerBox().w*.5;foe.investigateTimer=2.8;}}
 if(weaponIndex!==5)tone(weaponIndex===2?145:weaponIndex===4?65:weaponIndex===1?190:250,.055,'square',.018);
 const angle=getAimAngle(),muzzlePose=getPlayerMuzzlePose(player,angle,weaponIndex),{pivotX,pivotY,originX,originY}=muzzlePose;muzzleFlashes.push({x:originX,y:originY,angle,weapon:weaponIndex,life:.13,max:.13});if(weaponIndex!==4&&weaponIndex!==5&&weaponIndex!==6&&visualFx.length<90)visualFx.push({kind:'casing',x:pivotX-player.facing*3,y:pivotY+2,vx:-player.facing*visualRand(1.1,2.5),vy:-visualRand(2.5,4.1),spin:visualRand(8,15),rot:visualRand(0,6),life:.82,max:.82});
 if(weaponIndex===6){fireTesla(originX,originY,angle);}else{
  const shots=createPlayerProjectiles({weapon:w,weaponIndex,player,angle,groundY:GROUND,randomRange:rand,maxCount:90-bullets.length});
  bullets.push(...shots);
 }
 if(weaponIndex===4){addParticles(originX,originY,'#ffdb8a',8);player.panzerLoadTimer=w.ammo>0?.46:0;if(player.panzerLoadTimer>0)sfxPanzerLoad();}if(weaponIndex===5){addParticles(originX,originY,'#d8f4ff',14);visualFx.push({kind:'railBeam',x:originX,y:originY,angle,life:.18,max:.18});}if(weaponIndex===6)addParticles(originX,originY,'#8deeff',9);if(w.ammo===0&&weaponIndex!==4&&weaponIndex!==5)reload();
}
function melee(){
 if(state!=='playing'||meleeCooldown>0)return;
 meleeCooldown=.58;player.meleeAnim=.34;player.meleeCooldownAnim=.34;tone(125,.08,'square',.035);
 const reach=player.facing===1?player.x+player.w:player.x-105;
 const playerFloor=player.floorIndex===1?getBuildingFloorY(GROUND,1):GROUND;const light=obstacles.find(o=>o.type==='searchlight'&&!o.dead&&Math.abs((o.x+o.w*.5)-(player.x+player.w*.5))<112&&Math.abs((GROUND-o.h)-playerFloor)<220);if(light){light.dead=true;score+=35;notice='ПРОЖЕКТОР РАЗБИТ УДАРОМ';noticeTimer=3.5;addParticles(light.x+light.w*.5,GROUND-light.h+24,'#ffcf78',22);visualFx.push({kind:'blast',x:light.x+light.w*.5,y:GROUND-light.h+24,life:.42,max:.42,radius:54});tone(82,.18,'sawtooth',.05);sweepTone(260,65,.2,'triangle',.025);return;}let target=enemies.find(e=>!e.dead&&Math.abs((e.floorY??GROUND)-playerFloor)<55&&(player.facing===1?e.x>player.x+12&&e.x<reach+75:e.x<player.x-8&&e.x+e.w>reach-20));
 if(target){if(target.type===11){const side=Math.sign((player.x+player.w*.5)-(target.x+target.w*.5))||1,back=side!==Math.sign(target.lookDir||1);damageEnemy(target,back?2:1,'melee');target.hit=.22;target.stun=back?0:.18;notice=back?'УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН':'УДАР ПО UBERMUTANT';noticeTimer=3.5;addParticles(target.x+target.w*.5,target.y-82,back?'#ffd27a':'#b8a58a',back?12:7);if(back)visualFx.push({kind:'uberBackstab',x:target.x+target.w*.5,y:target.y-90,life:.3,max:.3});return;}if(target.type===7){const latched=target.dogState==='latched';damageEnemy(target,latched?2:1,'melee');target.stun=latched?.95:.55;target.dogState='recover';target.dogRecover=.9;target.dogLatch=0;target.dogWindup=0;target.x+=player.facing*82;target.y=target.floorY??GROUND;target.hit=.3;score+=5;notice=latched?'ОВЧАРКА ОТБРОШЕНА · ДВОЙНОЙ УРОН':'ОВЧАРКА ОТБРОШЕНА УДАРОМ';noticeTimer=3.5;addParticles(target.x+30,target.y-30,'#c5a77b',14);tone(92,.12,'sawtooth',.045);return;}if(target.type<3){killEnemy(target,'melee');}else{target.stun=1.25;target.aim=0;target.attackPending=false;target.charging=false;target.diving=false;notice=target.type===7?'ОВЧАРКА ОГЛУШЕНА · 1,25 СЕК':'ВРАГ ОГЛУШЁН · 1,25 СЕК';noticeTimer=3.5;addParticles(target.x+20,target.y-45,'#d1bd77',8)}}
}

function reload(){if(state!=='playing'||player.reloadTimer>0)return;const w=weapons[weaponIndex];if(w.ammo>=w.mag||w.reloads<=0||(weaponIndex===4||weaponIndex===5)){notice='НЕТ ПАТРОНОВ — НАЖМИ X, ЧТОБЫ ВЫБРОСИТЬ ОРУЖИЕ';noticeTimer=3.5;return}w.reloads--;player.reloadAnim=.82;player.reloadTarget=weaponIndex;player.reloadTimer=.82;tone(340,.14,'triangle',.04);notice='ПЕРЕЗАРЯДКА…';noticeTimer=3.5;}
function throwWeapon(){
 const w=weapons[weaponIndex];
 if(state!=='playing'||weaponIndex===5||!dropEmptyWeapon({weapon:w,weaponIndex,unlocked,player,allowDrop:weaponIndex!==5}))return;
 player.throwAnim=.32;const dir=player.facing||1;
 bullets.push({x:player.x+32,y:player.y-48,vx:dir*18,vy:-1.4,angle:dir===1?0:Math.PI,w:35,h:12,damage:.5,color:'#b6bfc0',life:.7,type:0,floorY:player.floorIndex===1?getBuildingFloorY(GROUND,1):GROUND,thrown:true});
 notice='ОРУЖИЕ БРОШЕНО';noticeTimer=3.5;tone(180,.12,'triangle',.05);
}
function throwGrenade(){if(state!=='playing'||player.grenades<=0)return;player.grenades--;const dir=player.facing||1,handX=dir>0?player.x+player.w+5:player.x-5,handY=player.y-(player.crouch?31:52);enemyBullets.push({type:'playergrenade',x:handX,y:handY,vx:dir*9.2,vy:-10.4,gravity:.34,r:8,life:2.15,fuse:1.72,bounces:0,floorY:player.floorIndex===1?getBuildingFloorY(GROUND,1):GROUND});notice='ГРАНАТА БРОШЕНА · ВЗРЫВ ЧЕРЕЗ 1,7 С';noticeTimer=3.5;dogPerceptionSystem?.emitNoise({x:handX,y:handY,floorY:player.floorIndex===1?getBuildingFloorY(GROUND,1):GROUND,radius:390,kind:'grenade',life:1.8});tone(160,.1,'triangle',.05);tone(95,.14,'sine',.025);}
function cycle(d){
 const next=findNextUnlockedWeapon(weaponIndex,d,unlocked);
 if(next<0){player.weaponThrown=true;notice='НЕТ ДОСТУПНОГО ОРУЖИЯ';noticeTimer=3.5;return;}
 weaponIndex=next;player.weaponThrown=false;notice=weapons[weaponIndex].name;noticeTimer=3.5;
}
function updateHud(){
 const snapshot=buildHudSnapshot({distance,score,player,weapon:weapons[weaponIndex],weaponIndex,grenadeLimit:2,worldSpeed,keys,hidden:isHidden(),notice});
 renderHudSnapshot(snapshot,document);
}
function isHidden(){const pb=playerBox(),px=pb.x+pb.w/2,py=player.y-54,pf=player.floorIndex===1?getBuildingFloorY(GROUND,1):GROUND;const cover=findPlayerCover(player,covers);const coverHidden=!!cover&&!player.peekState?.active&&(!!cover.high||(player.crouch&&(cover.bush||cover.h>=42)));return coverHidden||pointBlockedByClosedDoor(px,py,pf)}
const rendererOptions = { ctx, game: gameState, enemyTypes, width: W, height: H, ground: GROUND, playerX: PLAYER_X, rand:visualRand, getAimAngle, getSearchlightPose, isHidden, drawUberMutantSprite };
const worldRendererSystems = createWorldRendererSystems(rendererOptions);
const enemyRenderer = createEnemyRenderer(rendererOptions);
const weaponRenderer = createWeaponRenderer(rendererOptions);
const playerRenderer = createPlayerRenderer({ ...rendererOptions, weaponRenderer });
const environmentRenderer = createEnvironmentRenderer(rendererOptions);
const buildingRenderer = createBuildingRenderer(rendererOptions);
const effectsRenderer = createEffectsRenderer(rendererOptions);
const worldRenderer = createWorldRenderer({ ctx, game: gameState, world: worldRendererSystems, buildings: buildingRenderer, player: playerRenderer, weapons: weaponRenderer, enemies: enemyRenderer, environment: environmentRenderer, effects: effectsRenderer, width: W, height: H, ground: GROUND, rand:visualRand });
function draw(){ worldRenderer.render(); }

function showOverlay(kind){const el=$('overlay'),panel=$('menuPanel');el.classList.remove('hidden');panel.className='panel '+kind+'Panel';if(kind==='start'){panel.innerHTML=`<div class="menuTopline"><span>CLASSIFIED FIELD DOSSIER</span><span class="menuSerial">1944&nbsp; // &nbsp;EUROPEAN THEATRE</span></div><div class="menuHeading"><div class="menuEmblem" aria-hidden="true"><span>W</span></div><div class="menuTitleGroup"><div class="kicker">OPERATION WOLFENSTEIN&nbsp; · &nbsp;TOP SECRET</div><h1 class="logo">Escape from <span>castle</span><em>Wolfenstein</em></h1></div></div><div class="subtitle">Б.Дж. Бласковиц прорывается через сектор руин и укреплений. Поднимайся в разрушенные двухэтажные здания: внутри разные гарнизоны: казармы и промышленные корпуса с несколькими комнатами, а также одноэтажные посты максимум с тремя защитниками и как минимум одним мутантом разных типов, боеприпасы и ровно одна золотая реликвия. Tesla Gun может случайно появиться в одном из зданий. Остерегайся биомеханических Лоперов, пикирующих Geist и редкого элитного босса Ubermutant.</div><div class="menuMeta"><span>INFILTRATION</span><i></i><span>COMBAT</span><i></i><span>SURVIVAL</span></div><div class="rule"></div><div class="sectionCaption">FIELD MANUAL <span> / </span> CONTROLS</div><div class="controls"><div><span class="key">← / D</span> бежать вперёд</div><div><span class="key">→ / A</span> идти назад</div><div><span class="key">SPACE</span> прыжок</div><div><span class="key">S / ↓</span> присесть / ползти</div><div><span class="key">W</span> войти на лестницу / подняться</div><div><span class="key">Z</span> спуск по лестнице с верхнего этажа</div><div><span class="key">J / K / ЛКМ</span> огонь; мышь задаёт направление</div><div><span class="key">F / V</span> удар / оттолкнуть собаку · <span class="key">X</span> выбросить пустое оружие</div><div><span class="key">I / O / U / M</span> вверх / вниз / диагональный огонь</div><div><span class="key">СОБАКА</span> перепрыгни её SPACE или оттолкни F / V при захвате</div><div><span class="key">R</span> перезарядка · <span class="key">Q</span> смена оружия · <span class="key">E</span> дверь / сундук · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">ESC</span> пауза · <span class="key">T</span> рестарт</div></div><div class="actions"><button id="startBtn">НАЧАТЬ ПРОРЫВ</button><button class="secondary" id="soundBtn">ЗВУК: ${soundOn?'ВКЛ':'ВЫКЛ'}</button></div><div class="note">Бронежилет имеет отдельную шкалу и поглощает урон до здоровья. Лопер прыгает и выпускает круговой разряд с тесла-диска по земле. Geist пикирует и оставляет электрический след. Новые объекты: прожекторная вышка, каменная горгулья, радиомачта, разбитый полугусеничный броневик и парящие бонус-платформы. Прожектор и радиомачта всегда имеют автоматический обходной верхний трап; лестницы проходятся шаг за шагом. Tesla Gun цепляет электрической дугой до трёх целей и оглушает их. На смартфоне игра автоматически поворачивает сцену в альбомную ориентацию; полноэкранный режим не запрашивается.</div>`;bindMenu()}
 if(kind==='gameover'){panel.innerHTML=`<div class="kicker">SIGNAL LOST / RUN TERMINATED</div><h1 class="logo">MISSION <span>FAILED</span></h1><div class="subtitle">Бласковиц пал в секторе. Но маршрут бесконечен — попробуй ещё раз.</div><div class="rule"></div><div class="controls"><div><b>ДИСТАНЦИЯ</b> ${Math.floor(distance)} м</div><div><b>СЧЁТ</b> ${Math.floor(score)}</div></div><div class="actions"><button id="startBtn">ПОВТОРИТЬ ЗАБЕГ</button><button class="secondary" id="menuBtn">В МЕНЮ</button></div>`;$('startBtn').onclick=startGame;$('menuBtn').onclick=()=>{gameLifecycle.toMenu();showOverlay('start')}}
 if(kind==='paused'){panel.innerHTML=`<div class="menuTopline"><span>FIELD DOSSIER / PAUSED</span><span class="menuSerial">OPERATION WOLFENSTEIN</span></div><div class="kicker">COMBAT STATUS · ${Math.floor(distance)} M · SCORE ${Math.floor(score)}</div><h1 class="logo">ПАУ<span>ЗА</span></h1><div class="subtitle">Прорыв приостановлен. Проверь управление и выбери дальнейшее действие.</div><div class="rule"></div><div class="sectionCaption">УПРАВЛЕНИЕ <span> / </span> ОСНОВНЫЕ ДЕЙСТВИЯ</div><div class="controls"><div><span class="key">← / D</span> движение вперёд</div><div><span class="key">→ / A</span> движение назад</div><div><span class="key">SPACE</span> прыжок / перепрыгнуть собаку</div><div><span class="key">SHIFT</span> спринт</div><div><span class="key">S / ↓</span> присесть · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">J / K / ЛКМ</span> стрелять</div><div><span class="key">F / V</span> удар ближнего боя</div><div><span class="key">G</span> бросить гранату</div><div><span class="key">R</span> перезарядка</div><div><span class="key">Q</span> сменить оружие</div><div><span class="key">E</span> открыть / закрыть дверь</div><div><span class="key">X</span> выбросить пустое оружие</div></div><div class="sectionCaption" style="margin-top:18px">ЗДАНИЯ <span> / </span> ЛЕСТНИЦЫ</div><div class="controls"><div><span class="key">W</span> начать подъём по лестнице</div><div><span class="key">Z</span> быстрый спуск с верхнего этажа</div><div><span class="key">КНОПКА</span> «ЛЕСТНИЦА» — начать переход</div><div><span class="key">КНОПКА</span> «СПУСК ВНИЗ» — спуститься (вертикальный переход)</div></div><div class="sectionCaption" style="margin-top:18px">СОСТОЯНИЕ СНАРЯЖЕНИЯ</div><div class="controls"><div><b>Здоровье:</b> ${player.hp}/${player.maxHp}</div><div><b>Броня:</b> ${Math.round(player.armor)}</div><div><b>Гранаты:</b> ${player.grenades}/2</div><div><b>Оружие:</b> ${weapons[weaponIndex].name}</div></div><div class="actions"><button id="resumeBtn">ПРОДОЛЖИТЬ</button><button class="secondary" id="restartBtn">НАЧАТЬ ЗАНОВО</button><button class="secondary" id="menuBtn">ГЛАВНОЕ МЕНЮ</button><button class="secondary" id="pauseSoundBtn">ЗВУК: ${soundOn?'ВКЛ':'ВЫКЛ'}</button></div><div class="note">Совет: хедшоты наносят двойной урон. Прожекторы могут выдать твоё местоположение врагам. Ubermutant опасен на дистанции и в ближнем бою.</div>`;$('resumeBtn').onclick=()=>{gameLifecycle.resume();el.classList.add('hidden')};$('restartBtn').onclick=startGame;$('menuBtn').onclick=()=>{gameLifecycle.toMenu();showOverlay('start')};$('pauseSoundBtn').onclick=()=>{soundOn=!soundOn;$('pauseSoundBtn').textContent='ЗВУК: '+(soundOn?'ВКЛ':'ВЫКЛ')}}}
function bindMenu(){$('startBtn').onclick=startGame;$('soundBtn').onclick=()=>{soundOn=!soundOn;$('soundBtn').textContent='ЗВУК: '+(soundOn?'ВКЛ':'ВЫКЛ')}}
function startGame(){if(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches&&screen.orientation&&screen.orientation.lock){screen.orientation.lock('landscape').catch(()=>{});}gameLifecycle.startNewGame();$('overlay').classList.add('hidden');ensureAudio();draw()}
function togglePause(){if(state==='playing'){keys.fire=false;if(gameLifecycle.pause())showOverlay('paused')}else if(state==='paused'){gameLifecycle.resume();$('overlay').classList.add('hidden')}}
const inputCommands = createInputCommandBus({keys,handlers:{
 fire:shoot,melee,throwWeapon,pause:togglePause,restart:startGame,switchWeapon:cycle,
 interact:interactDoor,reload,grenade:throwGrenade,descend:tryDescend,climb:tryClimb
}});
const lifecycleCleanups = [];
const unbindKeyboardInput = bindKeyboardInput({commands:inputCommands,getState:()=>state});
const unbindMouseInput = bindMouseInput({canvas,commands:inputCommands,setAim:point=>{mouseAim=point;},
 setAimActive:active=>{mouseAimActive=active;},getState:()=>state,width:W,height:H});
lifecycleCleanups.push(unbindKeyboardInput,unbindMouseInput);
const handleWindowBlur=()=>{mouseAimActive=false;};
window.addEventListener('blur',handleWindowBlur);
lifecycleCleanups.push(()=>window.removeEventListener('blur',handleWindowBlur));
// Mobile input is owned by a separate pointer-based module; each pointer holds its own action.
const unbindTouchInput = bindTouchInput({
 actionPad:$('actionPad'),moveStick:$('touchStick'),moveKnob:$('touchKnob'),
 aimStick:$('touchAim'),aimKnob:$('touchAimKnob'),touchActions:$('touchActions'),keys,commands:inputCommands,windowRef:window,
 getAimTarget:angle=>{const pose=getPlayerMuzzlePose(player,0,weaponIndex);return{x:pose.pivotX+Math.cos(angle)*500,y:pose.pivotY+Math.sin(angle)*500};},
 setMouseAim:point=>{mouseAim=point;},setMouseAimActive:active=>{mouseAimActive=active;},
 handlers:{fire:shoot,melee,interact:interactDoor,throwWeapon,climb:tryClimb,descend:tryDescend,reload,grenade:throwGrenade,pause:togglePause}
});
lifecycleCleanups.push(unbindTouchInput);

function resize(){const shell=$('shell');const vw=window.visualViewport?.width||window.innerWidth,vh=window.visualViewport?.height||window.innerHeight;const portrait=vw<700&&vh>vw;if(portrait){shell.style.width=vh+'px';shell.style.height=vw+'px';shell.style.left='50%';shell.style.top='50%';shell.style.right='auto';shell.style.bottom='auto';shell.style.transform='translate(-50%,-50%) rotate(90deg)';}else{shell.style.width=vw+'px';shell.style.height=vh+'px';shell.style.left='0';shell.style.top='0';shell.style.right='0';shell.style.bottom='0';shell.style.transform='none';}}
const handleResize=()=>resize();
window.addEventListener('resize',handleResize,{passive:true});
window.visualViewport?.addEventListener('resize',handleResize,{passive:true});
window.addEventListener('orientationchange',handleResize,{passive:true});
lifecycleCleanups.push(()=>window.removeEventListener('resize',handleResize),
 ()=>window.visualViewport?.removeEventListener('resize',handleResize),
 ()=>window.removeEventListener('orientationchange',handleResize));
resize();
player=createPlayerState({x:PLAYER_X,y:GROUND});weapons.forEach((weapon,index)=>resetWeaponRuntime(weapon,GAME_WEAPONS[index],{reloads:initialWeaponReloads(index)}));showOverlay('start');updateHud();
const simulation=createSimulation({update:updateWorld,shouldUpdate:()=>state==='playing',maxDelta:.05});
const gameLoop = createGameLoop({update:dt=>simulation.update(dt),render:()=>draw(),shouldUpdate:()=>state==='playing',step:1/60,maxFrameDelta:.1,maxSubSteps:6});
const gameLifecycle = createGameLifecycle({getState:()=>state,setState:value=>{gameState.state=value;},resetRun:reset,loop:gameLoop});
for(const cleanup of lifecycleCleanups)gameLifecycle.addCleanup(cleanup);
window.WolfGame.dispose=()=>gameLifecycle.dispose();
gameLoop.start();
})();

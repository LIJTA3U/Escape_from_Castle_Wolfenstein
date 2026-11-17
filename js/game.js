import { weapons as GAME_WEAPONS, enemyTypes as GAME_ENEMY_TYPES } from './modules/game-config.js';
import { createWeaponRuntime, resetWeaponRuntime } from './modules/weapon-runtime.js';
import { createSimulation } from './modules/simulation.js';
import { createWeaponAudio } from './modules/weapon-audio.js';
import { createGameState } from './modules/game-state.js';
import { createGameLoop } from './modules/game-loop.js';
import { createEnemySpawnSystem } from './modules/enemy-spawn.js';
import { createEnemyDeathSystem } from './modules/enemy-death.js';
import { createBuildingPopulationSystem } from './modules/building-population.js';
import { createBuildingLootSystem } from './modules/building-loot.js';
import { createEnvironmentSpawnSystem } from './modules/environment-spawn.js';
import { createWorldCollisionSystem } from './modules/world-collision.js';
import { createEnemyUpdateSystem } from './modules/enemy-update-system.js';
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
import { createEnemyAttackProjectiles } from './modules/enemy-attack-system.js';
import { createBuildingBlueprint, chooseBuildingType } from './modules/building-generation.js';
import { collectBlastTargets } from './modules/explosion-system.js';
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
import { createRandomSystem } from './modules/random-system.js';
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
const DEFAULT_GAME_SEED = 0x5eed1234;
function seedFromUrl(){
 try { return new URLSearchParams(window.location.search).get('seed') ?? DEFAULT_GAME_SEED; }
 catch { return DEFAULT_GAME_SEED; }
}
let activeSeed = seedFromUrl();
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
let player=createPlayerState({x:PLAYER_X,y:GROUND}),weaponIndex=0,attackCooldown=0,meleeCooldown=0,damageCooldown=0,notice='';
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
  notice: { get: () => notice, set: value => notice = value },
});

function reset(){resetRandomStreams(activeSeed);player=createPlayerState({x:PLAYER_X,y:GROUND});distance=0;score=0;worldSpeed=0;worldOffset=0;runCharge=0;spawnTimer=1.2;coverTimer=2.5;healthNext=520;nextBuildingDistance=520;buildingSerial=1;flash=0;shake=0;enemies=[];covers=[];obstacles=[];pickups=[];bullets=[];enemyBullets=[];hazards=[];particles=[];muzzleFlashes=[];visualFx=[];drops=[];buildings=[];unlocked=[true,false,false,false,false,false,false];weaponIndex=0;mouseAim=null;mouseAimActive=false;Object.keys(keys).forEach(key=>delete keys[key]);inputCommands?.releaseAll?.();weapons.forEach((weapon,index)=>resetWeaponRuntime(weapon,GAME_WEAPONS[index],{reloads:initialWeaponReloads(index)}));attackCooldown=meleeCooldown=damageCooldown=0;gameClock=0;hudTimer=0;notice='';state='playing';updateHud()}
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
const enemyDeathSystem = createEnemyDeathSystem({game:gameState, enemyTypes, rand, random, addParticles,
 playGoldSound:sfxGold, playUberDeathSound:()=>sweepTone(240,42,.65,'sawtooth',.07)});
const killEnemy = enemyDeathSystem.killEnemy;
const damageEnemy = enemyDeathSystem.damageEnemy;
const buildingPopulation = createBuildingPopulationSystem({game:gameState,width:W,ground:GROUND,random,rand,
 createBuildingBlueprint,chooseBuildingType,spawnEnemy});
const spawnBuilding = buildingPopulation.spawnBuilding;
const buildingLoot = createBuildingLootSystem({game:gameState,ground:GROUND,random,sfxDoor,addParticles});
const interactDoor = buildingLoot.interactDoor;
// Browser-console debug helpers. Examples: WolfGame.spawnEnemy('ss'), WolfGame.spawnEnemy(3), WolfGame.spawnWeapon('shotgun').
window.WolfGame=window.WolfGame||{};
window.WolfGame.spawnEnemy=function(kind='wehrmacht',xOffset=90){const names={wehrmacht:0,infantry:0,assault:1,scout:2,ss:8,grenadier:3,hunter:4,robot:5,heavyRobot:6,dog:7,looper:9,geist:10,uber:11,ubermutant:11};const type=typeof kind==='number'?kind:(names[String(kind).toLowerCase()]??0);if(type<0||type>=enemyTypes.length)throw new Error('Unknown enemy type: '+kind);const e=spawnEnemy(xOffset,type);if(e){e.alerted=true;e.facingPlayer=true;}return e;};
window.WolfGame.spawnWeapon=function(kind='shotgun',xOffset=95){const names={pistol:0,luger:0,mp40:1,machinegun:1,shotgun:2,rifle:3,panzerfaust:4,rail:5,railcannon:5,tesla:6};const index=typeof kind==='number'?kind:(names[String(kind).toLowerCase()]??weapons.findIndex(w=>w.name.toLowerCase().includes(String(kind).toLowerCase())));if(index<0||index>=weapons.length)throw new Error('Unknown weapon: '+kind);const item={x:W+xOffset,y:GROUND-75,w:30,h:30,kind:'weapon',weapon:index,bob:0};pickups.push(item);return item;};
window.WolfGame.setSeed=function(seed){activeSeed=resetRandomStreams(seed);startGame();return activeSeed;};
window.WolfGame.getSeed=()=>activeSeed;
window.WolfGame.getRandomState=()=>gameplayRandomSystem.getState();
window.WolfGame.list=function(){return {enemies:enemyTypes.map((e,i)=>({id:i,name:e.name||e.kind})),weapons:weapons.map((w,i)=>({id:i,name:w.name}))};};
function tryClimb(){
 if(player.climbTargetY!==null||player.stairBuildingId)return;
 const px=player.x+player.w*.5;
 const b=buildings.find(v=>{if(v.singleStorey)return false;const local=px-v.x;return v.x<px+110&&v.x+v.w>px-110&&((local>=v.stairStart-62&&local<=v.stairEnd+62)||Math.abs(local-v.ladderOffset)<38)});
 if(!b){notice='ПОДОЙДИ К ЛЕСТНИЦЕ ИЛИ СТУПЕНЯМ';return;}
 const local=px-b.x;
 if(local>=b.stairStart-62&&local<=b.stairEnd+62){
   const center=Math.max(b.stairStart+4,Math.min(b.stairEnd-4,local));
   player.x=center-player.w*.5;
   player.stairBuildingId=b.id;
   player.stairTravel=createStairTravel(player,b,GROUND,1.05);
   player.stairProgress=0;
   player.onGround=true;player.vy=0;worldSpeed=0;
   notice=player.floorIndex===1?'СПУСК ПО СТУПЕНЯМ':'ПОДЪЁМ ПО СТУПЕНЯМ';return;
  }
 const onUpper=player.floorIndex===1||player.y<GROUND-60||Math.abs(player.y-b.floorYs[1])<48;const target=onUpper?GROUND:b.floorYs[1];player.x=b.x+b.ladderOffset-player.w*.5;player.climbTargetY=target;player.onGround=false;player.vy=0;player.climbBuildingId=b.id;notice=onUpper?'СПУСК ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ':'ПОДЪЁМ ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ';
}
function tryDescend(){
 if(player.stairBuildingId){notice='ВЫ УЖЕ НА ЛЕСТНИЦЕ';return;}
 if(player.climbTargetY!==null){notice='ЗАВЕРШИТЕ ТЕКУЩИЙ ПЕРЕХОД';return;}
 const b=buildings.find(b=>!b.singleStorey&&player.floorIndex===1&&Math.abs(player.y-b.floorYs[1])<45);
 if(!b){notice='НЕТ ДОСТУПНОЙ ЛЕСТНИЦЫ';return;}
 // Start at the upper end and let the same explicit traversal state drive Z and W transitions.
 player.x=b.x+b.stairEnd-player.w*.5;
 player.stairBuildingId=b.id;
 player.stairTravel=createStairTravel(player,b,GROUND,1.05);
 player.stairProgress=0;
 player.floorIndex=1;player.onGround=true;player.vy=0;player.climbTargetY=null;
 notice='СПУСК ПО СТУПЕНЯМ';
}
function updateStairTraversal(dt=0){
 if(!player.stairBuildingId)return;
 const b=buildings.find(v=>v.id===player.stairBuildingId);
 const result=advancePlayerStairTraversal(player,b,dt,GROUND);
 if(result.completed)notice=player.floorIndex?'ВЫ ПОДНЯЛИСЬ НА ВТОРОЙ ЭТАЖ':'СПУСК ЗАВЕРШЁН';
}

const environmentSpawnSystem = createEnvironmentSpawnSystem({ game: gameState, width: W, ground: GROUND, random, rand,
 getObstacleDimensions, createVerticalCover, spawnEnemy, chooseEnemyType });
const { spawnAreaClear, spawnCover, spawnObstacle, spawnEncounter, spawnPickup } = environmentSpawnSystem;

const worldCollisionSystem = createWorldCollisionSystem({ game: gameState, ground: GROUND,
 pointBlockedByCover: (x, y, covers, options) => pointBlockedByCover(x, y, covers, options) });
const { pointBlockedByClosedDoor, segmentBlockedByClosedDoor, pointBlockedByBuildingGeometry,
 traceWorldImpact, segmentBlockedByWorld } = worldCollisionSystem;

function sfxPanzerLoad(){sweepTone(420,185,.19,'metal',.028);tone(680,.035,'square',.012,.06);}
function sfxRocketFlight(){sweepTone(260,105,.32,'sawtooth',.019);sweepTone(720,330,.24,'triangle',.009,.04);}
function sfxRocketImpact(){sweepTone(380,74,.12,'triangle',.038);tone(58,.15,'square',.026);}
function sfxExplosion(){sweepTone(92,28,.46,'sawtooth',.075);sweepTone(420,58,.32,'triangle',.035,.018);tone(48,.38,'square',.05);}
function detonatePanzerRocket(rocket){
 if(!rocket||rocket.exploded)return false;
 rocket.exploded=true;rocket.life=0;sfxRocketImpact();
 const x=rocket.x,y=rocket.y,floorY=rocket.floorY??GROUND;
 visualFx.push(
  {kind:'blast',x,y,life:.66,max:.66,radius:PANZER_BLAST_RADIUS},
  {kind:'rocketFireball',x,y,life:.34,max:.34,radius:54},
  {kind:'rocketSmoke',x:x-5,y:y+4,vx:-.65,vy:-.35,life:.82,max:.82,radius:24},
  {kind:'rocketSmoke',x:x+8,y:y-8,vx:.22,vy:-.5,life:.7,max:.7,radius:18}
 );
 addParticles(x,y,'#ffb15c',34);addParticles(x,y,'#ff5b32',22);addParticles(x,y,'#c9c5b9',28);addParticles(x,y,'#fff0b5',12);
 shake=Math.max(shake,7);flash=Math.max(flash,.085);sfxExplosion();
 const targets=collectBlastTargets(enemies,{x,y},{radius:PANZER_BLAST_RADIUS,floorY,maxFloorDelta:68,maxDamage:99,minDamage:1,isBlocked:(ax,ay,bx,by)=>segmentBlockedByWorld(ax,ay,bx,by,floorY)});
 for(const hit of targets){const e=hit.enemy;damageEnemy(e,hit.damage,'explosion');e.hit=.2;e.stun=Math.max(e.stun,1.05);addParticles(hit.x,hit.y,'#e7a75d',8);}
 return true;
}
function resolvePlayerProjectileImpact(b,impact){
 if(!impact)return false;
 const o=impact.object;
 if(b.kind==='panzerRocket'){
  b.x=impact.x;b.y=impact.y;
  if(o?.type==='searchlight'&&!o.dead){o.hp=0;o.dead=true;score+=35;notice='ПРОЖЕКТОР УНИЧТОЖЕН';}
  if(o?.type==='barrel'&&!o.dead)o.dead=true;
  detonatePanzerRocket(b);return true;
 }
 b.life=0;
 if(o?.type==='searchlight'&&!o.dead){o.hp=(o.hp??2)-1;addParticles(impact.x,impact.y,'#ffe7a0',10);visualFx.push({kind:'searchlightSpark',x:impact.x,y:impact.y,life:.28,max:.28});if(o.hp<=0){o.dead=true;score+=35;notice='ПРОЖЕКТОР УНИЧТОЖЕН';addParticles(o.x+o.w*.5,GROUND-o.h+25,'#ffcf78',24);visualFx.push({kind:'blast',x:o.x+o.w*.5,y:GROUND-o.h+25,life:.42,max:.42,radius:58});tone(75,.2,'sawtooth',.05);}}
 else if(o?.type==='barrel'&&!o.dead)detonateBarrel(o);
 else addParticles(impact.x,impact.y,impact.kind==='cover'?'#9ba6a8':'#b3a68b',4);
 return true;
}
const enemyUpdateSystem = createEnemyUpdateSystem({game:gameState,enemyTypes,ground:GROUND,width:W,
 playerBox,hiddenBy:(enemy,pb)=>isPlayerHiddenFromEnemy({
  player,covers,enemy,playerBox:pb,peekActive:!!player.peekState?.active,
  isCovered:(sourcePlayer,sourceCovers,enemyX,options)=>isCoveredFromEnemy(sourcePlayer,sourceCovers,enemyX,options),
  isDoorBlocked:segmentBlockedByClosedDoor,
  // Attack dogs need a genuine line of sight; walls, doors and all solid cover block detection.
  isWorldBlocked:enemy.type===7?segmentBlockedByWorld:null
 }),
 hurt,addParticles,tone,sweepTone,sfxGeist,sfxTesla,launchEnemyAttack,
 segmentBlockedByWorld,resolveActorCoverCollision,rectHit});
function updateWorld(dt){gameClock+=dt;const kRun=!!keys.forward,kBack=!!keys.backward,kCrouch=!!keys.crouch,kSprint=!!keys.shift;
 // Forward sprint; the vertical controls are separate from jumping so the two-storey ruins are traversable.
 if(player.sprintCooldown>0){player.sprintCooldown=Math.max(0,player.sprintCooldown-dt);if(player.sprintCooldown===0)player.sprintEnergy=1;}if(player.exhausted>0)player.exhausted=Math.max(0,player.exhausted-dt);let sprinting=kSprint&&kRun&&!kBack&&player.sprintEnergy>0&&player.exhausted<=0;if(sprinting){player.sprintEnergy=Math.max(0,player.sprintEnergy-dt/3);if(player.sprintEnergy===0){player.exhausted=5;player.sprintCooldown=15;}}let target=0;if(player.climbTargetY!==null||player.stairBuildingId){target=0;keys.forward=keys.backward=false;}else if(kRun&&!kBack)target=kCrouch?2.5:(sprinting?28.8:player.exhausted>0?7.2:14.4);else if(kBack&&!kRun)target=kCrouch?-2.0:(kSprint?-14.4:-4.8);
 if(Math.abs(target)>=14){runCharge=Math.min(1.5,runCharge+dt)}else runCharge=Math.max(0,runCharge-dt*1.8);
 const accel=Math.abs(target)>Math.abs(worldSpeed)?24:30;worldSpeed+=(target-worldSpeed)*Math.min(1,dt*accel);if(Math.abs(worldSpeed)<.08&&!kRun&&!kBack)worldSpeed=0;player.crouch=kCrouch;if(Math.abs(worldSpeed)>.55)player.facing=Math.sign(worldSpeed);if(Math.abs(worldSpeed)>.5&&!player.crouch)player.walk+=dt*Math.abs(worldSpeed)*.9;
 if(keys.climb&&!player.climbLatch){tryClimb();player.climbLatch=true;}if(!keys.climb)player.climbLatch=false;
 const prevY=player.y;
 if(player.climbTargetY!==null)advanceLadderTraversal(player,dt,260,GROUND);
 else {if(keys.jump){if(player.onGround&&!player.crouch){player.vy=-14.8;player.onGround=false;tone(300,.12,'square',.04);keys.jump=false;}}
  if(!player.onGround){player.vy+=34*dt;player.y+=player.vy*60*dt;}}
 if(player.stairBuildingId||player.climbTargetY!==null)worldSpeed=0;const scroll=worldSpeed*60*dt;worldOffset+=scroll*.075;if(scroll>0){distance+=scroll*.075;score+=scroll*.11}
 for(const b of buildings){b.x-=scroll;for(const d of (b.doors||[])){if(d.open||d.floor!==player.floorIndex)continue;const dx=b.x+d.x-21,pbx=playerBox();if(dx<pbx.x+pbx.w&&dx+42>pbx.x&&Math.abs(player.y-(d.floor?GROUND-145:GROUND))<52){b.x+=scroll;worldSpeed=0;notice='ДВЕРЬ ЗАКРЫТА · НАЖМИ E';}}}
 // Keep the player attached to the ladder while climbing; otherwise the scrolling world
 // would slide the ladder away before the vertical traversal finishes.
 if(player.climbTargetY!==null&&player.climbBuildingId){const ladderBuilding=buildings.find(b=>b.id===player.climbBuildingId);if(ladderBuilding)player.x=ladderBuilding.x+ladderBuilding.ladderOffset-player.w*.5;else{player.y=player.climbTargetY;player.floorIndex=player.y<GROUND-10?1:0;player.climbTargetY=null;player.climbBuildingId=null;player.onGround=true;player.vy=0;}}
 // Move over guaranteed elevated service gantries around searchlights and radio masts.
 const bypass=obstacles.find(o=>o.type==='bypass_route'&&o.x<player.x+player.w&&o.x+o.w>player.x);
 if(bypass&&!player.stairBuildingId&&!( !player.onGround && player.vy<0 )){
  const along=player.x+player.w*.5-bypass.x,ramp=118,span=bypass.w;
  let lift=1;if(along<ramp){const t=Math.max(0,Math.min(1,along/ramp));lift=t*t*(3-2*t);}else if(along>span-ramp){const t=Math.max(0,Math.min(1,(span-along)/ramp));lift=t*t*(3-2*t);}
  player.y=GROUND-lift*(GROUND-bypass.platformY);player.onGround=true;player.vy=0;player.floorIndex=lift>.45?1:0;player.bypassRouteId=bypass.id;
 }else if(player.bypassRouteId&&!bypass){player.y=GROUND;player.onGround=true;player.vy=0;player.floorIndex=0;player.bypassRouteId=null;}
 updateStairTraversal(dt);
 // A falling player lands on the first crossed floor, otherwise on the road.
 if(!player.onGround&&player.vy>=0){let landing=GROUND;for(const b of buildings){if(player.x+player.w>b.x+24&&player.x<b.x+b.w-24){const fy=b.floorYs[1];if(prevY<=fy&&player.y>=fy)landing=Math.min(landing,fy);}}for(const o of obstacles){if(o.type==='bonus_platform'&&player.x+player.w>o.x+8&&player.x<o.x+o.w-8&&prevY<=o.platformY&&player.y>=o.platformY)landing=Math.min(landing,o.platformY);}if(player.y>=landing){player.y=landing;player.vy=0;player.onGround=true;player.floorIndex=landing<GROUND-10?1:0;addParticles(player.x+20,player.y-3,'#c3b58e',5);}}
 else if(!player.stairBuildingId&&player.onGround&&player.y<GROUND-10){const supported=buildings.some(b=>player.x+player.w>b.x+24&&player.x<b.x+b.w-24&&Math.abs(player.y-b.floorYs[1])<3)||obstacles.some(o=>(o.type==='bonus_platform'||o.type==='bypass_route')&&player.x+player.w>o.x+8&&player.x<o.x+o.w-8&&Math.abs(player.y-o.platformY)<3)||player.stairBuildingId!==null||player.bypassRouteId!==null;if(!supported){player.onGround=false;player.vy=0;}}
 if(player.panzerLoadTimer>0){player.panzerLoadTimer=Math.max(0,player.panzerLoadTimer-dt);if(player.panzerLoadTimer===0&&weaponIndex===4)notice='PANZERFAUST ГОТОВ · '+weapons[4].ammo+' РАКЕТА';}if(player.reloadTimer>0){player.reloadTimer=Math.max(0,player.reloadTimer-dt);player.reloadAnim=player.reloadTimer/.82;if(player.reloadTimer===0&&player.reloadTarget===weaponIndex){const rw=weapons[weaponIndex];rw.ammo=rw.mag;notice='МАГАЗИН ГОТОВ';tone(470,.1,'triangle',.035);}}player.throwAnim=Math.max(0,(player.throwAnim||0)-dt);attackCooldown=Math.max(0,attackCooldown-dt);if(keys.fire&&attackCooldown<=0)shoot();meleeCooldown=Math.max(0,meleeCooldown-dt);player.meleeAnim=Math.max(0,(player.meleeAnim||0)-dt);damageCooldown=Math.max(0,damageCooldown-dt);player.invuln=Math.max(0,player.invuln-dt);flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*24);
 spawnTimer-=dt;if(spawnTimer<=0){spawnEncounter();spawnTimer=rand(2.45,3.8)*.97/(1+Math.min(.28,distance/11000));}
 coverTimer-=dt;if(coverTimer<=0){if(random()<.8)spawnCover();coverTimer=rand(2.4,4.2);}
 if(distance>=healthNext){spawnPickup('health');healthNext=distance+rand(620,920);}
 if(distance>=nextBuildingDistance){spawnBuilding();nextBuildingDistance=distance+rand(1050,1450);}
 for(const arr of [covers,obstacles,pickups,hazards])for(const o of arr)o.x-=scroll;
 for(const o of obstacles){o.phase+=dt*2.6;if(o.type==='electric')o.active=Math.sin(o.phase)>-.18;else if(o.type==='flame')o.active=Math.sin(o.phase*1.25)>.12;}
 // Searchlight detection and squad alerting are owned by enemy perception.
 scanSearchlights({game:gameState,dt,clock:gameClock,ground:GROUND,
  getPlayerTarget:()=>({x:playerRenderX()+player.w*.5,y:player.y-45}),
  getPose:getSearchlightPose,pointInSearchlight,
  isWorldBlocked:(x1,y1,x2,y2,floorY,obstacle)=>segmentBlockedByWorld(x1,y1,x2,y2,floorY,obstacle)
 });
 covers=covers.filter(o=>o.x+o.w>-20);obstacles=obstacles.filter(o=>!o.dead&&o.x+o.w>-40&&!buildings.some(b=>o.x<b.x+b.w&&o.x+o.w>b.x));pickups=pickups.filter(o=>o.x+o.w>-30);buildings=buildings.filter(b=>b.x+b.w>-W-200);
 player.peekState=getPeekState(player,covers,!!keys.peek);
 const pb=playerBox();
 // Cover checks: cover must stand between player and threat. The overlap at player position makes full concealment.
 const hiddenBy=(enemy)=>isCoveredFromEnemy(player,covers,enemy.x+enemy.w*.5,{peeking:!!player.peekState?.active})||segmentBlockedByClosedDoor(enemy.x+enemy.w*.5,enemy.y-enemy.h*.55,pb.x+pb.w*.5,player.y-(player.crouch?34:54),enemy.floorY??GROUND);
 enemyUpdateSystem.update({dt,scroll,pb});
 // Environment collision: spike wire, mines and timed electric coils have different counterplay.
 for(const o of obstacles){
   if(player.floorIndex===1||o.type==='bonus_platform'||o.type==='bypass_route')continue;
   const ob=o.type==='overhang'?{x:o.x,y:GROUND-148,w:o.w,h:54}:{x:o.x,y:GROUND-o.h,w:o.w,h:o.h};
  if(!rectHit(pb,ob))continue;
  if(o.type==='barrel'){detonateBarrel(o);continue;}
  if((o.type==='electric'||o.type==='flame')&&!o.active)continue;
  if(o.type==='overhang'&&player.crouch)continue;
  if(o.type==='mine'){
   if(!o.triggered){o.triggered=true;o.dead=true;addParticles(o.x+o.w/2,GROUND-9,'#ff995d',18);if(Math.abs((o.x+o.w/2)-(player.x+player.w/2))<92)hurt();shake=Math.max(shake,4);tone(72,.2,'sawtooth',.06);}
  }else if(damageCooldown<=0){hurt();o.x+=o.type==='flame'?40:95;}
 }
 obstacles=obstacles.filter(o=>!o.dead);
 // Pickups
 for(const p of pickups){
  p.bob+=dt*4;
  const pickupBox={x:p.x,y:p.y+Math.sin(p.bob)*5,w:p.w,h:p.h};
  if(!rectHit(pb,pickupBox))continue;
  if(p.kind==='grenade'){
   player.grenades=Math.min(2,player.grenades+1);notice='ГРАНАТА +1';tone(520,.12,'sine',.05);
  }else if(p.kind==='health'){
   player.hp=Math.min(player.maxHp,player.hp+1);notice='ЗАПАС ЗДОРОВЬЯ +1';tone(690,.2,'sine',.06);
  }else if(p.kind==='armor'){
   player.armor=Math.min(player.maxArmor,player.armor+35);notice='БРОНЕЖИЛЕТ +35';tone(760,.16,'triangle',.05);
  }else if(p.kind==='weapon'){
   if(collectWeaponPickup({weaponIndex:p.weapon,weapons,unlocked,player})){
    weaponIndex=p.weapon;notice='ОРУЖИЕ: '+weapons[weaponIndex].name;tone(560,.12,'square',.05);
   }
  }else if(p.kind==='gold'||p.kind==='gold_idol'||p.kind==='gold_watch'){
   score+=p.value||200;notice=(p.kind==='gold_idol'?'ЗОЛОТОЙ ИДОЛ':p.kind==='gold_watch'?'ЗОЛОТЫЕ ЧАСЫ':'ЗОЛОТО')+' +'+(p.value||200)+' ОЧКОВ';sfxGold();addParticles(p.x+15,p.y+15,'#f5d47b',12);
  }else{
   const currentWeapon=unlocked[weaponIndex]&&!player.weaponThrown?weapons[weaponIndex]:null;
   if(currentWeapon){
    const result=applyAmmoPickup(currentWeapon);
    notice=weaponIndex===4?(result.added?'PANZERFAUST · +1 РАКЕТА':'БОЕЗАПАС PANZERFAUST ПОЛОН'):'БОЕПРИПАСЫ'+(result.added?' +'+result.added:'');
   }else notice='НЕТ ОРУЖИЯ ДЛЯ ЭТИХ БОЕПРИПАСОВ';
   tone(480,.12,'sine',.05);
  }
  p.gone=true;
 }
 pickups=pickups.filter(p=>!p.gone);
 // Player projectiles travel along the selected aim vector.
 for(const b of bullets){
  const previous=advancePlayerProjectile(b,dt),prevX=previous.x,prevY=previous.y;
  if(b.kind==='panzerRocket'){
   b.angle=Math.atan2(b.vy,b.vx);
   b.trailTimer=(b.trailTimer||0)-dt;
   if(b.trailTimer<=0){
    b.trailTimer=.026;
    const backX=b.x-Math.cos(b.angle)*26,backY=b.y-Math.sin(b.angle)*26;
    visualFx.push(
     {kind:'rocketSmoke',x:backX,y:backY,vx:-Math.cos(b.angle)*.5+visualRand(-.35,.35),vy:-Math.sin(b.angle)*.5+visualRand(-.35,.35),life:visualRand(.42,.7),max:.7,radius:visualRand(5,10)},
     {kind:'rocketFlame',x:backX,y:backY,vx:-Math.cos(b.angle)*.7,vy:-Math.sin(b.angle)*.7,life:.12,max:.12,radius:visualRand(5,9)}
    );
    addParticles(backX,backY,visualRand(0,1)<.55?'#d1cec4':'#ed843d',2);
   }
  }
  // Rail Cannon may consume one piece of tactical cover/obstacle, but building geometry and doors remain solid.
  const br=sweptRect(prevX,prevY,b.x,b.y,b.w,b.h);
  if(b.kind==='rail'){b.previousX=prevX;b.previousY=prevY;}
  const railHits=b.kind==='rail'
   ?getRailEnemyHits({projectile:b,sweptBox:br,enemies,classifyEnemyHit,floorY:GROUND}):[];
  let worldHit=traceWorldImpact(prevX,prevY,b.x,b.y,b.floorY??GROUND,b.w*.5,b.h*.5,
   null,b.kind==='rail'?(b.railPiercedObjects||[]):null);
  let blockedByWorld=false;
  while(worldHit){
   if(b.kind==='rail'&&canRailPenetrateWorldImpact(worldHit,b)
     &&registerRailObstaclePenetration(b,worldHit.object)){
    addParticles(worldHit.x,worldHit.y,'#a8f3ff',6);
    visualFx.push({kind:'railPierce',x:worldHit.x,y:worldHit.y,life:.16,max:.16});
    worldHit=traceWorldImpact(worldHit.x,worldHit.y,b.x,b.y,b.floorY??GROUND,b.w*.5,b.h*.5,
     null,b.railPiercedObjects);
    continue;
   }
   resolvePlayerProjectileImpact(b,worldHit);blockedByWorld=true;break;
  }
  if(b.kind==='rail'){
   const hittable=filterRailHitsBeforeImpact(railHits,b,blockedByWorld?worldHit:null);
   for(const hit of hittable){
    const e=hit.enemy;
    damageEnemy(e,RAIL_CANNON_DAMAGE,'rail');e.hit=.14;
    if(b.x<e.x+e.w*.5){e.alerted=true;e.facingPlayer=true;e.fireCooldown=Math.min(e.fireCooldown,.18);}
    registerRailEnemyHit(b,e);
    addParticles(b.x,b.y,'#c8f5ff',8);
    visualFx.push({kind:'railHit',x:b.x,y:b.y,life:.2,max:.2});
    if(b.life<=0)break;
   }
   continue;
  }
  if(blockedByWorld)continue;
  let struck=false;
  for(const e of enemies){
   if(e.dead||Math.abs((e.floorY??GROUND)-(b.floorY??GROUND))>55)continue;
   const hitPart=classifyEnemyHit(br,e);
   if(!hitPart)continue;
   if(b.kind==='panzerRocket'){
    detonatePanzerRocket(b);struck=true;break;
   }
   const headshot=hitPart==='head';
   const shotSide=Math.sign(b.x-(e.x+e.w*.5))||1,uberBackstab=e.type===11&&shotSide!==Math.sign(e.lookDir||1);
   const dealt=b.damage*(headshot?2:1)*(uberBackstab?2:1);damageEnemy(e,dealt,'bullet');e.hit=.1;
   if(uberBackstab){notice='УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН';visualFx.push({kind:'uberBackstab',x:b.x,y:b.y,life:.3,max:.3});}
   if(headshot){score+=8;notice='КРИТИЧЕСКОЕ ПОПАДАНИЕ В ГОЛОВУ';addParticles(b.x,b.y,'#ffe1a0',13);visualFx.push({kind:'headshot',x:b.x,y:b.y,life:.52,max:.52},{kind:'headshotRing',x:b.x,y:b.y,life:.28,max:.28});sfxHeadshot();}
   if(b.x<e.x+e.w*.5){e.alerted=true;e.facingPlayer=true;e.fireCooldown=Math.min(e.fireCooldown,.18);}
   if(b.thrown)e.stun=Math.max(e.stun,.3);addParticles(b.x,b.y,b.color,4);b.life=0;
   struck=true;break;
  }
  if(struck)continue;
 }
 bullets=bullets.filter(b=>b.life>0&&b.x>-80&&b.x<W+80&&b.y>-80&&b.y<H+80);
 for(const b of enemyBullets){
  if(b.type==='teslaPulse'){b.age+=dt;b.life-=dt;const targetX=playerBox().x+playerBox().w*.5,targetY=player.y-(player.crouch?34:54),radius=170*Math.min(1,b.age/b.maxLife),gap=Math.abs(targetX-b.x),sameFloor=Math.abs((player.floorIndex===1?GROUND-145:GROUND)-(b.floorY??GROUND))<55,blocked=segmentBlockedByWorld(b.x,b.y,targetX,targetY,b.floorY??GROUND)||segmentBlockedByCover(b.x,b.y,targetX,targetY,covers,{groundY:GROUND,floorY:b.floorY??GROUND,halfWidth:8,halfHeight:8});if(!b.hit&&sameFloor&&!blocked&&gap<radius&&gap>radius-34&&player.y>(b.floorY??GROUND)-42&&damageCooldown<=0){hurt();b.hit=true;}if(b.life<=0)b.dead=true;continue;}
  const f=dt*60,impactFloor=b.floorY??GROUND;
  if(b.type==='playergrenade'){
   // A thrown grenade is not a hostile projectile: the owner cannot collide with it in-hand.
   b.fuse-=dt;b.x+=b.vx*f;b.y+=b.vy*f;b.vy+=b.gravity*f;b.life-=dt;
   if(b.y>=impactFloor-10){b.y=impactFloor-10;b.bounces=(b.bounces||0)+1;b.vy=-Math.abs(b.vy)*.38;b.vx*=.72;if(Math.abs(b.vy)<2.2){b.vy=0;b.vx*=.84;}}
   if(b.fuse<=0||b.life<=0){
    b.dead=true;const blastRadius=142;addParticles(b.x,b.y,'#f08b42',28);addParticles(b.x,b.y,'#c6b69a',18);visualFx.push({kind:'blast',x:b.x,y:b.y,life:.52,max:.52,radius:blastRadius});shake=Math.max(shake,6);flash=Math.max(flash,.07);tone(62,.24,'sawtooth',.055);
    for(const e of enemies){if(e.dead||Math.abs((e.floorY??GROUND)-impactFloor)>68)continue;const ex=e.x+e.w*.5,ey=e.y-e.h*.48,d=Math.hypot(ex-b.x,ey-b.y);if(d<blastRadius){const damage=Math.max(1,Math.ceil(4*(1-d/blastRadius))+2);damageEnemy(e,damage,'explosion');e.stun=Math.max(e.stun,1.25);e.hit=.16;addParticles(ex,ey,'#e3b16d',8);}}
   }
   continue;
  }
  const enemyProjectilePrev={x:b.x,y:b.y};advanceEnemyProjectile(b,dt);if(b.type==='grenade'&&b.launched&&visualRand(0,1)<.7){addParticles(b.x,b.y,'#b5a18a',2);visualFx.push({kind:'muzzleSmoke',x:b.x,y:b.y,life:.22,max:.22});}
  if(b.type==='grenade'&&b.y>=impactFloor-12){
   b.dead=true;addParticles(b.x,impactFloor-10,'#f08b42',16);visualFx.push({kind:'blast',x:b.x,y:impactFloor-10,life:.42,max:.42,radius:90});shake=Math.max(shake,3);
   if(Math.abs((player.x+player.w/2)-b.x)<82&&Math.abs(player.y-impactFloor)<70)hurt();continue;
  }
  if(b.type==='acid'&&b.y>=impactFloor-20){hazards.push({type:'acid',x:b.x-22,y:impactFloor-9,w:48,h:10,life:2.4,tick:0,floorY:impactFloor});b.dead=true;addParticles(b.x,impactFloor-11,'#a6d56d',7);continue;}
  const br={x:b.x-(b.r||5),y:b.y-(b.r||5),w:(b.r||5)*2,h:(b.r||5)*2};
  if(segmentBlockedByCover(enemyProjectilePrev.x,enemyProjectilePrev.y,b.x,b.y,covers,{groundY:GROUND,floorY:impactFloor,halfWidth:b.r||5,halfHeight:b.r||5})){b.dead=true;addParticles(b.x,b.y,'#c3a46c',3);continue;}
  if(segmentBlockedByClosedDoor(b.x-b.vx*f,b.y-b.vy*f,b.x,b.y,impactFloor)){b.dead=true;addParticles(b.x,b.y,'#b7a98b',4);continue;}
  const playerFloor=player.floorIndex===1?GROUND-145:GROUND;if(player.invuln<=0&&Math.abs(playerFloor-impactFloor)<58&&rectHit(br,pb)){b.dead=true;hurt();if(b.type==='acid')hazards.push({type:'acid',x:b.x-20,y:impactFloor-8,w:44,h:9,life:1.7,tick:0,floorY:impactFloor});}
 }
 for(const h of hazards){h.life-=dt;h.tick-=dt;if(Math.abs((h.floorY??GROUND)-player.y)<60&&h.tick<=0&&rectHit(pb,{x:h.x,y:h.y-h.h/2,w:h.w,h:h.h})&&damageCooldown<=0){hurt();h.tick=.65;}}
 hazards=hazards.filter(h=>h.life>0);
 enemyBullets=enemyBullets.filter(b=>!b.dead&&b.life>0&&b.x>-80&&b.x<W+100&&b.y>-100&&b.y<H+100);
 for(const p of particles){p.x+=p.vx*60*dt;p.y+=p.vy*60*dt;p.vy+=12*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);for(const f of muzzleFlashes)f.life-=dt;muzzleFlashes=muzzleFlashes.filter(f=>f.life>0);for(const fx of visualFx){fx.life-=dt;if(fx.kind==='casing'){fx.x+=fx.vx*60*dt;fx.y+=fx.vy*60*dt;fx.vy+=13*dt;fx.rot+=fx.spin*dt;}else if(fx.kind==='rocketSmoke'||fx.kind==='rocketFlame'){fx.x+=(fx.vx||0)*60*dt;fx.y+=(fx.vy||0)*60*dt;fx.radius=(fx.radius||6)+dt*(fx.kind==='rocketSmoke'?18:5);}}visualFx=visualFx.filter(fx=>fx.life>0);
 hudTimer-=dt;if(hudTimer<=0){updateHud();hudTimer=.08;}
}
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
function detonateBarrel(o){if(o.dead||o.type!=='barrel')return;o.dead=true;const cx=o.x+o.w/2,cy=GROUND-25,r=150;addParticles(cx,cy,'#ff5b32',30);addParticles(cx,cy,'#e8b56b',20);visualFx.push({kind:'blast',x:cx,y:cy,life:.55,max:.55,radius:r});shake=Math.max(shake,6);flash=Math.max(flash,.08);tone(58,.28,'sawtooth',.065);for(const e of enemies){if(e.dead||Math.abs((e.floorY??GROUND)-GROUND)>60)continue;const d=Math.hypot(e.x+e.w/2-cx,e.y-e.h*.5-cy);if(d<r){damageEnemy(e,Math.max(1,Math.ceil(4*(1-d/r))),'barrel');e.stun=Math.max(e.stun,1.1);e.hit=.18;}}for(const other of obstacles){if(other!==o&&other.type==='barrel'&&!other.dead&&Math.abs(other.x+other.w/2-cx)<r*.72)detonateBarrel(other);}if(Math.abs(player.x+player.w/2-cx)<r&&Math.abs(player.y-cy)<95)hurt();}
function hurt(){if(damageCooldown>0||player.invuln>0)return;if(player.armor>0){player.armor=Math.max(0,player.armor-25);notice='БРОНЯ ПОГЛОТИЛА УРОН';}else player.hp--;damageCooldown=1.1;player.invuln=1.2;flash=.24;shake=8;if(navigator.vibrate)navigator.vibrate(18);tone(78,.25,'sawtooth',.08);addParticles(player.x+20,player.y-45,'#e36f65',12);if(player.hp<=0){state='gameover';showOverlay('gameover')}}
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
 const floor=player.floorIndex===1?GROUND-145:GROUND;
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
 const playerFloor=player.floorIndex===1?GROUND-145:GROUND;const light=obstacles.find(o=>o.type==='searchlight'&&!o.dead&&Math.abs((o.x+o.w*.5)-(player.x+player.w*.5))<112&&Math.abs((GROUND-o.h)-playerFloor)<220);if(light){light.dead=true;score+=35;notice='ПРОЖЕКТОР РАЗБИТ УДАРОМ';addParticles(light.x+light.w*.5,GROUND-light.h+24,'#ffcf78',22);visualFx.push({kind:'blast',x:light.x+light.w*.5,y:GROUND-light.h+24,life:.42,max:.42,radius:54});tone(82,.18,'sawtooth',.05);sweepTone(260,65,.2,'triangle',.025);return;}let target=enemies.find(e=>!e.dead&&Math.abs((e.floorY??GROUND)-playerFloor)<55&&(player.facing===1?e.x>player.x+12&&e.x<reach+75:e.x<player.x-8&&e.x+e.w>reach-20));
 if(target){if(target.type===11){const side=Math.sign((player.x+player.w*.5)-(target.x+target.w*.5))||1,back=side!==Math.sign(target.lookDir||1);damageEnemy(target,back?2:1,'melee');target.hit=.22;target.stun=back?0:.18;notice=back?'УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН':'УДАР ПО UBERMUTANT';addParticles(target.x+target.w*.5,target.y-82,back?'#ffd27a':'#b8a58a',back?12:7);if(back)visualFx.push({kind:'uberBackstab',x:target.x+target.w*.5,y:target.y-90,life:.3,max:.3});return;}if(target.type===7){const latched=target.dogState==='latched';damageEnemy(target,latched?2:1,'melee');target.stun=latched?.95:.55;target.dogState='recover';target.dogRecover=.9;target.dogLatch=0;target.dogWindup=0;target.x+=player.facing*82;target.y=target.floorY??GROUND;target.hit=.3;score+=5;notice=latched?'ОВЧАРКА ОТБРОШЕНА · ДВОЙНОЙ УРОН':'ОВЧАРКА ОТБРОШЕНА УДАРОМ';addParticles(target.x+30,target.y-30,'#c5a77b',14);tone(92,.12,'sawtooth',.045);return;}if(target.type<3){killEnemy(target,'melee');}else{target.stun=1.25;target.aim=0;target.attackPending=false;target.charging=false;target.diving=false;notice=target.type===7?'ОВЧАРКА ОГЛУШЕНА · 1,25 СЕК':'ВРАГ ОГЛУШЁН · 1,25 СЕК';addParticles(target.x+20,target.y-45,'#d1bd77',8)}}
}

function reload(){if(state!=='playing'||player.reloadTimer>0)return;const w=weapons[weaponIndex];if(w.ammo>=w.mag||w.reloads<=0||(weaponIndex===4||weaponIndex===5)){notice='НЕТ ПАТРОНОВ — НАЖМИ X, ЧТОБЫ ВЫБРОСИТЬ ОРУЖИЕ';return}w.reloads--;player.reloadAnim=.82;player.reloadTarget=weaponIndex;player.reloadTimer=.82;tone(340,.14,'triangle',.04);notice='ПЕРЕЗАРЯДКА…';}
function throwWeapon(){
 const w=weapons[weaponIndex];
 if(state!=='playing'||weaponIndex===5||!dropEmptyWeapon({weapon:w,weaponIndex,unlocked,player,allowDrop:weaponIndex!==5}))return;
 player.throwAnim=.32;const dir=player.facing||1;
 bullets.push({x:player.x+32,y:player.y-48,vx:dir*18,vy:-1.4,angle:dir===1?0:Math.PI,w:35,h:12,damage:.5,color:'#b6bfc0',life:.7,type:0,floorY:player.floorIndex===1?GROUND-145:GROUND,thrown:true});
 notice='ОРУЖИЕ БРОШЕНО';tone(180,.12,'triangle',.05);
}
function throwGrenade(){if(state!=='playing'||player.grenades<=0)return;player.grenades--;const dir=player.facing||1,handX=dir>0?player.x+player.w+5:player.x-5,handY=player.y-(player.crouch?31:52);enemyBullets.push({type:'playergrenade',x:handX,y:handY,vx:dir*9.2,vy:-10.4,gravity:.34,r:8,life:2.15,fuse:1.72,bounces:0,floorY:player.floorIndex===1?GROUND-145:GROUND});notice='ГРАНАТА БРОШЕНА · ВЗРЫВ ЧЕРЕЗ 1,7 С';tone(160,.1,'triangle',.05);tone(95,.14,'sine',.025);}
function cycle(d){
 const next=findNextUnlockedWeapon(weaponIndex,d,unlocked);
 if(next<0){player.weaponThrown=true;notice='НЕТ ДОСТУПНОГО ОРУЖИЯ';return;}
 weaponIndex=next;player.weaponThrown=false;notice=weapons[weaponIndex].name;
}
function updateHud(){
 const snapshot=buildHudSnapshot({distance,score,player,weapon:weapons[weaponIndex],weaponIndex,grenadeLimit:2,worldSpeed,keys,hidden:isHidden(),notice});
 renderHudSnapshot(snapshot,document);
}
function isHidden(){const pb=playerBox(),px=pb.x+pb.w/2,py=player.y-54,pf=player.floorIndex===1?GROUND-145:GROUND;const cover=findPlayerCover(player,covers);const coverHidden=!!cover&&!player.peekState?.active&&(!!cover.high||(player.crouch&&(cover.bush||cover.h>=42)));return coverHidden||pointBlockedByClosedDoor(px,py,pf)}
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
 if(kind==='gameover'){panel.innerHTML=`<div class="kicker">SIGNAL LOST / RUN TERMINATED</div><h1 class="logo">MISSION <span>FAILED</span></h1><div class="subtitle">Бласковиц пал в секторе. Но маршрут бесконечен — попробуй ещё раз.</div><div class="rule"></div><div class="controls"><div><b>ДИСТАНЦИЯ</b> ${Math.floor(distance)} м</div><div><b>СЧЁТ</b> ${Math.floor(score)}</div></div><div class="actions"><button id="startBtn">ПОВТОРИТЬ ЗАБЕГ</button><button class="secondary" id="menuBtn">В МЕНЮ</button></div>`;$('startBtn').onclick=startGame;$('menuBtn').onclick=()=>{state='start';showOverlay('start')}}
 if(kind==='paused'){panel.innerHTML=`<div class="menuTopline"><span>FIELD DOSSIER / PAUSED</span><span class="menuSerial">OPERATION WOLFENSTEIN</span></div><div class="kicker">COMBAT STATUS · ${Math.floor(distance)} M · SCORE ${Math.floor(score)}</div><h1 class="logo">ПАУ<span>ЗА</span></h1><div class="subtitle">Прорыв приостановлен. Проверь управление и выбери дальнейшее действие.</div><div class="rule"></div><div class="sectionCaption">УПРАВЛЕНИЕ <span> / </span> ОСНОВНЫЕ ДЕЙСТВИЯ</div><div class="controls"><div><span class="key">← / D</span> движение вперёд</div><div><span class="key">→ / A</span> движение назад</div><div><span class="key">SPACE</span> прыжок / перепрыгнуть собаку</div><div><span class="key">SHIFT</span> спринт</div><div><span class="key">S / ↓</span> присесть · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">J / K / ЛКМ</span> стрелять</div><div><span class="key">F / V</span> удар ближнего боя</div><div><span class="key">G</span> бросить гранату</div><div><span class="key">R</span> перезарядка</div><div><span class="key">Q</span> сменить оружие</div><div><span class="key">E</span> открыть / закрыть дверь</div><div><span class="key">X</span> выбросить пустое оружие</div></div><div class="sectionCaption" style="margin-top:18px">ЗДАНИЯ <span> / </span> ЛЕСТНИЦЫ</div><div class="controls"><div><span class="key">W</span> начать подъём по лестнице</div><div><span class="key">Z</span> быстрый спуск с верхнего этажа</div><div><span class="key">КНОПКА</span> «ЛЕСТНИЦА» — начать переход</div><div><span class="key">КНОПКА</span> «СПУСК ВНИЗ» — спуститься (вертикальный переход)</div></div><div class="sectionCaption" style="margin-top:18px">СОСТОЯНИЕ СНАРЯЖЕНИЯ</div><div class="controls"><div><b>Здоровье:</b> ${player.hp}/${player.maxHp}</div><div><b>Броня:</b> ${Math.round(player.armor)}</div><div><b>Гранаты:</b> ${player.grenades}/2</div><div><b>Оружие:</b> ${weapons[weaponIndex].name}</div></div><div class="actions"><button id="resumeBtn">ПРОДОЛЖИТЬ</button><button class="secondary" id="restartBtn">НАЧАТЬ ЗАНОВО</button><button class="secondary" id="menuBtn">ГЛАВНОЕ МЕНЮ</button><button class="secondary" id="pauseSoundBtn">ЗВУК: ${soundOn?'ВКЛ':'ВЫКЛ'}</button></div><div class="note">Совет: хедшоты наносят двойной урон. Прожекторы могут выдать твоё местоположение врагам. Ubermutant опасен на дистанции и в ближнем бою.</div>`;$('resumeBtn').onclick=()=>{state='playing';el.classList.add('hidden')};$('restartBtn').onclick=startGame;$('menuBtn').onclick=()=>{state='start';showOverlay('start')};$('pauseSoundBtn').onclick=()=>{soundOn=!soundOn;$('pauseSoundBtn').textContent='ЗВУК: '+(soundOn?'ВКЛ':'ВЫКЛ')}}}
function bindMenu(){$('startBtn').onclick=startGame;$('soundBtn').onclick=()=>{soundOn=!soundOn;$('soundBtn').textContent='ЗВУК: '+(soundOn?'ВКЛ':'ВЫКЛ')}}
function startGame(){if(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches&&screen.orientation&&screen.orientation.lock){screen.orientation.lock('landscape').catch(()=>{});}reset();$('overlay').classList.add('hidden');ensureAudio();draw()}
function togglePause(){if(state==='playing'){keys.fire=false;state='paused';showOverlay('paused')}else if(state==='paused'){state='playing';$('overlay').classList.add('hidden')}}
const inputCommands = createInputCommandBus({keys,handlers:{
 fire:shoot,melee,throwWeapon,pause:togglePause,restart:startGame,switchWeapon:cycle,
 interact:interactDoor,reload,grenade:throwGrenade,descend:tryDescend,climb:tryClimb
}});
const unbindKeyboardInput = bindKeyboardInput({commands:inputCommands,getState:()=>state});
const unbindMouseInput = bindMouseInput({canvas,commands:inputCommands,setAim:point=>{mouseAim=point;},
 setAimActive:active=>{mouseAimActive=active;},getState:()=>state,width:W,height:H});
window.addEventListener('blur',()=>{mouseAimActive=false;});
// Mobile input is owned by a separate pointer-based module; each pointer holds its own action.
bindTouchInput({
 actionPad:$('actionPad'),moveStick:$('touchStick'),moveKnob:$('touchKnob'),
 aimStick:$('touchAim'),aimKnob:$('touchAimKnob'),touchActions:$('touchActions'),keys,commands:inputCommands,
 getAimTarget:angle=>{const pose=getPlayerMuzzlePose(player,0,weaponIndex);return{x:pose.pivotX+Math.cos(angle)*500,y:pose.pivotY+Math.sin(angle)*500};},
 setMouseAim:point=>{mouseAim=point;},setMouseAimActive:active=>{mouseAimActive=active;},
 handlers:{fire:shoot,melee,interact:interactDoor,throwWeapon,climb:tryClimb,descend:tryDescend,reload,grenade:throwGrenade,pause:togglePause}
});

function resize(){const shell=$('shell');const vw=window.visualViewport?.width||window.innerWidth,vh=window.visualViewport?.height||window.innerHeight;const portrait=vw<700&&vh>vw;if(portrait){shell.style.width=vh+'px';shell.style.height=vw+'px';shell.style.left='50%';shell.style.top='50%';shell.style.right='auto';shell.style.bottom='auto';shell.style.transform='translate(-50%,-50%) rotate(90deg)';}else{shell.style.width=vw+'px';shell.style.height=vh+'px';shell.style.left='0';shell.style.top='0';shell.style.right='0';shell.style.bottom='0';shell.style.transform='none';}}window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});window.addEventListener('orientationchange',resize,{passive:true});resize();
player=createPlayerState({x:PLAYER_X,y:GROUND});weapons.forEach((weapon,index)=>resetWeaponRuntime(weapon,GAME_WEAPONS[index],{reloads:initialWeaponReloads(index)}));showOverlay('start');updateHud();
const simulation=createSimulation({update:updateWorld,shouldUpdate:()=>state==='playing',maxDelta:.05});
const gameLoop = createGameLoop({update:dt=>simulation.update(dt),render:()=>draw(),shouldUpdate:()=>state==='playing',step:1/60,maxFrameDelta:.1,maxSubSteps:6});
gameLoop.start();
})();

import { getBuildingFloorY } from './modules/building-geometry.js';
import { weapons as GAME_WEAPONS, enemyTypes as GAME_ENEMY_TYPES } from './modules/game-config.js';
import { createWeaponRuntime, resetWeaponRuntime } from './modules/weapon-runtime.js';
import { createWorldUpdateSystem } from './modules/world-update-system.js';
import { createPerformanceProfiler } from './modules/performance-profiler.js';
import { createEffectsUpdateSystem } from './modules/effects-update-system.js';
import { createPlayerProjectileSystem } from './modules/player-projectile-system.js';
import { createGameState } from './modules/game-state.js';
import { createRecordSystem } from './modules/record-system.js';
import { createProgressionSystem } from './modules/progression-system.js';
<<<<<<< HEAD
=======
import { createGameLoop } from './modules/game-loop.js';
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
import { createEnemySpawnSystem } from './modules/enemy-spawn.js';
import { createEnemyDeathSystem } from './modules/enemy-death.js';
import { createEnemyRewardSystem } from './modules/enemy-rewards.js';
import { createNoDamageKillStreakSystem } from './modules/no-damage-kill-streak.js';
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
import { drawUberMutantSprite } from './modules/uber-mutant-renderer.js';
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
import { createPlayerDamageController } from './modules/player-damage-controller.js';
<<<<<<< HEAD
import { createEnvironmentDestructionSystem, PANZER_BLAST_RADIUS } from './modules/environment-destruction.js';
import { createTeslaGeneratorSystem } from './modules/tesla-generator-system.js';
import { createExteriorWindowSystem } from './modules/exterior-window-system.js';
=======
import { createEnvironmentDestructionSystem } from './modules/environment-destruction.js';
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
import { createEnemyCombatController } from './modules/enemy-combat-controller.js';
import { getPeekState, getPlayerCombatBox, isCoveredFromEnemy, resolveActorCoverCollision, findPlayerCover, pointBlockedByCover, segmentBlockedByCover } from './modules/cover-system.js';
import { getObstacleDimensions, createVerticalCover } from './modules/world-generation.js';
import { createPlayerState } from './modules/player-state.js';
import { advanceLadderTraversal, getPlayerRenderPose } from './modules/player-controller.js';
import { getPlayerMuzzlePose } from './modules/player-combat.js';
import { createHudController } from './modules/hud-controller.js';
import { createPlayerActions } from './modules/player-actions.js';
import { createPlayerTraversalSystem } from './modules/player-traversal-system.js';
<<<<<<< HEAD
import { createProgressionUpdateSystem } from './modules/progression-update-system.js';
=======
import { createRunSession } from './modules/run-session.js';
import { createMenuController } from './modules/menu-controller.js';
import { createViewportController } from './modules/viewport-controller.js';
import { createProgressionUpdateSystem } from './modules/progression-update-system.js';
import { bindTouchInput } from './modules/touch-input.js';
import { createWorldRendererSystems } from './modules/world-renderer-systems.js';
import { createEnemyRenderer } from './modules/enemy-renderer.js';
import { createWeaponRenderer } from './modules/weapon-renderer.js';
import { createPlayerRenderer } from './modules/player-renderer.js';
import { createEnvironmentRenderer } from './modules/environment-renderer.js';
import { createBuildingRenderer } from './modules/building-renderer.js';
import { createEffectsRenderer } from './modules/effects-renderer.js';
import { createWorldRenderer } from './modules/world-renderer.js';
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
import { createRandomSystem, createRunSeedManager } from './modules/random-system.js';
import {
  canRailPenetrateWorldImpact, filterRailHitsBeforeImpact, getRailEnemyHits, registerRailEnemyHit,
  registerRailObstaclePenetration, RAIL_CANNON_DAMAGE
} from './modules/rail-cannon.js';
import { applyAmmoPickup, collectWeaponPickup } from './modules/weapon-inventory.js';
<<<<<<< HEAD
import { createAudioRuntime } from './modules/audio-runtime.js';
import { createRenderRuntime } from './modules/render-runtime.js';
import { createInputRuntime } from './modules/input-runtime.js';
import { createGameRuntime } from './modules/game-runtime.js';
import { createDeveloperConsole } from './modules/developer-console.js';
=======
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e

let activeRuntime = null;
let gameLifecycle = null;

/** Build and start one browser game instance. The bootstrap module owns DOM readiness. */
export function bootstrapGame() {
'use strict';
if (activeRuntime) return activeRuntime;
const canvas=document.getElementById('game');
if (!canvas) throw new Error('Game canvas #game was not found');
const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
if (!ctx) throw new Error('A 2D canvas context is unavailable');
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
let state='start',keys=Object.create(null),soundOn=true;
let mouseAim=null,mouseAimActive=false,gameClock=0,hudTimer=0,nextBuildingDistance=520,buildingSerial=1;
let distance=0,score=0,worldSpeed=0,worldOffset=0,runCharge=0,spawnTimer=1.4,coverTimer=3.1,healthNext=520,flash=0,shake=0;
let enemies=[],covers=[],obstacles=[],pickups=[],bullets=[],enemyBullets=[],hazards=[],particles=[],muzzleFlashes=[],visualFx=[],drops=[],buildings=[],unlocked=[true,false,false,false,false,false,false];
let player=createPlayerState({x:PLAYER_X,y:GROUND}),weaponIndex=0,attackCooldown=0,meleeCooldown=0,damageCooldown=0,notice='',noticeTimer=0;
const initialWeaponReloads=index=>[4,3,4,3,0,0,3][index]??0;
const weapons=GAME_WEAPONS.map((definition,index)=>createWeaponRuntime(definition,{reloads:initialWeaponReloads(index)}));
const progressionSystem = createProgressionSystem();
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

<<<<<<< HEAD
const audioRuntime = createAudioRuntime({ isEnabled: () => soundOn, visualRandomRange: visualRand });
const { ensureAudio, tone, sweepTone, sfxRailCannon, sfxShot, sfxTesla, sfxGeist,
  sfxGold, sfxDoor, sfxHeadshot, sfxLauncher, sfxPanzerLoad, sfxRocketFlight,
  sfxRocketImpact, sfxExplosion } = audioRuntime;
=======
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
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e

function rectHit(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function playerBox(){return getPlayerCombatBox(player,player.peekState||{active:false,offsetX:0})}
function playerRenderX(){return getPlayerRenderPose(player,GROUND).x}
function addParticles(x,y,color,n=8){const cap=180;if(particles.length>cap)particles.splice(0,particles.length-cap);for(let i=0;i<Math.min(n,cap-particles.length);i++)particles.push({x,y,vx:visualRand(-3,3),vy:visualRand(-4,1),life:visualRand(.25,.65),max:.65,color,size:visualRand(2,5)})}

const noDamageKillStreak = createNoDamageKillStreakSystem();
const progressionUpdateSystem = createProgressionUpdateSystem({ game: gameState, progressionSystem, applyAmmoPickup, tone: (...args) => tone(...args), setNotice: (message, duration = 3.5) => { notice = message; noticeTimer = duration; } });
const enemySpawnSystem = createEnemySpawnSystem({game:gameState, enemyTypes, width:W, ground:GROUND, random, rand});
const chooseEnemyType = enemySpawnSystem.chooseEnemyType;
const spawnEnemy = enemySpawnSystem.spawnEnemy;
const enemyRewardSystem = createEnemyRewardSystem({game:gameState, enemyTypes, rand, random, addParticles, noDamageKillStreak,
 playGoldSound:sfxGold, playUberDeathSound:()=>sweepTone(240,42,.65,'sawtooth',.07),
 onDynamiteDeath:enemy=>{const cx=enemy.x+enemy.w*.5,fy=enemy.floorY??GROUND;visualFx.push({kind:'snifferExplosion',x:cx,y:fy-42,life:.62,max:.62});addParticles(cx,fy-38,'#ffb45f',24);addParticles(cx,fy-38,'#8c9b72',13);sweepTone(180,38,.34,'sawtooth',.065);if(Math.abs(player.y-fy)<68&&Math.abs((player.x+player.w*.5)-cx)<112&&damageCooldown<=0)hurt();if(explosionSystem)explosionSystem.applyBlast({x:cx,y:fy-40},{radius:128,floorY:fy,maxFloorDelta:58,maxDamage:3,minDamage:1,particleColor:'#b4a078',particleCount:5});gameState.shake=Math.max(gameState.shake,3.5);},
 onEnemyKilled:enemy=>{
  if(enemy.type===12)trackAchievement('shield_kill');
  if(enemy.type===13)trackAchievement('sniffer_kill');
  else if(enemy.type===11)trackAchievement('uber_kill');
  if(enemy.type===7)trackAchievement('dog_kill');
  if(enemy.type===5||enemy.type===6)trackAchievement('turret_kill');
  if(noDamageKillStreak.getState().kills>=10)trackAchievement('clean_streak');
 }});
const enemyDeathSystem = createEnemyDeathSystem({awardDeathRewards:enemyRewardSystem.awardDeathRewards});
const killEnemy = enemyDeathSystem.killEnemy;
const damageEnemy = enemyDeathSystem.damageEnemy;
const buildingPopulation = createBuildingPopulationSystem({game:gameState,width:W,ground:GROUND,random,rand,
 createBuildingBlueprint,chooseBuildingType,spawnEnemy});
const spawnBuilding = buildingPopulation.spawnBuilding;
const exteriorWindowSystem = createExteriorWindowSystem({ game: gameState, addParticles, tone });
const damageExteriorWindow = exteriorWindowSystem.damageExteriorWindow;
const buildingLoot = createBuildingLootSystem({game:gameState,ground:GROUND,random,sfxDoor,addParticles,onNoise:event=>dogPerceptionSystem?.emitNoise(event)});
const interactDoor = buildingLoot.interactDoor;
// Browser-console developer API. Stable names and numeric IDs are documented in README.md.
const recordSystem = createRecordSystem();
const playerDamageController = createPlayerDamageController({
 game: gameState, noDamageKillStreak, recordSystem,
 getGameLifecycle: () => gameLifecycle,
 showOverlay: kind => showOverlay(kind), addParticles,
 tone: (...args) => tone(...args),
 setNotice: (message, duration = 3.5) => { notice = message; noticeTimer = duration; }
});
function hurt(){ playerDamageController.hurt(); }
function trackAchievement(action){
 const unlockedAchievement=progressionSystem.recordAction(action);
 if(unlockedAchievement){notice=`ДОСТИЖЕНИЕ: ${unlockedAchievement.title}`;noticeTimer=4.5;tone(880,.11,'triangle',.04);}
 return unlockedAchievement;
}
<<<<<<< HEAD
// Developer-console setup is installed below, after the runtime dependencies exist.
=======
window.WolfGame=window.WolfGame||{};
const DEBUG_ENEMY_NAMES={wehrmacht:0,infantry:0,assault:1,scout:2,grenadier:3,hunter:4,turret:5,lightturret:5,heavyturret:6,robot:5,heavyrobot:6,dog:7,ss:8,looper:9,geist:10,uber:11,ubermutant:11,shield:12,shieldbearer:12,shieldedwehrmacht:12,schwerer:12,sniffer:13,sniff:13,blutschleicher:13,gemein:13,nuchach:13,'нюхач':13};
const DEBUG_WEAPON_NAMES={pistol:0,luger:0,mp40:1,machinegun:1,shotgun:2,rifle:3,panzerfaust:4,rail:5,railcannon:5,tesla:6};
const DEBUG_BUILDING_NAMES={barracks:0,factory:1,industrial:1,industrial_block:1,checkpoint:2,fieldpost:2,field_post:2,chapel:3,gothic:3,gothic_chapel:3,crypt:4,command:4,command_crypt:4,radio_bunker:5,radiobunker:5,iron_foundry:7,foundry:7,tesla_lab:8,teslalab:8,black_sun_keep:6,gothic_keep:6,castlevania_keep:6,castlevania:6};
window.WolfGame.spawnEnemy=function(kind='wehrmacht',xOffset=90,options={}){
 options=options||{};const key=String(kind).toLowerCase().replace(/[ _-]/g,'');const type=typeof kind==='number'?kind:(DEBUG_ENEMY_NAMES[key]??-1);
 if(!Number.isInteger(type)||type<0||type>=enemyTypes.length)throw new Error('Unknown enemy type: '+kind);
 if(typeof xOffset==='object'&&xOffset!==null){options=xOffset;xOffset=Number.isFinite(options.xOffset)?options.xOffset:90;}
 if(!Number.isFinite(xOffset))throw new TypeError('enemy spawn offset must be finite');
 const e=spawnEnemy(xOffset,type,options);if(e&&options.alerted!==false){e.alerted=true;e.facingPlayer=true;if(type===12)e.lookDir=-1;if(type===7){e.dogAlerted=true;e.dogState='approach';e.dogLastSeenX=player.x+player.w*.5;e.dogSearchTimer=5.5;}}
 return e;
};
window.WolfGame.spawnWeapon=function(kind='shotgun',xOffset=95){if(!Number.isFinite(xOffset))throw new TypeError('weapon spawn offset must be finite');const key=String(kind).toLowerCase().replace(/[ _-]/g,'');const index=typeof kind==='number'?kind:(DEBUG_WEAPON_NAMES[key]??weapons.findIndex(w=>w.name.toLowerCase().replace(/[ _-]/g,'').includes(key)));if(!Number.isInteger(index)||index<0||index>=weapons.length)throw new Error('Unknown weapon: '+kind);const item={x:W+xOffset,y:GROUND-75,w:30,h:30,kind:'weapon',weapon:index,bob:0};pickups.push(item);return item;};
window.WolfGame.spawnPickup=function(kind='health',xOffset=90,options={}){options=options||{};if(!Number.isFinite(xOffset))throw new TypeError('pickup spawn offset must be finite');const allowed=new Set(['health','ammo','ammo_belt','armor','grenade','gold','gold_idol','gold_watch','gold_reliquary','gold_crown','gold_black_sun']);if(!allowed.has(String(kind)))throw new Error('Unknown pickup: '+kind);const floor=getBuildingFloorY(GROUND,Math.max(0,Math.min(2,Math.floor(Number(options.floor)||0))));const item={x:W+xOffset,y:floor-(Number.isFinite(options.height)?options.height:64),w:30,h:30,kind,value:options.value,bob:0};pickups.push(item);return item;};
window.WolfGame.spawnObstacle=function(kind='clockwork_lift',xOffset=90){const allowed=['clockwork_lift','fortress_lift','vertical_platform','bonus_platform','gothic_step','sandbag','shell_crater'];if(!allowed.includes(String(kind)))throw new Error('Unknown obstacle type: '+kind);if(!Number.isFinite(xOffset))throw new TypeError('obstacle offset must be finite');const ok=spawnObstacle(xOffset,String(kind));if(!ok)throw new Error('Obstacle placement is blocked');return gameState.obstacles.at(-1)||null;};
window.WolfGame.spawnBuilding=function(kind=null,xOffset=220){const key=String(kind??'').toLowerCase().replace(/[ -]/g,'_');const type=kind==null?null:(typeof kind==='number'?kind:(DEBUG_BUILDING_NAMES[key]??-1));if(type!==null&&(!Number.isInteger(type)||type<0||type>8))throw new Error('Unknown building type: '+kind);return buildingPopulation.spawnBuilding(type,xOffset);};
window.WolfGame.setSeed=function(seed){activeSeed=runSeedManager.pin(seed);resetRandomStreams(activeSeed);startGame();return activeSeed;};
window.WolfGame.getSeed=()=>activeSeed;
window.WolfGame.getRecords=()=>recordSystem.getRecords();
window.WolfGame.getBestRecord=()=>recordSystem.getBest();
window.WolfGame.getKillStreak=()=>noDamageKillStreak.getState();
window.WolfGame.clearRecords=()=>recordSystem.clear();
window.WolfGame.getAchievements=()=>progressionSystem.getAchievements();
window.WolfGame.getProgress=()=>progressionSystem.getProgress();
window.WolfGame.clearProgression=()=>progressionSystem.clear();
window.WolfGame.getRandomState=()=>gameplayRandomSystem.getState();
window.WolfGame.setPerformanceProfiling=enabled=>performanceProfiler.setEnabled(enabled);
window.WolfGame.getPerformanceStats=()=>({ ...performanceProfiler.getStats(), entityCounts:{enemies:enemies.length,playerProjectiles:bullets.length,enemyProjectiles:enemyBullets.length,particles:particles.length,effects:visualFx.length} });
window.WolfGame.list=function(){return {enemies:enemyTypes.map((e,i)=>({id:i,name:e.name||e.kind})),weapons:weapons.map((w,i)=>({id:i,name:w.name})),buildings:['barracks','factory','checkpoint','gothic_chapel','command_crypt','radio_bunker','black_sun_keep','iron_foundry','tesla_lab'],obstacles:['clockwork_lift','fortress_lift','vertical_platform','bonus_platform','gothic_step','sandbag','shell_crater'],pickups:['health','ammo','ammo_belt','armor','grenade','gold','gold_idol','gold_watch','gold_reliquary','gold_crown','gold_black_sun']};};
window.WolfGame.help=()=>({spawnEnemy:"WolfGame.spawnEnemy('sniffer'|'нюхач'|'blutschleicher'|'gemein', 90) | WolfGame.spawnEnemy('lightturret'|'heavyturret', 90) | WolfGame.spawnEnemy('hunter'|'shield'|'ss', 90)",spawnWeapon:"WolfGame.spawnWeapon('tesla', 95)",spawnPickup:"WolfGame.spawnPickup('ammo_belt', 90) | WolfGame.spawnPickup('gold_black_sun', 90, {floor:2, value:1320}) | WolfGame.spawnPickup('gold_crown', 90, {floor:2, value:980})",spawnBuilding:"WolfGame.spawnBuilding('black_sun_keep'|'castlevania_keep', 220) | WolfGame.spawnBuilding('radio_bunker'|'iron_foundry'|'tesla_lab'|'gothic_chapel'|'command_crypt', 220)",spawnObstacle:"WolfGame.spawnObstacle('gothic_step', 90) | WolfGame.spawnObstacle('clockwork_lift'|'fortress_lift'|'vertical_platform'|'bonus_platform'|'sandbag'|'shell_crater', 90)",floors:"WolfGame.spawnPickup('health', 90, {floor:0|1|2})",seed:"WolfGame.setSeed(12345); WolfGame.getSeed()",records:"WolfGame.getRecords(); WolfGame.getBestRecord(); WolfGame.clearRecords()",progression:"WolfGame.getAchievements(); WolfGame.getProgress(); WolfGame.clearProgression()",list:"WolfGame.list()",profiling:"WolfGame.setPerformanceProfiling(true); WolfGame.getPerformanceStats(); WolfGame.setPerformanceProfiling(false)"});
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e

const playerTraversalSystem = createPlayerTraversalSystem({ game: gameState, ground: GROUND, width: W });
const { tryClimb, tryDescend, updateStairTraversal } = playerTraversalSystem;

const buildingUpdateSystem = createBuildingUpdateSystem({
 game: gameState, ground: GROUND, width: W, playerBox, getBuildingFloorY, updateStairTraversal, addParticles,
 onPlatformLand: obstacle=>{if(obstacle?.type!=='bypass_route')trackAchievement('platform_landing');}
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
const environmentDestructionSystem = createEnvironmentDestructionSystem({
 game: gameState, ground: GROUND, panzerBlastRadius: PANZER_BLAST_RADIUS,
 getDogPerceptionSystem: () => dogPerceptionSystem,
 addParticles, applyBlast, segmentBlockedByWorld, hurt,
 sfxRocketImpact, sfxExplosion, tone
});
const { detonatePanzerRocket, detonateBarrel } = environmentDestructionSystem;
<<<<<<< HEAD
const teslaGeneratorSystem = createTeslaGeneratorSystem({
 game: gameState, ground: GROUND, applyBlast, segmentBlockedByWorld,
 addParticles, hurt, trackAchievement, tone
});
const damageTeslaGenerator = teslaGeneratorSystem.damageTeslaGenerator;
=======
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e

const enemyProjectileSystem = createEnemyProjectileSystem({
 game: gameState, ground: GROUND, width: W, height: H, getPlayerBox: playerBox,
 getPlayerFloor: () => player.climbTargetY !== null || player.stairBuildingId ? player.y
   : getBuildingFloorY(GROUND, player.floorIndex || 0),
 rectHit, advanceProjectile: advanceEnemyProjectile, segmentBlockedByWorld, segmentBlockedByCover,
 segmentBlockedByClosedDoor, hurt, addParticles, tone, applyBlast, visualRandom: visualRand,
 onExplosion:event=>dogPerceptionSystem?.emitNoise(event)
});

<<<<<<< HEAD
=======
function sfxPanzerLoad(){sweepTone(420,185,.19,'metal',.028);tone(680,.035,'square',.012,.06);}
function sfxRocketFlight(){sweepTone(260,105,.32,'sawtooth',.019);sweepTone(720,330,.24,'triangle',.009,.04);}
function sfxRocketImpact(){sweepTone(380,74,.12,'triangle',.038);tone(58,.15,'square',.026);}
function sfxExplosion(){sweepTone(92,28,.46,'sawtooth',.075);sweepTone(420,58,.32,'triangle',.035,.018);tone(48,.38,'square',.05);}
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
const playerProjectileImpactSystem = createPlayerProjectileImpactSystem({
 game: gameState, ground: GROUND, detonatePanzerRocket, detonateBarrel, addParticles, tone, damageTeslaGenerator, damageExteriorWindow
});
const resolvePlayerProjectileImpact = playerProjectileImpactSystem.resolveWorldImpact;
const playerProjectileSystem = createPlayerProjectileSystem({
 game: gameState, ground: GROUND, width: W, height: H,
 advanceProjectile: advancePlayerProjectile, sweptRect, traceWorldImpact,
 resolveWorldImpact: resolvePlayerProjectileImpact, getRailEnemyHits, classifyEnemyHit,
 damageEnemy, detonatePanzerRocket, canRailPenetrateWorldImpact,
 registerRailObstaclePenetration, filterRailHitsBeforeImpact, registerRailEnemyHit,
 railDamage: RAIL_CANNON_DAMAGE, addParticles, visualRandom: visualRand, random,
 onHeadshot: () => { sfxHeadshot(); trackAchievement('headshot'); },
 onShieldRicochet: ({ x, y, returnedToPlayer, angle }) => {
  visualFx.push({ kind: 'shieldImpact', x, y, angle, returnedToPlayer, life: .34, max: .34 });
  sweepTone(returnedToPlayer ? 620 : 470, returnedToPlayer ? 150 : 210, .14, 'triangle', .042);
  tone(returnedToPlayer ? 820 : 540, .045, 'square', .024);
  notice = returnedToPlayer ? 'ЩИТ ОТРАЗИЛ СНАРЯД · РИКОШЕТ В ВАС' : 'ЩИТ ОТРАЗИЛ СНАРЯД';
  noticeTimer = 2.2;
 }
});
const effectsUpdateSystem = createEffectsUpdateSystem({ game: gameState });
const resolveEnemyHidden = (enemy, pb) => isPlayerHiddenFromEnemy({
 player,covers,enemy,playerBox:pb,peekActive:!!player.peekState?.active,
 isCovered:(sourcePlayer,sourceCovers,enemyX,options)=>isCoveredFromEnemy(sourcePlayer,sourceCovers,enemyX,options),
 isDoorBlocked:segmentBlockedByClosedDoor,
 // Turrets and dogs use actual world occlusion; solid walls and storey slabs block sight.
 isWorldBlocked:[5,6,7].includes(enemy.type)?segmentBlockedByWorld:null
});
const enemyAISystem = createEnemyAISystem({ enemyTypes, ground: GROUND, hiddenBy: resolveEnemyHidden });
const enemyCombatController = createEnemyCombatController({
 game: gameState, ground: GROUND, getPlayerBox: playerBox, randomRange: rand,
 createProjectiles: createEnemyAttackProjectiles, addParticles, tone, sweepTone,
 sfxLauncher, sfxGeist
});
function launchEnemyAttack(enemy){ return enemyCombatController.launchEnemyAttack(enemy); }
const enemyAttackRuntime = createEnemyAttackRuntime({
 hurt,addParticles,tone,sweepTone,sfxTesla,launchEnemyAttack,segmentBlockedByWorld,playerBox,ground:GROUND,random
});
const dogAISystem = createDogAISystem({ random });
const dogPerceptionSystem = createDogPerceptionSystem();
const dogPackSystem = createDogPackSystem();
const enemyUpdateSystem = createEnemyUpdateSystem({
 game:gameState,enemyTypes,aiSystem:enemyAISystem,attackRuntime:enemyAttackRuntime,dogAISystem,dogPerceptionSystem,dogPackSystem,isWorldBlocked:(ax,ay,bx,by,floor,excludeObstacle,ignoredObjects,halfWidth,halfHeight)=>segmentBlockedByWorld(ax,ay,bx,by,floor,excludeObstacle,ignoredObjects,halfWidth,halfHeight),
 ground:GROUND,playerBox,hiddenBy:resolveEnemyHidden,
 hurt,addParticles,sfxGeist,tone,resolveActorCoverCollision,rectHit
});
const playerUpdateSystem = createPlayerUpdateSystem({
  game: gameState,
  keys,
  ground: GROUND,
  tryClimb,
  advanceLadderTraversal: (actor, dt, speed, ground) => { const home=buildings.find(item=>item.id===actor.climbBuildingId); return advanceLadderTraversal(actor, dt, speed, ground, W, 16, home?.floorYs); },
  tone,
  onReloadComplete: () => tone(470,.1,'triangle',.035)
});
const pickupSystem = createPickupSystem({
  game: gameState, rectHit, applyAmmoPickup, collectWeaponPickup,
  playGoldSound: sfxGold, addParticles, tone,
  onPickupCollected:pickup=>{
   if(['gold','gold_idol','gold_watch','gold_reliquary','gold_crown','gold_black_sun'].includes(pickup.kind)){
    trackAchievement('rare_relic');
    const sourceBuilding=buildings.find(building=>building.id===pickup.buildingId&&building.buildingType===6);
    if(sourceBuilding&&Math.abs(pickup.y-((sourceBuilding.floorYs?.[2]??0)-48))<12)trackAchievement('third_floor_relic');
   }
   if(pickup.kind==='weapon'&&unlocked.length===7&&unlocked.every(Boolean))trackAchievement('full_arsenal');
  }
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

const performanceProfiler = createPerformanceProfiler({ capacity: 120 });
<<<<<<< HEAD
createDeveloperConsole({
  windowRef: window,
  game: gameState,
  width: W,
  ground: GROUND,
  enemyTypes,
  weapons,
  spawnEnemy,
  spawnObstacle,
  spawnCover,
  buildingPopulation,
  runSeedManager,
  resetRandomStreams,
  gameplayRandomSystem,
  getActiveSeed: () => activeSeed,
  startGame,
  recordSystem,
  noDamageKillStreak,
  progressionSystem,
  performanceProfiler
});
=======
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
const worldUpdateSystem = createWorldUpdateSystem({profiler:performanceProfiler,systems:{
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
 progression:()=>progressionUpdateSystem.update(),
 hud:updateHudPhase
}});
function updateWorld(dt){ worldUpdateSystem.update(dt); }

const playerActions = createPlayerActions({
 game: gameState, ground: GROUND, width: W,
 randomRange: rand, visualRandomRange: visualRand,
 getPlayerBox: playerBox, getBuildingFloorY,
 segmentBlockedByWorld,
<<<<<<< HEAD
 damageEnemy, damageTeslaGenerator, killEnemy,
=======
 damageEnemy, killEnemy,
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
 sfxLauncher, sfxPanzerLoad, sfxRocketFlight, sfxRailCannon, sfxShot, sfxTesla, sfxGeist,
 tone: (...args) => tone(...args), sweepTone: (...args) => sweepTone(...args), addParticles,
 dogPerceptionSystem,
 onStart: () => startGame(),
 setNotice: (message, duration = 3.5) => { notice = message; noticeTimer = duration; }
<<<<<<< HEAD
=======
});
const { shoot, melee, reload, throwWeapon, throwGrenade, selectWeapon, cycle } = playerActions;
function getAimAngle(){ return playerActions.getAimAngle(); }
function isHidden(){const pb=playerBox(),px=pb.x+pb.w/2,py=player.y-54,pf=getBuildingFloorY(GROUND,player.floorIndex||0);const cover=findPlayerCover(player,covers);const coverHidden=!!cover&&!player.peekState?.active&&(!!cover.high||(player.crouch&&(cover.bush||cover.h>=42)));return coverHidden||pointBlockedByClosedDoor(px,py,pf)}
const hudController = createHudController({ game: gameState, documentRef: document, isHidden });
const updateHud = () => hudController.update();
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

function showOverlay(kind){ return menuController.showOverlay(kind); }
function startGame(){ return menuController.startGame(); }
function togglePause(){ return menuController.togglePause(); }
const inputCommands = createInputCommandBus({keys,handlers:{
 fire:shoot,melee,throwWeapon,pause:togglePause,restart:startGame,switchWeapon:cycle,selectWeapon,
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
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
});
const { shoot, melee, reload, throwWeapon, throwGrenade, selectWeapon, cycle } = playerActions;
function getAimAngle(){ return playerActions.getAimAngle(); }
function isHidden(){const pb=playerBox(),px=pb.x+pb.w/2,py=player.y-54,pf=getBuildingFloorY(GROUND,player.floorIndex||0);const cover=findPlayerCover(player,covers);const coverHidden=!!cover&&!player.peekState?.active&&(!!cover.high||(player.crouch&&(cover.bush||cover.h>=42)));return coverHidden||pointBlockedByClosedDoor(px,py,pf)}
const hudController = createHudController({ game: gameState, documentRef: document, isHidden });
const updateHud = () => hudController.update();
const rendererOptions = { ctx, game: gameState, enemyTypes, width: W, height: H, ground: GROUND,
  playerX: PLAYER_X, rand: visualRand, getAimAngle, getSearchlightPose, isHidden, drawUberMutantSprite };
const renderRuntime = createRenderRuntime(rendererOptions);
const draw = () => renderRuntime.draw();

<<<<<<< HEAD
let menuController = null;
function showOverlay(kind) { return menuController?.showOverlay(kind); }
function startGame() { return menuController?.startGame(); }
function togglePause() { return menuController?.togglePause(); }
const inputRuntime = createInputRuntime({
  canvas, keys, getState: () => state, width: W, height: H, windowRef: window, documentRef: document,
  handlers: { fire: shoot, melee, throwWeapon, pause: togglePause, restart: startGame,
    switchWeapon: cycle, selectWeapon, interact: interactDoor, reload, grenade: throwGrenade,
    descend: tryDescend, climb: tryClimb },
  getAimTarget: angle => {
    const pose = getPlayerMuzzlePose(player, 0, weaponIndex);
    return { x: pose.pivotX + Math.cos(angle) * 500, y: pose.pivotY + Math.sin(angle) * 500 };
  },
  setMouseAim: point => { mouseAim = point; },
  setMouseAimActive: active => { mouseAimActive = active; },
  touchHandlers: { fire: shoot, melee, interact: interactDoor, throwWeapon, climb: tryClimb,
    descend: tryDescend, reload, grenade: throwGrenade, pause: togglePause }
});
player = createPlayerState({ x: PLAYER_X, y: GROUND });
weapons.forEach((weapon, index) => resetWeaponRuntime(weapon, GAME_WEAPONS[index], { reloads: initialWeaponReloads(index) }));
const gameRuntime = createGameRuntime({
  update: updateWorld, draw, getState: () => state,
  setState: value => { gameState.state = value; }, gameState,
  cleanups: [inputRuntime.dispose], performanceProfiler, windowRef: window,
  runSessionOptions: {
    game: gameState, createPlayerState, playerStart: { x: PLAYER_X, y: GROUND },
    runSeedManager, resetRandomStreams, progressionSystem, noDamageKillStreak,
    worldSpawnSystem, dogPerceptionSystem, inputCommands: inputRuntime.commands,
    weapons, weaponDefinitions: GAME_WEAPONS, initialWeaponReloads, resetWeaponRuntime,
    updateHud
  },
  menuOptions: {
    documentRef: document, windowRef: window, screenRef: screen,
    getGameState: () => gameState, recordSystem, progressionSystem, weapons,
    getSoundOn: () => soundOn, setSoundOn: value => { soundOn = !!value; },
    ensureAudio, updateHud
  }
});
gameLifecycle = gameRuntime.gameLifecycle;
menuController = gameRuntime.menuController;
activeRuntime = Object.freeze({ audioRuntime, inputRuntime, renderRuntime, gameRuntime,
  dispose() { gameRuntime.dispose(); activeRuntime = null; } });
return activeRuntime;
}

if (typeof window !== 'undefined') window.bootstrapWolfGame = bootstrapGame;
=======
const viewportController = createViewportController({ shell: $('shell'), windowRef: window });
lifecycleCleanups.push(viewportController.bind());
player=createPlayerState({x:PLAYER_X,y:GROUND});weapons.forEach((weapon,index)=>resetWeaponRuntime(weapon,GAME_WEAPONS[index],{reloads:initialWeaponReloads(index)}));
const simulation=createSimulation({update:updateWorld,shouldUpdate:()=>state==='playing',maxDelta:.05});
const gameLoop = createGameLoop({update:dt=>simulation.update(dt),render:()=>draw(),shouldUpdate:()=>state==='playing',step:1/60,maxFrameDelta:.1,maxSubSteps:6,onFrameTiming:timing=>{performanceProfiler.record('loop.update',timing.updateMs);performanceProfiler.record('loop.render',timing.renderMs);performanceProfiler.record('loop.frame',timing.frameMs);},shouldMeasureFrameTiming:()=>performanceProfiler.enabled});
const runSession = createRunSession({
 game: gameState, createPlayerState, playerStart: { x: PLAYER_X, y: GROUND },
 runSeedManager, resetRandomStreams, progressionSystem, noDamageKillStreak,
 worldSpawnSystem, dogPerceptionSystem, inputCommands,
 weapons, weaponDefinitions: GAME_WEAPONS, initialWeaponReloads, resetWeaponRuntime,
 updateHud
});
const gameLifecycle = createGameLifecycle({getState:()=>state,setState:value=>{gameState.state=value;},resetRun:runSession.reset,loop:gameLoop});
const menuController = createMenuController({
 documentRef: document, windowRef: window, screenRef: screen,
 getGameState: () => gameState, recordSystem, progressionSystem, weapons,
 getSoundOn: () => soundOn, setSoundOn: value => { soundOn = !!value; },
 getGameLifecycle: () => gameLifecycle,
 ensureAudio, draw
});
showOverlay('start');
updateHud();
for(const cleanup of lifecycleCleanups)gameLifecycle.addCleanup(cleanup);
window.WolfGame.dispose=()=>gameLifecycle.dispose();
gameLoop.start();
})();
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e

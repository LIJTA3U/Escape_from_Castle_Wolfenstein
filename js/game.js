import { updatePlayerDeathSequence, updateDeadPlayerFall } from './modules/player/player-death-sequence.js';
import { getBuildingFloorY } from './modules/world/building-geometry.js';
import { weapons as GAME_WEAPONS, enemyTypes as GAME_ENEMY_TYPES } from './modules/core/game-config.js';
import { createWeaponRuntime, resetWeaponRuntime } from './modules/weapons/weapon-runtime.js';
import { createWorldUpdateSystem } from './modules/world/world-update-system.js';
import { createPerformanceProfiler } from './modules/core/performance-profiler.js';
import { createEventJournal } from './modules/core/event-journal.js';
import { createGameState } from './modules/core/game-state.js';
import { createGameSystemGraph } from './modules/core/game-system-graph.js';
import { reportEnemiesToNoise, reportEnemiesToAlarm, reportGeistPresence } from './modules/enemies/enemy-perception.js';
import { createProgressionSystem } from './modules/progression/progression-system.js';
import { createStoryRuntime } from './modules/story/story-runtime.js';
import { createTotenkopfBaseRuntime } from './modules/story/totenkopf-base-system.js';
import { createDogPerceptionSystem } from './modules/enemies/dog-perception.js';
import { createPerceptionEventBus } from './modules/core/perception-event-bus.js';
import { createPlayerSignatureSystem } from './modules/player/player-signature-system.js';
import { createEnvironmentCollisionSystem } from './modules/world/environment-collision-system.js';
import { drawUberMutantSprite } from './modules/enemies/rendering/uber-mutant-renderer.js';
import { sweptRect } from './modules/utils/geometry.js';
import { getSearchlightPose } from './modules/world/spotlight-system.js';
import { getPeekState, getPlayerCombatBox, findPlayerCover } from './modules/world/cover-system.js';
import { createPlayerState } from './modules/player/player-state.js';
import { advanceLadderTraversal, getPlayerRenderPose } from './modules/player/player-controller.js';
import { getPlayerMuzzlePose } from './modules/player/player-combat.js';
import { createHudController } from './modules/ui/hud-controller.js';
import { createWolfensteinHudController } from './modules/ui/wolfenstein-retro-hud.js';
import { createPlayerActions } from './modules/player/player-actions.js';
import { createRandomSystem, createRunSeedManager } from './modules/core/random-system.js';
import { createAudioRuntime as createAudioManager } from './modules/audio/audio-runtime.js';
import { resolveAdaptiveMusicState } from './modules/audio/music-state-director.js';
import { createBattleMusicDirector } from './modules/audio/battle-music-director.js';
import { createRadioAmbienceSystem } from './modules/audio/radio-ambience-system.js';
import { createRenderRuntime } from './modules/rendering/render-runtime.js';
import { createInputRuntime } from './modules/input/input-runtime.js';
import { createGameRuntime } from './modules/core/game-runtime.js';
import { createDeveloperConsole } from './modules/ui/developer-console.js';
import { createComicIntro } from './modules/ui/comic-intro.js';
import { getInitialBlazkowiczRenderMode, persistBlazkowiczRenderMode } from './modules/player/player-sprite-atlas.js';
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
let mouseAim=null,mouseAimActive=false,exitWallBlocked=false,secretWallBlocked=false,blockedOuterDoor=null,gameClock=0,hudTimer=0,nextBuildingDistance=520,buildingSerial=1;
let distance=0,score=0,worldSpeed=0,worldOffset=0,runCharge=0,spawnTimer=1.4,coverTimer=3.1,healthNext=520,flash=0,shake=0;
let enemies=[],covers=[],obstacles=[],pickups=[],bullets=[],enemyBullets=[],hazards=[],particles=[],muzzleFlashes=[],visualFx=[],drops=[],buildings=[],unlocked=[true,false,false,false,false,false,false];
let player=createPlayerState({x:PLAYER_X,y:GROUND}),weaponIndex=0,attackCooldown=0,meleeCooldown=0,damageCooldown=0,notice='',noticeTimer=0,deathSequence=null;
const initialWeaponReloads=index=>[4,3,4,3,0,0,3][index]??0;
const weapons=GAME_WEAPONS.map((definition,index)=>createWeaponRuntime(definition,{reloads:initialWeaponReloads(index)}));
const progressionSystem = createProgressionSystem(); const enemyTypes=GAME_ENEMY_TYPES;
const gameState = createGameState({
  state: { get: () => state, set: value => state = value },
  keys: { get: () => keys, set: value => keys = value },
  mouseAim: { get: () => mouseAim, set: value => mouseAim = value },
  mouseAimActive: { get: () => mouseAimActive, set: value => mouseAimActive = value },
  exitWallBlocked: { get: () => exitWallBlocked, set: value => exitWallBlocked = value },
  secretWallBlocked: { get: () => secretWallBlocked, set: value => secretWallBlocked = value },
  blockedOuterDoor: { get: () => blockedOuterDoor, set: value => blockedOuterDoor = value },
  deathSequence: { get: () => deathSequence, set: value => deathSequence = value },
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
const perceptionEventBus = createPerceptionEventBus();
const dogPerceptionSystem = createDogPerceptionSystem({ autoScent: false });
const playerSignatureSystem = createPlayerSignatureSystem({ eventBus: perceptionEventBus, ground: GROUND });
const emitPerceptionNoise = event => perceptionEventBus.emit({ ...event, type: 'noise' });
const emitPerceptionVisual = event => perceptionEventBus.emit({ ...event, type: 'sight', source: event?.source || 'player' });
perceptionEventBus.subscribe('noise', event => {
  dogPerceptionSystem.emitNoise(event);
  reportEnemiesToNoise(gameState.enemies, event, { ground: GROUND,
    isWorldBlocked: (x1, y1, x2, y2, floorY) => segmentBlockedByWorld(x1, y1, x2, y2, floorY) });
});
perceptionEventBus.subscribe('scent', event => {
  if (event.source === 'player') dogPerceptionSystem.emitScent(event);
});
perceptionEventBus.subscribe('alarm', event => {
  reportEnemiesToAlarm(gameState.enemies, event, { ground: GROUND });
});
perceptionEventBus.subscribe('radio', event => {
  for (const enemy of gameState.enemies) {
    if (!enemy || enemy.dead || Math.abs((enemy.floorY ?? GROUND) - event.floorY) > 180) continue;
    const dx = (enemy.x + (enemy.w || 0) * .5) - event.x;
    if (Math.abs(dx) > event.range) continue;
    enemy.radioDisrupted = event.kind === 'radio-control-destroyed';
    enemy.alerted = true; enemy.awarenessState = 'search'; enemy.lastKnownPlayer = null;
    enemy.investigateX = event.x + Math.sign(dx || 1) * (65 + Math.abs(Math.sin(enemy.x * .019)) * 80);
    enemy.investigateY = event.y; enemy.investigateFloorY = event.floorY;
    enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, Math.min(7, event.ttl));
  }
});
perceptionEventBus.subscribe('supernatural', event => reportGeistPresence(gameState.enemies, event, { ground: GROUND }));

const audioManager = createAudioManager({ isEnabled: () => soundOn, visualRandomRange: visualRand });
const battleMusicDirector = createBattleMusicDirector();
const radioAmbienceSystem = createRadioAmbienceSystem({ game: gameState, getPlayer: () => player,
  playRadioBurst: () => audioManager.sfxRadioChatter(), ground: GROUND, random: () => visualRandomSystem.next() });
const { ensureAudio, tone, sweepTone, sfxRailCannon, sfxShot, sfxTesla, sfxGeist,
  sfxGold, sfxDoor, sfxHeadshot, sfxLauncher, sfxPanzerLoad, sfxRocketFlight,
  sfxRocketImpact, sfxExplosion, sfxDogBark, sfxDogGrowl, sfxDogBite,
  sfxReloadStart, sfxMagazineSwap, sfxEmptyClick, sfxSuppressedShot,
  sfxKnifeDraw, sfxKnifeSwing, sfxKnifeHit } = audioManager;

function rectHit(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function playerBox(){return getPlayerCombatBox(player,player.peekState||{active:false,offsetX:0})}
function playerRenderX(){return getPlayerRenderPose(player,GROUND).x}
function addParticles(x,y,color,n=8){const cap=180;if(particles.length>cap)particles.splice(0,particles.length-cap);for(let i=0;i<Math.min(n,cap-particles.length);i++)particles.push({x,y,vx:visualRand(-3,3),vy:visualRand(-4,1),life:visualRand(.25,.65),max:.65,color,size:visualRand(2,5)})}
const eventJournal = createEventJournal({ capacity: 1600, now: () => gameClock }); eventJournal.record('run-start', { seed: activeSeed });
const storyRuntime = createStoryRuntime({ gameState, progressionSystem, eventJournal, documentRef: document, windowRef: window, playAchievementSound: () => tone(880, .11, 'triangle', .04) });
// Browser shell passes live dependencies into the domain graph.
const gameSystemGraph = createGameSystemGraph({
  game: gameState, width: W, height: H, ground: GROUND, enemyTypes, progressionSystem,
  random, rand, visualRand, rectHit, playerBox, playerRenderX,
  getPlayer: () => player, getDamageCooldown: () => damageCooldown,
  keys, getBuildingFloorY, advanceLadderTraversal, sweptRect,
  addParticles, tone, sweepTone,
  sfxGold, sfxDoor, sfxHeadshot, sfxLauncher, sfxPanzerLoad, sfxRocketFlight,
  sfxRocketImpact, sfxExplosion, sfxTesla, sfxGeist, sfxDogBark, sfxDogGrowl,
  sfxDogBite, sfxMagazineSwap,
  dogPerceptionSystem, perceptionEventBus, emitPerceptionNoise,
  eventJournal, getActiveSeed: () => activeSeed,
  getGameLifecycle: () => gameLifecycle,
  showOverlay: kind => showOverlay(kind), updateHud: () => updateHud(),
  setNotice: (message, duration = 3.5) => { notice = message; noticeTimer = duration; },
  onAchievementUnlocked: achievement => storyRuntime.notifyAchievement(achievement)
});
const {
  coverDestructionSystem, damageCover, damageCoversInBlast, destroyCover, findCoverOnSegment, ensureCoverDurability,
  noDamageKillStreak, progressionUpdateSystem,
  enemySpawnSystem, chooseEnemyType, spawnEnemy, enemyRewardSystem, enemyDeathSystem, killEnemy, damageEnemy,
  buildingPopulation, spawnBuilding, exteriorWindowSystem, damageExteriorWindow, buildingLoot, interactDoor,
  recordSystem, playerDamageController, hurt, trackAchievement,
  playerTraversalSystem, tryClimb, tryDescend, updateStairTraversal, buildingUpdateSystem,
  environmentSpawnSystem, spawnAreaClear, spawnCover, spawnObstacle, spawnEncounter, spawnPickup,
  worldCollisionSystem, pointBlockedByClosedDoor, segmentBlockedByClosedDoor, pointBlockedByBuildingGeometry,
  traceWorldImpact, segmentBlockedByWorld, stealthLightingSystem,
  explosionSystem, applyBlast, environmentDestructionSystem, detonatePanzerRocket, detonateBarrel, destroyObstacle,
  teslaGeneratorSystem, damageTeslaGenerator, radioControlSystem, damageRadioControlCenter,
  enemyProjectileSystem, secretArchiveSystem, damageSecretWall, playerProjectileImpactSystem,
  resolvePlayerProjectileImpact, playerProjectileSystem, effectsUpdateSystem,
  resolveEnemyHidden, enemyAISystem, enemyCombatController, launchEnemyAttack, enemyAttackRuntime,
  dogAISystem, dogPackSystem, enemyBuildingExitQueue, enemyUpdateSystem,
  playerUpdateSystem, pickupSystem, worldSpawnSystem, environmentUpdateSystem
} = gameSystemGraph;

const totenkopfBaseSystem = createTotenkopfBaseRuntime({ game: gameState, spawnBuilding, storyRuntime, perceptionEventBus, ground: GROUND, documentRef: document, addParticles, tone, playExplosion: sfxExplosion, setNotice: (message, duration = 3.5) => { notice = message; noticeTimer = duration; } });

function updatePlayerMotion(frame){ playerUpdateSystem.updateMotion(frame); }
function updateBuildings(frame){buildingUpdateSystem.update(frame)}

function updatePlayerActions({dt}){playerUpdateSystem.updateActionTimers(dt,{fireHeld:!!keys.fire,fire:shoot})}
function updateSpawning({dt}){worldSpawnSystem.updateSpawning(dt);totenkopfBaseSystem.update(dt)}

function updateEnvironment(frame){environmentUpdateSystem.update(frame)}

function updateEnemies(frame){
 player.peekState=getPeekState(player,covers,!!keys.peek);
 const pb=playerBox();frame.playerBox=pb;
 const lighting = stealthLightingSystem.update({ player, game: gameState, covers, buildings, obstacles, visualFx, clock: gameState.gameClock });
 playerSignatureSystem.update(frame.dt, { player, game: gameState, covers, obstacles, lighting });
 // Cover checks: cover must stand between player and threat. The overlap at player position makes full concealment.
 enemyUpdateSystem.update({dt:frame.dt,scroll:frame.scroll,pb,signature:playerSignatureSystem.getState()});
 radioAmbienceSystem.update(frame.dt);
 updateAdaptiveMusic(frame.dt);
}

const environmentCollisionSystem = createEnvironmentCollisionSystem({
 game:gameState,ground:GROUND,rectHit,hurt,detonateBarrel,destroyObstacle,addParticles,tone
});
function resolveEnvironmentCollisions(frame){environmentCollisionSystem.update({playerBox:frame.playerBox||playerBox()})}

function updatePickups({dt,playerBox:pb}){pickupSystem.update({dt,playerBox:pb});}
function updatePlayerProjectiles({dt}){playerProjectileSystem.update(dt);}
function updateEnemyProjectiles({dt,playerBox:pb}){enemyProjectileSystem.update(dt,pb);}
function updateEffects({dt}){effectsUpdateSystem.update(dt);}
let lastMusicState = 'explore';
function updateAdaptiveMusic(dt = 0) {
 const playerFloorY = getBuildingFloorY(GROUND, player.floorIndex || 0);
 const playerCenterX = player.x + player.w * .5;
 const battleActive = battleMusicDirector.update(dt, { gameState: state, enemies,
  enemyBullets, playerX: playerCenterX, playerFloorY,
  playerUnderFire: player.damagePulse > 0 || (player.invuln > 0 && player.damagePulseKind === 'projectile') });
 audioManager.setBattleMusicActive(battleActive);
 const nextState = resolveAdaptiveMusicState({
  gameState: state,
  enemies,
  playerX: playerCenterX,
  playerFloorY
 });
 if (nextState !== lastMusicState) {
  audioManager.setMusicState(nextState);
  lastMusicState = nextState;
 }
}
function updateHudPhase({dt}){
 hudTimer-=dt;
 if(hudTimer<=0){updateHud();hudTimer=.08;}
 if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0){notice='';noticeTimer=0;updateHud();}}
}

const performanceProfiler = createPerformanceProfiler({ capacity: 120 }); const comicIntro = createComicIntro({ windowRef: window, documentRef: document });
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
  performanceProfiler,
  eventJournal,
  documentRef: document,
  getObjectChecks: () => worldCollisionSystem.getObjectChecks(),
  showIntro: () => comicIntro?.show() ?? false, storyDebug: storyRuntime.debug
});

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
 progression:()=>{progressionUpdateSystem.update();if(gameState.mode==='story')storyRuntime.updateDistance(gameState.distance,gameState.mode);},
 hud:updateHudPhase
}});
let lastJournalFloor = 0;
function updateWorld(dt){
 if (updatePlayerDeathSequence(gameState, dt, { updateEffects: effectsUpdateSystem.update, updateHud: updateHudPhase,
   updateDeathFall: step => updateDeadPlayerFall(gameState, step, { ground: GROUND }) })) return;
 const floorBefore = player.floorIndex || 0;
 worldUpdateSystem.update(dt);
 const floorAfter = player.floorIndex || 0;
 if (floorAfter !== floorBefore) eventJournal.record('floor-change',{seed:activeSeed,from:floorBefore,to:floorAfter});
 lastJournalFloor = floorAfter;
}

const playerActions = createPlayerActions({
 game: gameState, ground: GROUND, width: W,
 randomRange: rand, visualRandomRange: visualRand,
 getPlayerBox: playerBox, getBuildingFloorY,
 segmentBlockedByWorld,
 damageEnemy, damageTeslaGenerator, killEnemy,
 sfxLauncher, sfxPanzerLoad, sfxRocketFlight, sfxRailCannon, sfxShot, sfxSuppressedShot,
 sfxReloadStart, sfxEmptyClick, sfxTesla, sfxGeist,
 sfxKnifeDraw, sfxKnifeSwing, sfxKnifeHit,
 tone: (...args) => tone(...args), sweepTone: (...args) => sweepTone(...args), addParticles,
 dogPerceptionSystem,
 emitNoise: event => emitPerceptionNoise(event),
 emitVisual: event => emitPerceptionVisual(event),
 onStart: () => startGame(),
 setNotice: (message, duration = 3.5) => { notice = message; noticeTimer = duration; }
});
const { shoot, melee, toggleMeleeWeapon, reload, throwWeapon, throwGrenade, selectWeapon, cycle } = playerActions;
function getAimAngle(){ return playerActions.getAimAngle(); }
function isHidden(){const pb=playerBox(),px=pb.x+pb.w/2,py=player.y-54,pf=getBuildingFloorY(GROUND,player.floorIndex||0);const cover=findPlayerCover(player,covers);const coverHidden=!!cover&&!player.peekState?.active&&(!!cover.high||(player.crouch&&(cover.bush||cover.h>=42)));return coverHidden||pointBlockedByClosedDoor(px,py,pf)}
const hudController = createHudController({ game: gameState, documentRef: document, isHidden,
 getSignature: () => playerSignatureSystem.getState() });
const wolfensteinHudController = createWolfensteinHudController({ game: gameState, documentRef: document, windowRef: window,
 getSignature: () => playerSignatureSystem.getState(), isHidden });
const updateHud = () => { hudController.update(); wolfensteinHudController.update(); };
const rendererOptions = { ctx, game: gameState, enemyTypes, width: W, height: H, ground: GROUND,
  playerX: PLAYER_X, rand: visualRand, getAimAngle, getSearchlightPose,
  getLightingState: () => stealthLightingSystem.getState(), isHidden, drawUberMutantSprite };
const renderRuntime = createRenderRuntime(rendererOptions);
const playerRenderModeStorage = (() => { try { return window.localStorage; } catch { return null; } })();
const initialPlayerRenderMode = getInitialBlazkowiczRenderMode(window.location?.search || '', playerRenderModeStorage);
renderRuntime.player.setRenderMode(initialPlayerRenderMode);
const playerRenderToggle = $('playerRenderToggle');
const classicPlayerRenderToggle = $('classicPlayerRenderToggle');
const playerRenderToggleButtons = [playerRenderToggle, classicPlayerRenderToggle].filter(Boolean);
function updatePlayerRenderToggle(status = null) {
  const mode = renderRuntime.player.getRenderMode();
  const spriteStatus = status || renderRuntime.player.getSpriteStatus();
  const loading = mode === 'sprite' && spriteStatus === 'loading';
  const label = loading ? 'PLAYER: LOADING' : mode === 'sprite' ? 'PLAYER: SPRITE' : 'PLAYER: CANVAS';
  const title = mode === 'sprite'
    ? 'Сейчас спрайтовый рендерер. Нажми для возврата к Canvas (F3).'
    : 'Сейчас исходная Canvas-рисовка. Нажми для переключения на спрайты (F3).';
  for (const button of playerRenderToggleButtons) {
    button.textContent = label;
    button.dataset.mode = mode;
    button.setAttribute('aria-pressed', String(mode === 'sprite'));
    button.title = spriteStatus === 'failed' ? 'Атлас не загрузился; безопасно используется Canvas.' : title;
    button.disabled = mode !== 'sprite' && spriteStatus === 'failed';
  }
}
function togglePlayerRenderMode() {
  const current = renderRuntime.player.getRenderMode();
  const next = current === 'sprite' ? 'canvas' : 'sprite';
  const result = renderRuntime.player.setRenderMode(next);
  if (!result.ok) {
    updatePlayerRenderToggle('failed');
    return false;
  }
  persistBlazkowiczRenderMode(next, playerRenderModeStorage);
  // Keep the address in sync with the on-screen toggle so an explicit URL override
  // never unexpectedly flips the user's choice back after a refresh.
  try {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('playerSprites', next === 'sprite' ? '1' : '0');
    window.history.replaceState(null, '', nextUrl);
  } catch { /* embedded/file contexts may not expose History API */ }
  updatePlayerRenderToggle();
  return true;
}
updatePlayerRenderToggle();
const playerRenderStatusCleanup = renderRuntime.player.onSpriteStatusChange(status => {
  if (status.failed && renderRuntime.player.getRenderMode() === 'sprite') {
    renderRuntime.player.setRenderMode('canvas');
    persistBlazkowiczRenderMode('canvas', playerRenderModeStorage);
  }
  updatePlayerRenderToggle(status.failed ? 'failed' : status.ready ? 'ready' : 'loading');
});
const onPlayerRenderToggleClick = () => togglePlayerRenderMode();
for (const button of playerRenderToggleButtons) button.addEventListener('click', onPlayerRenderToggleClick);
const onPlayerRenderHotkey = event => {
  if (event.code === 'F3' && !event.repeat) { event.preventDefault(); togglePlayerRenderMode(); }
};
window.addEventListener('keydown', onPlayerRenderHotkey);
const playerRenderToggleCleanup = () => {
  for (const button of playerRenderToggleButtons) button.removeEventListener('click', onPlayerRenderToggleClick);
  window.removeEventListener('keydown', onPlayerRenderHotkey);
  playerRenderStatusCleanup?.();
};
const draw = () => { renderRuntime.draw(); window.WolfGame?.updateDevHud?.(); };

let menuController = null;
function showOverlay(kind, result = null) { return menuController?.showOverlay(kind, result); }
function startGame() { return menuController?.startGame(); }
function togglePause() { return menuController?.togglePause(); }
const inputRuntime = createInputRuntime({
  canvas, keys, getState: () => state, width: W, height: H, windowRef: window, documentRef: document,
  handlers: { fire: shoot, melee, toggleMeleeWeapon, throwWeapon, throwStone: playerActions.throwStone, pause: togglePause, restart: startGame,
    switchWeapon: cycle, selectWeapon, interact: () => totenkopfBaseSystem.handleInteract() || interactDoor(), reload, grenade: throwGrenade,
    descend: tryDescend, climb: tryClimb },
  getAimTarget: angle => {
    const pose = getPlayerMuzzlePose(player, 0, weaponIndex);
    return { x: pose.pivotX + Math.cos(angle) * 500, y: pose.pivotY + Math.sin(angle) * 500 };
  },
  setMouseAim: point => { mouseAim = point; },
  setMouseAimActive: active => { mouseAimActive = active; },
  touchHandlers: { fire: shoot, melee, interact: () => totenkopfBaseSystem.handleInteract() || interactDoor(), throwWeapon, climb: tryClimb,
    descend: tryDescend, reload, grenade: throwGrenade, pause: togglePause }
});
player = createPlayerState({ x: PLAYER_X, y: GROUND });
weapons.forEach((weapon, index) => resetWeaponRuntime(weapon, GAME_WEAPONS[index], { reloads: initialWeaponReloads(index) }));
const gameRuntime = createGameRuntime({
  update: updateWorld, draw, getState: () => state,
  setState: value => { gameState.state = value; }, gameState,
  cleanups: [inputRuntime.dispose, audioManager.dispose, playerRenderToggleCleanup, totenkopfBaseSystem.dispose], performanceProfiler, windowRef: window,
  getPerformanceSnapshot: () => ({ enemies: enemies.length, playerProjectiles: bullets.length, enemyProjectiles: enemyBullets.length, particles: particles.length, effects: visualFx.length, objectChecks: worldCollisionSystem.getObjectChecks(), seed: activeSeed }),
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
    getSoundOn: () => soundOn, setSoundOn: value => { soundOn = !!value; audioManager.setEnabled(soundOn); },
    ensureAudio, pauseAudio: audioManager.pauseMusic, resumeAudio: audioManager.resumeMusic, updateHud,
    onStartMode: storyRuntime.debug.selectMode
  }
});
gameLifecycle = gameRuntime.gameLifecycle;
menuController = gameRuntime.menuController;
activeRuntime = Object.freeze({ audioManager, inputRuntime, renderRuntime, gameRuntime, totenkopfBaseSystem,
  dispose() { storyRuntime.dispose(); gameRuntime.dispose(); activeRuntime = null; } });
return activeRuntime;
}

if (typeof window !== 'undefined') window.bootstrapWolfGame = bootstrapGame;

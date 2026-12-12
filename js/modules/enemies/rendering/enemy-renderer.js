/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
import { getSSRangedWindup, SS_ATTACK_WINDUP, SNIFFER_ATTACK_WINDUP } from '../enemy-attack-system.js';
import { drawMutantModel, drawSnifferModel, drawLooperModel } from './enemy-renderer-mutants.js';
import { drawMachineModel, drawUberMutantModel } from './enemy-renderer-machines.js';
import { drawShieldSoldierModel, drawWehrmachtWeaponModel, drawSoldierModel, drawSoldierCoreModel } from './enemy-renderer-humanoids.js';
import { drawWarDogModel, drawGeistModel } from './enemy-renderer-beasts.js';
import { drawScribeModel } from './enemy-renderer-bosses.js';
import { createGeistSpriteAtlas } from '../geist-sprite-atlas.js';
import { createScribeSpriteAtlas } from '../scribe-sprite-atlas.js';

export const GEIST_BASE_RENDER_SCALE = 0.25;
export const GEIST_RENDER_SCALE = GEIST_BASE_RENDER_SCALE * 1.5;
export const HUNTER_VISUAL_PALETTE = Object.freeze({
  // Keep the exposed body and face on one shared base skin tone. Shading may
  // vary, but the main silhouette must not read as two different creatures.
  skin: '#bfa99d', skinHighlight: '#d2bdae',
  underSuit: '#303a34', chestPlate: '#58614f', chestHighlight: '#879078',
  leather: '#46352d', trousers: '#353d36', trouserPanel: '#51594a',
  kneeArmor: '#747a64', boot: '#171d1e', bootHighlight: '#8c8d78',
  strap: '#292d2a', rivet: '#c0a36e'
});
export function createEnemyRenderer({ ctx: canvasContext, game, enemyTypes, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null }) {
  if (!game || !Array.isArray(enemyTypes)) throw new TypeError('enemy renderer requires game state and enemy types');
  let ctx = canvasContext;
  const geistSpriteAtlas = createGeistSpriteAtlas({ documentRef, consoleRef: globalThis.console });
  const scribeSpriteAtlas = createScribeSpriteAtlas({ documentRef });
  const W = width, H = height, GROUND = ground, PLAYER_X = playerX;
  const document = documentRef;
  let player;
  let enemies;
  let covers;
  let obstacles;
  let pickups;
  let bullets;
  let enemyBullets;
  let hazards;
  let particles;
  let muzzleFlashes;
  let visualFx;
  let drops;
  let buildings;
  let unlocked;
  let weapons;
  let weaponIndex;
  let gameClock;
  let distance;
  let score;
  let worldSpeed;
  let worldOffset;
  let runCharge;
  let spawnTimer;
  let coverTimer;
  let healthNext;
  let flash;
  let shake;
  let notice;
  let state;
  let mouseAim;
  let mouseAimActive;
  let backgroundCanvas = null;
  let frameActive = false;
  const sync = () => {
    if (frameActive) return;
    player = game.player;
    enemies = game.enemies;
    covers = game.covers;
    obstacles = game.obstacles;
    pickups = game.pickups;
    bullets = game.bullets;
    enemyBullets = game.enemyBullets;
    hazards = game.hazards;
    particles = game.particles;
    muzzleFlashes = game.muzzleFlashes;
    visualFx = game.visualFx;
    drops = game.drops;
    buildings = game.buildings;
    unlocked = game.unlocked;
    weapons = game.weapons;
    weaponIndex = game.weaponIndex;
    gameClock = game.gameClock;
    distance = game.distance;
    score = game.score;
    worldSpeed = game.worldSpeed;
    worldOffset = game.worldOffset;
    runCharge = game.runCharge;
    spawnTimer = game.spawnTimer;
    coverTimer = game.coverTimer;
    healthNext = game.healthNext;
    flash = game.flash;
    shake = game.shake;
    notice = game.notice;
    state = game.state;
    mouseAim = game.mouseAim;
    mouseAimActive = game.mouseAimActive;
  };

function drawDynamicGroundShadow(e) {
  const floorY = Number.isFinite(e?.floorY) ? e.floorY : GROUND;
  const lift = Math.max(0, floorY - (Number(e?.y) || floorY));
  const stride = Math.max(0, Math.min(1, Number(e?.walkBlend) || 0));
  // The Hunter and Grenadier silhouettes are wider than their collision boxes.
  // Size the shadow to their actual foot spread and anchor it under the pelvis.
  const footprintWidth = e.type === 3 || e.type === 4 ? 78 : e.w;
  const visualCenterOffset = e.type === 3 || e.type === 4 ? 39 : e.w * 0.5;
  const centerX = e.x + visualCenterOffset + Math.sin((e.runPhase || 0) * 0.5) * stride * 2;
  const scale = Math.max(0.42, 1 - lift / 190);
  const width = Math.max(17, footprintWidth * (0.48 + stride * 0.025)) * scale;
  const height = Math.max(4, footprintWidth * 0.095) * Math.max(0.58, 1 - lift / 260);
  const alpha = Math.max(0.07, (0.34 - lift * 0.00125) * (1 - stride * 0.08));
  ctx.save();
  const shadow = typeof ctx.createRadialGradient === 'function'
    ? ctx.createRadialGradient(centerX, floorY - 1, 1, centerX, floorY - 1, width * 1.25)
    : null;
  if (shadow && typeof shadow.addColorStop === 'function') {
    shadow.addColorStop(0, `rgba(5, 8, 8, ${alpha})`);
    shadow.addColorStop(0.5, `rgba(5, 8, 8, ${alpha * 0.48})`);
    shadow.addColorStop(1, 'rgba(5, 8, 8, 0)');
    ctx.fillStyle = shadow;
  } else {
    ctx.fillStyle = `rgba(5, 8, 8, ${alpha * 0.58})`;
  }
  ctx.beginPath();
  ctx.ellipse(centerX, floorY - 1, width, height, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAttackIndicator(e){
 const ssGrenadeTell=e.type===8&&(e.ssCoverGrenadeTimer||0)>0;
 const grenadierGrenadeTell=e.type===3&&(e.grenadierGrenadeTimer||0)>0;
 const ssKnifeTell=e.type===8&&!ssGrenadeTell&&(e.knifeWindup||0)>0;
 const hasDogTell=e.type===7&&['windup','leap','latched'].includes(e.dogState);
 const hasSnifferTell=e.type===13&&(e.sniffWindup||0)>0;
 const hasMeleeTell=(Number(e.meleeWindup)||0)>0||(Number(e.hunterWindup)||0)>0;
 const hasLooperTell=e.type===9&&((Number(e.leapTellTimer)||0)>0||e.charging||e.leaping);
 const mg42Tell=e.seatedMG42===true&&e.mg42WindingUp===true&&(Number(e.mg42TellTimer)||0)>0;
 if(e.dead||e.stun>0||(!ssGrenadeTell&&!grenadierGrenadeTell&&!ssKnifeTell&&!mg42Tell&&!e.attackPending&&e.aim<=.04&&!e.charging&&!hasDogTell&&!hasSnifferTell&&!hasMeleeTell&&!hasLooperTell))return;
 const snifferTotal=e.sniffVariant==='lungeClaw'?SNIFFER_ATTACK_WINDUP.lungeClaw:SNIFFER_ATTACK_WINDUP.rake;
 const total=mg42Tell?Math.max(.1,Number(e.mg42TellDuration)||6):ssGrenadeTell?SS_ATTACK_WINDUP.coverGrenade:grenadierGrenadeTell?1.35:ssKnifeTell?SS_ATTACK_WINDUP.knife:e.type===7?.34:e.type===11?3.5:e.type===12?1.05:e.type===10?1.9:e.type===8?getSSRangedWindup(e):e.type===13?snifferTotal:(e.type===6||e.type===3)?1.7:e.type===9?.62:e.type===1?1:3.0;
 const progress=mg42Tell?Math.max(0,Math.min(1,1-(Number(e.mg42TellTimer)||0)/total))
  :ssGrenadeTell?Math.max(0,Math.min(1,1-e.ssCoverGrenadeTimer/SS_ATTACK_WINDUP.coverGrenade))
  :grenadierGrenadeTell?Math.max(0,Math.min(1,1-e.grenadierGrenadeTimer/1.35))
  :ssKnifeTell?Math.max(0,Math.min(1,(e.knifeWindup||0)/SS_ATTACK_WINDUP.knife))
  :e.type===13?Math.max(0,Math.min(1,1-(e.sniffWindup||0)/snifferTotal))
  :e.type===7?Math.max(0,Math.min(1,e.dogState==='windup'?1-e.dogWindup/.34:e.dogState==='leap'?1:e.dogState==='latched'?1:0))
  :e.type===4&&e.meleeWindup>0?Math.max(0,Math.min(1,1-e.meleeWindup/.34))
  :e.charging?Math.max(0,Math.min(1,1-e.chargeTimer/.62))
  :e.type===9&&e.leapTellTimer>0?Math.max(0,Math.min(1,1-e.leapTellTimer/.42))
  :e.type===9&&e.leaping?1
  :hasMeleeTell?Math.max(0,Math.min(1,1-(e.meleeWindup||e.hunterWindup||0)/.34))
  :(e.attackPending?1:Math.max(0,Math.min(1,e.aim/total)));
 const x=e.x+e.w*.5-24,y=e.y-e.h-(e.type===11?72:e.type===13?27:19);
 ctx.save();ctx.fillStyle='#171d20';ctx.fillRect(x,y,48,7);
 ctx.fillStyle=mg42Tell||ssGrenadeTell||grenadierGrenadeTell?'#e9a34a':ssKnifeTell?'#df6658':(e.attackPending||e.charging||e.type===13)?'#ff795f':'#f2ce78';
 ctx.fillRect(x+1,y+1,46*progress,5);ctx.strokeStyle='#e9d6a4';ctx.lineWidth=1;ctx.strokeRect(x,y,48,7);
 if(mg42Tell){ctx.fillStyle='#ffd17c';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText(`MG 42 · ОГОНЬ ЧЕРЕЗ ${e.mg42TellTimer.toFixed(1)}s`,x+24,y-4);}
 else if(ssGrenadeTell){ctx.fillStyle='#ffd17c';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText(`Pz.GRANATE ${e.ssCoverGrenadeTimer.toFixed(1)}s`,x+24,y-4);}
 else if(grenadierGrenadeTell){ctx.fillStyle='#ffd17c';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText(`ГРАНАТА ЗА УКРЫТИЕ ${e.grenadierGrenadeTimer.toFixed(1)}s`,x+24,y-4);}
 else if(ssKnifeTell){ctx.fillStyle='#ffc0a7';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText('SS-KNIFE',x+24,y-4);}
 ctx.restore();
}

function drawStunBadge(e){
 if(e.stun<=0)return;const x=e.x+e.w*.55,y=e.y-e.h-24+Math.sin(gameClock*9)*3;ctx.save();ctx.globalAlpha=Math.min(1,e.stun*1.7);ctx.fillStyle='#f2d47e';ctx.strokeStyle='#3d3322';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#453a2c';ctx.font='bold 15px Consolas';ctx.textAlign='center';ctx.fillText('★',x,y+5);ctx.strokeStyle='#f7dc8d';ctx.lineWidth=2;for(let i=0;i<3;i++){const a=gameClock*5+i*2.1;ctx.beginPath();ctx.arc(x+Math.cos(a)*20,y-3+Math.sin(a)*5,3,0,Math.PI*2);ctx.stroke();}ctx.restore();
}

function drawMutant(...args) { return drawMutantModel(...args, getEnemyModelScope()); }

function drawMachine(...args) { return drawMachineModel(...args, getEnemyModelScope()); }

function drawUberMutant(...args) { return drawUberMutantModel(...args, getEnemyModelScope()); }

function drawShieldSoldier(...args) { return drawShieldSoldierModel(...args, getEnemyModelScope()); }

function drawWehrmachtWeapon(...args) { return drawWehrmachtWeaponModel(...args, getEnemyModelScope()); }


function drawSniffer(...args) { return drawSnifferModel(...args, getEnemyModelScope()); }
function drawAwarenessIndicator(e){
 const state=e.awarenessState;
 if(e.dead||!['suspicion','search','alert'].includes(state))return;
 const style=state==='suspicion'?{color:'#e7bb62',glyph:'?'}:state==='search'?{color:'#f0d47b',glyph:'…'}:{color:'#ed675c',glyph:'!'};
 // Awareness badges stay outside the silhouette, level with the head.
 // Flip them to the left only when the enemy is close to the right viewport edge.
 const rightX=e.x+e.w+5;
 const x=rightX+9<=W?rightX:e.x-5;
 const y=e.y-e.h+8;
 ctx.save();ctx.globalAlpha=.9;ctx.fillStyle='rgba(15,21,24,.86)';ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=style.color;ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=style.color;ctx.font='bold 11px Consolas';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(style.glyph,x,y+.5);ctx.restore();
}
function drawSoldier(...args) { return drawSoldierModel(...args, getEnemyModelScope()); }

function drawSoldierCore(...args) { return drawSoldierCoreModel(...args, getEnemyModelScope()); }

const LOPER_PALETTE = Object.freeze({
 bodyShadow: '#303733', flesh: '#777b70', fleshLight: '#9a9d8e', fleshHighlight: '#bbbba8',
 ribShadow: '#343b36', seam: '#a9aa98', neckShadow: '#42483f', face: '#929284', brow: '#454b43',
 eyeSocket: '#151a17', eyeGlint: '#c7a56c', nose: '#77796d', mouth: '#111512', gum: '#756057', teeth: '#d0c4a7', jaw: '#62665a', faceSeam: '#3d433b',
 armor: '#202c33', armorLight: '#4a5a61', rivet: '#87918e', armorEdge: '#718087',
 arm: '#858879', armHighlight: '#b1b29e', wrist: '#25333a', wristMetal: '#929f9d', hand: '#858677', handHighlight: '#b3b09a',
 discShadow: '#101a20', discEdge: '#34464e', discPanel: '#1c3039', discRim: '#91aeb7', coil: '#5f9eae',
 electric: '#76d8ff', fastener: '#a8b9b9'
});

function drawLooper(...args) { return drawLooperModel(...args, getEnemyModelScope()); }

function drawWarDog(...args) { return drawWarDogModel(...args, getEnemyModelScope()); }

function drawGeist(...args) { return drawGeistModel(...args, getEnemyModelScope()); }
function drawScribe(...args) { return drawScribeModel(...args, getEnemyModelScope()); }
  function getEnemyModelScope() {
    return {
      ctx, W, H, GROUND, PLAYER_X, document, rand, getAimAngle, getSearchlightPose, isHidden, drawUberMutantSprite, enemyTypes,
      player, enemies, covers, obstacles, pickups, bullets, enemyBullets, hazards, particles, muzzleFlashes, visualFx, drops, buildings,
      unlocked, weapons, weaponIndex, gameClock, distance, score, worldSpeed, worldOffset, runCharge, spawnTimer, coverTimer, healthNext, flash, LOPER_PALETTE, geistSpriteAtlas,
      shake, notice, state, mouseAim, mouseAimActive, HUNTER_VISUAL_PALETTE, GEIST_RENDER_SCALE, SNIFFER_ATTACK_WINDUP,
      drawDynamicGroundShadow, drawAttackIndicator, drawStunBadge, drawAwarenessIndicator, scribeSpriteAtlas,
      drawMutant, drawMachine, drawUberMutant, drawShieldSoldier, drawWehrmachtWeapon, drawSniffer, drawSoldier, drawSoldierCore,
      drawLooper, drawWarDog, drawGeist, drawScribe
    };
  }

  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawAttackIndicator( ...args ) { sync(); return drawAttackIndicator(...args); },
    drawStunBadge( ...args ) { sync(); return drawStunBadge(...args); },
    drawMutant( ...args ) { sync(); return drawMutant(...args); },
    drawMachine( ...args ) { sync(); return drawMachine(...args); },
    drawUberMutant( ...args ) { sync(); return drawUberMutant(...args); },
    drawSoldier( ...args ) { sync(); return drawSoldier(...args); },
    drawLooper( ...args ) { sync(); return drawLooper(...args); },
    drawWarDog( ...args ) { sync(); return drawWarDog(...args); },
    drawGeist( ...args ) { sync(); return drawGeist(...args); },
    drawScribe( ...args ) { sync(); return drawScribe(...args); } });
}

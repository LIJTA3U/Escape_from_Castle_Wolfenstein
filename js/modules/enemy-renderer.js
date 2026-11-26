/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
import { getSSRangedWindup, SS_ATTACK_WINDUP, SNIFFER_ATTACK_WINDUP } from './enemy-attack-system.js';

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
 if(e.dead||e.stun>0||(!ssGrenadeTell&&!grenadierGrenadeTell&&!ssKnifeTell&&!e.attackPending&&e.aim<=.04&&!e.charging&&!hasDogTell&&!hasSnifferTell))return;
 const snifferTotal=e.sniffVariant==='lungeClaw'?SNIFFER_ATTACK_WINDUP.lungeClaw:SNIFFER_ATTACK_WINDUP.rake;
 const total=ssGrenadeTell?SS_ATTACK_WINDUP.coverGrenade:grenadierGrenadeTell?1.35:ssKnifeTell?SS_ATTACK_WINDUP.knife:e.type===7?.34:e.type===11?3.5:e.type===12?1.05:e.type===10?1.9:e.type===8?getSSRangedWindup(e):e.type===13?snifferTotal:(e.type===6||e.type===3)?1.7:e.type===9?.62:e.type===1?1:3.0;
 const progress=ssGrenadeTell?Math.max(0,Math.min(1,1-e.ssCoverGrenadeTimer/SS_ATTACK_WINDUP.coverGrenade))
  :grenadierGrenadeTell?Math.max(0,Math.min(1,1-e.grenadierGrenadeTimer/1.35))
  :ssKnifeTell?Math.max(0,Math.min(1,(e.knifeWindup||0)/SS_ATTACK_WINDUP.knife))
  :e.type===13?Math.max(0,Math.min(1,1-(e.sniffWindup||0)/snifferTotal))
  :e.type===7?Math.max(0,Math.min(1,e.dogState==='windup'?1-e.dogWindup/.34:e.dogState==='leap'?1:e.dogState==='latched'?1:0))
  :e.type===4&&e.meleeWindup>0?Math.max(0,Math.min(1,1-e.meleeWindup/.34))
  :e.charging?Math.max(0,Math.min(1,1-e.chargeTimer/.62))
  :(e.attackPending?1:Math.max(0,Math.min(1,e.aim/total)));
 const x=e.x+e.w*.5-24,y=e.y-e.h-(e.type===11?72:e.type===13?27:19);
 ctx.save();ctx.fillStyle='#171d20';ctx.fillRect(x,y,48,7);
 ctx.fillStyle=ssGrenadeTell||grenadierGrenadeTell?'#e9a34a':ssKnifeTell?'#df6658':(e.attackPending||e.charging||e.type===13)?'#ff795f':'#f2ce78';
 ctx.fillRect(x+1,y+1,46*progress,5);ctx.strokeStyle='#e9d6a4';ctx.lineWidth=1;ctx.strokeRect(x,y,48,7);
 if(ssGrenadeTell){ctx.fillStyle='#ffd17c';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText(`Pz.GRANATE ${e.ssCoverGrenadeTimer.toFixed(1)}s`,x+24,y-4);}
 else if(grenadierGrenadeTell){ctx.fillStyle='#ffd17c';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText(`ГРАНАТА ЗА УКРЫТИЕ ${e.grenadierGrenadeTimer.toFixed(1)}s`,x+24,y-4);}
 else if(ssKnifeTell){ctx.fillStyle='#ffc0a7';ctx.font='bold 8px Consolas';ctx.textAlign='center';ctx.fillText('SS-KNIFE',x+24,y-4);}
 ctx.restore();
}

function drawStunBadge(e){
 if(e.stun<=0)return;const x=e.x+e.w*.55,y=e.y-e.h-24+Math.sin(gameClock*9)*3;ctx.save();ctx.globalAlpha=Math.min(1,e.stun*1.7);ctx.fillStyle='#f2d47e';ctx.strokeStyle='#3d3322';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#453a2c';ctx.font='bold 15px Consolas';ctx.textAlign='center';ctx.fillText('★',x,y+5);ctx.strokeStyle='#f7dc8d';ctx.lineWidth=2;for(let i=0;i<3;i++){const a=gameClock*5+i*2.1;ctx.beginPath();ctx.arc(x+Math.cos(a)*20,y-3+Math.sin(a)*5,3,0,Math.PI*2);ctx.stroke();}ctx.restore();
}

function drawMutant(e){
  drawDynamicGroundShadow(e);
 const x=e.x,y=e.y,brute=e.type===3,p=e.attackPhase||0;ctx.save();
 const bob=Math.sin(p*4)*1.5;ctx.translate(0,bob);
 if(brute){
  // Rebuilt grenadier: one coherent head, a single neck, a plated torso and an integrated forearm launcher.
  // Dark olive/ochre bio-armor replaces the old reddish duplicate-face palette.
  ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(x+18,y-51);ctx.lineTo(x+64,y-52);ctx.lineTo(x+67,y-35);ctx.lineTo(x+56,y-29);ctx.lineTo(x+25,y-30);ctx.lineTo(x+14,y-38);ctx.closePath();ctx.fill();
  ctx.fillStyle='#9c8976';ctx.beginPath();ctx.moveTo(x+9,y-82);ctx.lineTo(x+16,y-99);ctx.lineTo(x+29,y-105);ctx.lineTo(x+52,y-103);ctx.lineTo(x+71,y-84);ctx.lineTo(x+67,y-43);ctx.lineTo(x+12,y-43);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b6a18b';ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.lineTo(x+29,y-99);ctx.lineTo(x+50,y-97);ctx.lineTo(x+62,y-81);ctx.lineTo(x+56,y-55);ctx.lineTo(x+21,y-56);ctx.closePath();ctx.fill();
  // Scarred, asymmetrical chest tissue with experimental sutures instead of a robot breastplate.
  ctx.fillStyle='#6f5d51';ctx.beginPath();ctx.moveTo(x+24,y-91);ctx.quadraticCurveTo(x+38,y-101,x+56,y-89);ctx.lineTo(x+55,y-61);ctx.quadraticCurveTo(x+39,y-55,x+24,y-64);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a98c77';ctx.beginPath();ctx.moveTo(x+27,y-88);ctx.quadraticCurveTo(x+39,y-96,x+51,y-87);ctx.lineTo(x+48,y-70);ctx.quadraticCurveTo(x+38,y-65,x+27,y-72);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#563a37';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+29,y-83);ctx.lineTo(x+37,y-78);ctx.lineTo(x+33,y-70);ctx.moveTo(x+47,y-88);ctx.lineTo(x+44,y-79);ctx.lineTo(x+51,y-73);ctx.stroke();
  ctx.strokeStyle='#d4b69c';ctx.lineWidth=1.2;for(let q=0;q<4;q++){ctx.beginPath();ctx.moveTo(x+28+q*7,y-91);ctx.lineTo(x+25+q*7,y-86);ctx.stroke();}
  ctx.fillStyle='#4b3331';ctx.beginPath();ctx.ellipse(x+39,y-62,7,4,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#c6a188';ctx.beginPath();ctx.arc(x+39,y-62,2.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#ad806d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+18,y-76);ctx.bezierCurveTo(x+8,y-64,x+18,y-53,x+27,y-52);ctx.moveTo(x+58,y-75);ctx.bezierCurveTo(x+72,y-66,x+68,y-54,x+58,y-50);ctx.stroke();
  ctx.strokeStyle='#c2a087';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+20,y-73);ctx.lineTo(x+15,y-65);ctx.lineTo(x+24,y-58);ctx.moveTo(x+60,y-72);ctx.lineTo(x+67,y-63);ctx.lineTo(x+59,y-56);ctx.stroke();
  ctx.fillStyle='#5a2928';ctx.beginPath();ctx.arc(x+22,y-83,3.2,0,Math.PI*2);ctx.arc(x+60,y-82,2.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d0a08b';ctx.beginPath();ctx.arc(x+22,y-83,1.1,0,Math.PI*2);ctx.arc(x+60,y-82,1,0,Math.PI*2);ctx.fill();
  // Single oversized mutant skull with a sloped cranium, brow ridge, asymmetrical eyes and split jaw.
  ctx.fillStyle='#a39b7e';ctx.beginPath();ctx.moveTo(x+19,y-106);ctx.lineTo(x+15,y-124);ctx.quadraticCurveTo(x+18,y-148,x+39,y-151);ctx.quadraticCurveTo(x+61,y-149,x+64,y-128);ctx.lineTo(x+59,y-105);ctx.lineTo(x+51,y-91);ctx.lineTo(x+29,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#62604f';ctx.beginPath();ctx.moveTo(x+17,y-130);ctx.lineTo(x+28,y-146);ctx.lineTo(x+42,y-140);ctx.lineTo(x+58,y-147);ctx.lineTo(x+65,y-128);ctx.lineTo(x+57,y-119);ctx.lineTo(x+24,y-120);ctx.closePath();ctx.fill();
  ctx.fillStyle='#191e1a';ctx.beginPath();ctx.ellipse(x+31,y-126,7,5,-.12,0,Math.PI*2);ctx.ellipse(x+50,y-127,6,5,.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e5bd68';ctx.beginPath();ctx.arc(x+31,y-126,2.6,0,Math.PI*2);ctx.arc(x+50,y-127,2.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#353b31';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+22,y-135);ctx.lineTo(x+38,y-132);ctx.moveTo(x+44,y-133);ctx.lineTo(x+59,y-138);ctx.stroke();
  ctx.fillStyle='#85836b';ctx.beginPath();ctx.moveTo(x+40,y-122);ctx.lineTo(x+34,y-108);ctx.lineTo(x+45,y-105);ctx.lineTo(x+51,y-114);ctx.closePath();ctx.fill();
  ctx.fillStyle='#292c26';ctx.beginPath();ctx.moveTo(x+25,y-103);ctx.quadraticCurveTo(x+40,y-112,x+57,y-101);ctx.lineTo(x+52,y-91);ctx.lineTo(x+31,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#ded1b5';for(let q=0;q<6;q++)ctx.fillRect(x+30+q*4,y-101+(q%2)*2,2.5,6);
  ctx.strokeStyle='#b9a17c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+20,y-119);ctx.lineTo(x+27,y-111);ctx.lineTo(x+23,y-103);ctx.moveTo(x+58,y-119);ctx.lineTo(x+54,y-108);ctx.stroke();
  ctx.fillStyle='#b5a47b';for(const [rx,ry] of [[18,-133],[61,-132],[23,-96],[56,-96]]){ctx.beginPath();ctx.arc(x+rx,y+ry,2.3,0,Math.PI*2);ctx.fill();}
  // Neck collar and segmented shoulder armor.
  ctx.fillStyle='#343b32';ctx.fillRect(x+25,y-59,31,13);ctx.fillStyle='#8d9476';ctx.fillRect(x+17,y-65,13,13);ctx.fillRect(x+53,y-66,14,14);
  // Left arm is a heavy claw; right arm is visibly fused to a steel grenade launcher.
  ctx.strokeStyle='#9c8875';ctx.lineWidth=22;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+18,y-77);ctx.lineTo(x+3,y-59);ctx.lineTo(x-5,y-49);ctx.stroke();
  // Small, riveted elbow guard and a reinforced cuff protect the exposed claw arm.
  ctx.fillStyle='#303a34';ctx.beginPath();ctx.moveTo(x-5,y-65);ctx.lineTo(x+8,y-62);ctx.lineTo(x+12,y-53);ctx.lineTo(x+4,y-46);ctx.lineTo(x-8,y-51);ctx.closePath();ctx.fill();
  ctx.fillStyle='#78816d';ctx.beginPath();ctx.moveTo(x-3,y-63);ctx.lineTo(x+5,y-60);ctx.lineTo(x+7,y-54);ctx.lineTo(x+1,y-51);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-5,y-56);ctx.lineTo(x+5,y-53);ctx.stroke();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+1,y-58,1.5,0,Math.PI*2);ctx.arc(x+5,y-54,1.3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#333b3d';ctx.fillRect(x-37,y-58,35,18);ctx.fillStyle='#6d7778';ctx.fillRect(x-34,y-61,31,8);ctx.fillStyle='#20282b';ctx.fillRect(x-5,y-57,13,15);
  ctx.fillStyle='#171e21';ctx.fillRect(x-39,y-55,31,11);ctx.fillStyle='#9aa39d';ctx.fillRect(x-35,y-63,5,5);ctx.fillRect(x-18,y-63,5,5);ctx.fillStyle='#0b1012';ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#87918d';ctx.fillRect(x-37,y-59,24,3);ctx.fillStyle='#111719';ctx.beginPath();ctx.arc(x-40,y-49,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();
  ctx.strokeStyle='#a18b78';ctx.lineWidth=18;ctx.beginPath();ctx.moveTo(x+62,y-77);ctx.lineTo(x+76,y-58);ctx.lineTo(x+78,y-38);ctx.stroke();
  // Layered shoulder and forearm plates follow the launcher-side arm without
  // hiding the biological hand or changing the Grenadier's collision bounds.
  ctx.fillStyle='#303a34';ctx.beginPath();ctx.moveTo(x+57,y-82);ctx.lineTo(x+69,y-79);ctx.lineTo(x+75,y-68);ctx.lineTo(x+66,y-62);ctx.lineTo(x+56,y-70);ctx.closePath();ctx.fill();
  ctx.fillStyle='#77816d';ctx.beginPath();ctx.moveTo(x+60,y-79);ctx.lineTo(x+68,y-76);ctx.lineTo(x+71,y-69);ctx.lineTo(x+65,y-66);ctx.closePath();ctx.fill();
  ctx.fillStyle='#343d3a';ctx.beginPath();ctx.moveTo(x+70,y-51);ctx.lineTo(x+82,y-49);ctx.lineTo(x+84,y-41);ctx.lineTo(x+73,y-38);ctx.lineTo(x+68,y-43);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+71,y-48);ctx.lineTo(x+81,y-45);ctx.moveTo(x+61,y-74);ctx.lineTo(x+70,y-71);ctx.stroke();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+73,y-73,1.6,0,Math.PI*2);ctx.arc(x+78,y-45,1.4,0,Math.PI*2);ctx.fill();
  // Exposed Winter-Soldier-style prosthetic rails run under the integrated cannon.
  // Layered titanium plates, piston rods and braided power cable make the arm read
  // as a mechanical limb rather than a gun simply strapped to organic flesh.
  ctx.strokeStyle='#151d20';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+65,y-72);ctx.lineTo(x+73,y-56);ctx.lineTo(x+76,y-42);ctx.stroke();
  ctx.strokeStyle='#9ca9a2';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(x+64,y-73);ctx.lineTo(x+72,y-57);ctx.lineTo(x+75,y-42);ctx.stroke();
  ctx.strokeStyle='#64736f';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(x+69,y-72);ctx.lineTo(x+76,y-57);ctx.lineTo(x+79,y-43);ctx.stroke();
  ctx.fillStyle='#263236';ctx.beginPath();ctx.moveTo(x+57,y-69);ctx.lineTo(x+69,y-66);ctx.lineTo(x+76,y-53);ctx.lineTo(x+70,y-47);ctx.lineTo(x+61,y-53);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a5afa7';ctx.beginPath();ctx.moveTo(x+60,y-67);ctx.lineTo(x+67,y-64);ctx.lineTo(x+71,y-55);ctx.lineTo(x+67,y-52);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#d0b47d';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+61,y-66);ctx.lineTo(x+68,y-63);ctx.moveTo(x+65,y-57);ctx.lineTo(x+71,y-54);ctx.stroke();
  // Articulated knuckle collars, recessed bolts and a ribbed cable into the cannon breech.
  for(const [bx,by] of [[63,-74],[70,-59],[77,-44]]){ctx.fillStyle='#11191d';ctx.beginPath();ctx.arc(x+bx,y+by,3.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d0b47d';ctx.beginPath();ctx.arc(x+bx,y+by,1.15,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#202a2d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+80,y-65);ctx.bezierCurveTo(x+92,y-61,x+89,y-48,x+82,y-43);ctx.stroke();
  ctx.strokeStyle='#899791';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+81,y-64);ctx.bezierCurveTo(x+90,y-59,x+87,y-49,x+81,y-44);ctx.stroke();
  ctx.fillStyle='#596865';ctx.fillRect(x+82,y-61,5,4);ctx.fillRect(x+84,y-53,5,4);ctx.fillRect(x+82,y-46,5,4);
  // Cannon feed block and heat-sink ribs sit above the forearm receiver.
  ctx.fillStyle='#192327';ctx.fillRect(x+65,y-38,19,9);ctx.fillStyle='#87938c';ctx.fillRect(x+68,y-37,13,2);
  ctx.strokeStyle='#b0b8a9';ctx.lineWidth=1;for(let rib=0;rib<4;rib++){ctx.beginPath();ctx.moveTo(x+67+rib*4,y-35);ctx.lineTo(x+67+rib*4,y-30);ctx.stroke();}
  ctx.fillStyle='#b99a84';ctx.beginPath();ctx.arc(x+78,y-33,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#765b4e';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+74,y-36);ctx.lineTo(x+80,y-31);ctx.lineTo(x+75,y-27);ctx.stroke();
  // Massive, broad mutant pelvis and thighs: scarred flesh and stretched skin,
  // with only a few crude surgical braces. The original feet/floor anchor and
  // sprite footprint stay unchanged; the extra volume is kept inside x+8..x+75.
  const gaitPhase=(e.runPhase||0), walk=Math.max(0,Math.min(1,e.walkBlend||0));
  const strideA=Math.sin(gaitPhase)*6.4*walk, strideB=Math.sin(gaitPhase+Math.PI)*6.4*walk;
  const liftA=Math.max(0,Math.cos(gaitPhase))*4.6*walk, liftB=Math.max(0,Math.cos(gaitPhase+Math.PI))*4.6*walk;
  ctx.fillStyle='#51413b';ctx.beginPath();ctx.moveTo(x+12,y-53);ctx.quadraticCurveTo(x+37,y-63,x+68,y-51);ctx.lineTo(x+73,y-34);ctx.quadraticCurveTo(x+62,y-25,x+40,y-27);ctx.quadraticCurveTo(x+18,y-24,x+10,y-38);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a68d78';ctx.beginPath();ctx.moveTo(x+16,y-51);ctx.quadraticCurveTo(x+36,y-59,x+63,y-49);ctx.lineTo(x+66,y-37);ctx.quadraticCurveTo(x+56,y-30,x+43,y-34);ctx.quadraticCurveTo(x+23,y-28,x+15,y-40);ctx.closePath();ctx.fill();
  // Overlapping muscle masses keep the thighs attached through the full stride cycle.
  const drawMutantLeg=(hipX,stride,lift,front)=>{
    const kneeX=hipX+stride*.48, ankleX=hipX+stride*.74;
    const kneeY=y-19-lift*.35, ankleY=y-5-lift;
    ctx.fillStyle=front?'#746254':'#806b5b';ctx.beginPath();
    ctx.moveTo(hipX-14,y-43);ctx.quadraticCurveTo(hipX-19,y-34,hipX-15,y-25);
    ctx.quadraticCurveTo(kneeX-14,kneeY+6,kneeX-9,kneeY+8);
    ctx.quadraticCurveTo(kneeX+4,kneeY+12,kneeX+12,kneeY+4);
    ctx.quadraticCurveTo(hipX+15,y-32,hipX+13,y-43);ctx.closePath();ctx.fill();
    ctx.fillStyle=front?'#b39a82':'#9d826d';ctx.beginPath();
    ctx.moveTo(hipX-10,y-40);ctx.quadraticCurveTo(hipX-15,y-30,kneeX-8,kneeY+2);
    ctx.quadraticCurveTo(kneeX-2,kneeY+10,kneeX+8,kneeY+2);
    ctx.quadraticCurveTo(hipX+12,y-31,hipX+9,y-41);ctx.closePath();ctx.fill();
    // Thick knee folds, bruising and sutures make the shape biological, not robotic.
    ctx.fillStyle='#695448';ctx.beginPath();ctx.ellipse(kneeX,kneeY+3,11,9,.08,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#c1a58e';ctx.beginPath();ctx.ellipse(kneeX-1,kneeY+1,7,5,-.15,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#4c3533';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(kneeX-7,kneeY-1);ctx.lineTo(kneeX-2,kneeY+4);ctx.lineTo(kneeX+5,kneeY+1);ctx.stroke();
    // Compact knee caps and shin splints: biological joints remain visible at
    // the edges, while the central plates add a field-issued armour silhouette.
    ctx.fillStyle='#303a34';ctx.beginPath();ctx.moveTo(kneeX-9,kneeY-4);ctx.lineTo(kneeX+6,kneeY-5);ctx.lineTo(kneeX+10,kneeY+2);ctx.lineTo(kneeX+4,kneeY+8);ctx.lineTo(kneeX-8,kneeY+6);ctx.closePath();ctx.fill();
    ctx.fillStyle='#849078';ctx.beginPath();ctx.moveTo(kneeX-6,kneeY-3);ctx.lineTo(kneeX+5,kneeY-4);ctx.lineTo(kneeX+7,kneeY+1);ctx.lineTo(kneeX+1,kneeY+5);ctx.lineTo(kneeX-6,kneeY+4);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.2;ctx.strokeRect(kneeX-4,kneeY-2,7,5);
    ctx.fillStyle='#c0a36e';ctx.fillRect(kneeX-7,kneeY-1,2,2);ctx.fillRect(kneeX+6,kneeY+3,2,2);
    ctx.fillStyle='#76584e';ctx.beginPath();ctx.moveTo(kneeX-8,kneeY+8);ctx.quadraticCurveTo(ankleX-13,ankleY-2,ankleX-9,ankleY+4);
    ctx.lineTo(ankleX+9,ankleY+4);ctx.quadraticCurveTo(ankleX+10,ankleY-4,kneeX+8,kneeY+7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#a47b6b';ctx.beginPath();ctx.moveTo(kneeX-5,kneeY+9);ctx.quadraticCurveTo(ankleX-8,ankleY-1,ankleX-6,ankleY+3);
    ctx.lineTo(ankleX+6,ankleY+3);ctx.quadraticCurveTo(ankleX+8,ankleY-2,kneeX+5,kneeY+8);ctx.closePath();ctx.fill();
    ctx.fillStyle='#343d3a';ctx.beginPath();ctx.moveTo(kneeX-4,kneeY+9);ctx.lineTo(ankleX-5,ankleY+1);ctx.lineTo(ankleX+6,ankleY+1);ctx.lineTo(kneeX+5,kneeY+10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#77816d';ctx.beginPath();ctx.moveTo(kneeX-1,kneeY+8);ctx.lineTo(ankleX-2,ankleY+3);ctx.lineTo(ankleX+3,ankleY+3);ctx.lineTo(kneeX+2,kneeY+9);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(kneeX-6,kneeY+11);ctx.lineTo(ankleX+7,ankleY+5);ctx.stroke();
    // Crude hospital staples and discoloured injection marks.
    ctx.strokeStyle='#d1b39a';ctx.lineWidth=1.3;for(let q=0;q<3;q++){ctx.beginPath();ctx.moveTo(hipX-4+q*4,y-35);ctx.lineTo(hipX-2+q*4,y-32);ctx.stroke();}
    ctx.fillStyle='#4b3434';ctx.beginPath();ctx.arc(ankleX+6,ankleY-1,2.2,0,Math.PI*2);ctx.fill();
    // Broad battered boot; sole stays flush with the same y floor anchor.
    ctx.fillStyle='#262321';ctx.beginPath();ctx.moveTo(ankleX-10,ankleY+2);ctx.lineTo(ankleX+8,ankleY+1);ctx.lineTo(ankleX+13,y-7-lift);ctx.lineTo(ankleX+15,y-2-lift);ctx.lineTo(ankleX+10,y-1-lift);ctx.lineTo(ankleX-11,y-1-lift);ctx.closePath();ctx.fill();
    ctx.fillStyle='#786052';ctx.beginPath();ctx.moveTo(ankleX-5,ankleY+2);ctx.lineTo(ankleX+5,ankleY+1);ctx.lineTo(ankleX+9,y-5-lift);ctx.lineTo(ankleX+1,y-2-lift);ctx.closePath();ctx.fill();
    ctx.fillStyle='#151b1a';ctx.fillRect(ankleX-12,y-2-lift,28,2);
  };
  drawMutantLeg(x+28,strideA,liftA,true);drawMutantLeg(x+54,strideB,liftB,false);
  // A wide flesh bridge overlaps both thigh roots; only two soft restraint bands remain.
  ctx.fillStyle='#806b5b';ctx.beginPath();ctx.moveTo(x+15,y-49);ctx.quadraticCurveTo(x+40,y-58,x+66,y-48);ctx.lineTo(x+68,y-39);ctx.quadraticCurveTo(x+42,y-32,x+16,y-39);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#c5a48c';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+18,y-45);ctx.lineTo(x+30,y-41);ctx.moveTo(x+50,y-43);ctx.lineTo(x+64,y-46);ctx.stroke();
  if(e.aim>.05){ctx.fillStyle='#f7c16a';ctx.globalAlpha=.55+.45*Math.sin(gameClock*28);ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 }else{
  // Mutant hunter: enormous pale, scarred bio-engineered brute with a hunched back and oversized arms.
  const variant=e.meleeVariant||e.meleePose||'leftSwipe';
  const duration=variant==='powerPunch'?.46:variant==='doubleClaw'?.39:.30;
  const progress=e.meleeWindup>0?Math.max(0,Math.min(1,1-e.meleeWindup/duration)):e.meleeRecover>0?1:0;
  const swing=Math.sin(progress*Math.PI);
  const leftReach=variant==='leftSwipe'?swing*25:variant==='doubleClaw'?swing*17:variant==='powerPunch'?0: -swing*7;
  const rightReach=variant==='rightSwipe'?swing*25:variant==='doubleClaw'?swing*17:variant==='powerPunch'?swing*22:0;
  // Armoured Hunter lower body: reinforced trousers, knee guards and heavy boots.
  // The gait stays purposely lopsided: one knee leads while the opposite heel drags.
  const hunterPhase=e.runPhase||0, hunterWalk=Math.max(0,Math.min(1,e.walkBlend||0));
  const strideA=Math.sin(hunterPhase)*8.5*hunterWalk;
  const strideB=Math.sin(hunterPhase+Math.PI*.82)*6.4*hunterWalk;
  const liftA=Math.max(0,Math.sin(hunterPhase+0.45))*5.2*hunterWalk;
  const liftB=Math.max(0,Math.sin(hunterPhase+Math.PI+0.8))*2.1*hunterWalk;
  const pelvisLift=Math.abs(Math.sin(hunterPhase))*1.4*hunterWalk;
  // Reinforced trousers and a broad leather waist harness replace the former exposed pelvis.
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.trousers;ctx.beginPath();ctx.moveTo(x+17,y-52-pelvisLift);ctx.quadraticCurveTo(x+37,y-63-pelvisLift,x+64,y-53-pelvisLift);ctx.lineTo(x+68,y-34);ctx.lineTo(x+55,y-26);ctx.lineTo(x+26,y-27);ctx.lineTo(x+12,y-38);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.trouserPanel;ctx.beginPath();ctx.moveTo(x+19,y-47-pelvisLift);ctx.lineTo(x+37,y-42);ctx.lineTo(x+32,y-28);ctx.lineTo(x+21,y-29);ctx.lineTo(x+13,y-39);ctx.closePath();ctx.fill();
  ctx.fillStyle='#252d29';ctx.beginPath();ctx.moveTo(x+40,y-44);ctx.lineTo(x+61,y-48);ctx.lineTo(x+68,y-36);ctx.lineTo(x+56,y-26);ctx.lineTo(x+42,y-30);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.leather;ctx.fillRect(x+18,y-48-pelvisLift,47,7);ctx.fillStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.fillRect(x+36,y-48-pelvisLift,9,8);ctx.fillStyle='#1c2221';ctx.fillRect(x+38,y-46-pelvisLift,5,4);
  // Closed reinforced groin apron bridges the waist harness to the trousers.
  ctx.fillStyle='#292f2b';ctx.beginPath();ctx.moveTo(x+23,y-43);ctx.lineTo(x+59,y-43);ctx.lineTo(x+64,y-17);ctx.lineTo(x+53,y-23);ctx.lineTo(x+43,y-14);ctx.lineTo(x+36,y-23);ctx.lineTo(x+26,y-17);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.trouserPanel;ctx.beginPath();ctx.moveTo(x+29,y-39);ctx.lineTo(x+52,y-39);ctx.lineTo(x+54,y-24);ctx.lineTo(x+43,y-19);ctx.lineTo(x+32,y-25);ctx.closePath();ctx.fill();
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+40,y-36);ctx.lineTo(x+40,y-24);ctx.moveTo(x+46,y-36);ctx.lineTo(x+46,y-24);ctx.stroke();
  const drawHunterLeg=(hipX,stride,lift,front)=>{
    const kneeX=hipX+stride*.55+(front?2:-2), ankleX=hipX+stride+(front?-2:3);
    const hipY=y-36-(front?pelvisLift:0), kneeY=y-19-lift*.32, ankleY=y-5-lift;
    // Thick, closed field trousers with reinforced outer seams and articulated knee guards.
    ctx.fillStyle=front?HUNTER_VISUAL_PALETTE.trouserPanel:HUNTER_VISUAL_PALETTE.trousers;ctx.beginPath();
    ctx.moveTo(hipX-9,hipY-8);ctx.lineTo(hipX+8,hipY-9);ctx.quadraticCurveTo(hipX+12,hipY+1,kneeX+7,kneeY+5);
    ctx.lineTo(kneeX+5,kneeY+10);ctx.lineTo(kneeX-7,kneeY+10);ctx.quadraticCurveTo(hipX-13,hipY+2,hipX-9,hipY-8);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#879078';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(hipX-4,hipY-3);ctx.quadraticCurveTo(kneeX-5,kneeY-2,ankleX-4,ankleY+1);ctx.stroke();
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.kneeArmor;ctx.beginPath();ctx.moveTo(kneeX-8,kneeY-4);ctx.lineTo(kneeX+7,kneeY-5);ctx.lineTo(kneeX+9,kneeY+5);ctx.lineTo(kneeX+2,kneeY+9);ctx.lineTo(kneeX-8,kneeY+5);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c0b99a';ctx.lineWidth=1.5;ctx.strokeRect(kneeX-5,kneeY-2,10,7);
    ctx.fillStyle=front?'#444e43':'#303933';ctx.beginPath();ctx.moveTo(kneeX-6,kneeY+7);ctx.lineTo(kneeX+6,kneeY+7);ctx.lineTo(ankleX+7,ankleY-1);
    ctx.lineTo(ankleX+5,ankleY+5);ctx.lineTo(ankleX-6,ankleY+6);ctx.lineTo(kneeX-7,kneeY+10);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#8b9278';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(kneeX+2,kneeY+9);ctx.lineTo(ankleX+1,ankleY+2);ctx.stroke();
    // Ankle wraps and heavy, closed boots with toe caps and metal buckles.
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.leather;ctx.fillRect(ankleX-7,ankleY-1,15,6);
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.boot;ctx.beginPath();ctx.moveTo(ankleX-8,ankleY+2);ctx.lineTo(ankleX+6,ankleY+1);ctx.lineTo(ankleX+12,y-7-lift);ctx.lineTo(ankleX+16,y-2-lift);
    ctx.lineTo(ankleX+13,y-1-lift);ctx.lineTo(ankleX-11,y-1-lift);ctx.lineTo(ankleX-13,ankleY+4);ctx.closePath();ctx.fill();
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.bootHighlight;ctx.beginPath();ctx.moveTo(ankleX+2,ankleY+2);ctx.lineTo(ankleX+10,y-5-lift);ctx.lineTo(ankleX+13,y-3-lift);ctx.lineTo(ankleX+5,ankleY+4);ctx.closePath();ctx.fill();
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.fillRect(ankleX-5,ankleY+1,7,3);ctx.fillRect(ankleX-9,y-3-lift,4,2);
  };
  drawHunterLeg(x+27,strideA,liftA,true);drawHunterLeg(x+53,strideB,liftB,false);
  // Most of the chest and abdomen are exposed: the creature has scarred skin,
  // torn musculature and a small central experiment plate rather than a cuirass.
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.skin;ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.quadraticCurveTo(x+3,y-96,x+1,y-74);ctx.lineTo(x+7,y-47);ctx.quadraticCurveTo(x+17,y-36,x+35,y-43);ctx.quadraticCurveTo(x+52,y-34,x+69,y-47);ctx.lineTo(x+78,y-76);ctx.quadraticCurveTo(x+76,y-99,x+57,y-94);ctx.lineTo(x+48,y-103);ctx.lineTo(x+26,y-103);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8d655d';ctx.beginPath();ctx.moveTo(x+12,y-86);ctx.lineTo(x+25,y-78);ctx.lineTo(x+22,y-58);ctx.lineTo(x+12,y-53);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+61,y-84);ctx.lineTo(x+74,y-91);ctx.lineTo(x+75,y-62);ctx.lineTo(x+65,y-52);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.chestPlate;ctx.beginPath();ctx.moveTo(x+29,y-96);ctx.lineTo(x+46,y-99);ctx.lineTo(x+57,y-91);ctx.lineTo(x+55,y-72);ctx.lineTo(x+49,y-65);ctx.lineTo(x+31,y-67);ctx.lineTo(x+25,y-79);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.chestHighlight;ctx.beginPath();ctx.moveTo(x+33,y-91);ctx.lineTo(x+46,y-94);ctx.lineTo(x+52,y-86);ctx.lineTo(x+50,y-76);ctx.lineTo(x+31,y-77);ctx.closePath();ctx.fill();
  ctx.fillStyle='#343b34';ctx.beginPath();ctx.moveTo(x+31,y-62);ctx.lineTo(x+54,y-62);ctx.lineTo(x+57,y-50);ctx.lineTo(x+47,y-46);ctx.lineTo(x+32,y-50);ctx.closePath();ctx.fill();
  // Open ribs, lower abdomen and torn flanks remain visible around the small plate.
  ctx.strokeStyle='#6d4541';ctx.lineWidth=2;ctx.beginPath();for(let r=0;r<3;r++){ctx.moveTo(x+8,y-72+r*6);ctx.quadraticCurveTo(x+15,y-67+r*6,x+21,y-70+r*6);ctx.moveTo(x+61,y-71+r*6);ctx.quadraticCurveTo(x+69,y-76+r*6,x+76,y-70+r*6);}ctx.moveTo(x+25,y-55);ctx.lineTo(x+31,y-50);ctx.lineTo(x+26,y-45);ctx.moveTo(x+62,y-56);ctx.lineTo(x+57,y-49);ctx.stroke();
  ctx.fillStyle='#c18d7c';ctx.beginPath();ctx.ellipse(x+40,y-55,7,4,.1,0,Math.PI*2);ctx.fill();
  // Separate shoulder harness rails: no crossed tether between the forearms or wrists.
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.strap;ctx.lineWidth=5;ctx.beginPath();
  ctx.moveTo(x+23,y-94);ctx.lineTo(x+29,y-72);ctx.lineTo(x+31,y-55);
  ctx.moveTo(x+58,y-94);ctx.lineTo(x+53,y-72);ctx.lineTo(x+51,y-55);ctx.stroke();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.leather;ctx.fillRect(x+17,y-53,49,7);ctx.fillStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.fillRect(x+37,y-54,9,8);ctx.fillStyle='#202725';ctx.fillRect(x+39,y-52,5,4);
  ctx.strokeStyle='#596456';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+9,y-89);ctx.lineTo(x+17,y-96);ctx.lineTo(x+25,y-88);ctx.moveTo(x+57,y-88);ctx.lineTo(x+66,y-96);ctx.lineTo(x+75,y-88);ctx.stroke();
  ctx.fillStyle='#202725';ctx.fillRect(x+31,y-86,13,17);ctx.fillStyle='#a9ad91';ctx.fillRect(x+35,y-82,5,9);ctx.fillStyle='#c0a36e';ctx.fillRect(x+37,y-99,4,5);
  // Exposed overgrown musculature: bare shoulders, biceps and forearms, with scars instead of sleeves or bracers.
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.skin;ctx.lineWidth=22;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+12,y-83);ctx.quadraticCurveTo(x+2-leftReach,y-67,x+2-leftReach,y-52);ctx.lineTo(x+7-leftReach,y-31);ctx.moveTo(x+68,y-84);ctx.quadraticCurveTo(x+80+rightReach,y-67,x+79+rightReach,y-52);ctx.lineTo(x+73+rightReach,y-29);ctx.stroke();
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.skinHighlight;ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(x+10,y-78);ctx.quadraticCurveTo(x+5-leftReach,y-65,x+8-leftReach,y-52);ctx.lineTo(x+10-leftReach,y-39);ctx.moveTo(x+70,y-79);ctx.quadraticCurveTo(x+76+rightReach,y-65,x+75+rightReach,y-51);ctx.lineTo(x+75+rightReach,y-38);ctx.stroke();
  ctx.strokeStyle='#d5ac98';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8-leftReach,y-65);ctx.lineTo(x+13-leftReach,y-58);ctx.moveTo(x+73+rightReach,y-68);ctx.lineTo(x+69+rightReach,y-58);ctx.stroke();
  ctx.strokeStyle='#593b39';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+3-leftReach,y-50);ctx.lineTo(x+10-leftReach,y-46);ctx.lineTo(x+7-leftReach,y-40);ctx.moveTo(x+76+rightReach,y-54);ctx.lineTo(x+70+rightReach,y-48);ctx.lineTo(x+74+rightReach,y-43);ctx.stroke();
  ctx.fillStyle='#9c897e';ctx.beginPath();ctx.ellipse(x+6-leftReach,y-27,10,12,-.2,0,Math.PI*2);ctx.ellipse(x+74+rightReach,y-25,11,13,.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#d2bdae';ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<3;i++){ctx.moveTo(x+1-leftReach+i*5,y-23);ctx.lineTo(x-3-leftReach+i*5,y-12);ctx.moveTo(x+70+rightReach+i*4,y-22);ctx.lineTo(x+76+rightReach+i*4,y-11);}ctx.stroke();
  // Bare, deformed head: bald scalp, sunken eyes, torn mouth and bloodied brow.
  ctx.fillStyle='#bfa99d';ctx.beginPath();ctx.moveTo(x+22,y-105);ctx.quadraticCurveTo(x+17,y-125,x+35,y-132);ctx.quadraticCurveTo(x+55,y-132,x+57,y-112);ctx.lineTo(x+51,y-96);ctx.lineTo(x+29,y-94);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8e3e36';ctx.beginPath();ctx.moveTo(x+22,y-116);ctx.lineTo(x+31,y-124);ctx.lineTo(x+37,y-115);ctx.lineTo(x+47,y-126);ctx.lineTo(x+56,y-116);ctx.lineTo(x+49,y-109);ctx.lineTo(x+30,y-108);ctx.closePath();ctx.fill();
  ctx.fillStyle='#281f1e';ctx.fillRect(x+28,y-113,7,4);ctx.fillRect(x+43,y-114,7,4);ctx.fillStyle='#e2c58b';ctx.fillRect(x+30,y-112,3,2);ctx.fillRect(x+45,y-113,3,2);
  ctx.fillStyle='#4a2928';ctx.beginPath();ctx.moveTo(x+32,y-101);ctx.lineTo(x+50,y-102);ctx.lineTo(x+46,y-95);ctx.lineTo(x+35,y-95);ctx.closePath();ctx.fill();ctx.fillStyle='#d7c9b8';for(let i=0;i<4;i++)ctx.fillRect(x+34+i*3,y-101,2,3);
  // Scratches and rivet marks sit on the armour surface, not on an exposed torso.
  ctx.strokeStyle='#aab19a';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x+19,y-79);ctx.lineTo(x+27,y-72);ctx.moveTo(x+54,y-84);ctx.lineTo(x+47,y-76);ctx.moveTo(x+23,y-56);ctx.lineTo(x+30,y-53);ctx.stroke();
  if(e.meleeWindup>0){ctx.strokeStyle=variant==='powerPunch'?'#f0d18a':'#e9b47d';ctx.lineWidth=variant==='doubleClaw'?4:3;ctx.setLineDash(variant==='powerPunch'?[7,4]:[]);ctx.beginPath();const a=variant==='leftSwipe'?Math.PI*.94:variant==='rightSwipe'?-.15:variant==='doubleClaw'?Math.PI*.12:-Math.PI*.72;ctx.arc(x+39,y-57,variant==='powerPunch'?61:53,a,a+(variant==='doubleClaw'?Math.PI*.9:Math.PI*.65));ctx.stroke();ctx.setLineDash([]);}

 }
 ctx.restore();
}

function drawMachine(e){
 // Stationary Wolfenstein-style gun emplacement. Local geometry points right;
 // the whole upper assembly mirrors so the barrel tracks either side.
 const x=e.x,y=e.y,w=e.w||100,heavy=e.type===6,center=x+w*.5;
 const facing=(e.turretFacing??-1)<0?-1:1;
 const recoil=Math.max(0,e.turretRecoil||0),flash=Math.max(0,e.turretShotFlash||0);
 const charge=Math.max(0,e.turretCharge||0),phase=e.attackPhase||0;
 const bob=Math.sin(gameClock*3.2+phase)*.8;
 const corePulse=.72+.28*Math.sin(gameClock*(heavy?8:11)+phase);
 const baseW=heavy?104:88,baseH=heavy?22:19;
 ctx.save();
 // Ground shadow and broad bolted mounting plate.
 ctx.fillStyle='rgba(0,0,0,.34)';ctx.beginPath();ctx.ellipse(center,y-2,baseW*.54,8,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#171f23';ctx.beginPath();ctx.roundRect(center-baseW*.5,y-baseH,baseW,baseH,4);ctx.fill();
 ctx.fillStyle='#687579';ctx.fillRect(center-baseW*.46,y-baseH+2,baseW*.92,4);
 ctx.fillStyle='#303c41';for(let i=0;i<5;i++){const bx=center-baseW*.4+i*baseW*.2;ctx.beginPath();ctx.arc(bx,y-8,2.4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b4b5a4';ctx.lineWidth=1;ctx.stroke();}
 // Different mounting architecture: the light unit sits on a narrow open traverse,
 // while the heavy unit is bolted to a broad, armoured recoil pedestal.
 if(heavy){
   ctx.fillStyle='#252d30';ctx.fillRect(center-38,y-51,76,27);ctx.fillStyle='#8c897c';ctx.fillRect(center-42,y-54,84,7);
   ctx.fillStyle='#485154';ctx.beginPath();ctx.moveTo(center-34,y-52);ctx.lineTo(center-25,y-76);ctx.lineTo(center+25,y-76);ctx.lineTo(center+34,y-52);ctx.closePath();ctx.fill();
   ctx.fillStyle='#b0a78d';ctx.fillRect(center-23,y-72,46,5);ctx.fillStyle='#151d21';ctx.fillRect(center-12,y-83,24,12);
   ctx.strokeStyle='#b9a77e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(center-31,y-47);ctx.lineTo(center-42,y-25);ctx.moveTo(center+31,y-47);ctx.lineTo(center+42,y-25);ctx.stroke();
   ctx.fillStyle='#343e42';ctx.fillRect(center-49,y-33,18,11);ctx.fillRect(center+31,y-33,18,11);
 }else{
   ctx.strokeStyle='#84928d';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(center,y-31);ctx.lineTo(center-24,y-13);ctx.moveTo(center,y-31);ctx.lineTo(center+24,y-13);ctx.moveTo(center,y-31);ctx.lineTo(center,y-10);ctx.stroke();
   ctx.fillStyle='#4c5b5c';ctx.beginPath();ctx.ellipse(center,y-30,25,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b1b9a7';ctx.lineWidth=2;ctx.stroke();
   ctx.fillStyle='#273438';ctx.fillRect(center-8,y-49,16,20);ctx.fillStyle='#121d20';ctx.fillRect(center-5,y-57,10,13);
   ctx.fillStyle='#9da99a';ctx.fillRect(center-29,y-17,12,4);ctx.fillRect(center+17,y-17,12,4);
 }
 // Recoil telescopes are oversized and exposed only on the heavy cannon.
 if(heavy){ctx.strokeStyle='#a2aba0';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(center-31,y-55);ctx.lineTo(center-42,y-25);ctx.moveTo(center+31,y-55);ctx.lineTo(center+42,y-25);ctx.stroke();ctx.strokeStyle='#273338';ctx.lineWidth=2;ctx.stroke();}
 // Armoured weapon housing and optical core, aimed as one articulated assembly.
 const pivotY=y-(heavy?58:51);
 ctx.save();ctx.translate(center,pivotY);ctx.scale(facing,1);ctx.rotate((facing>0?1:-1)*(e.turretAimAngle||0));
 ctx.translate(0,bob+recoil*(heavy?11:8));
 // Rear counterweight and angular gun casing.
 ctx.fillStyle='#111a1e';ctx.beginPath();ctx.moveTo(-34,-17);ctx.lineTo(-20,-29);ctx.lineTo(19,-29);ctx.lineTo(38,-16);ctx.lineTo(33,13);ctx.lineTo(-27,15);ctx.closePath();ctx.fill();
 ctx.fillStyle=heavy?'#8a8678':'#718084';ctx.beginPath();ctx.moveTo(-29,-15);ctx.lineTo(-17,-25);ctx.lineTo(17,-25);ctx.lineTo(31,-13);ctx.lineTo(27,8);ctx.lineTo(-23,10);ctx.closePath();ctx.fill();
 ctx.fillStyle=heavy?'#4b5556':'#3e5055';ctx.fillRect(-23,-11,48,16);
 // The heavy turret wears a broad sloped casemate with bolted cheek plates;
 // the light unit is an open skeletal cage around its exposed drive and feed drum.
 if(heavy){
   ctx.fillStyle='#66706c';ctx.beginPath();ctx.moveTo(-38,-22);ctx.lineTo(-27,-38);ctx.lineTo(23,-38);ctx.lineTo(43,-20);ctx.lineTo(39,17);ctx.lineTo(-33,17);ctx.closePath();ctx.fill();
   ctx.fillStyle='#a59d88';ctx.beginPath();ctx.moveTo(-30,-23);ctx.lineTo(-21,-33);ctx.lineTo(22,-33);ctx.lineTo(35,-18);ctx.lineTo(31,8);ctx.lineTo(-28,8);ctx.closePath();ctx.fill();
   ctx.fillStyle='#394549';ctx.fillRect(-28,-9,56,19);ctx.fillStyle='#a8a18d';ctx.fillRect(-39,-25,12,29);ctx.fillRect(28,-25,12,29);
   ctx.strokeStyle='#252e32';ctx.lineWidth=3;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(-19+i*9,-29);ctx.lineTo(-22+i*9,-12);ctx.stroke();}
   ctx.fillStyle='#2d3b3e';ctx.fillRect(-18,-45,36,8);ctx.fillStyle='#9a9c8b';ctx.fillRect(-14,-43,28,3);
   ctx.strokeStyle='#c5b798';ctx.lineWidth=1.4;ctx.strokeRect(-34,-25,70,42);
   for(const [rx,ry] of [[-31,-20],[-18,-29],[20,-29],[35,-18],[-25,10],[25,10]]){ctx.fillStyle='#d1c4a2';ctx.beginPath();ctx.arc(rx,ry,2.3,0,Math.PI*2);ctx.fill();}
 }else{
   ctx.fillStyle='#273438';ctx.beginPath();ctx.moveTo(-24,-13);ctx.lineTo(-16,-25);ctx.lineTo(15,-25);ctx.lineTo(27,-12);ctx.lineTo(22,9);ctx.lineTo(-22,10);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#a6b5ad';ctx.lineWidth=4;ctx.strokeRect(-24,-25,49,35);ctx.strokeStyle='#4d6265';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-19,-23);ctx.lineTo(-31,-35);ctx.moveTo(18,-23);ctx.lineTo(30,-35);ctx.moveTo(-20,8);ctx.lineTo(-31,19);ctx.moveTo(18,8);ctx.lineTo(29,19);ctx.stroke();
   ctx.fillStyle='#59696a';ctx.beginPath();ctx.arc(-22,12,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#aeb9a7';ctx.lineWidth=2;ctx.stroke();
   ctx.strokeStyle='#9aa69a';ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-13+i*8,-24);ctx.lineTo(-12+i*8,-9);ctx.stroke();}
 }
 // Glowing optic and concentric armoured bezel.
 ctx.fillStyle='#10191d';ctx.beginPath();ctx.arc(0,-8,heavy?12:10,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=heavy?'#c0ac83':'#a6b5ad';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-8,heavy?13:11,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle=heavy?'#5ce6ff':'#ff754d';ctx.shadowColor=heavy?'#51dfff':'#ff6043';ctx.shadowBlur=12+charge*13+flash*22;ctx.beginPath();ctx.arc(0,-8,(heavy?6:5)*corePulse+charge*2+flash*2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle='#8b9893';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(7,-8);ctx.moveTo(0,-15);ctx.lineTo(0,-1);ctx.stroke();
 // Heavy: one oversized insulated cannon tube. Light: three exposed rotary barrels.
 ctx.fillStyle='#1a2428';ctx.beginPath();ctx.moveTo(18,-17);ctx.lineTo(41,-14);ctx.lineTo(43,2);ctx.lineTo(18,5);ctx.closePath();ctx.fill();
 if(heavy){
   ctx.fillStyle='#b5b2a4';ctx.fillRect(32,-14,48,14);ctx.fillStyle='#202a2e';ctx.fillRect(39,-11,42,8);
   ctx.fillStyle='#c6bda4';ctx.fillRect(78,-16,12,18);ctx.fillStyle='#0c1418';ctx.fillRect(88,-13,7,12);
   ctx.strokeStyle='#d0c2a0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(42,-17);ctx.lineTo(87,-17);ctx.stroke();
 }else{
   for(let i=0;i<3;i++){const yy=-18+i*9;ctx.fillStyle='#9aa8a2';ctx.fillRect(32,yy,35,5);ctx.fillStyle='#263236';ctx.fillRect(37,yy+1,34,3);ctx.fillStyle='#d2c8a6';ctx.beginPath();ctx.arc(69,yy+2.5,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#0c1418';ctx.beginPath();ctx.arc(70,yy+2.5,1.7,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#303c40';ctx.beginPath();ctx.arc(15,3,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b1b9a7';ctx.lineWidth=2;ctx.stroke();
 }
 if(heavy){
   // Upper capacitor coils and exposed insulated cables.
   ctx.fillStyle='#323f43';ctx.fillRect(-23,-37,39,9);ctx.fillStyle='#9a9d8e';ctx.fillRect(-19,-35,31,3);
   ctx.strokeStyle='#61d8e9';ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-16+i*8,-37);ctx.lineTo(-14+i*8,-43);ctx.stroke();}
   ctx.strokeStyle='#b9a77e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-23,10);ctx.quadraticCurveTo(-38,19,-31,28);ctx.stroke();
 }else{
   // Vent slits and a small feed drum on the light rapid-fire variant.
   ctx.fillStyle='#202b30';ctx.fillRect(-31,2,18,12);ctx.fillStyle='#8d9b96';for(let i=0;i<3;i++)ctx.fillRect(-28+i*5,4,2,8);
   ctx.fillStyle='#313e42';ctx.beginPath();ctx.arc(18,15,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#9fa99b';ctx.lineWidth=2;ctx.stroke();
 }
 // The only critical marker is the small exposed sensor above the cannon assembly.
 const sensorY=heavy?-49:-31;
 const sensorMountY=heavy?-38:-23;
 // A solid insulated stalk physically seats the optic into the upper receiver.
 ctx.strokeStyle='#1e2b2f';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,sensorY+4);ctx.lineTo(0,sensorMountY);ctx.stroke();
 ctx.strokeStyle='#9aa49b';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-1,sensorY+5);ctx.lineTo(-1,sensorMountY);ctx.stroke();
 ctx.fillStyle='#182326';ctx.beginPath();ctx.roundRect(-5,sensorY-4,10,8,2);ctx.fill();
 ctx.fillStyle=heavy?'#80e8ef':'#ed9b62';ctx.shadowColor=heavy?'#74e7f4':'#ff9b62';ctx.shadowBlur=7;
 ctx.beginPath();ctx.arc(0,sensorY,2.8,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle='#b8b5a0';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-4,sensorY-4);ctx.lineTo(4,sensorY-4);ctx.stroke();
 // Charging arcs on the heavy turret are part of its wind-up animation.
 if(heavy&&charge>.02){ctx.globalAlpha=.45+.35*Math.sin(gameClock*24);ctx.strokeStyle='#8beeff';ctx.lineWidth=2;for(let i=0;i<4;i++){const a=gameClock*7+i*Math.PI/2;ctx.beginPath();ctx.arc(0,-8,19+i*3,a,a+.62);ctx.stroke();}ctx.globalAlpha=1;}
 // Muzzle flash lives on the gun axis and reacts to recoil.
 if(flash>.01){ctx.globalAlpha=Math.min(1,flash*7);ctx.fillStyle=heavy?'#b5f7ff':'#ffe0a0';ctx.shadowColor=heavy?'#49dfff':'#ff9b57';ctx.shadowBlur=24;ctx.beginPath();ctx.moveTo(heavy?82:75,-7);ctx.lineTo(heavy?103:93,-15);ctx.lineTo(heavy?96:87,-7);ctx.lineTo(heavy?103:93,1);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.globalAlpha=1;}
 ctx.restore();
 // Protective side plates and rear service panel.
 ctx.fillStyle='#3b484b';ctx.beginPath();ctx.moveTo(center-34,y-55);ctx.lineTo(center-27,y-69);ctx.lineTo(center-15,y-62);ctx.lineTo(center-19,y-39);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(center+34,y-55);ctx.lineTo(center+27,y-69);ctx.lineTo(center+15,y-62);ctx.lineTo(center+19,y-39);ctx.closePath();ctx.fill();
 ctx.fillStyle='#9a9b8a';ctx.fillRect(center-25,y-52,7,3);ctx.fillRect(center+18,y-52,7,3);
 ctx.restore();
}

function drawUberMutant(e){drawUberMutantSprite(ctx,e,gameClock);}

function drawShieldSoldier(e){
  drawDynamicGroundShadow(e);
 const x=e.x,y=e.y,w=e.w||82,center=x+w*.5,dir=Math.sign(e.lookDir||-1)||-1;
 const phase=e.runPhase||0,gait=Math.sin(phase*3.2)*(e.walkBlend??.5),bob=Math.sin(phase*1.8)*1.2;
 const step=gait*5,shieldKick=(e.shieldFlash||0)>0?Math.sin((e.shieldFlash||0)*58)*2:0;
 const facingScale=Math.max(-1,Math.min(1,e.shieldFacingVisual??dir));
 const recoil=Math.sin(gameClock*38)*3*(e.shieldShotPhase||0);
 const visualFacing=Math.abs(facingScale)<.06?(dir<0?-.06:.06):facingScale;
 const scale=e.shieldVisualScale??.8;
 ctx.save();ctx.translate(center,y);ctx.scale(scale,scale);ctx.translate(-center,-y);
 ctx.save();
 ctx.translate(center,0);ctx.scale(visualFacing,1);ctx.translate(-center,0);
 ctx.translate(0,bob);
 // Heavy boots and articulated greaves.
 ctx.fillStyle='#202725';ctx.beginPath();ctx.moveTo(x+14,y-53);ctx.lineTo(x+39,y-53);ctx.lineTo(x+37+step,y-11);ctx.lineTo(x+17+step,y-8);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+41,y-53);ctx.lineTo(x+66,y-54);ctx.lineTo(x+68-step,y-10);ctx.lineTo(x+48-step,y-8);ctx.closePath();ctx.fill();
 ctx.fillStyle='#111716';ctx.fillRect(x+12+step,y-12,27,9);ctx.fillRect(x+44-step,y-11,27,9);
 ctx.fillStyle='#59635c';ctx.fillRect(x+19+step*.5,y-34,15,7);ctx.fillRect(x+49-step*.5,y-35,14,7);
 ctx.strokeStyle='#8b9488';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+20+step*.5,y-33);ctx.lineTo(x+32+step*.5,y-33);ctx.moveTo(x+50-step*.5,y-34);ctx.lineTo(x+61-step*.5,y-34);ctx.stroke();
 // Thick field-grey coat, reinforced chest, padded shoulders and webbing.
 ctx.fillStyle='#3d4943';ctx.beginPath();ctx.moveTo(x+18,y-105);ctx.lineTo(x+8,y-90);ctx.lineTo(x+13,y-44);ctx.lineTo(x+68,y-44);ctx.lineTo(x+75,y-90);ctx.lineTo(x+58,y-106);ctx.closePath();ctx.fill();
 ctx.fillStyle='#68756a';ctx.beginPath();ctx.moveTo(x+23,y-99);ctx.lineTo(x+37,y-108);ctx.lineTo(x+57,y-99);ctx.lineTo(x+62,y-49);ctx.lineTo(x+20,y-49);ctx.closePath();ctx.fill();
 // Continuous armored pelvis overlaps both thigh tops, preventing a detached-leg silhouette.
 ctx.fillStyle='#303b36';ctx.beginPath();ctx.moveTo(x+15,y-61);ctx.lineTo(x+68,y-61);ctx.lineTo(x+72,y-44);ctx.lineTo(x+64,y-34);ctx.lineTo(x+21,y-35);ctx.lineTo(x+12,y-44);ctx.closePath();ctx.fill();ctx.fillStyle='#9b9a82';ctx.fillRect(x+27,y-54,31,5);ctx.fillStyle='#252f2d';ctx.fillRect(x+39,y-57,8,15);
 // Paired thigh plates bridge the trousers into the armored waist.
 ctx.fillStyle='#46524a';ctx.beginPath();ctx.moveTo(x+18,y-48);ctx.lineTo(x+37,y-47);ctx.lineTo(x+36+step*.4,y-35);ctx.lineTo(x+20+step*.4,y-34);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+44,y-48);ctx.lineTo(x+63,y-49);ctx.lineTo(x+62-step*.4,y-35);ctx.lineTo(x+46-step*.4,y-34);ctx.closePath();ctx.fill();
 ctx.fillStyle='#39453e';ctx.fillRect(x+26,y-95,31,31);ctx.strokeStyle='#a1a38b';ctx.lineWidth=1.5;ctx.strokeRect(x+26,y-95,31,31);
 for(let q=0;q<4;q++){ctx.fillStyle=q%2?'#899182':'#4e5a50';ctx.fillRect(x+29+q*7,y-90,5,22);}
 ctx.fillStyle='#222b28';ctx.fillRect(x+31,y-75,21,9);ctx.fillStyle='#b0a17b';ctx.fillRect(x+38,y-76,7,10);
 // Padded shoulder armour, straps and metal buckles.
 ctx.fillStyle='#505d54';ctx.beginPath();ctx.ellipse(x+15,y-92,12,15,-.25,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(x+68,y-92,12,15,.25,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#a6a78e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+19,y-101);ctx.lineTo(x+49,y-67);ctx.moveTo(x+58,y-102);ctx.lineTo(x+32,y-67);ctx.stroke();
 ctx.fillStyle='#b8a77c';ctx.fillRect(x+37,y-86,8,8);ctx.fillStyle='#242d2a';ctx.fillRect(x+39,y-84,4,4);
 // Neck, sealed respirator mask and low-profile steel helmet.
 ctx.fillStyle='#8b795f';ctx.fillRect(x+34,y-119,16,16);
 ctx.fillStyle='#4a5148';ctx.beginPath();ctx.moveTo(x+23,y-131);ctx.quadraticCurveTo(x+24,y-148,x+41,y-148);ctx.quadraticCurveTo(x+59,y-147,x+61,y-131);ctx.lineTo(x+57,y-111);ctx.quadraticCurveTo(x+42,y-103,x+27,y-113);ctx.closePath();ctx.fill();
 ctx.fillStyle='#9b9b84';ctx.fillRect(x+29,y-133,8,5);ctx.fillRect(x+45,y-133,8,5);ctx.fillStyle='#171f1e';ctx.fillRect(x+31,y-132,4,3);ctx.fillRect(x+47,y-132,4,3);
 ctx.fillStyle='#333d39';ctx.beginPath();ctx.moveTo(x+24,y-133);ctx.quadraticCurveTo(x+22,y-153,x+41,y-158);ctx.quadraticCurveTo(x+63,y-155,x+65,y-134);ctx.quadraticCurveTo(x+44,y-129,x+24,y-133);ctx.closePath();ctx.fill();
 ctx.fillStyle='#718078';ctx.beginPath();ctx.moveTo(x+28,y-138);ctx.quadraticCurveTo(x+30,y-151,x+43,y-153);ctx.quadraticCurveTo(x+57,y-151,x+61,y-138);ctx.quadraticCurveTo(x+43,y-135,x+28,y-138);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#a8aa96';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+28,y-138);ctx.quadraticCurveTo(x+43,y-143,x+61,y-138);ctx.stroke();
 // Breathing mask, round filter canisters and corrugated hose.
 ctx.fillStyle='#202a29';ctx.beginPath();ctx.roundRect(x+30,y-122,25,18,5);ctx.fill();ctx.fillStyle='#79847b';ctx.fillRect(x+33,y-119,18,4);
 ctx.fillStyle='#a4aaa0';ctx.beginPath();ctx.arc(x+35,y-112,4,0,Math.PI*2);ctx.arc(x+51,y-112,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#293331';ctx.beginPath();ctx.arc(x+35,y-112,2,0,Math.PI*2);ctx.arc(x+51,y-112,2,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#69736c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+29,y-116);ctx.quadraticCurveTo(x+17,y-108,x+24,y-91);ctx.stroke();
 // The shotgun is braced behind the shield; its barrel peeks beyond the shield rim.
 ctx.strokeStyle='#414b45';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+22,y-85);ctx.lineTo(x+39,y-72);ctx.moveTo(x+54,y-88);ctx.lineTo(x+70,y-74);ctx.stroke();
 ctx.fillStyle='#2a2821';ctx.fillRect(x+15,y-81,22,8);ctx.fillStyle='#755b3d';ctx.fillRect(x+28,y-86,21,9);ctx.fillStyle='#1b2222';ctx.fillRect(x+43,y-89,38,8);ctx.fillStyle='#737d75';ctx.fillRect(x+51,y-91,23,2);ctx.fillStyle='#111817';ctx.fillRect(x+77,y-88,25,4);ctx.fillRect(x+99-recoil,y-90,7,8);ctx.fillStyle='#a1a89b';ctx.fillRect(x+94-recoil,y-91,6,2);
 ctx.fillStyle='#242c29';ctx.fillRect(x+48,y-80,9,13);ctx.strokeStyle='#9da294';ctx.lineWidth=1;ctx.strokeRect(x+48,y-80,9,13);
 ctx.strokeStyle='#8b9388';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+35,y-70);ctx.lineTo(x+47,y-79);ctx.moveTo(x+60,y-70);ctx.lineTo(x+67,y-79);ctx.stroke();
 // The slab shield is the dominant silhouette. It has a raised rim, layered plates,
 // a reinforced spine, rivets and visible wear rather than a flat rectangle.
 ctx.save();ctx.translate(x+59,y-66);ctx.rotate(shieldKick*.012);
 ctx.fillStyle='#17211f';ctx.beginPath();ctx.moveTo(-9,-48);ctx.lineTo(2,-57);ctx.lineTo(35,-52);ctx.lineTo(43,-40);ctx.lineTo(40,39);ctx.lineTo(29,52);ctx.lineTo(-4,47);ctx.lineTo(-12,34);ctx.closePath();ctx.fill();
 ctx.fillStyle='#647168';ctx.beginPath();ctx.moveTo(-6,-47);ctx.lineTo(3,-52);ctx.lineTo(31,-48);ctx.lineTo(37,-38);ctx.lineTo(34,35);ctx.lineTo(27,45);ctx.lineTo(0,41);ctx.lineTo(-7,31);ctx.closePath();ctx.fill();
 ctx.fillStyle='#3b4943';ctx.beginPath();ctx.moveTo(-1,-42);ctx.lineTo(5,-46);ctx.lineTo(27,-42);ctx.lineTo(31,-34);ctx.lineTo(28,31);ctx.lineTo(23,38);ctx.lineTo(3,35);ctx.lineTo(-2,27);ctx.closePath();ctx.fill();
 ctx.fillStyle='#7f8a7d';ctx.fillRect(4,-42,3,72);ctx.fillStyle='#2a3531';ctx.fillRect(19,-41,3,70);
 ctx.strokeStyle='#a6ad9d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,-40);ctx.lineTo(31,-35);ctx.moveTo(-6,29);ctx.lineTo(28,34);ctx.stroke();
 ctx.fillStyle='#b2b6a3';for(const ry of [-36,-7,22,37]){ctx.beginPath();ctx.arc(0,ry,2.2,0,Math.PI*2);ctx.arc(29,ry-1,2,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle='#c2b99a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(7,-25);ctx.lineTo(17,-18);ctx.lineTo(11,-5);ctx.moveTo(23,5);ctx.lineTo(13,17);ctx.moveTo(4,26);ctx.lineTo(11,30);ctx.stroke();
 if((e.shieldFlash||0)>0){ctx.globalAlpha=Math.min(.85,(e.shieldFlash||0)*3.2);ctx.fillStyle='#fff3bd';ctx.shadowColor='#ffd579';ctx.shadowBlur=22;ctx.beginPath();ctx.ellipse(15,-4,21,37,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 ctx.restore();
 // Small heel/ankle plates and a grounded shadow anchor.
 ctx.fillStyle='#131a19';ctx.fillRect(x+13+step,y-7,17,4);
 ctx.fillRect(x+48-step,y-7,18,4);
 ctx.restore();
 ctx.restore();
}

function drawWehrmachtWeapon(type,x,y){
 // The weapon profile mirrors the soldier's programmed attack: bolt-action
 // rifle for infantry, MP40 burst SMG for assault troops, scoped G43 for scouts.
 ctx.save();
 if(type===0){
  // Kar98k-style bolt-action rifle: long walnut stock, receiver and barrel.
  ctx.fillStyle='#493626';ctx.beginPath();ctx.moveTo(x+7,y-72);ctx.lineTo(x+17,y-79);ctx.lineTo(x+55,y-78);ctx.lineTo(x+67,y-75);ctx.lineTo(x+65,y-68);ctx.lineTo(x+35,y-67);ctx.lineTo(x+23,y-63);ctx.lineTo(x+13,y-65);ctx.closePath();ctx.fill();
  ctx.fillStyle='#79583b';ctx.fillRect(x+17,y-77,27,7);ctx.fillStyle='#262d30';ctx.fillRect(x+41,y-80,26,8);ctx.fillStyle='#151c20';ctx.fillRect(x+63,y-78,30,3);ctx.fillRect(x+91,y-79,7,5);
  ctx.fillStyle='#a4a79a';ctx.fillRect(x+45,y-83,3,4);ctx.fillRect(x+88,y-83,3,4);ctx.fillStyle='#252a2b';ctx.fillRect(x+51,y-84,7,2);
  // Bolt handle and trigger guard distinguish the rifle's receiver.
  ctx.strokeStyle='#c0b394';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+48,y-76);ctx.lineTo(x+48,y-68);ctx.lineTo(x+54,y-66);ctx.moveTo(x+45,y-68);ctx.quadraticCurveTo(x+54,y-62,x+60,y-69);ctx.stroke();
  ctx.fillStyle='#61442e';ctx.fillRect(x+25,y-74,14,4);ctx.strokeStyle='#8e704d';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+18,y-73);ctx.lineTo(x+39,y-73);ctx.stroke();
  ctx.strokeStyle='#242a29';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+22,y-62);ctx.lineTo(x+34,y-72);ctx.moveTo(x+49,y-63);ctx.lineTo(x+47,y-70);ctx.stroke();
 }else if(type===1){
  // MP40-style compact submachine gun: folding stock, vented barrel and box magazine.
  ctx.fillStyle='#1c2528';ctx.beginPath();ctx.moveTo(x+9,y-75);ctx.lineTo(x+19,y-81);ctx.lineTo(x+53,y-79);ctx.lineTo(x+62,y-73);ctx.lineTo(x+57,y-68);ctx.lineTo(x+24,y-68);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3c4748';ctx.fillRect(x+25,y-81,27,12);ctx.fillStyle='#8c9690';ctx.fillRect(x+30,y-83,16,2);ctx.fillStyle='#141c20';ctx.fillRect(x+49,y-78,34,4);ctx.fillRect(x+82,y-80,9,7);
  ctx.fillStyle='#263238';ctx.fillRect(x+36,y-68,8,17);ctx.fillStyle='#7a8179';ctx.fillRect(x+37,y-66,6,2);ctx.fillRect(x+37,y-55,6,2);
  ctx.fillStyle='#222b2d';ctx.fillRect(x+15,y-75,10,5);ctx.strokeStyle='#959d91';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+12,y-72);ctx.lineTo(x+4,y-67);ctx.lineTo(x+12,y-64);ctx.moveTo(x+70,y-83);ctx.lineTo(x+70,y-76);ctx.stroke();
  ctx.fillStyle='#aeb2a3';ctx.fillRect(x+85,y-82,3,4);ctx.strokeStyle='#272f30';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+31,y-52);ctx.lineTo(x+38,y-65);ctx.moveTo(x+47,y-63);ctx.lineTo(x+51,y-56);ctx.stroke();
 }else{
  // G43-style designated marksman rifle: long barrel, magnified optic and cheek rest.
  ctx.fillStyle='#4b3828';ctx.beginPath();ctx.moveTo(x+6,y-73);ctx.lineTo(x+19,y-80);ctx.lineTo(x+54,y-79);ctx.lineTo(x+68,y-75);ctx.lineTo(x+65,y-67);ctx.lineTo(x+27,y-66);ctx.lineTo(x+17,y-63);ctx.closePath();ctx.fill();
  ctx.fillStyle='#232b2e';ctx.fillRect(x+40,y-82,24,10);ctx.fillStyle='#64716f';ctx.fillRect(x+45,y-84,17,2);ctx.fillStyle='#141c20';ctx.fillRect(x+62,y-79,33,3);ctx.fillRect(x+93,y-81,8,6);
  // Scope body, front bell, rear ocular and reflective lens.
  ctx.fillStyle='#141b1f';ctx.fillRect(x+40,y-91,27,7);ctx.fillRect(x+37,y-93,6,11);ctx.fillRect(x+64,y-94,7,12);ctx.fillStyle='#586b70';ctx.fillRect(x+44,y-89,20,3);ctx.fillStyle='#9de1e5';ctx.fillRect(x+65,y-91,3,5);ctx.fillStyle='#b6bca5';ctx.fillRect(x+50,y-95,7,3);
  ctx.fillStyle='#2e3737';ctx.fillRect(x+48,y-68,7,9);ctx.fillStyle='#68736c';ctx.fillRect(x+49,y-66,5,2);ctx.strokeStyle='#a8b29c';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+20,y-61);ctx.lineTo(x+33,y-71);ctx.moveTo(x+51,y-63);ctx.lineTo(x+53,y-70);ctx.moveTo(x+38,y-83);ctx.lineTo(x+69,y-83);ctx.stroke();
  // Folded bi-pod and sling make the long precision profile clear.
  ctx.strokeStyle='#363e3f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+76,y-76);ctx.lineTo(x+78,y-63);ctx.lineTo(x+73,y-60);ctx.moveTo(x+82,y-76);ctx.lineTo(x+85,y-63);ctx.stroke();
 }
 // Hands remain visibly wrapped around the pistol grip and fore-end.
 ctx.strokeStyle='#d0aa8d';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+22,y-62);ctx.lineTo(x+32,y-73);ctx.moveTo(x+48,y-65);ctx.lineTo(x+48,y-72);ctx.stroke();
 ctx.strokeStyle='#242a2a';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+25,y-59);ctx.quadraticCurveTo(x+42,y-90,x+67,y-83);ctx.stroke();
 ctx.restore();
}


function drawSniffer(e){
 const x=e.x+(e.w-122)*.5,y=e.y,w=122,phase=e.sniffPhase||0,state=e.snifferState||'sniff';
 const facing=(e.sniffFacing??-1)<0?-1:1,run=!!e.quadrupedRun||state==='charge'||state==='stalk',wind=state==='windup',recover=state==='recover';
 const crouch=Math.max(0,Math.min(1,Number(e.sniffCrouch)||0));
 const attack=e.sniffVariant;
 const bob=Math.sin(phase*2)*(run?1.45:.55);
 const stride=Math.sin(phase);
 const windTotal=attack==='lungeClaw'?SNIFFER_ATTACK_WINDUP.lungeClaw:SNIFFER_ATTACK_WINDUP.rake;
 const windProgress=wind?Math.max(0,Math.min(1,1-(e.sniffWindup||0)/windTotal)):0;
 const rake=wind&&attack==='rake'?windProgress:0;
 const lunge=wind&&attack==='lungeClaw'?windProgress:0;
 const leadHandX=x+12+(run?stride*22:0)+(lunge?25:0)-(rake?8:0);
 const rearHandX=x+106-(run?stride*22:0)+(rake?18:0);
 const shoulderLift=run?Math.abs(stride)*3:recover?-2:0;
 ctx.save();
 ctx.translate(e.x+e.w*.5,y);ctx.scale(.72,run ? 0.621 : 0.72);ctx.translate(-(x+61),-y);
 ctx.translate(x+w*.5,0);ctx.scale(facing,1);ctx.translate(-(x+w*.5),0);ctx.translate(0,bob+(run?2.2:0));
 if(e.hit>0)ctx.globalAlpha=.66;
 // Knees and long, folded legs: the creature travels almost on all fours.
 ctx.fillStyle='#22282a';ctx.beginPath();ctx.moveTo(x+42,y-52);ctx.lineTo(x+59,y-48);ctx.lineTo(x+77+stride*10,y-27+Math.max(0,-stride)*8);ctx.lineTo(x+103+stride*12,y-10+Math.max(0,-stride)*5);ctx.lineTo(x+89+stride*4,y-3);ctx.lineTo(x+68,y-12);ctx.lineTo(x+54,y-31);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+28,y-49);ctx.lineTo(x+48,y-47);ctx.lineTo(x+52-stride*10,y-27+Math.max(0,stride)*8);ctx.lineTo(x+73-stride*12,y-10+Math.max(0,stride)*5);ctx.lineTo(x+60-stride*5,y-3);ctx.lineTo(x+39,y-12);ctx.lineTo(x+27,y-30);ctx.closePath();ctx.fill();
 const flesh=ctx.createLinearGradient(x+28,y-62,x+105,y-5);flesh.addColorStop(0,'#c0c5bd');flesh.addColorStop(.28,'#858d8b');flesh.addColorStop(.62,'#586163');flesh.addColorStop(1,'#333b3e');
 ctx.fillStyle=flesh;ctx.beginPath();ctx.ellipse(x+88+stride*8,y-13,22,8,-.12,0,Math.PI*2);ctx.ellipse(x+61-stride*8,y-12,20,8,.08,0,Math.PI*2);ctx.fill();
 // Wide, claw-footed toes and dark nails, matching the oversized hands.
 for(const [fx,fy,sgn] of [[x+91+stride*8,y-11,1],[x+64-stride*8,y-10,-1]]){
  ctx.strokeStyle='#9fa8a2';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();
  for(let t=0;t<4;t++){const tx=fx+(t-1.5)*5;ctx.moveTo(fx,fy);ctx.lineTo(tx+sgn*4,fy+4+(t%2));}
  ctx.stroke();ctx.strokeStyle='#24292a';ctx.lineWidth=2.2;ctx.beginPath();
  for(let t=0;t<4;t++){const tx=fx+(t-1.5)*5;ctx.moveTo(tx+sgn*3,fy+3);ctx.lineTo(tx+sgn*9,fy+7);}
  ctx.stroke();
 }
 // During the attack tell the torso and mask sink toward the floor while the four limbs brace.
 ctx.save();ctx.translate(0,crouch*18);
 // Hunched, heavily muscled torso with a raised scapula and deep rib shadows.
 ctx.fillStyle='#3b4344';ctx.beginPath();ctx.moveTo(x+30,y-83);ctx.quadraticCurveTo(x+28,y-114,x+55,y-124-shoulderLift);ctx.quadraticCurveTo(x+90,y-132-shoulderLift,x+105,y-103);ctx.lineTo(x+97,y-65);ctx.quadraticCurveTo(x+75,y-44,x+43,y-52);ctx.closePath();ctx.fill();
 const torso=ctx.createLinearGradient(x+28,y-118,x+96,y-54);torso.addColorStop(0,'#c1c7c0');torso.addColorStop(.25,'#949c99');torso.addColorStop(.62,'#626d70');torso.addColorStop(1,'#343d40');ctx.fillStyle=torso;
 ctx.beginPath();ctx.moveTo(x+33,y-91);ctx.quadraticCurveTo(x+39,y-121,x+65,y-124-shoulderLift);ctx.quadraticCurveTo(x+91,y-122,x+100,y-98);ctx.lineTo(x+92,y-63);ctx.quadraticCurveTo(x+72,y-51,x+47,y-61);ctx.closePath();ctx.fill();
  // Hip muscles overlap the thigh roots, joining the hind legs to the torso.
  ctx.fillStyle='#596467';ctx.beginPath();
  ctx.ellipse(x+47,y-53,19,13,-.18,0,Math.PI*2);
  ctx.ellipse(x+75,y-52,20,14,.16,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#899391';ctx.beginPath();
  ctx.ellipse(x+47,y-55,13,8,-.2,0,Math.PI*2);
  ctx.ellipse(x+75,y-54,14,9,.18,0,Math.PI*2);ctx.fill();
 // Massive shoulder muscles and sinews.
 ctx.fillStyle='#aab2ad';ctx.beginPath();ctx.ellipse(x+37,y-99-shoulderLift,20,17,-.48,0,Math.PI*2);ctx.ellipse(x+91,y-98-shoulderLift,18,17,.48,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#596265';ctx.beginPath();ctx.ellipse(x+39,y-94-shoulderLift,13,12,-.45,0,Math.PI*2);ctx.ellipse(x+89,y-93-shoulderLift,12,12,.42,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#d0d4ca';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+32,y-104);ctx.quadraticCurveTo(x+45,y-111,x+49,y-94);ctx.moveTo(x+82,y-109);ctx.quadraticCurveTo(x+94,y-108,x+98,y-91);ctx.stroke();
 // Exposed ribs and long tendon lines on the grey, taut skin.
 ctx.strokeStyle='#434c4e';ctx.lineWidth=2.6;ctx.beginPath();
 for(let q=0;q<5;q++){ctx.moveTo(x+47+q*7,y-82);ctx.quadraticCurveTo(x+42+q*7,y-72,x+51+q*7,y-62);}
 ctx.stroke();ctx.strokeStyle='#c3c9c1';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+53,y-111);ctx.lineTo(x+56,y-75);ctx.moveTo(x+67,y-116);ctx.lineTo(x+72,y-70);ctx.stroke();
 // Black restraint harness and metal spinal cage run across the chest/back.
 ctx.fillStyle='#161d20';ctx.beginPath();ctx.moveTo(x+31,y-111);ctx.lineTo(x+47,y-118);ctx.lineTo(x+100,y-76);ctx.lineTo(x+91,y-65);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+99,y-110);ctx.lineTo(x+87,y-119);ctx.lineTo(x+34,y-72);ctx.lineTo(x+40,y-62);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#9e987f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+35,y-110);ctx.lineTo(x+91,y-70);ctx.moveTo(x+96,y-110);ctx.lineTo(x+42,y-66);ctx.stroke();
 ctx.fillStyle='#b3b6ab';ctx.fillRect(x+59,y-95,12,11);ctx.fillStyle='#343d40';ctx.fillRect(x+62,y-92,6,5);
 ctx.strokeStyle='#242d30';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+48,y-121);ctx.lineTo(x+53,y-139);ctx.moveTo(x+82,y-121);ctx.lineTo(x+80,y-139);ctx.stroke();
 for(const [bx,by] of [[x+36,y-108],[x+92,y-108],[x+48,y-70],[x+86,y-71]]){ctx.fillStyle='#b8b6a6';ctx.beginPath();ctx.arc(bx,by,2.5,0,Math.PI*2);ctx.fill();}
 // Thick, elongated arms reach down to the floor; the leading limb changes pose during the attack tell.
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#6c7777';ctx.lineWidth=19;ctx.beginPath();
 ctx.moveTo(x+37,y-100-shoulderLift);ctx.lineTo(x+23+(leadHandX-(x+12))*.25,y-64+(run?5:0));ctx.lineTo(leadHandX+7,y-29+ (lunge?-5:0));
 ctx.moveTo(x+91,y-99-shoulderLift);ctx.lineTo(x+102+(rearHandX-(x+106))*.3,y-62+(run?5:0));ctx.lineTo(rearHandX,y-28+(rake?-7:0));ctx.stroke();
 ctx.strokeStyle='#b8c0b8';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x+34,y-96-shoulderLift);ctx.lineTo(x+24+(leadHandX-(x+12))*.25,y-64+(run?5:0));ctx.lineTo(leadHandX+7,y-29+(lunge?-5:0));ctx.moveTo(x+90,y-96-shoulderLift);ctx.lineTo(x+101+(rearHandX-(x+106))*.3,y-62+(run?5:0));ctx.lineTo(rearHandX,y-28+(rake?-7:0));ctx.stroke();
 // Giant palms, knuckles and long, dark hooked claws.
 for(const [hx,hy,side] of [[leadHandX,y-25+(lunge?-5:0),-1],[rearHandX,y-24+(rake?-7:0),1]]){
  ctx.fillStyle='#939e9c';ctx.beginPath();ctx.ellipse(hx,hy,14,11,-.18*side,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#687477';for(let k=0;k<4;k++){ctx.beginPath();ctx.arc(hx-9+k*6,hy-4+(k%2),3.7,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#20292b';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();
  for(let k=0;k<4;k++){const root=hx-10+k*6;ctx.moveTo(root,hy+1);ctx.quadraticCurveTo(root+side*2,hy+9,root+side*5,hy+18+(k%2)*3);}
  ctx.stroke();ctx.strokeStyle='#c7cec7';ctx.lineWidth=1;ctx.beginPath();for(let k=0;k<4;k++){const root=hx-10+k*6;ctx.moveTo(root,hy+1);ctx.lineTo(root+side*4,hy+15);}ctx.stroke();
 }
 // Neck joins the torso directly to the mask. The lower face is exposed beneath the helmet.
 ctx.fillStyle='#707b7d';ctx.beginPath();ctx.moveTo(x+54,y-127);ctx.lineTo(x+57,y-143);ctx.lineTo(x+83,y-143);ctx.lineTo(x+89,y-122);ctx.lineTo(x+81,y-108);ctx.lineTo(x+59,y-110);ctx.closePath();ctx.fill();
 const helmet=ctx.createLinearGradient(x+46,y-174,x+88,y-123);helmet.addColorStop(0,'#d5dad2');helmet.addColorStop(.22,'#849194');helmet.addColorStop(.48,'#273238');helmet.addColorStop(.7,'#667175');helmet.addColorStop(1,'#121a1e');
 // Perforated metal cage helmet, with riveted crown and a heavy lower face guard.
 ctx.fillStyle='#11191d';ctx.beginPath();ctx.moveTo(x+43,y-139);ctx.lineTo(x+44,y-160);ctx.quadraticCurveTo(x+47,y-177,x+66,y-179);ctx.quadraticCurveTo(x+89,y-177,x+94,y-159);ctx.lineTo(x+91,y-132);ctx.lineTo(x+81,y-124);ctx.lineTo(x+52,y-127);ctx.closePath();ctx.fill();
 ctx.fillStyle=helmet;ctx.beginPath();ctx.moveTo(x+47,y-141);ctx.lineTo(x+48,y-158);ctx.quadraticCurveTo(x+51,y-173,x+67,y-175);ctx.quadraticCurveTo(x+86,y-173,x+90,y-158);ctx.lineTo(x+87,y-137);ctx.lineTo(x+79,y-130);ctx.lineTo(x+54,y-131);ctx.closePath();ctx.fill();
 ctx.fillStyle='#1b2428';ctx.beginPath();ctx.moveTo(x+49,y-147);ctx.lineTo(x+88,y-147);ctx.lineTo(x+85,y-137);ctx.lineTo(x+53,y-137);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#c0c7c0';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+48,y-158);ctx.quadraticCurveTo(x+68,y-180,x+89,y-157);ctx.moveTo(x+51,y-143);ctx.lineTo(x+85,y-140);ctx.stroke();
 // Rows of circular perforations on the steel face plate.
 ctx.fillStyle='#0a1013';for(let row=0;row<3;row++)for(let col=0;col<5;col++){const hx=x+55+col*6.3+(row%2)*1.5,hy=y-160+row*7.3;ctx.beginPath();ctx.arc(hx,hy,1.65,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#aeb8b5';ctx.lineWidth=.6;ctx.stroke();}
 ctx.fillStyle='#aab4b0';for(const [hx,hy] of [[x+49,y-159],[x+89,y-158],[x+52,y-139],[x+85,y-137]]){ctx.beginPath();ctx.arc(hx,hy,2.1,0,Math.PI*2);ctx.fill();}
 // The original Sniffer's face is concealed by a fitted steel respirator, not an exposed monster snarl.
 ctx.fillStyle='#090f12';ctx.beginPath();ctx.ellipse(x+59,y-135,7,3,-.12,0,Math.PI*2);ctx.ellipse(x+78,y-134,7,3,.12,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#10191d';ctx.beginPath();ctx.moveTo(x+55,y-130);ctx.lineTo(x+84,y-129);ctx.lineTo(x+86,y-111);ctx.lineTo(x+77,y-104);ctx.lineTo(x+62,y-106);ctx.lineTo(x+54,y-115);ctx.closePath();ctx.fill();
 ctx.fillStyle='#657176';ctx.beginPath();ctx.moveTo(x+57,y-128);ctx.lineTo(x+82,y-127);ctx.lineTo(x+81,y-113);ctx.lineTo(x+75,y-108);ctx.lineTo(x+64,y-110);ctx.lineTo(x+58,y-117);ctx.closePath();ctx.fill();
 ctx.fillStyle='#202c31';ctx.fillRect(x+61,y-125,17,4);ctx.fillRect(x+64,y-118,12,4);
 ctx.fillStyle='#11191d';ctx.fillRect(x+65,y-113,10,4);ctx.fillStyle='#aab4b0';ctx.fillRect(x+67,y-112,6,2);
 // Twin filter canisters and ribbed breathing hoses sit below the mask cheeks.
 for(const side of [-1,1]){const cx=x+70+side*18;ctx.fillStyle='#131c20';ctx.fillRect(cx-4,y-126,8,18);ctx.fillStyle='#738087';ctx.fillRect(cx-3,y-124,6,12);ctx.fillStyle='#202a2f';ctx.fillRect(cx-4,y-111,8,5);ctx.fillStyle='#aeb8b3';ctx.fillRect(cx-2,y-123,2,8);}
 ctx.strokeStyle='#252e32';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+54,y-119);ctx.quadraticCurveTo(x+48,y-108,x+57,y-101);ctx.moveTo(x+86,y-119);ctx.quadraticCurveTo(x+94,y-108,x+84,y-101);ctx.stroke();
 ctx.strokeStyle='#aab4b0';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+59,y-123);ctx.lineTo(x+80,y-123);ctx.moveTo(x+63,y-115);ctx.lineTo(x+77,y-115);ctx.stroke();
 ctx.strokeStyle='#171e21';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+55,y-127);ctx.lineTo(x+59,y-111);ctx.moveTo(x+83,y-127);ctx.lineTo(x+82,y-111);ctx.stroke();
 // The dynamite carrier is a strapped-on pack, never a floating accessory.
 if(e.dynamiteVariant){ctx.fillStyle='#20272a';ctx.fillRect(x+20,y-110,16,34);ctx.strokeStyle='#a69570';ctx.lineWidth=2;ctx.strokeRect(x+20,y-110,16,34);ctx.fillStyle='#8e3c31';for(let q=0;q<3;q++)ctx.fillRect(x+22+q*4.3,y-106,3,26);ctx.strokeStyle='#d7c28a';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+26,y-108);ctx.lineTo(x+18,y-120);ctx.stroke();if(e.dynamiteFusing){ctx.fillStyle='#ffd16b';ctx.shadowColor='#ff8138';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(x+18,y-121,3+Math.sin(gameClock*36),0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}}
 ctx.restore();
 if(run){ctx.save();ctx.globalAlpha=.32;ctx.strokeStyle='#aab7ad';ctx.lineWidth=2;ctx.beginPath();for(let q=0;q<3;q++){ctx.moveTo(x+43,y-105+q*8);ctx.lineTo(x+24-stride*13,y-70+q*9);ctx.lineTo(x+5-stride*19,y-58+q*10);}ctx.stroke();ctx.restore();}
 if(wind){ctx.strokeStyle='#e1d7c1';ctx.lineWidth=2;ctx.globalAlpha=.65;ctx.beginPath();ctx.arc(x+61,y-54,54,-1.22,.55);ctx.stroke();ctx.globalAlpha=1;}
 ctx.restore();
}
function drawAwarenessIndicator(e){
 const state=e.awarenessState;
 if(e.dead||!['suspicion','search','alert'].includes(state))return;
 const style=state==='suspicion'?{color:'#e7bb62',glyph:'?'}:state==='search'?{color:'#f0d47b',glyph:'…'}:{color:'#ed675c',glyph:'!'};
 // Awareness badges stay outside the silhouette, level with the head.
 // Flip them to the left only when the enemy is close to the right viewport edge.
 const rightX=e.x+e.w+12;
 const x=rightX+9<=W?rightX:e.x-12;
 const y=e.y-e.h+21;
 ctx.save();ctx.globalAlpha=.9;ctx.fillStyle='rgba(15,21,24,.86)';ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=style.color;ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=style.color;ctx.font='bold 11px Consolas';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(style.glyph,x,y+.5);ctx.restore();
}
function drawSoldier(e){
 const depth=Math.max(0,Number(e?.flankDepthOffset)||0);
 ctx.save();if(depth)ctx.translate(0,depth);
 try{drawSoldierCore(e);drawAwarenessIndicator(e);}finally{ctx.restore();}
}

function drawSoldierCore(e){
 if(e.type===13){drawSniffer(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===12){drawShieldSoldier(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===11){drawUberMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===10){drawGeist(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===7){drawWarDog(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===9){drawLooper(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const t=enemyTypes[e.type],x=e.x,y=e.y;
 if(t.kind==='mutant'){drawMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(t.kind==='turret'){drawMachine(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const ss=t.kind==='ss',scout=e.type===2,assault=e.type===1;
 drawDynamicGroundShadow(e);
 const gait=(e.walkBlend??1),sway=Math.sin((e.runPhase||0)*1.7)*1.8*gait,step=Math.sin((e.runPhase||0)*3.2)*6*gait;
 const skin=ss?'#c9a18b':'#d0aa8d',coat=ss?'#171c20':scout?'#77745c':assault?'#485849':'#56645e',dark=ss?'#0c1115':'#303a37',pants=ss?'#252a2d':'#4a5149';
 ctx.save();ctx.translate(x,y);ctx.scale(ss?.8316:.74844,.6666);ctx.translate(-x,-y);ctx.translate(0,sway); if(e.hit>0)ctx.globalAlpha=.58;
 // Boots, trousers and articulated knees.
 ctx.fillStyle=pants;ctx.beginPath();ctx.moveTo(x+14,y-47);ctx.lineTo(x+34,y-45);ctx.lineTo(x+32+step,y-9);ctx.lineTo(x+19+step,y-7);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+37,y-45);ctx.lineTo(x+53,y-47);ctx.lineTo(x+57-step,y-8);ctx.lineTo(x+43-step,y-7);ctx.closePath();ctx.fill();
 ctx.fillStyle='#171d20';ctx.fillRect(x+14+step,y-10,20,8);ctx.fillRect(x+41-step,y-10,20,8);
 ctx.fillStyle=ss?'#34393b':'#62685d';ctx.fillRect(x+18,y-37,13,5);ctx.fillRect(x+42,y-37,12,5);
 // Broad hip bridge overlaps both trouser roots during the full stride cycle.
 ctx.fillStyle=ss?'#20262a':'#3b443e';ctx.beginPath();ctx.moveTo(x+10,y-54);ctx.lineTo(x+63,y-54);ctx.lineTo(x+65,y-42);ctx.lineTo(x+56,y-36);ctx.lineTo(x+19,y-36);ctx.lineTo(x+8,y-44);ctx.closePath();ctx.fill();
 // Continuous waist overlap bridges both trouser tops; it is deliberately wider
 // and lower than the jacket hem so gait offsets cannot expose a floating seam.
 ctx.fillStyle=ss?'#141b20':'#404a40';ctx.beginPath();ctx.moveTo(x+15,y-50);ctx.lineTo(x+59,y-50);ctx.lineTo(x+61,y-39);ctx.lineTo(x+53,y-34);ctx.lineTo(x+21,y-34);ctx.lineTo(x+13,y-40);ctx.closePath();ctx.fill();
 ctx.strokeStyle=ss?'#555b5e':'#7b806e';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+18,y-48);ctx.lineTo(x+57,y-48);ctx.stroke();
 // Belt and torso: SS gets a black tailored tunic, Wehrmacht field-grey with webbing.
 ctx.fillStyle=coat;ctx.beginPath();ctx.moveTo(x+17,y-100);ctx.lineTo(x+10,y-83);ctx.lineTo(x+13,y-48);ctx.lineTo(x+58,y-48);ctx.lineTo(x+63,y-83);ctx.lineTo(x+52,y-100);ctx.closePath();ctx.fill();
 ctx.fillStyle=ss?'#080d11':'#35423d';ctx.fillRect(x+12,y-83,50,5);ctx.fillStyle=ss?'#9b9a8d':'#b3a77f';ctx.fillRect(x+34,y-84,8,7);
 // Jacket lapels, seams and pocket flaps.
 ctx.strokeStyle=ss?'#596065':'#9a9c8d';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+32,y-99);ctx.lineTo(x+27,y-82);ctx.lineTo(x+35,y-75);ctx.moveTo(x+42,y-99);ctx.lineTo(x+47,y-82);ctx.lineTo(x+39,y-75);ctx.stroke();
 ctx.fillStyle=ss?'#242b30':'#69736a';ctx.fillRect(x+17,y-76,12,11);ctx.fillRect(x+46,y-76,12,11);ctx.strokeStyle=ss?'#70777a':'#a9a895';ctx.strokeRect(x+17,y-76,12,11);ctx.strokeRect(x+46,y-76,12,11);
 if(!ss){ctx.fillStyle='#343f3b';ctx.fillRect(x+4,y-91,10,34);ctx.fillRect(x+57,y-91,10,34);ctx.fillStyle='#8a8d7b';ctx.fillRect(x+5,y-89,8,4);ctx.fillRect(x+58,y-89,8,4);}
 // Neck, ears and sculpted face with nose, jaw, eyes and expression.
 ctx.fillStyle=skin;ctx.fillRect(x+30,y-111,13,14);ctx.beginPath();ctx.moveTo(x+22,y-132);ctx.quadraticCurveTo(x+24,y-145,x+37,y-145);ctx.quadraticCurveTo(x+51,y-143,x+53,y-131);ctx.lineTo(x+49,y-112);ctx.quadraticCurveTo(x+37,y-103,x+25,y-113);ctx.closePath();ctx.fill();
 ctx.fillStyle=ss?'#8b5d50':'#9b6c55';ctx.fillRect(x+22,y-130,4,9);ctx.fillRect(x+50,y-130,4,9);
 ctx.fillStyle='#4b342d';ctx.fillRect(x+27,y-133,8,3);ctx.fillRect(x+40,y-133,8,3);ctx.fillStyle='#e4d2b7';ctx.fillRect(x+28,y-128,6,3);ctx.fillRect(x+41,y-128,6,3);ctx.fillStyle='#30302c';ctx.fillRect(x+30,y-128,3,3);ctx.fillRect(x+43,y-128,3,3);
 ctx.fillStyle='#9a705d';ctx.beginPath();ctx.moveTo(x+36,y-127);ctx.lineTo(x+33,y-119);ctx.lineTo(x+39,y-118);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#68483e';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+30,y-113);ctx.quadraticCurveTo(x+37,y-109,x+45,y-114);ctx.stroke();
 if(ss){ctx.fillStyle='#403a34';ctx.fillRect(x+28,y-115,18,3);}else{ctx.fillStyle='#735246';ctx.fillRect(x+29,y-114,5,2);ctx.fillRect(x+40,y-114,5,2);}
 // Distinct headgear: Heer M40/M42 steel helmet; SS black service cap with visor and piping.
 if(ss){
  // Broad SS peaked service cap with crown, piping, visor and front badge.
  ctx.fillStyle='#080d11';ctx.beginPath();ctx.moveTo(x+17,y-137);ctx.quadraticCurveTo(x+19,y-151,x+37,y-155);ctx.quadraticCurveTo(x+57,y-153,x+59,y-137);ctx.lineTo(x+54,y-132);ctx.lineTo(x+22,y-132);ctx.closePath();ctx.fill();
  ctx.fillStyle='#252d32';ctx.beginPath();ctx.moveTo(x+20,y-140);ctx.quadraticCurveTo(x+38,y-147,x+56,y-140);ctx.lineTo(x+55,y-136);ctx.lineTo(x+21,y-136);ctx.closePath();ctx.fill();
  ctx.fillStyle='#080c10';ctx.beginPath();ctx.ellipse(x+38,y-132,24,4,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a5a092';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+22,y-140);ctx.quadraticCurveTo(x+38,y-146,x+55,y-140);ctx.stroke();
  ctx.fillStyle='#b9ad8c';ctx.fillRect(x+34,y-148,9,6);ctx.fillStyle='#292c2a';ctx.fillRect(x+37,y-147,4,4);
 }else{
  ctx.fillStyle='#26312e';ctx.beginPath();ctx.moveTo(x+15,y-136);ctx.quadraticCurveTo(x+16,y-153,x+36,y-156);ctx.quadraticCurveTo(x+55,y-154,x+60,y-137);ctx.quadraticCurveTo(x+40,y-131,x+15,y-136);ctx.closePath();ctx.fill();
  ctx.fillStyle=scout?'#68694f':'#4d5c53';ctx.beginPath();ctx.moveTo(x+18,y-138);ctx.quadraticCurveTo(x+19,y-151,x+37,y-153);ctx.quadraticCurveTo(x+54,y-151,x+57,y-138);ctx.quadraticCurveTo(x+37,y-134,x+18,y-138);ctx.fill();
  ctx.strokeStyle='#9ca294';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+19,y-138);ctx.quadraticCurveTo(x+38,y-143,x+56,y-138);ctx.stroke();
  ctx.fillStyle='#9b9b87';ctx.fillRect(x+26,y-148,20,3);
 }
 // Arms and hands: gloves, cuffs, forearm folds, rifle and sling.
 ctx.strokeStyle=coat;ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+17,y-94);ctx.lineTo(x+5,y-73);ctx.lineTo(x+18,y-62);ctx.moveTo(x+55,y-94);ctx.lineTo(x+68,y-76);ctx.lineTo(x+48,y-66);ctx.stroke();
 ctx.fillStyle=ss?'#171c20':'#4a554e';ctx.fillRect(x+2,y-78,9,6);ctx.fillRect(x+63,y-81,9,6);
 ctx.fillStyle=skin;ctx.beginPath();ctx.arc(x+18,y-61,5,0,Math.PI*2);ctx.arc(x+48,y-65,5,0,Math.PI*2);ctx.fill();
 if(!ss){
  drawWehrmachtWeapon(e.type,x,y);
 }else{
  // SS knife fighters retain their legacy compact sidearm silhouette; their
  // signature animated knife is drawn immediately below.
  ctx.fillStyle='#171c1e';ctx.fillRect(x+9,y-75,49,6);ctx.fillStyle='#303b3e';ctx.fillRect(x+28,y-81,25,9);ctx.fillStyle='#111719';ctx.fillRect(x+52,y-77,25,3);ctx.fillRect(x+76,y-79,7,4);
 }
 if(ss){const swing=e.knifeSwing||0;ctx.save();ctx.translate(x+57,y-58);ctx.rotate(-.45-swing*1.65);ctx.fillStyle='#30251f';ctx.fillRect(-2,-2,7,13);ctx.fillStyle='#c5cbc5';ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(4,-27);ctx.lineTo(8,-2);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();ctx.restore();}
 if(e.type===8&&e.ssSignalPulse>0){ctx.save();ctx.globalAlpha=Math.min(1,e.ssSignalPulse*2);ctx.fillStyle='#e6c47a';ctx.font='bold 10px Consolas';ctx.textAlign='center';ctx.fillText(e.ssRole==='flanker'?'↗':'⌁',x+36,y-171);ctx.restore();}
 ctx.restore();drawAttackIndicator(e);drawStunBadge(e);
}

const LOPER_PALETTE = Object.freeze({
 bodyShadow: '#303733', flesh: '#777b70', fleshLight: '#9a9d8e', fleshHighlight: '#bbbba8',
 ribShadow: '#343b36', seam: '#a9aa98', neckShadow: '#42483f', face: '#929284', brow: '#454b43',
 eyeSocket: '#151a17', eyeGlint: '#c7a56c', nose: '#77796d', mouth: '#111512', gum: '#756057', teeth: '#d0c4a7', jaw: '#62665a', faceSeam: '#3d433b',
 armor: '#202c33', armorLight: '#4a5a61', rivet: '#87918e', armorEdge: '#718087',
 arm: '#858879', armHighlight: '#b1b29e', wrist: '#25333a', wristMetal: '#929f9d', hand: '#858677', handHighlight: '#b3b09a',
 discShadow: '#101a20', discEdge: '#34464e', discPanel: '#1c3039', discRim: '#91aeb7', coil: '#5f9eae',
 electric: '#76d8ff', fastener: '#a8b9b9'
});

function drawLooper(e){
 const x=e.x,y=e.y,phase=e.attackPhase||0,jump=Math.max(0,(e.floorY??GROUND)-e.y),pulse=.5+.5*Math.sin(phase*8);
 const gait=e.runPhase||0,walk=Math.max(0,Math.min(1,e.walkBlend||0));
 // A low, uneven hover-shuffle: the torso lurches and the long arms pendulum
 // out of phase, evoking RtCW's Looper movement without changing its bounds.
 const lurch=Math.sin(gait*2.15)*2.4*walk;
 const leftReach=Math.sin(phase*11)*3+Math.sin(gait*2.05)*4.5*walk;
 const rightReach=Math.sin(phase*11)*3-Math.sin(gait*2.05+0.75)*5.5*walk;
 ctx.save();ctx.translate(x+e.w*.5,0);ctx.scale(-1,1);ctx.translate(-(x+e.w*.5),0);
 // RtCW-inspired necroborg: desaturated grey-olive tissue, cold blue-steel armour and the original Tesla disc.
 // The animation changes gait only; the model's width/height and Tesla plate remain unchanged.
 const crouch=e.charging?13:0,bodyY=y-46-jump+crouch+lurch;
 ctx.fillStyle=LOPER_PALETTE.bodyShadow;ctx.beginPath();ctx.moveTo(x+12,bodyY-22);ctx.quadraticCurveTo(x+20,bodyY-51,x+48,bodyY-48);ctx.quadraticCurveTo(x+76,bodyY-42,x+76,bodyY-9);ctx.lineTo(x+62,bodyY+7);ctx.lineTo(x+24,bodyY+6);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.flesh;ctx.beginPath();ctx.moveTo(x+20,bodyY-22);ctx.quadraticCurveTo(x+27,bodyY-49,x+49,bodyY-43);ctx.lineTo(x+64,bodyY-19);ctx.lineTo(x+58,bodyY+2);ctx.lineTo(x+26,bodyY+1);ctx.closePath();ctx.fill();
 // Mottled tissue, dark bruising, ribs and stitched seams add texture without widening the torso.
 ctx.fillStyle=LOPER_PALETTE.fleshLight;ctx.globalAlpha=.68;ctx.beginPath();ctx.ellipse(x+37,bodyY-27,8,13,-.35,0,Math.PI*2);ctx.ellipse(x+57,bodyY-13,6,10,.3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.strokeStyle=LOPER_PALETTE.fleshHighlight;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(x+30,bodyY-30);ctx.lineTo(x+43,bodyY-18);ctx.lineTo(x+38,bodyY-3);ctx.moveTo(x+52,bodyY-34);ctx.lineTo(x+58,bodyY-19);ctx.lineTo(x+52,bodyY-5);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.ribShadow;ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+33+i*7,bodyY-15);ctx.lineTo(x+29+i*7,bodyY-3);ctx.stroke();}
 ctx.strokeStyle=LOPER_PALETTE.seam;ctx.lineWidth=1.2;for(let i=0;i<5;i++){const sx=x+25+i*8;ctx.beginPath();ctx.moveTo(sx,bodyY-36+(i%2)*3);ctx.lineTo(sx+3,bodyY-32+(i%2)*4);ctx.stroke();}
 // Hunched neck and exposed face; no modern gas-mask plate, only hollow sockets and a grimacing jaw.
 ctx.fillStyle=LOPER_PALETTE.neckShadow;ctx.beginPath();ctx.moveTo(x+35,bodyY-37);ctx.lineTo(x+37,bodyY-57);ctx.lineTo(x+53,bodyY-61);ctx.lineTo(x+64,bodyY-48);ctx.lineTo(x+60,bodyY-32);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.face;ctx.beginPath();ctx.ellipse(x+52,bodyY-57,18,16,-.18,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.brow;ctx.beginPath();ctx.moveTo(x+34,bodyY-59);ctx.lineTo(x+38,bodyY-73);ctx.lineTo(x+58,bodyY-75);ctx.lineTo(x+68,bodyY-62);ctx.lineTo(x+61,bodyY-54);ctx.closePath();ctx.fill();
 // Deep, uneven eye sockets beneath a heavy, tired brow. The eyes are small
 // and recessed, avoiding the previous bright, startled cartoon expression.
 ctx.fillStyle=LOPER_PALETTE.eyeSocket;ctx.beginPath();ctx.moveTo(x+38,bodyY-64);ctx.lineTo(x+45,bodyY-67);ctx.lineTo(x+51,bodyY-63);ctx.lineTo(x+49,bodyY-58);ctx.lineTo(x+40,bodyY-58);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+55,bodyY-64);ctx.lineTo(x+62,bodyY-66);ctx.lineTo(x+66,bodyY-61);ctx.lineTo(x+64,bodyY-57);ctx.lineTo(x+55,bodyY-58);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.eyeGlint;ctx.globalAlpha=.36+.12*pulse;ctx.fillRect(x+44,bodyY-62,2.2,1.4);ctx.fillRect(x+60,bodyY-61,1.8,1.4);ctx.globalAlpha=1;
 // Long, flattened nose with dark nostrils and hollow cheek planes.
 ctx.fillStyle=LOPER_PALETTE.nose;ctx.beginPath();ctx.moveTo(x+50,bodyY-62);ctx.lineTo(x+48,bodyY-50);ctx.lineTo(x+51,bodyY-47);ctx.lineTo(x+58,bodyY-49);ctx.lineTo(x+58,bodyY-54);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.faceSeam;ctx.beginPath();ctx.ellipse(x+50,bodyY-48,2,1.1,-.2,0,Math.PI*2);ctx.ellipse(x+57,bodyY-49,2,1.1,.2,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=LOPER_PALETTE.faceSeam;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+40,bodyY-55);ctx.lineTo(x+35,bodyY-49);ctx.lineTo(x+42,bodyY-46);ctx.moveTo(x+65,bodyY-55);ctx.lineTo(x+68,bodyY-50);ctx.lineTo(x+62,bodyY-46);ctx.stroke();
 // RtCW-like feral grimace: the upper lip is pulled back, exposing a broad,
 // irregular row of worn teeth. The dark cavity and heavy lower jaw keep it
 // feral rather than a neat cartoon smile; every mark stays inside the face.
 ctx.fillStyle=LOPER_PALETTE.jaw;ctx.beginPath();ctx.moveTo(x+41,bodyY-48);ctx.lineTo(x+46,bodyY-43);ctx.quadraticCurveTo(x+55,bodyY-39,x+65,bodyY-45);ctx.lineTo(x+67,bodyY-50);ctx.lineTo(x+61,bodyY-54);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.mouth;ctx.beginPath();ctx.moveTo(x+40,bodyY-48);ctx.quadraticCurveTo(x+52,bodyY-53,x+66,bodyY-48);ctx.lineTo(x+64,bodyY-43);ctx.quadraticCurveTo(x+53,bodyY-40,x+43,bodyY-43);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.gum;ctx.beginPath();ctx.moveTo(x+42,bodyY-48);ctx.quadraticCurveTo(x+53,bodyY-51,x+65,bodyY-47);ctx.lineTo(x+64,bodyY-45);ctx.quadraticCurveTo(x+53,bodyY-48,x+43,bodyY-45);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.teeth;ctx.beginPath();
 ctx.moveTo(x+43,bodyY-47);ctx.lineTo(x+47,bodyY-48);ctx.lineTo(x+49,bodyY-44);ctx.lineTo(x+46,bodyY-43);ctx.closePath();
 ctx.moveTo(x+49,bodyY-48);ctx.lineTo(x+53,bodyY-49);ctx.lineTo(x+55,bodyY-44);ctx.lineTo(x+51,bodyY-44);ctx.closePath();
 ctx.moveTo(x+55,bodyY-48);ctx.lineTo(x+59,bodyY-48);ctx.lineTo(x+60,bodyY-44);ctx.lineTo(x+56,bodyY-44);ctx.closePath();
 ctx.moveTo(x+61,bodyY-47);ctx.lineTo(x+65,bodyY-46);ctx.lineTo(x+63,bodyY-42);ctx.lineTo(x+60,bodyY-43);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.teeth;ctx.beginPath();ctx.moveTo(x+47,bodyY-42);ctx.lineTo(x+50,bodyY-41);ctx.lineTo(x+51,bodyY-43);ctx.lineTo(x+48,bodyY-44);ctx.closePath();ctx.fill();
 ctx.strokeStyle=LOPER_PALETTE.faceSeam;ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(x+39,bodyY-48);ctx.lineTo(x+34,bodyY-44);ctx.moveTo(x+66,bodyY-48);ctx.lineTo(x+70,bodyY-44);ctx.moveTo(x+44,bodyY-39);ctx.quadraticCurveTo(x+54,bodyY-35,x+64,bodyY-40);ctx.moveTo(x+37,bodyY-67);ctx.lineTo(x+46,bodyY-69);ctx.moveTo(x+55,bodyY-68);ctx.lineTo(x+66,bodyY-65);ctx.moveTo(x+47,bodyY-72);ctx.lineTo(x+45,bodyY-68);ctx.moveTo(x+59,bodyY-72);ctx.lineTo(x+61,bodyY-68);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.fleshHighlight;ctx.lineWidth=.9;ctx.globalAlpha=.48;ctx.beginPath();ctx.moveTo(x+38,bodyY-54);ctx.lineTo(x+43,bodyY-51);ctx.moveTo(x+64,bodyY-54);ctx.lineTo(x+60,bodyY-51);ctx.moveTo(x+47,bodyY-72);ctx.lineTo(x+44,bodyY-68);ctx.moveTo(x+60,bodyY-71);ctx.lineTo(x+63,bodyY-67);ctx.stroke();ctx.globalAlpha=1;
 // Corroded shoulder plates sit inside the original body/arm envelope.
 ctx.fillStyle=LOPER_PALETTE.armor;ctx.beginPath();ctx.moveTo(x+14,bodyY-34);ctx.lineTo(x+20,bodyY-42);ctx.lineTo(x+34,bodyY-38);ctx.lineTo(x+36,bodyY-27);ctx.lineTo(x+22,bodyY-23);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.armorLight;ctx.beginPath();ctx.moveTo(x+16,bodyY-34);ctx.lineTo(x+22,bodyY-39);ctx.lineTo(x+31,bodyY-36);ctx.lineTo(x+32,bodyY-30);ctx.lineTo(x+21,bodyY-27);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.armor;ctx.beginPath();ctx.moveTo(x+62,bodyY-37);ctx.lineTo(x+70,bodyY-42);ctx.lineTo(x+76,bodyY-34);ctx.lineTo(x+73,bodyY-23);ctx.lineTo(x+62,bodyY-25);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.rivet;for(const [rx,ry] of [[21,bodyY-34],[29,bodyY-31],[68,bodyY-34],[72,bodyY-29]]){ctx.beginPath();ctx.arc(x+rx,ry,1.5,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle=LOPER_PALETTE.armorEdge;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+22,bodyY-37);ctx.lineTo(x+29,bodyY-34);ctx.moveTo(x+66,bodyY-37);ctx.lineTo(x+71,bodyY-32);ctx.moveTo(x+19,bodyY-31);ctx.lineTo(x+26,bodyY-29);ctx.moveTo(x+64,bodyY-31);ctx.lineTo(x+70,bodyY-28);ctx.stroke();
 ctx.strokeStyle='#17242a';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+23,bodyY-35);ctx.lineTo(x+27,bodyY-32);ctx.moveTo(x+67,bodyY-35);ctx.lineTo(x+70,bodyY-31);ctx.stroke();
 // Long forearms retain the exact arm reach; add dark steel wrist cuffs and surface scoring.
 ctx.strokeStyle=LOPER_PALETTE.arm;ctx.lineWidth=13;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x+22,bodyY-29);ctx.lineTo(x+12+leftReach,bodyY-4);ctx.lineTo(x+19+leftReach,bodyY+18);ctx.moveTo(x+68,bodyY-28);ctx.lineTo(x+81-rightReach,bodyY-5);ctx.lineTo(x+74-rightReach,bodyY+17);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.armHighlight;ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(x+20,bodyY-27);ctx.lineTo(x+14+leftReach,bodyY-5);ctx.lineTo(x+20+leftReach,bodyY+12);ctx.moveTo(x+67,bodyY-26);ctx.lineTo(x+78-rightReach,bodyY-5);ctx.lineTo(x+73-rightReach,bodyY+11);ctx.stroke();
 for(const wristX of [x+14+leftReach,x+78-rightReach]){ctx.strokeStyle=LOPER_PALETTE.wrist;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(wristX-4,bodyY+4);ctx.lineTo(wristX+4,bodyY+9);ctx.stroke();ctx.fillStyle=LOPER_PALETTE.wristMetal;ctx.beginPath();ctx.arc(wristX,bodyY+7,2,0,Math.PI*2);ctx.fill();}
 for(const handX of [x+20+leftReach,x+74-rightReach]){ctx.fillStyle=LOPER_PALETTE.hand;ctx.beginPath();ctx.ellipse(handX,bodyY+17,10,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=LOPER_PALETTE.handHighlight;ctx.lineWidth=1.7;for(let f=0;f<3;f++){ctx.beginPath();ctx.moveTo(handX-5+f*5,bodyY+19);ctx.lineTo(handX-8+f*5,bodyY+27);ctx.stroke();}}
 // Keep the original lower Tesla plate's exact center, radii and silhouette; only its materials change.
 const discY=bodyY+10;ctx.fillStyle=LOPER_PALETTE.discShadow;ctx.beginPath();ctx.ellipse(x+47,discY+12,33,18,0,0,Math.PI);ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.discEdge;ctx.beginPath();ctx.ellipse(x+47,discY+10,31,16,0,Math.PI,Math.PI*2);ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.discPanel;ctx.beginPath();ctx.ellipse(x+47,discY+10,24,10,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=LOPER_PALETTE.discRim;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x+47,discY+10,20,7,0,0,Math.PI*2);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.coil;ctx.lineWidth=1.6;for(let coil=0;coil<4;coil++){const cx=x+32+coil*10;ctx.beginPath();ctx.ellipse(cx,discY+10,3,5,0,0,Math.PI*2);ctx.stroke();}
 ctx.strokeStyle='#bdd0cc';ctx.lineWidth=.8;ctx.globalAlpha=.52;ctx.beginPath();ctx.ellipse(x+47,discY+10,14,4,0,0,Math.PI*2);ctx.moveTo(x+36,discY+10);ctx.lineTo(x+40,discY+6);ctx.moveTo(x+54,discY+14);ctx.lineTo(x+59,discY+10);ctx.stroke();ctx.globalAlpha=1;
 ctx.fillStyle=LOPER_PALETTE.electric;ctx.globalAlpha=.5+.42*pulse;ctx.beginPath();ctx.arc(x+47,discY+10,8+2*pulse,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.fillStyle=LOPER_PALETTE.fastener;for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.arc(x+47+Math.cos(a)*25,discY+10+Math.sin(a)*10,2.3,0,Math.PI*2);ctx.fill();}
 // Small wear marks on the face and armour add definition without expanding the silhouette.
 ctx.strokeStyle='#c0c0ac';ctx.lineWidth=.8;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(x+28,bodyY-25);ctx.lineTo(x+34,bodyY-22);ctx.moveTo(x+59,bodyY-25);ctx.lineTo(x+65,bodyY-28);ctx.stroke();ctx.globalAlpha=1;
 // Charge telegraph: electric filaments crawl over the plate before ground discharge.
 if(e.charging){ctx.strokeStyle='#c3faff';ctx.lineWidth=2;ctx.globalAlpha=.7+.3*pulse;for(let i=0;i<5;i++){const sx=x+25+i*11;ctx.beginPath();ctx.moveTo(sx,discY+8);ctx.lineTo(sx+rand(-7,7),discY+20+rand(3,12));ctx.lineTo(sx+rand(-12,12),GROUND-2);ctx.stroke();}ctx.globalAlpha=1;}
 ctx.restore();
}

function drawWarDog(e){
 const x=e.x,y=e.y,phase=e.runPhase||0,state=e.dogState||'approach';ctx.save();
 const facing=(e.facing??-1)<0?-1:1;
 const sitting=state==='sit',lying=state==='lie',resting=sitting||lying;
 const poseY=y+(lying?5:sitting?2:0);
 ctx.translate(x+35,0);ctx.scale(facing,1);ctx.translate(-(x+35),0);
 if(e.hit>0)ctx.globalAlpha=.6;
 const stride=resting?0:Math.sin(phase)*7,lift=resting?0:Math.max(0,Math.cos(phase))*4;
 // The torso lowers naturally as the guard dog sits and settles onto its belly.
 ctx.fillStyle='#a16d42';ctx.beginPath();ctx.ellipse(x+34,poseY-(lying?25:28),28,lying?12:13,-.08,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#252729';ctx.beginPath();ctx.moveTo(x+10,poseY-37);ctx.lineTo(x+27,poseY-45);ctx.lineTo(x+52,poseY-41);ctx.lineTo(x+61,poseY-28);ctx.lineTo(x+47,poseY-20);ctx.lineTo(x+18,poseY-22);ctx.closePath();ctx.fill();
 ctx.fillStyle='#c08a55';ctx.fillRect(x+47,poseY-36,18,17);ctx.fillStyle='#3a3029';ctx.fillRect(x+56,poseY-40,17,12);
 if(state==='leap'||state==='latched'){
  ctx.fillStyle='#1a1716';ctx.fillRect(x+65,poseY-27-(e.biteAnim>0?3:0),15,8);
  ctx.fillStyle='#e4d7bd';for(let k=0;k<3;k++)ctx.fillRect(x+67+k*3,poseY-26,2,4);
 }
 // Ear roots overlap the crown/temple silhouette by 8-10px so they remain attached in every facing and gait pose.
 ctx.fillStyle='#252729';ctx.beginPath();ctx.moveTo(x+53,poseY-40);ctx.lineTo(x+55,poseY-60);ctx.lineTo(x+62,poseY-54);ctx.lineTo(x+66,poseY-38);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+63,poseY-39);ctx.lineTo(x+76,poseY-56);ctx.lineTo(x+78,poseY-53);ctx.lineTo(x+75,poseY-32);ctx.closePath();ctx.fill();
 ctx.fillStyle='#8b6048';ctx.beginPath();ctx.moveTo(x+56,poseY-43);ctx.lineTo(x+57,poseY-54);ctx.lineTo(x+62,poseY-41);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+68,poseY-40);ctx.lineTo(x+74,poseY-50);ctx.lineTo(x+73,poseY-38);ctx.closePath();ctx.fill();
 ctx.fillStyle='#d0a06a';ctx.fillRect(x+66,poseY-29,12,6);ctx.fillStyle='#f2d9b2';ctx.fillRect(x+68,poseY-27-(e.biteAnim>0?2:0),7,2);
 ctx.fillStyle='#111719';ctx.fillRect(x+76,poseY-29,5,5);ctx.fillStyle='#e5c66d';ctx.fillRect(x+67,poseY-40,4,4);
 ctx.fillStyle='#343b3b';ctx.fillRect(x+19,poseY-44,29,8);ctx.fillRect(x+25,poseY-38,8,17);
 ctx.fillStyle='#87918b';ctx.fillRect(x+27,poseY-43,5,4);ctx.fillRect(x+39,poseY-41,7,4);
 ctx.strokeStyle='#252a2b';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+18,poseY-40);ctx.lineTo(x+45,poseY-20);ctx.moveTo(x+43,poseY-41);ctx.lineTo(x+25,poseY-20);ctx.stroke();
 if(lying){
  // Front legs extend forward while the hind legs remain folded under the body.
  ctx.strokeStyle='#6c4b32';ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(x+48,poseY-19);ctx.lineTo(x+62,poseY-11);ctx.lineTo(x+75,poseY-10);
  ctx.moveTo(x+55,poseY-18);ctx.lineTo(x+67,poseY-7);ctx.lineTo(x+78,poseY-7);
  ctx.moveTo(x+18,poseY-19);ctx.lineTo(x+11,poseY-9);ctx.lineTo(x+28,poseY-7);
  ctx.moveTo(x+27,poseY-18);ctx.lineTo(x+22,poseY-8);ctx.lineTo(x+36,poseY-7);ctx.stroke();
  ctx.fillStyle='#242729';ctx.fillRect(x+72,poseY-12,12,5);ctx.fillRect(x+75,poseY-9,10,4);
 }else if(sitting){
  // Seated pose: hindquarters tucked, forelegs planted vertically.
  ctx.strokeStyle='#6c4b32';ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(x+17,poseY-22);ctx.lineTo(x+10,poseY-10);ctx.lineTo(x+28,poseY-5);
  ctx.moveTo(x+27,poseY-20);ctx.lineTo(x+34,poseY-9);ctx.lineTo(x+45,poseY-5);
  ctx.moveTo(x+49,poseY-21);ctx.lineTo(x+49,poseY-9);ctx.lineTo(x+49,poseY-3);
  ctx.moveTo(x+61,poseY-21);ctx.lineTo(x+61,poseY-9);ctx.lineTo(x+61,poseY-3);ctx.stroke();
  ctx.fillStyle='#242729';ctx.fillRect(x+43,poseY-5,12,5);ctx.fillRect(x+55,poseY-5,12,5);
 }else{
  for(const l of [{px:13,ph:stride},{px:28,ph:-stride},{px:48,ph:-stride},{px:60,ph:stride}]){
   ctx.strokeStyle='#6c4b32';ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+l.px,poseY-22);
   ctx.lineTo(x+l.px+l.ph*.55,poseY-9-lift);ctx.lineTo(x+l.px+l.ph*.8,poseY-2-lift);ctx.stroke();
   ctx.fillStyle='#242729';ctx.fillRect(x+l.px+l.ph*.8-5,poseY-3-lift,12,5);
  }
 }
 ctx.strokeStyle='#27282a';ctx.lineWidth=5;ctx.beginPath();
 ctx.moveTo(x+12,poseY-32);ctx.quadraticCurveTo(x-3,poseY-(sitting?32:lying?25:41),x-7,poseY-(lying?23:31));ctx.stroke();
 // Small tail wag while resting prevents the idle pose from looking frozen.
 if(resting){ctx.strokeStyle='#a16d42';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+4,poseY-30);ctx.quadraticCurveTo(x-3,poseY-35+Math.sin(phase*2)*2,x-8,poseY-28);ctx.stroke();}
 ctx.restore();
}

function drawGeist(e){
 if(e.geistBlinkState==='vanish') return;
 const x=e.x;
 const y=e.y;
 const p=e.flightPhase||0;
 const pulse=.5+.5*Math.sin(p*5);

 ctx.save();

 // Уменьшенная модель
 ctx.translate(x,y);
 ctx.scale(GEIST_RENDER_SCALE, GEIST_RENDER_SCALE);
 ctx.translate(-x,-y);

 ctx.globalAlpha=e.geistBlinkState==='telegraph'?.12+Math.sin(gameClock*38)*.06:e.geistBlinkState==='appear'?.26+.18*Math.sin(gameClock*44):(e.hit>0?.48:.72)+pulse*.10;
 ctx.shadowColor='#35f7ff';
 ctx.shadowBlur=38;

 // Энергетическая аура
 const aura=ctx.createRadialGradient(
   x+57,y-67,4,
   x+57,y-67,76
 );

 aura.addColorStop(0,'rgba(219,255,255,.95)');
 aura.addColorStop(.18,'rgba(74,246,255,.78)');
 aura.addColorStop(.55,'rgba(26,170,225,.34)');
 aura.addColorStop(1,'rgba(12,71,150,0)');

 ctx.fillStyle=aura;
 ctx.beginPath();
 ctx.ellipse(x+57,y-67,76,87,0,0,Math.PI*2);
 ctx.fill();

 // Основное тело
 const shroud=ctx.createLinearGradient(
   x+26,y-137,
   x+92,y-12
 );

 shroud.addColorStop(0,'rgba(170,255,255,.92)');
 shroud.addColorStop(.28,'rgba(49,222,255,.76)');
 shroud.addColorStop(.68,'rgba(21,126,213,.48)');
 shroud.addColorStop(1,'rgba(20,66,154,.06)');

 ctx.fillStyle=shroud;
 ctx.beginPath();

 ctx.moveTo(x+56,y-145);
 ctx.quadraticCurveTo(x+8,y-119,x+21,y-65);
 ctx.quadraticCurveTo(x+25,y-26,x+56,y-5);
 ctx.quadraticCurveTo(x+90,y-29,x+96,y-68);
 ctx.quadraticCurveTo(x+105,y-119,x+56,y-145);

 ctx.closePath();
 ctx.fill();

 ctx.strokeStyle='rgba(190,255,255,.85)';
 ctx.lineWidth=3;
 ctx.stroke();

 // Энергетические кольца
 for(let i=0;i<3;i++){
   const a=p*1.4+i*2.094;

   ctx.strokeStyle=i===1
     ?'rgba(195,255,255,.8)'
     :'rgba(65,220,255,.68)';

   ctx.lineWidth=5-i;
   ctx.beginPath();

   ctx.ellipse(
     x+56,y-69,
     48+i*9,
     24+i*13,
     a,
     Math.PI*.12,
     Math.PI*1.62
   );

   ctx.stroke();
 }

 // Энергетическое ядро
 ctx.fillStyle='#eaffff';
 ctx.beginPath();
 ctx.ellipse(x+57,y-72,15,23,0,0,Math.PI*2);
 ctx.fill();

 ctx.fillStyle='#4df5ff';
 ctx.beginPath();
 ctx.ellipse(x+57,y-72,9,17,0,0,Math.PI*2);
 ctx.fill();

 // Глаза
 ctx.fillStyle='#efffff';

 for(const ex of [x+43,x+70]){
   ctx.beginPath();
   ctx.arc(ex,y-101,4.2,0,Math.PI*2);
   ctx.fill();
 }

 // Нижние энергетические шлейфы
 ctx.globalAlpha=.72;
 ctx.strokeStyle='#7af6ff';
 ctx.lineWidth=3;

 for(let i=0;i<4;i++){
   const drift=Math.sin(p*2+i*1.7)*9;

   ctx.beginPath();
   ctx.moveTo(x+39+i*11,y-28);

   ctx.quadraticCurveTo(
     x+29+i*12+drift,
     y-5,
     x+35+i*10-drift,
     y+12
   );

   ctx.stroke();
 }

 // Частицы
 ctx.fillStyle='#cfffff';

 for(let i=0;i<7;i++){
   const a=p*2.2+i*.897;

   ctx.beginPath();

   ctx.arc(
     x+56+Math.cos(a)*68,
     y-69+Math.sin(a)*52,
     1.8+(i%3),
     0,
     Math.PI*2
   );

   ctx.fill();
 }

 ctx.restore();
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawAttackIndicator( ...args ) { sync(); return drawAttackIndicator(...args); },
    drawStunBadge( ...args ) { sync(); return drawStunBadge(...args); },
    drawMutant( ...args ) { sync(); return drawMutant(...args); },
    drawMachine( ...args ) { sync(); return drawMachine(...args); },
    drawUberMutant( ...args ) { sync(); return drawUberMutant(...args); },
    drawSoldier( ...args ) { sync(); return drawSoldier(...args); },
    drawLooper( ...args ) { sync(); return drawLooper(...args); },
    drawWarDog( ...args ) { sync(); return drawWarDog(...args); },
    drawGeist( ...args ) { sync(); return drawGeist(...args); } });
}

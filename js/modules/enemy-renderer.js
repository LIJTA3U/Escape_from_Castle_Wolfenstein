/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */

export const GEIST_BASE_RENDER_SCALE = 0.25;
export const GEIST_RENDER_SCALE = GEIST_BASE_RENDER_SCALE * 1.5;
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

function drawAttackIndicator(e){
 if(e.dead||e.stun>0||(!e.attackPending&&e.aim<=.04&&!e.charging&&!(e.type===7&&['windup','leap','latched'].includes(e.dogState))))return;
 const total=e.type===7?.34:e.type===11?3.5:e.type===10?1.9:e.type===8?1.45:(e.type===6||e.type===3)?1.7:e.type===9?.62:e.type===7?1.4:e.type===1?1:3.0;
 const progress=e.type===7?Math.max(0,Math.min(1,e.dogState==='windup'?1-e.dogWindup/.34:e.dogState==='leap'?1:e.dogState==='latched'?1:0)):e.type===4&&e.meleeWindup>0?Math.max(0,Math.min(1,1-e.meleeWindup/.34)):e.charging?Math.max(0,Math.min(1,1-e.chargeTimer/.62)):(e.attackPending?1:Math.max(0,Math.min(1,e.aim/total)));
 const x=e.x+e.w*.5-24,y=e.y-e.h-(e.type===11?72:19);ctx.save();ctx.fillStyle='#171d20';ctx.fillRect(x,y,48,7);ctx.fillStyle=(e.attackPending||e.charging)?'#ff795f':'#f2ce78';ctx.fillRect(x+1,y+1,46*progress,5);ctx.strokeStyle='#e9d6a4';ctx.lineWidth=1;ctx.strokeRect(x,y,48,7);ctx.restore();
}

function drawStunBadge(e){
 if(e.stun<=0)return;const x=e.x+e.w*.55,y=e.y-e.h-24+Math.sin(gameClock*9)*3;ctx.save();ctx.globalAlpha=Math.min(1,e.stun*1.7);ctx.fillStyle='#f2d47e';ctx.strokeStyle='#3d3322';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#453a2c';ctx.font='bold 15px Consolas';ctx.textAlign='center';ctx.fillText('★',x,y+5);ctx.strokeStyle='#f7dc8d';ctx.lineWidth=2;for(let i=0;i<3;i++){const a=gameClock*5+i*2.1;ctx.beginPath();ctx.arc(x+Math.cos(a)*20,y-3+Math.sin(a)*5,3,0,Math.PI*2);ctx.stroke();}ctx.restore();
}

function drawMutant(e){
 const x=e.x,y=e.y,brute=e.type===3,p=e.attackPhase||0;ctx.save();
 const bob=Math.sin(p*4)*1.5;ctx.translate(0,bob);
 if(brute){
  // Rebuilt grenadier: one coherent head, a single neck, a plated torso and an integrated forearm launcher.
  // Dark olive/ochre bio-armor replaces the old reddish duplicate-face palette.
  ctx.fillStyle='#202522';ctx.beginPath();ctx.ellipse(x+39,y-8,36,10,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#343b32';ctx.fillRect(x+12,y-48,55,42);
  ctx.fillStyle='#69705a';ctx.beginPath();ctx.moveTo(x+9,y-82);ctx.lineTo(x+16,y-99);ctx.lineTo(x+29,y-105);ctx.lineTo(x+52,y-103);ctx.lineTo(x+71,y-84);ctx.lineTo(x+67,y-43);ctx.lineTo(x+12,y-43);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8c9275';ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.lineTo(x+29,y-99);ctx.lineTo(x+50,y-97);ctx.lineTo(x+62,y-81);ctx.lineTo(x+56,y-55);ctx.lineTo(x+21,y-56);ctx.closePath();ctx.fill();
  // Ribbed chest plates, exposed tubing, rivets and a central armored sternum.
  ctx.fillStyle='#252c28';ctx.fillRect(x+27,y-91,28,31);ctx.strokeStyle='#b2a17b';ctx.lineWidth=2;for(let q=0;q<4;q++){ctx.beginPath();ctx.moveTo(x+30+q*7,y-88);ctx.lineTo(x+29+q*7,y-64);ctx.stroke();}
  ctx.fillStyle='#b2a17b';ctx.fillRect(x+34,y-79,15,5);ctx.fillStyle='#3c4840';ctx.fillRect(x+15,y-86,9,19);ctx.fillRect(x+57,y-86,9,19);
  ctx.strokeStyle='#a5aa8b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+18,y-76);ctx.bezierCurveTo(x+8,y-64,x+18,y-53,x+27,y-52);ctx.moveTo(x+58,y-75);ctx.bezierCurveTo(x+72,y-66,x+68,y-54,x+58,y-50);ctx.stroke();
  // Single oversized mutant skull with a sloped cranium, brow ridge, asymmetrical eyes and split jaw.
  ctx.fillStyle='#8b8d70';ctx.beginPath();ctx.moveTo(x+19,y-106);ctx.lineTo(x+15,y-124);ctx.quadraticCurveTo(x+18,y-148,x+39,y-151);ctx.quadraticCurveTo(x+61,y-149,x+64,y-128);ctx.lineTo(x+59,y-105);ctx.lineTo(x+51,y-91);ctx.lineTo(x+29,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#555d4d';ctx.beginPath();ctx.moveTo(x+17,y-130);ctx.lineTo(x+28,y-146);ctx.lineTo(x+42,y-140);ctx.lineTo(x+58,y-147);ctx.lineTo(x+65,y-128);ctx.lineTo(x+57,y-119);ctx.lineTo(x+24,y-120);ctx.closePath();ctx.fill();
  ctx.fillStyle='#191e1a';ctx.beginPath();ctx.ellipse(x+31,y-126,7,5,-.12,0,Math.PI*2);ctx.ellipse(x+50,y-127,6,5,.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e5bd68';ctx.beginPath();ctx.arc(x+31,y-126,2.6,0,Math.PI*2);ctx.arc(x+50,y-127,2.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#353b31';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+22,y-135);ctx.lineTo(x+38,y-132);ctx.moveTo(x+44,y-133);ctx.lineTo(x+59,y-138);ctx.stroke();
  ctx.fillStyle='#70775e';ctx.beginPath();ctx.moveTo(x+40,y-122);ctx.lineTo(x+34,y-108);ctx.lineTo(x+45,y-105);ctx.lineTo(x+51,y-114);ctx.closePath();ctx.fill();
  ctx.fillStyle='#292c26';ctx.beginPath();ctx.moveTo(x+25,y-103);ctx.quadraticCurveTo(x+40,y-112,x+57,y-101);ctx.lineTo(x+52,y-91);ctx.lineTo(x+31,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d7d1b2';for(let q=0;q<6;q++)ctx.fillRect(x+30+q*4,y-101+(q%2)*2,2.5,6);
  ctx.strokeStyle='#b6a47a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+20,y-119);ctx.lineTo(x+27,y-111);ctx.lineTo(x+23,y-103);ctx.moveTo(x+58,y-119);ctx.lineTo(x+54,y-108);ctx.stroke();
  ctx.fillStyle='#b5a47b';for(const [rx,ry] of [[18,-133],[61,-132],[23,-96],[56,-96]]){ctx.beginPath();ctx.arc(x+rx,y+ry,2.3,0,Math.PI*2);ctx.fill();}
  // Neck collar and segmented shoulder armor.
  ctx.fillStyle='#343b32';ctx.fillRect(x+25,y-59,31,13);ctx.fillStyle='#8d9476';ctx.fillRect(x+17,y-65,13,13);ctx.fillRect(x+53,y-66,14,14);
  // Left arm is a heavy claw; right arm is visibly fused to a steel grenade launcher.
  ctx.strokeStyle='#bd8064';ctx.lineWidth=17;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+18,y-77);ctx.lineTo(x+3,y-59);ctx.lineTo(x-5,y-49);ctx.stroke();
  ctx.fillStyle='#333b3d';ctx.fillRect(x-37,y-58,35,18);ctx.fillStyle='#6d7778';ctx.fillRect(x-34,y-61,31,8);ctx.fillStyle='#20282b';ctx.fillRect(x-5,y-57,13,15);
  ctx.fillStyle='#171e21';ctx.fillRect(x-39,y-55,31,11);ctx.fillStyle='#9aa39d';ctx.fillRect(x-35,y-63,5,5);ctx.fillRect(x-18,y-63,5,5);ctx.fillStyle='#0b1012';ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#87918d';ctx.fillRect(x-37,y-59,24,3);ctx.fillStyle='#111719';ctx.beginPath();ctx.arc(x-40,y-49,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();
  ctx.strokeStyle='#a66b56';ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(x+62,y-77);ctx.lineTo(x+76,y-58);ctx.lineTo(x+78,y-38);ctx.stroke();ctx.fillStyle='#c18a70';ctx.beginPath();ctx.arc(x+78,y-33,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#252a2a';ctx.fillRect(x+23,y-16,14,10);ctx.fillRect(x+47,y-16,15,10);ctx.fillStyle='#171c1d';ctx.fillRect(x+17,y-7,22,7);ctx.fillRect(x+45,y-7,23,7);
  if(e.aim>.05){ctx.fillStyle='#f7c16a';ctx.globalAlpha=.55+.45*Math.sin(gameClock*28);ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 }else{
  // Mutant hunter: enormous pale, scarred bio-engineered brute with a hunched back and oversized arms.
  const lunge=e.meleeWindup>0?Math.sin((.34-e.meleeWindup)/.34*Math.PI)*8:0;
  ctx.fillStyle='#252a27';ctx.beginPath();ctx.ellipse(x+39,y-10,36,12,0,0,Math.PI*2);ctx.fill();
  // Thick legs and torn dark shorts.
  ctx.fillStyle='#b7aaa0';ctx.beginPath();ctx.moveTo(x+18,y-38);ctx.lineTo(x+31,y-40);ctx.lineTo(x+32,y-7);ctx.lineTo(x+20,y-3);ctx.lineTo(x+12,y-10);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+42,y-39);ctx.lineTo(x+59,y-39);ctx.lineTo(x+66,y-10);ctx.lineTo(x+55,y-3);ctx.lineTo(x+43,y-9);ctx.closePath();ctx.fill();
  ctx.fillStyle='#242725';ctx.beginPath();ctx.moveTo(x+15,y-49);ctx.lineTo(x+60,y-51);ctx.lineTo(x+65,y-25);ctx.lineTo(x+45,y-18);ctx.lineTo(x+19,y-22);ctx.closePath();ctx.fill();
  // Bulky asymmetrical torso and shoulders.
  ctx.fillStyle='#b7a69b';ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.quadraticCurveTo(x+3,y-96,x+1,y-74);ctx.lineTo(x+7,y-47);ctx.quadraticCurveTo(x+17,y-36,x+35,y-43);ctx.quadraticCurveTo(x+52,y-34,x+69,y-47);ctx.lineTo(x+78,y-76);ctx.quadraticCurveTo(x+76,y-99,x+57,y-94);ctx.lineTo(x+48,y-103);ctx.lineTo(x+26,y-103);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d1bdb0';ctx.beginPath();ctx.ellipse(x+37,y-78,23,28,-.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#8d766c';ctx.beginPath();ctx.moveTo(x+17,y-91);ctx.quadraticCurveTo(x+5,y-82,x+17,y-66);ctx.lineTo(x+24,y-58);ctx.lineTo(x+28,y-82);ctx.closePath();ctx.fill();
  ctx.fillStyle='#dbc8b8';ctx.beginPath();ctx.ellipse(x+65,y-75,16,26,.22,0,Math.PI*2);ctx.fill();
  // Massive hanging forearms, with clenched hands and long fingers.
  ctx.strokeStyle='#b9a79b';ctx.lineWidth=15;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+12,y-83);ctx.lineTo(x+2-lunge,y-57);ctx.lineTo(x+7-lunge,y-31);ctx.moveTo(x+68,y-84);ctx.lineTo(x+79+lunge,y-57);ctx.lineTo(x+73+lunge,y-29);ctx.stroke();
  ctx.fillStyle='#9c897e';ctx.beginPath();ctx.ellipse(x+6-lunge,y-27,10,12,-.2,0,Math.PI*2);ctx.ellipse(x+74+lunge,y-25,11,13,.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#d2bdae';ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<3;i++){ctx.moveTo(x+1-lunge+i*5,y-23);ctx.lineTo(x-3-lunge+i*5,y-12);ctx.moveTo(x+70+lunge+i*4,y-22);ctx.lineTo(x+76+lunge+i*4,y-11);}ctx.stroke();
  // Bare, deformed head: bald scalp, sunken eyes, torn mouth and bloodied brow.
  ctx.fillStyle='#bfa99d';ctx.beginPath();ctx.moveTo(x+22,y-105);ctx.quadraticCurveTo(x+17,y-125,x+35,y-132);ctx.quadraticCurveTo(x+55,y-132,x+57,y-112);ctx.lineTo(x+51,y-96);ctx.lineTo(x+29,y-94);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8e3e36';ctx.beginPath();ctx.moveTo(x+22,y-116);ctx.lineTo(x+31,y-124);ctx.lineTo(x+37,y-115);ctx.lineTo(x+47,y-126);ctx.lineTo(x+56,y-116);ctx.lineTo(x+49,y-109);ctx.lineTo(x+30,y-108);ctx.closePath();ctx.fill();
  ctx.fillStyle='#281f1e';ctx.fillRect(x+28,y-113,7,4);ctx.fillRect(x+43,y-114,7,4);ctx.fillStyle='#e2c58b';ctx.fillRect(x+30,y-112,3,2);ctx.fillRect(x+45,y-113,3,2);
  ctx.fillStyle='#4a2928';ctx.beginPath();ctx.moveTo(x+32,y-101);ctx.lineTo(x+50,y-102);ctx.lineTo(x+46,y-95);ctx.lineTo(x+35,y-95);ctx.closePath();ctx.fill();ctx.fillStyle='#d7c9b8';for(let i=0;i<4;i++)ctx.fillRect(x+34+i*3,y-101,2,3);
  // Raised scars and veins across the exposed torso.
  ctx.strokeStyle='#8d4f48';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+18,y-82);ctx.lineTo(x+29,y-73);ctx.lineTo(x+23,y-61);ctx.moveTo(x+52,y-88);ctx.lineTo(x+43,y-77);ctx.lineTo(x+56,y-65);ctx.stroke();
  if(e.meleeWindup>0){ctx.strokeStyle='#e9b47d';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+39,y-57,53,-.9,.9);ctx.stroke();}

 }
 ctx.restore();
}

function drawMachine(e){
 const x=e.x,y=e.y,heavy=e.type===6,p=e.attackPhase||0;ctx.save();
 const servo=Math.sin(p*5)*2;
 ctx.fillStyle='#202a30';ctx.fillRect(x+8,y-42,heavy?60:49,38);ctx.fillStyle=heavy?'#a9a38f':'#839196';ctx.fillRect(x+11,y-82,heavy?58:45,43);ctx.fillStyle='#4b5a60';ctx.fillRect(x+4,y-74,14,29);ctx.fillRect(x+54,y-74,17,30);
 ctx.fillStyle='#1c252a';ctx.fillRect(x+17,y-91,heavy?49:34,19);ctx.fillStyle='#c56e51';ctx.fillRect(x+24,y-86,heavy?32:20,6);
 // Pistons and exposed cable bundles.
 ctx.strokeStyle='#a5b0ad';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+17,y-44);ctx.lineTo(x+13,y-18+servo);ctx.moveTo(x+58,y-44);ctx.lineTo(x+64,y-17-servo);ctx.stroke();
 ctx.strokeStyle='#6d8390';ctx.lineWidth=2;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x+22+i*5,y-79);ctx.lineTo(x+17+i*4,y-48);ctx.stroke();}
 ctx.fillStyle='#56646a';ctx.fillRect(x+4,y-15,24,13);ctx.fillRect(x+49,y-15,25,13);ctx.fillStyle='#151d21';ctx.fillRect(x,y-5,31,5);ctx.fillRect(x+48,y-5,31,5);
 if(heavy){
  // Heavy automaton shoulder cannon and segmented armored plates.
  ctx.fillStyle='#6f7c81';ctx.fillRect(x-5,y-93,25,23);ctx.fillRect(x+56,y-94,25,27);ctx.fillStyle='#20292f';ctx.fillRect(x+61,y-101,21,9);ctx.fillStyle='#e9a45f';ctx.fillRect(x+73,y-100,6,5);
  ctx.fillStyle='#d0c7ac';ctx.fillRect(x+23,y-39,32,8);ctx.fillStyle='#303b42';ctx.fillRect(x+29,y-31,19,6);
 }else{
  ctx.fillStyle='#303d44';ctx.fillRect(x-3,y-68,18,18);ctx.fillStyle='#8ed6d9';ctx.fillRect(x+1,y-65,6,8);
  ctx.fillStyle='#77888d';ctx.fillRect(x+29,y-38,10,18);ctx.fillStyle='#20292d';ctx.fillRect(x+26,y-21,18,8);
 }
 ctx.restore();
}

function drawUberMutant(e){drawUberMutantSprite(ctx,e,gameClock);}

function drawSoldier(e){
 if(e.type===11){drawUberMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===10){drawGeist(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===7){drawWarDog(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===9){drawLooper(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const t=enemyTypes[e.type],x=e.x,y=e.y;
 if(t.kind==='mutant'){drawMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(t.kind==='robot'){drawMachine(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const ss=t.kind==='ss',scout=e.type===2,assault=e.type===1;
 const gait=(e.walkBlend??1),sway=Math.sin((e.runPhase||0)*1.7)*1.8*gait,step=Math.sin((e.runPhase||0)*3.2)*6*gait;
 const skin=ss?'#c9a18b':'#d0aa8d',coat=ss?'#171c20':scout?'#77745c':assault?'#485849':'#56645e',dark=ss?'#0c1115':'#303a37',pants=ss?'#252a2d':'#4a5149';
 ctx.save();ctx.translate(x,y);ctx.scale(ss?.8316:.74844,.6666);ctx.translate(-x,-y);ctx.translate(0,sway); if(e.hit>0)ctx.globalAlpha=.58;
 // Boots, trousers and articulated knees.
 ctx.fillStyle=pants;ctx.beginPath();ctx.moveTo(x+14,y-47);ctx.lineTo(x+34,y-45);ctx.lineTo(x+32+step,y-9);ctx.lineTo(x+19+step,y-7);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+37,y-45);ctx.lineTo(x+53,y-47);ctx.lineTo(x+57-step,y-8);ctx.lineTo(x+43-step,y-7);ctx.closePath();ctx.fill();
 ctx.fillStyle='#171d20';ctx.fillRect(x+14+step,y-10,20,8);ctx.fillRect(x+41-step,y-10,20,8);
 ctx.fillStyle=ss?'#34393b':'#62685d';ctx.fillRect(x+18,y-37,13,5);ctx.fillRect(x+42,y-37,12,5);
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
 ctx.fillStyle='#20282b';ctx.fillRect(x+14,y-67,43,6);ctx.fillStyle='#68716d';ctx.fillRect(x+18,y-70,34,3);ctx.fillStyle='#161b1d';ctx.fillRect(x+21,y-73,28,3);ctx.fillStyle='#8a918a';ctx.fillRect(x+30,y-68,4,3);
 // A clearly readable rifle/submachine gun held in both hands, with stock, receiver, barrel and sights.
 ctx.fillStyle='#171c1e';ctx.beginPath();ctx.moveTo(x+7,y-75);ctx.lineTo(x+19,y-80);ctx.lineTo(x+56,y-80);ctx.lineTo(x+76,y-77);ctx.lineTo(x+77,y-72);ctx.lineTo(x+55,y-70);ctx.lineTo(x+24,y-70);ctx.lineTo(x+15,y-66);ctx.closePath();ctx.fill();
 ctx.fillStyle='#5a4938';ctx.fillRect(x+17,y-78,12,7);ctx.fillStyle='#303b3e';ctx.fillRect(x+29,y-82,24,11);ctx.fillStyle='#89918b';ctx.fillRect(x+33,y-84,9,2);ctx.fillStyle='#111719';ctx.fillRect(x+53,y-78,25,3);ctx.fillRect(x+75,y-79,8,4);ctx.fillRect(x+38,y-70,5,7);
 ctx.strokeStyle=skin;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+22,y-62);ctx.lineTo(x+32,y-72);ctx.moveTo(x+48,y-65);ctx.lineTo(x+47,y-73);ctx.stroke();
 ctx.strokeStyle='#242a2a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+25,y-59);ctx.lineTo(x+42,y-90);ctx.stroke();
 if(!ss&&scout){ctx.fillStyle='#b5a77b';ctx.fillRect(x+4,y-97,8,7);ctx.fillStyle='#4b564e';ctx.fillRect(x+6,y-96,4,5);}
 if(assault){ctx.fillStyle='#b2aa91';ctx.fillRect(x+17,y-70,8,4);ctx.fillRect(x+49,y-70,8,4);}
 if(ss){const swing=e.knifeSwing||0;ctx.save();ctx.translate(x+57,y-58);ctx.rotate(-.45-swing*1.65);ctx.fillStyle='#30251f';ctx.fillRect(-2,-2,7,13);ctx.fillStyle='#c5cbc5';ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(4,-27);ctx.lineTo(8,-2);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();ctx.restore();}
 ctx.restore();drawAttackIndicator(e);drawStunBadge(e);
}

function drawLooper(e){
 const x=e.x,y=e.y,phase=e.attackPhase||0,jump=Math.max(0,(e.floorY??GROUND)-e.y),pulse=.5+.5*Math.sin(phase*8),reach=Math.sin(phase*11)*3;
 ctx.save();ctx.translate(x+e.w*.5,0);ctx.scale(-1,1);ctx.translate(-(x+e.w*.5),0);
 // No legs: the trunk ends in a bolted Tesla generator plate, the creature moves on its arms.
 const crouch=e.charging?13:0,bodyY=y-46-jump+crouch;
 ctx.fillStyle='#382b28';ctx.beginPath();ctx.moveTo(x+12,bodyY-22);ctx.quadraticCurveTo(x+20,bodyY-51,x+48,bodyY-48);ctx.quadraticCurveTo(x+76,bodyY-42,x+76,bodyY-9);ctx.lineTo(x+62,bodyY+7);ctx.lineTo(x+24,bodyY+6);ctx.closePath();ctx.fill();
 ctx.fillStyle='#8c594b';ctx.beginPath();ctx.moveTo(x+20,bodyY-22);ctx.quadraticCurveTo(x+27,bodyY-49,x+49,bodyY-43);ctx.lineTo(x+64,bodyY-19);ctx.lineTo(x+58,bodyY+2);ctx.lineTo(x+26,bodyY+1);ctx.closePath();ctx.fill();
 // Ragged skin panels, sutures and exposed bio-mechanical ribs.
 ctx.strokeStyle='#d18b69';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+30,bodyY-30);ctx.lineTo(x+43,bodyY-18);ctx.lineTo(x+38,bodyY-3);ctx.moveTo(x+52,bodyY-34);ctx.lineTo(x+58,bodyY-19);ctx.lineTo(x+52,bodyY-5);ctx.stroke();
 ctx.strokeStyle='#2c2726';ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+33+i*7,bodyY-15);ctx.lineTo(x+29+i*7,bodyY-3);ctx.stroke();}
 // Hunched neck and skull-like mask, with one continuous neck joining the torso.
 ctx.fillStyle='#75493e';ctx.beginPath();ctx.moveTo(x+35,bodyY-37);ctx.lineTo(x+37,bodyY-57);ctx.lineTo(x+53,bodyY-61);ctx.lineTo(x+64,bodyY-48);ctx.lineTo(x+60,bodyY-32);ctx.closePath();ctx.fill();
 ctx.fillStyle='#b7a68c';ctx.beginPath();ctx.ellipse(x+52,bodyY-57,18,16,-.18,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#292f2d';ctx.beginPath();ctx.moveTo(x+34,bodyY-59);ctx.lineTo(x+38,bodyY-73);ctx.lineTo(x+58,bodyY-75);ctx.lineTo(x+68,bodyY-62);ctx.lineTo(x+61,bodyY-54);ctx.closePath();ctx.fill();
 ctx.fillStyle='#e3bd73';ctx.globalAlpha=.8+.2*pulse;ctx.fillRect(x+42,bodyY-63,7,4);ctx.fillRect(x+57,bodyY-63,6,4);ctx.globalAlpha=1;
 ctx.fillStyle='#273033';ctx.fillRect(x+43,bodyY-48,19,9);ctx.strokeStyle='#81928a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+54,bodyY-41,7,-.4,2.9);ctx.stroke();
 // Long forearms support the whole creature; both hands have knuckles and hooked fingers.
 ctx.strokeStyle='#6c554c';ctx.lineWidth=13;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x+22,bodyY-29);ctx.lineTo(x+12+reach,bodyY-4);ctx.lineTo(x+19+reach,bodyY+18);ctx.moveTo(x+68,bodyY-28);ctx.lineTo(x+81-reach,bodyY-5);ctx.lineTo(x+74-reach,bodyY+17);ctx.stroke();
 ctx.strokeStyle='#b77a60';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+20,bodyY-27);ctx.lineTo(x+14+reach,bodyY-5);ctx.lineTo(x+20+reach,bodyY+12);ctx.moveTo(x+67,bodyY-26);ctx.lineTo(x+78-reach,bodyY-5);ctx.lineTo(x+73-reach,bodyY+11);ctx.stroke();
 for(const handX of [x+20+reach,x+74-reach]){ctx.fillStyle='#8d5a49';ctx.beginPath();ctx.ellipse(handX,bodyY+17,10,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d1a07b';ctx.lineWidth=2;for(let f=0;f<3;f++){ctx.beginPath();ctx.moveTo(handX-5+f*5,bodyY+19);ctx.lineTo(handX-8+f*5,bodyY+27);ctx.stroke();}}
 // Amputated lower-body terminates in an unmistakable half-spherical Tesla plate.
 const discY=bodyY+10;ctx.fillStyle='#1c282c';ctx.beginPath();ctx.ellipse(x+47,discY+12,33,18,0,0,Math.PI);ctx.fill();ctx.fillStyle='#647f81';ctx.beginPath();ctx.ellipse(x+47,discY+10,31,16,0,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle='#26383e';ctx.beginPath();ctx.ellipse(x+47,discY+10,24,10,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#b5d6d1';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x+47,discY+10,20,7,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#71e5f0';ctx.globalAlpha=.55+.42*pulse;ctx.beginPath();ctx.arc(x+47,discY+10,8+2*pulse,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.fillStyle='#a6b7ab';for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.arc(x+47+Math.cos(a)*25,discY+10+Math.sin(a)*10,2.3,0,Math.PI*2);ctx.fill();}
 // Charge telegraph: electric filaments crawl over the plate before ground discharge.
 if(e.charging){ctx.strokeStyle='#bafcff';ctx.lineWidth=2;ctx.globalAlpha=.7+.3*pulse;for(let i=0;i<5;i++){const sx=x+25+i*11;ctx.beginPath();ctx.moveTo(sx,discY+8);ctx.lineTo(sx+rand(-7,7),discY+20+rand(3,12));ctx.lineTo(sx+rand(-12,12),GROUND-2);ctx.stroke();}ctx.globalAlpha=1;}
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
 ctx.fillStyle='#171c1e';ctx.beginPath();ctx.moveTo(x+53,poseY-40);ctx.lineTo(x+55,poseY-60);ctx.lineTo(x+65,poseY-43);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+65,poseY-41);ctx.lineTo(x+76,poseY-56);ctx.lineTo(x+75,poseY-37);ctx.closePath();ctx.fill();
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
 const x=e.x;
 const y=e.y;
 const p=e.flightPhase||0;
 const pulse=.5+.5*Math.sin(p*5);

 ctx.save();

 // Уменьшенная модель
 ctx.translate(x,y);
 ctx.scale(GEIST_RENDER_SCALE, GEIST_RENDER_SCALE);
 ctx.translate(-x,-y);

 ctx.globalAlpha=(e.hit>0?.48:.72)+pulse*.10;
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

import { selectGeistSpriteFrame } from '../geist-sprite-atlas.js';
import { GEIST_SOURCE_CENTER_X, GEIST_WIDTH_SCALE } from '../geist-geometry.js';
/** Dedicated canvas models for beasts. */

export function drawWarDogModel(e, scope = {}){
  const { ctx } = scope;

 const x=e.x,y=e.y,phase=e.runPhase||0,state=e.dogState||'approach';ctx.save();
 const facing=(e.facing??-1)<0?-1:1;
 const sitting=state==='sit',lying=state==='lie',resting=sitting||lying;
 const poseY=y+(lying?5:sitting?2:0);
 ctx.translate(x+35,0);ctx.scale(facing,1);ctx.translate(-(x+35),0);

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

export function drawGeistModel(e, scope = {}){
  const { ctx, GEIST_RENDER_SCALE, gameClock, geistSpriteAtlas, player } = scope;
  const x = e.x;
  const y = e.y;
  const p = e.flightPhase || 0;
  const pulse = .5 + .5 * Math.sin(p * 5);

  // Prefer the authored pixel-art atlas. The procedural model remains a safe
  // fallback when an image fails to load or a headless test has no DOM.
  if (geistSpriteAtlas?.ready) {
    const frame = selectGeistSpriteFrame(e, gameClock);
    const blink = e.geistBlinkState;
    const spriteWidth = Math.max(e.w * 1.32, 54);
    const spriteHeight = Math.max(e.h * 1.16, 58);
    const centerX = x + e.w * .5;
    const drawX = centerX - spriteWidth * .5;
    const drawY = y - spriteHeight + 1;
    const playerCenter = (player?.x || 0) + (player?.w || 0) * .5;
    const facing = Number.isFinite(playerCenter) && playerCenter < centerX ? -1 : 1;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(centerX, 0);
    ctx.scale(facing, 1);
    ctx.translate(-centerX, 0);
    ctx.globalAlpha = blink === 'telegraph' ? .42 + Math.sin(gameClock * 38) * .08
      : blink === 'appear' ? .88 + Math.sin(gameClock * 44) * .08
        : .92 + pulse * .08;
    ctx.shadowColor = '#35dfff';
    ctx.shadowBlur = 9;
    const drawn = geistSpriteAtlas.draw(ctx, frame, drawX, drawY, spriteWidth, spriteHeight);
    ctx.restore();
    if (drawn) return;
  }

  if (e.geistBlinkState === 'vanish') return;
  ctx.save();

 // Уменьшенная модель
 ctx.translate(x,y);
 ctx.scale(GEIST_RENDER_SCALE, GEIST_RENDER_SCALE);
 ctx.translate(-x,-y);
 // Widen the original silhouette by exactly 10% around its authored centre;
 // vertical scale and hover height remain untouched.
 ctx.translate(x + GEIST_SOURCE_CENTER_X, 0);
 ctx.scale(GEIST_WIDTH_SCALE, 1);
 ctx.translate(-(x + GEIST_SOURCE_CENTER_X), 0);

 ctx.globalAlpha=e.geistBlinkState==='telegraph'?.12+Math.sin(gameClock*38)*.06:e.geistBlinkState==='appear'?.26+.18*Math.sin(gameClock*44):.72+pulse*.10;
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

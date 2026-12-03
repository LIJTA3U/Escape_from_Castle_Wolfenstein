/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
export function createEnvironmentRenderer({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null, drawWeaponPickupModel = null }) {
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

function drawCover(c){const floorY=Number.isFinite(c.floorY)?c.floorY:GROUND;const y=floorY-c.h;ctx.save();
 if(c.type==='gothic_column'){
  // Former world obstacle: now a non-jump-blocking stone cover object.
  ctx.fillStyle='#343b3c';ctx.fillRect(c.x+10,y+24,c.w-20,c.h-30);
  ctx.fillStyle='#68716d';ctx.fillRect(c.x+4,y+15,c.w-8,15);ctx.fillRect(c.x,y+4,c.w,15);ctx.fillRect(c.x+6,floorY-19,c.w-12,19);
  ctx.fillStyle='#8f9487';for(let k=0;k<3;k++)ctx.fillRect(c.x+17+k*10,y+28,3,c.h-58);
  ctx.fillStyle='#292f31';ctx.fillRect(c.x+22,y+43,4,c.h-73);ctx.fillRect(c.x+33,y+43,4,c.h-73);
  ctx.strokeStyle='#a7a58f';ctx.lineWidth=1.5;ctx.strokeRect(c.x+5,y+5,c.w-10,8);
  ctx.fillStyle='#d0b46d';ctx.beginPath();ctx.arc(c.x+c.w/2,y+31,3,0,Math.PI*2);ctx.fill();
 }else if(c.type==='reliquary_arch'){
  ctx.fillStyle='#343c3f';ctx.fillRect(c.x+5,y+56,22,c.h-56);ctx.fillRect(c.x+c.w-27,y+56,22,c.h-56);
  ctx.fillStyle='#69746f';ctx.fillRect(c.x,y+45,33,15);ctx.fillRect(c.x+c.w-33,y+45,33,15);
  ctx.beginPath();ctx.moveTo(c.x+16,y+58);ctx.lineTo(c.x+16,y+45);ctx.quadraticCurveTo(c.x+c.w/2,y-18,c.x+c.w-16,y+45);ctx.lineTo(c.x+c.w-16,y+58);ctx.closePath();ctx.fill();
  ctx.fillStyle='#131c20';ctx.beginPath();ctx.moveTo(c.x+34,floorY);ctx.lineTo(c.x+34,y+57);ctx.quadraticCurveTo(c.x+c.w/2,y+6,c.x+c.w-34,y+57);ctx.lineTo(c.x+c.w-34,floorY);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#8d958b';ctx.lineWidth=2;for(let gx=c.x+45;gx<c.x+c.w-36;gx+=13){ctx.beginPath();ctx.moveTo(gx,y+75);ctx.lineTo(gx,floorY-3);ctx.stroke();}
  ctx.strokeStyle='#b58c4c';ctx.beginPath();ctx.moveTo(c.x+38,y+116);ctx.lineTo(c.x+c.w-38,y+116);ctx.stroke();
 }else if(c.armouredWreck){
  // Overturned armoured half-track: a tall, broad wreck that is solid cover.
  ctx.fillStyle='#202b2c';ctx.beginPath();ctx.moveTo(c.x+5,floorY-18);ctx.lineTo(c.x+12,y+30);ctx.lineTo(c.x+35,y+7);ctx.lineTo(c.x+c.w-27,y+4);ctx.lineTo(c.x+c.w-6,y+34);ctx.lineTo(c.x+c.w-2,floorY-18);ctx.closePath();ctx.fill();
  ctx.fillStyle='#536257';ctx.beginPath();ctx.moveTo(c.x+13,floorY-21);ctx.lineTo(c.x+24,y+31);ctx.lineTo(c.x+42,y+15);ctx.lineTo(c.x+c.w-38,y+11);ctx.lineTo(c.x+c.w-15,y+39);ctx.lineTo(c.x+c.w-12,floorY-21);ctx.closePath();ctx.fill();
  ctx.fillStyle='#303b3e';ctx.fillRect(c.x+38,y+25,c.w-75,33);ctx.fillStyle='#7a8478';ctx.fillRect(c.x+28,y+18,c.w-56,7);
  ctx.strokeStyle='#9a9c88';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(c.x+20,y+54);ctx.lineTo(c.x+50,y+32);ctx.lineTo(c.x+70,y+57);ctx.moveTo(c.x+c.w-20,y+52);ctx.lineTo(c.x+c.w-48,y+29);ctx.lineTo(c.x+c.w-69,y+56);ctx.stroke();
  ctx.fillStyle='#171f20';for(let wheel=0;wheel<5;wheel++){ctx.beginPath();ctx.arc(c.x+23+wheel*29,floorY-13,9,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#899184';ctx.lineWidth=2;ctx.stroke();}
  ctx.fillStyle='#a05b37';ctx.fillRect(c.x+73,y+17,15,5);
 }else if(c.bunker){ctx.fillStyle='#59625b';ctx.fillRect(c.x,y+13,c.w,c.h-13);ctx.fillStyle='#737e72';ctx.beginPath();ctx.moveTo(c.x-8,y+17);ctx.lineTo(c.x+8,y+5);ctx.lineTo(c.x+c.w-8,y+5);ctx.lineTo(c.x+c.w+8,y+17);ctx.closePath();ctx.fill();ctx.fillStyle='#171f20';ctx.fillRect(c.x+12,y+25,c.w-24,24);ctx.fillStyle='#a1a18c';ctx.fillRect(c.x+4,y+13,c.w-8,4);ctx.fillStyle='#3d4742';ctx.fillRect(c.x+15,floorY-9,c.w-30,9);ctx.fillStyle='#202a27';ctx.fillRect(c.x+12,y+22,c.w-24,3);ctx.fillRect(c.x+12,y+48,c.w-24,3);}
 else if(c.armouredEmplacement){
  // New player cover: a compact, sloped steel firing position with a protected slit.
  ctx.fillStyle='#192327';ctx.beginPath();ctx.moveTo(c.x+3,floorY-5);ctx.lineTo(c.x+10,y+34);ctx.lineTo(c.x+31,y+7);ctx.lineTo(c.x+c.w-30,y+7);ctx.lineTo(c.x+c.w-9,y+34);ctx.lineTo(c.x+c.w-3,floorY-5);ctx.closePath();ctx.fill();
  ctx.fillStyle='#465650';ctx.beginPath();ctx.moveTo(c.x+10,floorY-8);ctx.lineTo(c.x+18,y+34);ctx.lineTo(c.x+36,y+14);ctx.lineTo(c.x+c.w-35,y+14);ctx.lineTo(c.x+c.w-17,y+34);ctx.lineTo(c.x+c.w-10,floorY-8);ctx.closePath();ctx.fill();
  ctx.fillStyle='#182328';ctx.fillRect(c.x+28,y+28,c.w-56,17);ctx.fillStyle='#11191d';ctx.fillRect(c.x+33,y+32,c.w-66,8);
  ctx.fillStyle='#9aa79d';ctx.fillRect(c.x+18,y+14,c.w-36,4);ctx.fillStyle='#2d393b';ctx.fillRect(c.x+13,y+47,c.w-26,7);
  ctx.strokeStyle='#b0a47d';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(c.x+18,y+18);ctx.lineTo(c.x+25,y+42);ctx.moveTo(c.x+c.w-18,y+18);ctx.lineTo(c.x+c.w-25,y+42);ctx.stroke();
  ctx.strokeStyle='#7d8b84';ctx.lineWidth=2;for(let rib=0;rib<4;rib++){const rx=c.x+35+rib*19;ctx.beginPath();ctx.moveTo(rx,y+16);ctx.lineTo(rx+5,y+29);ctx.stroke();}
  ctx.fillStyle='#d1b878';for(const [rx,ry] of [[17,18],[c.w-17,18],[24,43],[c.w-24,43]]){ctx.beginPath();ctx.arc(c.x+rx,y+ry,2,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#252f30';ctx.fillRect(c.x+9,floorY-12,c.w-18,8);ctx.fillStyle='#a59b7b';ctx.fillRect(c.x+17,floorY-7,18,3);ctx.fillRect(c.x+c.w-35,floorY-7,18,3);
 }else if(c.bush){
  // A tall, irregular hedge of overlapping leaf masses; no box frame or rectangular backing.
  ctx.fillStyle='#1d2b25';ctx.beginPath();ctx.ellipse(c.x+c.w*.5,floorY-17,c.w*.52,18,0,0,Math.PI*2);ctx.fill();
  const dark=[[-2,42,21],[18,29,24],[38,40,23],[58,25,25],[78,39,22],[96,31,18]];
  ctx.fillStyle='#293a2e';for(const [dx,cy,r] of dark){ctx.beginPath();ctx.arc(c.x+dx,floorY-cy,r,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#4a6245';const leaves=[[5,52,14],[24,52,16],[45,58,15],[66,49,17],[86,53,14],[104,44,12],[35,36,14],[72,34,15]];
  for(const [dx,cy,r] of leaves){ctx.beginPath();ctx.arc(c.x+dx,floorY-cy,r,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#71805a';for(let i=0;i<10;i++){const lx=c.x+5+(i*19)%86,ly=floorY-43-(i%3)*8;ctx.beginPath();ctx.ellipse(lx,ly,4,8,(i%2?-.6:.6),0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#87956a';ctx.lineWidth=1.5;ctx.globalAlpha=.7;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(c.x+12+i*17,floorY-8);ctx.quadraticCurveTo(c.x+7+i*17,floorY-25,c.x+15+i*17,floorY-39);ctx.stroke();}ctx.globalAlpha=1;
 }
 else{ctx.fillStyle=c.high?'#58636a':'#75684f';ctx.fillRect(c.x,y,c.w,c.h);ctx.fillStyle=c.high?'#879197':'#a28d68';ctx.fillRect(c.x,y,c.w,7);ctx.fillStyle='#303a3e';for(let xx=c.x+12;xx<c.x+c.w-5;xx+=25)ctx.fillRect(xx,y+14,4,c.h-18);}
 if(!c.bush&&!c.bunker&&!c.armouredWreck&&!c.armouredEmplacement&&!c.type){ctx.strokeStyle='#a9b0ab';ctx.globalAlpha=.16;ctx.beginPath();ctx.moveTo(c.x+4,y+1);ctx.lineTo(c.x+c.w-4,y+1);ctx.moveTo(c.x+4,floorY-2);ctx.lineTo(c.x+c.w-4,floorY-2);ctx.stroke();}
 // Damage becomes visible on the actual material as integrity falls.
 const maxHp=Number(c.maxHp)||0, hp=Number(c.hp);
 if(maxHp>=5&&Number.isFinite(hp)&&hp<maxHp){
  const ratio=Math.max(0,Math.min(1,hp/maxHp));
  ctx.save();ctx.globalAlpha=.32+(1-ratio)*.5;ctx.strokeStyle=c.material==='wood'?'#251d16':c.material==='steel'?'#f0a36b':'#1c2528';ctx.lineWidth=2;
  if(c.material==='wood'){
   ctx.beginPath();ctx.moveTo(c.x+c.w*.28,y+c.h*.25);ctx.lineTo(c.x+c.w*.38,y+c.h*.43);ctx.lineTo(c.x+c.w*.33,y+c.h*.61);ctx.lineTo(c.x+c.w*.48,y+c.h*.82);ctx.stroke();
  }else if(c.material==='steel'){
   ctx.beginPath();ctx.moveTo(c.x+c.w*.5,y+c.h*.28);ctx.lineTo(c.x+c.w*.44,y+c.h*.42);ctx.lineTo(c.x+c.w*.56,y+c.h*.54);ctx.stroke();
  }else{
   ctx.beginPath();ctx.moveTo(c.x+c.w*.38,y+c.h*.2);ctx.lineTo(c.x+c.w*.47,y+c.h*.39);ctx.lineTo(c.x+c.w*.41,y+c.h*.54);ctx.moveTo(c.x+c.w*.66,y+c.h*.47);ctx.lineTo(c.x+c.w*.58,y+c.h*.65);ctx.stroke();
  }
  ctx.restore();
  const barW=Math.max(30,Math.min(c.w-12,76)),barX=c.x+(c.w-barW)*.5,barY=y+3;
  ctx.fillStyle='rgba(8,13,16,.86)';ctx.fillRect(barX,barY,barW,5);
  ctx.fillStyle=ratio>.5?'#b9bd91':ratio>.25?'#d6a35c':'#d5654f';ctx.fillRect(barX+1,barY+1,(barW-2)*ratio,3);
 }
 if(c.hitFlash>0){ctx.save();ctx.globalAlpha=Math.min(.28,c.hitFlash*1.5);ctx.fillStyle='#fff0c8';ctx.fillRect(c.x,y,c.w,c.h);ctx.restore();}
 ctx.restore();}

function drawObstacle(o){
 // A destroyed secret wall is retained in game.obstacles for the archive's state/cache,
 // but must stop rendering immediately or it continues to cover the opened room.
 if(o?.type==='secret_weak_wall'&&o.dead)return;
 const x=o.x,y=(o.type==='exterior_window'||o.type==='radio_control_center'||o.type==='secret_weak_wall'||o.worldY)?o.y:(Number.isFinite(o.floorY)?o.floorY:GROUND)-o.h;ctx.save();
 if(o.type==='exterior_window'){
  const hp=Math.max(0,Math.min(1,(o.hp??0)/(o.maxHp||2)));
  const frame=o.dead?'#465052':'#33454a';
  // Tall, narrow panes sit on the building's vertical end-wall pillars.
  ctx.fillStyle='rgba(5,12,16,.48)';ctx.fillRect(x-2,y-3,o.w+4,o.h+6);
  ctx.fillStyle='#899188';ctx.fillRect(x-2,y-4,o.w+4,4);ctx.fillRect(x-2,y+o.h,o.w+4,5);
  ctx.fillStyle='#26383d';ctx.fillRect(x-1,y,o.w+2,o.h);
  ctx.fillStyle=frame;ctx.fillRect(x+2,y+2,o.w-4,o.h-4);
  ctx.fillStyle=o.dead?'rgba(16,26,31,.78)':'rgba(109,174,193,.42)';ctx.fillRect(x+5,y+6,o.w-10,o.h-12);
  ctx.fillStyle=o.dead?'rgba(144,167,171,.12)':'rgba(205,239,241,.38)';ctx.fillRect(x+7,y+9,Math.max(2,(o.w-14)*.28),o.h-18);
  ctx.fillStyle='#1d3037';ctx.fillRect(x+3,y+o.h*.5-2,o.w-6,4);
  ctx.fillStyle='#a0aca3';ctx.fillRect(x+3,y+o.h*.5-1,o.w-6,1);
  ctx.strokeStyle=o.dead?'rgba(193,222,226,.35)':'rgba(224,249,250,.72)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(x+7,y+10);ctx.lineTo(x+o.w*.48,y+o.h*.25);ctx.lineTo(x+o.w*.36,y+o.h*.43);ctx.moveTo(x+o.w*.55,y+o.h*.62);ctx.lineTo(x+o.w-6,y+o.h*.82);ctx.stroke();
  ctx.fillStyle='#6e7974';ctx.fillRect(x-2,y+o.h-1,o.w+4,4);
  if(!o.dead&&hp<1){ctx.strokeStyle=`rgba(225,247,247,${.55+(1-hp)*.3})`;ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+o.w*.55,y+o.h*.42);ctx.lineTo(x+o.w*.29,y+o.h*.22);ctx.lineTo(x+o.w*.19,y+o.h*.29);ctx.moveTo(x+o.w*.55,y+o.h*.42);ctx.lineTo(x+o.w*.8,y+o.h*.65);ctx.lineTo(x+o.w*.72,y+o.h*.78);ctx.stroke();}
  if(o.dead){ctx.strokeStyle='rgba(209,238,240,.72)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+4,y+5);ctx.lineTo(x+o.w*.4,y+o.h*.31);ctx.lineTo(x+o.w*.2,y+o.h*.58);ctx.moveTo(x+o.w*.78,y+o.h*.22);ctx.lineTo(x+o.w*.55,y+o.h*.56);ctx.lineTo(x+o.w*.88,y+o.h*.76);ctx.stroke();}
 }else if(o.type==='secret_weak_wall'){
  const ratio=Math.max(0,Math.min(1,(o.hp??0)/(o.maxHp||9)));
  ctx.fillStyle='#242d2d';ctx.fillRect(x,y,o.w,o.h);
  ctx.fillStyle='#56605a';ctx.fillRect(x+2,y+2,o.w-4,o.h-4);
  ctx.fillStyle='#343d3a';for(let row=0;row<8;row++){const yy=y+row*15;ctx.fillRect(x+1,yy+7,o.w-2,3);ctx.fillStyle='#1b2527';ctx.fillRect(x+(row%2?7:2),yy,4,8);ctx.fillStyle='#343d3a';}
  ctx.strokeStyle=o.hitFlash>0?'#ead9b5':'#252a27';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+4,y+12);ctx.lineTo(x+12,y+29);ctx.lineTo(x+5,y+46);ctx.lineTo(x+13,y+62);ctx.moveTo(x+13,y+48);ctx.lineTo(x+5,y+67);ctx.lineTo(x+14,y+88);ctx.stroke();
  ctx.fillStyle='#11191b';ctx.fillRect(x-2,y+2,o.w+4,3);ctx.fillStyle='#bba078';ctx.fillRect(x-2,y+2,(o.w+4)*(1-ratio),3);
  ctx.fillStyle='#b6aa89';for(const by of [y+16,y+104]){ctx.fillRect(x+5,by,o.w-10,2);}
  // Narrow brass edge and a dim cyan seam distinguish the concealed archive panel
  // from ordinary masonry; cracks brighten briefly when the panel is hit.
  ctx.strokeStyle=o.hitFlash>0?'#ead9b5':'#927e5d';ctx.lineWidth=1;
  ctx.strokeRect(x+1,y+1,o.w-2,o.h-2);
  ctx.fillStyle=o.hitFlash>0?'#d7f0dd':'rgba(115,190,190,.48)';
  ctx.fillRect(x+Math.floor(o.w*.5)-1,y+20,2,o.h-40);
  ctx.fillStyle='#c0a36e';for(const by of [y+12,y+o.h-14])ctx.fillRect(x+7,by,3,2);
 }else if(o.type==='rocket_control_console'){
  const progress=Math.max(0,Math.min(1,Number(o.sabotageProgress)||0));
  const pulse=.5+.5*Math.sin((gameClock||0)*4.2);
  // Heavy field console bolted to the upper command-room floor.
  ctx.fillStyle='#10191d';ctx.fillRect(x+5,y+5,o.w-10,o.h-5);
  ctx.fillStyle='#344247';ctx.fillRect(x+2,y+2,o.w-4,o.h-9);
  ctx.fillStyle='#687775';ctx.fillRect(x+5,y+5,o.w-10,5);
  ctx.fillStyle='#182529';ctx.fillRect(x+10,y+15,o.w-20,34);
  ctx.fillStyle='#071317';ctx.fillRect(x+13,y+18,o.w-26,25);
  ctx.fillStyle=o.dead?'#7d9a83':`rgba(119,221,202,${.72+.2*pulse})`;
  ctx.fillRect(x+17,y+22,o.w-34,4);
  ctx.fillStyle='#d5d9c7';ctx.font='bold 6px Consolas, monospace';ctx.textAlign='center';
  ctx.fillText(o.dead?'V2: OFFLINE':'V2 SELF-DESTRUCT',x+o.w/2,y+35);
  ctx.fillStyle='#9d3e32';ctx.fillRect(x+13,y+56,o.w-26,12);
  ctx.fillStyle='#cf6e4a';ctx.fillRect(x+16,y+58,7,8);
  ctx.fillStyle='#d4bd7d';ctx.fillRect(x+28,y+58,7,8);
  ctx.fillStyle='#313c40';ctx.fillRect(x+9,y+73,o.w-18,5);
  ctx.fillStyle='#b9a16d';ctx.fillRect(x+12,y+82,o.w-24,3);
  ctx.fillStyle='#151d21';ctx.fillRect(x+8,y+o.h-7,o.w-16,7);
  if(progress>0&&!o.dead){ctx.fillStyle='#0a1115';ctx.fillRect(x+8,y-10,o.w-16,5);ctx.fillStyle='#e3b65e';ctx.fillRect(x+9,y-9,(o.w-18)*progress,3);}
  if(o.dead){ctx.strokeStyle='#d58c59';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8,y+12);ctx.lineTo(x+o.w-8,y+o.h-14);ctx.moveTo(x+o.w-8,y+12);ctx.lineTo(x+8,y+o.h-14);ctx.stroke();}
 }else if(o.type==='totenkopf_v2'){
  if(o.destroyed){
   ctx.fillStyle='rgba(12,17,19,.4)';ctx.beginPath();ctx.ellipse(x+o.w*.55,GROUND-7,54,10,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#2e383a';ctx.fillRect(x-14,GROUND-27,o.w+34,16);
   ctx.fillStyle='#69736d';ctx.fillRect(x+2,GROUND-31,o.w-2,7);
   ctx.fillStyle='#9d593c';ctx.fillRect(x+18,GROUND-35,12,8);ctx.fillRect(x+57,GROUND-28,18,6);
   ctx.strokeStyle='#d17b45';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+20,GROUND-25);ctx.lineTo(x+27,GROUND-42);ctx.lineTo(x+39,GROUND-28);ctx.stroke();
   ctx.globalAlpha=.35+.2*Math.sin((gameClock||0)*2);ctx.fillStyle='#7a8984';ctx.beginPath();ctx.ellipse(x+o.w*.45,GROUND-48,23,36,-.2,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  }else{
   const cx=x+o.w*.5;
   ctx.fillStyle='rgba(0,0,0,.32)';ctx.beginPath();ctx.ellipse(cx,GROUND-5,43,9,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#252f33';ctx.fillRect(cx-13,GROUND-21,26,17);
   ctx.fillStyle='#56615f';ctx.fillRect(cx-10,GROUND-o.h+30,20,o.h-51);
   ctx.fillStyle='#a5aca0';ctx.fillRect(cx-8,GROUND-o.h+34,4,o.h-58);
   ctx.fillStyle='#394448';ctx.beginPath();ctx.moveTo(cx-10,GROUND-o.h+32);ctx.lineTo(cx,GROUND-o.h);ctx.lineTo(cx+10,GROUND-o.h+32);ctx.closePath();ctx.fill();
   ctx.fillStyle='#9da69b';ctx.beginPath();ctx.moveTo(cx-8,GROUND-o.h+32);ctx.lineTo(cx,GROUND-o.h+5);ctx.lineTo(cx+8,GROUND-o.h+32);ctx.closePath();ctx.fill();
   ctx.fillStyle='#39444a';ctx.beginPath();ctx.moveTo(cx-13,GROUND-80);ctx.lineTo(x-1,GROUND-55);ctx.lineTo(cx-13,GROUND-42);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(cx+13,GROUND-80);ctx.lineTo(x+o.w+1,GROUND-55);ctx.lineTo(cx+13,GROUND-42);ctx.closePath();ctx.fill();
   ctx.fillStyle='#aeb8ad';ctx.fillRect(cx-4,GROUND-o.h+58,8,4);
   ctx.fillStyle='#b9a36d';ctx.fillRect(cx-4,GROUND-21,8,5);
   ctx.strokeStyle='#89948c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-12,GROUND-22);ctx.lineTo(cx-20,GROUND-6);ctx.moveTo(cx+12,GROUND-22);ctx.lineTo(cx+20,GROUND-6);ctx.stroke();
   ctx.fillStyle='#d8a85f';ctx.fillRect(cx-3,GROUND-145,6,6);
  }
 }else if(o.type==='totenkopf_outer_exit'){
  const pulse=.5+.5*Math.sin((gameClock||0)*3.3);
  ctx.fillStyle='#1b2428';ctx.fillRect(x+5,y+12,o.w-10,o.h-12);
  ctx.fillStyle='#53605d';ctx.fillRect(x+12,y+24,10,o.h-24);ctx.fillRect(x+o.w-22,y+24,10,o.h-24);
  ctx.fillStyle='#7c867c';ctx.fillRect(x+7,y+11,o.w-14,8);
  ctx.fillStyle='#293538';ctx.fillRect(x+25,y+42,o.w-50,o.h-42);
  ctx.strokeStyle='#9b9e8d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+o.w/2,y+48);ctx.lineTo(x+o.w/2,y+o.h-8);ctx.stroke();
  ctx.fillStyle='#c4a66e';ctx.fillRect(x+16,y+30,o.w-32,3);
  ctx.fillStyle='#151e22';ctx.fillRect(x+15,y+17,o.w-30,18);
  ctx.fillStyle='#d8d1b8';ctx.font='bold 7px Consolas, monospace';ctx.textAlign='center';ctx.fillText(o.triggered?'AUSSENBEREICH':'AUSGANG',x+o.w/2,y+29);
  ctx.fillStyle=`rgba(234,177,91,${.6+.35*pulse})`;ctx.fillRect(x+4,y+12,7,8);ctx.fillRect(x+o.w-11,y+12,7,8);
  if(o.triggered){ctx.fillStyle='#9bbd83';ctx.fillRect(x+o.w/2-13,y+51,26,5);}
  }else if(o.type==='radio_control_center'){
  const health=Math.max(0,Math.min(1,(o.hp??0)/(o.maxHp||6)));
  const pulse=.5+.5*Math.sin((o.phase||0)*3.1+(gameClock||0)*2.5);
  // Armoured rooftop cabinet with a glass command console and a compact radio mast.
  ctx.fillStyle='#10191d';ctx.fillRect(x+5,y+o.h-5,o.w-10,9);
  ctx.fillStyle=o.dead?'#303a3b':'#35474b';ctx.beginPath();ctx.moveTo(x+7,y+o.h-5);ctx.lineTo(x+12,y+17);ctx.lineTo(x+25,y+5);ctx.lineTo(x+o.w-24,y+5);ctx.lineTo(x+o.w-10,y+17);ctx.lineTo(x+o.w-6,y+o.h-5);ctx.closePath();ctx.fill();
  ctx.fillStyle=o.dead?'#46504e':'#788780';ctx.fillRect(x+16,y+12,o.w-32,5);ctx.fillRect(x+12,y+o.h-11,o.w-24,5);
  ctx.fillStyle=o.dead?'#172124':'#101d23';ctx.fillRect(x+34,y+19,o.w-68,24);
  ctx.fillStyle=o.dead?'#4b514c':`rgba(106,225,206,${.35+.48*pulse})`;ctx.shadowColor='#69d9d0';ctx.shadowBlur=o.dead?0:8;ctx.fillRect(x+40,y+23,o.w-80,6);ctx.shadowBlur=0;
  ctx.fillStyle='#a5ad9e';ctx.fillRect(x+20,y+20,10,19);ctx.fillRect(x+o.w-30,y+20,10,19);
  ctx.strokeStyle=o.dead?'#5c625b':'#b4c1b4';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+29,y+26);ctx.lineTo(x+39,y+30);ctx.moveTo(x+o.w-29,y+26);ctx.lineTo(x+o.w-39,y+30);ctx.stroke();
  // Twin antenna loops and a coaxial cable are visibly tied to the command console.
  ctx.strokeStyle=o.dead?'#424c4b':'#a6b1a3';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+o.w*.5,y+5);ctx.lineTo(x+o.w*.5,y-14);ctx.moveTo(x+o.w*.5-5,y+5);ctx.lineTo(x+o.w*.5-5,y-8);ctx.stroke();
  ctx.beginPath();ctx.ellipse(x+o.w*.5,y-15,13,5,-.2,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#c1a56d';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+o.w*.5+8,y+7);ctx.lineTo(x+o.w*.5+17,y+18);ctx.lineTo(x+o.w*.5+29,y+18);ctx.stroke();
  for(const [lx,ly] of [[x+22,y+9],[x+o.w-22,y+9]]){ctx.fillStyle=o.dead?'#514c40':`rgba(255,185,91,${.42+.5*pulse})`;ctx.shadowColor='#ffb55b';ctx.shadowBlur=o.dead?0:7;ctx.beginPath();ctx.arc(lx,ly,3,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
  ctx.fillStyle='#11191d';ctx.fillRect(x+13,y+o.h-8,o.w-26,4);ctx.fillStyle='#c19a55';ctx.fillRect(x+14,y+o.h-8,(o.w-28)*(1-health),4);
  ctx.fillStyle='#c8c8a9';ctx.font='bold 7px Consolas';ctx.textAlign='center';ctx.fillText(o.dead?'RADIO OFFLINE':'RADIO COMMAND',x+o.w*.5,y+o.h-14);
  if(o.dead){ctx.strokeStyle='rgba(236,174,103,.8)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+28,y+20);ctx.lineTo(x+57,y+41);ctx.lineTo(x+76,y+27);ctx.moveTo(x+o.w-25,y+16);ctx.lineTo(x+o.w-53,y+39);ctx.stroke();ctx.fillStyle='#d28a48';ctx.fillRect(x+o.w*.5-4,y+12,8,3);}
 }else if(o.type==='tesla_generator'){
  const pulse=.5+.5*Math.sin((o.phase||0)*3.3),health=Math.max(0,Math.min(1,(o.hp??0)/(o.maxHp||8)));
  ctx.fillStyle='#111b20';ctx.fillRect(x+5,GROUND-16,o.w-10,15);
  ctx.fillStyle='#65716c';ctx.fillRect(x+9,GROUND-21,o.w-18,6);ctx.fillStyle='#29383d';ctx.fillRect(x+13,y+20,o.w-26,o.h-43);
  ctx.fillStyle='#89948a';ctx.fillRect(x+15,y+16,o.w-30,7);ctx.fillRect(x+19,GROUND-29,o.w-38,7);
  ctx.strokeStyle='#b28b55';ctx.lineWidth=3;for(let coil=0;coil<4;coil++){const yy=y+35+coil*13;ctx.beginPath();ctx.ellipse(x+o.w*.5,yy,19-coil*1.5,6,0,0,Math.PI*2);ctx.stroke();}
  ctx.fillStyle='#17252b';ctx.fillRect(x+o.w*.5-14,y+24,28,54);ctx.fillStyle=o.dead?'#293334':`rgba(87,224,233,${.42+.38*pulse})`;ctx.shadowColor='#66e5ef';ctx.shadowBlur=o.dead?0:12;
  ctx.beginPath();ctx.arc(x+o.w*.5,y+50,9+2*pulse,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle='#8feef1';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x+o.w*.5,y+15);ctx.lineTo(x+o.w*.5,y+25);ctx.moveTo(x+o.w*.5-23,y+48);ctx.lineTo(x+o.w*.5-15,y+48);ctx.moveTo(x+o.w*.5+15,y+48);ctx.lineTo(x+o.w*.5+23,y+48);ctx.stroke();
  ctx.strokeStyle='#a5afa0';ctx.lineWidth=2;for(const bx of [x+12,x+o.w-12]){ctx.beginPath();ctx.moveTo(bx,y+12);ctx.lineTo(bx,GROUND-25);ctx.stroke();ctx.fillStyle='#c7b17b';ctx.beginPath();ctx.arc(bx,y+13,2,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#182328';ctx.fillRect(x+12,GROUND-23,o.w-24,5);ctx.fillStyle='#b84635';ctx.fillRect(x+13,GROUND-23,(o.w-26)*(1-health),5);ctx.fillStyle='#a8d0c4';ctx.font='bold 7px Consolas';ctx.textAlign='center';ctx.fillText('TESLA CORE',x+o.w*.5,y+o.h-10);
  if(health<.55&&!o.dead){ctx.strokeStyle=`rgba(160,244,255,${.35+.5*pulse})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+9,y+29);ctx.lineTo(x+18,y+39);ctx.lineTo(x+12,y+52);ctx.moveTo(x+o.w-9,y+33);ctx.lineTo(x+o.w-19,y+43);ctx.stroke();}
  if(o.dead){ctx.fillStyle='rgba(20,27,29,.62)';ctx.fillRect(x+8,y+22,o.w-16,o.h-38);ctx.fillStyle='#e1a15c';ctx.fillRect(x+o.w*.5-3,y+52,6,3);}
 }else if(o.type==='secret_exit'){
  // A larger, layered keep exit: buttressed arch, open portcullis, recessed
  // tunnel, side masonry, lanterns, weathered threshold and an exterior trail.
  const mid=x+o.w*.5, archTop=y+58, innerLeft=x+44, innerRight=x+o.w-44;
  ctx.fillStyle='rgba(5,10,13,.62)';ctx.fillRect(x+14,y+32,o.w-28,o.h-16);
  ctx.fillStyle='#66716d';ctx.beginPath();ctx.moveTo(x+4,GROUND-2);ctx.lineTo(x+10,y+68);ctx.quadraticCurveTo(mid,y-8,x+o.w-10,y+68);ctx.lineTo(x+o.w-4,GROUND-2);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3e4a49';ctx.fillRect(x+7,y+66,33,o.h-66);ctx.fillRect(x+o.w-40,y+66,33,o.h-66);
  ctx.fillStyle='#53615e';ctx.fillRect(x+42,y+91,7,o.h-104);ctx.fillRect(x+o.w-49,y+91,7,o.h-104);
  ctx.fillStyle='#899087';ctx.fillRect(x+2,y+72,39,12);ctx.fillRect(x+o.w-41,y+72,39,12);
  ctx.fillStyle='#a49a7c';ctx.beginPath();ctx.moveTo(x+25,GROUND-3);ctx.lineTo(x+25,y+67);ctx.quadraticCurveTo(mid,y+4,x+o.w-25,y+67);ctx.lineTo(x+o.w-25,GROUND-3);ctx.closePath();ctx.fill();
  ctx.fillStyle='#101a1e';ctx.beginPath();ctx.moveTo(innerLeft,GROUND);ctx.lineTo(innerLeft,archTop+28);ctx.quadraticCurveTo(mid,y+15,innerRight,archTop+28);ctx.lineTo(innerRight,GROUND);ctx.closePath();ctx.fill();
  ctx.fillStyle='#24383d';ctx.beginPath();ctx.moveTo(mid-39,GROUND-4);ctx.lineTo(mid-28,archTop+36);ctx.quadraticCurveTo(mid,y+38,mid+28,archTop+36);ctx.lineTo(mid+39,GROUND-4);ctx.closePath();ctx.fill();
  // Recessed raised gate shows the passage is open rather than a solid wall.
  ctx.fillStyle='#303c40';ctx.fillRect(mid-43,y+39,86,12);ctx.strokeStyle='#82918b';ctx.lineWidth=3;
  for(let gx=mid-35;gx<=mid+35;gx+=14){ctx.beginPath();ctx.moveTo(gx,y+49);ctx.lineTo(gx,y+78);ctx.stroke();}
  ctx.strokeStyle='#b2a17a';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x+24,GROUND-5);ctx.lineTo(x+24,y+72);ctx.quadraticCurveTo(mid,y-3,x+o.w-24,y+72);ctx.lineTo(x+o.w-24,GROUND-5);ctx.stroke();
  // Masonry joints, keystone and worn threshold give the exit a readable silhouette.
  ctx.fillStyle='#3d4b4c';ctx.fillRect(x+6,y+111,32,13);ctx.fillRect(x+o.w-38,y+111,32,13);ctx.fillRect(x+6,y+150,32,13);ctx.fillRect(x+o.w-38,y+150,32,13);
  ctx.fillStyle='#b7aa87';ctx.beginPath();ctx.moveTo(mid-13,y+10);ctx.lineTo(mid,y-3);ctx.lineTo(mid+13,y+10);ctx.lineTo(mid+9,y+27);ctx.lineTo(mid-9,y+27);ctx.closePath();ctx.fill();
  ctx.fillStyle='#7b7766';for(let step=0;step<5;step++){const sw=92+step*19;ctx.fillRect(mid-sw*.5,GROUND-10-step*9,sw,8);ctx.fillStyle=step%2?'#8b8776':'#736f62';}
  ctx.fillStyle='#4e5b57';ctx.beginPath();ctx.moveTo(mid-18,GROUND-55);ctx.lineTo(mid-9,GROUND-82);ctx.lineTo(mid+9,GROUND-82);ctx.lineTo(mid+18,GROUND-55);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#a9a28c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8,y+188);ctx.lineTo(x+31,y+176);ctx.moveTo(x+o.w-8,y+188);ctx.lineTo(x+o.w-31,y+176);ctx.stroke();
  ctx.fillStyle='#c0a36b';ctx.fillRect(mid-34,y+90,68,15);ctx.fillStyle='#1a282b';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText('AUSGANG  →',mid,y+101);
  for(const lx of [x+54,x+o.w-54]){ctx.strokeStyle='#303a3a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(lx,y+92);ctx.lineTo(lx,y+115);ctx.stroke();ctx.fillStyle='#a75a35';ctx.beginPath();ctx.moveTo(lx-8,y+96);ctx.quadraticCurveTo(lx-13,y+80,lx,y+77);ctx.quadraticCurveTo(lx+13,y+82,lx+8,y+96);ctx.closePath();ctx.fill();ctx.fillStyle='#f2bc75';ctx.beginPath();ctx.arc(lx,y+91,3,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#777d73';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+2,GROUND-2);ctx.lineTo(x+26,GROUND-2);ctx.moveTo(x+o.w-28,GROUND-2);ctx.lineTo(x+o.w-2,GROUND-2);ctx.stroke();
  ctx.fillStyle='rgba(184,174,144,.24)';ctx.beginPath();ctx.ellipse(mid+1,GROUND-3,86,9,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#5d665f';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(mid+34,GROUND-6);ctx.lineTo(mid+58,GROUND-11);ctx.lineTo(mid+79,GROUND-7);ctx.moveTo(mid+50,GROUND-4);ctx.lineTo(mid+70,GROUND-9);ctx.stroke();
 }else if(o.type==='barrel'){
  ctx.fillStyle='#8f302b';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle='#d0b5a0';ctx.fillRect(x,y+9,o.w,6);ctx.fillRect(x,GROUND-12,o.w,5);ctx.fillStyle='#542523';ctx.fillRect(x+7,y+16,o.w-14,24);ctx.fillStyle='#f0d0a5';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText('TNT',x+o.w/2,y+32);ctx.fillStyle='#e2a08a';ctx.fillRect(x+5,y+3,5,5);ctx.fillRect(x+o.w-10,y+3,5,5);
 }else if(o.type==='debris'){
  ctx.fillStyle='#77746a';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle='#9a9384';ctx.fillRect(x+8,y+5,o.w-16,5);ctx.fillStyle='#4c5353';ctx.beginPath();ctx.moveTo(x+8,y+o.h);ctx.lineTo(x+25,y+4);ctx.lineTo(x+39,y+o.h);ctx.fill();
 }else if(o.type==='shell_crater'){
  // Fresh artillery crater: broken asphalt lip, exposed soil, shattered concrete and hot fragments.
  const pulse=.5+.5*Math.sin((o.phase||0)*3.1);
  ctx.fillStyle='#282e2c';ctx.beginPath();ctx.ellipse(x+o.w*.5,GROUND-5,o.w*.52,13,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#4a4034';ctx.beginPath();ctx.moveTo(x+3,GROUND-5);ctx.lineTo(x+17,GROUND-18);ctx.lineTo(x+35,GROUND-23);ctx.lineTo(x+53,GROUND-14);ctx.lineTo(x+o.w*.5,GROUND-20);ctx.lineTo(x+o.w-45,GROUND-14);ctx.lineTo(x+o.w-20,GROUND-22);ctx.lineTo(x+o.w-4,GROUND-5);ctx.closePath();ctx.fill();
  ctx.fillStyle='#66665b';ctx.beginPath();ctx.moveTo(x+8,GROUND-8);ctx.lineTo(x+23,GROUND-27);ctx.lineTo(x+38,GROUND-19);ctx.lineTo(x+52,GROUND-9);ctx.lineTo(x+o.w-53,GROUND-9);ctx.lineTo(x+o.w-37,GROUND-20);ctx.lineTo(x+o.w-18,GROUND-26);ctx.lineTo(x+o.w-5,GROUND-7);ctx.closePath();ctx.fill();
  ctx.fillStyle='#1b2424';ctx.beginPath();ctx.ellipse(x+o.w*.5,GROUND-7,o.w*.34,8,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#9b9a83';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+23,GROUND-21);ctx.lineTo(x+37,GROUND-29);ctx.lineTo(x+48,GROUND-18);ctx.moveTo(x+o.w-35,GROUND-22);ctx.lineTo(x+o.w-48,GROUND-30);ctx.lineTo(x+o.w-57,GROUND-17);ctx.stroke();
  ctx.strokeStyle='#a5aaa0';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x+o.w*.43,GROUND-12);ctx.lineTo(x+o.w*.37,GROUND-28);ctx.lineTo(x+o.w*.31,GROUND-24);ctx.moveTo(x+o.w*.63,GROUND-10);ctx.lineTo(x+o.w*.69,GROUND-26);ctx.lineTo(x+o.w*.75,GROUND-22);ctx.stroke();
  ctx.fillStyle=`rgba(255,135,70,${.35+.35*pulse})`;for(let i=0;i<4;i++){const sx=x+22+i*22+(i%2)*7;ctx.beginPath();ctx.arc(sx,GROUND-10-(i%2)*5,1.8+pulse,0,Math.PI*2);ctx.fill();}
 }else if(o.type==='barbed'){
  ctx.fillStyle='#4d5350';ctx.fillRect(x+5,y+18,o.w-10,5);ctx.fillRect(x+8,y+4,5,o.h-4);ctx.fillRect(x+o.w-13,y+4,5,o.h-4);ctx.strokeStyle='#a3aaa2';ctx.lineWidth=2;ctx.beginPath();for(let px=x+4;px<x+o.w-4;px+=13){ctx.moveTo(px,y+7);ctx.lineTo(px+13,y+o.h-6);ctx.moveTo(px,y+o.h-6);ctx.lineTo(px+13,y+7);}ctx.stroke();ctx.fillStyle='#737a73';ctx.fillRect(x+3,GROUND-4,o.w-6,4);
 }else if(o.type==='mine'){
  ctx.fillStyle='#35413c';ctx.beginPath();ctx.ellipse(x+o.w/2,GROUND-10,o.w*.48,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#69796b';ctx.fillRect(x+7,GROUND-21,o.w-14,10);ctx.fillStyle=o.triggered?'#ff6f4c':Math.sin(o.phase*5)>0?'#f3bd64':'#4f5d4f';ctx.fillRect(x+o.w/2-4,GROUND-23,8,4);ctx.strokeStyle='#242c2a';ctx.strokeRect(x+7,GROUND-21,o.w-14,10);
 }else if(o.type==='electric'){
  ctx.fillStyle='#303a40';ctx.fillRect(x,y,8,o.h);ctx.fillRect(x+o.w-8,y,8,o.h);ctx.fillStyle='#59666b';ctx.fillRect(x+8,y+5,o.w-16,7);ctx.fillRect(x+8,GROUND-12,o.w-16,7);ctx.strokeStyle=o.active?'#71d8ed':'#617077';ctx.lineWidth=3;ctx.beginPath();for(let yy=y+12;yy<GROUND-9;yy+=18){ctx.moveTo(x+9,yy);ctx.lineTo(x+o.w/2+(Math.sin(o.phase*8+yy)*9),yy+8);ctx.lineTo(x+o.w-9,yy+14);}ctx.stroke();if(o.active){ctx.fillStyle='#d8fbff';ctx.fillRect(x+o.w/2-2,y+o.h*.45,4,4);}
 }else if(o.type==='concrete'){
  ctx.fillStyle='#535c5c';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle='#7e8884';ctx.fillRect(x+5,y+6,o.w-10,8);ctx.fillStyle='#394445';ctx.fillRect(x+8,y+24,12,o.h-28);ctx.fillRect(x+o.w-21,y+24,12,o.h-28);ctx.strokeStyle='#a2a9a0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8,y+40);ctx.lineTo(x+o.w-8,y+54);ctx.moveTo(x+10,y+70);ctx.lineTo(x+o.w-17,y+86);ctx.stroke();
 }else if(o.type==='flame'){
  ctx.fillStyle='#343c3e';ctx.fillRect(x+5,GROUND-16,o.w-10,14);ctx.fillStyle='#777c75';ctx.fillRect(x+11,GROUND-25,o.w-22,9);ctx.fillStyle='#282f31';ctx.fillRect(x+o.w/2-7,GROUND-32,14,8);
  if(o.active){ctx.fillStyle='#bf542b';ctx.beginPath();ctx.moveTo(x+10,GROUND-27);ctx.quadraticCurveTo(x+2,GROUND-72,x+o.w*.38,GROUND-93);ctx.quadraticCurveTo(x+o.w*.46,GROUND-60,x+o.w*.52,GROUND-104);ctx.quadraticCurveTo(x+o.w*.82,GROUND-67,x+o.w-8,GROUND-27);ctx.closePath();ctx.fill();ctx.fillStyle='#f7b653';ctx.beginPath();ctx.moveTo(x+20,GROUND-25);ctx.quadraticCurveTo(x+20,GROUND-62,x+o.w*.53,GROUND-75);ctx.quadraticCurveTo(x+o.w*.78,GROUND-45,x+o.w-17,GROUND-25);ctx.closePath();ctx.fill();}
 }else if(o.type==='sandbag'){
  // Low military sandbag barricade: staggered olive canvas sacks with seams and dirt.
  for(let row=0;row<2;row++)for(let j=0;j<5;j++){
   const sx=x+4+j*21+(row%2)*9,sy=GROUND-20-row*17;
   ctx.fillStyle=row===0?'#77745a':'#625f4b';ctx.beginPath();ctx.roundRect(sx,sy,25,17,7);ctx.fill();
   ctx.strokeStyle='#aaa184';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(sx+5,sy+5);ctx.quadraticCurveTo(sx+12,sy+1,sx+20,sy+5);ctx.stroke();
   ctx.fillStyle='#494b3d';ctx.fillRect(sx+3,sy+13,19,2);
  }
 }else if(o.type==='pillar'){ctx.fillStyle='#343e42';ctx.fillRect(x+8,y,o.w-16,o.h);ctx.fillStyle='#7b8580';ctx.fillRect(x,y+5,o.w,12);ctx.fillRect(x+4,GROUND-10,o.w-8,10);ctx.fillStyle='#20292d';ctx.fillRect(x+17,y+25,14,o.h-40);ctx.strokeStyle='#9da69e';ctx.lineWidth=2;ctx.strokeRect(x+8,y,o.w-16,o.h);
   }else if(o.type==='gothic_column'){
  // Freestanding carved limestone pier with a fluted shaft and a weathered capital.
  ctx.fillStyle='#343b3c';ctx.fillRect(x+10,y+24,o.w-20,o.h-30);
  ctx.fillStyle='#68716d';ctx.fillRect(x+4,y+15,o.w-8,15);ctx.fillRect(x,y+4,o.w,15);ctx.fillRect(x+6,GROUND-19,o.w-12,19);
  ctx.fillStyle='#8f9487';for(let k=0;k<3;k++)ctx.fillRect(x+17+k*10,y+28,3,o.h-58);
  ctx.fillStyle='#292f31';ctx.fillRect(x+22,y+43,4,o.h-73);ctx.fillRect(x+33,y+43,4,o.h-73);
  ctx.strokeStyle='#a7a58f';ctx.lineWidth=1.5;ctx.strokeRect(x+5,y+5,o.w-10,8);
  ctx.fillStyle='#d0b46d';ctx.beginPath();ctx.arc(x+o.w/2,y+31,3,0,Math.PI*2);ctx.fill();
 }else if(o.type==='reliquary_arch'){
  // Ornamental but solid stone portal with an iron grille in the central opening.
  ctx.fillStyle='#343c3f';ctx.fillRect(x+5,y+56,22,o.h-56);ctx.fillRect(x+o.w-27,y+56,22,o.h-56);
  ctx.fillStyle='#69746f';ctx.fillRect(x,y+45,33,15);ctx.fillRect(x+o.w-33,y+45,33,15);
  ctx.beginPath();ctx.moveTo(x+16,y+58);ctx.lineTo(x+16,y+45);ctx.quadraticCurveTo(x+o.w/2,y-18,x+o.w-16,y+45);ctx.lineTo(x+o.w-16,y+58);ctx.closePath();ctx.fill();
  ctx.fillStyle='#131c20';ctx.beginPath();ctx.moveTo(x+34,y+GROUND-y);ctx.lineTo(x+34,y+57);ctx.quadraticCurveTo(x+o.w/2,y+6,x+o.w-34,y+57);ctx.lineTo(x+o.w-34,GROUND-y);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b1a184';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+o.w/2,y+25);ctx.lineTo(x+o.w/2,GROUND);ctx.stroke();
  ctx.strokeStyle='#8d958b';ctx.lineWidth=2;for(let gx=x+45;gx<x+o.w-36;gx+=13){ctx.beginPath();ctx.moveTo(gx,y+75);ctx.lineTo(gx,GROUND-3);ctx.stroke();}
  ctx.strokeStyle='#b58c4c';ctx.beginPath();ctx.moveTo(x+38,y+116);ctx.lineTo(x+o.w-38,y+116);ctx.stroke();
  ctx.fillStyle='#c0a56b';ctx.fillRect(x+o.w/2-4,y+46,8,17);
}else if(o.type==='searchlight'){ctx.fillStyle='#28353a';ctx.fillRect(x+24,y+24,10,o.h-24);ctx.fillStyle='#68767a';ctx.fillRect(x+14,y+55,30,8);ctx.strokeStyle='#8d9998';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+29,y+58);ctx.lineTo(x+8,GROUND-4);ctx.moveTo(x+29,y+58);ctx.lineTo(x+49,GROUND-4);ctx.stroke();ctx.fillStyle='#1b2429';ctx.beginPath();ctx.roundRect(x+4,y+3,50,31,6);ctx.fill();ctx.fillStyle='#98a9a5';ctx.fillRect(x+11,y+10,36,5);ctx.fillStyle='#d6d5b0';ctx.beginPath();ctx.ellipse(x+29,y+22,15,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f2d98b';ctx.globalAlpha=.22+.1*Math.sin(o.phase*2);ctx.beginPath();ctx.moveTo(x+17,y+31);ctx.lineTo(x-90,GROUND);ctx.lineTo(x+140,GROUND);ctx.closePath();ctx.fill();ctx.globalAlpha=1;}else if(o.type==='searchlight_arc'){ctx.fillStyle='#28363c';ctx.fillRect(x+34,y+29,10,o.h-29);ctx.fillStyle='#69787c';ctx.fillRect(x+11,y+65,58,9);ctx.strokeStyle='#8d9998';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+39,y+67);ctx.lineTo(x+7,GROUND-4);ctx.moveTo(x+39,y+67);ctx.lineTo(x+71,GROUND-4);ctx.stroke();for(const headX of [x+21,x+57]){ctx.fillStyle='#1b252b';ctx.beginPath();ctx.roundRect(headX-13,y+3,26,28,5);ctx.fill();ctx.fillStyle='#9aa9a3';ctx.fillRect(headX-9,y+9,18,5);ctx.fillStyle='#f6e7ba';ctx.beginPath();ctx.ellipse(headX,y+21,9,6,0,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#c7bd93';ctx.fillRect(x+34,y-2,10,7);
  }else if(o.type==='stone_sentinel'){
   // Castle gargoyle: crouched stone beast with horns, snarling face and clawed forelimbs (not a bat).
   ctx.fillStyle='#303a3b';ctx.beginPath();ctx.ellipse(x+o.w*.52,GROUND-24,39,19,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#56615d';ctx.beginPath();ctx.moveTo(x+22,GROUND-30);ctx.lineTo(x+26,GROUND-61);ctx.lineTo(x+42,GROUND-78);ctx.lineTo(x+62,GROUND-68);ctx.lineTo(x+77,GROUND-43);ctx.lineTo(x+67,GROUND-25);ctx.closePath();ctx.fill();
   ctx.fillStyle='#737c72';ctx.beginPath();ctx.moveTo(x+43,GROUND-66);ctx.lineTo(x+52,GROUND-91);ctx.lineTo(x+57,GROUND-69);ctx.lineTo(x+71,GROUND-86);ctx.lineTo(x+69,GROUND-57);ctx.closePath();ctx.fill();
   ctx.fillStyle='#242d30';ctx.beginPath();ctx.moveTo(x+52,GROUND-55);ctx.lineTo(x+78,GROUND-49);ctx.lineTo(x+70,GROUND-34);ctx.lineTo(x+48,GROUND-36);ctx.closePath();ctx.fill();
   ctx.fillStyle='#e5b66c';ctx.fillRect(x+57,GROUND-51,5,4);ctx.fillRect(x+69,GROUND-50,4,4);
   ctx.strokeStyle='#8b9588';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+35,GROUND-36);ctx.lineTo(x+20,GROUND-14);ctx.lineTo(x+10,GROUND-12);ctx.moveTo(x+69,GROUND-36);ctx.lineTo(x+83,GROUND-15);ctx.lineTo(x+94,GROUND-13);ctx.stroke();
   ctx.fillStyle='#9aa295';for(const cx of [x+9,x+20,x+84,x+95]){ctx.beginPath();ctx.moveTo(cx-3,GROUND-12);ctx.lineTo(cx+1,GROUND-22);ctx.lineTo(cx+4,GROUND-11);ctx.closePath();ctx.fill();}
   ctx.fillStyle='#414c4b';ctx.fillRect(x+5,GROUND-7,o.w-10,7);
  }else if(o.type==='signal_mast'){ctx.strokeStyle='#59686b';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x+o.w/2,y+12);ctx.lineTo(x+5,GROUND-4);ctx.moveTo(x+o.w/2,y+12);ctx.lineTo(x+o.w-5,GROUND-4);ctx.stroke();ctx.strokeStyle='#a1aaa2';ctx.lineWidth=2.5;ctx.beginPath();for(let yy=y+28;yy<GROUND-4;yy+=24){ctx.moveTo(x+8,yy);ctx.lineTo(x+o.w-8,yy+22);ctx.moveTo(x+o.w-8,yy);ctx.lineTo(x+8,yy+22);}ctx.moveTo(x+o.w/2,y+4);ctx.lineTo(x+o.w/2,y-18);ctx.stroke();ctx.fillStyle='#344349';ctx.fillRect(x+6,y+25,o.w-12,8);ctx.fillStyle=Math.sin(o.phase*5)>0?'#f17b66':'#8d383b';ctx.beginPath();ctx.arc(x+o.w/2,y+2,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#77847e';ctx.fillRect(x-4,GROUND-7,o.w+8,7);
  }else if(o.type==='halftrack'){
   // Wrecked open-top German half-track: front wheels, rear continuous tracks and angular troop hull.
   ctx.fillStyle='#202827';ctx.beginPath();ctx.roundRect(x+42,GROUND-26,86,22,9);ctx.fill();
   ctx.strokeStyle='#788078';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(x+43,GROUND-29,84,25,9);ctx.stroke();
   for(let wx=x+52;wx<x+122;wx+=14){ctx.fillStyle='#414b48';ctx.beginPath();ctx.arc(wx,GROUND-16,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#92998d';ctx.lineWidth=1.5;ctx.stroke();}
   ctx.fillStyle='#4e5c4c';ctx.beginPath();ctx.moveTo(x+12,GROUND-30);ctx.lineTo(x+20,GROUND-55);ctx.lineTo(x+42,GROUND-65);ctx.lineTo(x+118,GROUND-61);ctx.lineTo(x+137,GROUND-36);ctx.lineTo(x+131,GROUND-27);ctx.closePath();ctx.fill();
   ctx.fillStyle='#788477';ctx.beginPath();ctx.moveTo(x+20,GROUND-53);ctx.lineTo(x+43,GROUND-62);ctx.lineTo(x+114,GROUND-58);ctx.lineTo(x+128,GROUND-38);ctx.lineTo(x+32,GROUND-40);ctx.closePath();ctx.fill();
   ctx.fillStyle='#222d2c';ctx.fillRect(x+48,GROUND-56,51,15);ctx.fillStyle='#303b36';ctx.fillRect(x+54,GROUND-53,38,9);
   ctx.fillStyle='#20282a';ctx.beginPath();ctx.arc(x+26,GROUND-24,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#90978a';ctx.lineWidth=3;ctx.stroke();
   ctx.fillStyle='#9b8b68';ctx.fillRect(x+8,GROUND-38,14,4);ctx.fillRect(x+113,GROUND-46,13,4);
   ctx.strokeStyle='#b9a17a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+72,GROUND-58);ctx.lineTo(x+83,GROUND-74);ctx.lineTo(x+91,GROUND-60);ctx.stroke();
   ctx.fillStyle='#a7a293';ctx.globalAlpha=.3+.16*Math.sin(o.phase*3);ctx.beginPath();ctx.arc(x+91,GROUND-77,9,0,Math.PI*2);ctx.arc(x+103,GROUND-85,12,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }else if(o.type==='bypass_route'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*2);
   // A continuous elevated steel service gantry with visible access ramps at both ends.
   ctx.fillStyle='#1a2429';ctx.fillRect(x+4,py+14,o.w-8,GROUND-py-12);ctx.fillStyle='#354247';ctx.fillRect(x+2,py+5,o.w-4,12);ctx.fillStyle='#77827d';ctx.fillRect(x,py,o.w,7);ctx.fillStyle='#a28b59';ctx.fillRect(x+5,py+7,o.w-10,2);ctx.fillStyle='#202b30';ctx.fillRect(x+8,py+9,o.w-16,7);ctx.strokeStyle='#aeb6a6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+4,py-1);ctx.lineTo(x+4,py-15);ctx.moveTo(x+o.w-4,py-1);ctx.lineTo(x+o.w-4,py-15);ctx.stroke();
   for(let sx=x+18;sx<x+o.w-12;sx+=42){ctx.fillStyle='#4b5858';ctx.fillRect(sx,py+18,7,GROUND-py-18);ctx.fillStyle='#929b8e';ctx.fillRect(sx-3,py+18,13,3);}
   // Stair-step approaches make the safe path legible before the obstacle reaches the player.
   for(let side=0;side<2;side++){const bx=side?x+o.w-90:x;for(let i=0;i<6;i++){const sy=side?py+i*24:GROUND-(i+1)*24;const sx=side?bx+i*15:bx+i*15;ctx.fillStyle=i%2?'#3b484a':'#596663';ctx.fillRect(sx,sy,18,7);ctx.fillStyle='#9b9b88';ctx.fillRect(sx,sy,18,2);}}
   ctx.fillStyle=`rgba(113,229,236,${.5+.25*pulse})`;for(let sx=x+35;sx<x+o.w-25;sx+=90){ctx.fillRect(sx,py+3,24,2);}
  }else if(o.type==='vertical_platform'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*4);
   // Wolfenstein-style vertical service lift: riveted steel deck, chain guides,
   // concrete shaft rails and an amber warning beacon.
   ctx.fillStyle='#202a2d';ctx.fillRect(x+12,py+8,o.w-24,GROUND-py-8);
   ctx.fillStyle='#4b5552';ctx.fillRect(x+5,py+9,8,GROUND-py-12);ctx.fillRect(x+o.w-13,py+9,8,GROUND-py-12);
   ctx.fillStyle='#7b8175';ctx.fillRect(x,py+2,7,GROUND-py-5);ctx.fillRect(x+o.w-7,py+2,7,GROUND-py-5);
   ctx.strokeStyle='#a5a493';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8,py+4);ctx.lineTo(x+8,GROUND-3);ctx.moveTo(x+o.w-8,py+4);ctx.lineTo(x+o.w-8,GROUND-3);ctx.stroke();
   ctx.fillStyle='#11191d';ctx.fillRect(x-3,py+5,o.w+6,8);ctx.fillStyle='#4f5b58';ctx.fillRect(x,py,o.w,7);ctx.fillStyle='#8b9588';ctx.fillRect(x+3,py,o.w-6,3);
   ctx.fillStyle='#2b383b';ctx.fillRect(x+12,py+8,o.w-24,8);ctx.strokeStyle='#c2a26c';ctx.lineWidth=1.5;for(let bx=x+15;bx<x+o.w-10;bx+=18){ctx.beginPath();ctx.moveTo(bx,py+2);ctx.lineTo(bx+4,py+6);ctx.stroke();}
   ctx.fillStyle='#3b4745';ctx.fillRect(x+o.w*.5-18,py-9,36,10);ctx.fillStyle=`rgba(230,164,76,${.55+.3*pulse})`;ctx.fillRect(x+o.w*.5-5,py-7,10,5);
   ctx.fillStyle='#c6a15f';ctx.fillRect(x+5,GROUND-12,10,5);ctx.fillRect(x+o.w-15,GROUND-12,10,5);
  }else if(o.type==='fortress_lift'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*3.1);
   // Vertical platform inspired by classic platform-game lifts, rebuilt as a heavy castle service elevator.
   ctx.fillStyle='#171f23';ctx.fillRect(x+9,py+10,o.w-18,GROUND-py-10);
   ctx.fillStyle='#313d40';ctx.fillRect(x+2,GROUND-o.h+5,10,o.h-5);ctx.fillRect(x+o.w-12,GROUND-o.h+5,10,o.h-5);
   ctx.fillStyle='#77827b';ctx.fillRect(x+5,py-2,9,GROUND-py+1);ctx.fillRect(x+o.w-14,py-2,9,GROUND-py+1);
   ctx.strokeStyle='#b6a579';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+9,py-12);ctx.lineTo(x+9,GROUND-7);ctx.moveTo(x+o.w-9,py-12);ctx.lineTo(x+o.w-9,GROUND-7);ctx.stroke();
   // Chain guides and top sprockets visibly sell the vertical travel.
   for(const side of [x+17,x+o.w-17]){ctx.strokeStyle='#a99b75';ctx.lineWidth=3;ctx.setLineDash([5,5]);ctx.lineDashOffset=-(o.phase*18);ctx.beginPath();ctx.moveTo(side,py+8);ctx.lineTo(side,GROUND-8);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#202a2d';ctx.beginPath();ctx.arc(side,py-9,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c5b38b';ctx.lineWidth=2;ctx.stroke();}
   ctx.fillStyle='#11191d';ctx.fillRect(x-4,py+4,o.w+8,13);ctx.fillStyle='#56645f';ctx.fillRect(x,py,o.w,12);ctx.fillStyle='#a9b0a1';ctx.fillRect(x+4,py,o.w-8,4);
   ctx.fillStyle='#2b3739';ctx.fillRect(x+12,py+12,o.w-24,9);ctx.strokeStyle='#c3a46e';ctx.lineWidth=1.5;for(let bx=x+12;bx<x+o.w-8;bx+=18){ctx.beginPath();ctx.arc(bx,py+5,1.8,0,Math.PI*2);ctx.fillStyle='#dfbd7b';ctx.fill();}
   ctx.fillStyle='#222c30';ctx.fillRect(x+o.w*.5-25,py-9,50,10);ctx.fillStyle=`rgba(224,77,53,${.55+.35*pulse})`;ctx.fillRect(x+o.w*.5-6,py-7,12,5);
   ctx.fillStyle='#9f895c';ctx.fillRect(x+5,GROUND-13,10,5);ctx.fillRect(x+o.w-15,GROUND-13,10,5);ctx.globalAlpha=.2+.16*pulse;ctx.fillStyle='#d2b16d';ctx.fillRect(x+o.w*.5-24,py+14,48,3);ctx.globalAlpha=1;
  }else if(o.type==='clockwork_lift'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*3.6);
   // Mario-like moving platform silhouette, rebuilt as an iron Black Sun elevator block.
   ctx.fillStyle='#11181b';ctx.fillRect(x+10,py+12,o.w-20,GROUND-py-12);
   ctx.fillStyle='#3b4643';ctx.fillRect(x+4,GROUND-o.h+7,13,o.h-7);ctx.fillRect(x+o.w-17,GROUND-o.h+7,13,o.h-7);
   ctx.fillStyle='#6a756c';ctx.fillRect(x+6,py-3,o.w-12,10);ctx.fillStyle='#a4a995';ctx.fillRect(x+10,py-2,o.w-20,3);
   ctx.fillStyle='#232e30';ctx.fillRect(x,py+4,o.w,12);ctx.fillStyle='#9c7546';ctx.fillRect(x+8,py+13,o.w-16,4);
   ctx.strokeStyle='#c7a76b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+15,py+5);ctx.lineTo(x+15,py-16);ctx.moveTo(x+o.w-15,py+5);ctx.lineTo(x+o.w-15,py-16);ctx.stroke();
   for(const gx of [x+17,x+o.w-17]){ctx.fillStyle='#222c2f';ctx.beginPath();ctx.arc(gx,py-18,12,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b59b67';ctx.lineWidth=2;ctx.stroke();ctx.strokeStyle='#d0b87d';for(let q=0;q<8;q++){const a=q*Math.PI/4+o.phase;ctx.beginPath();ctx.moveTo(gx+Math.cos(a)*5,py-18+Math.sin(a)*5);ctx.lineTo(gx+Math.cos(a)*10,py-18+Math.sin(a)*10);ctx.stroke();}}
   ctx.fillStyle='#20282b';ctx.fillRect(x+o.w*.5-25,py-11,50,9);ctx.fillStyle=`rgba(234,83,50,${.52+.38*pulse})`;ctx.fillRect(x+o.w*.5-8,py-9,16,5);
   ctx.fillStyle='#d1a95d';for(let bx=x+14;bx<x+o.w-8;bx+=20){ctx.beginPath();ctx.arc(bx,py+2,1.8,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#b64a37';ctx.fillRect(x+8,py+16,11,5);ctx.fillRect(x+o.w-19,py+16,11,5);
  }else if(o.type==='bonus_platform'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*2.2); 
   // Floating Wehrmacht-era service gantry: riveted steel, field-paint and Veil power cell.
   ctx.fillStyle='#11191e';ctx.fillRect(x-3,py+17,o.w+6,10);ctx.fillStyle='#303b40';ctx.fillRect(x,py+2,o.w,17);ctx.fillStyle='#66716e';ctx.fillRect(x+3,py,o.w-6,5);ctx.fillStyle='#46534f';ctx.fillRect(x+5,py+6,o.w-10,7);ctx.fillStyle='#222d31';ctx.fillRect(x+7,py+14,o.w-14,7);
   ctx.fillStyle='#a48b56';ctx.fillRect(x+7,py+3,o.w-14,2);ctx.fillStyle='#1d2528';ctx.fillRect(x+12,py+8,34,7);ctx.fillRect(x+o.w-46,py+8,34,7);
   ctx.fillStyle='#c2a15f';for(let bx=x+9;bx<x+o.w-8;bx+=18){ctx.beginPath();ctx.arc(bx,py+5,1.4,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#202b30';ctx.fillRect(x+o.w*.5-14,py-3,28,13);ctx.fillStyle=`rgba(111,216,218,${.55+.28*pulse})`;ctx.fillRect(x+o.w*.5-8,py-1,16,8);ctx.fillStyle='#d4e6dc';ctx.fillRect(x+o.w*.5-3,py+1,6,4);
   ctx.strokeStyle='#b9a16b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+o.w*.5-12,py+8);ctx.lineTo(x+o.w*.5-21,py+18);ctx.moveTo(x+o.w*.5+12,py+8);ctx.lineTo(x+o.w*.5+21,py+18);ctx.stroke();
   ctx.fillStyle='#d0b06e';for(const sx of [x+4,x+o.w-8]){ctx.fillRect(sx,py+18,4,8);ctx.fillStyle='#303b40';ctx.fillRect(sx-3,py+24,10,3);}
   ctx.globalAlpha=.16+.12*pulse;ctx.fillStyle='#8ffaff';ctx.fillRect(x+o.w*.5-18,py-7,36,4);ctx.globalAlpha=1;

  }else if(o.type==='gothic_step'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*2.7);
   // A Castlevania-like stepping ledge rebuilt as a Wolfenstein fortress wall-walk.
   ctx.fillStyle='#151c20';ctx.fillRect(x-3,py+17,o.w+6,13);
   ctx.fillStyle='#343d40';ctx.fillRect(x,py+5,o.w,18);
   ctx.fillStyle='#596361';ctx.fillRect(x+3,py+1,o.w-6,8);
   ctx.fillStyle='#858c7e';ctx.fillRect(x+5,py,o.w-10,4);
   // Cut-stone blocks and narrow dark mortar joints.
   ctx.fillStyle='#252e31';for(let bx=x+7;bx<x+o.w-8;bx+=28)ctx.fillRect(bx,py+9,2,12);
   ctx.fillStyle='#70786f';for(let bx=x+10;bx<x+o.w-14;bx+=28){ctx.fillRect(bx,py+11,13,2);ctx.fillRect(bx+5,py+18,9,2);}
   // Forged iron lip, rivets and two wall brackets.
   ctx.fillStyle='#141b20';ctx.fillRect(x+4,py+22,o.w-8,5);
   ctx.strokeStyle='#b5a477';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+13,py+18);ctx.lineTo(x+27,py+28);ctx.lineTo(x+40,py+28);ctx.moveTo(x+o.w-13,py+18);ctx.lineTo(x+o.w-27,py+28);ctx.lineTo(x+o.w-40,py+28);ctx.stroke();
   ctx.fillStyle='#d0b779';for(const bx of [x+12,x+o.w-16]){ctx.beginPath();ctx.arc(bx,py+5,2,0,Math.PI*2);ctx.fill();}
   // Small Black Sun power-cell set into the central keystone.
   ctx.fillStyle='#20292d';ctx.fillRect(x+o.w*.5-13,py-5,26,15);
   ctx.fillStyle=`rgba(226,139,62,${.5+.35*pulse})`;ctx.fillRect(x+o.w*.5-7,py-2,14,8);
   ctx.fillStyle='#f2d7a0';ctx.fillRect(x+o.w*.5-2,py,4,4);
   ctx.strokeStyle='#b99a63';ctx.lineWidth=1.5;ctx.strokeRect(x+o.w*.5-13,py-5,26,15);

  }else if(o.type==='caltrops'){ctx.fillStyle='#59615e';for(let cx=x+3;cx<x+o.w;cx+=17){ctx.beginPath();ctx.moveTo(cx,GROUND);ctx.lineTo(cx+8,GROUND-20);ctx.lineTo(cx+15,GROUND);ctx.closePath();ctx.fill();}ctx.fillStyle='#9ca39a';ctx.fillRect(x,GROUND-3,o.w,3);
  }else if(o.type==='overhang'){
  ctx.fillStyle='#3a4142';ctx.fillRect(x,GROUND-150,o.w,13);ctx.fillStyle='#6d7772';ctx.fillRect(x+5,GROUND-155,o.w-10,6);ctx.fillStyle='#9b9f93';for(let sx=x+9;sx<x+o.w-8;sx+=16){ctx.beginPath();ctx.moveTo(sx,GROUND-137);ctx.lineTo(sx+7,GROUND-112);ctx.lineTo(sx+14,GROUND-137);ctx.closePath();ctx.fill();}ctx.fillStyle='#252c2c';ctx.fillRect(x+2,GROUND-165,8,18);ctx.fillRect(x+o.w-10,GROUND-165,8,18);
 }
 ctx.restore();
}

function drawEnemyHazards(){
 for(const h of hazards){ctx.save();ctx.globalAlpha=Math.min(.68,h.life<.5?h.life*1.3:.68);ctx.fillStyle='#9fce63';ctx.beginPath();ctx.ellipse(h.x+h.w/2,h.y,h.w/2,h.h/2,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#dcf0a1';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(h.x+7,h.y);ctx.lineTo(h.x+h.w-8,h.y-1);ctx.stroke();ctx.restore();}
}

function drawWeaponPickupIcon(p, y) {
  const cx = p.x + 15, cy = y + 15, weapon = Math.max(0, Math.min(6, Math.round(p.weapon || 0)));
  ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Each firearm is drawn as a grounded side-on object, not a coloured square.
  ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.ellipse(0, 10.5, 17, 4.2, -.04, 0, Math.PI * 2); ctx.fill();
  const metal = '#aeb8b1', dark = '#1a2427', edge = '#11191c';
  const polygon = (points, fill, stroke = edge, width = 1.5) => {
    ctx.beginPath(); points.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  };
  if (weapon === 0) { // Luger P08: short barrel, toggle-lock and angled grip.
    polygon([[-12,-5],[5,-5],[8,-2],[8,3],[-1,3],[-4,11],[-9,10],[-7,2],[-12,1]], '#68777b');
    ctx.fillStyle = '#c3c8bd'; ctx.fillRect(-10,-7,15,2); ctx.fillRect(-3,-4,7,3);
    ctx.fillStyle = '#3b3028'; polygon([[-2,2],[4,2],[2,12],[-3,13],[-5,10]], '#49372a');
    ctx.fillStyle = '#d3d0bb'; ctx.fillRect(4,-6,3,2); ctx.fillRect(-11,-2,3,2);
    ctx.strokeStyle = '#1c2629'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(1,5,4.2,.12,Math.PI-.12); ctx.stroke();
    ctx.fillStyle = '#c9d0c8'; ctx.fillRect(7,-4,5,1.4); // front sight and short muzzle
  } else if (weapon === 1) { // MP40: long receiver, perforated shroud and stick magazine.
    polygon([[-13,-4],[11,-4],[13,-1],[12,4],[-13,4]], '#536468');
    ctx.fillStyle = '#b2bcb5'; ctx.fillRect(-12,-6,24,2); ctx.fillRect(8,-8,5,3);
    ctx.fillStyle = '#1b272a'; ctx.fillRect(-3,4,4,9); ctx.fillStyle = '#6b7770'; ctx.fillRect(-2,5,2,7);
    ctx.fillStyle = '#342d26'; polygon([[-13,-3],[-17,-4],[-17,2],[-13,3]], '#49372a');
    ctx.strokeStyle = '#9ba69e'; ctx.lineWidth = 1; for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-8+i*4,-3);ctx.lineTo(-8+i*4,2);ctx.stroke();}
    ctx.fillStyle = '#202a2d'; polygon([[-17,-4],[-14,-7],[-8,-7],[-8,-4]], '#3e332a');
    ctx.fillStyle = '#9ca7a0'; ctx.fillRect(-17,-6,4,2); // folding shoulder stock
  } else if (weapon === 2) { // Breach shotgun: twin muzzle tubes, pump and stock.
    polygon([[-14,-5],[7,-5],[12,-2],[12,4],[-14,4]], '#59665e');
    ctx.fillStyle = '#bbc1b6'; ctx.fillRect(7,-5,8,3); ctx.fillRect(7,1,8,3);
    ctx.fillStyle = '#10191c'; ctx.fillRect(13,-5,3,3); ctx.fillRect(13,1,3,3);
    ctx.fillStyle = '#4d3928'; polygon([[-14,-4],[-10,-4],[-9,3],[-15,3]], '#392b22');
    ctx.fillStyle = '#7e8980'; ctx.fillRect(-4,4,11,3); ctx.fillStyle = '#202a2b'; ctx.fillRect(-1,7,4,5);
    ctx.strokeStyle = '#c3c8bd'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-11,5); ctx.lineTo(-7,9); ctx.lineTo(5,9); ctx.stroke(); // pump grip and trigger guard
  } else if (weapon === 3) { // MP-43: long receiver, stock, optic and foregrip.
    polygon([[-15,-4],[10,-4],[13,-1],[12,3],[-15,3]], '#4d5a55');
    polygon([[-15,-3],[-10,-3],[-9,5],[-14,8],[-17,5]], '#40362b');
    ctx.fillStyle = '#b6c1b5'; ctx.fillRect(-9,-6,22,2); ctx.fillRect(10,-7,6,3);
    ctx.fillStyle = '#263436'; ctx.fillRect(-2,-9,8,3); ctx.fillStyle = '#9ad9d8'; ctx.fillRect(0,-8,4,1);
    polygon([[-3,3],[3,3],[5,12],[0,13],[-2,9]], '#283235');
    ctx.strokeStyle = '#b3bcae'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(8,0); ctx.stroke();
    ctx.fillStyle = '#111a1d'; ctx.fillRect(-1,-12,9,4); ctx.fillRect(0,-14,7,3);
    ctx.strokeStyle = '#a9b5b0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(3,-10,5,Math.PI,Math.PI*2); ctx.stroke(); // scope bell
  } else if (weapon === 4) { // Panzerfaust: oversized tube and conical warhead.
    ctx.fillStyle = '#39463a'; ctx.fillRect(-14,-4,22,8); ctx.fillStyle = '#a0aa8d'; ctx.fillRect(-11,-6,18,2);
    polygon([[7,-6],[14,-3],[16,0],[14,3],[7,6]], '#c2a56d');
    ctx.fillStyle = '#202b27'; ctx.fillRect(-7,4,8,3); ctx.fillRect(-4,-7,5,3);
    ctx.strokeStyle = '#dbc48d'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-13,-7); ctx.lineTo(-13,7); ctx.stroke();
    ctx.fillStyle = '#a2ad96'; polygon([[10,-6],[13,-10],[15,-4]], '#68765f');
    polygon([[10,6],[13,10],[15,4]], '#68765f'); // stabilising fins at the launch tube end
  } else if (weapon === 5) { // Rail Cannon: twin rails and a bright central capacitor.
    polygon([[-14,-6],[11,-6],[14,-2],[12,5],[-12,5]], '#344348');
    ctx.fillStyle = '#b9c9c7'; ctx.fillRect(-13,-7,27,2); ctx.fillRect(-13,5,27,2);
    ctx.fillStyle = '#182428'; ctx.fillRect(-2,-4,10,8);
    ctx.fillStyle = '#8feaff'; ctx.fillRect(0,-3,6,6); ctx.fillStyle = '#f2ffff'; ctx.fillRect(2,-2,2,4);
    ctx.strokeStyle = '#89dce7'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(12,-5); ctx.lineTo(16,-5); ctx.moveTo(12,4); ctx.lineTo(16,4); ctx.stroke();
    ctx.fillStyle = '#1c292d'; ctx.fillRect(-8,-10,13,3); ctx.fillStyle = '#d6e7e2'; ctx.fillRect(-7,-11,2,2); // rear battery housing
  } else { // Tesla Gun: insulated coil cage and exposed cyan induction core.
    polygon([[-11,-9],[10,-9],[13,-5],[13,8],[-11,8],[-14,4],[-14,-5]], '#26373e');
    ctx.strokeStyle = '#b27a49'; ctx.lineWidth = 2.4; for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-8+i*8,-8);ctx.lineTo(-8+i*8,8);ctx.stroke();}
    ctx.fillStyle = '#83eaff'; ctx.shadowColor = '#63dcff'; ctx.shadowBlur = 7; ctx.fillRect(-3,-4,8,9); ctx.shadowBlur = 0;
    ctx.fillStyle = '#efffff'; ctx.fillRect(-1,-3,3,5); ctx.strokeStyle = '#c2d8d5'; ctx.lineWidth = 1; ctx.strokeRect(-11,-9,21,17);
    ctx.strokeStyle = '#d0a46d'; ctx.lineWidth = 1.5; for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(-5+i*5,0,3.8,10.3,0,0,Math.PI*2);ctx.stroke();} // induction coils
  }
  // Shared tiny glint keeps the silhouettes legible without making them identical.
  ctx.fillStyle = metal; ctx.fillRect(-13, 12, 7, 1);
  ctx.restore();
}

function drawPickup(p){
 const y=p.y+(p.stayOnSurface?0:Math.sin(p.bob)*4);ctx.save();
 if(p.kind==='weapon' && (p.weapon??0)>=4){const pulse=.65+.35*Math.sin(gameClock*4.2+(p.weapon||0));ctx.save();ctx.globalAlpha=.18+.12*pulse;ctx.fillStyle=p.weapon===6?'#69eaff':'#f2c66b';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=18;ctx.beginPath();ctx.ellipse(p.x+p.w*.5,y+p.h*.52,25+pulse*3,18+pulse*2,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 const goldPickup=['gold','gold_idol','gold_watch','gold_reliquary','gold_crown','gold_black_sun'].includes(p.kind);
 const documentPickup=p.kind==='secret_documents';
 const color=documentPickup?'#8eeaf2':p.kind==='health'?'#64c79e':p.kind==='armor'?'#80a9b8':p.kind==='weapon'?'#d3a74f':p.kind==='ammo_belt'?'#c99a4e':p.kind==='knife'?'#b8c5c2':p.kind==='luger_suppressor'?'#7b8b8b':goldPickup?'#f1c75d':p.kind==='grenade'?'#8d9b65':'#629bd0';
 if(goldPickup||documentPickup){ctx.fillStyle='rgba(0,0,0,.42)';ctx.beginPath();ctx.ellipse(p.x+p.w*.5,y+p.h-1,p.w*.48,4.2,0,0,Math.PI*2);ctx.fill();ctx.shadowColor=documentPickup?'rgba(71,224,244,.62)':'rgba(244,190,76,.42)';ctx.shadowBlur=documentPickup?11:7;ctx.translate(p.x+p.w*.5,y+p.h*.5);ctx.scale(1.14,1.14);ctx.translate(-(p.x+p.w*.5),-(y+p.h*.5));}else if(!['ammo_belt','knife','luger_suppressor','weapon'].includes(p.kind)){ctx.fillStyle=color;ctx.fillRect(p.x,y,p.w,p.h);}ctx.fillStyle='#14232a';
 if(p.kind==='secret_documents'){
  // Blue-grey intelligence folder with stamped red classification strip.
  ctx.fillStyle='#26383e';ctx.beginPath();ctx.roundRect(p.x+3,y+5,25,22,3);ctx.fill();
  ctx.strokeStyle='#94d8de';ctx.lineWidth=1.7;ctx.strokeRect(p.x+4,y+6,23,20);
  ctx.fillStyle='#e0ddc8';ctx.beginPath();ctx.moveTo(p.x+7,y+4);ctx.lineTo(p.x+23,y+4);ctx.lineTo(p.x+25,y+22);ctx.lineTo(p.x+8,y+24);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#777d74';ctx.lineWidth=1;for(let row=0;row<3;row++){ctx.beginPath();ctx.moveTo(p.x+10,y+10+row*4);ctx.lineTo(p.x+21,y+9+row*4);ctx.stroke();}
  ctx.fillStyle='#9e3835';ctx.fillRect(p.x+8,y+15,16,6);ctx.fillStyle='#fff0d8';ctx.font='bold 4.5px Consolas';ctx.textAlign='center';ctx.fillText('GEHEIM',p.x+16,y+19.5);
  ctx.fillStyle='#4ccddd';ctx.fillRect(p.x+5,y+4,8,3);ctx.fillStyle='#d9fdff';ctx.fillRect(p.x+6,y+4,4,1);
 }else if(p.kind==='gold_idol'){ctx.fillStyle='#9d702b';ctx.beginPath();ctx.moveTo(p.x+23,y+11);ctx.lineTo(p.x+27,y+14);ctx.lineTo(p.x+24,y+26);ctx.lineTo(p.x+21,y+25);ctx.closePath();ctx.fill();ctx.fillStyle='#f6d06b';ctx.beginPath();ctx.moveTo(p.x+15,y+2);ctx.lineTo(p.x+23,y+11);ctx.lineTo(p.x+20,y+24);ctx.lineTo(p.x+10,y+24);ctx.lineTo(p.x+7,y+11);ctx.closePath();ctx.fill();ctx.fillStyle='#9a6927';ctx.fillRect(p.x+11,y+9,8,4);ctx.fillStyle='#fff0a5';ctx.fillRect(p.x+13,y+4,4,5);ctx.fillStyle='#8a6127';ctx.fillRect(p.x+6,y+25,19,3);ctx.strokeStyle='#ffe59a';ctx.lineWidth=1.5;ctx.strokeRect(p.x+7,y+2,16,24);}else if(p.kind==='gold_crown'){ctx.fillStyle='#936b2b';ctx.beginPath();ctx.moveTo(p.x+27,y+8);ctx.lineTo(p.x+30,y+10);ctx.lineTo(p.x+29,y+26);ctx.lineTo(p.x+26,y+27);ctx.closePath();ctx.fill();ctx.fillStyle='#d7ad4e';ctx.beginPath();ctx.moveTo(p.x+4,y+23);ctx.lineTo(p.x+7,y+7);ctx.lineTo(p.x+13,y+14);ctx.lineTo(p.x+16,y+3);ctx.lineTo(p.x+20,y+14);ctx.lineTo(p.x+26,y+7);ctx.lineTo(p.x+27,y+23);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff0a4';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#7c4827';ctx.fillRect(p.x+6,y+23,20,4);ctx.fillStyle='#9f372f';ctx.beginPath();ctx.arc(p.x+16,y+15,2.6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f9e4a4';for(const cx of [p.x+7,p.x+16,p.x+25]){ctx.beginPath();ctx.arc(cx,y+7,1.8,0,Math.PI*2);ctx.fill();}}else if(p.kind==='gold_reliquary'){ctx.fillStyle='#8e6429';ctx.beginPath();ctx.moveTo(p.x+26,y+9);ctx.lineTo(p.x+29,y+12);ctx.lineTo(p.x+27,y+25);ctx.lineTo(p.x+23,y+28);ctx.lineTo(p.x+22,y+24);ctx.closePath();ctx.fill();ctx.fillStyle='#c99b4b';ctx.beginPath();ctx.moveTo(p.x+15,y+1);ctx.lineTo(p.x+26,y+9);ctx.lineTo(p.x+24,y+24);ctx.lineTo(p.x+15,y+29);ctx.lineTo(p.x+6,y+24);ctx.lineTo(p.x+4,y+9);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffe4a0';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#3c3027';ctx.fillRect(p.x+11,y+8,8,14);ctx.fillStyle='#e7d09a';ctx.fillRect(p.x+12,y+11,6,7);ctx.fillStyle='#fff1b7';ctx.beginPath();ctx.arc(p.x+15,y+5,3,0,Math.PI*2);ctx.fill();}else if(p.kind==='gold_black_sun'){ctx.fillStyle='#d8b45b';ctx.beginPath();ctx.arc(p.x+15,y+15,13,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff0a5';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#493526';ctx.beginPath();for(let q=0;q<8;q++){const a=-Math.PI/2+q*Math.PI/4,r=q%2?5:10;const px=p.x+15+Math.cos(a)*r,py=y+15+Math.sin(a)*r;if(q===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();ctx.strokeStyle='#f6df9a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x+15,y+15,4,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#9e3833';ctx.beginPath();ctx.arc(p.x+15,y+15,2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffe8a8';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(p.x+15,y+15,10,Math.PI*1.1,Math.PI*1.8);ctx.stroke();ctx.strokeStyle='#8c672e';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x+15,y+15,13,.15,Math.PI*.75);ctx.stroke();ctx.fillStyle='#f8e4a4';ctx.beginPath();ctx.ellipse(p.x+10,y+8,3,1.3,-.7,0,Math.PI*2);ctx.fill();}else if(p.kind==='gold_watch'){ctx.fillStyle='#e9bd54';ctx.beginPath();ctx.arc(p.x+15,y+16,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff0a4';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#775124';ctx.beginPath();ctx.arc(p.x+15,y+16,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f8e3a0';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.x+15,y+16);ctx.lineTo(p.x+15,y+10);ctx.moveTo(p.x+15,y+16);ctx.lineTo(p.x+20,y+18);ctx.stroke();ctx.strokeStyle='#e6c46c';ctx.beginPath();ctx.moveTo(p.x+15,y+4);ctx.lineTo(p.x+15,y-2);ctx.quadraticCurveTo(p.x+25,y-4,p.x+25,y+4);ctx.stroke();}else if(p.kind==='grenade'){
  // Recognizable fragmentation grenade: oval body, ribs, fuse neck and pin.
  ctx.fillStyle='#344a3b';ctx.beginPath();ctx.ellipse(p.x+15,y+17,9,10.5,-.12,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#8fa17a';ctx.lineWidth=1.2;ctx.beginPath();
  for(let r=-2;r<=2;r++){ctx.moveTo(p.x+7,y+17+r*3);ctx.quadraticCurveTo(p.x+15,y+14+r*3,p.x+23,y+17+r*3);}
  ctx.stroke();
  ctx.fillStyle='#71845c';ctx.fillRect(p.x+11,y+5,8,5);
  ctx.fillStyle='#c9b987';ctx.fillRect(p.x+12,y+2,7,4);
  ctx.strokeStyle='#d8c99c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x+18,y+6);ctx.lineTo(p.x+23,y+8);ctx.lineTo(p.x+22,y+13);ctx.stroke();
  ctx.strokeStyle='#e3d6ad';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(p.x+10,y+4,2.5,-Math.PI*.8,Math.PI*.5);ctx.stroke();
}else if(p.kind==='ammo_belt'){
  // Distinct linked cartridge belt: curved brass rounds, dark fabric links and a steel clasp.
  ctx.save();ctx.translate(p.x+15,y+16);ctx.rotate(-.14);
  ctx.strokeStyle='#202a2a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-14,7);ctx.quadraticCurveTo(0,12,14,5);ctx.stroke();
  for(let i=0;i<5;i++){const bx=-12+i*6.2,by=4-Math.sin(i/4*Math.PI)*3;
    ctx.fillStyle='#75532d';ctx.fillRect(bx-1,by-1,5,9);
    ctx.fillStyle='#b67d39';ctx.fillRect(bx,by-5,3.5,11);
    ctx.fillStyle='#f0d18a';ctx.beginPath();ctx.moveTo(bx,by-5);ctx.lineTo(bx+1.75,by-9);ctx.lineTo(bx+3.5,by-5);ctx.closePath();ctx.fill();
    ctx.fillStyle='#7b5127';ctx.fillRect(bx,by+4,3.5,2);
  }
  ctx.fillStyle='#77827d';ctx.fillRect(-4,7,9,4);ctx.strokeStyle='#d6c08e';ctx.lineWidth=1.2;ctx.strokeRect(-4,7,9,4);
  ctx.restore();ctx.fillStyle='#f2dfb5';ctx.font='bold 6px Consolas';ctx.textAlign='center';ctx.fillText('BELT',p.x+15,y+2);
}else if(p.kind==='knife'){
  // SS combat knife: bright tapered blade, crossguard, dark wrapped grip and pommel.
  ctx.save();ctx.translate(p.x+15,y+15);ctx.rotate(-.64);
  ctx.fillStyle='rgba(0,0,0,.24)';ctx.beginPath();ctx.ellipse(1,2,7,15,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#303a3a';ctx.fillRect(-3,4,6,11);ctx.fillStyle='#80644a';
  for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-2,5+i*2.2);ctx.lineTo(3,6+i*2.2);ctx.strokeStyle='#c0a27a';ctx.lineWidth=.75;ctx.stroke();}
  ctx.fillStyle='#777f7b';ctx.fillRect(-7,2,14,2.4);ctx.fillStyle='#b9c3bf';ctx.fillRect(-6,2,12,1);
  ctx.fillStyle='#bac6c2';ctx.beginPath();ctx.moveTo(-2,1);ctx.lineTo(-2,-12);ctx.lineTo(0,-17);ctx.lineTo(2,-12);ctx.lineTo(2,1);ctx.closePath();ctx.fill();
  ctx.fillStyle='#eef4ef';ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(1,-11);ctx.lineTo(1,0);ctx.lineTo(0,0);ctx.closePath();ctx.fill();
  ctx.fillStyle='#9da7a1';ctx.fillRect(-2,14,4,3);ctx.restore();
}else if(p.kind==='luger_suppressor'){
  // Distinct compact suppressor pickup: threaded collar, long cylinder and end cap.
  ctx.save();ctx.translate(p.x+15,y+15);ctx.rotate(-.12);
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(0,8,14,3.2,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#182326';ctx.fillRect(-13,-4,25,9);ctx.fillStyle='#3d4c4d';ctx.fillRect(-10,-5,18,8);
  ctx.fillStyle='#859491';ctx.fillRect(-9,-5,15,2);ctx.fillStyle='#11191b';ctx.fillRect(10,-6,4,11);
  ctx.fillStyle='#aab8b3';ctx.fillRect(11,-4,2,7);ctx.fillStyle='#697977';ctx.fillRect(-14,-3,3,7);
  ctx.strokeStyle='#aebbb4';ctx.lineWidth=.9;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-7+i*4,-5);ctx.lineTo(-7+i*4,4);ctx.stroke();}
  ctx.fillStyle='#d5dfd8';ctx.fillRect(-12,-7,4,2);ctx.fillStyle='#8de4e4';ctx.fillRect(-3,-1,8,2);ctx.restore();
}else if(p.kind==='health'){ctx.fillStyle='#e5e6d8';ctx.fillRect(p.x+5,y+5,20,20);ctx.fillStyle='#b33f38';ctx.fillRect(p.x+12,y+7,6,16);ctx.fillRect(p.x+7,y+12,16,6);}else if(p.kind==='armor'){ctx.fillStyle='#243c49';ctx.beginPath();ctx.moveTo(p.x+6,y+5);ctx.lineTo(p.x+24,y+5);ctx.lineTo(p.x+22,y+22);ctx.lineTo(p.x+15,y+27);ctx.lineTo(p.x+8,y+22);ctx.closePath();ctx.fill();ctx.strokeStyle='#b9d4dc';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#b9d4dc';ctx.fillRect(p.x+13,y+8,4,13);}else if(p.kind==='weapon'){if(typeof drawWeaponPickupModel==='function')drawWeaponPickupModel(p.weapon??0,p.x+p.w*.5,y+p.h*.5,.465);else drawWeaponPickupIcon(p,y);}else if(p.kind==='gold'){ctx.fillStyle='#76501f';ctx.beginPath();ctx.ellipse(p.x+16,y+19,12,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#b47b2c';ctx.beginPath();ctx.ellipse(p.x+14,y+15,12,9,-.08,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffe7a0';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#f8d879';ctx.beginPath();ctx.ellipse(p.x+12,y+12,7,4,-.55,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8f6426';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x+15,y+15,7,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#5a4024';ctx.beginPath();ctx.moveTo(p.x+15,y+9);ctx.lineTo(p.x+18,y+14);ctx.lineTo(p.x+23,y+15);ctx.lineTo(p.x+18,y+19);ctx.lineTo(p.x+19,y+24);ctx.lineTo(p.x+15,y+21);ctx.lineTo(p.x+10,y+24);ctx.lineTo(p.x+11,y+19);ctx.lineTo(p.x+7,y+15);ctx.lineTo(p.x+12,y+14);ctx.closePath();ctx.fill();}else if(p.kind==='ammo'){
  // Brass-edged ammunition crate with three individually visible cartridges.
  ctx.fillStyle='#273b45';ctx.beginPath();ctx.roundRect(p.x+3,y+7,24,19,3);ctx.fill();
  ctx.strokeStyle='#c6a867';ctx.lineWidth=2;ctx.strokeRect(p.x+3,y+7,24,19);
  ctx.fillStyle='#526b67';ctx.fillRect(p.x+6,y+10,18,12);ctx.fillStyle='#d4ba7b';ctx.fillRect(p.x+7,y+22,16,2);
  for(let i=0;i<3;i++){const bx=p.x+9+i*6;ctx.fillStyle='#b47c3d';ctx.fillRect(bx,y+10,4,10);ctx.fillStyle='#e6c887';ctx.fillRect(bx+1,y+8,2,3);ctx.fillStyle='#5b432d';ctx.fillRect(bx+1,y+18,2,2);}
  ctx.fillStyle='#efe0b2';ctx.font='bold 6px Consolas';ctx.textAlign='center';ctx.fillText('AMMO',p.x+15,y+5);
}else{ctx.fillRect(p.x+7,y+8,16,14);ctx.fillRect(p.x+12,y+4,7,5);}ctx.restore();
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawCover( ...args ) { sync(); return drawCover(...args); },
    drawObstacle( ...args ) { sync(); return drawObstacle(...args); },
    drawEnemyHazards( ...args ) { sync(); return drawEnemyHazards(...args); },
    drawPickup( ...args ) { sync(); return drawPickup(...args); } });
}

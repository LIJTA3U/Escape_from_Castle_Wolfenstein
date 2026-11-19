import { drawRoofGargoyle } from './building-roof-renderer.js';
import { BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from './building-geometry.js';

/** Safe window positions for multi-room facades, expressed in building-local X. */
export function getInteriorWindowAnchors(building) {
 const anchors=[];
 for(const floor of [1,0]){
  for(const room of (building?.rooms||[]).filter(item=>item.floor===floor)){
   const roomWidth=room.x1-room.x0;
   const fractions=roomWidth>230?[.32,.68]:[.5];
   for(const fraction of fractions){
    const center=room.x0+roomWidth*fraction;
    const nearDoor=(building.doors||[]).some(door=>door.floor===floor&&
      Math.abs(door.x-center)<(door.width??BUILDING_DOOR_WIDTH)*.5+47);
    const nearLadder=Math.abs((building.ladderOffset??-1000)-center)<45;
    if(nearDoor||nearLadder||center-29<room.x0+5||center+29>room.x1-5)continue;
    anchors.push({floor,center,room:room.name});
   }
  }
 }
 return anchors;
}

/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
export function createBuildingRenderer({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null }) {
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

function drawBarracksDoor(dx,floorY,tag='ROOM',open=false,geometry={}){
 const doorH=geometry.height??BUILDING_DOOR_HEIGHT,w=geometry.width??BUILDING_DOOR_WIDTH,top=floorY-doorH,innerW=w-10,innerH=doorH-8;ctx.save();
 // Deep stone reveal and lintel make the taller opening read as part of the wall.
 ctx.fillStyle='#0b1217';ctx.fillRect(dx-3,top-4,w+6,doorH+4);
 ctx.fillStyle='#68736f';ctx.fillRect(dx-5,top-5,w+10,7);ctx.fillRect(dx-5,top,5,doorH);ctx.fillRect(dx+w,top,5,doorH);
 ctx.fillStyle='#27343a';ctx.fillRect(dx+4,top+4,innerW,innerH);
 if(open){
  ctx.fillStyle='#080f13';ctx.fillRect(dx+5,top+5,innerW,innerH);
  ctx.save();ctx.translate(dx+6,top+5);ctx.transform(.28,.035,.025,1,0,0);ctx.fillStyle='#34433f';ctx.fillRect(0,0,innerW,innerH);ctx.strokeStyle='#8b987f';ctx.lineWidth=2;ctx.strokeRect(0,0,innerW,innerH);
  ctx.fillStyle='#59645c';for(let py=18;py<innerH-8;py+=30)ctx.fillRect(5,py,innerW-10,3);ctx.restore();
 }else{
  ctx.fillStyle='#34433f';ctx.beginPath();ctx.moveTo(dx+5,top+5);ctx.lineTo(dx+w-7,top+12);ctx.lineTo(dx+w-10,floorY-4);ctx.lineTo(dx+5,floorY-4);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#8b987f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(dx+8,top+10);ctx.lineTo(dx+w-14,floorY-10);ctx.moveTo(dx+w-14,top+12);ctx.lineTo(dx+8,floorY-12);ctx.stroke();
  ctx.strokeStyle='#53615a';ctx.lineWidth=1;for(let py=top+25;py<floorY-12;py+=29){ctx.beginPath();ctx.moveTo(dx+8,py);ctx.lineTo(dx+w-12,py+4);ctx.stroke();}
 }
 ctx.fillStyle='#9ba49a';ctx.fillRect(dx+7,top+22,3,13);ctx.fillRect(dx+7,top+doorH*.53,3,13);ctx.fillStyle='#d1b36e';ctx.beginPath();ctx.arc(dx+w-15,top+doorH*.5,2.8,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#8d9a93';ctx.font='bold 6px Consolas';ctx.textAlign='center';ctx.fillText(tag,dx+w/2,top-7);ctx.restore();
}

function drawInteriorWindow(x,y,w=54,h=68,variant=0){
 ctx.save();
 const archTop=y+15,colors=variant%3===0?['#314d5c','#6e4543','#b18a54','#263e51']:variant%3===1?['#344e58','#8b6044','#6d8790','#243d49']:['#4b5360','#7c4d48','#bd9b64','#344d5b'];
 // Recessed arched opening, glass, lead cames and carved stone surround.
 ctx.fillStyle='#0b1218';ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x,archTop);ctx.quadraticCurveTo(x+w*.5,y-7,x+w,archTop);ctx.lineTo(x+w,y+h);ctx.closePath();ctx.fill();
 ctx.save();ctx.beginPath();ctx.moveTo(x+5,y+h-5);ctx.lineTo(x+5,archTop+3);ctx.quadraticCurveTo(x+w*.5,y+2,x+w-5,archTop+3);ctx.lineTo(x+w-5,y+h-5);ctx.closePath();ctx.clip();
 const glass=ctx.createLinearGradient(x,y,x+w,y+h);glass.addColorStop(0,'#263f50');glass.addColorStop(.48,'#526b72');glass.addColorStop(1,'#172b3a');ctx.fillStyle=glass;ctx.fillRect(x+4,y+3,w-8,h-6);
 ctx.globalAlpha=.42;ctx.fillStyle='#d9b16b';ctx.fillRect(x+7,y+20,w-14,h-25);ctx.globalAlpha=1;
 for(let pane=0;pane<3;pane++){ctx.fillStyle=colors[pane];ctx.globalAlpha=.62;ctx.fillRect(x+7+pane*(w-14)/3,y+18,(w-14)/3-2,h-24);ctx.globalAlpha=1;}
 ctx.strokeStyle='#b8a982';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+w*.5,y+9);ctx.lineTo(x+w*.5,y+h-4);ctx.moveTo(x+5,y+35);ctx.lineTo(x+w-5,y+35);ctx.stroke();
 ctx.strokeStyle='#d5d9d0';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+12,y+18);ctx.lineTo(x+22,y+28);ctx.lineTo(x+18,y+43);ctx.moveTo(x+w-14,y+15);ctx.lineTo(x+w-22,y+29);ctx.stroke();ctx.restore();
 ctx.strokeStyle='#7b8580';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x-2,y+h);ctx.lineTo(x-2,archTop);ctx.quadraticCurveTo(x+w*.5,y-10,x+w+2,archTop);ctx.lineTo(x+w+2,y+h);ctx.stroke();
 ctx.strokeStyle='#c0b79d';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+4,y+h-2);ctx.lineTo(x+4,archTop+2);ctx.quadraticCurveTo(x+w*.5,y+1,x+w-4,archTop+2);ctx.lineTo(x+w-4,y+h-2);ctx.stroke();
 ctx.fillStyle='#777d76';ctx.fillRect(x-5,y+h-3,w+10,6);ctx.fillStyle='#a8a38e';ctx.fillRect(x-7,y+h+2,w+14,3);
 const glow=ctx.createRadialGradient(x+w*.5,y+h*.55,2,x+w*.5,y+h*.55,w*.9);glow.addColorStop(0,'rgba(238,174,91,.16)');glow.addColorStop(1,'rgba(238,174,91,0)');ctx.fillStyle=glow;ctx.fillRect(x-w*.5,y-h*.1,w*2,h*1.6);
 ctx.restore();
}

function drawTreasureChests(b){
 for(const chest of (b.chests||[])){
  const cx=b.x+chest.x,fy=chest.floor===1?(b.floorYs[1]??GROUND):GROUND,cy=fy-26;
  ctx.save();ctx.translate(cx,cy);
  ctx.fillStyle='#38291f';ctx.fillRect(-19,3,38,23);ctx.fillStyle='#76532f';ctx.fillRect(-18,5,36,17);
  ctx.fillStyle='#b58b4b';ctx.fillRect(-19,3,38,4);ctx.fillRect(-16,11,32,3);ctx.fillRect(-3,4,6,18);
  ctx.strokeStyle='#d8b96b';ctx.lineWidth=1.5;ctx.strokeRect(-16,6,32,16);
  if(chest.opened){
   ctx.save();ctx.translate(-17,1);ctx.rotate(-.62);ctx.fillStyle='#4b3425';ctx.fillRect(0,-11,35,12);ctx.fillStyle='#bc965b';ctx.fillRect(0,-10,35,3);ctx.restore();
   ctx.fillStyle='#121a1d';ctx.fillRect(-15,8,30,14);ctx.fillStyle='#f1c76b';ctx.globalAlpha=.8;ctx.fillRect(-6,5,12,4);ctx.globalAlpha=1;
  }else{
   ctx.fillStyle='#5a3c29';ctx.fillRect(-18,-8,36,12);ctx.fillStyle='#987044';ctx.fillRect(-18,-8,36,4);ctx.fillStyle='#ddc27a';ctx.fillRect(-3,-2,6,8);ctx.fillStyle='#302621';ctx.fillRect(-1,0,2,4);
  }
  ctx.fillStyle='#c9b17b';ctx.fillRect(-21,23,42,3);ctx.restore();
 }
}

function drawBuildingDecor(b){
 const upper=b.floorYs[1],items=b.decor||[];
 items.forEach((kind,index)=>{
  const floor=upper!=null&&index%2===1?1:0,fy=floor===1?upper:GROUND;
  const lowerReference=upper??(b.top+26);
  const ceiling=floor===1?b.top+20:lowerReference+17;
  const cx=b.x+92+((index*137+42)%(Math.max(1,b.w-184)));
  const wallY=floor===1?b.top+55:lowerReference+43;
  ctx.save();
  if(kind==='wall_torch'){
   const tx=cx,ty=wallY+14;ctx.strokeStyle='#817960';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(tx-5,ty+8);ctx.lineTo(tx,ty);ctx.lineTo(tx+6,ty+8);ctx.stroke();
   ctx.fillStyle='#b68b51';ctx.fillRect(tx-5,ty+7,10,7);ctx.fillStyle='#e06a32';ctx.beginPath();ctx.moveTo(tx,ty-22);ctx.quadraticCurveTo(tx-12,ty-9,tx,ty+3);ctx.quadraticCurveTo(tx+11,ty-9,tx,ty-22);ctx.fill();ctx.fillStyle='#ffd07a';ctx.beginPath();ctx.moveTo(tx,ty-15);ctx.quadraticCurveTo(tx-5,ty-6,tx,ty+1);ctx.quadraticCurveTo(tx+5,ty-6,tx,ty-15);ctx.fill();
  }else if(kind==='stained_glass'){
   const sx=cx-24,sy=wallY-16;ctx.fillStyle='#151f27';ctx.beginPath();ctx.moveTo(sx,sy+58);ctx.lineTo(sx,sy+20);ctx.quadraticCurveTo(sx+24,sy-12,sx+48,sy+20);ctx.lineTo(sx+48,sy+58);ctx.closePath();ctx.fill();
   const panes=['#356c83','#8f4d50','#c19c57','#335d73'];for(let q=0;q<4;q++){ctx.fillStyle=panes[q];ctx.globalAlpha=.78;ctx.fillRect(sx+5+(q%2)*19,sy+25+Math.floor(q/2)*15,15,15);}ctx.globalAlpha=1;ctx.strokeStyle='#b7ac8e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,sy+1);ctx.lineTo(cx,sy+58);ctx.moveTo(sx+4,sy+40);ctx.lineTo(sx+44,sy+40);ctx.stroke();ctx.strokeRect(sx,sy+17,48,42);
  }else if(kind==='stone_column'){
   const px=cx-10,py=fy-111;ctx.fillStyle='#303a3c';ctx.fillRect(px,py,20,101);ctx.fillStyle='#77817b';ctx.fillRect(px-7,py-5,34,10);ctx.fillRect(px-8,fy-16,36,13);ctx.fillStyle='#56615e';for(let q=0;q<3;q++)ctx.fillRect(px+4+q*6,py+8,2,82);ctx.strokeStyle='#a4a18c';ctx.lineWidth=1;ctx.strokeRect(px-5,py+3,30,94);
  }else if(kind==='chandelier'){
   const lx=cx,ly=ceiling+35;ctx.strokeStyle='#a6a08f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(lx,ceiling);ctx.lineTo(lx,ly);ctx.stroke();ctx.strokeStyle='#8e754b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(lx-28,ly);ctx.lineTo(lx+28,ly);ctx.moveTo(lx-18,ly-5);ctx.lineTo(lx-18,ly+7);ctx.moveTo(lx+18,ly-5);ctx.lineTo(lx+18,ly+7);ctx.stroke();ctx.fillStyle='#d2b878';for(let q=-1;q<=1;q++){ctx.fillRect(lx+q*18-2,ly-10,4,11);ctx.fillStyle='#ffd47b';ctx.beginPath();ctx.arc(lx+q*18,ly-13,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d2b878';}
  }else if(kind==='candelabra'){
   const bx=cx,by=fy-9;ctx.fillStyle='#34393a';ctx.fillRect(bx-3,by-34,6,31);ctx.fillRect(bx-17,by-27,34,4);ctx.fillRect(bx-21,by-6,42,5);ctx.fillStyle='#b78e4c';ctx.fillRect(bx-2,by-39,4,8);ctx.fillRect(bx-18,by-33,4,8);ctx.fillRect(bx+14,by-33,4,8);ctx.fillStyle='#ffd174';for(const dx of [-16,0,16]){ctx.beginPath();ctx.arc(bx+dx,by-42,3,0,Math.PI*2);ctx.fill();}
  }else if(kind==='tapestry'){
   const tx=cx-25,ty=wallY;ctx.fillStyle='#5b2830';ctx.fillRect(tx,ty,50,76);ctx.strokeStyle='#c3a363';ctx.lineWidth=3;ctx.strokeRect(tx,ty,50,76);ctx.fillStyle='#9f7745';ctx.fillRect(cx-2,ty+7,4,62);ctx.beginPath();ctx.moveTo(cx,ty+13);ctx.lineTo(cx+14,ty+29);ctx.lineTo(cx,ty+48);ctx.lineTo(cx-14,ty+29);ctx.closePath();ctx.fill();ctx.fillStyle='#d4bd7d';ctx.beginPath();ctx.arc(cx,ty+31,5,0,Math.PI*2);ctx.fill();
  }else if(kind==='painting'){
   const px=cx-23,py=wallY+6;ctx.fillStyle='#a47c44';ctx.fillRect(px-4,py-4,54,45);ctx.fillStyle='#151e22';ctx.fillRect(px,py,46,37);ctx.fillStyle='#7c5141';ctx.beginPath();ctx.arc(cx,py+16,10,Math.PI,0);ctx.lineTo(cx+10,py+31);ctx.lineTo(cx-10,py+31);ctx.closePath();ctx.fill();ctx.fillStyle='#d0b575';ctx.fillRect(cx-2,py+7,4,20);ctx.strokeStyle='#d8bf82';ctx.lineWidth=2;ctx.strokeRect(px-2,py-2,50,41);
  }else if(kind==='iron_grille'){
   const gx=cx-27,gy=wallY+5;ctx.strokeStyle='#7c8987';ctx.lineWidth=3;ctx.strokeRect(gx,gy,54,65);for(let q=1;q<5;q++){ctx.beginPath();ctx.moveTo(gx+q*9,gy+2);ctx.lineTo(gx+q*9,gy+63);ctx.stroke();}for(let q=1;q<4;q++){ctx.beginPath();ctx.moveTo(gx+2,gy+q*16);ctx.lineTo(gx+52,gy+q*16);ctx.stroke();}ctx.strokeStyle='#c3a96e';ctx.lineWidth=1;ctx.strokeRect(gx+5,gy+5,44,55);
  }else if(kind==='gothic_arch'){
   const ax=cx-30,ay=fy-135;ctx.strokeStyle='#66716c';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(ax,fy-8);ctx.lineTo(ax,ay+42);ctx.quadraticCurveTo(cx,ay-20,ax+60,ay+42);ctx.lineTo(ax+60,fy-8);ctx.stroke();ctx.strokeStyle='#a3a18c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ax+8,fy-12);ctx.lineTo(ax+8,ay+44);ctx.quadraticCurveTo(cx,ay-4,ax+52,ay+44);ctx.lineTo(ax+52,fy-12);ctx.stroke();ctx.fillStyle='#242c31';ctx.fillRect(cx-11,ay+59,22,35);
  }
  ctx.restore();
 });
}



function drawBuilding(b){
 const x=b.x,w=b.w,top=b.top,upper=b.floorYs[1]??GROUND,ladderX=x+b.ladderOffset;if(x>W+180||x+w<-40)return;ctx.save();
 if(b.singleStorey){
  // Compact one-floor guardhouse with a sloped roof, bunk beds, lockers and a central door.
  ctx.fillStyle='#20292b';ctx.fillRect(x+12,top+24,w-24,GROUND-top-24);ctx.fillStyle='#56615c';ctx.fillRect(x+8,top+18,w-16,9);
  ctx.fillStyle='#343f3d';ctx.beginPath();ctx.moveTo(x-8,top+22);ctx.lineTo(x+105,top-38);ctx.lineTo(x+w-90,top-38);ctx.lineTo(x+w+8,top+22);ctx.closePath();ctx.fill();ctx.strokeStyle='#92958a';ctx.lineWidth=4;ctx.stroke();
  ctx.fillStyle='#11191c';ctx.fillRect(x+32,top+54,w-64,GROUND-top-65);
  for(let q=0;q<3;q++){const bx=x+58+q*185;ctx.fillStyle='#6a5946';ctx.fillRect(bx,GROUND-94,106,8);ctx.fillRect(bx+8,GROUND-86,7,25);ctx.fillRect(bx+91,GROUND-86,7,25);ctx.fillStyle='#8e9a91';ctx.fillRect(bx+8,GROUND-113,90,18);ctx.fillStyle='#b7b09a';ctx.fillRect(bx+12,GROUND-110,82,7);}
  ctx.fillStyle='#3f4a47';ctx.fillRect(x+18,top+72,40,94);ctx.fillStyle='#8b9589';ctx.strokeStyle='#a0a698';ctx.strokeRect(x+18,top+72,40,94);ctx.fillStyle='#9d7849';ctx.fillRect(x+27,top+85,22,8);ctx.fillRect(x+27,top+104,22,8);ctx.fillRect(x+27,top+123,22,8);
  ctx.fillStyle='#d0ad69';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText(b.archetypeName?.toUpperCase()||'FIELD POST',x+w*.5,top+15);
  // Place glazing first; the doorway pass below owns the clear opening and lintel.
  for (const [wx, variant] of [[x+92,1],[x+w-150,2]]) {
   if (!(b.doors || []).some(door => door.floor === 0 && Math.abs(door.x - (wx - x + 24)) < 72)) {
    drawInteriorWindow(wx,top+70,48,58,variant);
   }
  }
  for(const d of b.doors)drawBarracksDoor(x+d.x-(d.width??BUILDING_DOOR_WIDTH)*.5,GROUND,d.outer?'ENTRY':'ROOM',d.open,d);
  drawBuildingDecor(b);drawTreasureChests(b);
  ctx.restore();return;
 }
 // Open-front multi-level building with type-specific industrial or barracks interior:
 // Broken roofline, exposed two-level rooms, beams and stonework.
 const gothic=b.buildingType===3,crypt=b.buildingType===4;
 ctx.fillStyle=gothic?'#191d27':crypt?'#211f25':'#171f25';ctx.fillRect(x+20,top,w-40,GROUND-top);ctx.fillStyle=gothic?'#343847':crypt?'#40313a':'#39434a';ctx.fillRect(x,top+22,28,GROUND-top-22);ctx.fillRect(x+w-28,top+10,28,GROUND-top-10);
 ctx.fillStyle=gothic?'#69717a':crypt?'#74605c':'#59646a';ctx.fillRect(x+16,top+20,w-32,9);ctx.fillStyle=gothic?'#24283a':crypt?'#30242c':'#252f35';ctx.fillRect(x+30,top+30,w-60,GROUND-top-30);
 // Three distinct roof profiles.
 if(gothic){
  ctx.fillStyle='#303644';ctx.beginPath();ctx.moveTo(x-12,top+20);ctx.lineTo(x+110,top-34);ctx.lineTo(x+220,top-78);ctx.lineTo(x+335,top-34);ctx.lineTo(x+450,top-78);ctx.lineTo(x+w+12,top+20);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#7b8290';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+4,top+16);ctx.lineTo(x+220,top-72);ctx.lineTo(x+436,top+16);ctx.moveTo(x+430,top+16);ctx.lineTo(x+610,top-72);ctx.lineTo(x+w-4,top+16);ctx.stroke();
  ctx.fillStyle='#b7a27a';ctx.beginPath();ctx.arc(x+w*.5,top+9,18,Math.PI,0);ctx.fill();ctx.fillStyle='#293b50';ctx.beginPath();ctx.arc(x+w*.5,top+9,12,Math.PI,0);ctx.fill();ctx.strokeStyle='#d1bd8a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+w*.5,top-3);ctx.lineTo(x+w*.5,top+20);ctx.moveTo(x+w*.5-12,top+9);ctx.lineTo(x+w*.5+12,top+9);ctx.stroke();
 }else if(crypt){
  ctx.fillStyle='#45363b';ctx.fillRect(x-12,top-24,w+24,44);ctx.fillStyle='#78645c';ctx.fillRect(x-8,top-28,w+16,7);ctx.fillStyle='#2d252a';
  for(const tx of [x+90,x+w-158]){ctx.fillRect(tx,top-78,68,52);ctx.fillStyle='#6d5b55';ctx.beginPath();ctx.moveTo(tx-10,top-73);ctx.lineTo(tx+34,top-110);ctx.lineTo(tx+78,top-73);ctx.closePath();ctx.fill();ctx.fillStyle='#2d252a';}
  ctx.fillStyle='#9b744a';ctx.fillRect(x+w*.5-38,top-21,76,12);ctx.fillStyle='#d4b36c';ctx.fillRect(x+w*.5-3,top-42,6,21);ctx.fillStyle='#4b3336';ctx.fillRect(x+w*.5-15,top-18,30,13);
 }else if(b.variant===0){ctx.fillStyle='#3e4547';ctx.beginPath();ctx.moveTo(x-8,top+18);ctx.lineTo(x+w*.5,top-58);ctx.lineTo(x+w+8,top+18);ctx.closePath();ctx.fill();ctx.strokeStyle='#78817c';ctx.lineWidth=5;for(let q=0;q<7;q++){ctx.beginPath();ctx.moveTo(x+q*88,top+12);ctx.lineTo(x+80+q*88,top-35);ctx.stroke();}}
 else if(b.variant===1){ctx.fillStyle='#596366';ctx.fillRect(x-10,top-25,w+20,27);ctx.fillStyle='#89918b';ctx.fillRect(x-6,top-28,w+12,6);ctx.fillStyle='#343e42';ctx.fillRect(x+35,top-48,74,22);ctx.fillRect(x+w-120,top-44,85,18);}
 else{ctx.fillStyle='#303a40';ctx.beginPath();ctx.moveTo(x-12,top+15);ctx.lineTo(x+130,top-45);ctx.lineTo(x+270,top+15);ctx.lineTo(x+w+10,top-20);ctx.lineTo(x+w+10,top+24);ctx.closePath();ctx.fill();ctx.fillStyle='#77817d';ctx.fillRect(x+8,top+12,w-16,5);}
 ctx.fillStyle='#697278';ctx.fillRect(x+22,top+8,82,14);ctx.fillRect(x+w-132,top+11,108,12);ctx.fillStyle='#343e43';ctx.beginPath();ctx.moveTo(x+94,top+22);ctx.lineTo(x+160,top-18);ctx.lineTo(x+224,top+22);ctx.closePath();ctx.fill();ctx.fillRect(x+250,top+8,44,11);
 // Roof gargoyles are visible set pieces, placed at the roof edges.
 for (const gargoyle of (b.roofGargoyles || [])) {
  drawRoofGargoyle(ctx, x + gargoyle.x + gargoyle.w * 0.5, top + 18, 0.78);
 }
 // Upper-floor slab and lower lintel.
 ctx.fillStyle='#5a6262';ctx.fillRect(x+26,upper,w-52,12);ctx.fillStyle='#858b80';ctx.fillRect(x+32,upper,w-64,3);ctx.fillStyle='#293238';ctx.fillRect(x+30,upper+12,w-60,5);
 ctx.fillStyle='#424e52';for(let px=x+60;px<x+w-40;px+=92){ctx.fillRect(px,top+28,9,upper-top-28);ctx.fillRect(px,upper+18,9,GROUND-upper-18);}
 // Stairs rise from the ground floor to the upper gallery; the ladder is a second route.
 ctx.fillStyle='#737b76';const stairSteps=Math.max(1,Math.ceil((GROUND-upper)/16)),stairRise=(GROUND-upper)/stairSteps,stairRun=144/stairSteps;for(let i=0;i<stairSteps;i++){const sx=x+92+i*stairRun,sy=GROUND-10-(i+1)*stairRise;ctx.fillRect(sx,sy,stairRun+4,8);ctx.fillStyle=i%2?'#505c60':'#838a80';ctx.fillRect(sx,sy+7,stairRun+4,3);}
 // Room partitions: visible masonry separators, one exterior entry and separate doors inside each floor.
 for(const local of (b.lowerDividers||[])){const dx=x+local;ctx.fillStyle='#465257';ctx.fillRect(dx-5,upper+17,10,GROUND-upper-96);ctx.fillStyle='#87918a';ctx.fillRect(dx-7,upper+17,14,4);ctx.fillStyle='#333e42';ctx.fillRect(dx-7,GROUND-7,14,7);}
 for(const local of (b.upperDividers||[])){const dividerX=x+local;ctx.fillStyle='#465257';ctx.fillRect(dividerX-5,top+18,10,Math.max(18,upper-top-94));ctx.fillStyle='#87918a';ctx.fillRect(dividerX-7,top+18,14,4);}
 ctx.fillStyle='#b1b8a8';ctx.font='bold 8px Consolas';ctx.textAlign='center';for(const room of b.rooms){const base=room.floor===0?GROUND:upper;ctx.globalAlpha=.52;ctx.fillText('ROOM '+room.name,x+(room.x0+room.x1)*.5,base-91);ctx.globalAlpha=1;}
 // Interior furniture and amber lamps.
  for(const fy of [upper+20,GROUND-92]){ctx.fillStyle=b.buildingType===1?'#53636a':'#66533d';ctx.fillRect(x+72,fy+27,62,8);ctx.fillRect(x+78,fy+35,6,16);ctx.fillRect(x+122,fy+35,6,16);ctx.fillStyle='#a27b4d';ctx.fillRect(x+83,fy+7,31,19);ctx.fillStyle='#d3a35f';ctx.globalAlpha=.45;ctx.fillRect(x+94,fy+11,8,11);ctx.globalAlpha=1;}
 // Arched glazing is anchored inside each room bay. Door, stair and ladder
 // exclusion zones prevent panes from occupying openings or overlapping ironwork.
 let windowIndex=0;
 for(const anchor of getInteriorWindowAnchors(b)){
  const fy=anchor.floor===1?top+57:upper+27;
  const wx=x+anchor.center-29;
  drawInteriorWindow(wx,fy,58,72,windowIndex++ + b.buildingType*2);
  if(windowIndex%3===0){ctx.fillStyle='#555d5a';ctx.fillRect(wx-7,fy+70,72,4);ctx.fillStyle='#9b7549';ctx.fillRect(wx+25,fy+19,4,31);}
 }
 // Door geometry is the foreground architectural layer: windows cannot show
 // through it, and the opening remains visually distinct while closed or open.
 for (const door of (b.doors || [])) {
  const fy = door.floor === 0 ? GROUND : upper;
  drawBarracksDoor(x + door.x - (door.width ?? BUILDING_DOOR_WIDTH) * .5, fy,
    door.outer ? (door.x < 100 ? 'ENTRY' : 'EXIT') : 'ROOM', door.open, door);
 }
 // The ladder is a separate service route, in a bay deliberately clear of exits.
 ctx.strokeStyle='#a4aaa0';ctx.lineWidth=5;ctx.beginPath();
 ctx.moveTo(ladderX-10,GROUND-4);ctx.lineTo(ladderX-10,upper-4);
 ctx.moveTo(ladderX+10,GROUND-4);ctx.lineTo(ladderX+10,upper-4);ctx.stroke();
 ctx.lineWidth=2;for(let yy=upper+8;yy<GROUND-4;yy+=16){ctx.beginPath();ctx.moveTo(ladderX-10,yy);ctx.lineTo(ladderX+10,yy);ctx.stroke();}
 ctx.fillStyle='#737b76';ctx.fillRect(ladderX-16,upper-8,32,4);ctx.fillRect(ladderX-16,GROUND-5,32,4);
 ctx.fillStyle='#262f34';ctx.fillRect(x+2,GROUND-3,w-4,7);ctx.fillStyle='#777f7a';ctx.fillRect(x+4,GROUND-7,w-8,4);
 // A small placard marks the combat room.
 ctx.fillStyle='#b48c4b';ctx.fillRect(x+245,top+31,Math.min(168,w-270),18);ctx.fillStyle='#20282a';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText((b.archetypeName||'FORTIFIED BLOCK').toUpperCase(),x+245+Math.min(168,w-270)/2,top+44);
 drawBuildingDecor(b);drawTreasureChests(b);
 ctx.restore();
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawBarracksDoor( ...args ) { sync(); return drawBarracksDoor(...args); },
    drawTreasureChests( ...args ) { sync(); return drawTreasureChests(...args); },
    drawBuildingDecor( ...args ) { sync(); return drawBuildingDecor(...args); },
    drawBuilding( ...args ) { sync(); return drawBuilding(...args); } });
}

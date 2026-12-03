import { drawRoofGargoyle } from './building-roof-renderer.js';
import { BUILDING_DOOR_HEIGHT, BUILDING_DOOR_WIDTH } from './building-geometry.js';
import { getInteriorWindowAnchors } from './building-interior-layout.js';
import { getStairFlightTreads } from './stair-geometry.js';
export { getInteriorWindowAnchors } from './building-interior-layout.js';


export function getInteriorDecorBounds(building, floor = 0, ground = 590) {
 const floorYs = Array.isArray(building?.floorYs) && building.floorYs.length ? building.floorYs : [ground];
 const safeFloor = Math.max(0, Math.min(floorYs.length - 1, Number.isInteger(floor) ? floor : 0));
 const floorY = floorYs[safeFloor] ?? ground;
 const nextFloor = floorYs[safeFloor + 1];
 const ceilingY = nextFloor != null ? nextFloor + 17 : (Number(building?.top) || 0) + 20;
 const safeTop = ceilingY + 48;
 const safeBottom = floorY - 12;
 const height = Math.max(1, safeBottom - safeTop);
 const decorScaleY = Math.min(1, Math.max(.5, (height - 8) / 108));
 const tightFloorOffset = height < 100 ? 20 * decorScaleY : 0;
 return { floor: safeFloor, floorY, ceilingY, safeTop, safeBottom,
   height, clearance: 48, decorScaleY, decorBaseY: safeBottom - 4 - tightFloorOffset };
}

/** Draw the hidden archive's single masonry portal at its actual floor anchor.
 * Kept separate so the final foreground pass and the room interior share the
 * exact same world coordinates and cannot drift to the ground floor.
 */
export function drawSecretArchivePortal(ctx, building) {
 const room=building?.secretRoom;if(!ctx||!room||!Number.isFinite(room.top)||!Number.isFinite(room.bottom))return false;
 const portalX=building.x+(room.wallX??179),half=Math.max(18,Math.min(24,(room.portalWidth??46)*.5));
 const springY=room.top+43,apexY=room.top+16,bottomY=room.bottom-8;
 ctx.save();
 if(room.wallDestroyed){
  ctx.fillStyle='#07151a';ctx.beginPath();ctx.moveTo(portalX-half,bottomY);ctx.lineTo(portalX-half,springY);
  ctx.quadraticCurveTo(portalX-half,apexY,portalX,apexY);ctx.quadraticCurveTo(portalX+half,apexY,portalX+half,springY);
  ctx.lineTo(portalX+half,bottomY);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#84e8e8';ctx.lineWidth=2.6;ctx.shadowColor='#61dce7';ctx.shadowBlur=13;
  ctx.beginPath();ctx.moveTo(portalX-half-2,bottomY);ctx.lineTo(portalX-half-2,springY);
  ctx.quadraticCurveTo(portalX-half-2,apexY-3,portalX,apexY-3);
  ctx.quadraticCurveTo(portalX+half+2,apexY-3,portalX+half+2,springY);ctx.lineTo(portalX+half+2,bottomY);ctx.stroke();
  ctx.shadowBlur=0;ctx.fillStyle='rgba(112,229,235,.16)';ctx.fillRect(portalX-half+4,springY,half*2-8,Math.max(0,bottomY-springY));
  ctx.fillStyle='#b9f4e9';ctx.fillRect(portalX-2,apexY+6,4,3);
  ctx.fillStyle='#9b8b68';ctx.fillRect(portalX-half-4,bottomY-5,half*2+8,5);
  ctx.strokeStyle='#d5bd85';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(portalX-half-4,bottomY-5);ctx.lineTo(portalX+half+4,bottomY-5);ctx.stroke();
 }else{
  // A sealed stone seam and matching brass pins suggest the secret without
  // drawing an open doorway before the weak wall has actually collapsed.
  ctx.strokeStyle='#75664f';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(portalX-half+4,bottomY);ctx.lineTo(portalX-half+4,springY);
  ctx.quadraticCurveTo(portalX-half+4,apexY+5,portalX,apexY+5);
  ctx.quadraticCurveTo(portalX+half-4,apexY+5,portalX+half-4,springY);ctx.lineTo(portalX+half-4,bottomY);ctx.stroke();
  ctx.fillStyle='#9a8358';ctx.fillRect(portalX-2,apexY+13,4,2);
  ctx.fillStyle='#c2a36a';ctx.beginPath();ctx.arc(portalX-half+4,springY+7,1.5,0,Math.PI*2);ctx.arc(portalX+half-4,springY+7,1.5,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
 return { x:portalX, top:apexY, bottom:bottomY, width:half*2, open:!!room.wallDestroyed };
}

/** Keep a discovered archive entrance discoverable while the player is still inside its building. */
export function drawSecretArchiveEntryHint(ctx, building, player, width = 1280, height = 720) {
 const room = building?.secretRoom;
 if (!ctx || !room?.wallDestroyed || !player || !Number.isFinite(player.x) ||
     !Number.isFinite(building?.x) || !Number.isFinite(building?.w)) return false;
 const playerCenter = player.x + (Number(player.w) || 42) * .5;
 if (playerCenter < building.x || playerCenter > building.x + building.w) return false;
 const portalX = building.x + (room.wallX ?? 179);
 const outsideX = portalX < 0 || portalX > width;
 const outsideY = room.top < 0 || room.bottom > height;
 if (!outsideX && !outsideY) return false;
 const x = outsideX ? (portalX < 0 ? 18 : width - 18) : Math.max(34, Math.min(width - 34, portalX));
 const y = outsideY ? (room.top < 0 ? 76 : height - 58) : 104;
 ctx.save();
 ctx.globalAlpha = .94;
 ctx.fillStyle = 'rgba(7,19,25,.86)';
 ctx.fillRect(x - 43, y - 15, 86, 27);
 ctx.strokeStyle = '#79e5e5'; ctx.lineWidth = 1.4; ctx.strokeRect(x - 43, y - 15, 86, 27);
 ctx.fillStyle = '#c9ffff'; ctx.font = 'bold 9px Consolas'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText('СЕКРЕТНЫЙ АРХИВ', x, y - 1);
 ctx.strokeStyle = '#9cf4ed'; ctx.lineWidth = 2;
 ctx.beginPath();
 if (outsideX) {
  const dir = portalX < 0 ? -1 : 1;
  ctx.moveTo(x + dir * 30, y - 1); ctx.lineTo(x + dir * 38, y - 1);
  ctx.lineTo(x + dir * 34, y - 5); ctx.moveTo(x + dir * 38, y - 1); ctx.lineTo(x + dir * 34, y + 3);
 } else {
  const dir = room.top < 0 ? -1 : 1;
  ctx.moveTo(x, y + dir * 9); ctx.lineTo(x, y + dir * 14);
  ctx.moveTo(x, y + dir * 14); ctx.lineTo(x - 4, y + dir * 10);
  ctx.moveTo(x, y + dir * 14); ctx.lineTo(x + 4, y + dir * 10);
 }
 ctx.stroke(); ctx.restore();
 return { x, y, portalX, visible: true };
}

/** Foreground-only portal trim, drawn after the player so the opening remains legible. */
export function drawSecretArchivePortalFrame(ctx, building) {
 const room=building?.secretRoom;
 if(!ctx||!room?.wallDestroyed||!Number.isFinite(room.top)||!Number.isFinite(room.bottom))return false;
 const portalX=building.x+(room.wallX??179),half=Math.max(18,Math.min(24,(room.portalWidth??46)*.5));
 const springY=room.top+43,apexY=room.top+16,bottomY=room.bottom-8;
 ctx.save();
 // Do not fill the aperture here: the player and items remain visible inside
 // the secret room. Only the luminous jambs and arch are repainted in front.
 ctx.strokeStyle='#8bf4f0';ctx.lineWidth=3;ctx.shadowColor='#61dce7';ctx.shadowBlur=15;
 ctx.beginPath();ctx.moveTo(portalX-half-2,bottomY);ctx.lineTo(portalX-half-2,springY);
 ctx.quadraticCurveTo(portalX-half-2,apexY-3,portalX,apexY-3);
 ctx.quadraticCurveTo(portalX+half+2,apexY-3,portalX+half+2,springY);
 ctx.lineTo(portalX+half+2,bottomY);ctx.stroke();
 ctx.shadowBlur=0;ctx.strokeStyle='rgba(213,190,135,.95)';ctx.lineWidth=1.2;
 ctx.beginPath();ctx.moveTo(portalX-half-5,bottomY-4);ctx.lineTo(portalX-half-5,springY+2);
 ctx.moveTo(portalX+half+5,bottomY-4);ctx.lineTo(portalX+half+5,springY+2);ctx.stroke();
 ctx.fillStyle='#b9f4e9';ctx.fillRect(portalX-2,apexY+6,4,3);
 ctx.restore();
 return { x:portalX, top:apexY, bottom:bottomY, width:half*2, open:true };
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
  const cx=b.x+chest.x,fy=b.floorYs?.[chest.floor]??(chest.floor===1?b.floorYs[1]:GROUND),cy=fy-26;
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
 const upper=b.floorYs[1],items=b.decor||[],floorYs=b.floorYs||[GROUND,upper];
 const placements = Array.isArray(b.interiorLayout?.decor)
  ? b.interiorLayout.decor
  : items.map((kind,index)=>({kind,index,floor:upper!=null&&index%2===1?1:0,center:92+((index*137+42)%(Math.max(1,b.w-184)))}));
 placements.forEach(({kind,index,floor,center})=>{
  if(!Number.isInteger(floor)||floor<0||floor>=floorYs.length||!Number.isFinite(center))return;
  const fy=floorYs[floor]??GROUND;
  const nextFloor=floorYs[floor+1];
  const lowerReference=nextFloor??(b.top+26);
  const vertical=getInteriorDecorBounds(b,floor,GROUND);
  const ceiling=vertical.ceilingY;
  const safeTop=vertical.safeTop;
  const cx=b.x+center;
  const wallY=Math.max(nextFloor!=null?nextFloor+68:b.top+80,safeTop+30);
  ctx.save();
  // Hard ceiling clearance: every decorative primitive is clipped below an
  // interior safety margin, so no prop can touch or protrude through the roof.
  ctx.beginPath();ctx.rect(b.x+10,safeTop,b.w-20,vertical.height);ctx.clip();
  if (vertical.decorScaleY < .999) {
   ctx.translate(cx,vertical.decorBaseY);ctx.scale(1,vertical.decorScaleY);ctx.translate(-cx,-fy);
  } else {
   // Even on taller rooms, pin the decorative baseline just above the floor slab.
   ctx.translate(0,vertical.decorBaseY-fy);
  }
  // Local interior lighting: small warm pools instead of a flat, uniformly lit room.
  if(['wall_torch','chandelier','candelabra','signal_lamp'].includes(kind)){
   const lightX=cx, lightY=kind==='candelabra'?fy-44:wallY+8;
   const radius=kind==='chandelier'?142:kind==='signal_lamp'?104:118;
   const light=ctx.createRadialGradient(lightX,lightY,2,lightX,lightY,radius);
   light.addColorStop(0,kind==='signal_lamp'?'rgba(100,220,222,.22)':'rgba(255,181,91,.24)');
   light.addColorStop(.42,kind==='signal_lamp'?'rgba(65,172,180,.08)':'rgba(221,139,65,.09)');
   light.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=light;ctx.fillRect(lightX-radius,lightY-radius,radius*2,radius*2);
  }
  if(kind==='wall_torch'){
   const tx=cx,ty=wallY+14;ctx.strokeStyle='#817960';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(tx-5,ty+8);ctx.lineTo(tx,ty);ctx.lineTo(tx+6,ty+8);ctx.stroke();
   ctx.fillStyle='#b68b51';ctx.fillRect(tx-5,ty+7,10,7);ctx.fillStyle='#e06a32';ctx.beginPath();ctx.moveTo(tx,ty-22);ctx.quadraticCurveTo(tx-12,ty-9,tx,ty+3);ctx.quadraticCurveTo(tx+11,ty-9,tx,ty-22);ctx.fill();ctx.fillStyle='#ffd07a';ctx.beginPath();ctx.moveTo(tx,ty-15);ctx.quadraticCurveTo(tx-5,ty-6,tx,ty+1);ctx.quadraticCurveTo(tx+5,ty-6,tx,ty-15);ctx.fill();
  }else if(kind==='stained_glass'){
   const sx=cx-24,sy=Math.max(wallY-16,safeTop+7);ctx.fillStyle='#151f27';ctx.beginPath();ctx.moveTo(sx,sy+58);ctx.lineTo(sx,sy+20);ctx.quadraticCurveTo(sx+24,sy-12,sx+48,sy+20);ctx.lineTo(sx+48,sy+58);ctx.closePath();ctx.fill();
   const panes=['#356c83','#8f4d50','#c19c57','#335d73'];for(let q=0;q<4;q++){ctx.fillStyle=panes[q];ctx.globalAlpha=.78;ctx.fillRect(sx+5+(q%2)*19,sy+25+Math.floor(q/2)*15,15,15);}ctx.globalAlpha=1;ctx.strokeStyle='#b7ac8e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,sy+1);ctx.lineTo(cx,sy+58);ctx.moveTo(sx+4,sy+40);ctx.lineTo(sx+44,sy+40);ctx.stroke();ctx.strokeRect(sx,sy+17,48,42);
  }else if(kind==='stone_column'){
   const px=cx-10,py=Math.max(fy-111,safeTop+8);ctx.fillStyle='#303a3c';ctx.fillRect(px,py,20,101);ctx.fillStyle='#77817b';ctx.fillRect(px-7,py-5,34,10);ctx.fillRect(px-8,fy-16,36,13);ctx.fillStyle='#56615e';for(let q=0;q<3;q++)ctx.fillRect(px+4+q*6,py+8,2,82);ctx.strokeStyle='#a4a18c';ctx.lineWidth=1;ctx.strokeRect(px-5,py+3,30,94);
  }else if(kind==='chandelier'){
   const lx=cx,ly=Math.max(ceiling+58,safeTop+50);ctx.strokeStyle='#a6a08f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(lx,safeTop+4);ctx.lineTo(lx,ly);ctx.stroke();ctx.strokeStyle='#8e754b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(lx-28,ly);ctx.lineTo(lx+28,ly);ctx.moveTo(lx-18,ly-5);ctx.lineTo(lx-18,ly+7);ctx.moveTo(lx+18,ly-5);ctx.lineTo(lx+18,ly+7);ctx.stroke();ctx.fillStyle='#d2b878';for(let q=-1;q<=1;q++){ctx.fillRect(lx+q*18-2,ly-10,4,11);ctx.fillStyle='#ffd47b';ctx.beginPath();ctx.arc(lx+q*18,ly-13,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d2b878';}
  }else if(kind==='candelabra'){
   const bx=cx,by=fy-9;ctx.fillStyle='#34393a';ctx.fillRect(bx-3,by-34,6,31);ctx.fillRect(bx-17,by-27,34,4);ctx.fillRect(bx-21,by-6,42,5);ctx.fillStyle='#b78e4c';ctx.fillRect(bx-2,by-39,4,8);ctx.fillRect(bx-18,by-33,4,8);ctx.fillRect(bx+14,by-33,4,8);ctx.fillStyle='#ffd174';for(const dx of [-16,0,16]){ctx.beginPath();ctx.arc(bx+dx,by-42,3,0,Math.PI*2);ctx.fill();}
  }else if(kind==='tapestry'){
   const tx=cx-25,ty=wallY;ctx.fillStyle='#5b2830';ctx.fillRect(tx,ty,50,76);ctx.strokeStyle='#c3a363';ctx.lineWidth=3;ctx.strokeRect(tx,ty,50,76);ctx.fillStyle='#9f7745';ctx.fillRect(cx-2,ty+7,4,62);ctx.beginPath();ctx.moveTo(cx,ty+13);ctx.lineTo(cx+14,ty+29);ctx.lineTo(cx,ty+48);ctx.lineTo(cx-14,ty+29);ctx.closePath();ctx.fill();ctx.fillStyle='#d4bd7d';ctx.beginPath();ctx.arc(cx,ty+31,5,0,Math.PI*2);ctx.fill();
  }else if(kind==='painting'){
   const px=cx-23,py=wallY+6;ctx.fillStyle='#a47c44';ctx.fillRect(px-4,py-4,54,45);ctx.fillStyle='#151e22';ctx.fillRect(px,py,46,37);ctx.fillStyle='#7c5141';ctx.beginPath();ctx.arc(cx,py+16,10,Math.PI,0);ctx.lineTo(cx+10,py+31);ctx.lineTo(cx-10,py+31);ctx.closePath();ctx.fill();ctx.fillStyle='#d0b575';ctx.fillRect(cx-2,py+7,4,20);ctx.strokeStyle='#d8bf82';ctx.lineWidth=2;ctx.strokeRect(px-2,py-2,50,41);
  }else if(kind==='iron_grille'){
   const gx=cx-27,gy=wallY+5;ctx.strokeStyle='#7c8987';ctx.lineWidth=3;ctx.strokeRect(gx,gy,54,65);for(let q=1;q<5;q++){ctx.beginPath();ctx.moveTo(gx+q*9,gy+2);ctx.lineTo(gx+q*9,gy+63);ctx.stroke();}for(let q=1;q<4;q++){ctx.beginPath();ctx.moveTo(gx+2,gy+q*16);ctx.lineTo(gx+52,gy+q*16);ctx.stroke();}ctx.strokeStyle='#c3a96e';ctx.lineWidth=1;ctx.strokeRect(gx+5,gy+5,44,55);
  }else if(kind==='gothic_arch'){
   const ax=cx-30,ay=Math.max(fy-135,safeTop+48);ctx.strokeStyle='#66716c';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(ax,fy-8);ctx.lineTo(ax,ay+42);ctx.quadraticCurveTo(cx,ay-20,ax+60,ay+42);ctx.lineTo(ax+60,fy-8);ctx.stroke();ctx.strokeStyle='#a3a18c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ax+8,fy-12);ctx.lineTo(ax+8,ay+44);ctx.quadraticCurveTo(cx,ay-4,ax+52,ay+44);ctx.lineTo(ax+52,fy-12);ctx.stroke();ctx.fillStyle='#242c31';ctx.fillRect(cx-11,ay+59,22,35);
  }else if(kind==='signal_lamp'){
   const lx=cx,ly=wallY+22;ctx.fillStyle='#1b292d';ctx.fillRect(lx-10,ly-14,20,28);ctx.fillStyle='#677b79';ctx.fillRect(lx-7,ly-10,14,20);ctx.fillStyle='#f0b95f';ctx.shadowColor='#f0b95f';ctx.shadowBlur=10;ctx.beginPath();ctx.arc(lx,ly,5+Math.sin(gameClock*5+index)*1.2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#9ba99c';ctx.lineWidth=2;ctx.strokeRect(lx-10,ly-14,20,28);
  }else if(kind==='radar_console'){
   const bx=cx-40,by=Math.max(fy-70,safeTop+8);ctx.fillStyle='#26383e';ctx.fillRect(bx,by,80,62);ctx.fillStyle='#71817a';ctx.fillRect(bx+4,by+4,72,8);ctx.fillStyle='#0c1c22';ctx.fillRect(bx+8,by+16,64,34);ctx.strokeStyle='#79d5c9';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,by+33,14,0,Math.PI*2);ctx.moveTo(cx-12,by+33);ctx.lineTo(cx+12,by+33);ctx.moveTo(cx,by+21);ctx.lineTo(cx,by+45);ctx.stroke();ctx.strokeStyle='#d9b56d';ctx.beginPath();ctx.moveTo(cx,by+33);ctx.lineTo(cx+10*Math.cos(gameClock*.8+index),by+33+10*Math.sin(gameClock*.8+index));ctx.stroke();ctx.fillStyle='#bd995b';ctx.fillRect(bx+7,by+54,66,5);
  }else if(kind==='field_radio'){
   ctx.save();ctx.translate(cx,0);ctx.scale(.45,.45);ctx.translate(-cx,0);
   const bx=cx-31,by=Math.max(fy-76,safeTop+8);
   // Portable field transceiver: ribbed alloy case, tuning window, speaker grille,
   // bakelite knobs, numbered scale and a rigid telescopic aerial.
   ctx.fillStyle='#141d20';ctx.fillRect(bx-3,by+7,68,56);
   ctx.fillStyle='#4b5550';ctx.fillRect(bx,by+4,62,54);
   ctx.fillStyle='#899084';ctx.fillRect(bx+3,by+7,56,4);
   ctx.fillStyle='#182328';ctx.fillRect(bx+7,by+15,27,19);
   ctx.strokeStyle='#c5aa70';ctx.lineWidth=1.2;ctx.strokeRect(bx+7,by+15,27,19);
   ctx.fillStyle='#91b8a7';ctx.fillRect(bx+10,by+18,21,3);ctx.fillStyle='#e2c47a';ctx.fillRect(bx+10,by+25,14,2);
   ctx.fillStyle='#202a2d';ctx.fillRect(bx+38,by+15,17,28);
   ctx.strokeStyle='#99a49a';ctx.lineWidth=1;for(let q=0;q<5;q++){ctx.beginPath();ctx.moveTo(bx+41+q*3,by+18);ctx.lineTo(bx+41+q*3,by+39);ctx.stroke();}
   for(const [knobX,knobY] of [[bx+13,by+43],[bx+31,by+43],[bx+50,by+48]]){ctx.fillStyle='#171d1c';ctx.beginPath();ctx.arc(knobX,knobY,4.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d2b579';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#d9c18a';ctx.fillRect(knobX-1,knobY-3,2,3);}
   ctx.strokeStyle='#b9b6a0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(bx+53,by+6);ctx.lineTo(bx+60,by-36);ctx.stroke();
   ctx.fillStyle='#e4b85e';ctx.shadowColor='#e4b85e';ctx.shadowBlur=6;ctx.beginPath();ctx.arc(bx+9,by+11,2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
   ctx.fillStyle='#b7a16d';ctx.font='bold 5px Consolas';ctx.textAlign='center';ctx.fillText('FIELD RADIO',cx,by+66);
   ctx.strokeStyle='#a69b79';ctx.lineWidth=1.5;ctx.strokeRect(bx,by+4,62,54);ctx.restore();
  }else if(kind==='steel_cabinet'){
   const bx=cx-22,by=Math.max(fy-103,safeTop+8);ctx.fillStyle='#1f2d32';ctx.fillRect(bx,by,44,96);ctx.fillStyle='#58686b';ctx.fillRect(bx+4,by+4,36,86);ctx.fillStyle='#35464b';ctx.fillRect(bx+9,by+12,26,24);ctx.fillRect(bx+9,by+45,26,34);ctx.fillStyle='#c1a46b';ctx.fillRect(bx+34,by+43,3,10);ctx.strokeStyle='#9ca79c';ctx.lineWidth=1.5;ctx.strokeRect(bx,by,44,96);
  }else if(kind==='gothic_organ'){
   const ox=cx-34,oy=Math.max(wallY-10,safeTop+38);ctx.fillStyle='#261d25';ctx.fillRect(ox,oy+20,68,46);ctx.fillStyle='#8a653f';ctx.fillRect(ox-4,oy+15,76,8);ctx.fillStyle='#41313a';for(let q=0;q<7;q++){const ph=12+q%3*10;ctx.fillRect(ox+5+q*9,oy-ph,6,ph+19);ctx.fillStyle='#b99b6a';ctx.fillRect(ox+7+q*9,oy-ph,2.5,7);ctx.fillStyle='#41313a';}ctx.fillStyle='#c4a66e';for(let q=0;q<5;q++)ctx.fillRect(ox+9+q*11,oy+31,6,3);ctx.strokeStyle='#bda174';ctx.lineWidth=2;ctx.strokeRect(ox-4,oy+15,76,51);
  }else if(kind==='strasser_portrait'){
   // Painted likeness of General Wilhelm Strasse / Deathshead from The New Order:
   // bald, deeply lined and scarred face, dark green-black general's tunic,
   // red collar piping, leather cross-straps and cold industrial portrait lighting.
   const px=cx-34,py=Math.max(wallY-88,safeTop+14);
   // The Strasse portrait is a smaller wall plaque, centred below the roofline.
   ctx.save();ctx.translate(cx,py);ctx.scale(.58,.58);ctx.translate(-cx,-py);
   ctx.fillStyle='#2c2024';ctx.fillRect(px-7,py-7,82,100);
   ctx.fillStyle='#9a7449';ctx.fillRect(px-3,py-3,74,92);
   ctx.strokeStyle='#e0c18a';ctx.lineWidth=3;ctx.strokeRect(px-3,py-3,74,92);
   ctx.fillStyle='#101b20';ctx.fillRect(px+3,py+3,62,80);
   const backdrop=ctx.createLinearGradient(px,py,px+60,py+82);backdrop.addColorStop(0,'#33444a');backdrop.addColorStop(.58,'#17262d');backdrop.addColorStop(1,'#090f14');ctx.fillStyle=backdrop;ctx.fillRect(px+5,py+5,58,76);
   // Shoulders and high-collared officer tunic.
   ctx.fillStyle='#182b28';ctx.beginPath();ctx.moveTo(px+8,py+78);ctx.lineTo(px+12,py+56);ctx.lineTo(px+25,py+48);ctx.lineTo(px+48,py+48);ctx.lineTo(px+61,py+59);ctx.lineTo(px+62,py+80);ctx.closePath();ctx.fill();
   ctx.fillStyle='#40534a';ctx.beginPath();ctx.moveTo(px+16,py+61);ctx.lineTo(px+26,py+48);ctx.lineTo(px+48,py+48);ctx.lineTo(px+58,py+64);ctx.lineTo(px+54,py+80);ctx.lineTo(px+19,py+80);ctx.closePath();ctx.fill();
   ctx.fillStyle='#9b463e';ctx.fillRect(px+19,py+52,8,3);ctx.fillRect(px+47,py+52,8,3);
   // Leather shoulder and chest straps.
   ctx.strokeStyle='#6a4932';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(px+14,py+55);ctx.lineTo(px+48,py+80);ctx.moveTo(px+58,py+55);ctx.lineTo(px+28,py+80);ctx.stroke();
   ctx.strokeStyle='#b08a56';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(px+14,py+55);ctx.lineTo(px+48,py+80);ctx.moveTo(px+58,py+55);ctx.lineTo(px+28,py+80);ctx.stroke();
   // Neck, broad jaw and gaunt, bald head.
   ctx.fillStyle='#8e7768';ctx.fillRect(px+30,py+42,15,13);
   ctx.fillStyle='#c0a18a';ctx.beginPath();ctx.moveTo(px+17,py+15);ctx.quadraticCurveTo(px+18,py+2,px+37,py+1);ctx.quadraticCurveTo(px+58,py+2,px+57,py+23);ctx.lineTo(px+53,py+43);ctx.lineTo(px+43,py+52);ctx.lineTo(px+26,py+48);ctx.lineTo(px+18,py+35);ctx.closePath();ctx.fill();
   ctx.fillStyle='#d2b49a';ctx.beginPath();ctx.ellipse(px+38,py+9,17,8,-.08,Math.PI,Math.PI*2);ctx.fill();
   // Deep eye sockets, severe gaze and heavy brow.
   ctx.fillStyle='#78645c';ctx.beginPath();ctx.moveTo(px+20,py+22);ctx.lineTo(px+34,py+18);ctx.lineTo(px+34,py+24);ctx.lineTo(px+21,py+27);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(px+40,py+18);ctx.lineTo(px+55,py+21);ctx.lineTo(px+53,py+27);ctx.lineTo(px+40,py+24);ctx.closePath();ctx.fill();
   ctx.fillStyle='#171d20';ctx.fillRect(px+23,py+25,9,3);ctx.fillRect(px+42,py+25,9,3);ctx.fillStyle='#d7c5a1';ctx.fillRect(px+26,py+25,3,2);ctx.fillRect(px+45,py+25,3,2);
   // Signature scar across the cheek and lines around the mouth.
   ctx.strokeStyle='#874e49';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+18,py+31);ctx.lineTo(px+26,py+35);ctx.lineTo(px+22,py+42);ctx.moveTo(px+46,py+34);ctx.lineTo(px+53,py+31);ctx.stroke();
   ctx.strokeStyle='#795b51';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px+31,py+38);ctx.lineTo(px+43,py+38);ctx.moveTo(px+32,py+42);ctx.lineTo(px+43,py+42);ctx.stroke();
   ctx.fillStyle='#3d2425';ctx.fillRect(px+31,py+45,14,3);ctx.fillStyle='#ddc4a7';ctx.fillRect(px+33,py+45,10,1);
   // General's collar tabs, medal bar and a small nameplate.
   ctx.fillStyle='#a84b3f';ctx.fillRect(px+20,py+55,10,6);ctx.fillRect(px+48,py+55,10,6);ctx.fillStyle='#d5bb7c';ctx.fillRect(px+23,py+56,4,2);ctx.fillRect(px+51,py+56,4,2);
   ctx.fillStyle='#bca36e';ctx.fillRect(px+33,py+67,12,5);ctx.fillStyle='#dfd2a4';ctx.fillRect(px+36,py+68,5,3);
   ctx.fillStyle='#151d20';ctx.fillRect(px+10,py+85,52,7);ctx.fillStyle='#d4bd88';ctx.font='bold 5px Consolas';ctx.textAlign='center';ctx.fillText('GENERAL W. STRASSE',px+36,py+90);
   ctx.restore();
  }else if(kind==='black_sun_reliquary'){
   // A narrow wall reliquary: obsidian plinth, bronze cage and a suspended rune shard.
   // Its silhouette deliberately fits the 36px interior-layout reservation.
   const by=Math.max(fy-78,safeTop+36);
   const glow=ctx.createRadialGradient(cx,by+19,2,cx,by+19,37);
   glow.addColorStop(0,'rgba(100,220,232,.3)');glow.addColorStop(.55,'rgba(75,115,155,.13)');glow.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=glow;ctx.fillRect(cx-38,by-22,76,108);
   ctx.fillStyle='#12191e';ctx.beginPath();ctx.moveTo(cx-16,by+74);ctx.lineTo(cx-11,by+49);ctx.lineTo(cx+11,by+49);ctx.lineTo(cx+16,by+74);ctx.closePath();ctx.fill();
   ctx.fillStyle='#485052';ctx.fillRect(cx-20,by+73,40,6);ctx.fillStyle='#b69a62';ctx.fillRect(cx-15,by+69,30,2);
   ctx.fillStyle='#26353b';ctx.fillRect(cx-12,by+25,24,22);ctx.strokeStyle='#b89a5c';ctx.lineWidth=1.5;ctx.strokeRect(cx-12,by+25,24,22);
   ctx.strokeStyle='#967d4d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-10,by+26);ctx.lineTo(cx-8,by-12);ctx.lineTo(cx,by-23);ctx.lineTo(cx+8,by-12);ctx.lineTo(cx+10,by+26);ctx.stroke();
   ctx.fillStyle='#15252d';ctx.beginPath();ctx.moveTo(cx,by-25);ctx.lineTo(cx+8,by-6);ctx.lineTo(cx+4,by+17);ctx.lineTo(cx,by+21);ctx.lineTo(cx-4,by+17);ctx.lineTo(cx-8,by-6);ctx.closePath();ctx.fill();
   ctx.fillStyle='#7fe3e6';ctx.shadowColor='#69d9e8';ctx.shadowBlur=10;ctx.beginPath();ctx.moveTo(cx,by-20);ctx.lineTo(cx+4,by-5);ctx.lineTo(cx,by+12);ctx.lineTo(cx-4,by-5);ctx.closePath();ctx.fill();ctx.shadowBlur=0;
   ctx.strokeStyle='#d3b66f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx-17,by+39);ctx.lineTo(cx+17,by+39);ctx.moveTo(cx-13,by+51);ctx.lineTo(cx+13,by+51);ctx.stroke();
   ctx.fillStyle='#d5bc78';for(const dx of [-16,16]){ctx.beginPath();ctx.arc(cx+dx,by+72,1.8,0,Math.PI*2);ctx.fill();}
  }else if(kind==='ornate_mirror'){
   const mx=cx-24,my=Math.max(wallY-79,safeTop+24);ctx.fillStyle='#33252b';ctx.beginPath();ctx.moveTo(mx,my+76);ctx.lineTo(mx,my+21);ctx.quadraticCurveTo(mx+24,my-15,mx+48,my+21);ctx.lineTo(mx+48,my+76);ctx.closePath();ctx.fill();ctx.strokeStyle='#c0a36a';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#e1ca8f';ctx.lineWidth=1.5;ctx.strokeRect(mx+7,my+25,34,45);ctx.fillStyle='rgba(143,190,194,.34)';ctx.fillRect(mx+9,my+27,30,40);ctx.strokeStyle='#b9a16d';ctx.lineWidth=2;for(const yy of [my+8,my+77]){ctx.beginPath();ctx.arc(mx+24,yy,9,0,Math.PI*2);ctx.stroke();}ctx.fillStyle='#e0c38a';ctx.beginPath();ctx.arc(mx+24,my+3,4,0,Math.PI*2);ctx.fill();
  }else if(kind==='cable_tray'){
   const bx=cx-42,by=wallY+9;ctx.fillStyle='#26353a';ctx.fillRect(bx,by,84,12);ctx.fillStyle='#89958d';ctx.fillRect(bx,by,84,3);ctx.strokeStyle='#b58c54';ctx.lineWidth=2;for(let q=0;q<5;q++){ctx.beginPath();ctx.moveTo(bx+8+q*17,by+3);ctx.lineTo(bx+8+q*17,by+12);ctx.stroke();}
  }
  ctx.restore();
 });
}




function drawSecretArchiveRoom(building){
 const room=building?.secretRoom;if(!room)return;
 const x=building.x+(room.left??28),right=building.x+(room.right??174),top=room.top,bottom=room.bottom;
 const w=right-x,h=bottom-top;if(!(w>0&&h>0))return;
 ctx.save();
 // A sealed basalt reliquary, visually unlike the ordinary barracks floors.
 ctx.fillStyle='#0a1118';ctx.fillRect(x,top,w,h);
 ctx.fillStyle='#17252b';ctx.fillRect(x+3,top+3,w-6,h-6);
 ctx.fillStyle='#283c40';ctx.fillRect(x+5,top+7,w-10,4);ctx.fillRect(x+5,bottom-12,w-10,5);
 ctx.strokeStyle='#a9824c';ctx.lineWidth=1.5;ctx.strokeRect(x+7,top+10,w-14,h-22);
 // Recessed shelves with sealed canisters and copper filing tubes.
 for(const sx of [x+13,x+w-24]){
  ctx.fillStyle='#10191d';ctx.fillRect(sx,top+24,12,65);
  ctx.fillStyle='#6b604b';ctx.fillRect(sx-2,top+25,16,3);ctx.fillRect(sx-2,top+53,16,3);ctx.fillRect(sx-2,top+84,16,3);
  for(let n=0;n<3;n++){
   const sy=top+31+n*18;ctx.fillStyle=n%2?'#8a7049':'#526a68';ctx.fillRect(sx+2,sy,8,14);
   ctx.fillStyle='#c2a36a';ctx.fillRect(sx+3,sy+2,6,2);ctx.fillStyle='#172226';ctx.fillRect(sx+4,sy+6,4,5);
  }
 }
 // Central sealed-document lectern and pale cyan illumination.
 const cx=x+w*.5,cy=bottom-36;
 ctx.fillStyle='rgba(68,204,217,.16)';ctx.beginPath();ctx.ellipse(cx,cy-2,31,16,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#11191d';ctx.fillRect(cx-20,cy-17,40,17);
 ctx.fillStyle='#38494b';ctx.fillRect(cx-24,cy-21,48,5);ctx.fillStyle='#9a8358';ctx.fillRect(cx-17,cy-25,34,4);
 ctx.fillStyle='#d5d9c7';ctx.fillRect(cx-8,cy-33,16,10);ctx.fillStyle='#8c3834';ctx.fillRect(cx-7,cy-30,14,3);
 ctx.fillStyle='#89eaf0';ctx.shadowColor='#69dfea';ctx.shadowBlur=10;ctx.fillRect(cx-2,cy-38,4,5);ctx.shadowBlur=0;
 // Abstract eight-ray celestial compass: no political or historical insignia.
 ctx.save();ctx.translate(cx,top+47);ctx.strokeStyle='#c79d58';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.stroke();
 for(let k=0;k<8;k++){const a=k*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*7,Math.sin(a)*7);ctx.lineTo(Math.cos(a)*16,Math.sin(a)*16);ctx.stroke();}
 ctx.fillStyle='#79e0e6';ctx.beginPath();ctx.arc(0,0,3.2,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.fillStyle='#cbb27a';ctx.font='bold 6px Consolas';ctx.textAlign='center';ctx.fillText('ARCHIVUM NOCTIS',cx,bottom-14);
 ctx.fillStyle='rgba(114,222,229,.48)';ctx.fillRect(x+26,top+13,7,2);ctx.fillRect(right-34,top+13,7,2);
 // The same portal geometry is drawn again by the foreground pass after doors/decor.
 drawSecretArchivePortal(ctx,building);
 ctx.restore();
}

function drawBuildingUncached(b){
 const x=b.x,w=b.w,top=b.top,upper=b.floorYs[1]??GROUND,ladderX=x+b.ladderOffset;if(x>W+180||x+w<-40)return;ctx.save();
 if(b.singleStorey){
  if(b.buildingType===8){
   // Tesla Laboratory: armoured test station with roof coils, insulated glass and capacitor banks.
   ctx.fillStyle='#101d24';ctx.fillRect(x+8,top+35,w-16,GROUND-top-35);
   ctx.fillStyle='#303f45';ctx.beginPath();ctx.moveTo(x-12,top+47);ctx.lineTo(x+34,top+12);ctx.lineTo(x+w-34,top+12);ctx.lineTo(x+w+12,top+47);ctx.lineTo(x+w+8,GROUND-5);ctx.lineTo(x-8,GROUND-5);ctx.closePath();ctx.fill();
   ctx.fillStyle='#84918b';ctx.fillRect(x+28,top+26,w-56,7);ctx.fillStyle='#172a32';ctx.fillRect(x+38,top+39,w-76,GROUND-top-48);
   // Insulated roof rails and blue-white power conduit.
   ctx.strokeStyle='#a8b4a9';ctx.lineWidth=4;for(let q=0;q<8;q++){const rx=x+70+q*112;ctx.beginPath();ctx.moveTo(rx,top+38);ctx.lineTo(rx,GROUND-10);ctx.stroke();}
   ctx.strokeStyle='#4ab8c2';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+52,top+52);ctx.lineTo(x+52,GROUND-34);ctx.lineTo(x+w-52,GROUND-34);ctx.lineTo(x+w-52,top+52);ctx.stroke();
   // Three roof-mounted Tesla coils make the laboratory recognisable from a distance.
   for(const [cx,scale] of [[x+170,.78],[x+470,1],[x+770,.78]]){
    ctx.save();ctx.translate(cx,top+12);ctx.scale(scale,scale);
    ctx.fillStyle='#121e24';ctx.fillRect(-28,-8,56,15);ctx.fillStyle='#788a88';ctx.fillRect(-18,-52,36,45);
    ctx.strokeStyle='#c69a58';ctx.lineWidth=5;for(let q=0;q<4;q++){ctx.beginPath();ctx.ellipse(0,-42+q*9,24-q*2,7-q*.5,0,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle='#5de5e2';ctx.shadowColor='#43e2ee';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(0,-61,8,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    ctx.strokeStyle='rgba(112,232,238,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-2,-65);ctx.lineTo(-15,-81);ctx.lineTo(-7,-92);ctx.moveTo(3,-64);ctx.lineTo(17,-82);ctx.lineTo(10,-94);ctx.stroke();ctx.restore();
   }
   // Shielded observation windows and warning bands.
   for(const wx of [x+85,x+370,x+675]){ctx.fillStyle='#071319';ctx.fillRect(wx,top+80,104,42);ctx.fillStyle='#405960';ctx.fillRect(wx-5,top+74,114,6);ctx.fillStyle='rgba(69,206,217,.38)';ctx.fillRect(wx+7,top+88,90,27);ctx.strokeStyle='#83d9d7';ctx.lineWidth=2;ctx.strokeRect(wx+7,top+88,90,27);ctx.strokeStyle='#b59a67';ctx.lineWidth=2;for(let q=0;q<5;q++){ctx.beginPath();ctx.moveTo(wx+12+q*20,top+90);ctx.lineTo(wx+12+q*20,top+113);ctx.stroke();}}
   // Large capacitor banks, insulated cables and a control console.
   for(const [bx,by] of [[x+75,GROUND-100],[x+670,GROUND-110]]){ctx.fillStyle='#24343a';ctx.fillRect(bx,by,150,82);ctx.fillStyle='#778782';ctx.fillRect(bx,by,150,8);for(let q=0;q<5;q++){ctx.fillStyle='#0d171d';ctx.fillRect(bx+12+q*27,by+17,18,52);ctx.strokeStyle='#b58c55';ctx.lineWidth=2;ctx.strokeRect(bx+12+q*27,by+17,18,52);ctx.fillStyle='#4bd5d9';ctx.fillRect(bx+16+q*27,by+23,10,3);}}
   ctx.fillStyle='#364950';ctx.fillRect(x+370,GROUND-86,190,12);ctx.fillRect(x+383,GROUND-74,12,51);ctx.fillRect(x+535,GROUND-74,12,51);ctx.fillStyle='#0e1a20';ctx.fillRect(x+397,GROUND-126,138,38);ctx.strokeStyle='#7fdde0';ctx.lineWidth=2;ctx.strokeRect(x+397,GROUND-126,138,38);ctx.fillStyle='#4bd8da';ctx.fillRect(x+409,GROUND-115,112,4);ctx.fillRect(x+409,GROUND-104,76,4);ctx.fillStyle='#d2ad67';ctx.font='bold 10px Consolas';ctx.textAlign='center';ctx.fillText('TESLA / HIGH VOLTAGE TEST FACILITY',x+w*.5,top+7);
   ctx.fillStyle='#c39c55';ctx.fillRect(x+18,GROUND-22,w-36,5);ctx.fillStyle='#19262c';for(let q=0;q<19;q++)ctx.fillRect(x+25+q*47,GROUND-22,23,5);
   for(const lx of [x+300,x+620,x+875]){ctx.fillStyle='#18272e';ctx.fillRect(lx-9,top+53,18,24);ctx.fillStyle='#54dce1';ctx.shadowColor='#54dce1';ctx.shadowBlur=9;ctx.beginPath();ctx.arc(lx,top+72,5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
   for(const d of b.doors)drawBarracksDoor(x+d.x-(d.width??BUILDING_DOOR_WIDTH)*.5,GROUND,d.outer?'SEALED ENTRY':'TEST CHAMBER',d.open,d);
   drawBuildingDecor(b);drawTreasureChests(b);ctx.restore();return;
  }
  if(b.buildingType===7){
   // Iron Foundry: one-storey rail-side fabrication depot with a furnace bay and freight doors.
   ctx.fillStyle='#171f22';ctx.fillRect(x+8,top+34,w-16,GROUND-top-34);
   ctx.fillStyle='#394448';ctx.beginPath();ctx.moveTo(x-12,top+46);ctx.lineTo(x+24,top+17);ctx.lineTo(x+w-26,top+17);ctx.lineTo(x+w+12,top+46);ctx.lineTo(x+w+8,GROUND-5);ctx.lineTo(x-8,GROUND-5);ctx.closePath();ctx.fill();
   ctx.fillStyle='#65706d';ctx.fillRect(x+24,top+27,w-48,8);ctx.fillStyle='#222d31';ctx.fillRect(x+34,top+39,w-68,GROUND-top-49);
   // Heavy roof trusses and corrugated steel skin.
   ctx.strokeStyle='#92958a';ctx.lineWidth=4;for(let q=0;q<9;q++){const rx=x+42+q*101;ctx.beginPath();ctx.moveTo(rx,top+38);ctx.lineTo(rx,GROUND-10);ctx.stroke();}
   ctx.strokeStyle='#53605e';ctx.lineWidth=2;for(let q=0;q<18;q++){const rx=x+24+q*48;ctx.beginPath();ctx.moveTo(rx,top+19);ctx.lineTo(rx+22,top+26);ctx.stroke();}
   // Smokestack and furnace exhaust, the foundry's signature silhouette.
   ctx.fillStyle='#20292d';ctx.fillRect(x+710,top-58,68,91);ctx.fillStyle='#59645e';ctx.fillRect(x+704,top-64,80,10);ctx.fillStyle='#293338';ctx.fillRect(x+722,top-48,44,18);ctx.fillStyle='#a64f32';ctx.globalAlpha=.72;ctx.fillRect(x+728,top-42,32,6);ctx.globalAlpha=1;
   ctx.fillStyle='rgba(126,91,65,.18)';ctx.beginPath();ctx.ellipse(x+745,top-78,33,13,-.2,0,Math.PI*2);ctx.fill();
   // Furnace door and orange-hot grate at left.
   ctx.fillStyle='#11191c';ctx.fillRect(x+62,GROUND-143,132,119);ctx.fillStyle='#64706a';ctx.fillRect(x+55,GROUND-151,146,9);ctx.fillStyle='#2b3435';ctx.fillRect(x+75,GROUND-130,106,96);ctx.strokeStyle='#a77b4a';ctx.lineWidth=5;ctx.strokeRect(x+75,GROUND-130,106,96);
   ctx.fillStyle='#bf6335';ctx.fillRect(x+88,GROUND-119,80,72);ctx.fillStyle='#efaa51';ctx.globalAlpha=.72;ctx.fillRect(x+96,GROUND-111,64,58);ctx.globalAlpha=1;ctx.fillStyle='#f4d17e';ctx.fillRect(x+103,GROUND-102,50,39);
   // Tool racks, armour crates and freight roller shutter.
   ctx.fillStyle='#2d3d40';ctx.fillRect(x+270,GROUND-116,125,95);ctx.fillStyle='#81908a';ctx.fillRect(x+278,GROUND-108,109,7);ctx.strokeStyle='#9c7e51';ctx.lineWidth=3;for(let q=0;q<4;q++){ctx.beginPath();ctx.moveTo(x+289+q*27,GROUND-99);ctx.lineTo(x+289+q*27,GROUND-27);ctx.stroke();}
   ctx.fillStyle='#39474a';ctx.fillRect(x+635,GROUND-157,210,132);ctx.fillStyle='#74817b';ctx.fillRect(x+635,GROUND-157,210,10);ctx.strokeStyle='#9ba39a';ctx.lineWidth=2;for(let q=0;q<9;q++){ctx.beginPath();ctx.moveTo(x+642,GROUND-140+q*13);ctx.lineTo(x+838,GROUND-140+q*13);ctx.stroke();}
   ctx.fillStyle='#bd8549';ctx.fillRect(x+652,GROUND-130,175,7);ctx.fillStyle='#20292d';ctx.fillRect(x+660,GROUND-123,160,7);
   // Warning stripes, foundry label and warm inspection lamps.
   ctx.fillStyle='#c49b4b';ctx.fillRect(x+18,GROUND-24,w-36,5);ctx.fillStyle='#252e30';for(let q=0;q<18;q++)ctx.fillRect(x+28+q*48,GROUND-24,22,5);
   ctx.fillStyle='#d0ad69';ctx.font='bold 10px Consolas';ctx.textAlign='center';ctx.fillText('EISENWERK / ARMOURED FREIGHT DEPOT',x+w*.5,top+10);
   for(const lx of [x+238,x+486,x+852]){ctx.fillStyle='#1d292d';ctx.fillRect(lx-8,top+54,16,22);ctx.fillStyle='#efa957';ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(lx,top+72,5,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
   for(const d of b.doors)drawBarracksDoor(x+d.x-(d.width??BUILDING_DOOR_WIDTH)*.5,GROUND,d.outer?'FREIGHT ENTRY':'ARMOURY',d.open,d);
   drawBuildingDecor(b);drawTreasureChests(b);
   ctx.restore();return;
  }
  if(b.buildingType===5){
   // Distinct radio-relay bunker: poured-concrete shell, blast shutters and a rooftop antenna dish.
   ctx.fillStyle='#172126';ctx.fillRect(x+8,top+34,w-16,GROUND-top-34);
   ctx.fillStyle='#344248';ctx.beginPath();ctx.moveTo(x-14,top+48);ctx.lineTo(x+24,top+13);ctx.lineTo(x+w-28,top+13);ctx.lineTo(x+w+14,top+48);ctx.lineTo(x+w+8,GROUND-5);ctx.lineTo(x-8,GROUND-5);ctx.closePath();ctx.fill();
   ctx.fillStyle='#56656a';ctx.fillRect(x+18,top+37,w-36,12);ctx.fillStyle='#202d33';ctx.fillRect(x+28,top+53,w-56,GROUND-top-62);
   ctx.fillStyle='#7a8580';ctx.fillRect(x+35,top+23,w-70,6);ctx.fillStyle='#303c41';ctx.fillRect(x+44,top+31,w-88,8);
   // Concrete seams, blast ribs and yellow-black warning strips.
   ctx.strokeStyle='#87918a';ctx.lineWidth=2;for(const sx of [x+225,x+505]){ctx.beginPath();ctx.moveTo(sx,top+52);ctx.lineTo(sx,GROUND-8);ctx.stroke();ctx.fillStyle='#232f34';ctx.fillRect(sx-5,top+58,10,GROUND-top-74);}
   ctx.fillStyle='#c3a04e';ctx.fillRect(x+18,GROUND-25,w-36,5);ctx.fillStyle='#202a2d';for(let q=0;q<16;q++)ctx.fillRect(x+24+q*45,GROUND-25,20,5);
   // Shielded slit windows and amber observation lamps.
   for(const wx of [x+112,x+w-172]){ctx.fillStyle='#0a1419';ctx.fillRect(wx,top+79,68,28);ctx.fillStyle='#65777a';ctx.fillRect(wx-5,top+74,78,5);ctx.fillStyle='#bd8e4e';ctx.fillRect(wx+7,top+87,54,3);ctx.fillStyle='#263b40';ctx.fillRect(wx+8,top+94,52,8);ctx.fillStyle='#edbd69';ctx.globalAlpha=.45;ctx.fillRect(wx+10,top+90,48,2);ctx.globalAlpha=1;}
   // Relay dish and mast are the building's signature silhouette.
   const mastX=x+w*.5;ctx.strokeStyle='#8d9992';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(mastX,top+19);ctx.lineTo(mastX,top-35);ctx.stroke();ctx.strokeStyle='#b6b7a5';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(mastX+20,top-30,32,15,-.35,Math.PI*1.08,Math.PI*1.92);ctx.stroke();ctx.beginPath();ctx.moveTo(mastX,top-34);ctx.lineTo(mastX+43,top-19);ctx.stroke();ctx.fillStyle='#d8ba70';ctx.beginPath();ctx.arc(mastX+43,top-19,4,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#8e9a92';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText('RADIO RELAY / SECTOR 05',mastX,top+7);
   // Rooftop aerial farm: directional Yagi arrays, signal dish, insulators and cable trunking.
   ctx.strokeStyle='#a4aea3';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(x+180,top+18);ctx.lineTo(x+180,top-29);ctx.moveTo(x+159,top-18);ctx.lineTo(x+201,top-18);ctx.moveTo(x+165,top-26);ctx.lineTo(x+195,top-10);ctx.moveTo(x+195,top-26);ctx.lineTo(x+165,top-10);ctx.moveTo(x+w-190,top+17);ctx.lineTo(x+w-190,top-24);ctx.stroke();
   ctx.strokeStyle='#b9bca8';ctx.lineWidth=1.7;for(const ax of [x+164,x+180,x+196,x+w-206,x+w-190,x+w-174]){ctx.beginPath();ctx.moveTo(ax,top-25);ctx.lineTo(ax,top-7);ctx.stroke();}
   ctx.strokeStyle='#74847d';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+125,top+17);ctx.lineTo(x+125,top-9);ctx.ellipse(x+125,top-10,19,9,-.35,Math.PI*1.08,Math.PI*1.92);ctx.moveTo(x+w-112,top+16);ctx.lineTo(x+w-112,top-16);ctx.ellipse(x+w-112,top-17,22,10,.3,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
   ctx.fillStyle='#b5a16e';for(const ax of [x+180,x+w-190,x+125,x+w-112]){ctx.beginPath();ctx.arc(ax,top-28,2.4,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#26373b';ctx.fillRect(x+225,top+10,92,8);ctx.fillRect(x+w-320,top+10,84,8);ctx.strokeStyle='#87948b';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+233,top+12);ctx.lineTo(x+303,top+12);ctx.moveTo(x+w-312,top+12);ctx.lineTo(x+w-244,top+12);ctx.stroke();
   ctx.strokeStyle='#b68f58';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+180,top-7);ctx.bezierCurveTo(x+215,top-1,x+246,top+5,x+276,top+13);ctx.moveTo(x+w-190,top-5);ctx.bezierCurveTo(x+w-224,top+1,x+w-255,top+6,x+w-278,top+13);ctx.stroke();
   ctx.fillStyle='#263238';ctx.fillRect(x+342,top+4,42,10);ctx.fillRect(x+398,top+4,42,10);ctx.fillStyle='#d7a85f';ctx.fillRect(x+349,top+6,7,5);ctx.fillRect(x+405,top+6,7,5);
   // Inside: relay racks, map table, cable runs and a generator coil.
   ctx.fillStyle='#26383e';ctx.fillRect(x+80,GROUND-93,82,73);ctx.fillStyle='#71827c';ctx.fillRect(x+87,GROUND-85,68,8);ctx.fillStyle='#101c22';ctx.fillRect(x+89,GROUND-72,64,36);ctx.fillStyle='#d6a75e';for(let q=0;q<4;q++)ctx.fillRect(x+95+q*14,GROUND-66,7,5);ctx.fillStyle='#7dd5d0';ctx.globalAlpha=.7;ctx.fillRect(x+96,GROUND-55,48,3);ctx.globalAlpha=1;
   ctx.fillStyle='#4c5c5d';ctx.fillRect(x+390,GROUND-64,132,10);ctx.fillRect(x+400,GROUND-54,8,32);ctx.fillRect(x+504,GROUND-54,8,32);ctx.fillStyle='#ac8d58';ctx.fillRect(x+410,GROUND-70,94,7);ctx.fillStyle='#d7bc79';ctx.fillRect(x+430,GROUND-87,54,13);ctx.fillStyle='#273c43';ctx.fillRect(x+434,GROUND-84,46,8);
   ctx.fillStyle='#263439';ctx.fillRect(x+590,GROUND-108,74,98);ctx.fillStyle='#63716e';ctx.fillRect(x+596,GROUND-102,62,8);ctx.fillStyle='#0e181d';ctx.fillRect(x+602,GROUND-88,50,68);ctx.strokeStyle='#859590';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+627,GROUND-54,18,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#d1a45d';ctx.beginPath();ctx.moveTo(x+627,GROUND-54);ctx.lineTo(x+627,GROUND-69);ctx.moveTo(x+627,GROUND-54);ctx.lineTo(x+640,GROUND-47);ctx.stroke();
   ctx.fillStyle='#d0ad69';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText('FUNKSTELLE 05',x+w*.5,top+63);
   for(const d of b.doors)drawBarracksDoor(x+d.x-(d.width??BUILDING_DOOR_WIDTH)*.5,GROUND,d.outer?'ENTRY':'CONTROL',d.open,d);
   drawBuildingDecor(b);drawTreasureChests(b);
   ctx.restore();return;
  }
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
 // Iron Bastion: a tall two-storey fortress with paired corner towers,
 // a suspended command gallery and a distinctive steel/stone roofline.
 if(b.buildingType===9){
  const floors=b.floorYs, f0=floors[0], f1=floors[1];
  ctx.fillStyle='#18232b';ctx.fillRect(x+12,top+18,w-24,f0-top-18);
  ctx.fillStyle='#35434a';ctx.fillRect(x+5,top+34,24,f0-top-34);ctx.fillRect(x+w-29,top+28,24,f0-top-28);
  // Tall crenellated parapet and twin square watchtowers.
  ctx.fillStyle='#46535a';ctx.fillRect(x-8,top+18,w+16,18);
  ctx.fillStyle='#222d34';for(let q=0;q<18;q++)ctx.fillRect(x+q*63,top+5,31,18);
  for(const tx of [x+58,x+w-150]){
   ctx.fillStyle='#27343c';ctx.fillRect(tx,top-66,92,91);
   ctx.fillStyle='#52616a';ctx.fillRect(tx-8,top-72,108,10);
   ctx.fillStyle='#202b33';ctx.beginPath();ctx.moveTo(tx-12,top-72);ctx.lineTo(tx+46,top-124);ctx.lineTo(tx+104,top-72);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#9ba49a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(tx-12,top-72);ctx.lineTo(tx+46,top-124);ctx.lineTo(tx+104,top-72);ctx.stroke();
   ctx.fillStyle='#09151b';ctx.fillRect(tx+32,top-48,28,44);ctx.fillStyle='#9d744b';ctx.fillRect(tx+44,top-42,4,34);ctx.fillStyle='#d2a55f';ctx.fillRect(tx+34,top-51,24,3);
  }
  // Exposed two-level interior, iron support columns and a suspended gallery.
  ctx.fillStyle='#202e35';ctx.fillRect(x+30,top+48,w-60,f0-top-55);
  ctx.fillStyle='#4b5c62';ctx.fillRect(x+22,f1,w-44,14);ctx.fillStyle='#b49b70';ctx.fillRect(x+28,f1+2,w-56,3);
  ctx.fillStyle='#121d23';ctx.fillRect(x+32,f1+14,w-64,7);
  for(let q=0;q<10;q++){
   const px=x+48+q*108;ctx.fillStyle='#394950';ctx.fillRect(px,top+44,10,f0-top-48);
   ctx.fillStyle='#a18a62';ctx.fillRect(px-3,top+42,16,5);
   ctx.fillStyle='#27383f';ctx.fillRect(px+8,f1+20,5,Math.max(20,f0-f1-24));
  }
  // Broad slit windows with pale amber glazing on both storeys.
  for(const fy of floors){
   for(const px of [x+190,x+420,x+690,x+920]){
    ctx.fillStyle='#0a151c';ctx.fillRect(px,fy-92,54,55);
    ctx.fillStyle='rgba(166,198,190,.28)';ctx.fillRect(px+6,fy-85,42,42);
    ctx.strokeStyle='#a8a18a';ctx.lineWidth=3;ctx.strokeRect(px,fy-92,54,55);
    ctx.strokeStyle='#5e7376';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+27,fy-90);ctx.lineTo(px+27,fy-39);ctx.moveTo(px+2,fy-65);ctx.lineTo(px+52,fy-65);ctx.stroke();
   }
  }
  // A central raised command bridge and signal beacon make the silhouette unique.
  ctx.fillStyle='#27383f';ctx.fillRect(x+432,top+55,216,24);ctx.fillStyle='#b58c58';ctx.fillRect(x+442,top+58,196,4);
  ctx.fillStyle='#101a20';ctx.fillRect(x+476,top+83,128,56);ctx.strokeStyle='#8c9a90';ctx.lineWidth=3;ctx.strokeRect(x+476,top+83,128,56);
  ctx.fillStyle='#7ed3d2';ctx.fillRect(x+489,top+95,102,4);ctx.fillRect(x+489,top+108,68,4);
  const beaconX=x+w*.5;ctx.fillStyle='#25343a';ctx.fillRect(beaconX-12,top-18,24,36);ctx.strokeStyle='#b69a67';ctx.lineWidth=2;ctx.strokeRect(beaconX-12,top-18,24,36);
  ctx.fillStyle='#d8a85e';ctx.shadowColor='#efbd6b';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(beaconX,top-24,7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  // Stair flight is drawn from the same geometry used by traversal.
  for(const link of (b.stairLinks||[])){
   const treads=getStairFlightTreads({worldX:x,link,floorYs:floors,steps:12,treadHeight:8,minimumWidth:14});
   for(let q=0;q<treads.length;q++){const tread=treads[q];ctx.fillStyle=q%2?'#69777b':'#9a8b72';ctx.fillRect(tread.x,tread.y,tread.width,tread.height);ctx.fillStyle='#273239';ctx.fillRect(tread.x,tread.y+8,tread.width,3);}
  }
  ctx.fillStyle='#d4b77a';ctx.font='bold 11px Consolas';ctx.textAlign='center';ctx.fillText('EISENBASTION / IRON COMMAND POST',x+w*.5,top+17);
  for(const room of b.rooms||[]){const fy=floors[room.floor];ctx.fillStyle='#c9b991';ctx.globalAlpha=.55;ctx.font='bold 8px Consolas';ctx.fillText(room.name,x+(room.x0+room.x1)*.5,fy-105);ctx.globalAlpha=1;}
  for(const door of b.doors||[]){const fy=floors[door.floor]??f0;drawBarracksDoor(x+door.x-(door.width??BUILDING_DOOR_WIDTH)*.5,fy,door.outer?'BASTION ENTRY':'GALLERY',door.open,door);}
  drawBuildingDecor(b);drawTreasureChests(b);ctx.restore();return;
 }
 // Three-storey Black Sun Keep: an open-front Castlevania/Wolfenstein fortress.
 if(b.buildingType===6){
  const floors=b.floorYs, f0=floors[0], f1=floors[1], f2=floors[2];
  ctx.fillStyle='#171b24';ctx.fillRect(x+12,top,w-24,f0-top);ctx.fillStyle='#34323a';ctx.fillRect(x+5,top+22,25,f0-top-22);ctx.fillRect(x+w-30,top+12,25,f0-top-12);
  ctx.fillStyle='#4a3d43';ctx.beginPath();ctx.moveTo(x-18,top+32);ctx.lineTo(x+110,top-54);ctx.lineTo(x+242,top+17);ctx.lineTo(x+372,top-77);ctx.lineTo(x+520,top+18);ctx.lineTo(x+690,top-68);ctx.lineTo(x+w+18,top+31);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#8d8278';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x-8,top+24);ctx.lineTo(x+110,top-48);ctx.lineTo(x+242,top+23);ctx.lineTo(x+372,top-71);ctx.lineTo(x+520,top+24);ctx.lineTo(x+690,top-62);ctx.lineTo(x+w+8,top+24);ctx.stroke();
  // Iron cross-bracing, Black Sun generator pylons and roof crenellations.
  ctx.fillStyle='#272a31';for(let q=0;q<11;q++){const px=x+34+q*104;ctx.fillRect(px,top+35,9,f0-top-38);ctx.fillStyle='#9c805a';ctx.fillRect(px-3,top+32,15,5);ctx.fillStyle='#272a31';}
  ctx.fillStyle='#4a3b3e';ctx.fillRect(x+18,top+57,w-36,f0-top-60);
  for(const fy of [f1,f2]){ctx.fillStyle='#655a57';ctx.fillRect(x+18,fy,w-36,13);ctx.fillStyle='#b6a17a';ctx.fillRect(x+24,fy+2,w-48,3);ctx.fillStyle='#282c33';ctx.fillRect(x+22,fy+13,w-44,6);}
  for(let level=0;level<3;level++){const fy=floors[level],ceiling=level===2?top+22:floors[level+1]+15;ctx.fillStyle=level===2?'#1b2028':'#22252e';ctx.fillRect(x+28,ceiling,w-56,Math.max(20,fy-ceiling));for(let q=0;q<5;q++){const px=x+72+q*220;ctx.fillStyle='#6a5b52';ctx.fillRect(px,ceiling,8,fy-ceiling-9);ctx.fillStyle='#b49a6b';ctx.fillRect(px-2,ceiling+17,12,4);}}
  // Floor plaques stay outside the archive chamber on the uppermost storey.
  for(let level=0;level<floors.length;level++){const fy=floors[level],plaqueX=level===2&&b.secretRoom?x+198:x+34;ctx.fillStyle='#11171d';ctx.fillRect(plaqueX,fy-13,38,10);ctx.fillStyle='#c2ad80';ctx.fillRect(plaqueX-1,fy-14,40,1);ctx.fillStyle='#d1c19b';ctx.font='bold 7px Consolas';ctx.textAlign='left';ctx.fillText(`F${level+1}`,plaqueX+7,fy-5);}
  // Pointed lancet windows and cold red/cyan glass at every level.
  for(let level=0;level<3;level++){const fy=floors[level],wy=level===2?top+49:floors[level+1]+37;for(const px of [x+120,x+480,x+850,x+w-150]){ctx.fillStyle='#0b141c';ctx.beginPath();ctx.moveTo(px,fy-21);ctx.lineTo(px,wy+17);ctx.quadraticCurveTo(px+24,wy-23,px+48,wy+17);ctx.lineTo(px+48,fy-21);ctx.closePath();ctx.fill();ctx.fillStyle='#604050';ctx.fillRect(px+6,wy+22,13,fy-wy-44);ctx.fillStyle='#397080';ctx.fillRect(px+24,wy+22,17,fy-wy-44);ctx.strokeStyle='#b29b73';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+24,wy+3);ctx.lineTo(px+24,fy-21);ctx.moveTo(px+4,fy-44);ctx.lineTo(px+44,fy-44);ctx.stroke();}}
  // The archive data is populated for this building archetype, but its special
  // renderer returns before the generic multi-storey branch. Draw the chamber here.
  drawSecretArchiveRoom(b);
  // Render the same stair-link endpoints used by player and enemy traversal.
  for(const link of (b.stairLinks||[])){
   const treads=getStairFlightTreads({worldX:x,link,floorYs:floors,steps:12,treadHeight:8,minimumWidth:14});
   for(let q=0;q<treads.length;q++){const tread=treads[q];ctx.fillStyle=q%2?'#68615d':'#94816a';ctx.fillRect(tread.x,tread.y,tread.width,tread.height);ctx.fillStyle='#332e31';ctx.fillRect(tread.x,tread.y+8,tread.width,3);}
  }
  // Iron lift shaft and ladder keep the vertical route visible behind occupants.
  const ladderX=x+b.ladderOffset;ctx.fillStyle='#343b3e';ctx.fillRect(ladderX-19,top+24,38,f0-top-24);ctx.strokeStyle='#c0ab7d';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ladderX-10,top+20);ctx.lineTo(ladderX-10,f0-3);ctx.moveTo(ladderX+10,top+20);ctx.lineTo(ladderX+10,f0-3);ctx.stroke();ctx.lineWidth=2;for(let yy=top+28;yy<f0-4;yy+=17){ctx.beginPath();ctx.moveTo(ladderX-10,yy);ctx.lineTo(ladderX+10,yy);ctx.stroke();}
  ctx.fillStyle='#c8a46a';ctx.font='bold 12px Consolas';ctx.textAlign='center';ctx.fillText('SCHWARZE SONNE  ·  FESTUNG',x+w*.5,top+18);
  for(const room of b.rooms||[]){const fy=floors[room.floor];ctx.fillStyle='#d0bd95';ctx.globalAlpha=.55;ctx.font='bold 8px Consolas';ctx.fillText(room.name,x+(room.x0+room.x1)*.5,fy-85);ctx.globalAlpha=1;}
  for(const door of b.doors||[]){const fy=floors[door.floor]??f0;drawBarracksDoor(x+door.x-(door.width??BUILDING_DOOR_WIDTH)*.5,fy,door.outer?'FORTRESS':'HALL',door.open,door);}
  drawBuildingDecor(b);drawTreasureChests(b);
  // Repaint the archive portal last: generic doors/decor may otherwise overdraw
  // its narrow opening and make the secret entrance appear to disappear.
  if(b.secretRoom) drawSecretArchivePortal(ctx,b);
  ctx.restore();return;
 }
 // Open-front multi-level building with type-specific industrial or barracks interior:
 // Broken roofline, exposed two-level rooms, beams and stonework.
 const gothic=b.buildingType===3,crypt=b.buildingType===4;
 ctx.fillStyle=gothic?'#191d27':crypt?'#211f25':'#171f25';ctx.fillRect(x+20,top,w-40,GROUND-top);ctx.fillStyle=gothic?'#343847':crypt?'#40313a':'#39434a';ctx.fillRect(x,top+22,28,GROUND-top-22);ctx.fillRect(x+w-28,top+10,28,GROUND-top-10);
 ctx.fillStyle=gothic?'#69717a':crypt?'#74605c':'#59646a';ctx.fillRect(x+16,top+20,w-32,9);ctx.fillStyle=gothic?'#24283a':crypt?'#30242c':'#252f35';ctx.fillRect(x+30,top+30,w-60,GROUND-top-30);
 // Each building archetype uses one closed roof contour for both fill and stroke.
 // Decorative beams are derived from that same contour; no independent gables overlap it.
 ctx.lineJoin='round';ctx.lineCap='round';
 if(gothic){
  const roofPath=()=>{ctx.beginPath();ctx.moveTo(x-12,top+20);ctx.lineTo(x+110,top-34);ctx.lineTo(x+220,top-78);ctx.lineTo(x+335,top-34);ctx.lineTo(x+450,top-78);ctx.lineTo(x+w+12,top+20);ctx.closePath();};
  ctx.fillStyle='#303644';roofPath();ctx.fill();ctx.strokeStyle='#7b8290';ctx.lineWidth=5;roofPath();ctx.stroke();
  ctx.strokeStyle='#aeb7b4';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+220,top-76);ctx.lineTo(x+220,top-62);ctx.moveTo(x+450,top-76);ctx.lineTo(x+450,top-62);ctx.stroke();
 }else if(crypt){
  ctx.fillStyle='#45363b';ctx.fillRect(x-12,top-24,w+24,44);ctx.strokeStyle='#78645c';ctx.lineWidth=4;ctx.strokeRect(x-12,top-24,w+24,44);
  ctx.fillStyle='#2d252a';for(const tx of [x+90,x+w-158]){ctx.fillRect(tx,top-78,68,52);ctx.beginPath();ctx.moveTo(tx-10,top-73);ctx.lineTo(tx+34,top-110);ctx.lineTo(tx+78,top-73);ctx.closePath();ctx.fill();ctx.strokeStyle='#78645c';ctx.lineWidth=3;ctx.stroke();}
 }else if(b.variant===0){
  const roofPath=()=>{ctx.beginPath();ctx.moveTo(x-8,top+18);ctx.lineTo(x+w*.5,top-58);ctx.lineTo(x+w+8,top+18);ctx.closePath();};
  ctx.fillStyle='#3e4547';roofPath();ctx.fill();ctx.strokeStyle='#78817c';ctx.lineWidth=5;roofPath();ctx.stroke();
  ctx.strokeStyle='#65716e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+10,top+14);ctx.lineTo(x+w*.5,top-52);ctx.lineTo(x+w-10,top+14);ctx.stroke();
 }else if(b.variant===1){
  ctx.fillStyle='#596366';ctx.fillRect(x-10,top-25,w+20,45);ctx.strokeStyle='#89918b';ctx.lineWidth=4;ctx.strokeRect(x-10,top-25,w+20,45);
  ctx.fillStyle='#343e42';ctx.fillRect(x+35,top-48,74,23);ctx.fillRect(x+w-120,top-44,85,19);
 }else{
  const roofPath=()=>{ctx.beginPath();ctx.moveTo(x-12,top+15);ctx.lineTo(x+130,top-45);ctx.lineTo(x+270,top+15);ctx.lineTo(x+w+10,top-20);ctx.lineTo(x+w+10,top+24);ctx.closePath();};
  ctx.fillStyle='#303a40';roofPath();ctx.fill();ctx.strokeStyle='#77817d';ctx.lineWidth=4;roofPath();ctx.stroke();
 }
 // A continuous fascia is the only shared roof detail; it follows the same eave line.
 ctx.fillStyle='#697278';ctx.fillRect(x+16,top+15,w-32,7);ctx.fillStyle='#343e43';ctx.fillRect(x+22,top+22,w-44,4);
 // Roof gargoyles are visible set pieces, placed at the roof edges.
 for (const gargoyle of (b.roofGargoyles || [])) {
  drawRoofGargoyle(ctx, x + gargoyle.x + gargoyle.w * 0.5, top + 18, 0.78);
 }
 // Third-storey gargoyles perch on the two side walls of the Black Sun Keep.
 for (const gargoyle of (b.thirdFloorGargoyles || [])) {
  const floorY = b.floorYs?.[gargoyle.floor] ?? upper;
  drawRoofGargoyle(ctx, x + gargoyle.x + gargoyle.w * 0.5, floorY - 14, 0.64);
 }
 // Upper-floor slab and lower lintel.
 ctx.fillStyle='#5a6262';ctx.fillRect(x+26,upper,w-52,12);ctx.fillStyle='#858b80';ctx.fillRect(x+32,upper,w-64,3);ctx.fillStyle='#293238';ctx.fillRect(x+30,upper+12,w-60,5);
 if((b.floorYs||[]).length>1){for(let level=0;level<b.floorYs.length;level++){const fy=b.floorYs[level];ctx.fillStyle='#10171c';ctx.fillRect(x+36,fy-13,34,10);ctx.fillStyle='#bba67b';ctx.fillRect(x+35,fy-14,36,1);ctx.fillStyle='#d1c19b';ctx.font='bold 7px Consolas';ctx.textAlign='left';ctx.fillText(`F${level+1}`,x+42,fy-5);}}
 ctx.fillStyle='#424e52';for(let px=x+60;px<x+w-40;px+=92){ctx.fillRect(px,top+28,9,upper-top-28);ctx.fillRect(px,upper+18,9,GROUND-upper-18);}
 // Stairs rise from the ground floor to the upper gallery; the ladder is a second route.
 const groundStair=b.stairLinks?.find(link=>link.fromFloor===0&&link.toFloor===1);
 if(groundStair){
  const stairTreads=getStairFlightTreads({worldX:x,link:groundStair,floorYs:b.floorYs,steps:Math.max(1,Math.ceil((GROUND-upper)/16)),treadHeight:8,minimumWidth:12});
  for(let i=0;i<stairTreads.length;i++){const tread=stairTreads[i];ctx.fillStyle='#737b76';ctx.fillRect(tread.x,tread.y,tread.width,tread.height);ctx.fillStyle=i%2?'#505c60':'#838a80';ctx.fillRect(tread.x,tread.y+7,tread.width,3);}
 }
 // Room partitions: visible masonry separators, one exterior entry and separate doors inside each floor.
 for(const local of (b.lowerDividers||[])){const dx=x+local;ctx.fillStyle='#465257';ctx.fillRect(dx-5,upper+17,10,GROUND-upper-96);ctx.fillStyle='#87918a';ctx.fillRect(dx-7,upper+17,14,4);ctx.fillStyle='#333e42';ctx.fillRect(dx-7,GROUND-7,14,7);}
 for(const local of (b.upperDividers||[])){const dividerX=x+local;ctx.fillStyle='#465257';ctx.fillRect(dividerX-5,top+18,10,Math.max(18,upper-top-94));ctx.fillStyle='#87918a';ctx.fillRect(dividerX-7,top+18,14,4);}
 ctx.fillStyle='#b1b8a8';ctx.font='bold 8px Consolas';ctx.textAlign='center';for(const room of b.rooms){const base=room.floor===0?GROUND:upper;ctx.globalAlpha=.52;ctx.fillText('ROOM '+room.name,x+(room.x0+room.x1)*.5,base-91);ctx.globalAlpha=1;}
 // Interior furniture and amber lamps.
  for(const furniture of (b.interiorLayout?.furniture||[])){const fy=(b.floorYs?.[furniture.floor]??(furniture.floor===1?upper:GROUND))-92,fx=x+furniture.center-furniture.width*.5;ctx.fillStyle=b.buildingType===1?'#53636a':'#66533d';ctx.fillRect(fx,fy+27,furniture.width,8);ctx.fillRect(fx+6,fy+35,6,16);ctx.fillRect(fx+furniture.width-12,fy+35,6,16);ctx.fillStyle='#a27b4d';ctx.fillRect(fx+11,fy+7,31,19);ctx.fillStyle='#d3a35f';ctx.globalAlpha=.45;ctx.fillRect(fx+22,fy+11,8,11);ctx.globalAlpha=1;}
 // Arched glazing is anchored inside each room bay. Door, stair and ladder
 // exclusion zones prevent panes from occupying openings or overlapping ironwork.
 let windowIndex=0;
 for(const anchor of (b.interiorLayout?.windows||getInteriorWindowAnchors(b))){
  const fy=anchor.floor < (b.floorYs?.length||2)-1 ? (b.floorYs[anchor.floor+1]??upper)+27 : top+57;
  const wx=x+anchor.center-29;
  drawInteriorWindow(wx,fy,58,72,windowIndex++ + b.buildingType*2);
  if(windowIndex%3===0){ctx.fillStyle='#555d5a';ctx.fillRect(wx-7,fy+70,72,4);ctx.fillStyle='#9b7549';ctx.fillRect(wx+25,fy+19,4,31);}
 }
 // The hidden upper-floor archive is a separate, illuminated room behind its weak wall.
 drawSecretArchiveRoom(b);
 // Door geometry is the foreground architectural layer: windows cannot show
 // through it, and the opening remains visually distinct while closed or open.
 for (const door of (b.doors || [])) {
  const fy = b.floorYs?.[door.floor] ?? (door.floor === 0 ? GROUND : upper);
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
function drawBrokenExteriorOpenings(building) {
 const openings=building?.brokenExteriorWindows||[];
 if(!openings.length)return;
 for(const opening of openings){
  const x=building.x+(Number.isFinite(opening.passageLocalX)?opening.passageLocalX:(Number(opening.localX)||0)),
   y=opening.y,w=Number(opening.passageWidth)||opening.w,h=opening.h;
  if(!Number.isFinite(x)||!Number.isFinite(y)||!(w>0)||!(h>0))continue;
  ctx.save();
  // Render a real jagged hole, not a dark rectangular pane. The low-opacity
  // recess lets the room behind it show through while the irregular silhouette
  // and surviving wall fragments communicate broken masonry/glass.
  ctx.beginPath();
  ctx.moveTo(x+2,y+h*.04);ctx.lineTo(x+w*.16,y+h*.015);
  ctx.lineTo(x+w*.23,y+h*.055);ctx.lineTo(x+w*.39,y+h*.025);
  ctx.lineTo(x+w*.54,y+h*.06);ctx.lineTo(x+w*.72,y+h*.025);
  ctx.lineTo(x+w-2,y+h*.08);ctx.lineTo(x+w*.96,y+h*.28);
  ctx.lineTo(x+w-1,y+h*.43);ctx.lineTo(x+w*.97,y+h*.64);
  ctx.lineTo(x+w-3,y+h*.9);ctx.lineTo(x+w*.78,y+h*.95);
  ctx.lineTo(x+w*.62,y+h*.91);ctx.lineTo(x+w*.44,y+h*.98);
  ctx.lineTo(x+w*.28,y+h*.93);ctx.lineTo(x+w*.1,y+h*.97);
  ctx.lineTo(x+1,y+h*.83);ctx.lineTo(x+w*.04,y+h*.61);
  ctx.lineTo(x+2,y+h*.38);ctx.closePath();
  ctx.fillStyle='rgba(5,9,12,.54)';ctx.fill();

  // Remaining frame pieces are broken into separated lintel/sill fragments;
  // deliberately avoid a complete rectangular stroke around the opening.
  ctx.lineCap='square';ctx.lineJoin='bevel';
  ctx.strokeStyle='#657a7a';ctx.lineWidth=2.2;
  ctx.beginPath();
  ctx.moveTo(x+2,y+h*.06);ctx.lineTo(x+w*.15,y+h*.025);ctx.lineTo(x+w*.2,y+h*.07);
  ctx.moveTo(x+w*.36,y+h*.04);ctx.lineTo(x+w*.51,y+h*.075);ctx.lineTo(x+w*.63,y+h*.04);
  ctx.moveTo(x+w*.96,y+h*.12);ctx.lineTo(x+w*.98,y+h*.28);
  ctx.moveTo(x+w*.97,y+h*.7);ctx.lineTo(x+w*.94,y+h*.88);
  ctx.moveTo(x+w*.08,y+h*.92);ctx.lineTo(x+w*.22,y+h*.95);ctx.lineTo(x+w*.31,y+h*.91);
  ctx.moveTo(x+w*.54,y+h*.95);ctx.lineTo(x+w*.67,y+h*.91);ctx.lineTo(x+w*.79,y+h*.96);
  ctx.stroke();

  // Bright, angular glass shards cling to the broken sides instead of spanning
  // the passage, so the aperture remains visibly clear for the player.
  ctx.fillStyle='rgba(206,239,239,.76)';
  ctx.beginPath();ctx.moveTo(x+w*.13,y+h*.16);ctx.lineTo(x+w*.23,y+h*.1);
  ctx.lineTo(x+w*.2,y+h*.27);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+w*.83,y+h*.33);ctx.lineTo(x+w*.97,y+h*.24);
  ctx.lineTo(x+w*.9,y+h*.45);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+w*.12,y+h*.72);ctx.lineTo(x+w*.25,y+h*.83);
  ctx.lineTo(x+w*.09,y+h*.84);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+w*.73,y+h*.82);ctx.lineTo(x+w*.9,y+h*.92);
  ctx.lineTo(x+w*.78,y+h*.68);ctx.closePath();ctx.fill();
  ctx.restore();
 }
}

const buildingBitmapCache = new WeakMap();
const BUILDING_BITMAP_REFRESH_SECONDS = 0.12;

function getBuildingBitmapSignature(building) {
 return JSON.stringify({
  floors: building.floorYs,
  doors: (building.doors || []).map(door => [door.x, door.floor, door.open, door.width, door.height]),
  chests: (building.chests || []).map(chest => [chest.x, chest.floor, chest.opened]),
  brokenWindows: (building.brokenExteriorWindows || []).map(opening => [opening.localX, opening.passageLocalX, opening.passageWidth, opening.y, opening.w, opening.h]),
  secretRoom: building.secretRoom ? [building.secretRoom.id, building.secretRoom.wallDestroyed, building.secretRoom.wallX, building.secretRoom.portalWidth, building.secretRoom.top, building.secretRoom.bottom] : null,
  decor: building.decor
 });
}

function drawTotenkopfFacilityMarker(building) {
 if (building?.storyFacilityId !== 'totenkopf' || !Number.isFinite(building.x)) return;
 const top = Number.isFinite(building.top) ? building.top : GROUND - 250;
 ctx.save();
 ctx.fillStyle = 'rgba(9,15,18,.84)';
 ctx.fillRect(building.x + 18, top + 8, Math.min(building.w - 36, 206), 18);
 ctx.strokeStyle = '#9b8a63'; ctx.lineWidth = 1; ctx.strokeRect(building.x + 18, top + 8, Math.min(building.w - 36, 206), 18);
 ctx.fillStyle = '#ded2ae'; ctx.font = 'bold 8px Consolas, monospace'; ctx.textAlign = 'left';
 ctx.fillText(`TOTENKOPF // ${String(building.storyLabel || building.storyRole || 'FACILITY').toUpperCase()}`, building.x + 25, top + 20);
 ctx.restore();
}

function drawBuilding(b) {
 // Black Sun Keep has the densest architecture in the game (three floors,
 // arched glass, stair treads, room trim and gothic props). Rasterize that
 // composition once and refresh at 8 Hz for small animated details.
 if (b?.buildingType !== 6 || !document?.createElement || typeof ctx?.drawImage !== 'function') {
  drawBuildingUncached(b);
  drawBrokenExteriorOpenings(b);
  drawTotenkopfFacilityMarker(b);
  drawSecretArchiveEntryHint(ctx, b, player, W, H);
  return;
 }
 if (b.x > W + 180 || b.x + b.w < -40) return;
 const margin = 48;
 const cacheTop = (Number(b.top) || GROUND - 430) - 100;
 const cacheLeft = b.x - margin;
 const cacheWidth = Math.max(1, Math.ceil(b.w + margin * 2));
 const cacheHeight = Math.max(1, Math.ceil(GROUND - cacheTop + 24));
 const signature = getBuildingBitmapSignature(b);
 let entry = buildingBitmapCache.get(b);
 if (!entry || entry.width !== cacheWidth || entry.height !== cacheHeight) {
  const canvas = document.createElement('canvas');
  canvas.width = cacheWidth;
  canvas.height = cacheHeight;
  const cacheContext = canvas.getContext?.('2d');
  if (!cacheContext) {
   drawBuildingUncached(b);
   drawBrokenExteriorOpenings(b);
   drawSecretArchiveEntryHint(ctx, b, player, W, H);
   return;
  }
  entry = { canvas, context: cacheContext, width: cacheWidth, height: cacheHeight,
   signature: null, lastRender: -Infinity };
  buildingBitmapCache.set(b, entry);
 }
 const now = Number.isFinite(gameClock) ? gameClock : 0;
 const needsRefresh = entry.signature !== signature || now < entry.lastRender
  || now - entry.lastRender >= BUILDING_BITMAP_REFRESH_SECONDS;
 if (needsRefresh) {
  const previousContext = ctx;
  ctx = entry.context;
  try {
   ctx.setTransform?.(1, 0, 0, 1, 0, 0);
   ctx.clearRect(0, 0, entry.width, entry.height);
   ctx.save();
   ctx.translate(margin - b.x, 12 - cacheTop);
   drawBuildingUncached(b);
   drawBrokenExteriorOpenings(b);
   ctx.restore();
   entry.signature = signature;
   entry.lastRender = now;
  } finally {
   ctx = previousContext;
  }
 }
 ctx.drawImage(entry.canvas, cacheLeft, cacheTop - 12);
 drawSecretArchiveEntryHint(ctx, b, player, W, H);
}

  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawBarracksDoor( ...args ) { sync(); return drawBarracksDoor(...args); },
    drawTreasureChests( ...args ) { sync(); return drawTreasureChests(...args); },
    drawBuildingDecor( ...args ) { sync(); return drawBuildingDecor(...args); },
    drawBuilding( ...args ) { sync(); return drawBuilding(...args); },
    drawSecretArchivePortal( ...args ) { sync(); return drawSecretArchivePortal(ctx,...args); },
    drawSecretArchivePortalFrame( ...args ) { sync(); return drawSecretArchivePortalFrame(ctx,...args); },
    drawSecretArchiveEntryHint( ...args ) { sync(); return drawSecretArchiveEntryHint(ctx,...args,W,H); } });
}

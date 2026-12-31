import { createCastleSpriteRenderer } from './castle-sprite-renderer.js';
import { getStoryEnvironmentBlend } from '../story/story-environment-progression.js';

/** Source-pixel offset that seats the castle's broad stone plinth on the actual terrain. */
export const STORY_CASTLE_SPRITE_SINK = 50;

/** Stable screen-space castle landmark that shrinks as the campaign travels away. */
export function getStoryCastlePresentation(worldDistance = 0, ground = 590) {
 const distanceValue = Math.max(0, Number(worldDistance) || 0);
 const smooth = value => { const t=Math.max(0,Math.min(1,Number(value)||0)); return t*t*(3-2*t); };
 const recession = smooth(distanceValue / 12000);
 const fade = smooth((distanceValue - 9000) / 5000);
 // Story and Endless share the exact same screen-space castle anchor/baseline.
 return Object.freeze({ x: 160, y: ground, scale: 1.08 * (1 - .86 * recession), opacity: 1 - .48 * fade });
}

/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
export function createWorldRendererSystems({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null, getWorldRenderMode = () => 'canvas' }) {
  let ctx = canvasContext;
  const W = width, H = height, GROUND = ground, PLAYER_X = playerX;
  const document = documentRef;
  const castleSprites = createCastleSpriteRenderer({ ctx: canvasContext, documentRef, getRenderMode: getWorldRenderMode });
  const drawCastleLandmark = (x, baseY, scale = 1) => {
    if (!castleSprites.draw(x, baseY, scale)) drawCastle(x, baseY, scale);
  };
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
  let mode;
  let backgroundCanvas = null;
  let previousStoryZone = null;
  let storyZoneTransition = null;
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
    mode = game.mode || 'endless';
  };

function drawMountain(points,fill,parallax){
 if(!Array.isArray(points)||points.length<3)return;
 const off=(worldOffset*parallax)%1500;
 const repeats=[];
 for(let i=-1;i<5;i++)repeats.push(i*390-off);
 const peaks=[];
 for(let i=1;i<points.length-1;i++){
  if(points[i][1]<points[i-1][1]&&points[i][1]<points[i+1][1])peaks.push(i);
 }
 const traceSilhouette=()=>{
  ctx.beginPath();ctx.moveTo(-100,GROUND);
  for(const base of repeats)for(const [dx,dy] of points)ctx.lineTo(base+dx,dy);
  ctx.lineTo(W+100,GROUND);ctx.closePath();
 };
 // Solid alpine silhouette, then clip all geological details to its profile.
 ctx.fillStyle=fill;traceSilhouette();ctx.fill();
 ctx.save();traceSilhouette();ctx.clip();
 for(const base of repeats){
  for(const peakIndex of peaks){
   const [lx,ly]=points[peakIndex-1], [px,py]=points[peakIndex], [rx,ry]=points[peakIndex+1];
   const leftShoulder=[lx+(px-lx)*.48,ly+(py-ly)*.48];
   const rightShoulder=[px+(rx-px)*.56,py+(ry-py)*.56];
   // Broad light and shadow facets give each summit a recognisable rock face.
   ctx.globalAlpha=.20;ctx.fillStyle='#c4d0d2';ctx.beginPath();
   ctx.moveTo(base+px,py);ctx.lineTo(base+leftShoulder[0],leftShoulder[1]);
   ctx.lineTo(base+px-9,GROUND);ctx.lineTo(base+lx,GROUND);ctx.closePath();ctx.fill();
   ctx.globalAlpha=.24;ctx.fillStyle='#172431';ctx.beginPath();
   ctx.moveTo(base+px,py);ctx.lineTo(base+rightShoulder[0],rightShoulder[1]);
   ctx.lineTo(base+rx,GROUND);ctx.lineTo(base+px+9,GROUND);ctx.closePath();ctx.fill();

   // Broken snow cornices and exposed ice along both sides of the ridge.
   const snowLeft=px-(px-lx)*.20, snowLeftY=py+(ly-py)*.20;
   const snowRight=px+(rx-px)*.19, snowRightY=py+(ry-py)*.19;
   ctx.globalAlpha=.82;ctx.fillStyle='#dce6e5';ctx.beginPath();
   ctx.moveTo(base+snowLeft,snowLeftY);ctx.lineTo(base+px-9,py+16);
   ctx.lineTo(base+px-2,py+5);ctx.lineTo(base+px+5,py+19);
   ctx.lineTo(base+px+12,py+10);ctx.lineTo(base+snowRight,snowRightY);
   ctx.lineTo(base+px+5,py+28);ctx.lineTo(base+px-10,py+31);ctx.closePath();ctx.fill();
   ctx.globalAlpha=.52;ctx.strokeStyle='#f1f4ec';ctx.lineWidth=2;ctx.beginPath();
   ctx.moveTo(base+snowLeft+5,snowLeftY+4);ctx.lineTo(base+px-2,py+10);
   ctx.lineTo(base+px+8,py+22);ctx.stroke();

   // Fine diagonal strata and gullies break up the large flat colour planes.
   ctx.globalAlpha=.25;ctx.strokeStyle='#c0c9c7';ctx.lineWidth=1.35;
   for(let layer=0;layer<3;layer++){
    const y=py+48+layer*36;
    ctx.beginPath();ctx.moveTo(base+px-42-layer*11,y);
    ctx.lineTo(base+px-19,y+8);ctx.lineTo(base+px+9,y+5);
    ctx.lineTo(base+px+31+layer*9,y+18);ctx.stroke();
   }
   ctx.globalAlpha=.18;ctx.strokeStyle='#101b25';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(base+px+18,py+35);ctx.lineTo(base+px+31,py+77);
   ctx.lineTo(base+px+48,py+111);ctx.stroke();
  }
 }
 // Cold atmospheric bands and distant glacier seams run across the full range.
 ctx.globalAlpha=.16;ctx.strokeStyle='#d5dfe0';ctx.lineWidth=2;
 for(let band=0;band<3;band++){
  ctx.beginPath();
  for(let x=-100;x<=W+100;x+=42){
   const y=315+band*34+Math.sin((x+off*.4)*.012+band)*9;
   if(x===-100)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.stroke();
 }
 ctx.restore();
}

function drawCastle(x,baseY,scale=1){
 ctx.save();ctx.translate(x,baseY);ctx.scale(scale,scale);
 const stone='#343b40',lit='#687176',shadow='#1b252d',roof='#252d39',roofEdge='#70777a',warm='#d49a55';
 // Distant lower curtain wall and the fortified approach bridge.
 ctx.fillStyle='#18232c';ctx.beginPath();ctx.moveTo(12,-4);ctx.lineTo(58,-82);ctx.lineTo(135,-111);ctx.lineTo(205,-82);ctx.lineTo(260,-118);ctx.lineTo(340,-88);ctx.lineTo(430,-116);ctx.lineTo(520,-82);ctx.lineTo(620,-108);ctx.lineTo(760,-58);ctx.lineTo(812,-4);ctx.closePath();ctx.fill();
 const wallGrad=ctx.createLinearGradient(0,-180,0,0);wallGrad.addColorStop(0,'#566168');wallGrad.addColorStop(.48,'#35414a');wallGrad.addColorStop(1,'#202b33');
 ctx.fillStyle=wallGrad;ctx.fillRect(66,-166,694,166);
 ctx.fillStyle='#768087';ctx.fillRect(65,-169,696,8);ctx.fillStyle='#1c2730';ctx.fillRect(65,-158,696,8);
 // Deep-set wall panels, masonry joints and impact scars.
 for(let row=0;row<5;row++){
  const yy=-145+row*29,offset=row%2?34:0;
  for(let bx=76-offset;bx<752;bx+=68){
   ctx.strokeStyle=row%2?'#59646a':'#4c585f';ctx.lineWidth=1;ctx.strokeRect(bx,yy,61,24);
   ctx.fillStyle='rgba(9,16,22,.18)';ctx.fillRect(bx+3,yy+3,55,2);
  }
 }
 // Keep block: tall central residence with steep gables and a stepped roof silhouette.
 ctx.fillStyle=shadow;ctx.fillRect(284,-386,260,386);
 ctx.fillStyle=stone;ctx.fillRect(298,-374,232,374);
 ctx.fillStyle='#59646b';ctx.fillRect(300,-374,228,7);ctx.fillStyle='#202b34';ctx.fillRect(306,-361,216,13);
 ctx.fillStyle='#283440';ctx.beginPath();ctx.moveTo(266,-368);ctx.lineTo(338,-454);ctx.lineTo(472,-454);ctx.lineTo(560,-368);ctx.closePath();ctx.fill();
 ctx.fillStyle='#48535c';ctx.beginPath();ctx.moveTo(282,-370);ctx.lineTo(344,-443);ctx.lineTo(468,-443);ctx.lineTo(544,-370);ctx.closePath();ctx.fill();
 ctx.strokeStyle=roofEdge;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(282,-370);ctx.lineTo(344,-443);ctx.lineTo(468,-443);ctx.lineTo(544,-370);ctx.stroke();
 // Snow ridges and broken slate courses on the main roof.
 ctx.strokeStyle='#a8b2b2';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(344,-442);ctx.lineTo(357,-427);ctx.lineTo(458,-427);ctx.lineTo(470,-442);ctx.stroke();
 for(let row=0;row<5;row++){const yy=-421+row*13;ctx.strokeStyle='rgba(17,26,34,.55)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(330+row*7,yy);ctx.lineTo(486-row*7,yy);ctx.stroke();}
 // Rear chapel spire rises above the keep.
 ctx.fillStyle='#26313b';ctx.beginPath();ctx.moveTo(382,-447);ctx.lineTo(405,-568);ctx.lineTo(430,-447);ctx.closePath();ctx.fill();
 ctx.fillStyle='#56636b';ctx.beginPath();ctx.moveTo(390,-452);ctx.lineTo(405,-558);ctx.lineTo(422,-452);ctx.closePath();ctx.fill();
 ctx.fillStyle='#9aa5a4';ctx.fillRect(402,-569,6,18);ctx.fillStyle='#b5a16e';ctx.fillRect(400,-575,10,5);
 // Side wings with stepped gables, roof dormers and chimney stacks.
 for(const wing of [{x:102,w:190,y:-242},{x:542,w:190,y:-260}]){
  ctx.fillStyle='#202b33';ctx.fillRect(wing.x,wing.y,wing.w,-wing.y);
  ctx.fillStyle='#414d55';ctx.fillRect(wing.x+8,wing.y+8,wing.w-16,-wing.y-8);
  ctx.fillStyle=roof;ctx.beginPath();ctx.moveTo(wing.x-18,wing.y+12);ctx.lineTo(wing.x+42,wing.y-72);ctx.lineTo(wing.x+wing.w*.52,wing.y-108);ctx.lineTo(wing.x+wing.w-38,wing.y-72);ctx.lineTo(wing.x+wing.w+16,wing.y+12);ctx.closePath();ctx.fill();
  ctx.strokeStyle=roofEdge;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(wing.x-12,wing.y+10);ctx.lineTo(wing.x+wing.w*.52,wing.y-102);ctx.lineTo(wing.x+wing.w+10,wing.y+10);ctx.stroke();
  for(let wx=wing.x+30;wx<wing.x+wing.w-22;wx+=46){ctx.fillStyle='#121c25';ctx.fillRect(wx,wing.y+45,17,34);ctx.fillStyle=warm;ctx.globalAlpha=.5;ctx.fillRect(wx+5,wing.y+54,7,17);ctx.globalAlpha=1;}
 }
 // Four defensive towers: polygonal stone shafts, machicolations, conical slate roofs.
 const towers=[{x:52,y:-226,w:104,h:226},{x:206,y:-295,w:84,h:295},{x:535,y:-304,w:92,h:304},{x:704,y:-204,w:96,h:204}];
 for(let ti=0;ti<towers.length;ti++){
  const t=towers[ti];
  ctx.fillStyle='#1a252e';ctx.fillRect(t.x-7,t.y+5,t.w+14,-t.y);
  ctx.fillStyle=ti%2?'#4b565e':'#3d4951';ctx.fillRect(t.x,t.y,t.w,-t.y);
  ctx.fillStyle='#6e797e';ctx.fillRect(t.x-5,t.y-4,t.w+10,9);ctx.fillStyle='#202b34';ctx.fillRect(t.x-8,t.y+8,t.w+16,8);
  ctx.fillStyle=roof;ctx.beginPath();ctx.moveTo(t.x-14,t.y+2);ctx.lineTo(t.x+t.w*.5,t.y-92-(ti%2)*12);ctx.lineTo(t.x+t.w+14,t.y+2);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#849093';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(t.x-9,t.y+1);ctx.lineTo(t.x+t.w*.5,t.y-86-(ti%2)*12);ctx.lineTo(t.x+t.w+9,t.y+1);ctx.stroke();
  ctx.fillStyle='#a8b1ae';ctx.fillRect(t.x+t.w*.5-2,t.y-99-(ti%2)*12,4,11);
  for(let yy=t.y+36;yy<-18;yy+=49){ctx.fillStyle='#121c25';ctx.beginPath();ctx.moveTo(t.x+t.w*.5-8,yy+17);ctx.lineTo(t.x+t.w*.5-8,yy+6);ctx.quadraticCurveTo(t.x+t.w*.5,yy-7,t.x+t.w*.5+8,yy+6);ctx.lineTo(t.x+t.w*.5+8,yy+17);ctx.closePath();ctx.fill();ctx.fillStyle=warm;ctx.globalAlpha=.6;ctx.fillRect(t.x+t.w*.5-3,yy+5,6,10);ctx.globalAlpha=1;}
  // Corbels beneath the parapet.
  ctx.fillStyle='#7a8587';for(let bx=t.x+8;bx<t.x+t.w-4;bx+=18)ctx.fillRect(bx,t.y+12,7,8);
 }
 // Battlements and narrow watch slits along the wall walk.
 ctx.fillStyle='#566168';ctx.fillRect(66,-178,694,13);ctx.fillStyle='#28343d';
 for(let bx=74;bx<754;bx+=28){ctx.fillRect(bx,-190,15,20);}
 for(let bx=94;bx<744;bx+=58){ctx.fillStyle='#111b24';ctx.fillRect(bx,-133,9,32);ctx.fillStyle='#566168';ctx.fillRect(bx-3,-136,15,5);}
 // Gatehouse with pointed arch, recessed portcullis, chains and flanking buttresses.
 ctx.fillStyle='#141f28';ctx.fillRect(354,-166,130,166);
 ctx.fillStyle='#59646a';ctx.beginPath();ctx.moveTo(340,0);ctx.lineTo(340,-92);ctx.quadraticCurveTo(340,-176,419,-176);ctx.quadraticCurveTo(498,-176,498,-92);ctx.lineTo(498,0);ctx.closePath();ctx.fill();
 ctx.fillStyle='#0a131b';ctx.beginPath();ctx.moveTo(365,0);ctx.lineTo(365,-86);ctx.quadraticCurveTo(365,-151,419,-151);ctx.quadraticCurveTo(473,-151,473,-86);ctx.lineTo(473,0);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#87918d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(354,-3);ctx.lineTo(354,-88);ctx.quadraticCurveTo(354,-166,419,-166);ctx.quadraticCurveTo(484,-166,484,-88);ctx.lineTo(484,-3);ctx.stroke();
 ctx.strokeStyle='#78858a';ctx.lineWidth=3;for(let gx=374;gx<474;gx+=13){ctx.beginPath();ctx.moveTo(gx,-2);ctx.lineTo(gx,-115);ctx.stroke();}
 ctx.strokeStyle='#9b9e91';ctx.lineWidth=2;for(const cx of [378,460]){ctx.beginPath();ctx.moveTo(cx,-166);ctx.lineTo(cx,-181);ctx.stroke();ctx.fillStyle='#a8a18d';ctx.beginPath();ctx.arc(cx,-184,4,0,Math.PI*2);ctx.fill();}
 // Narrow gothic windows are clipped to the keep facade. Their bounds never
 // extend beyond masonry into rooflines, banners, towers or the sky.
 ctx.save();ctx.beginPath();ctx.rect(298,-374,232,374);ctx.clip();
 for(let wx=316;wx<=504;wx+=43){for(let wy=-344;wy<-190;wy+=48){
  ctx.fillStyle='#111b24';ctx.beginPath();ctx.moveTo(wx,wy+26);ctx.lineTo(wx,wy+9);ctx.quadraticCurveTo(wx+10,wy-7,wx+20,wy+9);ctx.lineTo(wx+20,wy+26);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d7a15b';ctx.globalAlpha=.56+.12*Math.sin(gameClock*1.7+wx+wy);ctx.fillRect(wx+7,wy+9,6,15);ctx.globalAlpha=1;
  ctx.strokeStyle='#849092';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(wx+10,wy+2);ctx.lineTo(wx+10,wy+26);ctx.stroke();
 }}
 ctx.restore();
 // Additional arrow slits and stone ribs reinforce the layered Alpine keep facade.
 ctx.strokeStyle='#778187';ctx.lineWidth=3;for(const bx of [308,520]){ctx.beginPath();ctx.moveTo(bx,-356);ctx.lineTo(bx,-8);ctx.stroke();}
 ctx.fillStyle='#202b33';for(const bx of [326,492])for(const by of [-164,-112,-60]){ctx.fillRect(bx,by,8,25);ctx.fillStyle='#667177';ctx.fillRect(bx-2,by-3,12,4);ctx.fillStyle='#202b33';}
 // Historical German Empire black-white-red horizontal tricolour banners.
 // The flags carry no emblem or additional political insignia.
 for(const bx of [174,640]){
  ctx.strokeStyle='#aab0a7';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(bx,-252);ctx.lineTo(bx,-328);ctx.stroke();
  ctx.save();ctx.beginPath();ctx.moveTo(bx+2,-326);ctx.lineTo(bx+50,-320);ctx.lineTo(bx+43,-281);ctx.lineTo(bx+2,-286);ctx.closePath();ctx.clip();
  ctx.fillStyle='#17191a';ctx.fillRect(bx+1,-330,52,17);
  ctx.fillStyle='#ece8dc';ctx.fillRect(bx+1,-313,52,17);
  ctx.fillStyle='#9c2927';ctx.fillRect(bx+1,-296,52,17);
  ctx.globalAlpha=.16;ctx.fillStyle='#080d10';ctx.beginPath();ctx.moveTo(bx+1,-330);ctx.lineTo(bx+12,-328);ctx.lineTo(bx+7,-282);ctx.lineTo(bx+1,-286);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  ctx.strokeStyle='#c4ad7d';ctx.lineWidth=1.5;ctx.strokeRect(bx+2,-326,47,43);ctx.restore();
 }
 // Snow on windward roof edges, rubble and damaged masonry.
 ctx.fillStyle='#b9c2bf';ctx.globalAlpha=.72;ctx.fillRect(297,-376,232,4);ctx.fillRect(102,-244,188,4);ctx.fillRect(542,-262,188,4);ctx.globalAlpha=1;
 ctx.strokeStyle='#171f25';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(128,-88);ctx.lineTo(144,-74);ctx.lineTo(137,-57);ctx.lineTo(153,-42);ctx.moveTo(581,-192);ctx.lineTo(568,-174);ctx.lineTo(579,-158);ctx.stroke();
 for(const [rx,ry] of [[242,-32],[260,-22],[528,-28],[545,-18],[74,-12],[782,-10]]){ctx.fillStyle='#697278';ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx+11,ry-8);ctx.lineTo(rx+23,ry-2);ctx.lineTo(rx+17,ry+6);ctx.closePath();ctx.fill();}
 // Rocky Alpine foundation and stepped forecourt anchor the castle to the ridge.
 ctx.fillStyle='#202b32';ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(42,-31);ctx.lineTo(96,-19);ctx.lineTo(154,-43);ctx.lineTo(218,-18);ctx.lineTo(280,-34);ctx.lineTo(344,-15);ctx.lineTo(418,-27);ctx.lineTo(486,-11);ctx.lineTo(552,-35);ctx.lineTo(624,-18);ctx.lineTo(692,-29);ctx.lineTo(760,-12);ctx.lineTo(820,-4);ctx.closePath();ctx.fill();
 ctx.fillStyle='#59646a';for(const [rx,ry,rw,rh] of [[25,-25,62,8],[142,-31,49,7],[258,-23,68,8],[488,-25,58,7],[642,-25,74,8]]){ctx.fillRect(rx,ry,rw,rh);ctx.fillStyle='#89918e';ctx.fillRect(rx+4,ry,rw-12,2);ctx.fillStyle='#59646a';}
 // Torch sconces illuminate the gateway and lower curtain wall.
 for(const tx of [312,526,112,710]){const glow=ctx.createRadialGradient(tx,-52,2,tx,-52,42);glow.addColorStop(0,'rgba(246,181,93,.42)');glow.addColorStop(1,'rgba(232,141,49,0)');ctx.fillStyle=glow;ctx.fillRect(tx-44,-98,88,92);ctx.fillStyle='#d88e45';ctx.fillRect(tx-3,-62,6,16);ctx.fillStyle='#ffd18a';ctx.fillRect(tx-1,-67,3,8);}
 ctx.fillStyle='#111a22';ctx.fillRect(0,-4,820,7);
 ctx.restore();
}

function drawBackgroundStatic(){
 const sky=ctx.createLinearGradient(0,0,0,GROUND);sky.addColorStop(0,'#101b2b');sky.addColorStop(.52,'#455562');sky.addColorStop(1,'#879096');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const moon=ctx.createRadialGradient(1030,108,8,1030,108,150);moon.addColorStop(0,'#f0e8d4aa');moon.addColorStop(1,'#e2e6ed00');ctx.fillStyle=moon;ctx.fillRect(860,-40,340,300);ctx.fillStyle='#d7d7c5';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(1030,108,31,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 // Distant alpine silhouettes and the receding castle landmark are drawn in the parallax pass.
 for(let i=-1;i<6;i++){let x=i*360;ctx.fillStyle='#29343c';ctx.fillRect(x,385,260,GROUND-385);ctx.fillStyle='#66747a';ctx.fillRect(x+16,385,210,8);ctx.fillStyle='#3b484e';ctx.fillRect(x+35,397,5,GROUND-397);ctx.fillRect(x+228,397,5,GROUND-397);}
 // Broken stone causeway: irregular flagstones, chipped edges, rubble and dark joints.
 ctx.fillStyle='#55564e';ctx.fillRect(0,GROUND-8,W,18);
 ctx.fillStyle='#777363';ctx.fillRect(0,GROUND-5,W,7);
 ctx.fillStyle='#353a39';ctx.fillRect(0,GROUND+8,W,H-GROUND-8);
 ctx.fillStyle='#242b2b';ctx.fillRect(0,GROUND+12,W,H-GROUND-12);
 const stoneOffset=(worldOffset*.82)%126;
 for(let row=0;row<3;row++){
  const y0=GROUND+15+row*43,shift=row%2?63:0;
  for(let x=-126-shift-stoneOffset;x<W+130;x+=126){
   const w=88+((Math.floor((x+stoneOffset+126)/126)*17+row*13)%32),h=32+(row%2)*5;
   ctx.fillStyle=['#555b58','#62635b','#484f4e','#6b685d'][(Math.floor((x+stoneOffset+126)/126)+row)%4];
   ctx.beginPath();ctx.moveTo(x+5,y0+3);ctx.lineTo(x+17,y0);ctx.lineTo(x+w-8,y0+2);ctx.lineTo(x+w,y0+12);ctx.lineTo(x+w-5,y0+h);ctx.lineTo(x+12,y0+h-2);ctx.lineTo(x,y0+h-12);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#252d2d';ctx.lineWidth=3;ctx.stroke();
   ctx.strokeStyle='#858174';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+17,y0+4);ctx.lineTo(x+w-12,y0+5);ctx.moveTo(x+9,y0+h-10);ctx.lineTo(x+24,y0+h-4);ctx.stroke();
   // Chips and fractures on the stone surface.
   ctx.fillStyle='#292f2e';ctx.beginPath();ctx.moveTo(x+w*.55,y0+8);ctx.lineTo(x+w*.61,y0+17);ctx.lineTo(x+w*.57,y0+24);ctx.lineTo(x+w*.66,y0+30);ctx.lineTo(x+w*.63,y0+31);ctx.lineTo(x+w*.53,y0+24);ctx.lineTo(x+w*.58,y0+16);ctx.closePath();ctx.fill();
   ctx.fillStyle='#898575';ctx.fillRect(x+30,y0+11,7,3);ctx.fillRect(x+w-24,y0+h-9,9,3);
  }
 }
 // Loose masonry along the shoulder and foreground.
 for(let i=0;i<48;i++){
  const x=((i*79-worldOffset*1.1)%(W+90)+W+90)%(W+90)-45;
  const yy=GROUND+18+(i%4)*38; // stable deterministic placement
  ctx.fillStyle=i%3?'#777466':'#444b49';ctx.beginPath();ctx.moveTo(x,yy+5);ctx.lineTo(x+7+(i%5),yy);ctx.lineTo(x+15,yy+4);ctx.lineTo(x+11,yy+10);ctx.lineTo(x+2,yy+9);ctx.closePath();ctx.fill();
 }
 ctx.fillStyle='#11191d';ctx.fillRect(0,H-8,W,8);
}

function buildBackgroundCache(){
 if(backgroundCanvas)return;backgroundCanvas=document.createElement('canvas');backgroundCanvas.width=W;backgroundCanvas.height=H;
 const mainCtx=ctx,oldOffset=worldOffset,oldClock=gameClock;ctx=backgroundCanvas.getContext('2d',{alpha:false});worldOffset=0;gameClock=0;drawBackgroundStatic();ctx=mainCtx;worldOffset=oldOffset;gameClock=oldClock;
}

function selectStoryBackgroundZone(gameMode, worldDistance, storyRiverState = null) {
 if (gameMode !== 'story') return 'endless';
 const d = Math.max(0, Number(worldDistance) || 0);
 if (d >= 8420 && storyRiverState?.riverCrossed === true) return 'sawmill';
 if (d >= 6900) return 'river';
 if (d >= 5750) return 'perimeter';
 return 'castle';
}

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const smoothStep01 = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };


function drawStorySky(base = '#121d25', horizon = '#63727a') {
 const sky=ctx.createLinearGradient(0,0,0,GROUND);sky.addColorStop(0,base);sky.addColorStop(.62,horizon);sky.addColorStop(1,'#343f3b');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const moon=ctx.createRadialGradient(W*.78,96,6,W*.78,96,136);moon.addColorStop(0,'rgba(215,218,206,.24)');moon.addColorStop(1,'rgba(215,218,206,0)');ctx.fillStyle=moon;ctx.fillRect(W*.62,0,W*.32,240);
}

function drawStoryForestLine(seedOffset = 0, dark = '#20302d') {
 // Layered Alpine spruce silhouettes: tapered boughs, visible trunks and
 // alternating depth planes replace the old round, lollipop-shaped crowns.
 for(let i=0;i<18;i++){
  const x=((i*137-worldOffset*.13+seedOffset)%(W+180)+W+180)%(W+180)-90;
  const h=82+(i%5)*22,base=GROUND-6,top=base-h;
  ctx.fillStyle='#171f20';ctx.fillRect(x-3,top+h*.46,6,h*.54);
  for(let tier=0;tier<5;tier++){
   const yy=top+12+tier*(h*.15),half=11+tier*5.7;
   ctx.fillStyle=(i+tier)%3===0?'#34483a':dark;
   ctx.beginPath();ctx.moveTo(x,yy-15);ctx.lineTo(x-half,yy+18);ctx.lineTo(x-half*.55,yy+14);ctx.lineTo(x-half*.9,yy+31);ctx.lineTo(x+half*.9,yy+31);ctx.lineTo(x+half*.55,yy+14);ctx.lineTo(x+half,yy+18);ctx.closePath();ctx.fill();
   ctx.strokeStyle='rgba(113,137,104,.22)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,yy-8);ctx.lineTo(x-half*.55,yy+21);ctx.moveTo(x,yy-8);ctx.lineTo(x+half*.55,yy+21);ctx.stroke();
  }
  ctx.fillStyle='rgba(8,15,16,.22)';ctx.fillRect(x-1,top+24,2,h*.7);
 }
}
function drawStoryRocketYardBackdrop(){
 const destroyed = game?.storyRocketYardDestroyed === true;
 const phase = ((worldOffset * .075) % 372 + 372) % 372;
 // The launch compound sits behind the defensive wall. Its gantries and V2
 // silhouettes remain visible on arrival, rather than appearing only when the
 // player reaches the command building in the foreground.
 const hallX = 84 - phase;
 ctx.save();
 ctx.fillStyle = destroyed ? '#202b30' : '#263940';
 ctx.fillRect(hallX - 56, GROUND - 300, W + 190, 166);
 ctx.fillStyle = destroyed ? '#39413d' : '#56645f';
 ctx.fillRect(hallX - 64, GROUND - 308, W + 206, 12);
 ctx.fillStyle = '#172328';
 for(let x=hallX-24;x<W+180;x+=86){
  ctx.fillRect(x,GROUND-289,52,124);
  ctx.fillStyle = destroyed ? '#3d3932' : '#7b6e53';
  ctx.fillRect(x+6,GROUND-276,3,102);
  ctx.fillStyle = '#172328';
 }
 const rocketXs = [hallX + 104, hallX + 418, hallX + 732, hallX + 1046];
 rocketXs.forEach((rx,index)=>{
  const towerTop = GROUND - 378 + (index%2)*18;
  const towerW = 72;
  // Armoured launch sleeve and its overhead service gantry stay after sabotage.
  ctx.fillStyle = destroyed ? '#343d3a' : '#34464b';
  ctx.fillRect(rx-24, towerTop+70, towerW+48, 190);
  ctx.fillStyle = destroyed ? '#5d6258' : '#7c8980';
  ctx.fillRect(rx-31, towerTop+64, towerW+62, 9);
  ctx.fillStyle = '#111c21';
  ctx.fillRect(rx-12, towerTop+81, towerW+24, 164);
  ctx.strokeStyle = destroyed ? '#62594d' : '#9a9e8d';
  ctx.lineWidth = 3;
  ctx.strokeRect(rx-12, towerTop+81, towerW+24, 164);
  ctx.strokeStyle = '#6f7d78';ctx.lineWidth=4;
  ctx.beginPath();ctx.moveTo(rx-42,towerTop+44);ctx.lineTo(rx+42,towerTop+44);
  ctx.moveTo(rx-34,towerTop+44);ctx.lineTo(rx-34,towerTop+78);
  ctx.moveTo(rx+34,towerTop+44);ctx.lineTo(rx+34,towerTop+78);ctx.stroke();
  if(!destroyed){
   // Readable V2 profile: nose, long casing, service bands and lower fins.
   const rocketTop = towerTop - 16;
   ctx.fillStyle = '#78847b';ctx.fillRect(rx-17,rocketTop+40,34,168);
   ctx.fillStyle = '#a1a696';ctx.fillRect(rx-10,rocketTop+47,5,148);
   ctx.fillStyle = '#4d5b59';ctx.beginPath();ctx.moveTo(rx-17,rocketTop+42);ctx.lineTo(rx,rocketTop+4);ctx.lineTo(rx+17,rocketTop+42);ctx.closePath();ctx.fill();
   ctx.fillStyle = '#9b7c52';ctx.fillRect(rx-18,rocketTop+86,36,5);ctx.fillRect(rx-18,rocketTop+166,36,5);
   ctx.fillStyle = '#576761';ctx.beginPath();ctx.moveTo(rx-17,rocketTop+178);ctx.lineTo(rx-34,rocketTop+218);ctx.lineTo(rx-12,rocketTop+209);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(rx+17,rocketTop+178);ctx.lineTo(rx+34,rocketTop+218);ctx.lineTo(rx+12,rocketTop+209);ctx.closePath();ctx.fill();
   ctx.fillStyle = '#d29c58';ctx.fillRect(rx-4,rocketTop+194,8,7);
   ctx.fillStyle = '#b7c6bb';ctx.fillRect(rx-2,rocketTop+116,4,22);
  }else{
   // The missile is broken and leaning against the still-standing launch sleeve.
   ctx.save();ctx.translate(rx+4,towerTop+168);ctx.rotate(index%2===0?.78:-.68);
   ctx.fillStyle='#202728';ctx.fillRect(-18,-124,36,145);
   ctx.fillStyle='#4b514a';ctx.fillRect(-11,-118,6,128);
   ctx.fillStyle='#6b6656';ctx.fillRect(-19,-76,38,5);
   ctx.fillStyle='#171f21';ctx.beginPath();ctx.moveTo(-18,-124);ctx.lineTo(0,-158);ctx.lineTo(18,-124);ctx.closePath();ctx.fill();
   ctx.fillStyle='#171f21';ctx.beginPath();ctx.moveTo(-18,1);ctx.lineTo(-34,28);ctx.lineTo(-10,19);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(18,1);ctx.lineTo(34,28);ctx.lineTo(10,19);ctx.closePath();ctx.fill();
   ctx.restore();
   ctx.fillStyle='rgba(16,21,22,.55)';ctx.fillRect(rx-42,towerTop+58,84,12);
   // Low smoke and ember flecks mark destroyed hardware without hiding the base.
   for(let puff=0;puff<3;puff++){
    const px=rx-8+puff*18,py=towerTop+26-puff*16;
    ctx.globalAlpha=.22-puff*.045;ctx.fillStyle='#768078';ctx.beginPath();ctx.ellipse(px,py,22-puff*3,11-puff, -.25,0,Math.PI*2);ctx.fill();
   }
   ctx.globalAlpha=1;
   ctx.fillStyle='#b07846';ctx.fillRect(rx+20,towerTop+192,5,3);
  }
  ctx.fillStyle = destroyed ? '#6d6653' : '#d09c58';
  ctx.fillRect(rx-27, GROUND-151, 54, 4);
 });
 ctx.restore();
}

function drawStoryPerimeterBackdrop(){
 drawStorySky('#111b22','#52636a');
 drawMountain([[0,410],[72,324],[144,374],[220,268],[305,362],[392,246]],'#34464e',.07);
 drawMountain([[0,432],[120,348],[210,388],[342,301],[465,390]],'#263a40',.12);
 drawStoryRocketYardBackdrop();
 // A distant perimeter wall, two watch towers and a checkpoint floodlight
 // identify the outer compound while the small fixed-anchor castle recedes beyond it.
 ctx.fillStyle='#273239';ctx.fillRect(0,GROUND-142,W,142);
 for(let i=-1;i<5;i++){
  const x=i*360-((worldOffset*.22)%360);
  ctx.fillStyle='#354247';ctx.fillRect(x,GROUND-194,290,52);
  ctx.fillStyle='#596568';ctx.fillRect(x-6,GROUND-198,302,8);
  for(let k=0;k<8;k++){ctx.fillStyle='#202b30';ctx.fillRect(x+12+k*36,GROUND-212,19,17);}
  for(const tx of [x+34,x+246]){ctx.fillStyle='#172226';ctx.fillRect(tx,GROUND-262,14,68);ctx.fillStyle='#748078';ctx.fillRect(tx-8,GROUND-269,30,8);ctx.fillStyle='#d5a35b';ctx.fillRect(tx+4,GROUND-249,4,8);}
  ctx.fillStyle='#11191d';ctx.fillRect(x+94,GROUND-128,84,86);ctx.fillStyle='rgba(132,168,173,.28)';ctx.fillRect(x+103,GROUND-120,66,34);
 }
 // Wet gravel shoulder and scattered anti-vehicle obstacles.
 ctx.fillStyle='#39403b';ctx.fillRect(0,GROUND-12,W,12);ctx.fillStyle='#202a2a';ctx.fillRect(0,GROUND,W,H-GROUND);
 for(let i=0;i<16;i++){const x=((i*109-worldOffset*.72)%(W+40)+W+40)%(W+40)-20;ctx.fillStyle=i%2?'#6a6658':'#484f4a';ctx.beginPath();ctx.moveTo(x,GROUND-12);ctx.lineTo(x+10,GROUND-43);ctx.lineTo(x+19,GROUND-12);ctx.closePath();ctx.fill();}
}

function drawStoryRiverBackdrop(){
 drawStorySky('#101a27','#52616b');
 drawMountain([[0,420],[65,330],[134,382],[224,268],[304,362],[400,249]],'#344650',.06);
 drawMountain([[0,432],[96,345],[194,386],[304,294],[420,405]],'#293a43',.1);
 const gap = obstacles.find(item=>item?.id==='chapter1-river-gap'&&!item.dead);
 const water = obstacles.find(item=>item?.id==='chapter1-river-water'&&!item.dead);
 const gapLeft = gap?.x ?? W*.62;
 const gapRight = gap ? gap.x + gap.w : W*.99;
 const waterTop = water?.y ?? GROUND + 24;
 // A deep, open gorge replaces the old continuous road slab. Solid earth is
 // drawn only on the banks; there is no ground polygon above the water channel.
 // Do not paint a full-width ground slab beneath the player: that was the
 // invisible road which made Blazkowicz appear to run across the river. The
 // channel is open air down to the lower water plane; only the two banks get soil.
 const bankFill=(left,right)=>{
  const a=Math.max(0,left),b=Math.min(W,right);
  if(b<=a)return;
  ctx.fillStyle='#3f443a';ctx.fillRect(a,GROUND-38,b-a,38);
  ctx.fillStyle='#59604c';ctx.fillRect(a,GROUND-38,b-a,7);
  ctx.fillStyle='#202a29';ctx.fillRect(a,GROUND,b-a,H-GROUND);
  ctx.fillStyle='#6b7058';ctx.fillRect(a,GROUND-4,b-a,4);
 };
 bankFill(-Infinity,gapLeft);
 bankFill(gapRight,Infinity);
 // The cliff walls descend below the road line into a dark, rocky basin.
 const drawCliff=(edge,near)=>{
  if(edge < -100 || edge > W+100)return;
  const direction=near?1:-1;
  const base=edge+direction*138;
  ctx.fillStyle='#343b39';ctx.beginPath();ctx.moveTo(edge,GROUND-38);
  ctx.lineTo(edge+direction*28,GROUND+18);ctx.lineTo(edge+direction*48,waterTop+42);
  ctx.lineTo(base,waterTop+76);ctx.lineTo(base, H);ctx.lineTo(edge,H);ctx.closePath();ctx.fill();
  ctx.fillStyle='#566052';ctx.beginPath();ctx.moveTo(edge,GROUND-38);ctx.lineTo(edge+direction*28,GROUND+18);
  ctx.lineTo(edge+direction*38,GROUND+26);ctx.lineTo(edge+direction*9,GROUND-34);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#7d8069';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(edge,GROUND-35);ctx.lineTo(edge+direction*24,GROUND+14);ctx.stroke();
  for(let i=0;i<5;i++){
   const rx=edge+direction*(42+i*17),ry=GROUND+56+i*29;
   ctx.fillStyle=i%2?'#555b50':'#444d49';ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx+direction*12,ry-15);ctx.lineTo(rx+direction*31,ry+8);ctx.closePath();ctx.fill();
  }
 };
 drawCliff(gapLeft,true);drawCliff(gapRight,false);
 if(water){
  const gx=Math.max(0,water.x),gw=Math.max(0,Math.min(W,water.x+water.w)-gx);
  if(gw>0){
   const waterGradient=ctx.createLinearGradient(0,waterTop,0,H);
   waterGradient.addColorStop(0,'#1b303a');waterGradient.addColorStop(.18,'#193440');waterGradient.addColorStop(.6,'#102733');waterGradient.addColorStop(1,'#071720');
   ctx.fillStyle=waterGradient;ctx.fillRect(gx,waterTop,gw,H-waterTop);
   // Reflections are confined to the low water plane, far beneath the deck.
   const t=(gameClock||0)*.32;
   for(let layer=0;layer<5;layer++){
    ctx.globalAlpha=.22-layer*.028;ctx.strokeStyle=layer%2?'#64838c':'#a0a9a0';ctx.lineWidth=layer===4?1:1.6;ctx.beginPath();
    const begin=Math.max(gx,water.x-20),finish=Math.min(gx+gw,water.x+water.w+20);
    for(let x=begin;x<=finish;x+=24){const y=waterTop+12+layer*13+Math.sin((x-water.x)*.014-t*(1+layer*.12)+layer)*3;if(x===begin)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
   }
   ctx.globalAlpha=1;
  }
 }
 // Scattered stone, roots and reeds remain strictly on the upper bank lips.
 for(const edge of [gapLeft,gapRight]) if(edge>=-80&&edge<=W+80){
  for(let i=0;i<9;i++){
   const sign=edge===gapLeft?-1:1,rx=edge+sign*(18+i*13);
   if(rx < -35 || rx > W+35)continue;
   const ry=GROUND-28-(i%3)*3;
   ctx.fillStyle=i%2?'#5c6251':'#77705c';ctx.beginPath();ctx.moveTo(rx,ry+4);ctx.lineTo(rx+sign*7,ry-12);ctx.lineTo(rx+sign*20,ry+6);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#66764d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(rx+sign*7,ry+4);ctx.lineTo(rx+sign*3,ry-25);ctx.moveTo(rx+sign*11,ry+4);ctx.lineTo(rx+sign*15,ry-18);ctx.stroke();
  }
 }
}

function drawStorySawmillBackdrop(){
 drawStorySky('#111c22','#65716a');
 // The sawmill clearing still sits in the same mountain basin: distant ridges
 // stay behind the Black Forest canopy and fade into cool atmospheric haze.
 drawMountain([[0,GROUND-148],[105,GROUND-302],[188,GROUND-226],[318,GROUND-356],[448,GROUND-224],[590,GROUND-334],[724,GROUND-218],[872,GROUND-318],[1012,GROUND-226],[1140,GROUND-342],[1280,GROUND-178]],'#53616a',.012);
 drawMountain([[0,GROUND-128],[146,GROUND-246],[264,GROUND-196],[420,GROUND-294],[560,GROUND-190],[728,GROUND-274],[884,GROUND-188],[1040,GROUND-286],[1184,GROUND-198],[1280,GROUND-244]],'#3b4b50',.022);
 // The Black Forest is a low, continuous wooded horizon, not an alpine ridge.
 // Rounded, overlapping tree-line masses keep the sawmill clearing enclosed.
 ctx.fillStyle='#182a26';ctx.beginPath();ctx.moveTo(0,GROUND-154);
 ctx.bezierCurveTo(W*.10,GROUND-188,W*.18,GROUND-143,W*.28,GROUND-178);
 ctx.bezierCurveTo(W*.38,GROUND-208,W*.47,GROUND-152,W*.57,GROUND-185);
 ctx.bezierCurveTo(W*.70,GROUND-218,W*.79,GROUND-152,W*.90,GROUND-190);
 ctx.bezierCurveTo(W*.95,GROUND-207,W*.98,GROUND-176,W,GROUND-183);
 ctx.lineTo(W,GROUND);ctx.lineTo(0,GROUND);ctx.closePath();ctx.fill();
 ctx.fillStyle='#20372e';ctx.beginPath();ctx.moveTo(0,GROUND-117);
 ctx.bezierCurveTo(W*.14,GROUND-150,W*.21,GROUND-106,W*.34,GROUND-139);
 ctx.bezierCurveTo(W*.46,GROUND-165,W*.55,GROUND-110,W*.66,GROUND-144);
 ctx.bezierCurveTo(W*.79,GROUND-173,W*.88,GROUND-111,W,GROUND-148);
 ctx.lineTo(W,GROUND);ctx.lineTo(0,GROUND);ctx.closePath();ctx.fill();
 // Dense Black Forest wall with three depth planes. The first canopy rises
 // above the sawmill roofline, so the clearing no longer reads as an open pass.
 const drawPineLayer=(count,spacing,scroll,heightBase,shade,offset)=>{
  for(let i=0;i<count;i++){
   const x=i*spacing-((worldOffset*scroll+offset)%(W+spacing))+spacing*.5;
   const h=heightBase+(i%5)*19+(i%3)*7,base=GROUND-24-(i%3)*9,top=base-h;
   ctx.fillStyle='#111d1b';ctx.fillRect(x-5,top+h*.42,10,h*.58);
   for(let tier=0;tier<6;tier++){
    const yy=top+10+tier*h*.14,half=(13+tier*6)*(1+(i%2)*.08);
    ctx.fillStyle=(i+tier)%5===0?shade:(i+tier)%3===0?'#2e4637':'#203a31';
    ctx.beginPath();ctx.moveTo(x,yy-14);ctx.lineTo(x-half,yy+25);ctx.lineTo(x-half*.54,yy+20);ctx.lineTo(x-half*.9,yy+43);ctx.lineTo(x+half*.9,yy+43);ctx.lineTo(x+half*.54,yy+20);ctx.lineTo(x+half,yy+25);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(126,148,104,.14)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,yy-7);ctx.lineTo(x-half*.45,yy+23);ctx.moveTo(x,yy-7);ctx.lineTo(x+half*.45,yy+23);ctx.stroke();
   }
  }
 };
 drawPineLayer(24,88,.045,438,'#344738',-12);
 drawPineLayer(22,96,.082,352,'#42533c',52);
 drawPineLayer(19,114,.13,260,'#4b5c40',88);
 // Bushes and understory fill the gaps at the base of the trunks.
 for(let i=0;i<28;i++){
  const bx=((i*79-worldOffset*.16+31)%(W+90)+W+90)%(W+90)-45;
  const by=GROUND-26-(i%4)*9;
  ctx.fillStyle=i%2?'#20372a':'#293f2d';ctx.beginPath();ctx.ellipse(bx,by,28+(i%3)*7,18+(i%2)*5,0,0,Math.PI*2);ctx.fill();
  for(let leaf=0;leaf<5;leaf++){
   const lx=bx-20+leaf*10,ly=by-8-(leaf%3)*5;
   ctx.fillStyle=leaf%2?'#405b38':'#4b653e';ctx.beginPath();ctx.ellipse(lx,ly,10,7,(leaf-2)*.18,0,Math.PI*2);ctx.fill();
  }
 }
 // Natural yard ground has a dark compacted-soil base, gravel patches, ruts and sawdust.
 const soil=ctx.createLinearGradient(0,GROUND-56,0,H);
 soil.addColorStop(0,'#555344');soil.addColorStop(.24,'#35392f');soil.addColorStop(1,'#202824');
 ctx.fillStyle=soil;ctx.fillRect(0,GROUND-40,W,H-GROUND+40);
 ctx.fillStyle='#77705b';ctx.fillRect(0,GROUND-42,W,5);
 ctx.fillStyle='rgba(157,139,102,.16)';ctx.fillRect(0,GROUND-26,W,3);
 // Forest-floor grasses are painted after the earth layer so they remain visible
 // along the back edge of the yard instead of being buried by the soil gradient.
 for(let i=0;i<54;i++){
  const gx=((i*47-worldOffset*.27)%(W+42)+W+42)%(W+42)-21;
  const gy=GROUND-5-(i%4)*3;
  ctx.strokeStyle=i%3===0?'#829260':'#617d4e';ctx.lineWidth=1.6;ctx.beginPath();
  for(let blade=0;blade<3;blade++){ctx.moveTo(gx,gy);ctx.quadraticCurveTo(gx+(blade-1)*5,gy-8,gx+(blade-1)*8,gy-15-(i%4)*3);}
  ctx.stroke();
 }
 // Low fern clusters and young spruce saplings fill the transition from dark forest to yard.
 for(let i=0;i<14;i++){
  const fx=((i*97-worldOffset*.21)%(W+60)+W+60)%(W+60)-30;
  const fy=GROUND-14-(i%3)*7;
  ctx.strokeStyle=i%2?'#78915a':'#566f49';ctx.lineWidth=2;ctx.beginPath();
  for(let frond=0;frond<5;frond++){
   const a=-1.42+frond*.42, length=13+(i%3)*3;
   ctx.moveTo(fx,fy);ctx.quadraticCurveTo(fx+Math.cos(a)*length*.55,fy+Math.sin(a)*length*.48,fx+Math.cos(a)*length,fy+Math.sin(a)*length);
  }
  ctx.stroke();
 }
 // Tire marks and dragged timber tracks; all marks are clipped below the surface.
 ctx.strokeStyle='rgba(15,22,20,.38)';ctx.lineWidth=8;
 ctx.beginPath();ctx.moveTo(-20,GROUND-9);ctx.quadraticCurveTo(W*.24,GROUND-34,W*.48,GROUND-14);
 ctx.moveTo(W*.57,GROUND-7);ctx.quadraticCurveTo(W*.77,GROUND-27,W+20,GROUND-15);ctx.stroke();
 ctx.strokeStyle='rgba(174,151,108,.18)';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(-20,GROUND-18);ctx.quadraticCurveTo(W*.24,GROUND-43,W*.48,GROUND-23);
 ctx.moveTo(W*.57,GROUND-16);ctx.quadraticCurveTo(W*.77,GROUND-36,W+20,GROUND-24);ctx.stroke();
 for(let i=0;i<34;i++){
  const x=((i*83-worldOffset*.62)%(W+36)+W+36)%(W+36)-18;
  const y=GROUND-6-(i%4)*8;
  ctx.fillStyle=i%3===0?'#9a8965':i%3===1?'#6c705d':'#4c554b';
  ctx.beginPath();ctx.ellipse(x,y,3+(i%4),1.6+(i%2),-.2,0,Math.PI*2);ctx.fill();
 }
 // Distant log sheds, stacking racks, a timber tram and sawdust extractor
 // establish working-yard scale without repeating a second identical hall.
 for(let i=-1;i<4;i++){
  const x=i*510-((worldOffset*.18)%510);
  if(i%2===0){
   ctx.fillStyle='#273731';ctx.fillRect(x+34,GROUND-175,284,140);
   ctx.fillStyle='#455247';ctx.beginPath();ctx.moveTo(x+16,GROUND-175);ctx.lineTo(x+95,GROUND-224);ctx.lineTo(x+267,GROUND-224);ctx.lineTo(x+337,GROUND-175);ctx.closePath();ctx.fill();
   ctx.fillStyle='#1b2928';ctx.fillRect(x+92,GROUND-149,172,114);
   for(let row=0;row<4;row++){
    const y=GROUND-54-row*22;ctx.fillStyle=row%2?'#795c3f':'#8c6b45';ctx.fillRect(x+95,y,166,10);
    ctx.strokeStyle='#b08a5e';ctx.lineWidth=1.4;for(let log=0;log<5;log++){const lx=x+105+log*31;ctx.beginPath();ctx.ellipse(lx,y+5,4.7,5.1,0,0,Math.PI*2);ctx.stroke();}
   }
  }else{
   ctx.strokeStyle='#756f58';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x+58,GROUND-190);ctx.lineTo(x+58,GROUND-27);ctx.moveTo(x+212,GROUND-190);ctx.lineTo(x+212,GROUND-27);ctx.moveTo(x+40,GROUND-177);ctx.lineTo(x+230,GROUND-177);ctx.moveTo(x+40,GROUND-104);ctx.lineTo(x+230,GROUND-104);ctx.stroke();
   for(let row=0;row<3;row++)for(let log=0;log<4;log++){
    const lx=x+50+log*45,ly=GROUND-124-row*25;ctx.fillStyle='#76563a';ctx.fillRect(lx,ly,48,8);ctx.fillStyle='#b28a5b';ctx.beginPath();ctx.ellipse(lx+5,ly+4,4,4,0,0,Math.PI*2);ctx.fill();
   }
  }
  // Loading cart and a low yellow sawdust hopper.
  ctx.fillStyle='#293434';ctx.fillRect(x+348,GROUND-69,70,42);ctx.fillStyle='#8b7652';ctx.fillRect(x+343,GROUND-75,80,8);
  ctx.fillStyle='#131f21';ctx.beginPath();ctx.arc(x+360,GROUND-22,8,0,Math.PI*2);ctx.arc(x+405,GROUND-22,8,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#8c8d75';ctx.lineWidth=2;ctx.strokeRect(x+356,GROUND-61,56,31);
 }
 // Stumps, split timber, weeds and puddles break up the yard's foreground silhouette.
 for(let i=0;i<10;i++){
  const x=((i*157-worldOffset*.34)%(W+80)+W+80)%(W+80)-40;
  const y=GROUND-14-(i%3)*7;
  if(i%3===0){
   ctx.fillStyle='#514331';ctx.fillRect(x-9,y-12,18,14);ctx.fillStyle='#a18a62';ctx.beginPath();ctx.ellipse(x,y-12,10,4,0,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#6b8150';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+12,y);ctx.lineTo(x+8,y-18);ctx.moveTo(x+12,y-7);ctx.lineTo(x+19,y-14);ctx.stroke();
  }else if(i%3===1){
   ctx.fillStyle='#795b3d';ctx.fillRect(x-18,y-5,40,7);ctx.fillStyle='#b08b5e';ctx.fillRect(x-15,y-4,34,2);ctx.fillStyle='#49382a';ctx.beginPath();ctx.ellipse(x-18,y-1,4,4,0,0,Math.PI*2);ctx.fill();
  }else{
   ctx.fillStyle='rgba(93,126,126,.25)';ctx.beginPath();ctx.ellipse(x,y-2,20,4,.06,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='rgba(175,193,177,.28)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x-4,y-3,8,2,.06,0,Math.PI*2);ctx.stroke();
  }
 }
 // Wind-driven smoke rises behind the roof line, never obscuring the mill itself.
 for(let i=0;i<6;i++){
  const x=180+i*205-Math.sin(gameClock*.12+i)*26,y=GROUND-352-(i%2)*22;
  ctx.globalAlpha=.075+i*.01;ctx.fillStyle='#a8b1a6';ctx.beginPath();ctx.ellipse(x,y,30+i*4,11+i*2,-.18,0,Math.PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;
}

function drawStoryBackdrop(zone){
 if(zone==='perimeter') drawStoryPerimeterBackdrop();
 else if(zone==='river') drawStoryRiverBackdrop();
 else if(zone==='sawmill') drawStorySawmillBackdrop();
 else {
  if(!backgroundCanvas)buildBackgroundCache();ctx.drawImage(backgroundCanvas,0,0);
  drawMountain([[0,414],[54,342],[111,375],[176,256],[232,347],[294,211],[352,328],[390,414]],'#778791',.045);
  drawMountain([[0,400],[95,240],[170,348],[275,190],[370,400]],'#61727f',.085);
  drawMountain([[0,420],[120,280],[210,360],[340,220],[390,420]],'#3a4b59',.14);
  drawCloudsAndFoliage();
 }
}

const storyBackdropLayers = new Map();

function renderStoryBackdropLayer(zone){
 let layer=storyBackdropLayers.get(zone);
 if(!layer){
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  layer={canvas,context:canvas.getContext('2d',{alpha:false})};
  storyBackdropLayers.set(zone,layer);
 }
 const mainContext=ctx;ctx=layer.context;
 // Repaint the reusable layer each frame: the river edges/water and parallax
 // foliage move with world scroll, so a first-use-only cache becomes stale.
 ctx.save();ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);drawStoryBackdrop(zone);ctx.restore();
 ctx=mainContext;
 return layer.canvas;
}

function mixHexColor(a,b,t){
 const parse=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16));
 const aa=parse(a),bb=parse(b),u=clamp01(t);
 return '#'+aa.map((v,i)=>Math.round(v+(bb[i]-v)*u).toString(16).padStart(2,'0')).join('');
}
function drawStoryTransitionVegetation(blend){
 const forest=clamp01(blend.perimeter*.72+blend.river*.82+blend.sawmill*.94);
 const density=Math.round(6+forest*15);
 const sawmillFade=1+blend.sawmill*.24;
 const dark=mixHexColor('#273a3b','#24372f',clamp01(blend.sawmill));
 ctx.save();ctx.globalAlpha=.18+forest*.58;
 for(let i=0;i<density;i++){
  const x=((i*151-worldOffset*.13+73)%(W+150)+W+150)%(W+150)-75;
  const h=(82+(i%6)*24)*sawmillFade,base=GROUND-8,top=base-h;
  ctx.fillStyle='#182326';ctx.fillRect(x-2,top+h*.52,4,h*.48);
  for(let tier=0;tier<5;tier++){
   const yy=top+8+tier*h*.16,half=12+tier*6;
   ctx.fillStyle=(i+tier)%3===0?'#405344':dark;
   ctx.beginPath();ctx.moveTo(x,yy-12);ctx.lineTo(x-half,yy+15);ctx.lineTo(x-half*.55,yy+12);ctx.lineTo(x-half*.9,yy+25);ctx.lineTo(x+half*.9,yy+25);ctx.lineTo(x+half*.55,yy+12);ctx.lineTo(x+half,yy+15);ctx.closePath();ctx.fill();
  }
 }
 // Wet-bank reeds emerge as the river gains weight; they recede after crossing.
 const reedAlpha=blend.river*.72;
 if(reedAlpha>.01){ctx.globalAlpha=reedAlpha;ctx.strokeStyle='#788363';ctx.lineWidth=2;
  for(let i=0;i<15;i++){const x=((i*89-worldOffset*.23)%(W+100)+W+100)%(W+100)-50;const y=GROUND-10+(i%3)*3;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-3,y-18,x+(i%2?7:-6),y-34-(i%4)*4);ctx.stroke();ctx.fillStyle='#687953';ctx.fillRect(x+(i%2?6:-7),y-38-(i%4)*4,3,7);}}
 ctx.restore();
}
function drawStoryTransitionTerrain(blend){
 const cold=blend.castle+blend.perimeter*.72+blend.river*.44;
 const warm=blend.sawmill;
 const gravel=mixHexColor('#343d3a','#51483a',warm);
 ctx.save();ctx.globalAlpha=.16+Math.min(.2,blend.river*.16+warm*.14);
 ctx.fillStyle=gravel;ctx.fillRect(0,GROUND-2,W,14);
 // Fine stone/dirt fragments transition from wet gravel to sawdust without
 // moving the shared walkable ground baseline.
 for(let i=0;i<44;i++){
  const x=((i*67-worldOffset*.76)%(W+70)+W+70)%(W+70)-35;
  const y=GROUND-1+(i%4)*3;
  ctx.fillStyle=i%2?'#8a8067':cold>.5?'#737b78':'#b28b58';
  ctx.fillRect(x,y,2+(i%3),1+(i%2));
 }
 ctx.restore();
}
function drawStoryTransitionArchitecture(blend){
 // Separate distant silhouettes let the border towers and the sawmill's roofline
 // appear over several hundred metres rather than popping with their base layer.
 if(blend.perimeter>.02){
  ctx.save();ctx.globalAlpha=blend.perimeter*.26;ctx.fillStyle='#26353b';ctx.strokeStyle='#667376';ctx.lineWidth=2;
  for(let i=0;i<3;i++){const x=120+i*430-worldOffset*.035;ctx.fillRect(x,GROUND-224,24,224);ctx.fillRect(x-7,GROUND-234,38,10);ctx.beginPath();ctx.moveTo(x-5,GROUND-234);ctx.lineTo(x+12,GROUND-275);ctx.lineTo(x+31,GROUND-234);ctx.closePath();ctx.fill();ctx.stroke();}
  ctx.restore();
 }
 if(blend.sawmill>.02){
  ctx.save();ctx.globalAlpha=blend.sawmill*.25;ctx.fillStyle='#273331';ctx.strokeStyle='#6b7166';ctx.lineWidth=2;
  for(let i=0;i<3;i++){const x=210+i*390-worldOffset*.045;ctx.fillRect(x,GROUND-132,104,132);ctx.beginPath();ctx.moveTo(x-18,GROUND-132);ctx.lineTo(x+48,GROUND-182);ctx.lineTo(x+120,GROUND-132);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillRect(x+76,GROUND-248,12,116);}
  ctx.restore();
 }
}
function drawStoryTransitionLighting(blend){
 const blue=blend.castle*.30+blend.perimeter*.22+blend.river*.35;
 const amber=blend.sawmill*.28;
 if(blue+amber<.01)return;
 ctx.save();
 const tint=ctx.createLinearGradient(0,0,0,H);
 tint.addColorStop(0,`rgba(31,53,72,${blue*.12})`);
 tint.addColorStop(.64,`rgba(39,70,78,${blue*.05})`);
 tint.addColorStop(1,`rgba(115,91,61,${amber*.16})`);
 ctx.fillStyle=tint;ctx.fillRect(0,0,W,H);
 if(amber>.01){
  const glow=ctx.createRadialGradient(W*.72,GROUND-130,8,W*.72,GROUND-130,Math.max(W,H)*.55);
  glow.addColorStop(0,`rgba(224,155,79,${amber*.19})`);glow.addColorStop(1,'rgba(224,155,79,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 }
 // A low valley haze follows the river weight and gently gives way to sawmill smoke.
 const haze=blend.river*.095+blend.sawmill*.065;
 if(haze>.005){const fog=ctx.createLinearGradient(0,GROUND-180,0,GROUND+18);fog.addColorStop(0,'rgba(154,174,174,0)');fog.addColorStop(.8,`rgba(154,174,174,${haze})`);fog.addColorStop(1,'rgba(154,174,174,0)');ctx.fillStyle=fog;ctx.fillRect(0,GROUND-180,W,198);}
 ctx.restore();
}

function drawCastleSideSupport(x, scale, side){
 // Extend the two outer curtain-wall ends straight down to the road baseline.
 // This is background masonry only: the foreground road is not painted over.
 const edgeX = x + (side < 0 ? 832 : 0) * scale;
 const width = 72 * scale;
 const topY = GROUND - 172 * scale;
 const left = side < 0 ? edgeX - width : edgeX;
 ctx.save();
 const masonry = ctx.createLinearGradient(left, 0, left + width, 0);
 masonry.addColorStop(0, '#202d33'); masonry.addColorStop(.18, '#43504d');
 masonry.addColorStop(.72, '#566159'); masonry.addColorStop(1, '#29363a');
 ctx.fillStyle = masonry; ctx.fillRect(left, topY, width, GROUND - topY + 7);
 ctx.fillStyle = 'rgba(20,29,32,.48)';
 ctx.fillRect(side < 0 ? left : left + width - 7 * scale, topY, 7 * scale, GROUND - topY + 7);
 ctx.strokeStyle = '#7b806b'; ctx.lineWidth = Math.max(1.2, 1.8 * scale);
 ctx.beginPath(); ctx.moveTo(side < 0 ? left + width : left, topY);
 ctx.lineTo(side < 0 ? left + width : left, GROUND); ctx.stroke();
 ctx.strokeStyle = 'rgba(18,27,30,.52)'; ctx.lineWidth = Math.max(1, scale);
 for(let y=topY+28*scale;y<GROUND;y+=34*scale){
  ctx.beginPath();ctx.moveTo(left+4*scale,y);ctx.lineTo(left+width-4*scale,y);ctx.stroke();
 }
 ctx.restore();
}

/**
 * Draw the distant fortress behind the road plane but just beneath the
 * foreground turf. The sprite extends to the top of the road; the irregular
 * grass lip is composited afterwards and masks its foundation naturally.
 */
function drawCastleBackgroundLandmark(x, baseY, scale = 1){
 ctx.save();
 ctx.beginPath();
 ctx.rect(0,0,W,Math.min(H,GROUND+7));
 ctx.clip();
 drawCastleLandmark(x,baseY,scale);
 drawCastleSideSupport(x,scale,1);
 drawCastleSideSupport(x,scale,-1);
 ctx.restore();
}

/**
 * Pixel-art foreground turf masks the bottom few pixels of the sprite castle.
 * It is intentionally confined to the grass/earth lip and never enters the
 * road plane (which begins at GROUND + 8) or the later actor/combat passes.
 */
function drawCastleForegroundGrassLip(opacity = 1){
 const grassOpacity = Math.max(0, Math.min(1, Number(opacity) || 0));
 if(getWorldRenderMode()!=='sprite' || grassOpacity <= .005) return;
 ctx.save();
 ctx.globalAlpha *= grassOpacity;
 const offset=worldOffset*.16;
 // Dark, uneven earth edge: a continuous base prevents a hard PNG cut line.
 ctx.beginPath();
 ctx.moveTo(0,GROUND+7);
 ctx.lineTo(0,GROUND-5);
 for(let x=0;x<=W+18;x+=18){
  const y=GROUND-6+Math.sin((x+offset)*.031)*2.1+Math.sin((x-offset)*.079)*1.25;
  ctx.lineTo(x,y);
 }
 ctx.lineTo(W,GROUND+7);
 ctx.closePath();
 ctx.fillStyle='#344333';
 ctx.fill();
 // A thin shaded seam and warm soil pixels make the grass read as a separate
 // foreground plane rather than a flat green stripe.
 ctx.strokeStyle='rgba(20,31,25,.82)';
 ctx.lineWidth=2;
 ctx.beginPath();
 for(let x=0;x<=W+18;x+=18){
  const y=GROUND-5+Math.sin((x+offset)*.031)*2.1+Math.sin((x-offset)*.079)*1.25;
  if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
 }
 ctx.stroke();
 for(let i=0;i<Math.ceil((W+60)/34);i++){
  const x=((i*34-offset*1.35)%(W+80)+W+80)%(W+80)-40;
  const base=GROUND+3+Math.sin(i*1.73)*1.2;
  const green=i%3===0?'#687b4d':i%3===1?'#526a43':'#7b8952';
  ctx.fillStyle=i%4===0?'#29392f':'#3e5739';
  ctx.beginPath();
  ctx.moveTo(x-7,base+1); ctx.lineTo(x-5,base-7-(i%3));
  ctx.lineTo(x-1,base-2); ctx.lineTo(x+2,base-11-(i%4));
  ctx.lineTo(x+4,base-3); ctx.lineTo(x+8,base-8-(i%2)*2);
  ctx.lineTo(x+9,base+2); ctx.closePath(); ctx.fill();
  ctx.fillStyle=green;
  ctx.fillRect(x-4,base-5,2,5); ctx.fillRect(x+2,base-8,2,6);
  if(i%2===0){ ctx.fillStyle='rgba(141,145,91,.58)'; ctx.fillRect(x-8,GROUND+4,3,1); }
 }
 // Short, sparse blades break up the horizon while staying above the stone road.
 ctx.strokeStyle='#718254'; ctx.lineWidth=1.5;
 for(let i=0;i<Math.ceil(W/23);i++){
  const x=((i*23-offset)%(W+40)+W+40)%(W+40)-20;
  const y=GROUND-4+Math.sin(i*2.1)*1.8;
  ctx.beginPath(); ctx.moveTo(x,y+3); ctx.lineTo(x-2+(i%3),y-5-(i%2)*2); ctx.stroke();
 }
 ctx.restore();
}

function drawStoryCastleLandmark(environmentBlend = null){
 const basePresentation = getStoryCastlePresentation(distance, GROUND);
 const storyFade = environmentBlend ? 1 - Math.max(0, Math.min(1, Number(environmentBlend.sawmill) || 0)) : 1;
 const presentation = Object.freeze({ ...basePresentation, opacity: basePresentation.opacity * storyFade });
 // The procedural Canvas fallback resets globalAlpha internally for its own
 // lighting passes. At the sawmill arrival the castle has fully faded out, so
 // skip its renderer entirely instead of relying on an inherited alpha of 0.
 if (presentation.opacity <= .005) return presentation;
 const spriteMode = getWorldRenderMode() === 'sprite';
 ctx.save();
 ctx.globalAlpha *= presentation.opacity;
 // Keep the last eight pixels of the ground edge and the entire road surface
 // in front of the fortress. The same clipping rule is used by Endless mode.
 const spriteSink = spriteMode ? STORY_CASTLE_SPRITE_SINK * presentation.scale : 0;
 drawCastleBackgroundLandmark(presentation.x, presentation.y + spriteSink, presentation.scale);
 ctx.restore();
 return presentation;
}


function drawStoryBackground(){
 const d=Math.max(0,Number(distance)||0);
 const blend=getStoryEnvironmentBlend(d,game?.storyRiverState||{});
 // The location transition is a blend of independent layers, not a single
 // threshold swap: terrain palette, canopy density, distant architecture,
 // atmospheric haze and local illumination continue evolving between zones.
 const layers=[['castle',blend.castle],['perimeter',blend.perimeter],['river',blend.river],['sawmill',blend.sawmill]];
 for(const [zone,alpha] of layers){
  if(alpha<=.002)continue;
  const layer=renderStoryBackdropLayer(zone);
  ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(layer,0,0);ctx.restore();
 }
 // Architecture and the fortress belong to the background. Tree trunks,
 // reeds, gravel and the foreground ground lip must overlap their lower edge.
 const castlePresentation = drawStoryCastleLandmark(blend);
 drawStoryTransitionArchitecture(blend);
 drawStoryTransitionVegetation(blend);
 drawStoryTransitionTerrain(blend);
 drawStoryTransitionLighting(blend);
 drawCastleForegroundGrassLip(castlePresentation.opacity);

}

function drawBackground(){
 if(mode==='story'){
  drawStoryBackground();
 }else{
  if(!backgroundCanvas)buildBackgroundCache();ctx.drawImage(backgroundCanvas,0,0);
  const beamX=630+Math.sin(gameClock*.22)*280;ctx.save();ctx.globalAlpha=.075;ctx.fillStyle='#e1e8e9';ctx.beginPath();ctx.moveTo(160,420);ctx.lineTo(beamX-55,70);ctx.lineTo(beamX+55,70);ctx.closePath();ctx.fill();ctx.globalAlpha=.035;for(let i=0;i<2;i++){const sx=170+i*760,tx=sx+Math.sin(gameClock*.17+i*2.4)*260;ctx.beginPath();ctx.moveTo(sx,GROUND-145);ctx.lineTo(tx-26,45);ctx.lineTo(tx+26,45);ctx.closePath();ctx.fill();}ctx.restore();
  drawMountain([[0,414],[54,342],[111,375],[176,256],[232,347],[294,211],[352,328],[390,414]],'#778791',.045);
  drawMountain([[0,400],[95,240],[170,348],[275,190],[370,400]],'#61727f',.085);
  drawMountain([[0,420],[120,280],[210,360],[340,220],[390,420]],'#3a4b59',.14);
  // Endless mode retains its repeating, fixed-scale fortress parallax, but
  // seats each sprite into the same foreground ground edge as Story mode.
  ctx.save();ctx.translate(-worldOffset*.022,0);
  for(let i=-1;i<4;i++){
   const castleX=i*1320+160, castleScale=1.08;
   drawCastleBackgroundLandmark(castleX,GROUND+STORY_CASTLE_SPRITE_SINK*castleScale,castleScale);

  }
  ctx.restore();
  drawCloudsAndFoliage();
  drawCastleForegroundGrassLip();
 }
 if(player?.blackSunPhaseActive){
  ctx.save();ctx.fillStyle='rgba(5,7,18,.62)';ctx.fillRect(0,0,W,H);
  const sunX=W*.76,sunY=H*.18;const glow=ctx.createRadialGradient(sunX,sunY,8,sunX,sunY,Math.min(W,H)*.48);
  glow.addColorStop(0,'rgba(24,15,48,.96)');glow.addColorStop(.24,'rgba(66,39,112,.58)');glow.addColorStop(1,'rgba(8,12,28,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);ctx.fillStyle='#080710';ctx.shadowColor='#9b75e8';ctx.shadowBlur=34;
  ctx.beginPath();ctx.arc(sunX,sunY,Math.min(W,H)*.085,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle='rgba(157,124,224,.55)';ctx.lineWidth=2;
  for(let i=0;i<5;i++){const a=gameClock*.13+i*Math.PI*2/5;ctx.beginPath();ctx.ellipse(sunX,sunY,Math.min(W,H)*(.12+i*.025),Math.min(W,H)*(.04+i*.008),a,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
 }
 for(const e of enemies){if(e.aim>0&&e.x>-30&&e.x<W+30){const hidden=isHidden();ctx.save();ctx.globalAlpha=hidden?.035:.075;ctx.fillStyle='#f0ca73';ctx.beginPath();ctx.moveTo(e.x,e.y-e.h*.62);ctx.lineTo(PLAYER_X-20,player.y-130);ctx.lineTo(PLAYER_X-20,player.y+20);ctx.closePath();ctx.fill();ctx.restore();}}
}

function drawCloudsAndFoliage(){
 // Distant artillery smoke drifts at a slower rate than foreground clouds.
 for(let i=0;i<7;i++){const sx=((i*211-worldOffset*.11-gameClock*(2+i*.35))%(W+300)+W+300)%(W+300)-150,sy=300+(i%3)*35;ctx.save();ctx.globalAlpha=.10+(i%2)*.035;ctx.fillStyle='#879194';ctx.beginPath();ctx.ellipse(sx,sy,62+i%3*13,17+i%2*5,-.08,0,Math.PI*2);ctx.ellipse(sx-34,sy+3,39,13,0,0,Math.PI*2);ctx.ellipse(sx+31,sy-4,42,14,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 // Slow layered storm clouds drift across the moonlit sky.
 for(let i=0;i<5;i++){const x=((i*315-gameClock*(8+i*2))%(W+260)+W+260)%(W+260)-130,y=62+(i%3)*55;ctx.save();ctx.globalAlpha=.10+(i%2)*.035;ctx.fillStyle='#d3d9d8';ctx.beginPath();ctx.ellipse(x,y,72,18,0,0,Math.PI*2);ctx.ellipse(x-34,y+4,42,14,0,0,Math.PI*2);ctx.ellipse(x+35,y+5,49,13,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 // Trees and scrub stay behind the playable lane; low bushes are separate hideable cover.
 for(let i=0;i<9;i++){
  const x=((i*177-worldOffset*.18)%(W+180)+W+180)%(W+180)-90,base=GROUND-3,h=58+(i%4)*17;
  const crownY=base-h, crownR=27+(i%3)*6;
  // Draw trunk first and extend it well into the lower canopy so the parts visibly join.
  ctx.fillStyle='#292c27';ctx.fillRect(x-7,crownY+12,14,base-crownY-12);
  ctx.fillStyle='#514337';ctx.fillRect(x-4,crownY+13,8,base-crownY-16);
  ctx.strokeStyle='#766047';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,crownY+38);ctx.lineTo(x-18,crownY+18);ctx.moveTo(x+1,crownY+43);ctx.lineTo(x+19,crownY+21);ctx.stroke();
  ctx.fillStyle=i%2?'#344b3b':'#3d513d';ctx.beginPath();ctx.arc(x,crownY,crownR,0,Math.PI*2);ctx.arc(x-18,crownY+15,crownR*.72,0,Math.PI*2);ctx.arc(x+19,crownY+16,crownR*.78,0,Math.PI*2);ctx.arc(x,crownY+20,crownR*.76,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#526447';ctx.globalAlpha=.48;ctx.beginPath();ctx.arc(x-8,crownY-8,crownR*.48,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 }
 for(let i=0;i<112;i++){const x=((i*17-worldOffset*.58)%(W+100)+W+100)%(W+100)-50;const spread=10+(i%4)*3;ctx.fillStyle=i%2?'#46513d':'#596246';ctx.beginPath();ctx.ellipse(x,GROUND-4,spread,6,-.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle=i%2?'#78845a':'#68774d';ctx.lineWidth=2;ctx.beginPath();for(let b=0;b<7;b++){const bx=x-10+b*3.2,lean=((i+b)%3-1)*4;ctx.moveTo(bx,GROUND-4);ctx.lineTo(bx+lean,GROUND-14-(b%3)*3);}ctx.stroke();}
}

function drawIronCross(x,y,size=10){
 ctx.save();ctx.fillStyle='#1a2022';ctx.fillRect(x+size*.36,y,size*.28,size);ctx.fillRect(x,y+size*.36,size,size*.28);ctx.fillStyle='#d4d8d0';ctx.fillRect(x+size*.42,y+size*.08,size*.16,size*.84);ctx.fillRect(x+size*.08,y+size*.42,size*.84,size*.16);ctx.restore();
}

function drawDynamicShadow(x,baseY,w,altitude=0,opacity=.34){
 // Soft radial contact shadow: broad and faint while airborne, tightens as the actor lands.
 const h=Math.max(0,altitude),shift=Math.sin(gameClock*.72+x*.003)*7+h*.07;
 const spread=Math.min(24,h*.10),rx=Math.max(9,w*.48+spread),ry=Math.max(2.2,5.2+spread*.06);
 const alpha=opacity*(1-Math.min(.72,h/240));
 ctx.save();ctx.globalAlpha=alpha;
 const g=ctx.createRadialGradient(x+w*.5+shift,baseY+6,1,x+w*.5+shift,baseY+6,rx);
 g.addColorStop(0,'rgba(8,13,15,.42)');g.addColorStop(.45,'rgba(8,13,15,.22)');g.addColorStop(1,'rgba(8,13,15,0)');
 ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x+w*.5+shift,baseY+6,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.restore();
}

function drawSnifferShadow(x,baseY,w,altitude=0,phase=0,state='sniff',opacity=.50){
 // A multi-part moving shadow follows the Sniffer's low crawling anatomy: torso,
 // long planted hands and bent feet. Limb shadows lag and shift with each stride.
 const h=Math.max(0,altitude),stride=Math.sin(phase*(state==='charge'?2.8:1.35));
 const lift=Math.max(0,Math.cos(phase*(state==='charge'?2.8:1.35)))*3;
 const drift=Math.sin(gameClock*1.25+x*.004)*8;
 const fade=opacity*(1-Math.min(.62,h/220));
 const cx=x+w*.5+drift;
 const blobs=[
  {x:cx,y:baseY+5,rx:w*.40,ry:8,a:1},
  {x:x+w*.14-drift*.22+stride*4,y:baseY+7-lift,rx:w*.15,ry:5.5,a:.78},
  {x:x+w*.88-drift*.18-stride*4,y:baseY+7-lift*.5,rx:w*.14,ry:5.2,a:.72},
  {x:x+w*.53+stride*5,y:baseY+8,rx:w*.18,ry:4.2,a:.64}
 ];
 ctx.save();
 for(const blob of blobs){
  ctx.globalAlpha=fade*blob.a;
  const gradient=ctx.createRadialGradient(blob.x,blob.y,1,blob.x,blob.y,blob.rx);
  gradient.addColorStop(0,'rgba(4,7,9,.72)');gradient.addColorStop(.55,'rgba(5,9,11,.38)');gradient.addColorStop(1,'rgba(5,9,11,0)');
  ctx.fillStyle=gradient;ctx.beginPath();ctx.ellipse(blob.x,blob.y,blob.rx,blob.ry,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawMountain( ...args ) { sync(); return drawMountain(...args); },
    drawCastle( ...args ) { sync(); return drawCastle(...args); },
    drawCastleLandmark( ...args ) { sync(); return drawCastleLandmark(...args); },
    getCastleSpriteState: variant => castleSprites.getState(variant),
    dispose: () => castleSprites.dispose(),
    selectStoryBackgroundZone,
    getStoryCastlePresentation,
    getStoryEnvironmentBlend,
    drawBackgroundStatic( ...args ) { sync(); return drawBackgroundStatic(...args); },
    buildBackgroundCache( ...args ) { sync(); return buildBackgroundCache(...args); },
    drawBackground( ...args ) { sync(); return drawBackground(...args); },
    drawCloudsAndFoliage( ...args ) { sync(); return drawCloudsAndFoliage(...args); },
    drawIronCross( ...args ) { sync(); return drawIronCross(...args); },
    drawDynamicShadow( ...args ) { sync(); return drawDynamicShadow(...args); },
    drawSnifferShadow( ...args ) { sync(); return drawSnifferShadow(...args); } });
}

/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
export function createWorldRendererSystems({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null }) {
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
  const sync = () => {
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

function drawMountain(points,fill,parallax){
 const off=(worldOffset*parallax)%1500;ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(-100,GROUND);
 for(let i=-1;i<5;i++){const base=i*390-off;for(const [dx,dy] of points)ctx.lineTo(base+dx,dy);}
 ctx.lineTo(W+100,GROUND);ctx.closePath();ctx.fill();
}

function drawCastle(x,baseY,scale=1){
 ctx.save();ctx.translate(x,baseY);ctx.scale(scale,scale);
 // Keep, outer curtain wall and towers, with a snow line on the roofs.
 ctx.fillStyle='#202b34';ctx.fillRect(120,-190,500,190);
 ctx.fillStyle='#35424a';ctx.fillRect(205,-300,175,300);ctx.fillRect(440,-265,145,265);
 ctx.fillStyle='#46545b';ctx.fillRect(70,-225,110,225);ctx.fillRect(565,-215,100,215);
 // Central keep crenellations and roofline.
 ctx.fillStyle='#202a32';ctx.beginPath();ctx.moveTo(190,-300);ctx.lineTo(240,-350);ctx.lineTo(345,-350);ctx.lineTo(392,-300);ctx.closePath();ctx.fill();
 ctx.fillStyle='#617078';ctx.fillRect(225,-315,135,8);ctx.fillRect(448,-278,126,7);ctx.fillRect(79,-237,94,7);ctx.fillRect(573,-228,84,7);
 ctx.fillStyle='#27333b';for(let bx=205;bx<380;bx+=26)ctx.fillRect(bx,-322,13,20);for(let bx=440;bx<580;bx+=24)ctx.fillRect(bx,-286,12,18);
 // Tall corner towers with pointed gothic caps.
 const towers=[[75,-225,100],[570,-215,94],[265,-350,104],[455,-278,78]];
 for(const [tx,ty,tw] of towers){ctx.fillStyle='#26323a';ctx.fillRect(tx,ty,tw,Math.abs(ty));ctx.fillStyle='#5d6b70';ctx.fillRect(tx+8,ty+8,tw-16,7);ctx.fillStyle='#202c35';ctx.beginPath();ctx.moveTo(tx-8,ty+3);ctx.lineTo(tx+tw/2,ty-58);ctx.lineTo(tx+tw+8,ty+3);ctx.closePath();ctx.fill();ctx.fillStyle='#819097';ctx.beginPath();ctx.moveTo(tx+tw/2,ty-58);ctx.lineTo(tx+tw/2+4,ty-12);ctx.lineTo(tx+tw/2,ty-3);ctx.closePath();ctx.fill();}
 // Arched windows glow from within.
 for(let wx=100;wx<650;wx+=55){for(let wy=-195;wy<-24;wy+=54){if(Math.sin(wx*wy)>.2){ctx.fillStyle='#171f27';ctx.fillRect(wx,wy,13,27);ctx.fillStyle='#d4a05b';ctx.globalAlpha=.46+.1*Math.sin(gameClock*2+wx);ctx.fillRect(wx+3,wy+7,7,15);ctx.globalAlpha=1;}}}
 // Portcullis arch and gate.
 ctx.fillStyle='#121c24';ctx.beginPath();ctx.moveTo(300,0);ctx.lineTo(300,-70);ctx.quadraticCurveTo(300,-122,350,-122);ctx.quadraticCurveTo(400,-122,400,-70);ctx.lineTo(400,0);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#637179';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(315,-5);ctx.lineTo(315,-72);ctx.quadraticCurveTo(315,-104,350,-104);ctx.quadraticCurveTo(385,-104,385,-72);ctx.lineTo(385,-5);ctx.stroke();
 ctx.strokeStyle='#45535a';ctx.lineWidth=3;for(let gx=321;gx<385;gx+=12){ctx.beginPath();ctx.moveTo(gx,-4);ctx.lineTo(gx,-85);ctx.stroke();}
 // Snow and battle damage details.
 ctx.fillStyle='#8b9aa0';ctx.globalAlpha=.5;ctx.fillRect(205,-301,175,4);ctx.fillRect(440,-266,145,4);ctx.fillRect(70,-226,110,4);ctx.fillRect(565,-216,100,4);ctx.globalAlpha=1;
 ctx.fillStyle='#111a22';ctx.fillRect(0,-4,690,6);
 // A pair of torch fires on the wall.
 for(const tx of [192,533]){const glow=ctx.createRadialGradient(tx,-44,2,tx,-44,35);glow.addColorStop(0,'#f6c16c99');glow.addColorStop(1,'#e88d3100');ctx.fillStyle=glow;ctx.fillRect(tx-36,-80,72,70);ctx.fillStyle='#e69c4e';ctx.fillRect(tx-3,-51,6,13);}
 ctx.restore();
}

function drawBackgroundStatic(){
 const sky=ctx.createLinearGradient(0,0,0,GROUND);sky.addColorStop(0,'#101b2b');sky.addColorStop(.52,'#455562');sky.addColorStop(1,'#879096');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const moon=ctx.createRadialGradient(1030,108,8,1030,108,150);moon.addColorStop(0,'#f0e8d4aa');moon.addColorStop(1,'#e2e6ed00');ctx.fillStyle=moon;ctx.fillRect(860,-40,340,300);ctx.fillStyle='#d7d7c5';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(1030,108,31,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 drawMountain([[0,400],[95,240],[170,348],[275,190],[370,400]],'#61727f',.035);drawMountain([[0,420],[120,280],[210,360],[340,220],[390,420]],'#3a4b59',.065);
 for(let i=-1;i<3;i++)drawCastle(i*1320+160,431,.9);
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

function drawBackground(){
 if(!backgroundCanvas)buildBackgroundCache();ctx.drawImage(backgroundCanvas,0,0);
 const beamX=630+Math.sin(gameClock*.22)*280;ctx.save();ctx.globalAlpha=.055;ctx.fillStyle='#e1e8e9';ctx.beginPath();ctx.moveTo(160,420);ctx.lineTo(beamX-55,70);ctx.lineTo(beamX+55,70);ctx.closePath();ctx.fill();ctx.restore();
 drawCloudsAndFoliage();for(const e of enemies){if(e.aim>0&&e.x>-30&&e.x<W+30){const hidden=isHidden();ctx.save();ctx.globalAlpha=hidden?.035:.075;ctx.fillStyle='#f0ca73';ctx.beginPath();ctx.moveTo(e.x,e.y-e.h*.62);ctx.lineTo(PLAYER_X-20,player.y-130);ctx.lineTo(PLAYER_X-20,player.y+20);ctx.closePath();ctx.fill();ctx.restore();}}
}

function drawCloudsAndFoliage(){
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
 for(let i=0;i<42;i++){const x=((i*37-worldOffset*.58)%(W+100)+W+100)%(W+100)-50;const spread=10+(i%4)*3;ctx.fillStyle=i%2?'#46513d':'#596246';ctx.beginPath();ctx.ellipse(x,GROUND-4,spread,6,-.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle=i%2?'#78845a':'#68774d';ctx.lineWidth=2;ctx.beginPath();for(let b=0;b<5;b++){const bx=x-8+b*4,lean=((i+b)%3-1)*4;ctx.moveTo(bx,GROUND-4);ctx.lineTo(bx+lean,GROUND-14-(b%3)*3);}ctx.stroke();}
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
  return Object.freeze({     drawMountain( ...args ) { sync(); return drawMountain(...args); },
    drawCastle( ...args ) { sync(); return drawCastle(...args); },
    drawBackgroundStatic( ...args ) { sync(); return drawBackgroundStatic(...args); },
    buildBackgroundCache( ...args ) { sync(); return buildBackgroundCache(...args); },
    drawBackground( ...args ) { sync(); return drawBackground(...args); },
    drawCloudsAndFoliage( ...args ) { sync(); return drawCloudsAndFoliage(...args); },
    drawIronCross( ...args ) { sync(); return drawIronCross(...args); },
    drawDynamicShadow( ...args ) { sync(); return drawDynamicShadow(...args); } });
}

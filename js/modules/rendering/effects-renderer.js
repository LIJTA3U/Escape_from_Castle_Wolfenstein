/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
export function createEffectsRenderer({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null }) {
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

function drawAtmosphereFx(){
 // Low-cost deterministic ash, wind-blown grit, ground fog and distant light haze.
 ctx.save();
 for(let i=0;i<34;i++){const x=((i*91-worldOffset*.24-gameClock*(7+i%4*2))%(W+40)+W+40)%(W+40)-20;const y=85+(i*67+Math.sin(gameClock*1.7+i)*16)%(GROUND-105);ctx.globalAlpha=.10+(i%4)*.035;ctx.fillStyle=i%5===0?'#e6be78':'#d9e3e2';ctx.fillRect(x,y,i%6===0?3:1.5,i%6===0?3:1.5);}
 ctx.globalAlpha=.08;ctx.fillStyle='#d1dfdf';for(let i=0;i<4;i++){const x=((i*390-worldOffset*.14)%(W+250)+W+250)%(W+250)-125;ctx.fillRect(x,115+i*53,170,1);}
 // Several translucent ground-hugging mist ribbons drift independently of the player.
 for(let layer=0;layer<3;layer++){const drift=(worldOffset*(.18+layer*.07)+gameClock*(9+layer*5))%(W+220);ctx.globalAlpha=.055+layer*.018;ctx.strokeStyle=layer===2?'#d5c7a7':'#b5c6c4';ctx.lineWidth=layer===0?12:layer===1?7:3;ctx.beginPath();for(let i=0;i<=8;i++){const px=i*W/8-drift+100;const py=GROUND-20-layer*12+Math.sin(gameClock*1.1+i*.9+layer)*5;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.stroke();}
 // Scattered warm sparks and cold wind streaks break up otherwise flat road planes.
 for(let i=0;i<11;i++){const x=((i*127-worldOffset*.62-gameClock*(18+i%3*8))%(W+36)+W+36)%(W+36)-18;const y=GROUND-4-(i*19%36)-Math.sin(gameClock*3+i)*4;ctx.globalAlpha=.12+.16*(.5+.5*Math.sin(gameClock*5+i));ctx.fillStyle=i%3===0?'#ffb56e':'#d8e1d5';ctx.fillRect(x,y,i%3===0?3:2,1.5);}
 ctx.globalAlpha=.045;ctx.fillStyle='#e0d2b0';for(let i=0;i<5;i++){const x=((i*286-worldOffset*.09)%(W+220)+W+220)%(W+220)-110;ctx.fillRect(x,GROUND-88-i%2*27,190,2);}
 ctx.restore();
}

function drawEnergyEffects(){
 for(const e of enemies){if(e.dead)continue;if(e.type===10&&e.diving){ctx.save();ctx.globalAlpha=.55;ctx.strokeStyle='#9bffff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(e.x+45,e.y-24);ctx.lineTo(e.x+70,e.y+10);ctx.lineTo(e.x+52,e.y+36);ctx.stroke();ctx.restore();}}
}

function drawSignalEffects(){
 for(const o of obstacles){if(o.x<-180||o.x>W+180)continue;
  if(o.type==='searchlight'||o.type==='searchlight_arc'){
   const pose=getSearchlightPose(o,gameClock,GROUND);const angles=o.type==='searchlight_arc'?[pose.angle,pose.secondaryAngle]:[pose.angle];
   for(const angle of angles){const sx=o.type==='searchlight_arc'?pose.x+(angle===pose.angle?-18:18):pose.x,sy=pose.y;ctx.save();ctx.translate(sx,sy);ctx.rotate(-angle);const beam=ctx.createRadialGradient(0,0,12,0,0,520);beam.addColorStop(0,'rgba(255,244,195,.34)');beam.addColorStop(.32,'rgba(255,235,176,.18)');beam.addColorStop(.72,'rgba(255,225,150,.07)');beam.addColorStop(1,'rgba(255,228,153,0)');ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,520,0,Math.PI);ctx.closePath();ctx.fill();ctx.fillStyle='#fff4d0';ctx.shadowColor='#ffe8a4';ctx.shadowBlur=22;ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();ctx.restore();}
  }else if(o.type==='signal_mast'){
   const sx=o.x+o.w*.5,sy=GROUND-o.h;ctx.save();ctx.strokeStyle='#aab3ad';ctx.lineWidth=2;for(let k=0;k<3;k++){const yy=sy+28+k*35;ctx.beginPath();ctx.arc(sx,yy,18+k*7,Math.PI*1.08,Math.PI*1.92);ctx.stroke();}ctx.fillStyle=Math.sin(gameClock*5+o.phase)>0?'#ff6b57':'#d7b66b';ctx.shadowColor='#f06c56';ctx.shadowBlur=13;ctx.beginPath();ctx.arc(sx,sy+4,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
}

function drawVisualFx(){
 for(const fx of visualFx){const k=Math.max(0,fx.life/fx.max);ctx.save();ctx.globalAlpha=k;
  if(fx.kind==='footstepTrace'){
   ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(fx.facing||1,1);
   const palette={stone:'#777d79',concrete:'#858b88',wood:'#93785b',metal:'#879a9d',steel:'#9eaaab',
    glass:'#92c4c6',gravel:'#827a69',rubble:'#827e72',dirt:'#75654f',grass:'#647553',mud:'#62594d',water:'#628e9b'};
   ctx.fillStyle=palette[fx.material]||'#756b5a';ctx.globalAlpha=k*.24;
   ctx.beginPath();ctx.ellipse(0,-1,fx.radius||4,2.1,-.12,0,Math.PI*2);ctx.fill();
   ctx.globalAlpha=k*.14;ctx.fillRect(-2,-2,4,1);ctx.restore();
  }
  else if(fx.kind==='playerDeathBlood'){
   ctx.save();ctx.globalAlpha=k*.72;ctx.fillStyle='#4b080d';ctx.beginPath();ctx.ellipse(fx.x,fx.y-2,fx.radius*(1.15-k*.12),7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8b101b';ctx.beginPath();ctx.ellipse(fx.x-4,fx.y-3,fx.radius*.58,4,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='playerAshPile'){
   const reveal=Math.max(0,Math.min(1,(1-k)/.22));
   ctx.save();ctx.globalAlpha=k*.94;ctx.translate(fx.x,fx.y);
   // A broad, irregular mound rather than a flat dark ellipse.
   ctx.fillStyle='#171b1b';ctx.beginPath();ctx.ellipse(0,-3,(fx.radius||30)*1.12,8,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#343737';ctx.beginPath();ctx.moveTo(-30,-4);ctx.lineTo(-23,-10);ctx.lineTo(-15,-8);ctx.lineTo(-8,-15);ctx.lineTo(1,-11);ctx.lineTo(10,-16);ctx.lineTo(19,-9);ctx.lineTo(27,-7);ctx.lineTo(33,-3);ctx.closePath();ctx.fill();
   const ashColors=['#77776d','#5f635f','#454a47','#969184','#b0a58d'];
   for(let i=0;i<24;i++){
    const a=i*2.399,rr=5+(i%6)*4.2,px=Math.cos(a)*rr,py=-5+Math.sin(a)*3.1;
    ctx.fillStyle=ashColors[i%ashColors.length];ctx.globalAlpha=k*(.7+(i%3)*.1);
    ctx.beginPath();ctx.ellipse(px,py,1.3+(i%4)*.45,1+(i%3)*.35,(i%5)*.24,0,Math.PI*2);ctx.fill();
   }
   // Smoke and a few dying embers are visible only during the formation beat.
   if(reveal>0&&k>.54){
    const smoke=ctx.createRadialGradient(0,-18,2,0,-18,30);
    smoke.addColorStop(0,`rgba(175,180,171,${.16*reveal})`);smoke.addColorStop(1,'rgba(70,78,75,0)');
    ctx.globalAlpha=1;ctx.fillStyle=smoke;ctx.beginPath();ctx.ellipse(Math.sin(gameClock*2)*4,-23,18,27,.03,0,Math.PI*2);ctx.fill();
    for(let i=0;i<5;i++){const drift=Math.sin(gameClock*4+i*1.7)*5;ctx.fillStyle='#7d8178';ctx.globalAlpha=k*.22;ctx.beginPath();ctx.arc(drift+i*2,-16-i*7,2+i*.45,0,Math.PI*2);ctx.fill();}
   }
   if(k>.72){for(let i=0;i<4;i++){const a=gameClock*5+i*1.57;ctx.fillStyle=i%2?'#e98a4f':'#ffc675';ctx.globalAlpha=(k-.72)*1.8;ctx.fillRect(Math.cos(a)*18,-8+Math.sin(a)*4,2,2);}}
   ctx.restore();
  }
  else if(fx.kind==='scribeBlackSunOpen' || fx.kind==='scribeBlackSunClose'){
    const t=1-k,r=(fx.radius||360)*(.28+t*.72);ctx.save();ctx.globalAlpha=k*.78;ctx.strokeStyle='#9d7be8';ctx.shadowColor='#8c65d8';ctx.shadowBlur=22;ctx.lineWidth=4+3*k;ctx.beginPath();ctx.ellipse(fx.x,fx.y,r,r*.62,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='rgba(14,8,31,.18)';ctx.beginPath();ctx.ellipse(fx.x,fx.y,r*.7,r*.42,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='blackSunEnergyStream' || fx.kind==='scribeDualCast'){
    ctx.save();ctx.globalAlpha=k*.82;ctx.strokeStyle='#a88af0';ctx.shadowColor='#8d67db';ctx.shadowBlur=18;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(fx.x,fx.y);ctx.lineTo(fx.toX??fx.x,fx.toY??fx.y);ctx.stroke();ctx.fillStyle='#d9caff';ctx.beginPath();ctx.arc(fx.x,fx.y,4+4*(1-k),0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='rocketSmoke'){const r=fx.radius||8;ctx.globalAlpha=k*.34;const cloud=ctx.createRadialGradient(fx.x,fx.y,1,fx.x,fx.y,r);cloud.addColorStop(0,'rgba(218,218,205,.5)');cloud.addColorStop(.55,'rgba(135,143,139,.28)');cloud.addColorStop(1,'rgba(95,105,104,0)');ctx.fillStyle=cloud;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='rocketFlame'){ctx.globalAlpha=k*.9;ctx.fillStyle='#ef5a2c';ctx.beginPath();ctx.moveTo(fx.x+10,fx.y);ctx.lineTo(fx.x- (fx.radius||8),fx.y-3);ctx.lineTo(fx.x-3,fx.y);ctx.lineTo(fx.x-(fx.radius||8),fx.y+3);ctx.closePath();ctx.fill();ctx.fillStyle='#ffd27a';ctx.fillRect(fx.x-4,fx.y-1.2,8,2.4);}
  else if(fx.kind==='rocketFireball'){const r=(fx.radius||54)*(1-k*.6);const fire=ctx.createRadialGradient(fx.x,fx.y,1,fx.x,fx.y,r);fire.addColorStop(0,'#fff6c8');fire.addColorStop(.25,'#ffd06b');fire.addColorStop(.66,'#f05a2d');fire.addColorStop(1,'rgba(125,34,24,0)');ctx.globalAlpha=k*.68;ctx.fillStyle=fire;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='chestSpark'){ctx.strokeStyle='#ffe5a0';ctx.lineWidth=2;for(let i=0;i<8;i++){const a=i*Math.PI/4,r=8+(1-k)*22;ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*4,fx.y+Math.sin(a)*4);ctx.lineTo(fx.x+Math.cos(a)*r,fx.y+Math.sin(a)*r);ctx.stroke();}}
  else if(fx.kind==='casing'){const sc=fx.casingScale||1;ctx.translate(fx.x,fx.y);ctx.rotate(fx.rot);ctx.scale(sc,sc);ctx.fillStyle='#7e4f20';ctx.fillRect(-3,-1.4,7,3);ctx.fillStyle=fx.casingTint||'#e3bd62';ctx.fillRect(-2,-1,4,2);ctx.fillStyle='#fff0ad';ctx.fillRect(1,-1,2,1);ctx.fillStyle='#6b472b';ctx.fillRect(-3,1,1,1);}
  else if(fx.kind==='metalImpactSparks'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k*.95;ctx.lineCap='round';
    const count=fx.count||9;for(let i=0;i<count;i++){const a=(i/count)*Math.PI*2+(fx.rotation||0),r=fx.radius||18;const len=r*(.45+.35*Math.sin(i*17.3+1));ctx.strokeStyle=i%3===0?'#fff5c2':i%3===1?'#ffc36b':'#e98d43';ctx.lineWidth=i%3===0?2:1.2;ctx.beginPath();ctx.moveTo(Math.cos(a)*3,Math.sin(a)*3);ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len);ctx.stroke();}ctx.restore();
  }
  else if(fx.kind==='teslaArc'){ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#73eaff';ctx.lineWidth=5;ctx.beginPath();fx.points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});ctx.stroke();ctx.strokeStyle='#f0ffff';ctx.lineWidth=1.8;ctx.beginPath();fx.points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});ctx.stroke();}
  else if(fx.kind==='teslaGeneratorBlast'){const t=1-k,r=12+t*(fx.radius||138);ctx.strokeStyle='#8ff7ff';ctx.lineWidth=3+3*k;ctx.shadowColor='#62e8f5';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#d9ffff';ctx.lineWidth=2;for(let i=0;i<12;i++){const a=i*Math.PI/6+t*.22,inner=r*.55,outer=r*(.78+.12*Math.sin(i*2+t*8));ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*inner,fx.y+Math.sin(a)*inner);ctx.lineTo(fx.x+Math.cos(a+.08)*outer,fx.y+Math.sin(a+.08)*outer);ctx.stroke();}ctx.fillStyle='#dfffff';ctx.globalAlpha=k*.72;ctx.beginPath();ctx.arc(fx.x,fx.y,7+t*22,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='looperCounterWindow'){
   const t=1-k,r=(fx.radius||58)+t*32;ctx.save();ctx.globalAlpha=k*.8;
   ctx.strokeStyle='#a1f5ff';ctx.shadowColor='#69eaff';ctx.shadowBlur=15;ctx.lineWidth=3;
   ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
   ctx.fillStyle='#ddffff';ctx.font='bold 11px monospace';ctx.textAlign='center';ctx.fillText('COUNTER',fx.x,fx.y-r-8);ctx.restore();
  }
  else if(fx.kind==='thrownWeaponHit'||fx.kind==='weaponDropImpact'){
   const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate((fx.weapon||0)*.17+t*.4);
   ctx.strokeStyle=fx.kind==='thrownWeaponHit'?'#f8df9b':'#b8c5bd';ctx.lineWidth=2;ctx.beginPath();
   ctx.arc(0,0,4+t*19,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  else if(fx.kind==='headshot'){
    // Compact, bright confirmation at the hit point; the expanding ring below
    // carries the distance cue so the two effects no longer compete visually.
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate(Math.PI/8*t);
    ctx.strokeStyle='#f6e2ad';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(0,0,4+t*12,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#d99b5c';ctx.lineWidth=1.35;ctx.lineCap='round';
    for(let i=0;i<8;i++){const a=i*Math.PI/4,r=7+t*9;ctx.beginPath();ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*(r+4+2*t),Math.sin(a)*(r+4+2*t));ctx.stroke();}
    ctx.fillStyle='#fff7d6';ctx.globalAlpha=k*.72;ctx.beginPath();ctx.arc(0,0,2+t*2.5,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='headshotRing'){
    const t=1-k;ctx.strokeStyle='#eadfbd';ctx.lineWidth=1.05;ctx.beginPath();ctx.arc(fx.x,fx.y,5+t*28,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=k*.18;ctx.fillStyle='#d6b36e';ctx.beginPath();ctx.arc(fx.x,fx.y,2+t*5,0,Math.PI*2);ctx.fill();
  }
  else if(fx.kind==='geistVanish' || fx.kind==='geistAppear' || fx.kind==='geistDistortion'){
    const t=1-k,r=(fx.radius||48)*(fx.kind==='geistDistortion'?.42+t*.58:.35+t*.8);
    ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k*.78;
    ctx.strokeStyle='#82faff';ctx.shadowColor='#28dfff';ctx.shadowBlur=18;ctx.lineWidth=2.2;
    for(let ring=0;ring<3;ring++){const rr=r*(.48+ring*.25);ctx.beginPath();ctx.ellipse(Math.sin(gameClock*13+ring)*3,0,rr,rr*.72,Math.sin(gameClock*5+ring)*.08,0,Math.PI*2);ctx.stroke();}
    ctx.shadowBlur=0;ctx.strokeStyle='#e4ffff';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-r*.55,-r*.1);ctx.lineTo(-r*.12,-r*.34);ctx.lineTo(r*.08,r*.22);ctx.lineTo(r*.48,-r*.2);ctx.stroke();
    ctx.fillStyle='#bfffff';ctx.globalAlpha=k*.32;ctx.beginPath();ctx.arc(0,0,r*.22,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='grenadierGrenadeTell'){
    // A short local fuse/hand cue warns about the throw without revealing its arc or landing point.
    const t=1-k;ctx.save();ctx.strokeStyle='#ffc16f';ctx.lineWidth=2;ctx.globalAlpha=k*.82;
    ctx.beginPath();ctx.arc(fx.x,fx.y,5+t*8,-Math.PI*.72,Math.PI*.72);ctx.stroke();
    ctx.fillStyle='#ffcf83';ctx.beginPath();ctx.arc(fx.x,fx.y,2+t*1.5,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='uberCoverKnifeTell'){const t=1-k,dir=fx.facing||1;ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(dir,1);ctx.globalAlpha=k*.9;ctx.strokeStyle='#e6ece2';ctx.lineCap='round';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-26,-22);ctx.lineTo(-8,-55-t*8);ctx.moveTo(26,-22);ctx.lineTo(8,-55-t*8);ctx.stroke();ctx.strokeStyle='#d3b06b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-29,13+t*12,Math.PI*1.08,Math.PI*1.92);ctx.stroke();ctx.restore();}
  else if(fx.kind==='uberCoverKnifeStrike'){const t=1-k,dir=fx.facing||1;ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(dir,1);ctx.globalAlpha=k;ctx.strokeStyle='#eef4e8';ctx.lineCap='round';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-30,-31);ctx.lineTo(24,18);ctx.moveTo(30,-31);ctx.lineTo(-24,18);ctx.stroke();ctx.strokeStyle='#d8b36d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-21,-37);ctx.lineTo(30,8);ctx.moveTo(21,-37);ctx.lineTo(-30,8);ctx.stroke();ctx.restore();}
  else if(fx.kind==='uberObstacleBreakTell'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k*.88;
    ctx.strokeStyle='#e5d1a6';ctx.lineWidth=2.4;ctx.setLineDash([5,4]);ctx.beginPath();ctx.arc(0,0,18+t*24,-Math.PI*.82,Math.PI*.82);ctx.stroke();ctx.setLineDash([]);
    ctx.strokeStyle='#ffb967';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo((fx.targetX||fx.x)-fx.x,-18-t*16);ctx.stroke();
    ctx.restore();
  }
  else if(fx.kind==='uberLowerKnifeTell'){
    const t=1-k,dir=fx.facing||1;ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(dir,1);ctx.globalAlpha=k*.9;
    ctx.strokeStyle='#e2e9df';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-29,8);ctx.lineTo(-12,-13-t*7);ctx.moveTo(29,8);ctx.lineTo(12,-13-t*7);ctx.stroke();
    ctx.strokeStyle='#ffb96a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,2,12+t*19,Math.PI*.08,Math.PI*.92);ctx.stroke();ctx.restore();
  }
  else if(fx.kind==='totenkopfRocketBlast'){
    const t=1-k,r=12+t*(fx.radius||172);ctx.save();ctx.globalAlpha=k;
    const glow=ctx.createRadialGradient(fx.x,fx.y,2,fx.x,fx.y,r);glow.addColorStop(0,'#fff4c4');glow.addColorStop(.18,'#ffb35d');glow.addColorStop(.48,'#bd5938');glow.addColorStop(1,'rgba(48,57,58,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#f7d39a';ctx.lineWidth=3+3*k;ctx.beginPath();ctx.arc(fx.x,fx.y,10+t*(fx.radius||172),0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#b9c0b5';ctx.lineWidth=2;for(let i=0;i<12;i++){const a=i*Math.PI/6+t*.35;ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*r*.35,fx.y+Math.sin(a)*r*.35);ctx.lineTo(fx.x+Math.cos(a)*(r*.72),fx.y+Math.sin(a)*(r*.72));ctx.stroke();}ctx.restore();
  }
  else if(fx.kind==='searchlightBreak'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    const glow=ctx.createRadialGradient(0,0,1,0,0,18+t*48);glow.addColorStop(0,'rgba(255,244,190,.9)');glow.addColorStop(.28,'rgba(255,174,79,.42)');glow.addColorStop(1,'rgba(255,174,79,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,18+t*48,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffe7a4';ctx.lineWidth=2;for(let i=0;i<10;i++){const a=i*Math.PI/5+t*.7;const r=8+t*38;ctx.beginPath();ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*(r+5),Math.sin(a)*(r+5));ctx.stroke();}
    ctx.strokeStyle='#9aa5a0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-9-t*8,-3-t*4);ctx.lineTo(5+t*8,6+t*7);ctx.moveTo(7+t*6,-8-t*5);ctx.lineTo(-4-t*5,8+t*5);ctx.stroke();ctx.restore();
  }
  else if(['wallTorchExtinguish','candelabraExtinguish'].includes(fx.kind)){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    const count=fx.kind==='candelabraExtinguish'?5:1;
    for(let i=0;i<count;i++){
      const ox=(i-(count-1)*.5)*9,flare=1-t;
      if(k>.2){ctx.strokeStyle='#ffb65f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ox,3);ctx.quadraticCurveTo(ox-6-flare*8,-7-t*18,ox+Math.sin(t*7+i)*4,-16-t*22);ctx.stroke();}
      const smoke=ctx.createRadialGradient(ox,-14-t*22,1,ox,-14-t*22,8+t*15);
      smoke.addColorStop(0,'rgba(206,205,185,.48)');smoke.addColorStop(1,'rgba(85,94,91,0)');
      ctx.fillStyle=smoke;ctx.beginPath();ctx.arc(ox,-14-t*22,8+t*15,0,Math.PI*2);ctx.fill();
      for(let spark=0;spark<4;spark++){const a=spark*Math.PI*.5+t*2+i;ctx.fillStyle=spark%2?'#ff8b45':'#ffd78b';ctx.fillRect(ox+Math.cos(a)*(4+t*19),-9+Math.sin(a)*(3+t*12),2,2);}
    }
    ctx.restore();
  }
  else if(['wallLampShatter','ceilingLampShatter','chandelierCrash'].includes(fx.kind)){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    const shards=fx.kind==='chandelierCrash'?18:10;
    const radius=fx.radius||36;
    const glow=ctx.createRadialGradient(0,0,1,0,0,radius*(.35+t*.7));
    glow.addColorStop(0,'rgba(226,250,255,.62)');glow.addColorStop(.24,'rgba(150,221,241,.3)');glow.addColorStop(1,'rgba(94,159,184,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,radius*(.35+t*.7),0,Math.PI*2);ctx.fill();
    for(let i=0;i<shards;i++){
      const a=i/shards*Math.PI*2+(fx.seed%31)*.01;
      const r=6+t*(18+(i%4)*9),len=3+(i%3)*2;
      ctx.fillStyle=i%3===0?'#f4fcff':i%3===1?'#9ddbe9':'#d7e8e7';
      ctx.beginPath();ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a+.12)* (r+len),Math.sin(a+.12)*(r+len));ctx.lineTo(Math.cos(a-.08)*(r+len*1.6),Math.sin(a-.08)*(r+len*1.6));ctx.closePath();ctx.fill();
    }
    if(fx.kind==='chandelierCrash'){
      ctx.strokeStyle='#b9a36f';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-2,-8);ctx.lineTo(-8+t*5,10+t*20);ctx.lineTo(7-t*5,17+t*28);ctx.stroke();
    }
    ctx.restore();
  }
  else if(fx.kind==='industrialLampShort'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    ctx.strokeStyle='#9ff8ff';ctx.shadowColor='#69dffa';ctx.shadowBlur=15;ctx.lineWidth=2.2;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+t*.9,r=7+t*(24+(i%3)*7);
      ctx.beginPath();ctx.moveTo(Math.cos(a)*3,Math.sin(a)*3);ctx.lineTo(Math.cos(a+.16)*r,Math.sin(a+.16)*r);ctx.lineTo(Math.cos(a-.1)*(r+7),Math.sin(a-.1)*(r+7));ctx.stroke();
    }
    ctx.shadowBlur=0;ctx.fillStyle='#edffff';ctx.beginPath();ctx.arc(0,0,3+t*8,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='signalLampBurst'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    for(let ring=0;ring<3;ring++){
      ctx.strokeStyle=ring===0?'#aaf5ff':ring===1?'#e7d18e':'#f18a60';ctx.lineWidth=2.2-ring*.35;
      ctx.beginPath();ctx.arc(0,0,5+t*(22+ring*12),0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle='#f5fbff';ctx.shadowColor='#9ceeff';ctx.shadowBlur=15;ctx.beginPath();ctx.arc(0,0,3+t*5,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='signalMastBreak'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    ctx.strokeStyle='#d5c7a2';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-3,-8);ctx.lineTo(-2+t*18,8+t*24);ctx.lineTo(9+t*21,23+t*30);ctx.stroke();
    ctx.strokeStyle='#f47764';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-8,8+t*35,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<8;i++){const a=i*Math.PI/4+t;ctx.fillStyle=i%2?'#ff9b67':'#ffe19a';ctx.fillRect(Math.cos(a)*(8+t*35),-8+Math.sin(a)*(8+t*26),3,3);}
    ctx.fillStyle='#a1aaa2';const smoke=ctx.createRadialGradient(0,-28-t*22,1,0,-28-t*22,14+t*13);smoke.addColorStop(0,'rgba(180,188,177,.35)');smoke.addColorStop(1,'rgba(80,92,89,0)');ctx.fillStyle=smoke;ctx.beginPath();ctx.arc(0,-28-t*22,14+t*13,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='flameExtinguish'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    ctx.strokeStyle='#c1c9c0';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-9,-12-t*16,9,-18-t*24,Math.sin(t*5)*8,-36-t*22);ctx.stroke();
    ctx.fillStyle='#6f7972';const puff=ctx.createRadialGradient(0,-20-t*13,1,0,-20-t*13,8+t*19);puff.addColorStop(0,'rgba(190,196,185,.3)');puff.addColorStop(1,'rgba(70,80,78,0)');ctx.fillStyle=puff;ctx.beginPath();ctx.arc(0,-20-t*13,8+t*19,0,Math.PI*2);ctx.fill();
    if(k>.45){ctx.fillStyle='#fb9d50';ctx.fillRect(-2,3+t*3,3,2);}ctx.restore();
  }
  else if(fx.kind==='electricLightShort'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.globalAlpha=k;
    ctx.strokeStyle='#9df7ff';ctx.shadowColor='#5edff5';ctx.shadowBlur=16;ctx.lineWidth=2.4;
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2+t*.5,r=12+t*35;ctx.beginPath();ctx.moveTo(Math.cos(a)*4,Math.sin(a)*4);ctx.lineTo(Math.cos(a+.2)*r,Math.sin(a+.2)*r);ctx.lineTo(Math.cos(a-.12)*(r+8),Math.sin(a-.12)*(r+8));ctx.stroke();}
    ctx.restore();
  }
  else if(fx.kind==='uberObstacleBreak'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.strokeStyle='#d9ccb1';ctx.lineWidth=2+3*k;
    for(let i=0;i<9;i++){const a=i*Math.PI*2/9+t*.6;ctx.beginPath();ctx.moveTo(Math.cos(a)*8,Math.sin(a)*8);ctx.lineTo(Math.cos(a)*(fx.radius||54)*(.5+t*.5),Math.sin(a)*(fx.radius||54)*(.5+t*.5));ctx.stroke();}
    ctx.restore();
  }
  else if(fx.kind==='snifferTell'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.strokeStyle='#a9bc88';ctx.lineWidth=2;ctx.globalAlpha=k*.85;ctx.beginPath();ctx.arc(0,0,10+t*24,-.75,.75);ctx.stroke();ctx.beginPath();ctx.arc(0,0,16+t*34,Math.PI-.58,Math.PI+.58);ctx.stroke();ctx.fillStyle='#d5e1a8';ctx.beginPath();ctx.arc(0,0,2+t*3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='snifferSlash'){
    const t=1-k,dir=fx.facing||1;ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(dir,1);ctx.strokeStyle='#d8e0c0';ctx.lineCap='round';ctx.lineWidth=3+2*k;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-5+i*7,-12+i*5);ctx.quadraticCurveTo(12+t*10,-20+i*5,28+t*17,-8+i*7);ctx.stroke();}ctx.strokeStyle='#8ca174';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(4,-20);ctx.lineTo(34+t*12,3);ctx.stroke();ctx.restore();
  }
  else if(fx.kind==='snifferFuse'){
    const t=1-k;ctx.save();ctx.globalAlpha=.55+.45*Math.sin(gameClock*38);ctx.strokeStyle='#ff9850';ctx.shadowColor='#ff5e2d';ctx.shadowBlur=14;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(fx.x,fx.y,5+t*15,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ffe18b';ctx.beginPath();ctx.arc(fx.x,fx.y,2+t*3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='snifferExplosion'){
    const t=1-k,r=10+t*66;ctx.save();const glow=ctx.createRadialGradient(fx.x,fx.y,2,fx.x,fx.y,r);glow.addColorStop(0,'#fff2b7');glow.addColorStop(.28,'#ffad52');glow.addColorStop(.67,'#9b593d');glow.addColorStop(1,'rgba(59,65,48,0)');ctx.globalAlpha=k*.9;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e6bd79';ctx.lineWidth=2+3*k;ctx.beginPath();ctx.arc(fx.x,fx.y,14+t*76,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  else if(fx.kind==='shieldImpact'){
    const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate(fx.angle||0);ctx.strokeStyle=fx.returnedToPlayer?'#ff7656':'#ffe2a0';ctx.lineWidth=2+2*k;ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(12+t*15,0);ctx.moveTo(2,-3);ctx.lineTo(8+t*8,-12-t*9);ctx.moveTo(2,3);ctx.lineTo(8+t*8,12+t*9);ctx.stroke();ctx.fillStyle='#fff5ce';ctx.globalAlpha=k*.8;ctx.beginPath();ctx.arc(0,0,3+t*5,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  else if(fx.kind==='shieldMuzzle'){const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate(fx.angle||0);ctx.globalAlpha=k;ctx.fillStyle='#ffb85d';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(12+t*12,-5-t*3);ctx.lineTo(8+t*6,0);ctx.lineTo(12+t*12,5+t*3);ctx.closePath();ctx.fill();ctx.fillStyle='#fff1bd';ctx.beginPath();ctx.arc(2,0,3+t*3,0,Math.PI*2);ctx.fill();ctx.restore();}
  else if(fx.kind==='turretMuzzle'){const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.rotate(fx.angle||0);const hue=fx.heavy?'#8fefff':'#ffbd70';ctx.globalAlpha=k;ctx.shadowColor=hue;ctx.shadowBlur=fx.heavy?28:18;ctx.fillStyle=hue;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(18+t*25,-5-t*5);ctx.lineTo(10+t*16,0);ctx.lineTo(18+t*25,5+t*5);ctx.closePath();ctx.fill();ctx.fillStyle=fx.heavy?'#f1ffff':'#fff2c8';ctx.beginPath();ctx.arc(3,0,3+t*5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=hue;ctx.lineWidth=2;for(let i=0;i<5;i++){const a=i*Math.PI*2/5+t*.8;ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(13+t*13,Math.sin(a)*10);ctx.stroke();}ctx.restore();}
  else if(fx.kind==='turretShockwave'){const t=1-k;ctx.save();ctx.translate(fx.x,fx.y);ctx.strokeStyle='#89edff';ctx.shadowColor='#52dfff';ctx.shadowBlur=15;ctx.lineWidth=2+2*k;ctx.beginPath();ctx.arc(0,0,8+t*42,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=k*.55;for(let i=0;i<8;i++){const a=i*Math.PI/4+t*.4;ctx.beginPath();ctx.moveTo(Math.cos(a)*(8+t*20),Math.sin(a)*(8+t*20));ctx.lineTo(Math.cos(a)*(18+t*43),Math.sin(a)*(18+t*43));ctx.stroke();}ctx.restore();}
  else if(fx.kind==='uberRage'){ctx.strokeStyle='#ff694d';ctx.lineWidth=4;ctx.beginPath();ctx.arc(fx.x,fx.y,18+(1-k)*58,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ff8a50';ctx.globalAlpha=k*.35;ctx.beginPath();ctx.arc(fx.x,fx.y,28+(1-k)*30,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='uberBackstab'){ctx.strokeStyle='#ffdc7b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(fx.x-12,fx.y-12);ctx.lineTo(fx.x+12,fx.y+12);ctx.moveTo(fx.x+12,fx.y-12);ctx.lineTo(fx.x-12,fx.y+12);ctx.stroke();}
  else if(fx.kind==='uberDeathCore'){const t=1-k;ctx.save();ctx.globalAlpha=k*.8;ctx.shadowColor='#bd4cff';ctx.shadowBlur=24;ctx.fillStyle='#9d36d8';ctx.beginPath();ctx.arc(fx.x,fx.y,8+t*38,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f0c5ff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(fx.x,fx.y,14+t*60,0,Math.PI*2);ctx.stroke();ctx.restore();}
  else if(fx.kind==='uberDeath'){ctx.strokeStyle='#d85cff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(fx.x,fx.y,18+(1-k)*85,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#f0c5ff';ctx.lineWidth=2;for(let i=0;i<10;i++){const a=i*Math.PI/5;ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*18,fx.y+Math.sin(a)*18);ctx.lineTo(fx.x+Math.cos(a)*(48+(1-k)*42),fx.y+Math.sin(a)*(48+(1-k)*42));ctx.stroke();}}
  else if(fx.kind==='knifeArc'){const t=1-k;ctx.strokeStyle='#e6e9dd';ctx.lineWidth=4;ctx.beginPath();ctx.arc(fx.x,fx.y,13+t*23,-.9,.65);ctx.stroke();ctx.strokeStyle='#aeb6ad';ctx.lineWidth=1.5;ctx.stroke();}
  else if(fx.kind==='uberKnifeTell'){const t=1-k,dir=fx.facing||1;ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(dir,1);ctx.globalAlpha=k*.8;ctx.strokeStyle='#d5d9cb';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-38,-25);ctx.lineTo(-20,-49-t*6);ctx.moveTo(38,-25);ctx.lineTo(20,-49-t*6);ctx.stroke();ctx.fillStyle='#ffcf74';ctx.beginPath();ctx.arc(0,0,3+t*5,0,Math.PI*2);ctx.fill();ctx.restore();}
  else if(fx.kind==='uberKnifeCross'){const t=1-k,dir=fx.facing||1;ctx.save();ctx.translate(fx.x,fx.y);ctx.scale(dir,1);ctx.globalAlpha=k*.9;ctx.lineCap='round';ctx.strokeStyle='#f1f0d9';ctx.shadowColor='#fff2c4';ctx.shadowBlur=12;ctx.lineWidth=5+2*k;ctx.beginPath();ctx.moveTo(-42-t*12,-28);ctx.lineTo(25+t*12,20);ctx.moveTo(-34-t*10,22);ctx.lineTo(38+t*10,-24);ctx.stroke();ctx.strokeStyle='#9caeaa';ctx.shadowBlur=0;ctx.lineWidth=1.5;ctx.stroke();ctx.restore();}
  else if(fx.kind==='muzzleSmoke'){ctx.fillStyle='#c5c9b8';ctx.beginPath();ctx.arc(fx.x,fx.y,4+(1-k)*13,0,Math.PI*2);ctx.fill();}
   else if(fx.kind==='doorDust'){ctx.fillStyle='#c5b18b';ctx.beginPath();ctx.arc(fx.x,fx.y,3+(1-k)*12,0,Math.PI*2);ctx.fill();}
   else if(fx.kind==='blast'){const t=1-k,r=fx.radius*(.18+.82*t);ctx.globalAlpha=(1-t)*.42;const glow=ctx.createRadialGradient(fx.x,fx.y,2,fx.x,fx.y,fx.radius*.68);glow.addColorStop(0,'#fff5c5');glow.addColorStop(.22,'#ffbb62');glow.addColorStop(1,'#e85b2700');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx.x,fx.y,fx.radius*.68,0,Math.PI*2);ctx.fill();ctx.globalAlpha=k*.86;ctx.strokeStyle='#ffd38a';ctx.lineWidth=2+5*k;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=k*.58;ctx.strokeStyle='#f28a47';ctx.lineWidth=2;ctx.beginPath();ctx.arc(fx.x,fx.y,r*.72,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
 }
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawAtmosphereFx( ...args ) { sync(); return drawAtmosphereFx(...args); },
    drawEnergyEffects( ...args ) { sync(); return drawEnergyEffects(...args); },
    drawSignalEffects( ...args ) { sync(); return drawSignalEffects(...args); },
    drawVisualFx( ...args ) { sync(); return drawVisualFx(...args); } });
}

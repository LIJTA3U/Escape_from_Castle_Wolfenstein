/** Dedicated canvas models for machines. */

export function drawMachineModel(e, scope = {}){
  const { gameClock, ctx } = scope;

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

export function drawUberMutantModel(e, scope = {}){
  const { drawUberMutantSprite, ctx, gameClock } = scope;
drawUberMutantSprite(ctx,e,gameClock);}

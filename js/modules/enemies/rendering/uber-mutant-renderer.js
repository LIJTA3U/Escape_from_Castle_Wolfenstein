export function drawUberMutantSprite(ctx,e,gameClock){
 // Spear of Destiny (MS-DOS) Ubermutant-inspired silhouette: hulking brown mutant, pale square face,
 // four cleaver arms and a six-port chest chaingun. Animation cycles between stance and gait.
 const x=e.x,y=e.y,p=e.runPhase||0,step=Math.sin(p*3.1)*5,arm=e.uberRage?Math.sin(gameClock*17)*8:Math.sin(p*2)*3;
 const upperAttackActive=(e.uberOverheadTimer||0)>0||(e.uberMeleeTimer||0)>0;
 ctx.save();ctx.imageSmoothingEnabled=false;
 // Boots and bulky brown trousers.
 ctx.fillStyle='#171a1a';ctx.fillRect(x+10,y-17,37,15);ctx.fillRect(x+68,y-17,36,15);
 ctx.fillStyle='#4b3525';ctx.fillRect(x+15+step,y-55,31,42);ctx.fillRect(x+68-step,y-55,31,42);
 ctx.fillStyle='#80603c';ctx.fillRect(x+12+step,y-51,38,17);ctx.fillRect(x+66-step,y-51,38,17);
 // Heavy brown Wehrmacht-style field jacket, leather webbing and reinforced shoulder plates.
 ctx.fillStyle='#35271e';ctx.beginPath();ctx.moveTo(x+13,y-126);ctx.lineTo(x+31,y-146);ctx.lineTo(x+80,y-146);ctx.lineTo(x+101,y-124);ctx.lineTo(x+108,y-66);ctx.lineTo(x+87,y-47);ctx.lineTo(x+24,y-47);ctx.lineTo(x+5,y-69);ctx.closePath();ctx.fill();
 ctx.fillStyle='#795738';ctx.beginPath();ctx.moveTo(x+19,y-123);ctx.lineTo(x+36,y-139);ctx.lineTo(x+76,y-139);ctx.lineTo(x+96,y-119);ctx.lineTo(x+92,y-70);ctx.lineTo(x+76,y-57);ctx.lineTo(x+31,y-57);ctx.lineTo(x+15,y-73);ctx.closePath();ctx.fill();
 ctx.fillStyle='#a47b4b';ctx.fillRect(x+23,y-119,15,43);ctx.fillRect(x+77,y-119,13,41);ctx.strokeStyle='#c49b66';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+20,y-116);ctx.lineTo(x+39,y-98);ctx.lineTo(x+31,y-68);ctx.moveTo(x+92,y-115);ctx.lineTo(x+74,y-96);ctx.lineTo(x+85,y-68);ctx.stroke();
 ctx.fillStyle='#d1b27a';for(const [rx,ry] of [[22,-116],[92,-115],[29,-78],[85,-78],[40,-133],[76,-133]]){ctx.beginPath();ctx.arc(x+rx,y+ry,2.4,0,Math.PI*2);ctx.fill();}
 // Broad jacket lapels, ribbed shoulder pads, sewn seams and ammunition pouches.
 ctx.fillStyle='#4c3728';ctx.beginPath();ctx.moveTo(x+28,y-136);ctx.lineTo(x+47,y-122);ctx.lineTo(x+39,y-106);ctx.lineTo(x+18,y-121);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+80,y-136);ctx.lineTo(x+65,y-122);ctx.lineTo(x+75,y-106);ctx.lineTo(x+97,y-121);ctx.closePath();ctx.fill();
 ctx.fillStyle='#9b7549';ctx.fillRect(x+12,y-125,20,9);ctx.fillRect(x+82,y-125,20,9);ctx.strokeStyle='#c5a06a';ctx.lineWidth=2;ctx.strokeRect(x+12,y-125,20,9);ctx.strokeRect(x+82,y-125,20,9);
 ctx.fillStyle='#342820';ctx.fillRect(x+13,y-89,21,19);ctx.fillRect(x+83,y-89,21,19);ctx.fillStyle='#8f6b45';ctx.fillRect(x+15,y-87,17,13);ctx.fillRect(x+85,y-87,17,13);ctx.fillStyle='#d4b77c';ctx.fillRect(x+20,y-84,7,2);ctx.fillRect(x+90,y-84,7,2);
 ctx.strokeStyle='#c59b65';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x+29,y-128);ctx.lineTo(x+43,y-105);ctx.lineTo(x+37,y-77);ctx.moveTo(x+83,y-128);ctx.lineTo(x+69,y-105);ctx.lineTo(x+75,y-77);ctx.stroke();
 // Four separate articulated arms. Upper pair carries the knives; lower pair braces the torso.
ctx.strokeStyle='#8a6440';
ctx.lineWidth=15;
ctx.lineCap='round';

ctx.beginPath();

// Upper arms are drawn in their resting pose only when no overhead/melee
// animation owns them. The attack pose below replaces these same two limbs;
// it must never be rendered as an extra third pair.
if(!upperAttackActive){
 ctx.moveTo(x+20,y-119);
 ctx.lineTo(x+5,y-111+arm*.25);
 ctx.lineTo(x+1,y-91+arm*.25);
 ctx.moveTo(x+91,y-119);
 ctx.lineTo(x+106,y-111-arm*.25);
 ctx.lineTo(x+110,y-91-arm*.25);
}
// Lower pair remains independently articulated at the waist.
ctx.moveTo(x+22,y-91);
ctx.lineTo(x-2,y-75+step);
ctx.lineTo(x+3,y-57+step);
ctx.moveTo(x+89,y-91);
ctx.lineTo(x+113,y-75-step);
ctx.lineTo(x+109,y-57-step);
ctx.stroke();

// Hands: the raised pair belongs to the active attack pose; lower hands stay visible.
ctx.fillStyle='#bd9870';
if(!upperAttackActive){
 for(const [hx,hy] of [[1,-91+arm*.25],[110,-91-arm*.25]]){
  ctx.beginPath();ctx.arc(x+hx,y+hy,8,0,Math.PI*2);ctx.fill();
 }
}
for(const [hx,hy] of [[3,-57+step],[109,-57-step]]){
 ctx.beginPath();ctx.arc(x+hx,y+hy,8,0,Math.PI*2);ctx.fill();
}

// Upper-arm knives disappear from the palm after their projectile is released.
if(!upperAttackActive&&!e.uberKnifeLeftThrown){
 ctx.fillStyle='#282d2d';ctx.fillRect(x-4,y-91+arm*.25,8,17);
 ctx.fillStyle='#c9cec7';ctx.beginPath();ctx.moveTo(x-10,y-78+arm*.25);ctx.lineTo(x-23,y-63+arm*.25);ctx.lineTo(x-2,y-70+arm*.25);ctx.closePath();ctx.fill();
}
if(!upperAttackActive&&!e.uberKnifeRightThrown){
 ctx.fillStyle='#282d2d';ctx.fillRect(x+107,y-91-arm*.25,8,17);
 ctx.fillStyle='#c9cec7';ctx.beginPath();ctx.moveTo(x+113,y-78-arm*.25);ctx.lineTo(x+126,y-63-arm*.25);ctx.lineTo(x+105,y-70-arm*.25);ctx.closePath();ctx.fill();
}
 // Lower hands and their short blades remain attached to the forearms at rest.
 // During the dedicated slash or smash animation, only the animated limbs/blades
 // are drawn, preventing duplicate knives and frozen wrists under the moving pose.
 if(!(e.uberLowerSlashTimer>0)&&!(e.uberBreakTimer>0)){
  ctx.fillStyle='#bd9870';for(const [hx,hy] of [[3,-57+step],[109,-57-step]]){ctx.beginPath();ctx.arc(x+hx,y+hy,8,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#30363a';ctx.fillRect(x-1,y-62+step,8,12);ctx.fillRect(x+106,y-62-step,8,12);
  ctx.fillStyle='#c9cec7';ctx.beginPath();ctx.moveTo(x-7,y-61+step);ctx.lineTo(x+3,y-82+step);ctx.lineTo(x+11,y-61+step);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+101,y-61-step);ctx.lineTo(x+111,y-82-step);ctx.lineTo(x+119,y-61-step);ctx.closePath();ctx.fill();
 }
 // The lower pair of knives gets its own wind-up, crossing sweep and recovery.
 if((e.uberLowerSlashTimer||0)>0){
  const duration=Math.max(.55,e.uberLowerSlashDuration||.82);
  const progress=Math.max(0,Math.min(1,1-e.uberLowerSlashTimer/duration));
  const face=(e.lookDir||1)<0?-1:1;
  const ease=t=>t*t*(3-2*t);
  const pull=ease(Math.max(0,Math.min(1,progress/.34)));
  const slice=ease(Math.max(0,Math.min(1,(progress-.25)/.42)));
  const settle=ease(Math.max(0,Math.min(1,(progress-.68)/.32)));
  const pose=(base,back,front)=>base+(back-base)*pull+(front-back)*slice+(base-front)*settle;
  const leftX=pose(3,-10,3+face*38),leftY=pose(-57,-91,-48);
  const rightX=pose(109,120,109+face*30),rightY=pose(-57,-91,-66);
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#947047';ctx.lineWidth=14;
  ctx.beginPath();ctx.moveTo(x+22,y-91);ctx.lineTo(x+14,y-77-pull*9);ctx.lineTo(x+leftX,y+leftY);
  ctx.moveTo(x+89,y-91);ctx.lineTo(x+99,y-77-pull*9);ctx.lineTo(x+rightX,y+rightY);ctx.stroke();
  ctx.fillStyle='#c29b70';for(const [hx,hy] of [[leftX,leftY],[rightX,rightY]]){ctx.beginPath();ctx.arc(x+hx,y+hy,8,0,Math.PI*2);ctx.fill();}
  const lowerBlade=(hx,hy,side)=>{ctx.save();ctx.translate(x+hx,y+hy);ctx.rotate(face*.28+side*.25+(1-settle)*face*.14);ctx.fillStyle='#313b3d';ctx.fillRect(-3,-5,7,12);ctx.fillStyle='#dce5df';ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(face*13+side*3,30+slice*9);ctx.lineTo(face*3,10);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff1c9';ctx.lineWidth=1.2;ctx.stroke();ctx.restore();};
  lowerBlade(leftX,leftY,-1);lowerBlade(rightX,rightY,1);
  if(progress>.28&&progress<.74){ctx.strokeStyle='#dceef0';ctx.globalAlpha=.48;ctx.lineWidth=2.8;ctx.beginPath();ctx.moveTo(x+leftX,y+leftY+6);ctx.quadraticCurveTo(x+48+face*37,y-89,x+rightX,y+rightY+7);ctx.stroke();}
  ctx.restore();
 }
 // A four-arm smash: the lower pair rises above the shoulders and hammers down.
 if((e.uberBreakTimer||0)>0){
  const duration=Math.max(.6,e.uberBreakDuration||1.02);
  const progress=Math.max(0,Math.min(1,1-e.uberBreakTimer/duration));
  const face=(e.lookDir||1)<0?-1:1;
  if(e.uberBreakIsCover){
   const lift=Math.max(0,Math.min(1,progress/.38));
   const cut=Math.max(0,Math.min(1,(progress-.30)/.34));
   const recover=Math.max(0,Math.min(1,(progress-.69)/.31));
   const blend=(a,b,t)=>a+(b-a)*t;
   const left={x:blend(9,3+face*36,cut),y:blend(-65,-42,recover)};
   const right={x:blend(103,109+face*32,cut),y:blend(-65,-58,recover)};
   ctx.save();ctx.lineCap='round';ctx.strokeStyle='#9a714f';ctx.lineWidth=16;
   ctx.beginPath();ctx.moveTo(x+24,y-92);ctx.lineTo(x+18,y-124-lift*27);ctx.lineTo(x+left.x,y+left.y);
   ctx.moveTo(x+87,y-92);ctx.lineTo(x+94,y-124-lift*27);ctx.lineTo(x+right.x,y+right.y);ctx.stroke();
   const blade=(hand,side)=>{ctx.save();ctx.translate(x+hand.x,y+hand.y);ctx.rotate(face*.18+side*.22);ctx.fillStyle='#30383a';ctx.fillRect(-3,-5,7,12);ctx.fillStyle='#e0e8e1';ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(face*13+side*2,31);ctx.lineTo(face*3,9);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff0c8';ctx.lineWidth=1.2;ctx.stroke();ctx.restore();};
   blade(left,-1);blade(right,1);
   if(progress>.34&&progress<.76){ctx.globalAlpha=.58;ctx.strokeStyle='#eef4e8';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+left.x,y+left.y+7);ctx.lineTo(x+56+face*34,y-91);ctx.lineTo(x+right.x,y+right.y+7);ctx.stroke();}
   ctx.restore();
  }else{
   const raise=Math.max(0,Math.min(1,progress/.48));
   const slam=Math.max(0,Math.min(1,(progress-.48)/.2));
   const settle=Math.max(0,Math.min(1,(progress-.7)/.3));
   const lift=raise*(1-slam)*76,drop=slam*48;
   ctx.save();ctx.lineCap='round';ctx.strokeStyle='#9a714f';ctx.lineWidth=17;
   ctx.beginPath();ctx.moveTo(x+24,y-92);ctx.lineTo(x+20,y-130-lift+drop);ctx.lineTo(x+9,y-65+drop*(1-settle));
   ctx.moveTo(x+87,y-92);ctx.lineTo(x+92,y-130-lift+drop);ctx.lineTo(x+103,y-65+drop*(1-settle));ctx.stroke();
   ctx.fillStyle='#c3a17e';ctx.beginPath();ctx.arc(x+9,y-65+drop*(1-settle),10,0,Math.PI*2);ctx.arc(x+103,y-65+drop*(1-settle),10,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#e3ddd0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+7,y-65+drop*(1-settle));ctx.lineTo(x-1,y-42+drop*(1-settle));ctx.moveTo(x+105,y-65+drop*(1-settle));ctx.lineTo(x+113,y-42+drop*(1-settle));ctx.stroke();
   if(progress>.48&&progress<.78){ctx.globalAlpha=.48;ctx.strokeStyle='#e3d1ac';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+56,y-45,24+(progress-.48)*70,Math.PI*1.08,Math.PI*1.92);ctx.stroke();}
   ctx.restore();
  }
 }
 // Chest-integrated rotary gun with six barrels.
 ctx.fillStyle='#182326';ctx.beginPath();ctx.arc(x+56,y-97,23,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a7b5ad';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#176b68';ctx.beginPath();ctx.arc(x+56,y-97,17,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#79d2c1';ctx.lineWidth=2;ctx.stroke();
 for(let i=0;i<6;i++){const a=i*Math.PI/3+gameClock*2.2;ctx.fillStyle='#0d1719';ctx.beginPath();ctx.arc(x+56+Math.cos(a)*10,y-97+Math.sin(a)*10,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c0c9bd';ctx.lineWidth=1;ctx.stroke();}
 ctx.fillStyle='#20282b';ctx.fillRect(x+46,y-73,20,16);ctx.fillStyle='#9aa9a1';ctx.fillRect(x+50,y-70,12,3);
 // DOS-style Ubermutant head: pale square skin, cyan eyes, heavy angry brows and a wide open snarl.
 // Keep the face deliberately hard-edged, like the original low-resolution sprite.
 ctx.fillStyle='#101314';ctx.beginPath();ctx.moveTo(x+29,y-180);ctx.lineTo(x+31,y-199);ctx.lineTo(x+43,y-207);ctx.lineTo(x+57,y-204);ctx.lineTo(x+70,y-211);ctx.lineTo(x+83,y-203);ctx.lineTo(x+89,y-190);ctx.lineTo(x+84,y-175);ctx.lineTo(x+34,y-175);ctx.closePath();ctx.fill();
 ctx.fillStyle='#242522';ctx.beginPath();ctx.moveTo(x+34,y-193);ctx.lineTo(x+44,y-208);ctx.lineTo(x+57,y-205);ctx.lineTo(x+68,y-213);ctx.lineTo(x+82,y-205);ctx.lineTo(x+86,y-193);ctx.lineTo(x+74,y-198);ctx.lineTo(x+61,y-194);ctx.lineTo(x+47,y-197);ctx.closePath();ctx.fill();
 ctx.fillStyle='#49443a';ctx.beginPath();ctx.moveTo(x+40,y-199);ctx.quadraticCurveTo(x+54,y-211,x+69,y-205);ctx.quadraticCurveTo(x+80,y-210,x+83,y-201);ctx.strokeStyle='#49443a';ctx.lineWidth=3;ctx.stroke();
 ctx.strokeStyle='#77705f';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+42,y-199);ctx.quadraticCurveTo(x+53,y-205,x+67,y-201);ctx.moveTo(x+51,y-195);ctx.quadraticCurveTo(x+67,y-202,x+80,y-197);ctx.stroke();
 // Pale, almost ivory-grey skin with cool shadow planes and a square jaw.
 ctx.fillStyle='#68777b';ctx.fillRect(x+29,y-181,59,44);ctx.fillStyle='#c2c9c6';ctx.fillRect(x+33,y-183,51,43);ctx.fillStyle='#e0e2dc';ctx.fillRect(x+38,y-180,42,36);ctx.fillRect(x+42,y-146,34,5);
 ctx.fillStyle='#8b9798';ctx.fillRect(x+29,y-173,7,24);ctx.fillRect(x+82,y-174,7,24);ctx.fillStyle='#aeb8b5';ctx.fillRect(x+35,y-144,48,5);
 // The brows slope down toward the nose: this gives him the unmistakable hostile scowl.
 ctx.fillStyle='#25282a';ctx.beginPath();ctx.moveTo(x+37,y-177);ctx.lineTo(x+56,y-170);ctx.lineTo(x+57,y-166);ctx.lineTo(x+39,y-171);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+61,y-166);ctx.lineTo(x+62,y-170);ctx.lineTo(x+80,y-177);ctx.lineTo(x+78,y-171);ctx.closePath();ctx.fill();
 ctx.fillStyle='#d8f2ef';ctx.fillRect(x+42,y-168,12,6);ctx.fillRect(x+65,y-168,12,6);ctx.fillStyle='#35c6d5';ctx.fillRect(x+45,y-168,7,5);ctx.fillRect(x+67,y-168,7,5);ctx.fillStyle='#07171c';ctx.fillRect(x+49,y-168,3,5);ctx.fillRect(x+69,y-168,3,5);ctx.fillStyle='#58696a';ctx.fillRect(x+42,y-161,13,3);ctx.fillRect(x+65,y-161,13,3);
 // Broad, squared nose and a large open mouth with a visible upper row of teeth.
 ctx.fillStyle='#849193';ctx.fillRect(x+55,y-163,10,14);ctx.fillStyle='#e1e5df';ctx.fillRect(x+57,y-163,5,10);ctx.fillStyle='#626f70';ctx.fillRect(x+52,y-151,16,4);ctx.fillStyle='#172126';ctx.beginPath();ctx.moveTo(x+45,y-148);ctx.lineTo(x+77,y-149);ctx.lineTo(x+75,y-137);ctx.lineTo(x+50,y-136);ctx.closePath();ctx.fill();
 ctx.fillStyle='#f2f0df';ctx.fillRect(x+49,y-147,24,3);ctx.fillRect(x+52,y-144,3,3);ctx.fillRect(x+58,y-144,3,3);ctx.fillRect(x+64,y-144,3,3);ctx.fillRect(x+70,y-144,3,3);ctx.fillStyle='#8b3434';ctx.fillRect(x+54,y-139,17,2);ctx.fillStyle='#526164';ctx.fillRect(x+53,y-134,19,2);
 // Foreground side-swept quiff: a high black crest and a distinct fringe remain
 // visible even when the sprite is reduced to normal gameplay scale.
 ctx.fillStyle='#080b0d';ctx.beginPath();ctx.moveTo(x+30,y-181);ctx.lineTo(x+31,y-198);ctx.lineTo(x+42,y-213);ctx.lineTo(x+57,y-216);ctx.lineTo(x+67,y-210);ctx.lineTo(x+82,y-215);ctx.lineTo(x+94,y-200);ctx.lineTo(x+91,y-185);ctx.lineTo(x+78,y-190);ctx.lineTo(x+65,y-187);ctx.lineTo(x+53,y-191);ctx.lineTo(x+40,y-185);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#70624c';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x+37,y-198);ctx.quadraticCurveTo(x+53,y-215,x+68,y-207);ctx.quadraticCurveTo(x+80,y-214,x+89,y-199);ctx.stroke();
 ctx.strokeStyle='#403a30';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+42,y-190);ctx.quadraticCurveTo(x+56,y-198,x+72,y-192);ctx.stroke();
 // Dark sideburns frame the broad jaw.
 ctx.fillStyle='#0d1113';ctx.fillRect(x+29,y-183,7,23);ctx.fillRect(x+82,y-183,7,23);ctx.fillStyle='#514737';ctx.fillRect(x+34,y-183,4,15);ctx.fillRect(x+80,y-183,4,15);
 // Raised leather collar, chest straps, brass buttons and unit tabs complete the uniform.
 ctx.fillStyle='#34271f';ctx.beginPath();ctx.moveTo(x+35,y-139);ctx.lineTo(x+50,y-126);ctx.lineTo(x+44,y-115);ctx.lineTo(x+31,y-128);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+78,y-139);ctx.lineTo(x+64,y-126);ctx.lineTo(x+71,y-115);ctx.lineTo(x+84,y-128);ctx.closePath();ctx.fill();
 ctx.fillStyle='#a14b3c';ctx.fillRect(x+25,y-119,8,7);ctx.fillRect(x+81,y-119,8,7);ctx.fillStyle='#d1b27a';ctx.fillRect(x+27,y-117,4,3);ctx.fillRect(x+83,y-117,4,3);
 ctx.fillStyle='#29251f';ctx.fillRect(x+24,y-61,64,8);ctx.fillStyle='#9c7848';ctx.fillRect(x+47,y-63,18,12);ctx.fillStyle='#d1b27a';ctx.strokeStyle='#d1b27a';ctx.lineWidth=1.5;ctx.strokeRect(x+49,y-61,14,8);ctx.fillRect(x+55,y-59,3,4);
 ctx.fillStyle='#5b4130';ctx.fillRect(x+18,y-75,18,9);ctx.fillRect(x+78,y-75,18,9);ctx.fillStyle='#b58a54';ctx.fillRect(x+23,y-73,8,2);ctx.fillRect(x+83,y-73,8,2);
 if(e.uberOverheadTimer>0){
  const progress=1-e.uberOverheadTimer/.46;
  const swing=progress<.48?progress/.48:1-(progress-.48)/.52;
  const lift=progress<.48?-Math.sin(progress/.48*Math.PI/2)*42:Math.sin((progress-.48)/.52*Math.PI)*-4;
  ctx.save();ctx.strokeStyle='#a77b50';ctx.lineWidth=13;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(x+25,y-119);ctx.lineTo(x+18,y-166+lift);ctx.lineTo(x+30,y-202+lift); 
  ctx.moveTo(x+87,y-119);ctx.lineTo(x+94,y-166+lift);ctx.lineTo(x+82,y-202+lift);ctx.stroke();
  ctx.fillStyle='#c9cec7';ctx.beginPath();ctx.moveTo(x+22,y-203+lift);ctx.lineTo(x+10,y-225+lift);ctx.lineTo(x+34,y-211+lift);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+90,y-203+lift);ctx.lineTo(x+102,y-225+lift);ctx.lineTo(x+78,y-211+lift);ctx.closePath();ctx.fill();
  ctx.restore();
 }
 if(e.uberMeleeTimer>0){
  const duration=Math.max(.5,e.uberMeleeDuration||.76);
  const progress=Math.max(0,Math.min(1,1-e.uberMeleeTimer/duration));
  const ease=t=>t*t*(3-2*t);
  const raise=ease(Math.min(1,progress/.36));
  const cut=ease(Math.max(0,Math.min(1,(progress-.30)/.34)));
  const recover=ease(Math.max(0,Math.min(1,(progress-.66)/.34)));
  const face=(e.lookDir||1)<0?-1:1;
  const mix=(a,b,t)=>a+(b-a)*t;
  const pose=(start,raised,cutPose)=>{
   const lifted={x:mix(start.x,raised.x,raise),y:mix(start.y,raised.y,raise)};
   const sliced={x:mix(lifted.x,cutPose.x,cut),y:mix(lifted.y,cutPose.y,cut)};
   return {x:mix(sliced.x,start.x,recover),y:mix(sliced.y,start.y,recover)};
  };
  const left=pose({x:7,y:-91},{x:12,y:-188},face<0?{x:-14,y:-91}:{x:60,y:-105});
  const right=pose({x:110,y:-91},{x:105,y:-188},face<0?{x:50,y:-107}:{x:130,y:-91});
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#9a7149';ctx.lineWidth=15;
  ctx.beginPath();ctx.moveTo(x+23,y-119);ctx.lineTo(x+17,y-151+raise*8);ctx.lineTo(x+left.x,y+left.y);
  ctx.moveTo(x+89,y-119);ctx.lineTo(x+96,y-151+raise*8);ctx.lineTo(x+right.x,y+right.y);ctx.stroke();
  ctx.fillStyle='#c5a17a';for(const wrist of [left,right]){ctx.beginPath();ctx.arc(x+wrist.x,y+wrist.y,8,0,Math.PI*2);ctx.fill();}
  const blade=(wrist,side)=>{ctx.save();ctx.translate(x+wrist.x,y+wrist.y);ctx.rotate((side<0?-.55:.55)+(1-recover)*side*.25);ctx.fillStyle='#252d30';ctx.fillRect(-3,-5,7,13);ctx.fillStyle='#dce3de';ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(face*7+side*2,30+(1-recover)*5);ctx.lineTo(face*4,9);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff2c8';ctx.lineWidth=1.2;ctx.stroke();ctx.restore();};
  blade(left,-1);blade(right,1);
  if(progress>.30&&progress<.72){ctx.globalAlpha=.35;ctx.strokeStyle='#e9f0e7';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+left.x,y+left.y+10);ctx.lineTo(x+right.x,y+right.y-12);ctx.moveTo(x+left.x+face*8,y+left.y+15);ctx.lineTo(x+right.x+face*8,y+right.y-7);ctx.stroke();}
  ctx.restore();
 }
 if(e.aim>0&&!e.uberRage){ctx.fillStyle='#ffdb66';ctx.globalAlpha=.35+.45*Math.sin(gameClock*18);ctx.fillRect(x+45,y-106,22,18);}
 if(e.uberRage){ctx.strokeStyle='#ff704e';ctx.lineWidth=3;ctx.strokeRect(x+7,y-205,103,161);}
 ctx.restore();
}


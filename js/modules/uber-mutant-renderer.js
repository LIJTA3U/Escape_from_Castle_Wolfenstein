export function drawUberMutantSprite(ctx,e,gameClock){
 // Jaguar Wolfenstein 3D-inspired pixel silhouette: hulking brown mutant, pale square face,
 // four cleaver arms and a six-port chest chaingun. Animation cycles between stance and gait.
 const x=e.x,y=e.y,p=e.runPhase||0,step=Math.sin(p*3.1)*5,arm=e.uberRage?Math.sin(gameClock*17)*8:Math.sin(p*2)*3;
 ctx.save();ctx.imageSmoothingEnabled=false;
 // Boots and bulky brown trousers.
 ctx.fillStyle='#171a1a';ctx.fillRect(x+10,y-17,37,15);ctx.fillRect(x+68,y-17,36,15);
 ctx.fillStyle='#4b3525';ctx.fillRect(x+15+step,y-55,31,42);ctx.fillRect(x+68-step,y-55,31,42);
 ctx.fillStyle='#80603c';ctx.fillRect(x+12+step,y-51,38,17);ctx.fillRect(x+66-step,y-51,38,17);
 // Massive hunched body with layered leather plates and straps.
 ctx.fillStyle='#35271e';ctx.beginPath();ctx.moveTo(x+13,y-126);ctx.lineTo(x+31,y-146);ctx.lineTo(x+80,y-146);ctx.lineTo(x+101,y-124);ctx.lineTo(x+108,y-66);ctx.lineTo(x+87,y-47);ctx.lineTo(x+24,y-47);ctx.lineTo(x+5,y-69);ctx.closePath();ctx.fill();
 ctx.fillStyle='#795738';ctx.beginPath();ctx.moveTo(x+19,y-123);ctx.lineTo(x+36,y-139);ctx.lineTo(x+76,y-139);ctx.lineTo(x+96,y-119);ctx.lineTo(x+92,y-70);ctx.lineTo(x+76,y-57);ctx.lineTo(x+31,y-57);ctx.lineTo(x+15,y-73);ctx.closePath();ctx.fill();
 ctx.fillStyle='#a47b4b';ctx.fillRect(x+23,y-119,15,43);ctx.fillRect(x+77,y-119,13,41);ctx.strokeStyle='#c49b66';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+20,y-116);ctx.lineTo(x+39,y-98);ctx.lineTo(x+31,y-68);ctx.moveTo(x+92,y-115);ctx.lineTo(x+74,y-96);ctx.lineTo(x+85,y-68);ctx.stroke();
 ctx.fillStyle='#d1b27a';for(const [rx,ry] of [[22,-116],[92,-115],[29,-78],[85,-78],[40,-133],[76,-133]]){ctx.beginPath();ctx.arc(x+rx,y+ry,2.4,0,Math.PI*2);ctx.fill();}
 // Four separate articulated arms. Upper pair carries the knives; lower pair braces the torso.
ctx.strokeStyle='#8a6440';
ctx.lineWidth=15;
ctx.lineCap='round';

ctx.beginPath();

// Верхние руки опущены до уровня плеч
ctx.moveTo(x+20,y-119);
ctx.lineTo(x+5,y-111+arm*.25);
ctx.lineTo(x+1,y-91+arm*.25);

ctx.moveTo(x+91,y-119);
ctx.lineTo(x+106,y-111-arm*.25);
ctx.lineTo(x+110,y-91-arm*.25);

// Нижние руки
ctx.moveTo(x+22,y-91);
ctx.lineTo(x-2,y-75+step);
ctx.lineTo(x+3,y-57+step);

ctx.moveTo(x+89,y-91);
ctx.lineTo(x+113,y-75-step);
ctx.lineTo(x+109,y-57-step);

ctx.stroke();

// Кисти
ctx.fillStyle='#bd9870';

for(const [hx,hy] of [
 [1,-91+arm*.25],
 [110,-91-arm*.25],
 [3,-57+step],
 [109,-57-step]
]){
 ctx.beginPath();
 ctx.arc(x+hx,y+hy,8,0,Math.PI*2);
 ctx.fill();
}

// Ножи верхних рук
ctx.fillStyle='#282d2d';

ctx.fillRect(x-4,y-91+arm*.25,8,17);
ctx.fillRect(x+107,y-91-arm*.25,8,17);

ctx.fillStyle='#c9cec7';

ctx.beginPath();
ctx.moveTo(x-10,y-78+arm*.25);
ctx.lineTo(x-23,y-63+arm*.25);
ctx.lineTo(x-2,y-70+arm*.25);
ctx.closePath();
ctx.fill();

ctx.beginPath();
ctx.moveTo(x+113,y-78-arm*.25);
ctx.lineTo(x+126,y-63-arm*.25);
ctx.lineTo(x+105,y-70-arm*.25);
ctx.closePath();
ctx.fill();
 // Lower hands and their short blades remain attached to the forearms.
 ctx.fillStyle='#bd9870';for(const [hx,hy] of [[3,-57+step],[109,-57-step]]){ctx.beginPath();ctx.arc(x+hx,y+hy,8,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle='#30363a';ctx.fillRect(x-1,y-62+step,8,12);ctx.fillRect(x+106,y-62-step,8,12);
 ctx.fillStyle='#c9cec7';ctx.beginPath();ctx.moveTo(x-7,y-61+step);ctx.lineTo(x+3,y-82+step);ctx.lineTo(x+11,y-61+step);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+101,y-61-step);ctx.lineTo(x+111,y-82-step);ctx.lineTo(x+119,y-61-step);ctx.closePath();ctx.fill();
 // Chest-integrated rotary gun with six barrels.
 ctx.fillStyle='#182326';ctx.beginPath();ctx.arc(x+56,y-97,23,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a7b5ad';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#176b68';ctx.beginPath();ctx.arc(x+56,y-97,17,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#79d2c1';ctx.lineWidth=2;ctx.stroke();
 for(let i=0;i<6;i++){const a=i*Math.PI/3+gameClock*2.2;ctx.fillStyle='#0d1719';ctx.beginPath();ctx.arc(x+56+Math.cos(a)*10,y-97+Math.sin(a)*10,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c0c9bd';ctx.lineWidth=1;ctx.stroke();}
 ctx.fillStyle='#20282b';ctx.fillRect(x+46,y-73,20,16);ctx.fillStyle='#9aa9a1';ctx.fillRect(x+50,y-70,12,3);
 // Dark swept-back hair crest and side locks, matching the classic pixel-art Ubermutant silhouette.
 // Короткая зачёсанная назад причёска
ctx.fillStyle='#171819';

ctx.beginPath();

ctx.moveTo(x+34,y-179);
ctx.quadraticCurveTo(x+32,y-193,x+47,y-195);
ctx.quadraticCurveTo(x+65,y-198,x+78,y-188);
ctx.lineTo(x+80,y-179);
ctx.lineTo(x+70,y-182);

ctx.quadraticCurveTo(
 x+55,y-188,
 x+39,y-181
);

ctx.closePath();
ctx.fill();

// Блики волос
ctx.fillStyle='#34302a';

ctx.beginPath();

ctx.moveTo(x+39,y-188);
ctx.quadraticCurveTo(x+56,y-196,x+73,y-187);
ctx.quadraticCurveTo(x+61,y-190,x+49,y-185);

ctx.closePath();
ctx.fill();

// Боковые пряди
ctx.fillStyle='#171819';

ctx.fillRect(x+31,y-177,7,12);
ctx.fillRect(x+76,y-178,6,11);

ctx.strokeStyle='#51463a';
ctx.lineWidth=1.5;

ctx.beginPath();
ctx.moveTo(x+45,y-190);
ctx.quadraticCurveTo(x+59,y-194,x+72,y-187);
ctx.stroke();
 // Pale square head, black eye sockets, turquoise eyes and snarling red mouth.
 ctx.fillStyle='#d6d6c8';ctx.fillRect(x+34,y-180,46,41);ctx.fillStyle='#f0eee1';ctx.fillRect(x+39,y-176,36,31);ctx.fillStyle='#192326';ctx.fillRect(x+39,y-167,10,8);ctx.fillRect(x+65,y-167,10,8);ctx.fillStyle='#4bd5d0';ctx.fillRect(x+42,y-165,4,4);ctx.fillRect(x+68,y-165,4,4);ctx.fillStyle='#9d3029';ctx.fillRect(x+52,y-158,11,7);ctx.fillStyle='#151918';ctx.fillRect(x+47,y-151,22,8);ctx.fillStyle='#f1e6d1';for(let i=0;i<5;i++)ctx.fillRect(x+49+i*4,y-151,2,5);ctx.fillStyle='#6c6d65';ctx.fillRect(x+33,y-182,48,5);ctx.fillStyle='#c9c8bb';ctx.fillRect(x+42,y-185,30,3);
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
 if(e.aim>0&&!e.uberRage){ctx.fillStyle='#ffdb66';ctx.globalAlpha=.35+.45*Math.sin(gameClock*18);ctx.fillRect(x+45,y-106,22,18);}
 if(e.uberRage){ctx.strokeStyle='#ff704e';ctx.lineWidth=3;ctx.strokeRect(x+7,y-205,103,161);}
 ctx.restore();
}


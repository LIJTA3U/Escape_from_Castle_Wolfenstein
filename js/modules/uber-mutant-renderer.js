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
 // Ubermutant's exposed, unnaturally pale face: heavy brow, sunken eyes,
 // broad cheek plates, a broken nose bridge and a split, tooth-lined snarl.
 ctx.fillStyle='#aeb0a1';ctx.beginPath();ctx.moveTo(x+34,y-179);ctx.lineTo(x+39,y-185);ctx.lineTo(x+74,y-184);ctx.lineTo(x+81,y-175);ctx.lineTo(x+78,y-148);ctx.lineTo(x+68,y-139);ctx.lineTo(x+48,y-139);ctx.lineTo(x+36,y-147);ctx.closePath();ctx.fill();
 ctx.fillStyle='#e3e1d1';ctx.beginPath();ctx.moveTo(x+38,y-178);ctx.lineTo(x+44,y-181);ctx.lineTo(x+71,y-180);ctx.lineTo(x+77,y-171);ctx.lineTo(x+73,y-151);ctx.lineTo(x+66,y-144);ctx.lineTo(x+48,y-145);ctx.lineTo(x+41,y-152);ctx.closePath();ctx.fill();
 // Deep asymmetrical orbital cavities under a pronounced, ridged brow.
 ctx.fillStyle='#202724';ctx.beginPath();ctx.moveTo(x+39,y-169);ctx.lineTo(x+45,y-174);ctx.lineTo(x+57,y-171);ctx.lineTo(x+56,y-162);ctx.lineTo(x+47,y-160);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+60,y-171);ctx.lineTo(x+71,y-176);ctx.lineTo(x+77,y-168);ctx.lineTo(x+72,y-160);ctx.lineTo(x+62,y-161);ctx.closePath();ctx.fill();
 ctx.fillStyle='#4bd5d0';ctx.beginPath();ctx.ellipse(x+49,y-166,4.2,2.3,-.1,0,Math.PI*2);ctx.ellipse(x+68,y-167,4.1,2.3,.12,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ecffff';ctx.fillRect(x+48,y-167,2,2);ctx.fillRect(x+67,y-168,2,2);
 ctx.strokeStyle='#74796f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+36,y-175);ctx.lineTo(x+48,y-178);ctx.lineTo(x+58,y-174);ctx.moveTo(x+60,y-174);ctx.lineTo(x+70,y-179);ctx.lineTo(x+79,y-174);ctx.stroke();
 // Fractured nasal bridge and flared nostrils.
 ctx.fillStyle='#b4b3a5';ctx.beginPath();ctx.moveTo(x+57,y-164);ctx.lineTo(x+53,y-153);ctx.lineTo(x+58,y-149);ctx.lineTo(x+65,y-153);ctx.lineTo(x+62,y-164);ctx.closePath();ctx.fill();
 ctx.fillStyle='#33332f';ctx.beginPath();ctx.ellipse(x+55,y-151,2.4,1.7,0,0,Math.PI*2);ctx.ellipse(x+63,y-151,2.2,1.6,0,0,Math.PI*2);ctx.fill();
 // Cheekbones and scarred jaw plates.
 ctx.fillStyle='#c5c2b1';ctx.beginPath();ctx.moveTo(x+39,y-159);ctx.lineTo(x+49,y-157);ctx.lineTo(x+47,y-148);ctx.lineTo(x+39,y-151);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+69,y-158);ctx.lineTo(x+78,y-162);ctx.lineTo(x+76,y-151);ctx.lineTo(x+69,y-148);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#8a4c42';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+42,y-157);ctx.lineTo(x+47,y-153);ctx.lineTo(x+44,y-148);ctx.moveTo(x+73,y-159);ctx.lineTo(x+70,y-153);ctx.lineTo(x+76,y-149);ctx.stroke();
 // Torn red mouth, dark split jaw, individual uneven teeth and exposed gumline.
 ctx.fillStyle='#4a2422';ctx.beginPath();ctx.moveTo(x+46,y-146);ctx.lineTo(x+54,y-149);ctx.lineTo(x+64,y-147);ctx.lineTo(x+73,y-150);ctx.lineTo(x+72,y-142);ctx.lineTo(x+62,y-139);ctx.lineTo(x+51,y-140);ctx.closePath();ctx.fill();
 ctx.fillStyle='#9a312c';ctx.beginPath();ctx.moveTo(x+48,y-146);ctx.lineTo(x+58,y-147);ctx.lineTo(x+71,y-146);ctx.lineTo(x+69,y-143);ctx.lineTo(x+60,y-142);ctx.lineTo(x+51,y-143);ctx.closePath();ctx.fill();
 ctx.fillStyle='#eee6d3';for(const [tx,tw,ty] of [[50,3,-146],[55,3,-146],[60,4,-146],[66,3,-147],[53,3,-142],[60,3,-142],[66,3,-143]])ctx.fillRect(x+tx,y+ty,tw,4);
 ctx.strokeStyle='#252a27';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x+49,y-139);ctx.lineTo(x+59,y-137);ctx.lineTo(x+70,y-140);ctx.stroke();
 // Veins, staples, old surgical seams and a metallic cranial fixture.
 ctx.strokeStyle='#8e5247';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+41,y-173);ctx.lineTo(x+44,y-166);ctx.lineTo(x+40,y-160);ctx.moveTo(x+76,y-174);ctx.lineTo(x+72,y-168);ctx.lineTo(x+77,y-162);ctx.stroke();
 ctx.strokeStyle='#777d75';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+45,y-157);ctx.lineTo(x+51,y-154);ctx.lineTo(x+50,y-150);ctx.moveTo(x+70,y-157);ctx.lineTo(x+66,y-153);ctx.lineTo(x+68,y-149);ctx.stroke();
 ctx.fillStyle='#b4b09e';for(const [sx,sy] of [[38,-176],[77,-179],[41,-148],[74,-146]]){ctx.beginPath();ctx.arc(x+sx,y+sy,1.7,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle='#555b54';ctx.fillRect(x+33,y-184,49,5);ctx.fillStyle='#c4c5b8';ctx.fillRect(x+42,y-188,31,3);ctx.strokeStyle='#889086';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+36,y-181);ctx.lineTo(x+39,y-178);ctx.moveTo(x+78,y-181);ctx.lineTo(x+75,y-177);ctx.stroke();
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


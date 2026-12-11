/** Dedicated canvas models for mutants. */

export function drawMutantModel(e, scope = {}){
  const { drawDynamicGroundShadow, ctx, gameClock, HUNTER_VISUAL_PALETTE } = scope;

  drawDynamicGroundShadow(e);
 const x=e.x,y=e.y,brute=e.type===3,p=e.attackPhase||0;ctx.save();
 const bob=Math.sin(p*4)*1.5;ctx.translate(0,bob);
 if(brute){
  // Rebuilt grenadier: one coherent head, a single neck, a plated torso and an integrated forearm launcher.
  // Dark olive/ochre bio-armor replaces the old reddish duplicate-face palette.
  ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(x+18,y-51);ctx.lineTo(x+64,y-52);ctx.lineTo(x+67,y-35);ctx.lineTo(x+56,y-29);ctx.lineTo(x+25,y-30);ctx.lineTo(x+14,y-38);ctx.closePath();ctx.fill();
  ctx.fillStyle='#9c8976';ctx.beginPath();ctx.moveTo(x+9,y-82);ctx.lineTo(x+16,y-99);ctx.lineTo(x+29,y-105);ctx.lineTo(x+52,y-103);ctx.lineTo(x+71,y-84);ctx.lineTo(x+67,y-43);ctx.lineTo(x+12,y-43);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b6a18b';ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.lineTo(x+29,y-99);ctx.lineTo(x+50,y-97);ctx.lineTo(x+62,y-81);ctx.lineTo(x+56,y-55);ctx.lineTo(x+21,y-56);ctx.closePath();ctx.fill();
  // Scarred, asymmetrical chest tissue with experimental sutures instead of a robot breastplate.
  ctx.fillStyle='#6f5d51';ctx.beginPath();ctx.moveTo(x+24,y-91);ctx.quadraticCurveTo(x+38,y-101,x+56,y-89);ctx.lineTo(x+55,y-61);ctx.quadraticCurveTo(x+39,y-55,x+24,y-64);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a98c77';ctx.beginPath();ctx.moveTo(x+27,y-88);ctx.quadraticCurveTo(x+39,y-96,x+51,y-87);ctx.lineTo(x+48,y-70);ctx.quadraticCurveTo(x+38,y-65,x+27,y-72);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#563a37';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+29,y-83);ctx.lineTo(x+37,y-78);ctx.lineTo(x+33,y-70);ctx.moveTo(x+47,y-88);ctx.lineTo(x+44,y-79);ctx.lineTo(x+51,y-73);ctx.stroke();
  ctx.strokeStyle='#d4b69c';ctx.lineWidth=1.2;for(let q=0;q<4;q++){ctx.beginPath();ctx.moveTo(x+28+q*7,y-91);ctx.lineTo(x+25+q*7,y-86);ctx.stroke();}
  ctx.fillStyle='#4b3331';ctx.beginPath();ctx.ellipse(x+39,y-62,7,4,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#c6a188';ctx.beginPath();ctx.arc(x+39,y-62,2.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#ad806d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+18,y-76);ctx.bezierCurveTo(x+8,y-64,x+18,y-53,x+27,y-52);ctx.moveTo(x+58,y-75);ctx.bezierCurveTo(x+72,y-66,x+68,y-54,x+58,y-50);ctx.stroke();
  ctx.strokeStyle='#c2a087';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+20,y-73);ctx.lineTo(x+15,y-65);ctx.lineTo(x+24,y-58);ctx.moveTo(x+60,y-72);ctx.lineTo(x+67,y-63);ctx.lineTo(x+59,y-56);ctx.stroke();
  ctx.fillStyle='#5a2928';ctx.beginPath();ctx.arc(x+22,y-83,3.2,0,Math.PI*2);ctx.arc(x+60,y-82,2.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d0a08b';ctx.beginPath();ctx.arc(x+22,y-83,1.1,0,Math.PI*2);ctx.arc(x+60,y-82,1,0,Math.PI*2);ctx.fill();
  // Extra segmented rib guards reinforce the upper torso while leaving the
  // central scar tissue exposed so the Grenadier keeps its mutant silhouette.
  ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(x+12,y-77);ctx.lineTo(x+24,y-82);ctx.lineTo(x+28,y-73);ctx.lineTo(x+24,y-65);ctx.lineTo(x+13,y-66);ctx.closePath();ctx.fill();
  ctx.fillStyle='#849078';ctx.beginPath();ctx.moveTo(x+15,y-75);ctx.lineTo(x+23,y-78);ctx.lineTo(x+25,y-72);ctx.lineTo(x+21,y-68);ctx.lineTo(x+15,y-69);ctx.closePath();ctx.fill();
  ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(x+55,y-80);ctx.lineTo(x+68,y-76);ctx.lineTo(x+67,y-65);ctx.lineTo(x+57,y-63);ctx.lineTo(x+52,y-72);ctx.closePath();ctx.fill();
  ctx.fillStyle='#849078';ctx.beginPath();ctx.moveTo(x+58,y-76);ctx.lineTo(x+65,y-73);ctx.lineTo(x+64,y-67);ctx.lineTo(x+58,y-67);ctx.lineTo(x+56,y-72);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#c0a36e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+16,y-72);ctx.lineTo(x+23,y-71);ctx.moveTo(x+58,y-72);ctx.lineTo(x+65,y-70);ctx.stroke();
  // Single oversized mutant skull with a sloped cranium, brow ridge, asymmetrical eyes and split jaw.
  ctx.fillStyle='#a39b7e';ctx.beginPath();ctx.moveTo(x+19,y-106);ctx.lineTo(x+15,y-124);ctx.quadraticCurveTo(x+18,y-148,x+39,y-151);ctx.quadraticCurveTo(x+61,y-149,x+64,y-128);ctx.lineTo(x+59,y-105);ctx.lineTo(x+51,y-91);ctx.lineTo(x+29,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#62604f';ctx.beginPath();ctx.moveTo(x+17,y-130);ctx.lineTo(x+28,y-146);ctx.lineTo(x+42,y-140);ctx.lineTo(x+58,y-147);ctx.lineTo(x+65,y-128);ctx.lineTo(x+57,y-119);ctx.lineTo(x+24,y-120);ctx.closePath();ctx.fill();
  ctx.fillStyle='#191e1a';ctx.beginPath();ctx.ellipse(x+31,y-126,7,5,-.12,0,Math.PI*2);ctx.ellipse(x+50,y-127,6,5,.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e5bd68';ctx.beginPath();ctx.arc(x+31,y-126,2.6,0,Math.PI*2);ctx.arc(x+50,y-127,2.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#353b31';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+22,y-135);ctx.lineTo(x+38,y-132);ctx.moveTo(x+44,y-133);ctx.lineTo(x+59,y-138);ctx.stroke();
  ctx.fillStyle='#85836b';ctx.beginPath();ctx.moveTo(x+40,y-122);ctx.lineTo(x+34,y-108);ctx.lineTo(x+45,y-105);ctx.lineTo(x+51,y-114);ctx.closePath();ctx.fill();
  ctx.fillStyle='#292c26';ctx.beginPath();ctx.moveTo(x+25,y-103);ctx.quadraticCurveTo(x+40,y-112,x+57,y-101);ctx.lineTo(x+52,y-91);ctx.lineTo(x+31,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#ded1b5';for(let q=0;q<6;q++)ctx.fillRect(x+30+q*4,y-101+(q%2)*2,2.5,6);
  ctx.strokeStyle='#b9a17c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+20,y-119);ctx.lineTo(x+27,y-111);ctx.lineTo(x+23,y-103);ctx.moveTo(x+58,y-119);ctx.lineTo(x+54,y-108);ctx.stroke();
  ctx.fillStyle='#b5a47b';for(const [rx,ry] of [[18,-133],[61,-132],[23,-96],[56,-96]]){ctx.beginPath();ctx.arc(x+rx,y+ry,2.3,0,Math.PI*2);ctx.fill();}
  // Neck collar and segmented shoulder armor.
  ctx.fillStyle='#343b32';ctx.fillRect(x+25,y-59,31,13);ctx.fillStyle='#8d9476';ctx.fillRect(x+17,y-65,13,13);ctx.fillRect(x+53,y-66,14,14);
  // Left arm is a heavy claw; right arm is visibly fused to a steel grenade launcher.
  // Asymmetric shoulder pauldrons break up the bare pink upper-arm silhouette.
  ctx.fillStyle='#27332f';ctx.beginPath();ctx.moveTo(x+9,y-84);ctx.lineTo(x+20,y-91);ctx.lineTo(x+31,y-85);ctx.lineTo(x+29,y-74);ctx.lineTo(x+17,y-71);ctx.lineTo(x+8,y-76);ctx.closePath();ctx.fill();
  ctx.fillStyle='#81907b';ctx.beginPath();ctx.moveTo(x+12,y-83);ctx.lineTo(x+20,y-88);ctx.lineTo(x+27,y-84);ctx.lineTo(x+25,y-78);ctx.lineTo(x+17,y-76);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#c0a36e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+13,y-81);ctx.lineTo(x+24,y-84);ctx.moveTo(x+16,y-76);ctx.lineTo(x+25,y-79);ctx.stroke();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+15,y-82,1.3,0,Math.PI*2);ctx.arc(x+25,y-80,1.3,0,Math.PI*2);ctx.fill();
  // Raised shoulder-rim seams and fasteners make both guards read as fitted
  // armour plates; every mark stays inside the established sprite envelope.
  ctx.strokeStyle='#d2c49a';ctx.lineWidth=1.15;ctx.beginPath();
  ctx.moveTo(x+12,y-82);ctx.lineTo(x+20,y-89);ctx.lineTo(x+27,y-84);
  ctx.moveTo(x+59,y-78);ctx.lineTo(x+68,y-76);ctx.lineTo(x+72,y-69);ctx.stroke();
  ctx.fillStyle='#d0b47d';ctx.beginPath();
  for(const [bx,by] of [[14,-79],[22,-77],[26,-83],[61,-76],[68,-73],[71,-68]])ctx.arc(x+bx,y+by,1.15,0,Math.PI*2);
  ctx.fill();
  ctx.strokeStyle='#202a27';ctx.lineWidth=1;ctx.beginPath();
  ctx.moveTo(x+17,y-74);ctx.lineTo(x+23,y-77);ctx.moveTo(x+62,y-70);ctx.lineTo(x+69,y-67);ctx.stroke();
  ctx.strokeStyle='#9c8875';ctx.lineWidth=22;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+18,y-77);ctx.lineTo(x+3,y-59);ctx.lineTo(x-5,y-49);ctx.stroke();
  // Small, riveted elbow guard and a reinforced cuff protect the exposed claw arm.
  ctx.fillStyle='#303a34';ctx.beginPath();ctx.moveTo(x-5,y-65);ctx.lineTo(x+8,y-62);ctx.lineTo(x+12,y-53);ctx.lineTo(x+4,y-46);ctx.lineTo(x-8,y-51);ctx.closePath();ctx.fill();
  ctx.fillStyle='#78816d';ctx.beginPath();ctx.moveTo(x-3,y-63);ctx.lineTo(x+5,y-60);ctx.lineTo(x+7,y-54);ctx.lineTo(x+1,y-51);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-5,y-56);ctx.lineTo(x+5,y-53);ctx.stroke();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+1,y-58,1.5,0,Math.PI*2);ctx.arc(x+5,y-54,1.3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#333b3d';ctx.fillRect(x-37,y-58,35,18);ctx.fillStyle='#6d7778';ctx.fillRect(x-34,y-61,31,8);ctx.fillStyle='#20282b';ctx.fillRect(x-5,y-57,13,15);
  ctx.fillStyle='#171e21';ctx.fillRect(x-39,y-55,31,11);ctx.fillStyle='#9aa39d';ctx.fillRect(x-35,y-63,5,5);ctx.fillRect(x-18,y-63,5,5);ctx.fillStyle='#0b1012';ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#87918d';ctx.fillRect(x-37,y-59,24,3);ctx.fillStyle='#111719';ctx.beginPath();ctx.arc(x-40,y-49,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();
  // Mechanical launcher refinements: recessed bore, barrel bands, feed latch and
  // a compact linked-grenade indicator. All parts stay inside the old gun outline.
  ctx.fillStyle='#05090b';ctx.beginPath();ctx.arc(x-40,y-49,2.3,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#c3c9bc';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x-40,y-49,4.2,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#202a2d';ctx.lineWidth=1.2;for(let band=0;band<4;band++){const bx=x-32+band*6;ctx.beginPath();ctx.moveTo(bx,y-56);ctx.lineTo(bx,y-45);ctx.stroke();}
  ctx.strokeStyle='#a6afa5';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-34,y-62);ctx.lineTo(x-11,y-62);ctx.moveTo(x-34,y-43);ctx.lineTo(x-11,y-43);ctx.stroke();
  ctx.fillStyle='#0e171b';ctx.fillRect(x-16,y-60,8,7);ctx.fillStyle='#7c8b87';ctx.fillRect(x-15,y-59,6,2);ctx.fillStyle='#c2a16a';ctx.fillRect(x-13,y-56,3,2);
  ctx.fillStyle='#172226';ctx.fillRect(x-8,y-54,5,9);ctx.strokeStyle='#9ca69e';ctx.lineWidth=1;ctx.strokeRect(x-8,y-54,5,9);
  ctx.fillStyle='#bd9b64';for(const dot of [-30,-24,-18]){ctx.beginPath();ctx.arc(x+dot,y-48,1.1,0,Math.PI*2);ctx.fill();}
  // The launcher arm terminates in the integrated cannon receiver; no separate hand or exposed pink skin.
  ctx.strokeStyle='#172126';ctx.lineWidth=17;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+62,y-77);ctx.lineTo(x+76,y-58);ctx.lineTo(x+78,y-39);ctx.stroke();
  ctx.strokeStyle='#85938d';ctx.lineWidth=5.5;ctx.beginPath();ctx.moveTo(x+64,y-74);ctx.lineTo(x+74,y-58);ctx.lineTo(x+76,y-42);ctx.stroke();
  ctx.strokeStyle='#c0b18a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+65,y-73);ctx.lineTo(x+73,y-59);ctx.lineTo(x+75,y-43);ctx.stroke();
  // Layered shoulder and forearm plates follow the launcher-side arm; the
  // integrated cannon is the terminal tool, so no palm/fingers are rendered.
  ctx.fillStyle='#303a34';ctx.beginPath();ctx.moveTo(x+57,y-82);ctx.lineTo(x+69,y-79);ctx.lineTo(x+75,y-68);ctx.lineTo(x+66,y-62);ctx.lineTo(x+56,y-70);ctx.closePath();ctx.fill();
  ctx.fillStyle='#77816d';ctx.beginPath();ctx.moveTo(x+60,y-79);ctx.lineTo(x+68,y-76);ctx.lineTo(x+71,y-69);ctx.lineTo(x+65,y-66);ctx.closePath();ctx.fill();
  ctx.fillStyle='#343d3a';ctx.beginPath();ctx.moveTo(x+70,y-51);ctx.lineTo(x+82,y-49);ctx.lineTo(x+84,y-41);ctx.lineTo(x+73,y-38);ctx.lineTo(x+68,y-43);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+71,y-48);ctx.lineTo(x+81,y-45);ctx.moveTo(x+61,y-74);ctx.lineTo(x+70,y-71);ctx.stroke();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+73,y-73,1.6,0,Math.PI*2);ctx.arc(x+78,y-45,1.4,0,Math.PI*2);ctx.fill();
  // Exposed elbow actuator bridges the organic upper arm to the mechanical forearm.
  // Its cylinder, sliding piston and two pivot caps stay inside the existing arm pose.
  ctx.strokeStyle='#172126';ctx.lineWidth=6.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+62,y-73);ctx.lineTo(x+72,y-58);ctx.stroke();
  ctx.strokeStyle='#aab5aa';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+62,y-73);ctx.lineTo(x+72,y-58);ctx.stroke();
  ctx.strokeStyle='#d0b47d';ctx.lineWidth=1.25;ctx.beginPath();ctx.moveTo(x+65,y-69);ctx.lineTo(x+73,y-59);ctx.stroke();
  ctx.fillStyle='#11191d';ctx.beginPath();ctx.arc(x+62,y-73,3.8,0,Math.PI*2);ctx.arc(x+73,y-57,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#c9ad78';ctx.beginPath();ctx.arc(x+62,y-73,1.35,0,Math.PI*2);ctx.arc(x+73,y-57,1.4,0,Math.PI*2);ctx.fill();
  // Exposed Winter-Soldier-style prosthetic rails run under the integrated cannon.
  // Layered titanium plates, piston rods and braided power cable make the arm read
  // as a mechanical limb rather than a gun simply strapped to organic flesh.
  ctx.strokeStyle='#151d20';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+65,y-72);ctx.lineTo(x+73,y-56);ctx.lineTo(x+76,y-42);ctx.stroke();
  ctx.strokeStyle='#9ca9a2';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(x+64,y-73);ctx.lineTo(x+72,y-57);ctx.lineTo(x+75,y-42);ctx.stroke();
  ctx.strokeStyle='#64736f';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(x+69,y-72);ctx.lineTo(x+76,y-57);ctx.lineTo(x+79,y-43);ctx.stroke();
  ctx.fillStyle='#263236';ctx.beginPath();ctx.moveTo(x+57,y-69);ctx.lineTo(x+69,y-66);ctx.lineTo(x+76,y-53);ctx.lineTo(x+70,y-47);ctx.lineTo(x+61,y-53);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a5afa7';ctx.beginPath();ctx.moveTo(x+60,y-67);ctx.lineTo(x+67,y-64);ctx.lineTo(x+71,y-55);ctx.lineTo(x+67,y-52);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#d0b47d';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+61,y-66);ctx.lineTo(x+68,y-63);ctx.moveTo(x+65,y-57);ctx.lineTo(x+71,y-54);ctx.stroke();
  // Articulated knuckle collars, recessed bolts and a ribbed cable into the cannon breech.
  for(const [bx,by] of [[63,-74],[70,-59],[77,-44]]){ctx.fillStyle='#11191d';ctx.beginPath();ctx.arc(x+bx,y+by,3.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d0b47d';ctx.beginPath();ctx.arc(x+bx,y+by,1.15,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#202a2d';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+80,y-65);ctx.bezierCurveTo(x+92,y-61,x+89,y-48,x+82,y-43);ctx.stroke();
  ctx.strokeStyle='#899791';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+81,y-64);ctx.bezierCurveTo(x+90,y-59,x+87,y-49,x+81,y-44);ctx.stroke();
  ctx.fillStyle='#596865';ctx.fillRect(x+82,y-61,5,4);ctx.fillRect(x+84,y-53,5,4);ctx.fillRect(x+82,y-46,5,4);
  // Broad, clearly readable shoulder pauldrons. The previous narrow trim
  // blended into the pink shoulder tissue at normal play scale; these shells
  // have a dark outer bevel, olive face plates, raised ridges and visible bolts.
  // They remain inside the Grenadier's established sprite footprint.
  ctx.fillStyle='#182321';ctx.beginPath();
  ctx.moveTo(x+4,y-87);ctx.lineTo(x+12,y-97);ctx.lineTo(x+27,y-95);
  ctx.lineTo(x+36,y-84);ctx.lineTo(x+31,y-72);ctx.lineTo(x+17,y-68);
  ctx.lineTo(x+6,y-75);ctx.closePath();ctx.fill();
  ctx.fillStyle='#4e5e52';ctx.beginPath();
  ctx.moveTo(x+8,y-86);ctx.lineTo(x+14,y-93);ctx.lineTo(x+26,y-91);
  ctx.lineTo(x+32,y-83);ctx.lineTo(x+28,y-76);ctx.lineTo(x+17,y-73);
  ctx.lineTo(x+9,y-78);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a0aa8f';ctx.beginPath();
  ctx.moveTo(x+12,y-86);ctx.lineTo(x+16,y-91);ctx.lineTo(x+25,y-89);
  ctx.lineTo(x+29,y-83);ctx.lineTo(x+22,y-82);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#d0b77e';ctx.lineWidth=1.35;ctx.beginPath();
  ctx.moveTo(x+8,y-85);ctx.lineTo(x+14,y-94);ctx.lineTo(x+26,y-93);
  ctx.moveTo(x+10,y-77);ctx.lineTo(x+19,y-71);ctx.lineTo(x+29,y-76);ctx.stroke();
  ctx.fillStyle='#17211f';ctx.beginPath();
  ctx.moveTo(x+53,y-88);ctx.lineTo(x+61,y-98);ctx.lineTo(x+75,y-96);
  ctx.lineTo(x+85,y-85);ctx.lineTo(x+81,y-73);ctx.lineTo(x+68,y-68);
  ctx.lineTo(x+56,y-75);ctx.closePath();ctx.fill();
  ctx.fillStyle='#526254';ctx.beginPath();
  ctx.moveTo(x+57,y-87);ctx.lineTo(x+63,y-94);ctx.lineTo(x+74,y-92);
  ctx.lineTo(x+81,y-84);ctx.lineTo(x+77,y-77);ctx.lineTo(x+68,y-73);
  ctx.lineTo(x+59,y-78);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a0aa8f';ctx.beginPath();
  ctx.moveTo(x+62,y-87);ctx.lineTo(x+65,y-92);ctx.lineTo(x+74,y-90);
  ctx.lineTo(x+78,y-84);ctx.lineTo(x+70,y-82);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#d0b77e';ctx.lineWidth=1.35;ctx.beginPath();
  ctx.moveTo(x+57,y-86);ctx.lineTo(x+63,y-95);ctx.lineTo(x+75,y-94);
  ctx.moveTo(x+60,y-77);ctx.lineTo(x+69,y-71);ctx.lineTo(x+79,y-76);ctx.stroke();
  ctx.fillStyle='#d0b47d';ctx.beginPath();
  for(const [bx,by] of [[11,-81],[19,-75],[28,-81],[60,-82],[69,-75],[79,-81]])ctx.arc(x+bx,y+by,1.8,0,Math.PI*2);
  ctx.fill();
  // Cannon feed block and heat-sink ribs sit above the forearm receiver.
  ctx.fillStyle='#192327';ctx.fillRect(x+65,y-38,19,9);ctx.fillStyle='#87938c';ctx.fillRect(x+68,y-37,13,2);
  ctx.strokeStyle='#b0b8a9';ctx.lineWidth=1;for(let rib=0;rib<4;rib++){ctx.beginPath();ctx.moveTo(x+67+rib*4,y-35);ctx.lineTo(x+67+rib*4,y-30);ctx.stroke();}
  // The reinforced cannon receiver closes the forearm. No hand-shaped mass is
  // drawn at this end; its scale and position stay within the original silhouette.
  ctx.fillStyle='#182327';ctx.beginPath();ctx.roundRect(x+72,y-42,14,8,2);ctx.fill();
  ctx.strokeStyle='#a5afa7';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+74,y-40);ctx.lineTo(x+84,y-40);ctx.moveTo(x+75,y-35);ctx.lineTo(x+83,y-35);ctx.stroke();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+76,y-38,1.1,0,Math.PI*2);ctx.arc(x+83,y-38,1.1,0,Math.PI*2);ctx.fill();
  // Massive, broad mutant pelvis and thighs: scarred flesh and stretched skin,
  // with only a few crude surgical braces. The original feet/floor anchor and
  // sprite footprint stay unchanged; the extra volume is kept inside x+8..x+75.
  const gaitPhase=(e.runPhase||0), walk=Math.max(0,Math.min(1,e.walkBlend||0));
  const strideA=Math.sin(gaitPhase)*6.4*walk, strideB=Math.sin(gaitPhase+Math.PI)*6.4*walk;
  const liftA=Math.max(0,Math.cos(gaitPhase))*4.6*walk, liftB=Math.max(0,Math.cos(gaitPhase+Math.PI))*4.6*walk;
  ctx.fillStyle='#51413b';ctx.beginPath();ctx.moveTo(x+12,y-53);ctx.quadraticCurveTo(x+37,y-63,x+68,y-51);ctx.lineTo(x+73,y-34);ctx.quadraticCurveTo(x+62,y-25,x+40,y-27);ctx.quadraticCurveTo(x+18,y-24,x+10,y-38);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a68d78';ctx.beginPath();ctx.moveTo(x+16,y-51);ctx.quadraticCurveTo(x+36,y-59,x+63,y-49);ctx.lineTo(x+66,y-37);ctx.quadraticCurveTo(x+56,y-30,x+43,y-34);ctx.quadraticCurveTo(x+23,y-28,x+15,y-40);ctx.closePath();ctx.fill();
  // Overlapping muscle masses keep the thighs attached through the full stride cycle.
  const drawMutantLeg=(hipX,stride,lift,front)=>{
    const kneeX=hipX+stride*.48, ankleX=hipX+stride*.74;
    const kneeY=y-19-lift*.35, ankleY=y-5-lift;
    ctx.fillStyle=front?'#746254':'#806b5b';ctx.beginPath();
    ctx.moveTo(hipX-14,y-43);ctx.quadraticCurveTo(hipX-19,y-34,hipX-15,y-25);
    ctx.quadraticCurveTo(kneeX-14,kneeY+6,kneeX-9,kneeY+8);
    ctx.quadraticCurveTo(kneeX+4,kneeY+12,kneeX+12,kneeY+4);
    ctx.quadraticCurveTo(hipX+15,y-32,hipX+13,y-43);ctx.closePath();ctx.fill();
    ctx.fillStyle=front?'#b39a82':'#9d826d';ctx.beginPath();
    ctx.moveTo(hipX-10,y-40);ctx.quadraticCurveTo(hipX-15,y-30,kneeX-8,kneeY+2);
    ctx.quadraticCurveTo(kneeX-2,kneeY+10,kneeX+8,kneeY+2);
    ctx.quadraticCurveTo(hipX+12,y-31,hipX+9,y-41);ctx.closePath();ctx.fill();
    // Thick knee folds, bruising and sutures make the shape biological, not robotic.
    ctx.fillStyle='#695448';ctx.beginPath();ctx.ellipse(kneeX,kneeY+3,11,9,.08,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#c1a58e';ctx.beginPath();ctx.ellipse(kneeX-1,kneeY+1,7,5,-.15,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#4c3533';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(kneeX-7,kneeY-1);ctx.lineTo(kneeX-2,kneeY+4);ctx.lineTo(kneeX+5,kneeY+1);ctx.stroke();
    // Compact knee caps and shin splints: biological joints remain visible at
    // the edges, while the central plates add a field-issued armour silhouette.
    ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(kneeX-9,kneeY-4);ctx.lineTo(kneeX+6,kneeY-5);ctx.lineTo(kneeX+10,kneeY+2);ctx.lineTo(kneeX+4,kneeY+8);ctx.lineTo(kneeX-8,kneeY+6);ctx.closePath();ctx.fill();
    ctx.fillStyle='#849078';ctx.beginPath();ctx.moveTo(kneeX-6,kneeY-3);ctx.lineTo(kneeX+5,kneeY-4);ctx.lineTo(kneeX+7,kneeY+1);ctx.lineTo(kneeX+1,kneeY+5);ctx.lineTo(kneeX-6,kneeY+4);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.2;ctx.strokeRect(kneeX-4,kneeY-2,7,5);
    ctx.fillStyle='#c0a36e';ctx.fillRect(kneeX-7,kneeY-1,2,2);ctx.fillRect(kneeX+6,kneeY+3,2,2);
    ctx.fillStyle='#76584e';ctx.beginPath();ctx.moveTo(kneeX-8,kneeY+8);ctx.quadraticCurveTo(ankleX-13,ankleY-2,ankleX-9,ankleY+4);
    ctx.lineTo(ankleX+9,ankleY+4);ctx.quadraticCurveTo(ankleX+10,ankleY-4,kneeX+8,kneeY+7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#a47b6b';ctx.beginPath();ctx.moveTo(kneeX-5,kneeY+9);ctx.quadraticCurveTo(ankleX-8,ankleY-1,ankleX-6,ankleY+3);
    ctx.lineTo(ankleX+6,ankleY+3);ctx.quadraticCurveTo(ankleX+8,ankleY-2,kneeX+5,kneeY+8);ctx.closePath();ctx.fill();
    ctx.fillStyle='#343d3a';ctx.beginPath();ctx.moveTo(kneeX-4,kneeY+9);ctx.lineTo(ankleX-5,ankleY+1);ctx.lineTo(ankleX+6,ankleY+1);ctx.lineTo(kneeX+5,kneeY+10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#62604f';ctx.beginPath();ctx.moveTo(kneeX-1,kneeY+8);ctx.lineTo(ankleX-2,ankleY+3);ctx.lineTo(ankleX+3,ankleY+3);ctx.lineTo(kneeX+2,kneeY+9);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(kneeX-6,kneeY+11);ctx.lineTo(ankleX+7,ankleY+5);ctx.stroke();
    // Crude hospital staples and discoloured injection marks.
    ctx.strokeStyle='#d1b39a';ctx.lineWidth=1.3;for(let q=0;q<3;q++){ctx.beginPath();ctx.moveTo(hipX-4+q*4,y-35);ctx.lineTo(hipX-2+q*4,y-32);ctx.stroke();}
    ctx.fillStyle='#4b3434';ctx.beginPath();ctx.arc(ankleX+6,ankleY-1,2.2,0,Math.PI*2);ctx.fill();
    // Broad battered boot; sole stays flush with the same y floor anchor.
    ctx.fillStyle='#262321';ctx.beginPath();ctx.moveTo(ankleX-10,ankleY+2);ctx.lineTo(ankleX+8,ankleY+1);ctx.lineTo(ankleX+13,y-7-lift);ctx.lineTo(ankleX+15,y-2-lift);ctx.lineTo(ankleX+10,y-1-lift);ctx.lineTo(ankleX-11,y-1-lift);ctx.closePath();ctx.fill();
    ctx.fillStyle='#786052';ctx.beginPath();ctx.moveTo(ankleX-5,ankleY+2);ctx.lineTo(ankleX+5,ankleY+1);ctx.lineTo(ankleX+9,y-5-lift);ctx.lineTo(ankleX+1,y-2-lift);ctx.closePath();ctx.fill();
    ctx.fillStyle='#151b1a';ctx.fillRect(ankleX-12,y-2-lift,28,2);
    // Riveted ankle guard and small outer shin segment on both legs.
    ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(ankleX-7,ankleY-1);ctx.lineTo(ankleX+6,ankleY-2);ctx.lineTo(ankleX+8,y-7-lift);ctx.lineTo(ankleX-4,y-8-lift);ctx.closePath();ctx.fill();
    ctx.fillStyle='#89947c';ctx.beginPath();ctx.moveTo(ankleX-4,ankleY-2);ctx.lineTo(ankleX+4,ankleY-3);ctx.lineTo(ankleX+5,y-7-lift);ctx.lineTo(ankleX-2,y-7-lift);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c0a36e';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(ankleX-4,ankleY-1);ctx.lineTo(ankleX+4,ankleY-2);ctx.stroke();
  };
  drawMutantLeg(x+28,strideA,liftA,true);drawMutantLeg(x+54,strideB,liftB,false);
  // A wide flesh bridge overlaps both thigh roots; only two soft restraint bands remain.
  ctx.fillStyle='#806b5b';ctx.beginPath();ctx.moveTo(x+15,y-49);ctx.quadraticCurveTo(x+40,y-58,x+66,y-48);ctx.lineTo(x+68,y-39);ctx.quadraticCurveTo(x+42,y-32,x+16,y-39);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#c5a48c';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+18,y-45);ctx.lineTo(x+30,y-41);ctx.moveTo(x+50,y-43);ctx.lineTo(x+64,y-46);ctx.stroke();
  // Additional field armour: a short abdominal fauld, two hip plates and
  // riveted ankle collars. These sit on top of existing anatomy and do not
  // enlarge the collision box or alter the feet/floor anchor.
  ctx.fillStyle='#29332e';ctx.beginPath();ctx.moveTo(x+25,y-49);ctx.lineTo(x+57,y-49);ctx.lineTo(x+61,y-39);ctx.lineTo(x+54,y-34);ctx.lineTo(x+29,y-35);ctx.closePath();ctx.fill();
  ctx.fillStyle='#85836b';ctx.beginPath();ctx.moveTo(x+29,y-47);ctx.lineTo(x+53,y-47);ctx.lineTo(x+56,y-40);ctx.lineTo(x+51,y-38);ctx.lineTo(x+31,y-39);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b9a77e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+34,y-44);ctx.lineTo(x+50,y-44);ctx.stroke();
  ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(x+12,y-42);ctx.lineTo(x+25,y-45);ctx.lineTo(x+29,y-37);ctx.lineTo(x+23,y-31);ctx.lineTo(x+13,y-34);ctx.closePath();ctx.fill();
  ctx.fillStyle='#85836b';ctx.beginPath();ctx.moveTo(x+15,y-40);ctx.lineTo(x+23,y-42);ctx.lineTo(x+25,y-37);ctx.lineTo(x+21,y-34);ctx.lineTo(x+15,y-36);ctx.closePath();ctx.fill();
  ctx.fillStyle='#343b32';ctx.beginPath();ctx.moveTo(x+57,y-43);ctx.lineTo(x+69,y-39);ctx.lineTo(x+66,y-31);ctx.lineTo(x+56,y-30);ctx.lineTo(x+52,y-36);ctx.closePath();ctx.fill();
  ctx.fillStyle='#85836b';ctx.beginPath();ctx.moveTo(x+59,y-40);ctx.lineTo(x+65,y-37);ctx.lineTo(x+63,y-33);ctx.lineTo(x+57,y-34);ctx.closePath();ctx.fill();
  ctx.fillStyle='#c0a36e';ctx.beginPath();ctx.arc(x+18,y-37,1.4,0,Math.PI*2);ctx.arc(x+62,y-36,1.4,0,Math.PI*2);ctx.fill();
  if(e.aim>.05){ctx.fillStyle='#f7c16a';ctx.globalAlpha=.55+.45*Math.sin(gameClock*28);ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 }else{
  // Mutant hunter: enormous pale, scarred bio-engineered brute with a hunched back and oversized arms.
  const variant=e.meleeVariant||e.meleePose||'leftSwipe';
  const duration=variant==='powerPunch'?.46:variant==='doubleClaw'?.39:.30;
  const progress=e.meleeWindup>0?Math.max(0,Math.min(1,1-e.meleeWindup/duration)):e.meleeRecover>0?1:0;
  const swing=Math.sin(progress*Math.PI);
  const leftReach=variant==='leftSwipe'?swing*25:variant==='doubleClaw'?swing*17:variant==='powerPunch'?0: -swing*7;
  const rightReach=variant==='rightSwipe'?swing*25:variant==='doubleClaw'?swing*17:variant==='powerPunch'?swing*22:0;
  // Armoured Hunter lower body: reinforced trousers, knee guards and heavy boots.
  // The gait stays purposely lopsided: one knee leads while the opposite heel drags.
  const hunterPhase=e.runPhase||0, hunterWalk=Math.max(0,Math.min(1,e.walkBlend||0));
  const strideA=Math.sin(hunterPhase)*8.5*hunterWalk;
  const strideB=Math.sin(hunterPhase+Math.PI*.82)*6.4*hunterWalk;
  const liftA=Math.max(0,Math.sin(hunterPhase+0.45))*5.2*hunterWalk;
  const liftB=Math.max(0,Math.sin(hunterPhase+Math.PI+0.8))*2.1*hunterWalk;
  const pelvisLift=Math.abs(Math.sin(hunterPhase))*1.4*hunterWalk;
  // Reinforced trousers and a broad leather waist harness replace the former exposed pelvis.
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.trousers;ctx.beginPath();ctx.moveTo(x+17,y-52-pelvisLift);ctx.quadraticCurveTo(x+37,y-63-pelvisLift,x+64,y-53-pelvisLift);ctx.lineTo(x+68,y-34);ctx.lineTo(x+55,y-26);ctx.lineTo(x+26,y-27);ctx.lineTo(x+12,y-38);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.trouserPanel;ctx.beginPath();ctx.moveTo(x+19,y-47-pelvisLift);ctx.lineTo(x+37,y-42);ctx.lineTo(x+32,y-28);ctx.lineTo(x+21,y-29);ctx.lineTo(x+13,y-39);ctx.closePath();ctx.fill();
  ctx.fillStyle='#252d29';ctx.beginPath();ctx.moveTo(x+40,y-44);ctx.lineTo(x+61,y-48);ctx.lineTo(x+68,y-36);ctx.lineTo(x+56,y-26);ctx.lineTo(x+42,y-30);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.leather;ctx.fillRect(x+18,y-48-pelvisLift,47,7);ctx.fillStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.fillRect(x+36,y-48-pelvisLift,9,8);ctx.fillStyle='#1c2221';ctx.fillRect(x+38,y-46-pelvisLift,5,4);
  // Closed reinforced groin apron bridges the waist harness to the trousers.
  ctx.fillStyle='#292f2b';ctx.beginPath();ctx.moveTo(x+23,y-43);ctx.lineTo(x+59,y-43);ctx.lineTo(x+64,y-17);ctx.lineTo(x+53,y-23);ctx.lineTo(x+43,y-14);ctx.lineTo(x+36,y-23);ctx.lineTo(x+26,y-17);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.trouserPanel;ctx.beginPath();ctx.moveTo(x+29,y-39);ctx.lineTo(x+52,y-39);ctx.lineTo(x+54,y-24);ctx.lineTo(x+43,y-19);ctx.lineTo(x+32,y-25);ctx.closePath();ctx.fill();
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+40,y-36);ctx.lineTo(x+40,y-24);ctx.moveTo(x+46,y-36);ctx.lineTo(x+46,y-24);ctx.stroke();
  const drawHunterLeg=(hipX,stride,lift,front)=>{
    const kneeX=hipX+stride*.55+(front?2:-2), ankleX=hipX+stride+(front?-2:3);
    const hipY=y-36-(front?pelvisLift:0), kneeY=y-19-lift*.32, ankleY=y-5-lift;
    // Thick, closed field trousers with reinforced outer seams and articulated knee guards.
    ctx.fillStyle=front?HUNTER_VISUAL_PALETTE.trouserPanel:HUNTER_VISUAL_PALETTE.trousers;ctx.beginPath();
    ctx.moveTo(hipX-9,hipY-8);ctx.lineTo(hipX+8,hipY-9);ctx.quadraticCurveTo(hipX+12,hipY+1,kneeX+7,kneeY+5);
    ctx.lineTo(kneeX+5,kneeY+10);ctx.lineTo(kneeX-7,kneeY+10);ctx.quadraticCurveTo(hipX-13,hipY+2,hipX-9,hipY-8);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#879078';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(hipX-4,hipY-3);ctx.quadraticCurveTo(kneeX-5,kneeY-2,ankleX-4,ankleY+1);ctx.stroke();
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.kneeArmor;ctx.beginPath();ctx.moveTo(kneeX-8,kneeY-4);ctx.lineTo(kneeX+7,kneeY-5);ctx.lineTo(kneeX+9,kneeY+5);ctx.lineTo(kneeX+2,kneeY+9);ctx.lineTo(kneeX-8,kneeY+5);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c0b99a';ctx.lineWidth=1.5;ctx.strokeRect(kneeX-5,kneeY-2,10,7);
    ctx.fillStyle=front?'#444e43':'#303933';ctx.beginPath();ctx.moveTo(kneeX-6,kneeY+7);ctx.lineTo(kneeX+6,kneeY+7);ctx.lineTo(ankleX+7,ankleY-1);
    ctx.lineTo(ankleX+5,ankleY+5);ctx.lineTo(ankleX-6,ankleY+6);ctx.lineTo(kneeX-7,kneeY+10);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#8b9278';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(kneeX+2,kneeY+9);ctx.lineTo(ankleX+1,ankleY+2);ctx.stroke();
    // Ankle wraps and heavy, closed boots with toe caps and metal buckles.
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.leather;ctx.fillRect(ankleX-7,ankleY-1,15,6);
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.boot;ctx.beginPath();ctx.moveTo(ankleX-8,ankleY+2);ctx.lineTo(ankleX+6,ankleY+1);ctx.lineTo(ankleX+12,y-7-lift);ctx.lineTo(ankleX+16,y-2-lift);
    ctx.lineTo(ankleX+13,y-1-lift);ctx.lineTo(ankleX-11,y-1-lift);ctx.lineTo(ankleX-13,ankleY+4);ctx.closePath();ctx.fill();
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.bootHighlight;ctx.beginPath();ctx.moveTo(ankleX+2,ankleY+2);ctx.lineTo(ankleX+10,y-5-lift);ctx.lineTo(ankleX+13,y-3-lift);ctx.lineTo(ankleX+5,ankleY+4);ctx.closePath();ctx.fill();
    ctx.fillStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.fillRect(ankleX-5,ankleY+1,7,3);ctx.fillRect(ankleX-9,y-3-lift,4,2);
  };
  drawHunterLeg(x+27,strideA,liftA,true);drawHunterLeg(x+53,strideB,liftB,false);
  // Most of the chest and abdomen are exposed: the creature has scarred skin,
  // torn musculature and a small central experiment plate rather than a cuirass.
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.skin;ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.quadraticCurveTo(x+3,y-96,x+1,y-74);ctx.lineTo(x+7,y-47);ctx.quadraticCurveTo(x+17,y-36,x+35,y-43);ctx.quadraticCurveTo(x+52,y-34,x+69,y-47);ctx.lineTo(x+78,y-76);ctx.quadraticCurveTo(x+76,y-99,x+57,y-94);ctx.lineTo(x+48,y-103);ctx.lineTo(x+26,y-103);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8d655d';ctx.beginPath();ctx.moveTo(x+12,y-86);ctx.lineTo(x+25,y-78);ctx.lineTo(x+22,y-58);ctx.lineTo(x+12,y-53);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+61,y-84);ctx.lineTo(x+74,y-91);ctx.lineTo(x+75,y-62);ctx.lineTo(x+65,y-52);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.chestPlate;ctx.beginPath();ctx.moveTo(x+29,y-96);ctx.lineTo(x+46,y-99);ctx.lineTo(x+57,y-91);ctx.lineTo(x+55,y-72);ctx.lineTo(x+49,y-65);ctx.lineTo(x+31,y-67);ctx.lineTo(x+25,y-79);ctx.closePath();ctx.fill();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.chestHighlight;ctx.beginPath();ctx.moveTo(x+33,y-91);ctx.lineTo(x+46,y-94);ctx.lineTo(x+52,y-86);ctx.lineTo(x+50,y-76);ctx.lineTo(x+31,y-77);ctx.closePath();ctx.fill();
  ctx.fillStyle='#343b34';ctx.beginPath();ctx.moveTo(x+31,y-62);ctx.lineTo(x+54,y-62);ctx.lineTo(x+57,y-50);ctx.lineTo(x+47,y-46);ctx.lineTo(x+32,y-50);ctx.closePath();ctx.fill();
  // Open ribs, lower abdomen and torn flanks remain visible around the small plate.
  ctx.strokeStyle='#6d4541';ctx.lineWidth=2;ctx.beginPath();for(let r=0;r<3;r++){ctx.moveTo(x+8,y-72+r*6);ctx.quadraticCurveTo(x+15,y-67+r*6,x+21,y-70+r*6);ctx.moveTo(x+61,y-71+r*6);ctx.quadraticCurveTo(x+69,y-76+r*6,x+76,y-70+r*6);}ctx.moveTo(x+25,y-55);ctx.lineTo(x+31,y-50);ctx.lineTo(x+26,y-45);ctx.moveTo(x+62,y-56);ctx.lineTo(x+57,y-49);ctx.stroke();
  ctx.fillStyle='#c18d7c';ctx.beginPath();ctx.ellipse(x+40,y-55,7,4,.1,0,Math.PI*2);ctx.fill();
  // Separate shoulder harness rails: no crossed tether between the forearms or wrists.
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.strap;ctx.lineWidth=5;ctx.beginPath();
  ctx.moveTo(x+23,y-94);ctx.lineTo(x+29,y-72);ctx.lineTo(x+31,y-55);
  ctx.moveTo(x+58,y-94);ctx.lineTo(x+53,y-72);ctx.lineTo(x+51,y-55);ctx.stroke();
  ctx.fillStyle=HUNTER_VISUAL_PALETTE.leather;ctx.fillRect(x+17,y-53,49,7);ctx.fillStyle=HUNTER_VISUAL_PALETTE.rivet;ctx.fillRect(x+37,y-54,9,8);ctx.fillStyle='#202725';ctx.fillRect(x+39,y-52,5,4);
  ctx.strokeStyle='#596456';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+9,y-89);ctx.lineTo(x+17,y-96);ctx.lineTo(x+25,y-88);ctx.moveTo(x+57,y-88);ctx.lineTo(x+66,y-96);ctx.lineTo(x+75,y-88);ctx.stroke();
  ctx.fillStyle='#202725';ctx.fillRect(x+31,y-86,13,17);ctx.fillStyle='#a9ad91';ctx.fillRect(x+35,y-82,5,9);ctx.fillStyle='#c0a36e';ctx.fillRect(x+37,y-99,4,5);
  // Exposed overgrown musculature: bare shoulders, biceps and forearms, with scars instead of sleeves or bracers.
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.skin;ctx.lineWidth=22;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+12,y-83);ctx.quadraticCurveTo(x+2-leftReach,y-67,x+2-leftReach,y-52);ctx.lineTo(x+7-leftReach,y-31);ctx.moveTo(x+68,y-84);ctx.quadraticCurveTo(x+80+rightReach,y-67,x+79+rightReach,y-52);ctx.lineTo(x+73+rightReach,y-29);ctx.stroke();
  ctx.strokeStyle=HUNTER_VISUAL_PALETTE.skinHighlight;ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(x+10,y-78);ctx.quadraticCurveTo(x+5-leftReach,y-65,x+8-leftReach,y-52);ctx.lineTo(x+10-leftReach,y-39);ctx.moveTo(x+70,y-79);ctx.quadraticCurveTo(x+76+rightReach,y-65,x+75+rightReach,y-51);ctx.lineTo(x+75+rightReach,y-38);ctx.stroke();
  ctx.strokeStyle='#d5ac98';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8-leftReach,y-65);ctx.lineTo(x+13-leftReach,y-58);ctx.moveTo(x+73+rightReach,y-68);ctx.lineTo(x+69+rightReach,y-58);ctx.stroke();
  ctx.strokeStyle='#593b39';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+3-leftReach,y-50);ctx.lineTo(x+10-leftReach,y-46);ctx.lineTo(x+7-leftReach,y-40);ctx.moveTo(x+76+rightReach,y-54);ctx.lineTo(x+70+rightReach,y-48);ctx.lineTo(x+74+rightReach,y-43);ctx.stroke();
  ctx.fillStyle='#9c897e';ctx.beginPath();ctx.ellipse(x+6-leftReach,y-27,10,12,-.2,0,Math.PI*2);ctx.ellipse(x+74+rightReach,y-25,11,13,.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#d2bdae';ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<3;i++){ctx.moveTo(x+1-leftReach+i*5,y-23);ctx.lineTo(x-3-leftReach+i*5,y-12);ctx.moveTo(x+70+rightReach+i*4,y-22);ctx.lineTo(x+76+rightReach+i*4,y-11);}ctx.stroke();
  // Bare, deformed head: bald scalp, sunken eyes, torn mouth and bloodied brow.
  ctx.fillStyle='#bfa99d';ctx.beginPath();ctx.moveTo(x+22,y-105);ctx.quadraticCurveTo(x+17,y-125,x+35,y-132);ctx.quadraticCurveTo(x+55,y-132,x+57,y-112);ctx.lineTo(x+51,y-96);ctx.lineTo(x+29,y-94);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8e3e36';ctx.beginPath();ctx.moveTo(x+22,y-116);ctx.lineTo(x+31,y-124);ctx.lineTo(x+37,y-115);ctx.lineTo(x+47,y-126);ctx.lineTo(x+56,y-116);ctx.lineTo(x+49,y-109);ctx.lineTo(x+30,y-108);ctx.closePath();ctx.fill();
  ctx.fillStyle='#281f1e';ctx.fillRect(x+28,y-113,7,4);ctx.fillRect(x+43,y-114,7,4);ctx.fillStyle='#e2c58b';ctx.fillRect(x+30,y-112,3,2);ctx.fillRect(x+45,y-113,3,2);
  ctx.fillStyle='#4a2928';ctx.beginPath();ctx.moveTo(x+32,y-101);ctx.lineTo(x+50,y-102);ctx.lineTo(x+46,y-95);ctx.lineTo(x+35,y-95);ctx.closePath();ctx.fill();ctx.fillStyle='#d7c9b8';for(let i=0;i<4;i++)ctx.fillRect(x+34+i*3,y-101,2,3);
  // The Hunter's arms remain exposed. Only the reinforced trousers, knee
  // cups, boots and a modest experimental chest plate are protected.
 }
 ctx.restore();
}

export function drawSnifferModel(e, scope = {}){
  const { SNIFFER_ATTACK_WINDUP, ctx, gameClock } = scope;

 const x=e.x+(e.w-122)*.5,y=e.y,w=122,phase=e.sniffPhase||0,state=e.snifferState||'sniff';
 const facing=(e.sniffFacing??-1)<0?-1:1,run=!!e.quadrupedRun||state==='charge'||state==='stalk',wind=state==='windup',recover=state==='recover';
 const crouch=Math.max(0,Math.min(1,Number(e.sniffCrouch)||0));
 const attack=e.sniffVariant;
 const bob=Math.sin(phase*2)*(run?1.45:.55);
 const stride=Math.sin(phase);
 const windTotal=attack==='lungeClaw'?SNIFFER_ATTACK_WINDUP.lungeClaw:SNIFFER_ATTACK_WINDUP.rake;
 const windProgress=wind?Math.max(0,Math.min(1,1-(e.sniffWindup||0)/windTotal)):0;
 const rake=wind&&attack==='rake'?windProgress:0;
 const lunge=wind&&attack==='lungeClaw'?windProgress:0;
 const leadHandX=x+12+(run?stride*22:0)+(lunge?25:0)-(rake?8:0);
 const rearHandX=x+106-(run?stride*22:0)+(rake?18:0);
 const shoulderLift=run?Math.abs(stride)*3:recover?-2:0;
 ctx.save();
 ctx.translate(e.x+e.w*.5,y);ctx.scale(.72,run ? 0.621 : 0.72);ctx.translate(-(x+61),-y);
 ctx.translate(x+w*.5,0);ctx.scale(facing,1);ctx.translate(-(x+w*.5),0);ctx.translate(0,bob+(run?2.2:0));

 // Knees and long, folded legs: the creature travels almost on all fours.
 ctx.fillStyle='#22282a';ctx.beginPath();ctx.moveTo(x+42,y-52);ctx.lineTo(x+59,y-48);ctx.lineTo(x+77+stride*10,y-27+Math.max(0,-stride)*8);ctx.lineTo(x+103+stride*12,y-10+Math.max(0,-stride)*5);ctx.lineTo(x+89+stride*4,y-3);ctx.lineTo(x+68,y-12);ctx.lineTo(x+54,y-31);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+28,y-49);ctx.lineTo(x+48,y-47);ctx.lineTo(x+52-stride*10,y-27+Math.max(0,stride)*8);ctx.lineTo(x+73-stride*12,y-10+Math.max(0,stride)*5);ctx.lineTo(x+60-stride*5,y-3);ctx.lineTo(x+39,y-12);ctx.lineTo(x+27,y-30);ctx.closePath();ctx.fill();
 const flesh=ctx.createLinearGradient(x+28,y-62,x+105,y-5);flesh.addColorStop(0,'#c0c5bd');flesh.addColorStop(.28,'#858d8b');flesh.addColorStop(.62,'#586163');flesh.addColorStop(1,'#333b3e');
 ctx.fillStyle=flesh;ctx.beginPath();ctx.ellipse(x+88+stride*8,y-13,22,8,-.12,0,Math.PI*2);ctx.ellipse(x+61-stride*8,y-12,20,8,.08,0,Math.PI*2);ctx.fill();
 // Wide, claw-footed toes and dark nails, matching the oversized hands.
 for(const [fx,fy,sgn] of [[x+91+stride*8,y-11,1],[x+64-stride*8,y-10,-1]]){
  ctx.strokeStyle='#9fa8a2';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();
  for(let t=0;t<4;t++){const tx=fx+(t-1.5)*5;ctx.moveTo(fx,fy);ctx.lineTo(tx+sgn*4,fy+4+(t%2));}
  ctx.stroke();ctx.strokeStyle='#24292a';ctx.lineWidth=2.2;ctx.beginPath();
  for(let t=0;t<4;t++){const tx=fx+(t-1.5)*5;ctx.moveTo(tx+sgn*3,fy+3);ctx.lineTo(tx+sgn*9,fy+7);}
  ctx.stroke();
 }
 // During the attack tell the torso and mask sink toward the floor while the four limbs brace.
 ctx.save();ctx.translate(0,crouch*18);
 // Hunched, heavily muscled torso with a raised scapula and deep rib shadows.
 ctx.fillStyle='#3b4344';ctx.beginPath();ctx.moveTo(x+30,y-83);ctx.quadraticCurveTo(x+28,y-114,x+55,y-124-shoulderLift);ctx.quadraticCurveTo(x+90,y-132-shoulderLift,x+105,y-103);ctx.lineTo(x+97,y-65);ctx.quadraticCurveTo(x+75,y-44,x+43,y-52);ctx.closePath();ctx.fill();
 const torso=ctx.createLinearGradient(x+28,y-118,x+96,y-54);torso.addColorStop(0,'#c1c7c0');torso.addColorStop(.25,'#949c99');torso.addColorStop(.62,'#626d70');torso.addColorStop(1,'#343d40');ctx.fillStyle=torso;
 ctx.beginPath();ctx.moveTo(x+33,y-91);ctx.quadraticCurveTo(x+39,y-121,x+65,y-124-shoulderLift);ctx.quadraticCurveTo(x+91,y-122,x+100,y-98);ctx.lineTo(x+92,y-63);ctx.quadraticCurveTo(x+72,y-51,x+47,y-61);ctx.closePath();ctx.fill();
  // Hip muscles overlap the thigh roots, joining the hind legs to the torso.
  ctx.fillStyle='#596467';ctx.beginPath();
  ctx.ellipse(x+47,y-53,19,13,-.18,0,Math.PI*2);
  ctx.ellipse(x+75,y-52,20,14,.16,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#899391';ctx.beginPath();
  ctx.ellipse(x+47,y-55,13,8,-.2,0,Math.PI*2);
  ctx.ellipse(x+75,y-54,14,9,.18,0,Math.PI*2);ctx.fill();
 // Massive shoulder muscles and sinews.
 ctx.fillStyle='#aab2ad';ctx.beginPath();ctx.ellipse(x+37,y-99-shoulderLift,20,17,-.48,0,Math.PI*2);ctx.ellipse(x+91,y-98-shoulderLift,18,17,.48,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#596265';ctx.beginPath();ctx.ellipse(x+39,y-94-shoulderLift,13,12,-.45,0,Math.PI*2);ctx.ellipse(x+89,y-93-shoulderLift,12,12,.42,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#d0d4ca';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+32,y-104);ctx.quadraticCurveTo(x+45,y-111,x+49,y-94);ctx.moveTo(x+82,y-109);ctx.quadraticCurveTo(x+94,y-108,x+98,y-91);ctx.stroke();
 // Exposed ribs and long tendon lines on the grey, taut skin.
 ctx.strokeStyle='#434c4e';ctx.lineWidth=2.6;ctx.beginPath();
 for(let q=0;q<5;q++){ctx.moveTo(x+47+q*7,y-82);ctx.quadraticCurveTo(x+42+q*7,y-72,x+51+q*7,y-62);}
 ctx.stroke();ctx.strokeStyle='#c3c9c1';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+53,y-111);ctx.lineTo(x+56,y-75);ctx.moveTo(x+67,y-116);ctx.lineTo(x+72,y-70);ctx.stroke();
 // Black restraint harness and metal spinal cage run across the chest/back.
 ctx.fillStyle='#161d20';ctx.beginPath();ctx.moveTo(x+31,y-111);ctx.lineTo(x+47,y-118);ctx.lineTo(x+100,y-76);ctx.lineTo(x+91,y-65);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+99,y-110);ctx.lineTo(x+87,y-119);ctx.lineTo(x+34,y-72);ctx.lineTo(x+40,y-62);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#9e987f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+35,y-110);ctx.lineTo(x+91,y-70);ctx.moveTo(x+96,y-110);ctx.lineTo(x+42,y-66);ctx.stroke();
 ctx.fillStyle='#b3b6ab';ctx.fillRect(x+59,y-95,12,11);ctx.fillStyle='#343d40';ctx.fillRect(x+62,y-92,6,5);
 ctx.strokeStyle='#242d30';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+48,y-121);ctx.lineTo(x+53,y-139);ctx.moveTo(x+82,y-121);ctx.lineTo(x+80,y-139);ctx.stroke();
 for(const [bx,by] of [[x+36,y-108],[x+92,y-108],[x+48,y-70],[x+86,y-71]]){ctx.fillStyle='#b8b6a6';ctx.beginPath();ctx.arc(bx,by,2.5,0,Math.PI*2);ctx.fill();}
 // Thick, elongated arms reach down to the floor; the leading limb changes pose during the attack tell.
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#6c7777';ctx.lineWidth=19;ctx.beginPath();
 ctx.moveTo(x+37,y-100-shoulderLift);ctx.lineTo(x+23+(leadHandX-(x+12))*.25,y-64+(run?5:0));ctx.lineTo(leadHandX+7,y-29+ (lunge?-5:0));
 ctx.moveTo(x+91,y-99-shoulderLift);ctx.lineTo(x+102+(rearHandX-(x+106))*.3,y-62+(run?5:0));ctx.lineTo(rearHandX,y-28+(rake?-7:0));ctx.stroke();
 ctx.strokeStyle='#b8c0b8';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x+34,y-96-shoulderLift);ctx.lineTo(x+24+(leadHandX-(x+12))*.25,y-64+(run?5:0));ctx.lineTo(leadHandX+7,y-29+(lunge?-5:0));ctx.moveTo(x+90,y-96-shoulderLift);ctx.lineTo(x+101+(rearHandX-(x+106))*.3,y-62+(run?5:0));ctx.lineTo(rearHandX,y-28+(rake?-7:0));ctx.stroke();
 // Giant palms, knuckles and long, dark hooked claws.
 for(const [hx,hy,side] of [[leadHandX,y-25+(lunge?-5:0),-1],[rearHandX,y-24+(rake?-7:0),1]]){
  ctx.fillStyle='#939e9c';ctx.beginPath();ctx.ellipse(hx,hy,14,11,-.18*side,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#687477';for(let k=0;k<4;k++){ctx.beginPath();ctx.arc(hx-9+k*6,hy-4+(k%2),3.7,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#20292b';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();
  for(let k=0;k<4;k++){const root=hx-10+k*6;ctx.moveTo(root,hy+1);ctx.quadraticCurveTo(root+side*2,hy+9,root+side*5,hy+18+(k%2)*3);}
  ctx.stroke();ctx.strokeStyle='#c7cec7';ctx.lineWidth=1;ctx.beginPath();for(let k=0;k<4;k++){const root=hx-10+k*6;ctx.moveTo(root,hy+1);ctx.lineTo(root+side*4,hy+15);}ctx.stroke();
 }
 // Neck joins the torso directly to the mask. The lower face is exposed beneath the helmet.
 ctx.fillStyle='#707b7d';ctx.beginPath();ctx.moveTo(x+54,y-127);ctx.lineTo(x+57,y-143);ctx.lineTo(x+83,y-143);ctx.lineTo(x+89,y-122);ctx.lineTo(x+81,y-108);ctx.lineTo(x+59,y-110);ctx.closePath();ctx.fill();
 const helmet=ctx.createLinearGradient(x+46,y-174,x+88,y-123);helmet.addColorStop(0,'#d5dad2');helmet.addColorStop(.22,'#849194');helmet.addColorStop(.48,'#273238');helmet.addColorStop(.7,'#667175');helmet.addColorStop(1,'#121a1e');
 // Perforated metal cage helmet, with riveted crown and a heavy lower face guard.
 ctx.fillStyle='#11191d';ctx.beginPath();ctx.moveTo(x+43,y-139);ctx.lineTo(x+44,y-160);ctx.quadraticCurveTo(x+47,y-177,x+66,y-179);ctx.quadraticCurveTo(x+89,y-177,x+94,y-159);ctx.lineTo(x+91,y-132);ctx.lineTo(x+81,y-124);ctx.lineTo(x+52,y-127);ctx.closePath();ctx.fill();
 ctx.fillStyle=helmet;ctx.beginPath();ctx.moveTo(x+47,y-141);ctx.lineTo(x+48,y-158);ctx.quadraticCurveTo(x+51,y-173,x+67,y-175);ctx.quadraticCurveTo(x+86,y-173,x+90,y-158);ctx.lineTo(x+87,y-137);ctx.lineTo(x+79,y-130);ctx.lineTo(x+54,y-131);ctx.closePath();ctx.fill();
 ctx.fillStyle='#1b2428';ctx.beginPath();ctx.moveTo(x+49,y-147);ctx.lineTo(x+88,y-147);ctx.lineTo(x+85,y-137);ctx.lineTo(x+53,y-137);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#c0c7c0';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+48,y-158);ctx.quadraticCurveTo(x+68,y-180,x+89,y-157);ctx.moveTo(x+51,y-143);ctx.lineTo(x+85,y-140);ctx.stroke();
 // Rows of circular perforations on the steel face plate.
 ctx.fillStyle='#0a1013';for(let row=0;row<3;row++)for(let col=0;col<5;col++){const hx=x+55+col*6.3+(row%2)*1.5,hy=y-160+row*7.3;ctx.beginPath();ctx.arc(hx,hy,1.65,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#aeb8b5';ctx.lineWidth=.6;ctx.stroke();}
 ctx.fillStyle='#aab4b0';for(const [hx,hy] of [[x+49,y-159],[x+89,y-158],[x+52,y-139],[x+85,y-137]]){ctx.beginPath();ctx.arc(hx,hy,2.1,0,Math.PI*2);ctx.fill();}
 // The original Sniffer's face is concealed by a fitted steel respirator, not an exposed monster snarl.
 ctx.fillStyle='#090f12';ctx.beginPath();ctx.ellipse(x+59,y-135,7,3,-.12,0,Math.PI*2);ctx.ellipse(x+78,y-134,7,3,.12,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#10191d';ctx.beginPath();ctx.moveTo(x+55,y-130);ctx.lineTo(x+84,y-129);ctx.lineTo(x+86,y-111);ctx.lineTo(x+77,y-104);ctx.lineTo(x+62,y-106);ctx.lineTo(x+54,y-115);ctx.closePath();ctx.fill();
 ctx.fillStyle='#657176';ctx.beginPath();ctx.moveTo(x+57,y-128);ctx.lineTo(x+82,y-127);ctx.lineTo(x+81,y-113);ctx.lineTo(x+75,y-108);ctx.lineTo(x+64,y-110);ctx.lineTo(x+58,y-117);ctx.closePath();ctx.fill();
 ctx.fillStyle='#202c31';ctx.fillRect(x+61,y-125,17,4);ctx.fillRect(x+64,y-118,12,4);
 ctx.fillStyle='#11191d';ctx.fillRect(x+65,y-113,10,4);ctx.fillStyle='#aab4b0';ctx.fillRect(x+67,y-112,6,2);
 // Twin filter canisters and ribbed breathing hoses sit below the mask cheeks.
 for(const side of [-1,1]){const cx=x+70+side*18;ctx.fillStyle='#131c20';ctx.fillRect(cx-4,y-126,8,18);ctx.fillStyle='#738087';ctx.fillRect(cx-3,y-124,6,12);ctx.fillStyle='#202a2f';ctx.fillRect(cx-4,y-111,8,5);ctx.fillStyle='#aeb8b3';ctx.fillRect(cx-2,y-123,2,8);}
 ctx.strokeStyle='#252e32';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+54,y-119);ctx.quadraticCurveTo(x+48,y-108,x+57,y-101);ctx.moveTo(x+86,y-119);ctx.quadraticCurveTo(x+94,y-108,x+84,y-101);ctx.stroke();
 ctx.strokeStyle='#aab4b0';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+59,y-123);ctx.lineTo(x+80,y-123);ctx.moveTo(x+63,y-115);ctx.lineTo(x+77,y-115);ctx.stroke();
 ctx.strokeStyle='#171e21';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+55,y-127);ctx.lineTo(x+59,y-111);ctx.moveTo(x+83,y-127);ctx.lineTo(x+82,y-111);ctx.stroke();
 // The dynamite carrier is a strapped-on pack, never a floating accessory.
 if(e.dynamiteVariant){ctx.fillStyle='#20272a';ctx.fillRect(x+20,y-110,16,34);ctx.strokeStyle='#a69570';ctx.lineWidth=2;ctx.strokeRect(x+20,y-110,16,34);ctx.fillStyle='#8e3c31';for(let q=0;q<3;q++)ctx.fillRect(x+22+q*4.3,y-106,3,26);ctx.strokeStyle='#d7c28a';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+26,y-108);ctx.lineTo(x+18,y-120);ctx.stroke();if(e.dynamiteFusing){ctx.fillStyle='#ffd16b';ctx.shadowColor='#ff8138';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(x+18,y-121,3+Math.sin(gameClock*36),0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}}
 ctx.restore();
 if(run){ctx.save();ctx.globalAlpha=.32;ctx.strokeStyle='#aab7ad';ctx.lineWidth=2;ctx.beginPath();for(let q=0;q<3;q++){ctx.moveTo(x+43,y-105+q*8);ctx.lineTo(x+24-stride*13,y-70+q*9);ctx.lineTo(x+5-stride*19,y-58+q*10);}ctx.stroke();ctx.restore();}
 if(wind){ctx.strokeStyle='#e1d7c1';ctx.lineWidth=2;ctx.globalAlpha=.65;ctx.beginPath();ctx.arc(x+61,y-54,54,-1.22,.55);ctx.stroke();ctx.globalAlpha=1;}
 ctx.restore();
}

export function drawLooperModel(e, scope = {}){
  const { GROUND, ctx, rand, LOPER_PALETTE } = scope;

 const x=e.x,y=e.y,phase=e.attackPhase||0,jump=Math.max(0,(e.floorY??GROUND)-e.y),pulse=.5+.5*Math.sin(phase*8);
 const gait=e.runPhase||0,walk=Math.max(0,Math.min(1,e.walkBlend||0)),leapPose=e.leaping?Math.sin(Math.min(1,(e.leapTime||0)/.78)*Math.PI):0;
 // A low, uneven hover-shuffle: the torso lurches and the long arms pendulum
 // out of phase, evoking RtCW's Looper movement without changing its bounds.
 const lurch=Math.sin(gait*2.15)*2.4*walk;
 const leftReach=Math.sin(phase*11)*3+Math.sin(gait*2.05)*4.5*walk-leapPose*8;
 const rightReach=Math.sin(phase*11)*3-Math.sin(gait*2.05+0.75)*5.5*walk-leapPose*8;
 ctx.save();ctx.translate(x+e.w*.5,0);ctx.scale(-1,1);ctx.translate(-(x+e.w*.5),0);
 // RtCW-inspired necroborg: desaturated grey-olive tissue, cold blue-steel armour and the original Tesla disc.
 // The animation changes gait only; the model's width/height and Tesla plate remain unchanged.
 const crouch=e.charging?13:0,bodyY=y-46-jump+crouch+lurch-(e.leaping?leapPose*4:0);
 ctx.fillStyle=LOPER_PALETTE.bodyShadow;ctx.beginPath();ctx.moveTo(x+12,bodyY-22);ctx.quadraticCurveTo(x+20,bodyY-51,x+48,bodyY-48);ctx.quadraticCurveTo(x+76,bodyY-42,x+76,bodyY-9);ctx.lineTo(x+62,bodyY+7);ctx.lineTo(x+24,bodyY+6);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.flesh;ctx.beginPath();ctx.moveTo(x+20,bodyY-22);ctx.quadraticCurveTo(x+27,bodyY-49,x+49,bodyY-43);ctx.lineTo(x+64,bodyY-19);ctx.lineTo(x+58,bodyY+2);ctx.lineTo(x+26,bodyY+1);ctx.closePath();ctx.fill();
 // Mottled tissue, dark bruising, ribs and stitched seams add texture without widening the torso.
 ctx.fillStyle=LOPER_PALETTE.fleshLight;ctx.globalAlpha=.68;ctx.beginPath();ctx.ellipse(x+37,bodyY-27,8,13,-.35,0,Math.PI*2);ctx.ellipse(x+57,bodyY-13,6,10,.3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.strokeStyle=LOPER_PALETTE.fleshHighlight;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(x+30,bodyY-30);ctx.lineTo(x+43,bodyY-18);ctx.lineTo(x+38,bodyY-3);ctx.moveTo(x+52,bodyY-34);ctx.lineTo(x+58,bodyY-19);ctx.lineTo(x+52,bodyY-5);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.ribShadow;ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+33+i*7,bodyY-15);ctx.lineTo(x+29+i*7,bodyY-3);ctx.stroke();}
 ctx.strokeStyle=LOPER_PALETTE.seam;ctx.lineWidth=1.2;for(let i=0;i<5;i++){const sx=x+25+i*8;ctx.beginPath();ctx.moveTo(sx,bodyY-36+(i%2)*3);ctx.lineTo(sx+3,bodyY-32+(i%2)*4);ctx.stroke();}
 // Hunched neck and exposed face; no modern gas-mask plate, only hollow sockets and a grimacing jaw.
 ctx.fillStyle=LOPER_PALETTE.neckShadow;ctx.beginPath();ctx.moveTo(x+35,bodyY-37);ctx.lineTo(x+37,bodyY-57);ctx.lineTo(x+53,bodyY-61);ctx.lineTo(x+64,bodyY-48);ctx.lineTo(x+60,bodyY-32);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.face;ctx.beginPath();ctx.ellipse(x+52,bodyY-57,18,16,-.18,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.brow;ctx.beginPath();ctx.moveTo(x+34,bodyY-59);ctx.lineTo(x+38,bodyY-73);ctx.lineTo(x+58,bodyY-75);ctx.lineTo(x+68,bodyY-62);ctx.lineTo(x+61,bodyY-54);ctx.closePath();ctx.fill();
 // Deep, uneven eye sockets beneath a heavy, tired brow. The eyes are small
 // and recessed, avoiding the previous bright, startled cartoon expression.
 ctx.fillStyle=LOPER_PALETTE.eyeSocket;ctx.beginPath();ctx.moveTo(x+38,bodyY-64);ctx.lineTo(x+45,bodyY-67);ctx.lineTo(x+51,bodyY-63);ctx.lineTo(x+49,bodyY-58);ctx.lineTo(x+40,bodyY-58);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+55,bodyY-64);ctx.lineTo(x+62,bodyY-66);ctx.lineTo(x+66,bodyY-61);ctx.lineTo(x+64,bodyY-57);ctx.lineTo(x+55,bodyY-58);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.eyeGlint;ctx.globalAlpha=.36+.12*pulse;ctx.fillRect(x+44,bodyY-62,2.2,1.4);ctx.fillRect(x+60,bodyY-61,1.8,1.4);ctx.globalAlpha=1;
 // Long, flattened nose with dark nostrils and hollow cheek planes.
 ctx.fillStyle=LOPER_PALETTE.nose;ctx.beginPath();ctx.moveTo(x+50,bodyY-62);ctx.lineTo(x+48,bodyY-50);ctx.lineTo(x+51,bodyY-47);ctx.lineTo(x+58,bodyY-49);ctx.lineTo(x+58,bodyY-54);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.faceSeam;ctx.beginPath();ctx.ellipse(x+50,bodyY-48,2,1.1,-.2,0,Math.PI*2);ctx.ellipse(x+57,bodyY-49,2,1.1,.2,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=LOPER_PALETTE.faceSeam;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+40,bodyY-55);ctx.lineTo(x+35,bodyY-49);ctx.lineTo(x+42,bodyY-46);ctx.moveTo(x+65,bodyY-55);ctx.lineTo(x+68,bodyY-50);ctx.lineTo(x+62,bodyY-46);ctx.stroke();
 // RtCW-like feral grimace: the upper lip is pulled back, exposing a broad,
 // irregular row of worn teeth. The dark cavity and heavy lower jaw keep it
 // feral rather than a neat cartoon smile; every mark stays inside the face.
 ctx.fillStyle=LOPER_PALETTE.jaw;ctx.beginPath();ctx.moveTo(x+41,bodyY-48);ctx.lineTo(x+46,bodyY-43);ctx.quadraticCurveTo(x+55,bodyY-39,x+65,bodyY-45);ctx.lineTo(x+67,bodyY-50);ctx.lineTo(x+61,bodyY-54);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.mouth;ctx.beginPath();ctx.moveTo(x+40,bodyY-48);ctx.quadraticCurveTo(x+52,bodyY-53,x+66,bodyY-48);ctx.lineTo(x+64,bodyY-43);ctx.quadraticCurveTo(x+53,bodyY-40,x+43,bodyY-43);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.gum;ctx.beginPath();ctx.moveTo(x+42,bodyY-48);ctx.quadraticCurveTo(x+53,bodyY-51,x+65,bodyY-47);ctx.lineTo(x+64,bodyY-45);ctx.quadraticCurveTo(x+53,bodyY-48,x+43,bodyY-45);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.teeth;ctx.beginPath();
 ctx.moveTo(x+43,bodyY-47);ctx.lineTo(x+47,bodyY-48);ctx.lineTo(x+49,bodyY-44);ctx.lineTo(x+46,bodyY-43);ctx.closePath();
 ctx.moveTo(x+49,bodyY-48);ctx.lineTo(x+53,bodyY-49);ctx.lineTo(x+55,bodyY-44);ctx.lineTo(x+51,bodyY-44);ctx.closePath();
 ctx.moveTo(x+55,bodyY-48);ctx.lineTo(x+59,bodyY-48);ctx.lineTo(x+60,bodyY-44);ctx.lineTo(x+56,bodyY-44);ctx.closePath();
 ctx.moveTo(x+61,bodyY-47);ctx.lineTo(x+65,bodyY-46);ctx.lineTo(x+63,bodyY-42);ctx.lineTo(x+60,bodyY-43);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.teeth;ctx.beginPath();ctx.moveTo(x+47,bodyY-42);ctx.lineTo(x+50,bodyY-41);ctx.lineTo(x+51,bodyY-43);ctx.lineTo(x+48,bodyY-44);ctx.closePath();ctx.fill();
 ctx.strokeStyle=LOPER_PALETTE.faceSeam;ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(x+39,bodyY-48);ctx.lineTo(x+34,bodyY-44);ctx.moveTo(x+66,bodyY-48);ctx.lineTo(x+70,bodyY-44);ctx.moveTo(x+44,bodyY-39);ctx.quadraticCurveTo(x+54,bodyY-35,x+64,bodyY-40);ctx.moveTo(x+37,bodyY-67);ctx.lineTo(x+46,bodyY-69);ctx.moveTo(x+55,bodyY-68);ctx.lineTo(x+66,bodyY-65);ctx.moveTo(x+47,bodyY-72);ctx.lineTo(x+45,bodyY-68);ctx.moveTo(x+59,bodyY-72);ctx.lineTo(x+61,bodyY-68);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.fleshHighlight;ctx.lineWidth=.9;ctx.globalAlpha=.48;ctx.beginPath();ctx.moveTo(x+38,bodyY-54);ctx.lineTo(x+43,bodyY-51);ctx.moveTo(x+64,bodyY-54);ctx.lineTo(x+60,bodyY-51);ctx.moveTo(x+47,bodyY-72);ctx.lineTo(x+44,bodyY-68);ctx.moveTo(x+60,bodyY-71);ctx.lineTo(x+63,bodyY-67);ctx.stroke();ctx.globalAlpha=1;
 // Corroded shoulder plates sit inside the original body/arm envelope.
 ctx.fillStyle=LOPER_PALETTE.armor;ctx.beginPath();ctx.moveTo(x+14,bodyY-34);ctx.lineTo(x+20,bodyY-42);ctx.lineTo(x+34,bodyY-38);ctx.lineTo(x+36,bodyY-27);ctx.lineTo(x+22,bodyY-23);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.armorLight;ctx.beginPath();ctx.moveTo(x+16,bodyY-34);ctx.lineTo(x+22,bodyY-39);ctx.lineTo(x+31,bodyY-36);ctx.lineTo(x+32,bodyY-30);ctx.lineTo(x+21,bodyY-27);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.armor;ctx.beginPath();ctx.moveTo(x+62,bodyY-37);ctx.lineTo(x+70,bodyY-42);ctx.lineTo(x+76,bodyY-34);ctx.lineTo(x+73,bodyY-23);ctx.lineTo(x+62,bodyY-25);ctx.closePath();ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.rivet;for(const [rx,ry] of [[21,bodyY-34],[29,bodyY-31],[68,bodyY-34],[72,bodyY-29]]){ctx.beginPath();ctx.arc(x+rx,ry,1.5,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle=LOPER_PALETTE.armorEdge;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+22,bodyY-37);ctx.lineTo(x+29,bodyY-34);ctx.moveTo(x+66,bodyY-37);ctx.lineTo(x+71,bodyY-32);ctx.moveTo(x+19,bodyY-31);ctx.lineTo(x+26,bodyY-29);ctx.moveTo(x+64,bodyY-31);ctx.lineTo(x+70,bodyY-28);ctx.stroke();
 ctx.strokeStyle='#17242a';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+23,bodyY-35);ctx.lineTo(x+27,bodyY-32);ctx.moveTo(x+67,bodyY-35);ctx.lineTo(x+70,bodyY-31);ctx.stroke();
 // Long forearms retain the exact arm reach; add dark steel wrist cuffs and surface scoring.
 ctx.strokeStyle=LOPER_PALETTE.arm;ctx.lineWidth=13;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x+22,bodyY-29);ctx.lineTo(x+12+leftReach,bodyY-4);ctx.lineTo(x+19+leftReach,bodyY+18);ctx.moveTo(x+68,bodyY-28);ctx.lineTo(x+81-rightReach,bodyY-5);ctx.lineTo(x+74-rightReach,bodyY+17);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.armHighlight;ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(x+20,bodyY-27);ctx.lineTo(x+14+leftReach,bodyY-5);ctx.lineTo(x+20+leftReach,bodyY+12);ctx.moveTo(x+67,bodyY-26);ctx.lineTo(x+78-rightReach,bodyY-5);ctx.lineTo(x+73-rightReach,bodyY+11);ctx.stroke();
 for(const wristX of [x+14+leftReach,x+78-rightReach]){ctx.strokeStyle=LOPER_PALETTE.wrist;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(wristX-4,bodyY+4);ctx.lineTo(wristX+4,bodyY+9);ctx.stroke();ctx.fillStyle=LOPER_PALETTE.wristMetal;ctx.beginPath();ctx.arc(wristX,bodyY+7,2,0,Math.PI*2);ctx.fill();}
 for(const handX of [x+20+leftReach,x+74-rightReach]){ctx.fillStyle=LOPER_PALETTE.hand;ctx.beginPath();ctx.ellipse(handX,bodyY+17,10,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=LOPER_PALETTE.handHighlight;ctx.lineWidth=1.7;for(let f=0;f<3;f++){ctx.beginPath();ctx.moveTo(handX-5+f*5,bodyY+19);ctx.lineTo(handX-8+f*5,bodyY+27);ctx.stroke();}}
 // Keep the original lower Tesla plate's exact center, radii and silhouette; only its materials change.
 const discY=bodyY+10;ctx.fillStyle=LOPER_PALETTE.discShadow;ctx.beginPath();ctx.ellipse(x+47,discY+12,33,18,0,0,Math.PI);ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.discEdge;ctx.beginPath();ctx.ellipse(x+47,discY+10,31,16,0,Math.PI,Math.PI*2);ctx.fill();
 ctx.fillStyle=LOPER_PALETTE.discPanel;ctx.beginPath();ctx.ellipse(x+47,discY+10,24,10,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=LOPER_PALETTE.discRim;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x+47,discY+10,20,7,0,0,Math.PI*2);ctx.stroke();
 ctx.strokeStyle=LOPER_PALETTE.coil;ctx.lineWidth=1.6;for(let coil=0;coil<4;coil++){const cx=x+32+coil*10;ctx.beginPath();ctx.ellipse(cx,discY+10,3,5,0,0,Math.PI*2);ctx.stroke();}
 ctx.strokeStyle='#bdd0cc';ctx.lineWidth=.8;ctx.globalAlpha=.52;ctx.beginPath();ctx.ellipse(x+47,discY+10,14,4,0,0,Math.PI*2);ctx.moveTo(x+36,discY+10);ctx.lineTo(x+40,discY+6);ctx.moveTo(x+54,discY+14);ctx.lineTo(x+59,discY+10);ctx.stroke();ctx.globalAlpha=1;
 ctx.fillStyle=LOPER_PALETTE.electric;ctx.globalAlpha=.5+.42*pulse+((e.charging ? .22 : 0));ctx.beginPath();ctx.arc(x+47,discY+10,8+2*pulse+(e.charging?4:0),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.fillStyle=LOPER_PALETTE.fastener;for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.arc(x+47+Math.cos(a)*25,discY+10+Math.sin(a)*10,2.3,0,Math.PI*2);ctx.fill();}
 // Small wear marks on the face and armour add definition without expanding the silhouette.
 ctx.strokeStyle='#c0c0ac';ctx.lineWidth=.8;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(x+28,bodyY-25);ctx.lineTo(x+34,bodyY-22);ctx.moveTo(x+59,bodyY-25);ctx.lineTo(x+65,bodyY-28);ctx.stroke();ctx.globalAlpha=1;
 // Charge telegraph: stable, short Tesla filaments stay attached to the generator instead of spanning the full scene.
 if(e.charging){ctx.save();ctx.globalAlpha=.55+.35*pulse;ctx.strokeStyle='#b9f8ff';ctx.shadowColor='#69eaff';ctx.shadowBlur=8;ctx.lineWidth=1.6;for(let i=0;i<4;i++){const a=phase*2.4+i*Math.PI*.5;const sx=x+47+Math.cos(a)*12,sy=discY+10+Math.sin(a)*5;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+Math.cos(a+.55)*8,sy+Math.sin(a+.55)*7);ctx.lineTo(sx+Math.cos(a-.25)*13,sy+Math.sin(a-.25)*11);ctx.stroke();}ctx.restore();}
 ctx.restore();
}

import { getEnemyArchetype } from '../enemy-archetypes.js';
import { drawCombatKnife } from '../../combat/knife-renderer.js';
/** Dedicated canvas models for humanoids. */

export function drawShieldSoldierModel(e, scope = {}){
  const { drawDynamicGroundShadow, gameClock, ctx } = scope;

  drawDynamicGroundShadow(e);
 const x=e.x,y=e.y,w=e.w||82,center=x+w*.5,dir=Math.sign(e.lookDir||-1)||-1;
 const phase=e.runPhase||0,gait=Math.sin(phase*3.2)*(e.walkBlend??.5),bob=Math.sin(phase*1.8)*1.2;
 const step=gait*5,shieldKick=(e.shieldFlash||0)>0?Math.sin((e.shieldFlash||0)*58)*2:0;
 const facingScale=Math.max(-1,Math.min(1,e.shieldFacingVisual??dir));
 const recoil=Math.sin(gameClock*38)*3*(e.shieldShotPhase||0);
 const visualFacing=Math.abs(facingScale)<.06?(dir<0?-.06:.06):facingScale;
 const scale=e.shieldVisualScale??.8;
 ctx.save();ctx.translate(center,y);ctx.scale(scale,scale);ctx.translate(-center,-y);
 ctx.save();
 ctx.translate(center,0);ctx.scale(visualFacing,1);ctx.translate(-center,0);
 ctx.translate(0,bob);
 // Heavy boots and articulated greaves.
 ctx.fillStyle='#202725';ctx.beginPath();ctx.moveTo(x+14,y-53);ctx.lineTo(x+39,y-53);ctx.lineTo(x+37+step,y-11);ctx.lineTo(x+17+step,y-8);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+41,y-53);ctx.lineTo(x+66,y-54);ctx.lineTo(x+68-step,y-10);ctx.lineTo(x+48-step,y-8);ctx.closePath();ctx.fill();
 ctx.fillStyle='#111716';ctx.fillRect(x+12+step,y-12,27,9);ctx.fillRect(x+44-step,y-11,27,9);
 ctx.fillStyle='#59635c';ctx.fillRect(x+19+step*.5,y-34,15,7);ctx.fillRect(x+49-step*.5,y-35,14,7);
 ctx.strokeStyle='#8b9488';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+20+step*.5,y-33);ctx.lineTo(x+32+step*.5,y-33);ctx.moveTo(x+50-step*.5,y-34);ctx.lineTo(x+61-step*.5,y-34);ctx.stroke();
 // Thick field-grey coat, reinforced chest, padded shoulders and webbing.
 ctx.fillStyle='#3d4943';ctx.beginPath();ctx.moveTo(x+18,y-105);ctx.lineTo(x+8,y-90);ctx.lineTo(x+13,y-44);ctx.lineTo(x+68,y-44);ctx.lineTo(x+75,y-90);ctx.lineTo(x+58,y-106);ctx.closePath();ctx.fill();
 ctx.fillStyle='#68756a';ctx.beginPath();ctx.moveTo(x+23,y-99);ctx.lineTo(x+37,y-108);ctx.lineTo(x+57,y-99);ctx.lineTo(x+62,y-49);ctx.lineTo(x+20,y-49);ctx.closePath();ctx.fill();
 // Continuous armored pelvis overlaps both thigh tops, preventing a detached-leg silhouette.
 ctx.fillStyle='#303b36';ctx.beginPath();ctx.moveTo(x+15,y-61);ctx.lineTo(x+68,y-61);ctx.lineTo(x+72,y-44);ctx.lineTo(x+64,y-34);ctx.lineTo(x+21,y-35);ctx.lineTo(x+12,y-44);ctx.closePath();ctx.fill();ctx.fillStyle='#9b9a82';ctx.fillRect(x+27,y-54,31,5);ctx.fillStyle='#252f2d';ctx.fillRect(x+39,y-57,8,15);
 // Paired thigh plates bridge the trousers into the armored waist.
 ctx.fillStyle='#46524a';ctx.beginPath();ctx.moveTo(x+18,y-48);ctx.lineTo(x+37,y-47);ctx.lineTo(x+36+step*.4,y-35);ctx.lineTo(x+20+step*.4,y-34);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+44,y-48);ctx.lineTo(x+63,y-49);ctx.lineTo(x+62-step*.4,y-35);ctx.lineTo(x+46-step*.4,y-34);ctx.closePath();ctx.fill();
 ctx.fillStyle='#39453e';ctx.fillRect(x+26,y-95,31,31);ctx.strokeStyle='#a1a38b';ctx.lineWidth=1.5;ctx.strokeRect(x+26,y-95,31,31);
 for(let q=0;q<4;q++){ctx.fillStyle=q%2?'#899182':'#4e5a50';ctx.fillRect(x+29+q*7,y-90,5,22);}
 ctx.fillStyle='#222b28';ctx.fillRect(x+31,y-75,21,9);ctx.fillStyle='#b0a17b';ctx.fillRect(x+38,y-76,7,10);
 // Padded shoulder armour, straps and metal buckles.
 ctx.fillStyle='#505d54';ctx.beginPath();ctx.ellipse(x+15,y-92,12,15,-.25,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(x+68,y-92,12,15,.25,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#a6a78e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+19,y-101);ctx.lineTo(x+49,y-67);ctx.moveTo(x+58,y-102);ctx.lineTo(x+32,y-67);ctx.stroke();
 ctx.fillStyle='#b8a77c';ctx.fillRect(x+37,y-86,8,8);ctx.fillStyle='#242d2a';ctx.fillRect(x+39,y-84,4,4);
 // Neck, sealed respirator mask and low-profile steel helmet.
 ctx.fillStyle='#8b795f';ctx.fillRect(x+34,y-119,16,16);
 ctx.fillStyle='#4a5148';ctx.beginPath();ctx.moveTo(x+23,y-131);ctx.quadraticCurveTo(x+24,y-148,x+41,y-148);ctx.quadraticCurveTo(x+59,y-147,x+61,y-131);ctx.lineTo(x+57,y-111);ctx.quadraticCurveTo(x+42,y-103,x+27,y-113);ctx.closePath();ctx.fill();
 ctx.fillStyle='#9b9b84';ctx.fillRect(x+29,y-133,8,5);ctx.fillRect(x+45,y-133,8,5);ctx.fillStyle='#171f1e';ctx.fillRect(x+31,y-132,4,3);ctx.fillRect(x+47,y-132,4,3);
 ctx.fillStyle='#333d39';ctx.beginPath();ctx.moveTo(x+24,y-133);ctx.quadraticCurveTo(x+22,y-153,x+41,y-158);ctx.quadraticCurveTo(x+63,y-155,x+65,y-134);ctx.quadraticCurveTo(x+44,y-129,x+24,y-133);ctx.closePath();ctx.fill();
 ctx.fillStyle='#718078';ctx.beginPath();ctx.moveTo(x+28,y-138);ctx.quadraticCurveTo(x+30,y-151,x+43,y-153);ctx.quadraticCurveTo(x+57,y-151,x+61,y-138);ctx.quadraticCurveTo(x+43,y-135,x+28,y-138);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#a8aa96';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+28,y-138);ctx.quadraticCurveTo(x+43,y-143,x+61,y-138);ctx.stroke();
 // Breathing mask, round filter canisters and corrugated hose.
 ctx.fillStyle='#202a29';ctx.beginPath();ctx.roundRect(x+30,y-122,25,18,5);ctx.fill();ctx.fillStyle='#79847b';ctx.fillRect(x+33,y-119,18,4);
 ctx.fillStyle='#a4aaa0';ctx.beginPath();ctx.arc(x+35,y-112,4,0,Math.PI*2);ctx.arc(x+51,y-112,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#293331';ctx.beginPath();ctx.arc(x+35,y-112,2,0,Math.PI*2);ctx.arc(x+51,y-112,2,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#69736c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+29,y-116);ctx.quadraticCurveTo(x+17,y-108,x+24,y-91);ctx.stroke();
 // The shotgun is braced behind the shield; its barrel peeks beyond the shield rim.
 ctx.strokeStyle='#414b45';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+22,y-85);ctx.lineTo(x+39,y-72);ctx.moveTo(x+54,y-88);ctx.lineTo(x+70,y-74);ctx.stroke();
 ctx.fillStyle='#2a2821';ctx.fillRect(x+15,y-81,22,8);ctx.fillStyle='#755b3d';ctx.fillRect(x+28,y-86,21,9);ctx.fillStyle='#1b2222';ctx.fillRect(x+43,y-89,38,8);ctx.fillStyle='#737d75';ctx.fillRect(x+51,y-91,23,2);ctx.fillStyle='#111817';ctx.fillRect(x+77,y-88,25,4);ctx.fillRect(x+99-recoil,y-90,7,8);ctx.fillStyle='#a1a89b';ctx.fillRect(x+94-recoil,y-91,6,2);
 ctx.fillStyle='#242c29';ctx.fillRect(x+48,y-80,9,13);ctx.strokeStyle='#9da294';ctx.lineWidth=1;ctx.strokeRect(x+48,y-80,9,13);
 ctx.strokeStyle='#8b9388';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+35,y-70);ctx.lineTo(x+47,y-79);ctx.moveTo(x+60,y-70);ctx.lineTo(x+67,y-79);ctx.stroke();
 // The slab shield is the dominant silhouette. It has a raised rim, layered plates,
 // a reinforced spine, rivets and visible wear rather than a flat rectangle.
 ctx.save();ctx.translate(x+59,y-66);ctx.rotate(shieldKick*.012);
 ctx.fillStyle='#17211f';ctx.beginPath();ctx.moveTo(-9,-48);ctx.lineTo(2,-57);ctx.lineTo(35,-52);ctx.lineTo(43,-40);ctx.lineTo(40,39);ctx.lineTo(29,52);ctx.lineTo(-4,47);ctx.lineTo(-12,34);ctx.closePath();ctx.fill();
 ctx.fillStyle='#647168';ctx.beginPath();ctx.moveTo(-6,-47);ctx.lineTo(3,-52);ctx.lineTo(31,-48);ctx.lineTo(37,-38);ctx.lineTo(34,35);ctx.lineTo(27,45);ctx.lineTo(0,41);ctx.lineTo(-7,31);ctx.closePath();ctx.fill();
 ctx.fillStyle='#3b4943';ctx.beginPath();ctx.moveTo(-1,-42);ctx.lineTo(5,-46);ctx.lineTo(27,-42);ctx.lineTo(31,-34);ctx.lineTo(28,31);ctx.lineTo(23,38);ctx.lineTo(3,35);ctx.lineTo(-2,27);ctx.closePath();ctx.fill();
 ctx.fillStyle='#7f8a7d';ctx.fillRect(4,-42,3,72);ctx.fillStyle='#2a3531';ctx.fillRect(19,-41,3,70);
 ctx.strokeStyle='#a6ad9d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,-40);ctx.lineTo(31,-35);ctx.moveTo(-6,29);ctx.lineTo(28,34);ctx.stroke();
 ctx.fillStyle='#b2b6a3';for(const ry of [-36,-7,22,37]){ctx.beginPath();ctx.arc(0,ry,2.2,0,Math.PI*2);ctx.arc(29,ry-1,2,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle='#c2b99a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(7,-25);ctx.lineTo(17,-18);ctx.lineTo(11,-5);ctx.moveTo(23,5);ctx.lineTo(13,17);ctx.moveTo(4,26);ctx.lineTo(11,30);ctx.stroke();
 if((e.shieldFlash||0)>0){ctx.globalAlpha=Math.min(.85,(e.shieldFlash||0)*3.2);ctx.fillStyle='#fff3bd';ctx.shadowColor='#ffd579';ctx.shadowBlur=22;ctx.beginPath();ctx.ellipse(15,-4,21,37,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 ctx.restore();
 // Small heel/ankle plates and a grounded shadow anchor.
 ctx.fillStyle='#131a19';ctx.fillRect(x+13+step,y-7,17,4);
 ctx.fillRect(x+48-step,y-7,18,4);
 ctx.restore();
 ctx.restore();
}

export function drawWehrmachtWeaponModel(type,x,y,scope = {}){
  const { ctx } = scope;

 // The weapon profile mirrors the soldier's programmed attack: bolt-action
 // rifle for infantry, MP40 burst SMG for assault troops, scoped G43 for scouts.
 ctx.save();
 if(type===0){
  // Kar98k-style bolt-action rifle: long walnut stock, receiver and barrel.
  ctx.fillStyle='#493626';ctx.beginPath();ctx.moveTo(x+7,y-72);ctx.lineTo(x+17,y-79);ctx.lineTo(x+55,y-78);ctx.lineTo(x+67,y-75);ctx.lineTo(x+65,y-68);ctx.lineTo(x+35,y-67);ctx.lineTo(x+23,y-63);ctx.lineTo(x+13,y-65);ctx.closePath();ctx.fill();
  ctx.fillStyle='#79583b';ctx.fillRect(x+17,y-77,27,7);ctx.fillStyle='#262d30';ctx.fillRect(x+41,y-80,26,8);ctx.fillStyle='#151c20';ctx.fillRect(x+63,y-78,30,3);ctx.fillRect(x+91,y-79,7,5);
  ctx.fillStyle='#a4a79a';ctx.fillRect(x+45,y-83,3,4);ctx.fillRect(x+88,y-83,3,4);ctx.fillStyle='#252a2b';ctx.fillRect(x+51,y-84,7,2);
  // Bolt handle and trigger guard distinguish the rifle's receiver.
  ctx.strokeStyle='#c0b394';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+48,y-76);ctx.lineTo(x+48,y-68);ctx.lineTo(x+54,y-66);ctx.moveTo(x+45,y-68);ctx.quadraticCurveTo(x+54,y-62,x+60,y-69);ctx.stroke();
  ctx.fillStyle='#61442e';ctx.fillRect(x+25,y-74,14,4);ctx.strokeStyle='#8e704d';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+18,y-73);ctx.lineTo(x+39,y-73);ctx.stroke();
  ctx.strokeStyle='#242a29';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+22,y-62);ctx.lineTo(x+34,y-72);ctx.moveTo(x+49,y-63);ctx.lineTo(x+47,y-70);ctx.stroke();
 }else if(type===1){
  // MP40-style compact submachine gun: folding stock, vented barrel and box magazine.
  ctx.fillStyle='#1c2528';ctx.beginPath();ctx.moveTo(x+9,y-75);ctx.lineTo(x+19,y-81);ctx.lineTo(x+53,y-79);ctx.lineTo(x+62,y-73);ctx.lineTo(x+57,y-68);ctx.lineTo(x+24,y-68);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3c4748';ctx.fillRect(x+25,y-81,27,12);ctx.fillStyle='#8c9690';ctx.fillRect(x+30,y-83,16,2);ctx.fillStyle='#141c20';ctx.fillRect(x+49,y-78,34,4);ctx.fillRect(x+82,y-80,9,7);
  ctx.fillStyle='#263238';ctx.fillRect(x+36,y-68,8,17);ctx.fillStyle='#7a8179';ctx.fillRect(x+37,y-66,6,2);ctx.fillRect(x+37,y-55,6,2);
  ctx.fillStyle='#222b2d';ctx.fillRect(x+15,y-75,10,5);ctx.strokeStyle='#959d91';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+12,y-72);ctx.lineTo(x+4,y-67);ctx.lineTo(x+12,y-64);ctx.moveTo(x+70,y-83);ctx.lineTo(x+70,y-76);ctx.stroke();
  ctx.fillStyle='#aeb2a3';ctx.fillRect(x+85,y-82,3,4);ctx.strokeStyle='#272f30';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+31,y-52);ctx.lineTo(x+38,y-65);ctx.moveTo(x+47,y-63);ctx.lineTo(x+51,y-56);ctx.stroke();
 }else{
  // G43-style designated marksman rifle: long barrel, magnified optic and cheek rest.
  ctx.fillStyle='#4b3828';ctx.beginPath();ctx.moveTo(x+6,y-73);ctx.lineTo(x+19,y-80);ctx.lineTo(x+54,y-79);ctx.lineTo(x+68,y-75);ctx.lineTo(x+65,y-67);ctx.lineTo(x+27,y-66);ctx.lineTo(x+17,y-63);ctx.closePath();ctx.fill();
  ctx.fillStyle='#232b2e';ctx.fillRect(x+40,y-82,24,10);ctx.fillStyle='#64716f';ctx.fillRect(x+45,y-84,17,2);ctx.fillStyle='#141c20';ctx.fillRect(x+62,y-79,33,3);ctx.fillRect(x+93,y-81,8,6);
  // Scope body, front bell, rear ocular and reflective lens.
  ctx.fillStyle='#141b1f';ctx.fillRect(x+40,y-91,27,7);ctx.fillRect(x+37,y-93,6,11);ctx.fillRect(x+64,y-94,7,12);ctx.fillStyle='#586b70';ctx.fillRect(x+44,y-89,20,3);ctx.fillStyle='#9de1e5';ctx.fillRect(x+65,y-91,3,5);ctx.fillStyle='#b6bca5';ctx.fillRect(x+50,y-95,7,3);
  ctx.fillStyle='#2e3737';ctx.fillRect(x+48,y-68,7,9);ctx.fillStyle='#68736c';ctx.fillRect(x+49,y-66,5,2);ctx.strokeStyle='#a8b29c';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+20,y-61);ctx.lineTo(x+33,y-71);ctx.moveTo(x+51,y-63);ctx.lineTo(x+53,y-70);ctx.moveTo(x+38,y-83);ctx.lineTo(x+69,y-83);ctx.stroke();
  // Folded bi-pod and sling make the long precision profile clear.
  ctx.strokeStyle='#363e3f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+76,y-76);ctx.lineTo(x+78,y-63);ctx.lineTo(x+73,y-60);ctx.moveTo(x+82,y-76);ctx.lineTo(x+85,y-63);ctx.stroke();
 }
 // Hands remain visibly wrapped around the pistol grip and fore-end.
 ctx.strokeStyle='#d0aa8d';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+22,y-62);ctx.lineTo(x+32,y-73);ctx.moveTo(x+48,y-65);ctx.lineTo(x+48,y-72);ctx.stroke();
 ctx.strokeStyle='#242a2a';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+25,y-59);ctx.quadraticCurveTo(x+42,y-90,x+67,y-83);ctx.stroke();
 ctx.restore();
}

export function drawSoldierModel(e, scope = {}){
  const { ctx, drawSoldierCore, drawAwarenessIndicator } = scope;

 const depth=Math.max(0,Number(e?.flankDepthOffset)||0);
 ctx.save();if(depth)ctx.translate(0,depth);
 if((Number(e?.hit)||0)>0)ctx.filter='brightness(1.18) saturate(1.05)';
 try{drawSoldierCore(e);drawAwarenessIndicator(e);}finally{ctx.restore();}
}

export function drawSoldierCoreModel(e, scope = {}){
  const { drawSniffer, drawAttackIndicator, drawStunBadge, drawShieldSoldier, drawUberMutant, drawGeist, drawScribe, drawWarDog, drawLooper, enemyTypes, drawMutant, drawMachine, drawDynamicGroundShadow, ctx, drawWehrmachtWeapon } = scope;

 const archetype=getEnemyArchetype(e.type);
 if(archetype.subtype==='sniffer'){drawSniffer(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.subtype==='scribe'){drawScribe(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.subtype==='shield-bearer'){drawShieldSoldier(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.family==='boss'){drawUberMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.family==='supernatural'){drawGeist(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.family==='beast'){drawWarDog(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.subtype==='looper'){drawLooper(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const t=enemyTypes[e.type],x=e.x,y=e.y;
 if(archetype.family==='mutant'){drawMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(archetype.family==='turret'){drawMachine(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const ss=archetype.unique===true,scout=archetype.subtype==='wehrmacht-scout',assault=archetype.subtype==='wehrmacht-assault';
 drawDynamicGroundShadow(e);
 const gait=(e.walkBlend??1),variant=Number.isFinite(e.poseVariant)?e.poseVariant:0;
 const classicSway=Math.sin((e.runPhase||0)*1.7)*1.8*gait;
 const idleSway=ss&&gait<=.08?Math.sin((e.runPhase||0)*1.35+variant*1.7)*(.55+variant*.28):classicSway;
 const step=ss?Math.sin((e.runPhase||0)*3.2+variant*.55)*6*gait:Math.sin((e.runPhase||0)*3.2)*6*gait;
 const combatLean=ss&&(e.aim||0)>0.18?(variant===1?-1.6:variant===2?1.1:.5):0;
 const skin=ss?'#c9a18b':'#d0aa8d',coat=ss?'#171c20':scout?'#77745c':assault?'#485849':'#56645e',dark=ss?'#0c1115':'#303a37',pants=ss?'#252a2d':'#4a5149';
 const facingDir=Math.sign(e.guardLookDir ?? (e.facingPlayer ? -1 : 1))||1;
 ctx.save();ctx.translate(x+(e.w||76)*.5,0);ctx.scale(facingDir,1);ctx.translate(-(x+(e.w||76)*.5),0);
 ctx.translate(x,y);ctx.scale(ss?.8316:.74844,.6666);ctx.translate(-x,-y);
 if(e.seatedMG42){ctx.translate(x,y);ctx.scale(1,.74);ctx.translate(-x,-y);}
 ctx.translate(combatLean,idleSway);
 // Boots, trousers and articulated knees.
 ctx.fillStyle=pants;ctx.beginPath();ctx.moveTo(x+14,y-47);ctx.lineTo(x+34,y-45);ctx.lineTo(x+32+step,y-9);ctx.lineTo(x+19+step,y-7);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+37,y-45);ctx.lineTo(x+53,y-47);ctx.lineTo(x+57-step,y-8);ctx.lineTo(x+43-step,y-7);ctx.closePath();ctx.fill();
 ctx.fillStyle='#171d20';ctx.fillRect(x+14+step,y-10,20,8);ctx.fillRect(x+41-step,y-10,20,8);
 ctx.fillStyle=ss?'#34393b':'#62685d';ctx.fillRect(x+18,y-37,13,5);ctx.fillRect(x+42,y-37,12,5);
 // Broad hip bridge overlaps both trouser roots during the full stride cycle.
 ctx.fillStyle=ss?'#20262a':'#3b443e';ctx.beginPath();ctx.moveTo(x+10,y-54);ctx.lineTo(x+63,y-54);ctx.lineTo(x+65,y-42);ctx.lineTo(x+56,y-36);ctx.lineTo(x+19,y-36);ctx.lineTo(x+8,y-44);ctx.closePath();ctx.fill();
 // Continuous waist overlap bridges both trouser tops; it is deliberately wider
 // and lower than the jacket hem so gait offsets cannot expose a floating seam.
 ctx.fillStyle=ss?'#141b20':'#404a40';ctx.beginPath();ctx.moveTo(x+15,y-50);ctx.lineTo(x+59,y-50);ctx.lineTo(x+61,y-39);ctx.lineTo(x+53,y-34);ctx.lineTo(x+21,y-34);ctx.lineTo(x+13,y-40);ctx.closePath();ctx.fill();
 ctx.strokeStyle=ss?'#555b5e':'#7b806e';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+18,y-48);ctx.lineTo(x+57,y-48);ctx.stroke();
 // Belt and torso: SS gets a black tailored tunic, Wehrmacht field-grey with webbing.
 ctx.fillStyle=coat;ctx.beginPath();ctx.moveTo(x+17,y-100);ctx.lineTo(x+10,y-83);ctx.lineTo(x+13,y-48);ctx.lineTo(x+58,y-48);ctx.lineTo(x+63,y-83);ctx.lineTo(x+52,y-100);ctx.closePath();ctx.fill();
 ctx.fillStyle=ss?'#080d11':'#35423d';ctx.fillRect(x+12,y-83,50,5);ctx.fillStyle=ss?'#9b9a8d':'#b3a77f';ctx.fillRect(x+34,y-84,8,7);
 // Jacket lapels, seams and pocket flaps.
 ctx.strokeStyle=ss?'#596065':'#9a9c8d';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+32,y-99);ctx.lineTo(x+27,y-82);ctx.lineTo(x+35,y-75);ctx.moveTo(x+42,y-99);ctx.lineTo(x+47,y-82);ctx.lineTo(x+39,y-75);ctx.stroke();
 ctx.fillStyle=ss?'#242b30':'#69736a';ctx.fillRect(x+17,y-76,12,11);ctx.fillRect(x+46,y-76,12,11);ctx.strokeStyle=ss?'#70777a':'#a9a895';ctx.strokeRect(x+17,y-76,12,11);ctx.strokeRect(x+46,y-76,12,11);
 if(ss){
  // Tailored black service tunic: restrained collar tabs, shoulder boards and
  // closure hardware add period detail without changing the existing silhouette.
  ctx.fillStyle='#090e12';ctx.beginPath();ctx.moveTo(x+25,y-99);ctx.lineTo(x+34,y-95);ctx.lineTo(x+31,y-88);ctx.lineTo(x+23,y-92);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+50,y-99);ctx.lineTo(x+41,y-95);ctx.lineTo(x+44,y-88);ctx.lineTo(x+52,y-92);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#858b87';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+24,y-94);ctx.lineTo(x+31,y-90);ctx.moveTo(x+51,y-94);ctx.lineTo(x+44,y-90);ctx.stroke();
  ctx.fillStyle='#b8b8a7';ctx.fillRect(x+26,y-94,3,1);ctx.fillRect(x+46,y-94,3,1);
  ctx.strokeStyle='#818982';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+15,y-97);ctx.lineTo(x+25,y-100);ctx.moveTo(x+49,y-100);ctx.lineTo(x+60,y-97);ctx.stroke();
  ctx.fillStyle='#a5a89a';ctx.fillRect(x+16,y-98,3,2);ctx.fillRect(x+57,y-98,3,2);
  ctx.strokeStyle='#727a78';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+38,y-81);ctx.lineTo(x+38,y-53);ctx.stroke();
  for(const by of [ -78,-70,-62,-54 ]){ctx.fillStyle='#b5ad91';ctx.beginPath();ctx.arc(x+38,y+by,1.25,0,Math.PI*2);ctx.fill();ctx.fillStyle='#30373a';ctx.beginPath();ctx.arc(x+38,y+by,0.5,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#8d948c';ctx.lineWidth=1.2;ctx.strokeRect(x+34,y-84,8,7);ctx.fillStyle='#6b7472';ctx.fillRect(x+36,y-82,4,3);
 }
 if(!ss){ctx.fillStyle='#343f3b';ctx.fillRect(x+4,y-91,10,34);ctx.fillRect(x+57,y-91,10,34);ctx.fillStyle='#8a8d7b';ctx.fillRect(x+5,y-89,8,4);ctx.fillRect(x+58,y-89,8,4);}
 // Faces deliberately differ by unit family. Regular Wehrmacht soldiers retain
 // their earlier restrained face; SS use a compact Wolf3D-like pixel face.
 if(!ss){
  // Original regular-soldier face restored: keep the previous eye/skin details.
  ctx.fillStyle=skin;ctx.fillRect(x+30,y-111,13,14);ctx.beginPath();ctx.moveTo(x+22,y-132);ctx.quadraticCurveTo(x+24,y-145,x+37,y-145);ctx.quadraticCurveTo(x+51,y-143,x+53,y-131);ctx.lineTo(x+49,y-112);ctx.quadraticCurveTo(x+37,y-103,x+25,y-113);ctx.closePath();ctx.fill();
  ctx.fillStyle='#9b6c55';ctx.fillRect(x+22,y-130,4,9);ctx.fillRect(x+50,y-130,4,9);
  ctx.fillStyle='#4b342d';ctx.fillRect(x+27,y-133,8,3);ctx.fillRect(x+40,y-133,8,3);ctx.fillStyle='#e4d2b7';ctx.fillRect(x+28,y-128,6,3);ctx.fillRect(x+41,y-128,6,3);ctx.fillStyle='#30302c';ctx.fillRect(x+30,y-128,3,3);ctx.fillRect(x+43,y-128,3,3);
  ctx.fillStyle='#9a705d';ctx.beginPath();ctx.moveTo(x+36,y-127);ctx.lineTo(x+33,y-119);ctx.lineTo(x+39,y-118);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#68483e';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+30,y-113);ctx.quadraticCurveTo(x+37,y-109,x+45,y-114);ctx.stroke();
  ctx.fillStyle='#735246';ctx.fillRect(x+29,y-114,5,2);ctx.fillRect(x+40,y-114,5,2);
 }else{
  // Clean-shaven, square-jawed service-soldier face with compact Wolf3D proportions.
  ctx.fillStyle='#c9a18b';ctx.fillRect(x+30,y-112,14,15);
  ctx.beginPath();ctx.moveTo(x+24,y-132);ctx.lineTo(x+26,y-141);ctx.lineTo(x+33,y-145);ctx.lineTo(x+44,y-145);ctx.lineTo(x+51,y-140);ctx.lineTo(x+52,y-130);ctx.lineTo(x+48,y-114);ctx.lineTo(x+43,y-108);ctx.lineTo(x+31,y-108);ctx.lineTo(x+26,y-115);ctx.closePath();ctx.fill();
  ctx.fillStyle='#986a59';ctx.fillRect(x+24,y-130,3,8);ctx.fillRect(x+50,y-130,3,8);
  // Firm eyebrows and clear eyes sit below the raised cap visor.
  ctx.fillStyle='#352b29';ctx.fillRect(x+28,y-132,8,2);ctx.fillRect(x+42,y-132,8,2);
  ctx.fillStyle='#e4d6c5';ctx.fillRect(x+29,y-128,6,3);ctx.fillRect(x+42,y-128,6,3);
  ctx.fillStyle='#263039';ctx.fillRect(x+32,y-128,2,3);ctx.fillRect(x+44,y-128,2,3);
  ctx.fillStyle='#a87864';ctx.beginPath();ctx.moveTo(x+38,y-127);ctx.lineTo(x+35,y-118);ctx.lineTo(x+40,y-117);ctx.closePath();ctx.fill();
  ctx.fillStyle='#885c50';ctx.fillRect(x+33,y-113,11,2);
  ctx.fillStyle='#d5aa91';ctx.fillRect(x+35,y-109,7,1);
 }
 // Distinct headgear: Heer M40/M42 steel helmet; SS black service cap with visor and piping.
 if(ss){
  // Broad SS peaked service cap with crown, piping, visor and front badge.
  ctx.fillStyle='#080d11';ctx.beginPath();ctx.moveTo(x+17,y-140);ctx.quadraticCurveTo(x+19,y-154,x+37,y-158);ctx.quadraticCurveTo(x+57,y-156,x+59,y-140);ctx.lineTo(x+54,y-137);ctx.lineTo(x+22,y-137);ctx.closePath();ctx.fill();
  ctx.fillStyle='#252d32';ctx.beginPath();ctx.moveTo(x+20,y-143);ctx.quadraticCurveTo(x+38,y-150,x+56,y-143);ctx.lineTo(x+55,y-139);ctx.lineTo(x+21,y-139);ctx.closePath();ctx.fill();
  ctx.fillStyle='#080c10';ctx.beginPath();ctx.ellipse(x+38,y-138,23,3.2,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a5a092';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+22,y-143);ctx.quadraticCurveTo(x+38,y-149,x+55,y-143);ctx.stroke();
  ctx.fillStyle='#b9ad8c';ctx.fillRect(x+34,y-153,9,6);ctx.strokeStyle='#e0d4b8';ctx.lineWidth=.8;ctx.strokeRect(x+34,y-153,9,6);ctx.fillStyle='#292c2a';ctx.fillRect(x+37,y-152,4,4);ctx.fillStyle='#d5c9ad';ctx.fillRect(x+38,y-151,2,2);
 }else{
  ctx.fillStyle='#26312e';ctx.beginPath();ctx.moveTo(x+15,y-136);ctx.quadraticCurveTo(x+16,y-153,x+36,y-156);ctx.quadraticCurveTo(x+55,y-154,x+60,y-137);ctx.quadraticCurveTo(x+40,y-131,x+15,y-136);ctx.closePath();ctx.fill();
  ctx.fillStyle=scout?'#68694f':'#4d5c53';ctx.beginPath();ctx.moveTo(x+18,y-138);ctx.quadraticCurveTo(x+19,y-151,x+37,y-153);ctx.quadraticCurveTo(x+54,y-151,x+57,y-138);ctx.quadraticCurveTo(x+37,y-134,x+18,y-138);ctx.fill();
  ctx.strokeStyle='#9ca294';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+19,y-138);ctx.quadraticCurveTo(x+38,y-143,x+56,y-138);ctx.stroke();
  ctx.fillStyle='#9b9b87';ctx.fillRect(x+26,y-148,20,3);
 }
 // Arms and hands: gloves, cuffs, forearm folds, rifle and sling.
 const armPose=ss?(variant===1?2:variant===2?-2:0):0;
 ctx.strokeStyle=coat;ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();
 ctx.moveTo(x+17,y-94);ctx.lineTo(x+5+armPose,y-73);ctx.lineTo(x+18+armPose*.4,y-62);
 ctx.moveTo(x+55,y-94);ctx.lineTo(x+68-armPose,y-76);ctx.lineTo(x+48-armPose*.3,y-66);ctx.stroke();
 ctx.fillStyle=ss?'#171c20':'#4a554e';ctx.fillRect(x+2,y-78,9,6);ctx.fillRect(x+63,y-81,9,6);
 if(!ss){
  // Restore the original exposed hands for regular Wehrmacht units; their
  // appearance/pose stays at the pre-variation silhouette.
  ctx.fillStyle=skin;ctx.beginPath();ctx.arc(x+18,y-61,5,0,Math.PI*2);ctx.arc(x+48,y-65,5,0,Math.PI*2);ctx.fill();
  drawWehrmachtWeapon(e.type,x,y);
 }
 if(ss){
  const swing=e.knifeSwing||0;
  // SS ranged fighters carry the same MP40-style firearm as assault troops.
  // Keep the firearm in front of the torso and align both hands to its receiver
  // and fore-end; during a knife attack the same shared knife model replaces it.
  if(swing<=0 && (e.knifeWindup||0)<=0){
    drawWehrmachtWeapon(1,x+1,y+4);
    ctx.save();
    ctx.fillStyle='#9b6d59';ctx.strokeStyle='#513f36';ctx.lineWidth=1;
    ctx.beginPath();ctx.ellipse(x+27,y-70,4.8,3.5,-.18,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.ellipse(x+48,y-76,4.8,3.5,-.12,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#c7b9a1';ctx.lineWidth=.8;ctx.beginPath();
    ctx.moveTo(x+25,y-71);ctx.lineTo(x+29,y-70);ctx.moveTo(x+46,y-77);ctx.lineTo(x+50,y-76);ctx.stroke();
    ctx.restore();
  } else {
    drawCombatKnife(ctx,{x:x+44.5,y:y-69,angle:-.45-swing*1.65,compensateX:.8316,compensateY:.6666});
  }
 }
 if(e.type===8&&e.ssSignalPulse>0){ctx.save();ctx.globalAlpha=Math.min(1,e.ssSignalPulse*2);ctx.fillStyle='#e6c47a';ctx.font='bold 10px Consolas';ctx.textAlign='center';ctx.fillText(e.ssRole==='flanker'?'↗':'⌁',x+36,y-171);ctx.restore();}
 if(ss){
  // Cool, low-intensity edge accents keep the black tunic readable against
  // night scenery without changing the model's dimensions or uniform palette.
  ctx.save();ctx.globalAlpha=.34;ctx.strokeStyle='#87949a';ctx.lineWidth=1.25;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(x+17,y-99);ctx.lineTo(x+10,y-83);ctx.lineTo(x+13,y-49);
  ctx.moveTo(x+52,y-99);ctx.lineTo(x+63,y-83);ctx.lineTo(x+58,y-49);
  ctx.moveTo(x+18,y-99);ctx.lineTo(x+25,y-103);ctx.moveTo(x+49,y-103);ctx.lineTo(x+58,y-99);
  ctx.moveTo(x+17,y-46);ctx.lineTo(x+18+step,y-13);ctx.moveTo(x+53,y-46);ctx.lineTo(x+57-step,y-13);
  ctx.stroke();
  ctx.globalAlpha=.25;ctx.strokeStyle='#b5b8ad';ctx.lineWidth=.9;ctx.beginPath();
  ctx.moveTo(x+21,y-77);ctx.lineTo(x+21,y-68);ctx.moveTo(x+54,y-77);ctx.lineTo(x+54,y-68);
  ctx.moveTo(x+20,y-35);ctx.lineTo(x+30+step*.5,y-34);ctx.moveTo(x+45,y-34);ctx.lineTo(x+54-step*.5,y-35);
  ctx.stroke();ctx.restore();
 }
 ctx.restore();drawAttackIndicator(e);drawStunBadge(e);
}

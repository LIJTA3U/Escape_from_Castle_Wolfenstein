import { getPlayerRenderPose } from './player-controller.js';
import { BLAZKOWICZ_HAIR } from './player-visual-palette.js';
import { drawPlayerSpriteComposition } from './rendering/player-sprite-compositor.js';
import { drawCombatKnife } from '../combat/knife-renderer.js';
import { createPlayerSpriteAtlas, isBlazkowiczSpritePreviewEnabled,
  selectBlazkowiczSpriteFrame, selectBlazkowiczActionSpriteFrame,
  BLAZKOWICZ_WEAPON_READY_FRAME } from './player-sprite-atlas.js';
import { PLAYER_WEAPON_HAND_RIG } from '../weapons/weapon-sprite-atlas.js';

// Kessler's authored standing sprite is about 118 px tall (123 px frame with
// a 138/144 ground anchor). BJ's visible atlas silhouette is ~108 px; 1.15
// makes him ~124 px tall, approximately 5% taller than Kessler. The same
// transform scales the held weapon and hand rig proportionally.
export const BLAZKOWICZ_RENDER_SCALE = 1.15;
/**
 * Resolves the Canvas locomotion pose from the actual horizontal speed.
 * A stationary actor always returns both boots to the shared floor baseline;
 * phase may remain frozen after releasing movement without freezing a lifted foot.
 */
export function resolveCanvasGaitPose(walkPhase = 0, horizontalSpeed = 0) {
 const strength = Math.max(0, Math.min(1, Math.abs(Number(horizontalSpeed) || 0) / 13.2));
 const phase = (Number(walkPhase) || 0) * 1.25;
 const swing = Math.sin(phase) * 9 * strength;
 const leftLift = Math.max(0, Math.cos(phase)) * 4 * strength;
 const rightLift = Math.max(0, -Math.cos(phase)) * 4 * strength;
 return Object.freeze({ strength, leftSwing: swing, rightSwing: swing === 0 ? 0 : -swing,
  leftLift, rightLift, torsoBob: Math.abs(Math.sin(phase * 2)) * 1.4 * strength });
}

/** Smooth Canvas corpse collapse; the sprite atlas owns its own authored death frames. */
export function resolveCanvasDeathPose(elapsed = 0) {
 const t = Math.max(0, Math.min(1, ((Number(elapsed) || 0) - .08) / .92));
 const progress = t * t * (3 - 2 * t);
 return Object.freeze({ progress, rotation: progress === 0 ? 0 : -1.28 * progress, offsetY: 8 * progress,
  settled: progress >= 1 });
}

/** Canvas-only renderer. It reads the live game view and owns no gameplay state. */
export function createPlayerRenderer({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null, weaponRenderer }) {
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
  let deathSequence;
  let backgroundCanvas = null;
  const drawHeldWeapon = (...args) => weaponRenderer.drawHeldWeapon(...args);
  const playerSpriteAtlas = createPlayerSpriteAtlas({ documentRef });
  const spritePreviewSearch = globalThis.location?.search ?? document?.defaultView?.location?.search ?? '';
  let playerRenderMode = isBlazkowiczSpritePreviewEnabled(spritePreviewSearch) ? 'sprite' : 'canvas';
  let spriteStatusListener = () => {};
  playerSpriteAtlas.subscribe(status => {
    // The selected renderer is stable: loading/failure must not silently swap
    // the player into the procedural Canvas model. Canvas remains explicit.
    spriteStatusListener(status);
  });
  if (playerRenderMode === 'sprite') {
    globalThis.console?.info?.('[Blazkowicz sprites] Экспериментальный рендерер включён. Ожидание локального PNG-атласа…');
  }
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
    deathSequence = game.deathSequence;
  };

function drawPunchArm(x,y,t){
 // One continuous shoulder-elbow-fist chain; the idle weapon hand is hidden during the punch.
 const shoulder={x:x+39,y:y-57},elbow={x:x+43+16*t,y:y-43-7*Math.sin(t*Math.PI)},fist={x:x+52+29*t,y:y-39-19*Math.sin(t*Math.PI)};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#58664d';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(fist.x,fist.y);ctx.stroke();
 ctx.strokeStyle='#7a8968';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y+1);ctx.lineTo(elbow.x-1,elbow.y-1);ctx.lineTo(fist.x-1,fist.y-1);ctx.stroke();
 ctx.fillStyle='#292a25';ctx.beginPath();ctx.arc(fist.x,fist.y,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#c0a17d';ctx.fillRect(fist.x-3,fist.y-3,6,5);
 const alpha=Math.sin(t*Math.PI);ctx.globalAlpha=alpha*.7;ctx.strokeStyle='#e8d3a2';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(fist.x+4,fist.y+1,17,-.7,.45);ctx.stroke();ctx.restore();
}

function drawStoneThrowArm(x,y,t){
 // The stone is visibly thrown by a shoulder-to-elbow motion, not emitted like a gunshot.
 const phase=Math.max(0,Math.min(1,t));
 const windup=phase<.42?phase/.42:1;
 const release=phase<.42?0:Math.min(1,(phase-.42)/.38);
 const follow=phase<.80?0:Math.min(1,(phase-.80)/.20);
 const shoulder={x:x+7,y:y-58};
 const elbow={x:x+1+release*16-follow*4,y:y-72-windup*8+release*22+follow*8};
 const hand={x:x-10+release*66+follow*5,y:y-86-windup*2+release*36+follow*13};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 ctx.strokeStyle='#39483a';ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(hand.x,hand.y);ctx.stroke();
 ctx.strokeStyle='#718064';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(shoulder.x-1,shoulder.y);ctx.lineTo(elbow.x-1,elbow.y-1);ctx.lineTo(hand.x-1,hand.y-1);ctx.stroke();
 // Cuff seam and exposed hand.
 ctx.strokeStyle='#29352c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(elbow.x-5,elbow.y+2);ctx.lineTo(elbow.x+5,elbow.y-2);ctx.stroke();
 ctx.fillStyle='#c89c78';ctx.beginPath();ctx.ellipse(hand.x,hand.y,6.8,5.3,-.25,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#e1b18d';ctx.fillRect(hand.x+1,hand.y-2,3.8,2);
 // Pebble remains in the palm through the wind-up and leaves on the forward snap.
 if(phase<.57){ctx.save();ctx.translate(hand.x+4,hand.y-6);ctx.rotate(-.35);ctx.fillStyle='#777568';ctx.beginPath();ctx.moveTo(-4,1);ctx.lineTo(-2,-3);ctx.lineTo(2,-4);ctx.lineTo(5,-1);ctx.lineTo(4,3);ctx.lineTo(-1,4);ctx.closePath();ctx.fill();ctx.strokeStyle='#b0a994';ctx.lineWidth=.8;ctx.stroke();ctx.restore();}
 if(release>0){ctx.globalAlpha=(1-release)*.7;ctx.strokeStyle='#e4d8ae';ctx.lineWidth=2;ctx.beginPath();ctx.arc(hand.x-6,hand.y-4,15,-1.7,-.45);ctx.stroke();}
 ctx.restore();
}


function drawKnifeBladeOverlay(x,y,progress,step=1,frame=null,handAnchor=null){
 const atlasFrame=Number(frame?.atlasFrame);
 // Prefer the same calibrated fist pivot as the firearm mount for every gait
 // frame. This prevents the knife from lagging behind the hand as the wrist
 // travels through the run/walk cycle.
 const hand=handAnchor || (atlasFrame===33?{x:x+53,y:y-73}:{x:x+52,y:y-72});
 const angle=atlasFrame===33?-.5:-1.22;
 // The source knife is a vertical hilt-down sprite; the origin is its actual
 // grip end. Slightly enlarge the blade to keep the steel edge legible at play scale.
 drawCombatKnife(ctx,{x:hand.x,y:hand.y,angle:angle+(step-1)*.08,scale:1.12,useSprite:playerRenderMode==='sprite'});
 const alpha=Math.sin(Math.max(0,Math.min(1,progress))*Math.PI)*.68;
 if(alpha>.01){ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle='#e7eee8';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(hand.x+17,hand.y-8);ctx.lineTo(hand.x+39,hand.y-11);ctx.stroke();ctx.restore();}
}

function drawKnifeArm(x,y,t,step=1){
 const progress=Math.max(0,Math.min(1,t));
 const wave=Math.sin(progress*Math.PI);
 const start={x:x+8,y:y-58};
 let hand;
 if(step===1) hand={x:x+19+32*progress,y:y-47-10*wave};
 else if(step===2) hand={x:x+17+29*progress,y:y-43+16*progress-14*wave};
 else hand={x:x+18+26*progress,y:y-42-24*progress-12*wave};
 const elbow={x:x+13+12*progress,y:y-42-5*wave};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 ctx.strokeStyle='#43533f';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(hand.x,hand.y);ctx.stroke();
 ctx.strokeStyle='#77876b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(start.x,start.y+1);ctx.lineTo(elbow.x-1,elbow.y-1);ctx.lineTo(hand.x-1,hand.y-1);ctx.stroke();
 ctx.fillStyle='#c19a75';ctx.beginPath();ctx.arc(hand.x,hand.y,6.8,0,Math.PI*2);ctx.fill();
 const knifeAngle=step===1?-.22+progress*.18:step===2?-.92+progress*1.35:-1.45+progress*.76;
 drawCombatKnife(ctx,{x:hand.x+4,y:hand.y-2,angle:knifeAngle});
 const alpha=Math.sin(progress*Math.PI)*.74;
 ctx.globalAlpha=alpha;ctx.strokeStyle='#d9e7df';ctx.lineWidth=2.1;ctx.beginPath();
 if(step===1)ctx.arc(hand.x+12,hand.y-5,24,-.78,.42);
 else if(step===2)ctx.arc(hand.x+4,hand.y+2,29,-1.1,.95);
 else ctx.arc(hand.x+1,hand.y+1,27,-2.05,-.16);
 ctx.stroke();ctx.restore();
}

function drawBJHair(cx,cy,scale=1){
 // Short sandy-brown crop, kept close to the head rather than a helmet-like shell.
 ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);
 ctx.fillStyle=BLAZKOWICZ_HAIR.base;ctx.beginPath();ctx.moveTo(-13,-3);ctx.lineTo(-14,-10);ctx.quadraticCurveTo(-11,-20,-2,-21);ctx.quadraticCurveTo(8,-23,14,-14);ctx.lineTo(13,-6);ctx.lineTo(9,-9);ctx.lineTo(3,-12);ctx.lineTo(-5,-10);ctx.lineTo(-10,-5);ctx.closePath();ctx.fill();
 ctx.fillStyle=BLAZKOWICZ_HAIR.mid;ctx.beginPath();ctx.moveTo(-11,-14);ctx.quadraticCurveTo(-5,-23,4,-20);ctx.quadraticCurveTo(11,-19,13,-12);ctx.lineTo(8,-13);ctx.quadraticCurveTo(1,-16,-6,-12);ctx.closePath();ctx.fill();
 ctx.fillStyle=BLAZKOWICZ_HAIR.highlight;ctx.beginPath();ctx.moveTo(-6,-18);ctx.quadraticCurveTo(1,-21,8,-17);ctx.lineTo(4,-15);ctx.quadraticCurveTo(-2,-16,-6,-13);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#c0a475';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-5,-18);ctx.quadraticCurveTo(1,-20,7,-17);ctx.stroke();
 ctx.restore();
}

function drawBlazkowiczFace(cx,cy,scale=1){
 // Human, Old Blood-inspired B.J.: broad square jaw, close-cropped fair hair,
 // blue eyes, weathered skin and restrained stubble; no robotic/armoured facial parts.
 ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);
 ctx.fillStyle='#805b48';ctx.beginPath();ctx.moveTo(-10,-10);ctx.lineTo(-8,-14);ctx.lineTo(7,-14);ctx.lineTo(11,-8);ctx.lineTo(10,6);ctx.lineTo(6,13);ctx.lineTo(-6,13);ctx.lineTo(-10,6);ctx.closePath();ctx.fill();
 ctx.fillStyle='#c99170';ctx.beginPath();ctx.moveTo(-9,-9);ctx.quadraticCurveTo(-8,-13,-2,-13);ctx.lineTo(7,-11);ctx.lineTo(9,-5);ctx.lineTo(8,7);ctx.lineTo(4,12);ctx.lineTo(-5,12);ctx.lineTo(-9,6);ctx.closePath();ctx.fill();
 ctx.fillStyle='#dca987';ctx.beginPath();ctx.moveTo(-5,-10);ctx.lineTo(5,-10);ctx.lineTo(7,-4);ctx.lineTo(6,5);ctx.lineTo(1,10);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();
 // Compact temples without protruding ear detail; this keeps the Old Blood-like
 // close-cropped head shape readable at the game's small sprite scale.
 // Fine, natural eyebrows frame the eyes without the previous heavy brow ridge.
 ctx.strokeStyle='#594033';ctx.lineWidth=1.35;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-7,-5);ctx.lineTo(-2,-5.7);ctx.moveTo(2,-5.7);ctx.lineTo(7,-5);ctx.stroke();
 ctx.fillStyle='#e7d9c8';ctx.fillRect(-6,-3,4,2.5);ctx.fillRect(2,-3,4,2.5);
 ctx.fillStyle='#5b87a4';ctx.fillRect(-4,-3,2,2.5);ctx.fillRect(3,-3,2,2.5);
 ctx.fillStyle='#1f2c35';ctx.fillRect(-3,-3,1.2,2.5);ctx.fillRect(4,-3,1.2,2.5);
 // Nose, firm mouth and chin shadow.
 ctx.fillStyle='#9d6c55';ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(1,2);ctx.lineTo(3,4);ctx.lineTo(0,5);ctx.lineTo(-2,4);ctx.closePath();ctx.fill();
 ctx.fillStyle='#71473d';ctx.fillRect(-3,7,6,1.2);ctx.fillStyle='#d69d7d';ctx.fillRect(-2,8,4,1);
 // Short beard shadow/stubble only; no scars or permanent marks.
 ctx.fillStyle='rgba(62,48,42,.47)';for(let i=0;i<15;i++){const sx=-6+(i%7)*1.8,sy=7+Math.floor(i/7)*1.6;ctx.fillRect(sx,sy,1,1);}
 ctx.restore();
}

function drawBlazkowiczClothDetails(x,y,crouched=false){
 // Small fabric details on the old field-uniform silhouette: stitching, collar,
 // canvas pouches and webbing. All accents remain cloth/leather, not robot plates.
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 if(crouched){
  ctx.strokeStyle='#9a9b79';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+10,y-36);ctx.lineTo(x+19,y-31);ctx.lineTo(x+35,y-34);ctx.stroke();
  ctx.fillStyle='#354437';ctx.fillRect(x+12,y-39,7,6);ctx.fillRect(x+29,y-39,8,6);
  ctx.fillStyle='#9a8865';ctx.fillRect(x+14,y-38,4,1);ctx.fillRect(x+31,y-38,4,1);
  ctx.strokeStyle='#27372d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+20,y-45);ctx.lineTo(x+25,y-39);ctx.lineTo(x+30,y-45);ctx.stroke();
  ctx.fillStyle='#c6ab7b';ctx.fillRect(x+24,y-37,4,4);
 }else{
  // Cloth collar and center seam.
  ctx.fillStyle='#26362f';ctx.beginPath();ctx.moveTo(x+19,y-66);ctx.lineTo(x+26,y-59);ctx.lineTo(x+33,y-66);ctx.lineTo(x+30,y-55);ctx.lineTo(x+23,y-55);ctx.closePath();ctx.fill();
  ctx.fillStyle='#899078';ctx.beginPath();ctx.moveTo(x+21,y-64);ctx.lineTo(x+26,y-59);ctx.lineTo(x+31,y-64);ctx.lineTo(x+28,y-57);ctx.lineTo(x+24,y-57);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#879073';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+26,y-56);ctx.lineTo(x+27,y-31);ctx.stroke();
  // Two soft canvas chest pockets, with flap and a single button each.
  ctx.fillStyle='#3d4b3b';ctx.fillRect(x+12,y-54,9,10);ctx.fillRect(x+31,y-54,8,10);
  ctx.fillStyle='#667256';ctx.fillRect(x+12,y-54,9,3);ctx.fillRect(x+31,y-54,8,3);
  ctx.strokeStyle='#9a9b7a';ctx.lineWidth=.8;ctx.strokeRect(x+12.5,y-53.5,8,9);ctx.strokeRect(x+31.5,y-53.5,7,9);
  ctx.fillStyle='#c0a678';ctx.fillRect(x+16,y-49,1.5,1.5);ctx.fillRect(x+34,y-49,1.5,1.5);
  // Narrow leather strap crossing the torso and a modest belt buckle.
  ctx.strokeStyle='#262e29';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(x+12,y-64);ctx.lineTo(x+35,y-33);ctx.stroke();
  ctx.strokeStyle='#95815b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+12,y-64);ctx.lineTo(x+35,y-33);ctx.stroke();
  ctx.fillStyle='#252e2b';ctx.fillRect(x+20,y-30,15,4);ctx.fillStyle='#b4a078';ctx.fillRect(x+25,y-31,5,5);ctx.fillStyle='#4b4d40';ctx.fillRect(x+26,y-30,3,3);
  // Stitching and elbow folds on the sleeves.
  ctx.strokeStyle='#879076';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x+9,y-56);ctx.lineTo(x+15,y-52);ctx.moveTo(x+39,y-55);ctx.lineTo(x+35,y-51);ctx.moveTo(x+8,y-42);ctx.lineTo(x+15,y-40);ctx.stroke();
 }
 ctx.restore();
}

function drawBackpack(x,y,crouched=false){
 // One compact field pack: a single centered body with one flap and one
 // lower pocket. Avoid side pouches/second silhouettes that read as a second backpack.
 const top=crouched?y-36:y-65;
 const left=x+11;
 const width=crouched?16:20;
 const height=crouched?20:29;
 ctx.save();ctx.lineJoin='round';
 ctx.fillStyle='#202c25';ctx.beginPath();ctx.roundRect(left,top+3,width,height,3);ctx.fill();
 ctx.fillStyle='#56654b';ctx.beginPath();ctx.roundRect(left+2,top+5,width-4,height-7,2.5);ctx.fill();
 ctx.fillStyle='#71785c';ctx.fillRect(left+4,top+7,width-8,2.5);
 ctx.fillStyle='#3d4a3a';ctx.fillRect(left+4,top+11,width-8,height-14);
 ctx.strokeStyle='#9c865d';ctx.lineWidth=1;ctx.strokeRect(left+4.5,top+11.5,width-9,height-15);
 // Sewn centre panel, reinforced side gussets and compression webbing add
 // field-pack detail without creating any second pouch or enlarging its silhouette.
 ctx.fillStyle='#2d392e';ctx.fillRect(left+2,top+8,2,height-10);ctx.fillRect(left+width-4,top+8,2,height-10);
 ctx.strokeStyle='#89906c';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(left+width*.5,top+8);ctx.lineTo(left+width*.5,top+height-11);ctx.moveTo(left+3,top+13);ctx.lineTo(left+width-3,top+13);ctx.stroke();
 ctx.fillStyle='#8c805b';ctx.fillRect(left+width*.5-1,top+13,2,height-25);
 ctx.strokeStyle='#c0a475';ctx.lineWidth=.55;ctx.setLineDash?.([1.2,1.8]);ctx.beginPath();ctx.moveTo(left+3,top+9);ctx.lineTo(left+3,top+height-4);ctx.moveTo(left+width-3,top+9);ctx.lineTo(left+width-3,top+height-4);ctx.stroke();ctx.setLineDash?.([]);
 // Single top flap/blanket roll; stitched edges and one centre buckle make it
 // read as part of this same canvas-backed pack, not a separate attached bag.
 ctx.fillStyle='#6e6c52';ctx.beginPath();ctx.roundRect(left+1,top,width-2,6,2.5);ctx.fill();
 ctx.strokeStyle='#aa9367';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(left+4,top+1);ctx.lineTo(left+4,top+5);ctx.moveTo(left+width-4,top+1);ctx.lineTo(left+width-4,top+5);ctx.stroke();
 ctx.fillStyle='#29352e';ctx.fillRect(left+width*.5-2,top+3,4,3);ctx.fillStyle='#b49a67';ctx.fillRect(left+width*.5-1,top+3.5,2,2);
 // One centred lower document pocket with a fold, seam and button.
 ctx.fillStyle='#46553f';ctx.beginPath();ctx.roundRect(left+5,top+height-10,width-10,7,1.5);ctx.fill();
 ctx.strokeStyle='#a38b62';ctx.lineWidth=.8;ctx.strokeRect(left+5.5,top+height-9.5,width-11,6);
 ctx.fillStyle='#788063';ctx.fillRect(left+6,top+height-10,width-12,2);
 ctx.fillStyle='#c0a16c';ctx.fillRect(left+width*.5-.8,top+height-7,1.6,1.6);
 // Reinforced base seam and two webbing retainers are all clipped to the pack body.
 ctx.strokeStyle='#1f2c25';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(left+3,top+height-3);ctx.lineTo(left+width-3,top+height-3);ctx.stroke();
 ctx.fillStyle='#b49a67';ctx.fillRect(left+3,top+height-5,2,2);ctx.fillRect(left+width-5,top+height-5,2,2);
 // Two narrow shoulder straps connect the pack to the shoulders; they stay
 // behind the torso and never form a second pack silhouette.
 ctx.strokeStyle='#29352e';ctx.lineWidth=2.1;ctx.beginPath();
 ctx.moveTo(left+3,top+6);ctx.lineTo(x+16,y-58);
 ctx.moveTo(left+width-3,top+6);ctx.lineTo(x+31,y-58);
 ctx.stroke();
 ctx.strokeStyle='#ad9568';ctx.lineWidth=.65;ctx.beginPath();
 ctx.moveTo(left+4,top+7);ctx.lineTo(x+16,y-58);
 ctx.moveTo(left+width-4,top+7);ctx.lineTo(x+31,y-58);
 ctx.stroke();
 ctx.restore();
}

function drawGripGloves(x,y,crouched=false){
 const offsetY=crouched?12:0;
 ctx.save();ctx.fillStyle='#33362e';ctx.strokeStyle='#1f2925';ctx.lineWidth=1;
 // Trigger hand and forward support hand rest on the receiver/fore-end.
 for(const [gx,gy] of [[x+43,y-45+offsetY],[x+72,y-51+offsetY]]){
  ctx.beginPath();ctx.ellipse(gx,gy,5.2,3.8,-.18,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#687253';ctx.fillRect(gx-2,gy-3,4,2);ctx.fillStyle='#33362e';
  ctx.strokeStyle='#8c9275';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(gx-2,gy+1);ctx.lineTo(gx+2,gy+1);ctx.stroke();ctx.strokeStyle='#1f2925';ctx.lineWidth=1;
 }
 ctx.restore();
}

function drawIdleGesture(x,y,crouched=false){
 const gesture=player.idleGesture;
 if(!gesture||!(player.idleGestureTimer>0))return;
 const duration=Math.max(.1,Number(player.idleGestureDuration)||1.15);
 const t=Math.max(0,Math.min(1,1-player.idleGestureTimer/duration));
 const wave=Math.sin(t*Math.PI);
 if(gesture==='adjustBelt'){
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#56664a';ctx.lineWidth=8;
  ctx.beginPath();ctx.moveTo(x+38,y-57+(crouched?20:0));ctx.lineTo(x+42,y-43+(crouched?14:0));
  ctx.lineTo(x+30+wave*5,y-31+(crouched?6:0));ctx.stroke();
  ctx.fillStyle='#c49a78';ctx.beginPath();ctx.ellipse(x+30+wave*5,y-31+(crouched?6:0),4.5,4,0,0,Math.PI*2);ctx.fill();ctx.restore();
 }else if(gesture==='regrip'){
  ctx.save();ctx.translate(wave*2,0);drawGripGloves(x,y,crouched);ctx.restore();
 }
}


function facingFromAim(aimAngle, fallback = 1) {
 const horizontal = Math.cos(Number(aimAngle) || 0);
 return Math.abs(horizontal) > .22 ? (horizontal < 0 ? -1 : 1) : (fallback === -1 ? -1 : 1);
}

function drawWeaponArms(x,y,crouched=false,facing=player.facing||1,aimAngle=getAimAngle()){
 // Original Canvas-only arm rig is intentionally preserved for the fallback renderer.
 // Support forearm reaches the fore-end instead of ending in mid-air.
 const pistol=weaponIndex===0;
 const angle=Math.atan2(Math.sin(aimAngle),facing*Math.cos(aimAngle));
 const offsetY=crouched?12:0,rig=PLAYER_WEAPON_HAND_RIG.canvasPistol;
 const scale=pistol?rig.armScale:1;
 const pivotX=x+(pistol?rig.armPivot.x:39),pivotY=y+(pistol?rig.armPivot.y:-50)+offsetY;
 const rotatePoint=(lx,ly)=>({x:pivotX+(lx*scale)*Math.cos(angle)-(ly*scale)*Math.sin(angle),y:pivotY+(lx*scale)*Math.sin(angle)+(ly*scale)*Math.cos(angle)});
 const supportWrist=rotatePoint(pistol?rig.supportWrist.x:30,pistol?rig.supportWrist.y:2);
 const triggerWrist=rotatePoint(pistol?rig.triggerWrist.x:1,pistol?rig.triggerWrist.y:6);
 const shoulder=crouched?{x:x+7,y:y-35}:{x:x+7,y:y-58};
 const elbow=crouched?{x:x+18,y:y-39}:{x:x+18,y:y-47};
 const triggerShoulder=crouched?{x:x+36,y:y-38}:{x:x+39,y:y-58};
 const triggerElbow=crouched?{x:x+40,y:y-35}:{x:x+42,y:y-52};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#56664a';ctx.lineWidth=crouched?9:10;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(supportWrist.x,supportWrist.y);ctx.stroke();
 ctx.strokeStyle='#7b8867';ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(shoulder.x-1,shoulder.y-1);ctx.lineTo(elbow.x-1,elbow.y-1);ctx.lineTo(supportWrist.x-1,supportWrist.y-1);ctx.stroke();
 ctx.strokeStyle='#56664a';ctx.lineWidth=crouched?8:9;ctx.beginPath();ctx.moveTo(triggerShoulder.x,triggerShoulder.y);ctx.lineTo(triggerElbow.x,triggerElbow.y);ctx.lineTo(triggerWrist.x,triggerWrist.y);ctx.stroke();
 ctx.strokeStyle='#7b8867';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(triggerElbow.x-1,triggerElbow.y-1);ctx.lineTo(triggerWrist.x-1,triggerWrist.y-1);ctx.stroke();ctx.restore();
}


function drawExperimentalSpritePlayer(x,y){
 // Canvas is a real procedural model, not an alias for the PNG atlas. Sprite
 // mode stays opt-in and requests weapon PNGs only after the user selects it.
 if(playerRenderMode!=='sprite')return false;
 weaponRenderer.loadWeaponSpriteAtlas?.();
 if(!playerSpriteAtlas.ready)return false;
 if (deathSequence?.explosive) return true;
 const meleeActive=player.meleeAnim>0;
 const aimAngle=getAimAngle();
 const explicitAim = !!(game.keys?.aimUp || game.keys?.aimDown || game.keys?.aimUpDiag || game.keys?.aimDownDiag || game.mouseAimActive);
 const actionFrame=selectBlazkowiczActionSpriteFrame({player,gameClock,aiming:explicitAim||!!player.peekState?.active,deathSequence});
 const selectedFrame=actionFrame||selectBlazkowiczSpriteFrame({player,worldSpeed,gameClock});
 const throwing=player.grenadeThrowAnim>0||player.stoneThrowAnim>0||player.throwAnim>0;
 const climbing=player.climbTargetY!=null;
 const weaponAtlasReady=weaponRenderer.getWeaponSpriteStatus?.()==='ready';
 const weaponCompatibleAction = actionFrame && ['jumpUp','jumpApex','jumpDown','landing','crouchJump','fire','reload','aim'].includes(actionFrame.animation);
 const bayonetAttack = meleeActive && player.meleeAnimKind === 'bayonet' && weaponIndex === 3 && player.hasMp43Bayonet;
 const showHeldWeapon=weaponAtlasReady&&!deathSequence&&(!meleeActive||bayonetAttack)&&!throwing&&!climbing&&!player.weaponThrown&&!player.cinematicUnarmed&&(!actionFrame||weaponCompatibleAction||bayonetAttack);
 // Stationary armed actors use the complete authored ready pose. The old
 // idle frame splice cut across the hips just like the moving gait splice.
 const frame=!actionFrame&&selectedFrame.animation==='idle'&&showHeldWeapon
   ? { ...BLAZKOWICZ_WEAPON_READY_FRAME, animation:'idle' } : selectedFrame;
 const facing=facingFromAim(aimAngle,player.facing||1);
 const dx=x-43;
 const spriteTop=y-(frame.groundAnchorY??frame.sh);
 ctx.save();
 // Scale the full character and weapon together; the shared ground-baseline transform preserves boot alignment.
 ctx.translate(x, y); ctx.scale(BLAZKOWICZ_RENDER_SCALE, BLAZKOWICZ_RENDER_SCALE); ctx.translate(-x, -y);
 ctx.imageSmoothingEnabled=false;
 if(player.invuln>0&&Math.floor(performance.now()/90)%2)ctx.globalAlpha=.45;
 ctx.translate(x+21,y);ctx.scale(facing,1);ctx.translate(-(x+21),-y);
 if(player.peekState?.active&&!deathSequence){ctx.translate(x+21,y-26);ctx.rotate(-player.peekState.side*.14);ctx.translate(-(x+21),-(y-26));}

 const fullBodyLocomotion = ['walk','run','jumpUp','jumpApex','jumpDown','landing','crouchJump','crouch','crouchWalk'].includes(frame.animation);
 const motionRig = fullBodyLocomotion ? Object.freeze({
   ...(PLAYER_WEAPON_HAND_RIG.weapons[Number.isInteger(weaponIndex) ? weaponIndex : 0] || PLAYER_WEAPON_HAND_RIG.pistol),
   // The full-body gait frames keep both arms and legs from one source frame.
   // Their forward hand sits lower than the neutral standing hand.
   pivot: Object.freeze(({
     // Walk (atlas frames 3–5): the forward fist drops and moves back with gait.
     3: { x: 100, y: 51 }, 4: { x: 99, y: 54 }, 5: { x: 95, y: 61 },
     // Run (frames 6–11): the right fist cycles high in front of the chest.
     6: { x: 101, y: 41 }, 7: { x: 102, y: 39 }, 8: { x: 104, y: 46 },
     9: { x: 101, y: 41 }, 10: { x: 102, y: 42 }, 11: { x: 103, y: 43 },
     // Crouch-walk and crouch keep the hand low, but still on the authored fist.
     13: { x: 93, y: 61 }, 14: { x: 96, y: 59 }, 15: { x: 93, y: 64 }, 16: { x: 92, y: 62 },
     18: { x: 94, y: 70 }, 19: { x: 94, y: 70 }
   })[frame.atlasFrame] || (['jumpUp','jumpApex','jumpDown','landing','crouchJump'].includes(frame.animation)
     ? { x: 103, y: 57 } : { x: 94, y: 47 })),
   showSupportHandOverlay: false
 }) : null;
 const bodyFrameOrigin = Object.freeze({ x: -43, y: spriteTop - y });
 const drawMotionWeapon = () => drawHeldWeapon(x,y,0,{spriteAtlas:true,facing,aimAngle,rigOverride:motionRig,bodyFrameOrigin});
 if (fullBodyLocomotion) {
   // Never splice a still upper body onto a different gait's thighs/shins.
   // This is the source of the visible horizontal tear in the previous rig.
   playerSpriteAtlas.draw(ctx, frame, dx, spriteTop, 128, 112);
   if (showHeldWeapon) drawMotionWeapon();
   if (meleeActive && player.meleeAnimKind === 'knife') {
     const progress = Math.max(0, Math.min(1, 1 - player.meleeAnim / .34));
     const knifePivot = motionRig?.pivot || (frame.atlasFrame === 33 ? { x: 96, y: 35 } : { x: 95, y: 36 });
     const knifeAnchor = { x: x + PLAYER_WEAPON_HAND_RIG.bodyFrameOrigin.x + knifePivot.x,
       y: y + PLAYER_WEAPON_HAND_RIG.bodyFrameOrigin.y + knifePivot.y };
     drawKnifeBladeOverlay(x, y, progress, player.meleeComboStep || 1, frame, knifeAnchor);
   }
 } else drawPlayerSpriteComposition({
  ctx, atlas: playerSpriteAtlas, frame,
  armed: showHeldWeapon,
  x: dx, top: spriteTop,
  drawWeapon: () => drawHeldWeapon(x,y,0,{spriteAtlas:true,facing,aimAngle,bodyFrameOrigin}),
  drawHands: ({ x: handX, top: handTop, weaponPose }) => {
    const hands = PLAYER_WEAPON_HAND_RIG.handOverlay;
    const bodyFrame = frame;
    ctx.save();
    if (weaponPose && Number.isFinite(weaponPose.pivotX) && Number.isFinite(weaponPose.pivotY)) {
      ctx.translate(weaponPose.pivotX, weaponPose.pivotY);
      ctx.rotate(Number(weaponPose.rotation) || 0);
      ctx.translate(-weaponPose.pivotX, -weaponPose.pivotY);
    }
    const drawPatch = patch => playerSpriteAtlas.draw(ctx, { ...bodyFrame, sx: bodyFrame.sx + patch.sx, sy: bodyFrame.sy + patch.sy, sw: patch.sw, sh: patch.sh },
      handX + patch.sx, handTop + patch.sy, patch.sw, patch.sh);
    drawPatch(hands.primary);
    if (weaponPose?.showSupportHandOverlay !== false) drawPatch(hands.support);
    ctx.restore();
  }
 });
 if (meleeActive && player.meleeAnimKind === 'knife' && !fullBodyLocomotion) {
   const progress = Math.max(0, Math.min(1, 1 - player.meleeAnim / .34));
   const knifePivot = frame.atlasFrame === 33 ? { x: 96, y: 35 } : { x: 95, y: 36 };
   const knifeAnchor = { x: x + PLAYER_WEAPON_HAND_RIG.bodyFrameOrigin.x + knifePivot.x,
     y: y + PLAYER_WEAPON_HAND_RIG.bodyFrameOrigin.y + knifePivot.y };
   drawKnifeBladeOverlay(x, y, progress, player.meleeComboStep || 1, frame, knifeAnchor);
 }
 ctx.restore();
 return true;
}


function drawMedallionPickupDialogue(x, y) {
 const source = String(player?.medallionPickupLine || '');
 const timer = Number(player?.medallionPickupLineTimer) || 0;
 if (!source || timer <= 0) return;
 ctx.save();
 ctx.font = 'bold 11px Georgia, serif';
 const maxTextWidth = Math.min(300, W - 28);
 const words = source.split(/\s+/);
 const lines = [];
 let line = '';
 for (const word of words) {
  const candidate = line ? `${line} ${word}` : word;
  if (line && ctx.measureText(candidate).width > maxTextWidth - 20) {
   lines.push(line); line = word;
  } else line = candidate;
 }
 if (line) lines.push(line);
 const boxWidth = Math.min(maxTextWidth, Math.max(180, ...lines.map(item => ctx.measureText(item).width + 20)));
 const boxHeight = lines.length * 15 + 13;
 const center = Math.max(boxWidth * .5 + 6, Math.min(W - boxWidth * .5 - 6, x + 24));
 const top = Math.max(12, y - 135 - boxHeight);
 const alpha = Math.min(1, timer / .45);
 ctx.globalAlpha = alpha;
 ctx.fillStyle = 'rgba(9, 15, 19, .94)';
 ctx.fillRect(center - boxWidth * .5, top, boxWidth, boxHeight);
 ctx.strokeStyle = '#c4a66a'; ctx.lineWidth = 1.5;
 ctx.strokeRect(center - boxWidth * .5, top, boxWidth, boxHeight);
 ctx.fillStyle = '#c4a66a'; ctx.beginPath();
 ctx.moveTo(center - 6, top + boxHeight); ctx.lineTo(center + 6, top + boxHeight);
 ctx.lineTo(center, top + boxHeight + 7); ctx.closePath(); ctx.fill();
 ctx.fillStyle = '#f1e6cb'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 lines.forEach((item, index) => ctx.fillText(item, center, top + 7 + index * 15 + 6, boxWidth - 14));
 ctx.restore();
}

function drawPlayer(){
 if (game.deathSequence?.explosive) return;
 const pose=getPlayerRenderPose(player,GROUND);
 const showDeath=!!player.deathPose || player.hp<=0 || player.alive===false;
 if(!pose.visible&&!showDeath)return;
 const x=pose.visible?pose.x:player.x, y=pose.visible?pose.y:player.y;
 if(drawExperimentalSpritePlayer(x,y)){drawMedallionPickupDialogue(x,y);return;}
 // Canvas and Sprite modes share the same immediate explosion-to-ash transition.
 if (deathSequence?.explosive) return;
 const aimAngle=getAimAngle();
 const facing=facingFromAim(aimAngle,player.facing||1);
 const deathPose = showDeath ? resolveCanvasDeathPose(deathSequence?.elapsed ?? 0) : null;
 ctx.save();
 if(deathPose){ctx.translate(x+25,y-26+deathPose.offsetY);ctx.rotate(deathPose.rotation);ctx.translate(-(x+25),-(y-26));}
 if(!showDeath&&player.invuln>0&&Math.floor(performance.now()/90)%2)ctx.globalAlpha=.45;
 ctx.translate(x+34,0);ctx.scale(facing,1);ctx.translate(-(x+34),0);
 // Scale body, weapon, hands and knife together around the boot baseline.
 ctx.translate(x, y); ctx.scale(BLAZKOWICZ_RENDER_SCALE, BLAZKOWICZ_RENDER_SCALE); ctx.translate(-x, -y);
 if(player.peekState?.active){ctx.translate(x+34,y-26);ctx.rotate(-player.peekState.side*.14);ctx.translate(-(x+34),-(y-26));}
 const crouched=!!player.crouch,meleeActive=player.meleeAnim>0;
 drawBackpack(x,y,crouched);
 if(crouched){
  // Restored low, compact stance from the main build: folded legs, low torso,
  // forward head and the weapon held close to the chest.
  ctx.fillStyle='#4c5747';ctx.fillRect(x+3,y-17,21,12);ctx.fillRect(x+19,y-13,25,9);
  ctx.fillStyle='#272b2b';ctx.fillRect(x+1,y-7,19,6);ctx.fillRect(x+34,y-6,17,5);
  ctx.fillStyle='#56664c';ctx.fillRect(x+5,y-39,36,22);ctx.fillRect(x+20,y-46,23,13);
  ctx.fillStyle='#c79b75';ctx.fillRect(x+29,y-57,17,14);
  drawBlazkowiczFace(x+37,y-49,.78);drawBJHair(x+37,y-49,.78);
  ctx.fillStyle='#39483a';ctx.fillRect(x+14,y-36,10,6);
  ctx.fillStyle='#dedbd0';ctx.fillRect(x+6,y-34,11,7);
  ctx.fillStyle='#a64c43';for(let yy=0;yy<7;yy+=2)ctx.fillRect(x+6,y-34+yy,11,1);
  ctx.fillStyle='#54708a';ctx.fillRect(x+6,y-34,4,3);
  drawBlazkowiczClothDetails(x,y,true);
  if(!showDeath&&!meleeActive&&!player.cinematicUnarmed){if(!player.weaponThrown)drawWeaponArms(x,y,true,facing,aimAngle);drawHeldWeapon(x,y,12,{facing,aimAngle});}
 }else{
  const gait=resolveCanvasGaitPose(player.walk,worldSpeed);
  const leftKneeX=x+12+gait.leftSwing,leftFootX=x+12+gait.leftSwing*1.42;
  const rightKneeX=x+32+gait.rightSwing,rightFootX=x+32+gait.rightSwing*1.42;
  const bodyBob=gait.torsoBob;
  // Anatomical trouser silhouette: hip-to-knee-to-boot chains use one speed-scaled
  // phase. At rest both boots are planted exactly on player.y, never hovering.
  ctx.strokeStyle='#39483c';ctx.lineWidth=14;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
  ctx.moveTo(x+12,y-29+bodyBob);ctx.lineTo(leftKneeX,y-14-gait.leftLift);ctx.lineTo(leftFootX,y-4-gait.leftLift);
  ctx.moveTo(x+32,y-29+bodyBob);ctx.lineTo(rightKneeX,y-14-gait.rightLift);ctx.lineTo(rightFootX,y-4-gait.rightLift);ctx.stroke();
  ctx.strokeStyle='#617052';ctx.lineWidth=5;ctx.beginPath();
  ctx.moveTo(x+9,y-27+bodyBob);ctx.lineTo(leftKneeX-1,y-15-gait.leftLift);ctx.lineTo(leftFootX-1,y-5-gait.leftLift);
  ctx.moveTo(x+29,y-27+bodyBob);ctx.lineTo(rightKneeX-1,y-15-gait.rightLift);ctx.lineTo(rightFootX-1,y-5-gait.rightLift);ctx.stroke();
  // Reinforced knee panels and double seams make both legs readable at gameplay scale.
  ctx.fillStyle='#4c5945';ctx.fillRect(leftKneeX-5,y-20-gait.leftLift,10,8);ctx.fillRect(rightKneeX-5,y-20-gait.rightLift,10,8);
  ctx.strokeStyle='#87916b';ctx.lineWidth=1;ctx.beginPath();
  ctx.moveTo(leftKneeX-4,y-18-gait.leftLift);ctx.lineTo(leftKneeX+4,y-18-gait.leftLift);
  ctx.moveTo(rightKneeX-4,y-18-gait.rightLift);ctx.lineTo(rightKneeX+4,y-18-gait.rightLift);ctx.stroke();
  // Leather boots have a toe cap, instep highlight and continuous sole at the floor baseline.
  const drawBoot=(bx,by)=>{
   ctx.fillStyle='#202725';ctx.beginPath();ctx.moveTo(bx-9,by-6);ctx.lineTo(bx+7,by-6);ctx.lineTo(bx+10,by-2);ctx.lineTo(bx+9,by);ctx.lineTo(bx-11,by);ctx.lineTo(bx-12,by-3);ctx.closePath();ctx.fill();
   ctx.fillStyle='#3b4138';ctx.fillRect(bx-7,by-6,13,3);ctx.fillStyle='#7d765d';ctx.fillRect(bx-5,by-5,8,1);
   ctx.fillStyle='#12191a';ctx.fillRect(bx-11,by-1,21,2);
   ctx.strokeStyle='#9b8c68';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(bx-2,by-6);ctx.lineTo(bx+3,by-3);ctx.moveTo(bx-1,by-4);ctx.lineTo(bx+4,by-2);ctx.stroke();
  };
  drawBoot(leftFootX,y-gait.leftLift);drawBoot(rightFootX,y-gait.rightLift);
  // Plain olive field jacket with rounded shoulders; the body follows a small
  // gait bob while the foot anchors remain tied to the floor.
  ctx.save();ctx.translate(0,-bodyBob);
  ctx.fillStyle='#303e3b';ctx.fillRect(x-2,y-62,10,34);
  ctx.fillStyle='#53664b';ctx.beginPath();ctx.moveTo(x+7,y-65);ctx.lineTo(x+15,y-72);ctx.lineTo(x+36,y-72);ctx.lineTo(x+44,y-63);ctx.lineTo(x+41,y-27);ctx.lineTo(x+7,y-27);ctx.closePath();ctx.fill();
  ctx.fillStyle='#69775a';ctx.fillRect(x+15,y-62,5,25);ctx.fillRect(x+32,y-62,5,25);
  ctx.strokeStyle='#303d31';ctx.lineWidth=1.5;ctx.strokeRect(x+10,y-58,10,11);ctx.strokeRect(x+31,y-58,10,11);
  // Both sleeves now terminate at the rotated weapon-hand anchors; the rifle
  // forearm is supported along the fore-end instead of floating beside it.
  if(!showDeath&&(!meleeActive||player.meleeAnimKind==='bayonet')&&!player.weaponThrown)drawWeaponArms(x,y+bodyBob,false,facing,aimAngle);
  const look = player.idleGesture === 'lookAround' && player.idleGestureTimer > 0
    ? Math.sin((1-player.idleGestureTimer/Math.max(.1,player.idleGestureDuration))*Math.PI*2)*.10 : 0;
  ctx.save();ctx.translate(x+31,y-78);ctx.rotate(look);drawBlazkowiczFace(0,0,1);drawBJHair(1,0,1);ctx.restore();
  // Small shoulder patch, collar, canvas pockets and strap retain the familiar old silhouette.
  ctx.fillStyle='#dedbd0';ctx.fillRect(x+7,y-57,12,8);ctx.fillStyle='#a94e45';for(let yy=0;yy<8;yy+=2)ctx.fillRect(x+7,y-57+yy,12,1);
  ctx.fillStyle='#536f91';ctx.fillRect(x+7,y-57,5,4);ctx.fillStyle='#c6b58c';ctx.fillRect(x+24,y-54,2,8);ctx.fillRect(x+27,y-49,3,4);
  drawBlazkowiczClothDetails(x,y,false);
  if(!showDeath&&(!meleeActive||player.meleeAnimKind==='bayonet')&&player.reloadAnim>0){ctx.save();ctx.translate(x+40,y-48);ctx.rotate(-.9*player.reloadAnim);ctx.fillStyle='#5b684f';ctx.fillRect(-4,-4,12,30);ctx.fillStyle='#c99f7b';ctx.fillRect(1,14,10,8);ctx.restore();}
  if(!showDeath&&!player.cinematicUnarmed&&(!meleeActive||player.meleeAnimKind==='bayonet'))drawHeldWeapon(x,y+bodyBob,0,{facing,aimAngle});
  ctx.restore();
 }
 if(!showDeath)drawIdleGesture(x,y,crouched);
 if(!showDeath&&(player.stoneThrowAnim||0)>0){const t=1-(player.stoneThrowAnim/.42);drawStoneThrowArm(x,y,t);}
 if(!showDeath&&meleeActive){const t=Math.min(1,1-player.meleeAnim/.34);if(player.meleeAnimKind==='knife')drawKnifeArm(x,y,t,player.meleeComboStep||1);else if(player.meleeAnimKind!=='bayonet')drawPunchArm(x,y,t);}
 ctx.restore();
 drawMedallionPickupDialogue(x,y);
}
  return Object.freeze({
    beginFrame() { frameActive = false; sync(); frameActive = true; },
    endFrame() { frameActive = false; },
    getRenderMode() { return playerRenderMode; },
    setRenderMode(mode) {
      if (mode !== 'canvas' && mode !== 'sprite') return Object.freeze({ ok: false, mode: playerRenderMode, reason: 'invalid-mode' });
      if (mode === 'sprite' && playerSpriteAtlas.failed) {
        return Object.freeze({ ok: false, mode: 'canvas', reason: 'atlas-failed' });
      }
      playerRenderMode = mode;
      return Object.freeze({ ok: true, mode: playerRenderMode,
        loading: mode === 'sprite' && !playerSpriteAtlas.ready });
    },
    getSpriteStatus() {
      if (playerSpriteAtlas.failed) return 'failed';
      return playerSpriteAtlas.ready ? 'ready' : 'loading';
    },
    onSpriteStatusChange(listener) {
      if (typeof listener !== 'function') return () => {};
      return playerSpriteAtlas.subscribe(status => listener(Object.freeze({ ...status }))); 
    },
    drawPunchArm( ...args ) { sync(); return drawPunchArm(...args); },
    drawStoneThrowArm( ...args ) { sync(); return drawStoneThrowArm(...args); },
    drawKnifeArm( ...args ) { sync(); return drawKnifeArm(...args); },
    drawBJHair( ...args ) { sync(); return drawBJHair(...args); },
    drawPlayer( ...args ) { sync(); return drawPlayer(...args); }
  });
}

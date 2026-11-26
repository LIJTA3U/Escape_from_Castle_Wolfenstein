import { getPlayerRenderPose } from './player-controller.js';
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
  let backgroundCanvas = null;
  const drawHeldWeapon = (...args) => weaponRenderer.drawHeldWeapon(...args);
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

function drawPunchArm(x,y,t){
 // One continuous shoulder-elbow-fist chain; the idle weapon hand is hidden during the punch.
 const shoulder={x:x+39,y:y-57},elbow={x:x+43+16*t,y:y-43-7*Math.sin(t*Math.PI)},fist={x:x+52+29*t,y:y-39-19*Math.sin(t*Math.PI)};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#58664d';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y);ctx.lineTo(elbow.x,elbow.y);ctx.lineTo(fist.x,fist.y);ctx.stroke();
 ctx.strokeStyle='#7a8968';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(shoulder.x,shoulder.y+1);ctx.lineTo(elbow.x-1,elbow.y-1);ctx.lineTo(fist.x-1,fist.y-1);ctx.stroke();
 ctx.fillStyle='#292a25';ctx.beginPath();ctx.arc(fist.x,fist.y,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#c0a17d';ctx.fillRect(fist.x-3,fist.y-3,6,5);
 const alpha=Math.sin(t*Math.PI);ctx.globalAlpha=alpha*.7;ctx.strokeStyle='#e8d3a2';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(fist.x+4,fist.y+1,17,-.7,.45);ctx.stroke();ctx.restore();
}

function drawBJHair(cx,cy,scale=1){
 ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);
 ctx.fillStyle='#49301f';ctx.beginPath();ctx.moveTo(-14,-3);ctx.quadraticCurveTo(-17,-12,-10,-19);ctx.quadraticCurveTo(-3,-25,6,-22);ctx.quadraticCurveTo(15,-20,16,-12);ctx.lineTo(11,-9);ctx.quadraticCurveTo(2,-14,-5,-10);ctx.lineTo(-11,-3);ctx.closePath();ctx.fill();
 ctx.fillStyle='#78502e';ctx.beginPath();ctx.moveTo(-10,-17);ctx.quadraticCurveTo(-3,-23,6,-20);ctx.quadraticCurveTo(12,-19,14,-13);ctx.quadraticCurveTo(4,-16,-4,-12);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#a77a48';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,-17);ctx.quadraticCurveTo(0,-21,8,-17);ctx.stroke();ctx.restore();
}

function drawPlayer(){
 const pose=getPlayerRenderPose(player,GROUND);if(!pose.visible)return;const x=pose.x,y=pose.y;ctx.save();if(player.invuln>0&&Math.floor(performance.now()/90)%2)ctx.globalAlpha=.45;
 ctx.translate(x+34,0);ctx.scale(player.facing||1,1);ctx.translate(-(x+34),0);if(player.peekState?.active){ctx.translate(x+34,y-26);ctx.rotate(-player.peekState.side*.14);ctx.translate(-(x+34),-(y-26));}
 const c=!!player.crouch,meleeActive=player.meleeAnim>0,backpedal=!!player.backpedal&&!c;
 if(c){
  ctx.fillStyle='#4c5747';ctx.fillRect(x+3,y-17,21,12);ctx.fillRect(x+19,y-13,25,9);ctx.fillStyle='#272b2b';ctx.fillRect(x+1,y-7,19,6);ctx.fillRect(x+34,y-6,17,5);
  ctx.fillStyle='#56664c';ctx.fillRect(x+5,y-39,36,22);ctx.fillRect(x+20,y-46,23,13);ctx.fillStyle='#c79b75';ctx.fillRect(x+29,y-57,17,14);drawBJHair(x+37,y-49,.78);
  ctx.fillStyle='#39483a';ctx.fillRect(x+14,y-36,10,6);ctx.fillStyle='#dedbd0';ctx.fillRect(x+6,y-34,11,7);ctx.fillStyle='#a64c43';for(let yy=0;yy<7;yy+=2)ctx.fillRect(x+6,y-34+yy,11,1);ctx.fillStyle='#54708a';ctx.fillRect(x+6,y-34,4,3);
  if(!meleeActive)drawHeldWeapon(x,y,12);
 }else{
  const phase=player.walk*1.25,gait=Math.sin(phase),lift=Math.max(0,Math.cos(phase))*4;ctx.strokeStyle='#4c5945';ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();
  if(backpedal){
   const retreatStep=-gait*8,heelLift=Math.max(0,-Math.cos(phase))*4;
   ctx.moveTo(x+12,y-28);ctx.lineTo(x+8+retreatStep,y-14-lift*.45);ctx.lineTo(x+3+retreatStep,y-4-heelLift);
   ctx.moveTo(x+32,y-28);ctx.lineTo(x+35-retreatStep,y-14+lift*.45);ctx.lineTo(x+43-retreatStep,y-4-lift*.35);ctx.stroke();
   ctx.fillStyle='#292d2c';ctx.fillRect(x-5+retreatStep,y-7-heelLift,18,7);ctx.fillRect(x+36-retreatStep,y-7-lift*.35,19,7);
  }else{
   ctx.moveTo(x+12,y-28);ctx.lineTo(x+12+gait*9,y-13-lift);ctx.lineTo(x+12+gait*13,y-4-lift);ctx.moveTo(x+32,y-28);ctx.lineTo(x+32-gait*9,y-13+lift);ctx.lineTo(x+32-gait*13,y-4+lift);ctx.stroke();ctx.fillStyle='#292d2c';ctx.fillRect(x+2+gait*13,y-7-lift,19,7);ctx.fillRect(x+23-gait*13,y-7+lift,20,7);
  }
  ctx.fillStyle='#303e3b';ctx.fillRect(x-2-(backpedal?2:0),y-62,10,34);ctx.fillStyle='#53664b';ctx.beginPath();ctx.moveTo(x+7-(backpedal?2:0),y-65);ctx.lineTo(x+15-(backpedal?2:0),y-72);ctx.lineTo(x+36-(backpedal?2:0),y-72);ctx.lineTo(x+44-(backpedal?2:0),y-63);ctx.lineTo(x+41-(backpedal?2:0),y-27);ctx.lineTo(x+7-(backpedal?2:0),y-27);ctx.closePath();ctx.fill();ctx.fillStyle='#778269';ctx.fillRect(x+15,y-62,5,25);ctx.fillRect(x+32,y-62,5,25);ctx.strokeStyle='#303d31';ctx.lineWidth=2;ctx.strokeRect(x+10,y-58,10,11);ctx.strokeRect(x+31,y-58,10,11);ctx.beginPath();ctx.moveTo(x+20,y-69);ctx.lineTo(x+27,y-62);ctx.lineTo(x+34,y-69);ctx.stroke();
  // Relaxed, bent support arm rather than a straight attention pose.
  ctx.strokeStyle='#56664a';ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+7,y-58);ctx.lineTo(x+18,y-47);ctx.lineTo(x+34,y-48);ctx.stroke();ctx.fillStyle='#3a3028';ctx.beginPath();ctx.arc(x+35,y-48,6,0,Math.PI*2);ctx.fill();
  if(!meleeActive){ctx.strokeStyle='#667253';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(x+39,y-58);ctx.lineTo(x+43,y-47);ctx.stroke();}
  ctx.fillStyle='#c99f7b';ctx.beginPath();ctx.ellipse(x+31,y-78,11,14,0,0,Math.PI*2);ctx.fill();drawBJHair(x+32,y-77,1);ctx.fillStyle='#352821';ctx.fillRect(x+25,y-82,4,2);ctx.fillRect(x+35,y-82,4,2);ctx.fillStyle='#1d2426';ctx.fillRect(x+26,y-79,3,3);ctx.fillRect(x+36,y-79,3,3);ctx.fillStyle='#9b6d53';ctx.fillRect(x+31,y-77,2,5);ctx.fillStyle='#51352b';ctx.fillRect(x+29,y-69,8,2);
  ctx.fillStyle='#dedbd0';ctx.fillRect(x+7,y-57,12,8);ctx.fillStyle='#a94e45';for(let yy=0;yy<8;yy+=2)ctx.fillRect(x+7,y-57+yy,12,1);ctx.fillStyle='#536f91';ctx.fillRect(x+7,y-57,5,4);ctx.fillStyle='#c6b58c';ctx.fillRect(x+24,y-54,2,8);ctx.fillRect(x+27,y-49,3,4);
  if(!meleeActive){if(player.reloadAnim>0){ctx.save();ctx.translate(x+40,y-48);ctx.rotate(-.9*player.reloadAnim);ctx.fillStyle='#5b684f';ctx.fillRect(-4,-4,12,30);ctx.fillStyle='#c99f7b';ctx.fillRect(1,14,10,8);ctx.restore();}drawHeldWeapon(x,y);}
 }
 if(meleeActive)drawPunchArm(x,y,Math.min(1,1-player.meleeAnim/.34));
 ctx.restore();
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawPunchArm( ...args ) { sync(); return drawPunchArm(...args); },
    drawBJHair( ...args ) { sync(); return drawBJHair(...args); },
    drawPlayer( ...args ) { sync(); return drawPlayer(...args); } });
}

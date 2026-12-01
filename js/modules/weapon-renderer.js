import { createWeaponSpriteAtlas, selectPlayerWeaponSpriteFrame, PLAYER_WEAPON_SPRITE_LAYOUT } from './weapon-sprite-atlas.js';

/** Canvas renderer for the player's weapons. It reads live state and owns no gameplay state. */
export function createWeaponRenderer({ ctx: canvasContext, game, width = 1280, height = 720, ground = 590, playerX = 210, documentRef = globalThis.document, rand = (a,b)=>a+Math.random()*(b-a), getAimAngle = ()=>0, getSearchlightPose = null, isHidden = ()=>false, drawUberMutantSprite = null }) {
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
  const weaponSpriteAtlas = createWeaponSpriteAtlas({ documentRef });
  let weaponSpriteStatusListener = () => {};
  weaponSpriteAtlas.subscribe(status => weaponSpriteStatusListener(status));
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

function drawHeldWeaponVector(x,y,offsetY=0,options={}){
 const selectedWeaponIndex=Number.isInteger(options.weaponIndex)?Math.max(0,Math.min(6,options.weaponIndex)):weaponIndex;
 const pickup=options.pickup===true;
 const aim=pickup?0:(Number.isFinite(options.aimAngle)?options.aimAngle:getAimAngle()),localAngle=pickup?0:Math.atan2(Math.sin(aim),player.facing*Math.cos(aim));
 ctx.save();ctx.translate(x+(options.spriteArms?(selectedWeaponIndex===0?30:20):39),y-50+offsetY);
 if(options.spritePose){ctx.translate(options.spritePose.x||0,options.spritePose.y||0);ctx.rotate(options.spritePose.angle||0);}
 ctx.rotate(localAngle);
 const dark='#20282b',edge='#566367',metal='#a6b0ac',wood='#79563b';
 if(player.weaponThrown&&!pickup&&!options.spriteSnapshot){ctx.restore();return;}
 if(selectedWeaponIndex===0){
  // Fully rebuilt Luger P08: octagonal barrel, toggle-knee, side plate, front sight and raked grip.
  ctx.scale(.70,.70);
  ctx.fillStyle='#12191d';ctx.beginPath();ctx.moveTo(-12,-6);ctx.lineTo(21,-6);ctx.lineTo(26,-4);ctx.lineTo(26,2);ctx.lineTo(-10,2);ctx.closePath();ctx.fill();
  ctx.fillStyle='#87938f';ctx.fillRect(-11,-8,30,2);ctx.fillRect(19,-7,8,2);ctx.fillStyle='#252f34';ctx.fillRect(24,-5,15,4);ctx.fillRect(38,-4,4,2);
  ctx.fillStyle='#68757a';ctx.fillRect(-9,-4,12,3);ctx.fillStyle='#1b2428';ctx.fillRect(-5,-3,22,4);
  // Toggle mechanism with articulated toggle links and knuckle joints.
  ctx.fillStyle='#333f44';ctx.fillRect(3,-12,15,7);ctx.strokeStyle='#b7c1ba';ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(5,-10);ctx.lineTo(8,-19);ctx.lineTo(16,-19);ctx.lineTo(19,-10);ctx.stroke();
  ctx.fillStyle='#c2cac2';ctx.beginPath();ctx.arc(8,-19,2.4,0,Math.PI*2);ctx.arc(16,-19,2.4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#6f7c80';ctx.fillRect(9,-21,6,3);
  ctx.fillStyle='#aeb9b3';ctx.fillRect(0,-8,3,2);ctx.fillRect(21,-8,3,2);ctx.fillStyle='#20292d';ctx.fillRect(28,-3,10,3);
  // Trigger bow and trigger, open interior visible.
  ctx.strokeStyle='#8f9c99';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(6,1);ctx.quadraticCurveTo(20,3,17,12);ctx.lineTo(8,12);ctx.stroke();ctx.strokeStyle='#c2c7bd';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(10,2);ctx.lineTo(11,7);ctx.stroke();
  // Steep wooden grip with checkered side panels and heel magazine.
  ctx.fillStyle='#171f22';ctx.beginPath();ctx.moveTo(0,1);ctx.lineTo(10,2);ctx.lineTo(17,22);ctx.lineTo(11,25);ctx.lineTo(-1,10);ctx.closePath();ctx.fill();
  ctx.fillStyle='#805b3d';ctx.beginPath();ctx.moveTo(2,5);ctx.lineTo(8,6);ctx.lineTo(14,20);ctx.lineTo(10,22);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b18a5d';ctx.lineWidth=.9;for(let q=0;q<4;q++){ctx.beginPath();ctx.moveTo(3+q*1.6,8+q*2);ctx.lineTo(8+q*1.8,12+q*2);ctx.stroke();}
  ctx.fillStyle='#6d7776';ctx.fillRect(10,21,6,3);ctx.fillStyle='#aab5ad';ctx.fillRect(1,-9,2,3);ctx.fillRect(38,-6,3,2);
  if(!pickup&&weapons?.[0]?.suppressed){
   ctx.fillStyle='#101719';ctx.fillRect(39,-7,26,8);ctx.fillStyle='#344145';ctx.fillRect(42,-6,20,6);
   ctx.fillStyle='#89948d';ctx.fillRect(44,-7,2,8);ctx.fillRect(59,-7,2,8);
   ctx.fillStyle='#b89a65';ctx.fillRect(63,-6,2,6);ctx.fillStyle='#080d10';ctx.beginPath();ctx.ellipse(65,-3,1.8,3,0,0,Math.PI*2);ctx.fill();
  }
  // Legacy Canvas mode paints procedural fingers; full-arm sprite mode already contains both hands.
  if(!options.spriteArms){
   ctx.fillStyle='#c39b79';ctx.beginPath();ctx.ellipse(4,5,5,4,-.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8e6b52';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(1,5);ctx.lineTo(5,7);ctx.moveTo(3,3);ctx.lineTo(7,5);ctx.stroke();
   // Supporting palm wraps the front of the pistol grip in legacy Canvas mode.
   if(!pickup){ctx.fillStyle='#3a3028';ctx.beginPath();ctx.ellipse(18,9,5.8,4.2,-.34,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8c9275';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(14,7);ctx.lineTo(18,8);ctx.lineTo(21,11);ctx.moveTo(15,10);ctx.lineTo(18,12);ctx.stroke();ctx.fillStyle='#6c7658';ctx.fillRect(12,5,4,3);}
  }
 }else if(selectedWeaponIndex===1){
  ctx.fillStyle=dark;ctx.fillRect(-12,-5,15,5);ctx.fillRect(0,-7,39,10);ctx.fillRect(34,-4,15,4);ctx.fillRect(8,2,8,13);
  ctx.fillStyle=metal;ctx.fillRect(6,-9,23,2);ctx.fillRect(39,-3,10,2);ctx.fillStyle='#34413f';
  ctx.beginPath();ctx.moveTo(18,3);ctx.lineTo(27,3);ctx.lineTo(30,17);ctx.lineTo(23,20);ctx.lineTo(17,9);ctx.closePath();ctx.fill();
  ctx.fillStyle=wood;ctx.fillRect(-13,-4,5,4);ctx.fillStyle=edge;ctx.fillRect(13,-12,3,5);ctx.fillRect(22,-12,3,5);
 }else if(selectedWeaponIndex===2){
  ctx.fillStyle=wood;ctx.fillRect(-13,-5,21,7);ctx.fillRect(12,-4,13,8);ctx.fillStyle=dark;ctx.fillRect(0,-7,56,7);ctx.fillRect(48,-5,17,4);
  ctx.fillStyle=metal;ctx.fillRect(8,-9,55,2);ctx.fillRect(47,0,17,2);ctx.fillStyle='#4a3023';ctx.fillRect(9,2,8,13);ctx.fillRect(25,1,16,5);
  ctx.strokeStyle='#a78a62';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(16,3);ctx.lineTo(39,3);ctx.stroke();
 }else if(selectedWeaponIndex===3){
  ctx.fillStyle=dark;ctx.fillRect(-12,-5,18,6);ctx.fillRect(1,-8,49,10);ctx.fillRect(46,-5,25,4);ctx.fillRect(13,2,8,15);
  ctx.fillStyle=metal;ctx.fillRect(35,-10,34,2);ctx.fillRect(61,-7,10,3);ctx.fillRect(5,-11,24,3);
  ctx.fillStyle='#303a39';ctx.beginPath();ctx.moveTo(24,2);ctx.lineTo(34,2);ctx.lineTo(38,18);ctx.lineTo(31,21);ctx.lineTo(24,9);ctx.closePath();ctx.fill();
  ctx.fillStyle=wood;ctx.fillRect(-12,-4,9,4);ctx.fillStyle=edge;ctx.fillRect(10,-13,3,5);ctx.fillRect(27,-13,3,5);
  } else if (selectedWeaponIndex === 4) {
    // Dedicated PANZERFAUST 60: steel tube, shaped charge, rear venturi and wood grips.
    const loaded=!!weapons?.[4]?.ammo;
    ctx.fillStyle='#182124';ctx.fillRect(-31,-12,97,24);
    ctx.fillStyle='#3f4b46';ctx.fillRect(-27,-10,88,20);
    ctx.fillStyle='#728077';ctx.fillRect(-22,-12,68,4);ctx.fillStyle='#9ca79d';ctx.fillRect(-16,-9,49,2);
    ctx.fillStyle='#252f31';ctx.fillRect(-30,-15,11,30);ctx.fillStyle='#6f7970';ctx.fillRect(-31,-14,4,28);
    // Rear blast deflector / flared bell.
    ctx.fillStyle='#293534';ctx.beginPath();ctx.moveTo(-27,-13);ctx.lineTo(-39,-21);ctx.lineTo(-45,-18);ctx.lineTo(-45,18);ctx.lineTo(-39,21);ctx.lineTo(-27,13);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#9da69a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-39,-17);ctx.lineTo(-39,17);ctx.moveTo(-34,-12);ctx.lineTo(-34,12);ctx.stroke();
    // Front launch cup and the distinct shaped-charge head.
    ctx.fillStyle='#202a2b';ctx.fillRect(53,-13,14,26);ctx.fillStyle='#9ca79a';ctx.fillRect(53,-14,13,3);ctx.fillRect(53,11,13,3);
    if(loaded){
      const loadProgress=options.spriteSnapshot&&Number.isFinite(options.panzerLoadProgress)
        ?options.panzerLoadProgress:!pickup&&player.panzerLoadTimer>0?1-player.panzerLoadTimer/.46:1;
      const slide=options.spriteSnapshot?10+(1-loadProgress)*25:!pickup&&player.panzerLoadTimer>0?10+(1-loadProgress)*25:0;
      ctx.save();ctx.translate(slide,0);ctx.fillStyle='#b7a985';ctx.beginPath();ctx.moveTo(54,-10);ctx.lineTo(77,-7);ctx.lineTo(85,0);ctx.lineTo(77,7);ctx.lineTo(54,10);ctx.closePath();ctx.fill();
      ctx.fillStyle='#dbb45c';ctx.beginPath();ctx.moveTo(77,-7);ctx.lineTo(91,0);ctx.lineTo(77,7);ctx.closePath();ctx.fill();
      ctx.fillStyle='#6b6653';ctx.fillRect(56,-8,6,16);ctx.fillStyle='#e8d59a';ctx.fillRect(81,-3,5,2);ctx.restore();
    }else{
      ctx.fillStyle='#080e10';ctx.fillRect(58,-8,6,16);ctx.strokeStyle='#9b9c87';ctx.lineWidth=1.5;ctx.strokeRect(58,-8,6,16);
    }
    // Two visible stabiliser fins, hinge bolts and a safety collar.
    ctx.fillStyle='#8c603b';ctx.beginPath();ctx.moveTo(28,-10);ctx.lineTo(36,-22);ctx.lineTo(47,-20);ctx.lineTo(42,-8);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(28,10);ctx.lineTo(36,22);ctx.lineTo(47,20);ctx.lineTo(42,8);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c0a06b';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(32,-11);ctx.lineTo(39,-19);ctx.moveTo(32,11);ctx.lineTo(39,19);ctx.stroke();
    ctx.fillStyle='#b2b8aa';ctx.fillRect(17,-13,3,26);ctx.fillRect(48,-13,3,26);ctx.fillStyle='#283236';ctx.fillRect(19,-5,28,10);
    // Raised ladder sight, front post, trigger and wooden grips.
    ctx.strokeStyle='#c7c8b1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(0,-27);ctx.lineTo(10,-27);ctx.lineTo(10,-12);ctx.moveTo(48,-12);ctx.lineTo(48,-22);ctx.lineTo(54,-22);ctx.stroke();
    ctx.fillStyle='#6d5037';ctx.fillRect(2,9,13,20);ctx.fillRect(32,9,12,18);ctx.fillStyle='#a07a50';ctx.fillRect(4,12,3,13);ctx.fillRect(34,11,3,12);
    ctx.strokeStyle='#aab2a7';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(17,1);ctx.quadraticCurveTo(27,5,24,13);ctx.stroke();
    ctx.fillStyle='#d0b46d';ctx.fillRect(20,-10,2,3);ctx.fillRect(46,-10,2,3);ctx.fillStyle='#4b5550';ctx.fillRect(-7,-4,7,8);
}else if(selectedWeaponIndex===6){
  // RTCW-style Tesla Gun: insulated dark receiver, copper induction coils and a charged blue muzzle.
  ctx.fillStyle='#273237';ctx.fillRect(-15,-10,32,18);ctx.fillRect(9,-13,43,24);ctx.fillRect(48,-8,28,12);
  ctx.fillStyle='#536268';ctx.fillRect(-12,-13,20,3);ctx.fillRect(13,-17,39,4);ctx.fillStyle='#8b9a96';ctx.fillRect(53,-11,24,3);
  ctx.strokeStyle='#b97842';ctx.lineWidth=4;for(let q=0;q<5;q++){ctx.beginPath();ctx.ellipse(13+q*7,-1,3,12,0,0,Math.PI*2);ctx.stroke();}
  ctx.fillStyle='#1b2428';ctx.fillRect(2,7,11,17);ctx.fillRect(23,9,10,18);ctx.fillStyle='#6d5038';ctx.fillRect(3,12,8,12);ctx.fillRect(24,13,8,12);
  ctx.fillStyle='#7ceaff';ctx.fillRect(66,-5,10,7);ctx.fillStyle='#e8ffff';ctx.fillRect(71,-3,5,3);ctx.strokeStyle='#a5f4ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(59,-10);ctx.lineTo(64,-16);ctx.lineTo(68,-9);ctx.stroke();
  ctx.fillStyle='#a4b5b0';ctx.fillRect(18,-14,3,4);ctx.fillRect(39,-14,3,4);ctx.fillStyle='#20282b';ctx.fillRect(-17,-7,5,10);
 }else{
  ctx.fillStyle='#303a3d';ctx.fillRect(-11,-11,24,18);ctx.fillRect(7,-13,43,22);ctx.fillRect(44,-9,35,7);ctx.fillRect(47,1,30,5);
  ctx.fillStyle=metal;ctx.fillRect(4,-15,47,3);ctx.fillRect(51,-11,27,2);ctx.fillRect(54,5,22,2);
  ctx.fillStyle='#b27a43';ctx.fillRect(13,7,12,15);ctx.fillRect(31,7,12,15);
  ctx.fillStyle='#f2c76c';ctx.fillRect(64,-8,7,5);ctx.fillRect(64,2,7,4);
  ctx.fillStyle='#20292d';ctx.fillRect(-15,-6,8,8);ctx.fillRect(3,8,8,7);
 }
 // Held weapon hands are omitted for pickups so the scaled full weapon silhouette stays clear.
 if(!pickup&&!options.spriteArms){
  if(options.spriteRig){
   const drawGlovedHand=(hx,hy,angle=0)=>{
    ctx.save();ctx.translate(hx,hy);ctx.rotate(angle);
    ctx.fillStyle='#202822';ctx.beginPath();ctx.roundRect(-5,-3.5,11,7,2.5);ctx.fill();
    ctx.fillStyle='#4b583f';ctx.beginPath();ctx.roundRect(-4.2,-2.8,9.2,5.6,2);ctx.fill();
    ctx.fillStyle='#87916a';ctx.fillRect(-2.5,-2.2,4.5,1.1);
    ctx.strokeStyle='#273128';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-2,1);ctx.lineTo(3,1);ctx.moveTo(1,-2);ctx.lineTo(4,-1);ctx.stroke();
    ctx.restore();
   };
   if(selectedWeaponIndex===0){drawGlovedHand(4,5,-.28);drawGlovedHand(18,9,-.35);}
   else{drawGlovedHand(5.5,7,-.12);drawGlovedHand(39,2,-.08);}
  }else{
   ctx.fillStyle='#3a3028';ctx.fillRect(1,4,9,6);ctx.fillStyle='#6c7658';ctx.fillRect(3,3,6,4);
   if(selectedWeaponIndex!==0){ctx.fillStyle='#3a3028';ctx.fillRect(34,-1,10,6);ctx.fillStyle='#6c7658';ctx.fillRect(36,-3,6,4);}
  }
 }
 ctx.restore();
}


/**
 * Sprite-mode renderer: draw a source rectangle from the real transparent PNG
 * atlas. This path does not rasterize the Canvas model or create per-frame canvases.
 */
function drawHeldWeapon(x, y, offsetY = 0, options = {}) {
  if (!options.spriteArms || options.pickup) {
    return drawHeldWeaponVector(x, y, offsetY, options);
  }
  if (player.weaponThrown) return;

  const selectedWeaponIndex = Number.isInteger(options.weaponIndex)
    ? Math.max(0, Math.min(6, options.weaponIndex)) : weaponIndex;
  const aim = Number.isFinite(options.aimAngle) ? options.aimAngle : getAimAngle();
  const pose = selectPlayerWeaponSpriteFrame({ weaponIndex: selectedWeaponIndex,
    player: { ...player, weaponAmmo: weapons?.[selectedWeaponIndex]?.ammo ?? player.weaponAmmo }, aimAngle: aim });
  if (!weaponSpriteAtlas.ready) {
    // While the local PNG is loading, keep the equipped weapon visible. Once
    // ready, only the raster sprite path is used for the life of this mode.
    return drawHeldWeaponVector(x, y, offsetY, options);
  }

  // The weapon atlas is authored in 192x96 cells, but the original sizing
  // treated a full cell as roughly the width of the whole character. These
  // per-weapon dimensions are calibrated against the 128px body sprite and
  // keep long weapons forward of the torso without dwarfing the player.
  const widths = [54, 82, 91, 94, 104, 112, 88];
  const spriteWidth = widths[selectedWeaponIndex] || 88;
  const spriteHeight = spriteWidth * PLAYER_WEAPON_SPRITE_LAYOUT.cellHeight /
    PLAYER_WEAPON_SPRITE_LAYOUT.cellWidth;
  const gripOffsets = [0.36, 0.38, 0.39, 0.40, 0.32, 0.39, 0.35];
  const pivotX = x + 14 + spriteWidth * (gripOffsets[selectedWeaponIndex] || 0.38);
  const pivotY = y - 50 + offsetY;
  const localAngle = Math.atan2(Math.sin(aim), (player.facing || 1) * Math.cos(aim));

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(localAngle + pose.angle);
  const left = -spriteWidth * (gripOffsets[selectedWeaponIndex] || 0.38) + pose.x;
  const top = -spriteHeight * 0.52 + pose.y;
  const drawn = weaponSpriteAtlas.draw(ctx, pose, left, top, spriteWidth, spriteHeight);
  if (drawn && selectedWeaponIndex === 4 && !(weapons?.[4]?.ammo > 0)) {
    // Empty Panzerfaust: keep the launcher body, but expose the hollow cup
    // instead of displaying a loaded shaped charge from the shared idle cell.
    ctx.fillStyle = '#11191b';
    ctx.beginPath(); ctx.ellipse(left + spriteWidth * .91, top + spriteHeight * .51,
      spriteWidth * .047, spriteHeight * .20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a0a99a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(left + spriteWidth * .91, top + spriteHeight * .51,
      spriteWidth * .047, spriteHeight * .20, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (drawn && selectedWeaponIndex === 0 && weapons?.[0]?.suppressed) {
    // The suppressor is a live attachment, not baked into a second pistol model.
    ctx.fillStyle = '#182124';
    ctx.fillRect(left + spriteWidth * .39, top + spriteHeight * .42, spriteWidth * .16, 5);
    ctx.fillStyle = '#76837c';
    ctx.fillRect(left + spriteWidth * .40, top + spriteHeight * .42, spriteWidth * .13, 1.5);
  }
  ctx.restore();
  if (!drawn) drawHeldWeaponVector(x, y, offsetY, options);
}

function drawWeaponPickupModel(index,x,y,scale=.32){
 sync();ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 // Canvas pickup rendering remains the original vector model; only the
 // explicitly selected experimental player mode uses the weapon PNG atlas.
 drawHeldWeapon(-39,50,0,{weaponIndex:index,pickup:true});ctx.restore();
}

function drawMuzzleFlash(f){
 // Tesla is weapon index 6; keep a complete palette entry for every weapon and
 // guard against malformed/legacy flash events so one cosmetic effect cannot
 // stop the whole render loop.
 const weapon=Number.isInteger(f?.weapon)?Math.max(0,Math.min(6,f.weapon)):0;
 const palettes=[['#fff2c7','#f5c36b'],['#d6fff0','#57dfb4'],['#f3fbff','#79b9f3'],
  ['#fff0ff','#bd8df0'],['#f8ffff','#69e8f4'],['#eaffff','#65dff6'],['#eaffff','#57dff7']];
 const lengths=[12,17,24,20,34,30,23],widths=[5,8,13,8,15,5,12];
 const palette=palettes[weapon]||palettes[0];
 const flashScale=f?.suppressed?.34:1;
 const len=(lengths[weapon]||12)*flashScale,wid=(widths[weapon]||5)*flashScale;
 const life=Number.isFinite(f?.life)?f.life:0,max=Number.isFinite(f?.max)&&f.max>0?f.max:1;
 const k=Math.max(0,Math.min(1,life/max));
 ctx.save();ctx.translate(Number(f?.x)||0,Number(f?.y)||0);ctx.rotate(Number(f?.angle)||0);ctx.globalAlpha=k;
 ctx.fillStyle=palette[1];ctx.beginPath();ctx.moveTo(0,-wid*.35);ctx.lineTo(len*.55,-wid);ctx.lineTo(len,0);ctx.lineTo(len*.55,wid);ctx.lineTo(0,wid*.35);ctx.closePath();ctx.fill();
 ctx.fillStyle=palette[0];ctx.fillRect(0,-wid*.22,len*.62,wid*.44);
 if(weapon===4||weapon===6){ctx.strokeStyle=weapon===6?'#91f4ff':'#b8fbff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(len*.35,0,wid*1.2,-1.1,1.1);ctx.stroke();}
 ctx.restore();
}

function drawProjectile(b){
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle||0);
 if(b.kind==='thrownStone'){
  if(b.launched===false){ctx.restore();return;}
  const rockW=Math.max(6,Number(b.w)||9),rockH=Math.max(5,Number(b.h)||8);
  ctx.shadowColor='#080a09';ctx.shadowBlur=5;ctx.shadowOffsetY=2;
  ctx.fillStyle='#595b53';ctx.beginPath();ctx.moveTo(-rockW*.55,rockH*.04);ctx.lineTo(-rockW*.34,-rockH*.48);ctx.lineTo(rockW*.12,-rockH*.58);ctx.lineTo(rockW*.55,-rockH*.22);ctx.lineTo(rockW*.48,rockH*.34);ctx.lineTo(rockW*.05,rockH*.56);ctx.lineTo(-rockW*.42,rockH*.38);ctx.closePath();ctx.fill();
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle='#242923';ctx.lineWidth=1.1;ctx.stroke();
  ctx.fillStyle='#8d8d80';ctx.beginPath();ctx.moveTo(-rockW*.27,-rockH*.25);ctx.lineTo(rockW*.08,-rockH*.47);ctx.lineTo(rockW*.34,-rockH*.19);ctx.lineTo(rockW*.03,-rockH*.06);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b0aa96';ctx.fillRect(-rockW*.19,-rockH*.18,rockW*.18,rockH*.1);
  ctx.restore();return;
 }
 if(b.kind==='panzerRocket'){
  ctx.shadowColor='#ff7a36';ctx.shadowBlur=13;
  // Afterburner and nozzle.
  ctx.fillStyle='#1c2627';ctx.fillRect(-31,-6,10,12);ctx.fillStyle='#65716b';ctx.fillRect(-29,-4,6,8);
  ctx.fillStyle='#f15b2b';ctx.beginPath();ctx.moveTo(-30,-4);ctx.lineTo(-47,0);ctx.lineTo(-30,4);ctx.closePath();ctx.fill();
  ctx.fillStyle='#ffc56a';ctx.beginPath();ctx.moveTo(-30,-2);ctx.lineTo(-41,0);ctx.lineTo(-30,2);ctx.closePath();ctx.fill();
  // Rocket motor tube and metallic seam rings.
  const body=ctx.createLinearGradient(0,-8,0,8);body.addColorStop(0,'#9ca89d');body.addColorStop(.3,'#52615b');body.addColorStop(.7,'#303c39');body.addColorStop(1,'#182226');
  ctx.fillStyle=body;ctx.fillRect(-23,-7,40,14);ctx.fillStyle='#c6c9b8';ctx.fillRect(-17,-8,25,2);ctx.fillStyle='#7f8c82';ctx.fillRect(-18,6,24,2);
  ctx.fillStyle='#202a2c';ctx.fillRect(-12,-8,3,16);ctx.fillRect(10,-8,3,16);
  // Four stabiliser vanes.
  ctx.fillStyle='#a35e38';ctx.beginPath();ctx.moveTo(-22,-6);ctx.lineTo(-28,-15);ctx.lineTo(-12,-12);ctx.lineTo(-8,-6);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(-22,6);ctx.lineTo(-28,15);ctx.lineTo(-12,12);ctx.lineTo(-8,6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#7d8c81';ctx.beginPath();ctx.moveTo(-18,-4);ctx.lineTo(-21,-11);ctx.lineTo(-9,-8);ctx.lineTo(-7,-4);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(-18,4);ctx.lineTo(-21,11);ctx.lineTo(-9,8);ctx.lineTo(-7,4);ctx.closePath();ctx.fill();
  // Shaped-charge warhead, copper fuse ring and nose cap.
  ctx.fillStyle='#c0b58e';ctx.beginPath();ctx.moveTo(15,-7);ctx.lineTo(25,-6);ctx.lineTo(33,0);ctx.lineTo(25,6);ctx.lineTo(15,7);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d69b47';ctx.beginPath();ctx.moveTo(25,-6);ctx.lineTo(35,0);ctx.lineTo(25,6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e8c77b';ctx.fillRect(13,-8,3,16);ctx.fillStyle='#f5e4a8';ctx.fillRect(32,-1,3,2);
  ctx.shadowBlur=0;ctx.restore();return;
 }
 if(b.thrown){ctx.fillStyle='#303a3d';ctx.fillRect(-18,-4,34,8);ctx.fillStyle='#aab4ae';ctx.fillRect(-7,-6,12,2);ctx.fillStyle='#61452f';ctx.fillRect(-19,-4,7,8);}
 else if(b.type===0){ctx.fillStyle='#e4e9dc';ctx.fillRect(-5,-1,10,2);ctx.fillStyle='#fff';ctx.fillRect(2,-1,3,2);}
 else if(b.type===1){ctx.fillStyle='#b5f6d8';ctx.fillRect(-7,-2,13,3);ctx.fillStyle='#effff3';ctx.fillRect(2,-1,5,1);}
 else if(b.type===2){ctx.fillStyle='#d6e8f6';ctx.beginPath();ctx.arc(0,0,3.1,0,Math.PI*2);ctx.fill();ctx.fillStyle='#83b9ec';ctx.beginPath();ctx.arc(-2,1,1.6,0,Math.PI*2);ctx.fill();}
 else if(b.type===3){ctx.fillStyle='#e5c7ff';ctx.fillRect(-10,-2,19,4);ctx.fillStyle='#fff';ctx.fillRect(2,-1,7,2);}
 else{ctx.fillStyle='#fff3bd';ctx.fillRect(-25,-4,50,8);ctx.fillStyle='#efb95d';ctx.fillRect(-38,-2,76,4);ctx.fillStyle='#fff';ctx.fillRect(-16,-2,42,4);}
 ctx.restore();
}

function drawEnemyProjectile(b){
 ctx.save();ctx.translate(b.x,b.y);
 if(b.type==='grenade'||b.type==='playergrenade'||b.type==='ssATGrenade'||b.type==='grenadierGrenade'){ctx.fillStyle=b.type==='playergrenade'?'#59664b':b.type==='ssATGrenade'?'#423d34':b.type==='grenadierGrenade'?'#726c53':'#65705b';ctx.beginPath();ctx.ellipse(0,0,b.type==='ssATGrenade'?9:7,b.type==='ssATGrenade'?10:8,.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle=(b.type==='ssATGrenade'||b.type==='grenadierGrenade')?'#d1b477':'#d6c18b';ctx.lineWidth=1.8;ctx.stroke();ctx.fillStyle='#aeb6a0';ctx.fillRect(-2,-10,5,3);ctx.strokeStyle='#d4c9a4';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(2,-8);ctx.lineTo(7,-12);ctx.lineTo(9,-10);ctx.stroke();if((b.type==='playergrenade'||b.type==='ssATGrenade'||b.type==='grenadierGrenade')&&Math.floor(gameClock*12)%2===0){ctx.fillStyle=b.type==='ssATGrenade'?'#ff7949':'#f4b85c';ctx.fillRect(-1,-12,3,3);}}
 else if(b.type==='acid'){const pulse=.75+.25*Math.sin(gameClock*26);ctx.shadowColor='#a8ed58';ctx.shadowBlur=18;ctx.fillStyle='rgba(133,205,63,.42)';ctx.beginPath();ctx.ellipse(-5,2,13,8,-.22,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a9d95d';ctx.beginPath();ctx.moveTo(-12,0);ctx.quadraticCurveTo(-8,-12,1,-8);ctx.quadraticCurveTo(14,-5,10,3);ctx.quadraticCurveTo(5,12,-4,8);ctx.closePath();ctx.fill();ctx.fillStyle='#f0ffad';ctx.beginPath();ctx.ellipse(-2,-3,4,3,-.4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#dcff87';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,10*pulse,.3,2.8);ctx.stroke();ctx.fillStyle='#c9f477';for(let i=0;i<3;i++){const a=gameClock*9+i*2.1;ctx.beginPath();ctx.arc(Math.cos(a)*12,Math.sin(a)*7,1.5,0,Math.PI*2);ctx.fill();}}
 else if(b.type==='uberBullet'){ctx.shadowColor='#ffb84f';ctx.shadowBlur=12;ctx.fillStyle='#ffbd55';ctx.fillRect(-7,-3,14,6);ctx.fillStyle='#fff0b5';ctx.fillRect(-3,-2,6,4);}
 else if(b.type==='knife'){ctx.rotate(Math.atan2(b.vy,b.vx));ctx.fillStyle='#252b2b';ctx.fillRect(-2,-2,7,4);ctx.fillStyle='#d8ddd5';ctx.beginPath();ctx.moveTo(3,-3);ctx.lineTo(15,0);ctx.lineTo(3,3);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();}
 else if(b.type==='energy'){ctx.fillStyle='#79d9e8';ctx.fillRect(-7,-3,14,6);ctx.fillStyle='#e4feff';ctx.fillRect(-2,-2,6,4);}
 else if(b.type==='beam'){ctx.fillStyle='#63d8ed';ctx.fillRect(-25,-7,50,14);ctx.fillStyle='#e4fbff';ctx.fillRect(-22,-2,43,4);}
  else if(b.type==='shotgunPellet'){ctx.shadowColor='#ffc77e';ctx.shadowBlur=8;ctx.fillStyle='#ffcf89';ctx.beginPath();ctx.arc(0,0,3.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff4d7';ctx.fillRect(-1,-1,3,2);}
  else if(b.type==='shieldRicochet'){ctx.rotate(Math.atan2(b.vy,b.vx));ctx.shadowColor=b.returnedToPlayer?'#ff6c4e':'#ffd27a';ctx.shadowBlur=12;ctx.fillStyle='#d9ded3';ctx.fillRect(-5,-2,10,4);ctx.fillStyle='#fff2bd';ctx.fillRect(1,-1,4,2);ctx.strokeStyle='#f5b760';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-2,-5);ctx.lineTo(2,5);ctx.stroke();}
  else if(b.type==='teslaPulse'){const r=170*Math.min(1,(b.age||0)/(b.maxLife||.46));ctx.strokeStyle='#9af6ff';ctx.lineWidth=5;ctx.globalAlpha=Math.max(0,b.life/(b.maxLife||.46));ctx.beginPath();ctx.ellipse(0,(b.floorY??GROUND)-b.y,r*.55,18,0,Math.PI,Math.PI*2);ctx.stroke();ctx.strokeStyle='#e8ffff';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<7;i++){const px=-r+i*r/3;ctx.moveTo(px,GROUND-b.y-8);ctx.lineTo(px+rand(-7,7),GROUND-b.y-rand(16,34));ctx.lineTo(px+rand(-10,10),GROUND-b.y-4);}ctx.stroke();}
  else if(b.type==='geist'){ctx.fillStyle='#9ee9df';ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#effffb';ctx.beginPath();ctx.arc(-2,-2,3,0,Math.PI*2);ctx.fill();}
 else{ctx.fillStyle='#ffca73';ctx.fillRect(-5,-2,10,5);ctx.fillStyle='#fff1bb';ctx.fillRect(-2,-2,4,2);}
 ctx.restore();
}
  return Object.freeze({ beginFrame() { frameActive = false; sync(); frameActive = true; }, endFrame() { frameActive = false; },      drawHeldWeapon( ...args ) { sync(); return drawHeldWeapon(...args); },
    getWeaponSpriteStatus() { return weaponSpriteAtlas.failed ? 'failed' : weaponSpriteAtlas.ready ? 'ready' : 'loading'; },
    onWeaponSpriteStatusChange(listener) {
      if (typeof listener !== 'function') return () => {};
      weaponSpriteStatusListener = listener;
      listener(Object.freeze({ ready: weaponSpriteAtlas.ready, failed: weaponSpriteAtlas.failed, src: weaponSpriteAtlas.src }));
      return () => { if (weaponSpriteStatusListener === listener) weaponSpriteStatusListener = () => {}; };
    },
    drawWeaponPickupModel( ...args ) { sync(); return drawWeaponPickupModel(...args); },
    drawMuzzleFlash( ...args ) { sync(); return drawMuzzleFlash(...args); },
    drawProjectile( ...args ) { sync(); return drawProjectile(...args); },
    drawEnemyProjectile( ...args ) { sync(); return drawEnemyProjectile(...args); } });
}

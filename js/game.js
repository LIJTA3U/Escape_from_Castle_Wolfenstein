import { weapons as GAME_WEAPONS, enemyTypes as GAME_ENEMY_TYPES } from './modules/game-config.js';
import { drawUberMutantSprite } from './modules/uber-mutant-renderer.js';
import { createAudioSystem } from './modules/audio-system.js';
import { sweptRect } from './modules/geometry.js';
import { getSearchlightPose, pointInSearchlight } from './modules/spotlight-system.js';
import { classifyEnemyHit } from './modules/combat-hitboxes.js';
import { advancePlayerProjectile, advanceEnemyProjectile } from './modules/projectile-system.js';
import { createEnemyAttackProjectiles } from './modules/enemy-attack-system.js';
import { createBuildingBlueprint, chooseBuildingType } from './modules/building-generation.js';
import { collectBlastTargets } from './modules/explosion-system.js';
import { getPeekState, getPlayerCombatBox, isCoveredFromEnemy, resolveActorCoverCollision, findPlayerCover, pointBlockedByCover, segmentBlockedByCover } from './modules/cover-system.js';
import { getObstacleDimensions, createVerticalCover } from './modules/world-generation.js';
import { evaluateEnemyAwareness, advanceEnemyInvestigation } from './modules/enemy-ai.js';
import { createPlayerState } from './modules/player-state.js';
import { createStairTravel, advanceStairTraversal as advancePlayerStairTraversal, advanceLadderTraversal, getPlayerRenderPose } from './modules/player-controller.js';
import { applyDamage, claimDeath } from './modules/damage-system.js';
import { getPlayerMuzzlePose, createPlayerProjectiles } from './modules/player-combat.js';
import { buildHudSnapshot } from './modules/hud-system.js';
import { bindTouchInput } from './modules/touch-input.js';

(()=>{
'use strict';
const canvas=document.getElementById('game');let ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
const W=1280,H=720,GROUND=590,PLAYER_X=210;
const $=id=>document.getElementById(id);
let state='start',last=0,keys=Object.create(null),soundOn=true,audio=null;
let mouseAim=null,mouseAimActive=false,frameAccumulator=0,gameClock=0,hudTimer=0,backgroundCanvas=null,nextBuildingDistance=520,buildingSerial=1;
let distance=0,score=0,worldSpeed=0,worldOffset=0,runCharge=0,spawnTimer=1.4,coverTimer=3.1,healthNext=520,flash=0,shake=0;
let enemies=[],covers=[],obstacles=[],pickups=[],bullets=[],enemyBullets=[],hazards=[],particles=[],muzzleFlashes=[],visualFx=[],drops=[],buildings=[],unlocked=[true,false,false,false,false,false,false];
let player=createPlayerState({x:PLAYER_X,y:GROUND}),weaponIndex=0,attackCooldown=0,meleeCooldown=0,damageCooldown=0,notice='';
const PANZER_BLAST_RADIUS=146;
const weapons=GAME_WEAPONS;
;
const enemyTypes=GAME_ENEMY_TYPES;
;
function reset(){player=createPlayerState({x:PLAYER_X,y:GROUND});distance=0;score=0;worldSpeed=0;worldOffset=0;runCharge=0;spawnTimer=1.2;coverTimer=2.5;healthNext=520;nextBuildingDistance=520;buildingSerial=1;flash=0;shake=0;enemies=[];covers=[];obstacles=[];pickups=[];bullets=[];enemyBullets=[];hazards=[];particles=[];muzzleFlashes=[];visualFx=[];drops=[];buildings=[];unlocked=[true,false,false,false,false,false,false];weaponIndex=0;mouseAim=null;mouseAimActive=false;keys=Object.create(null);weapons.forEach((w,i)=>{w.ammo=w.mag;w.reloads=(i===1||i===6)?2:((i===4||i===5)?0:4)});attackCooldown=meleeCooldown=damageCooldown=0;gameClock=0;frameAccumulator=0;hudTimer=0;notice='';state='playing';updateHud()}
const audioSystem=createAudioSystem(()=>soundOn);
function ensureAudio(){audio=audioSystem.ensure()}
function tone(freq=220,duration=.08,type='square',vol=.035){audioSystem.tone(freq,duration,type==='metal'?'square':type,vol)}
function sweepTone(from,to,duration,type='sawtooth',vol=.025,delay=0){audioSystem.sweep(from,to,duration,type,vol,delay)}
function sfxShot(kind=0){sweepTone(kind===2?105:kind===3?185:145,kind===2?42:65,.075,'sawtooth',.035);sweepTone(900,180,.045,'triangle',.014,.006)}
function sfxTesla(){for(let i=0;i<4;i++){sweepTone(120+rand(0,90),520+rand(0,320),.09,'sawtooth',.018,i*.065);sweepTone(1500,420,.045,'square',.009,i*.065)}}
function sfxGeist(){sweepTone(900,180,.24,'sine',.025);sweepTone(220,880,.18,'triangle',.017,.06);sweepTone(1700,620,.12,'sine',.009,.12)}
function sfxGold(){sweepTone(620,980,.16,'sine',.025);sweepTone(880,1320,.19,'triangle',.018,.11);sweepTone(1320,1760,.22,'sine',.012,.22)}
function sfxDoor(){tone(92,.16,'square',.045);sweepTone(180,72,.24,'sawtooth',.025,.04);tone(420,.045,'square',.018)}
function sfxHeadshot(){sweepTone(980,260,.11,'triangle',.04);tone(1450,.045,'sine',.018,.025)}
function sfxLauncher() {
    sweepTone(125, 48, 0.28, 'sawtooth', 0.065);
    sweepTone(480, 105, 0.20, 'square', 0.025, 0.035);
    sweepTone(75, 32, 0.38, 'triangle', 0.055, 0.025);
    sweepTone(1100, 220, 0.15, 'sawtooth', 0.018, 0.04);
}


function killEnemy(e,source='weapon'){
 if(!claimDeath(e))return false;
 score+=e.type===7?22:e.type===9?42:e.type>=5?35:e.type>=3?25:15;
 addParticles(e.x+e.w*.5,(e.floorY??GROUND)-e.h*.5,enemyTypes[e.type].color,12);
 if(e.buildingId){
  const room=buildings.find(b=>b.id===e.buildingId);
  if(room){room.remaining=Math.max(0,(room.remaining??0)-1);
   if(room.remaining===0&&!room.rewarded){room.rewarded=true;score+=500;notice='РУИНЫ ЗАЧИЩЕНЫ · БОНУС +500';sfxGold();addParticles(room.x+room.w*.5,(room.floorYs[1]??GROUND)-45,'#f5d47b',20);}
  }
 }else if(e.type!==11){
  const roll=Math.random();
  if(roll<.16)pickups.push({x:e.x+rand(-8,12),y:(e.floorY??GROUND)-rand(42,95),w:30,h:30,kind:'grenade',bob:rand(0,6)});
  else if(roll<.21&&!pickups.some(p=>Math.abs(p.x-e.x)<95))pickups.push({x:e.x,y:(e.floorY??GROUND)-rand(48,105),w:30,h:30,kind:'weapon',weapon:1+Math.floor(Math.random()*5),bob:rand(0,6)});
  else if(roll<.48&&!pickups.some(p=>Math.abs(p.x-e.x)<95)){const r=Math.random();pickups.push({x:e.x,y:(e.floorY??GROUND)-rand(48,105),w:30,h:30,kind:r<.58?'ammo':r<.82?'health':'armor',bob:rand(0,6)});}
 }
 if(e.type===11&&!e.uberDeathDrops){
  e.uberDeathDrops=true;const floor=e.floorY??GROUND;
  pickups.push({x:e.x+12,y:floor-54,w:30,h:30,kind:'health',bob:0},{x:e.x+62,y:floor-62,w:30,h:30,kind:'armor',bob:1});
  score+=5000;addParticles(e.x+e.w*.5,floor-90,'#b34ce0',34);addParticles(e.x+e.w*.5,floor-65,'#e4c6ff',18);
  visualFx.push({kind:'uberDeath',x:e.x+e.w*.5,y:floor-80,life:2,max:2},{kind:'uberDeathCore',x:e.x+e.w*.5,y:floor-105,life:1.25,max:1.25});
  flash=Math.max(flash,.08);sweepTone(240,42,.65,'sawtooth',.07);notice='UBERMUTANT УНИЧТОЖЕН · ЖИЗНЬ + БРОНЯ';
 }
 return true;
}

function damageEnemy(e,amount,source='weapon'){
 const result=applyDamage(e,amount);
 if(result.lethal)killEnemy(e,source);
 return result;
}

function rand(a,b){return a+Math.random()*(b-a)}
function rectHit(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function playerBox(){return getPlayerCombatBox(player,player.peekState||{active:false,offsetX:0})}
function playerRenderX(){return getPlayerRenderPose(player,GROUND).x}
function addParticles(x,y,color,n=8){const cap=180;if(particles.length>cap)particles.splice(0,particles.length-cap);for(let i=0;i<Math.min(n,cap-particles.length);i++)particles.push({x,y,vx:rand(-3,3),vy:rand(-4,1),life:rand(.25,.65),max:.65,color,size:rand(2,5)})}
function chooseEnemyType(){
 const d=distance;
 if(d>900&&Math.random()<.018)return 10; // Geist rare-spawn chance
 if(d>900&&Math.random()<.018)return 11; // Ubermutant gets the same independent rare-spawn chance
 if(d>1500&&Math.random()<Math.min(.16,.035+d/26000))return 9; // Lopers are uncommon shock units.
 if(d>1000&&Math.random()<Math.min(.22,.08+d/18000))return 8;
 const pool=d<350?[0,0,0,1,2,3,7]:d<1100?[0,0,1,2,3,4,5,7]:[0,1,2,3,3,4,4,5,6,7,8,9];
 return pool[Math.floor(Math.random()*pool.length)];
}
function spawnEnemy(offset=70,forcedType=null,meta={}){
 const t=forcedType===null?chooseEnemyType():forcedType,dog=t===7,looper=t===9,geist=t===10,uber=t===11;
 if(geist&&enemies.filter(e=>e.type===10&&!e.dead).length>=2)return null;
 if(uber&&enemies.some(e=>e.type===11&&!e.dead))return null;
 const buildingId=meta.buildingId??null,floorY=meta.floorY??GROUND;
 if(buildingId&&enemies.filter(e=>!e.dead&&e.buildingId===buildingId).length>=6)return null;
 let x=meta.x??(W+offset);
 // Never place two living actors at the same position or within their collision silhouettes.
 const minGap=buildingId?80:112;
 const roomForSpawn=buildingId?buildings.find(b=>b.id===buildingId):null;
 const insideDoor=candidate=>!!roomForSpawn&&(roomForSpawn.doors||[]).some(d=>d.floor===(floorY<GROUND-10?1:0)&&Math.abs(candidate+28-(roomForSpawn.x+d.x))<52);
 if(insideDoor(x)){
   const candidates=buildingId?[roomForSpawn.x+125,roomForSpawn.x+205,roomForSpawn.x+390,roomForSpawn.x+490,roomForSpawn.x+roomForSpawn.w-125]:[];
   const safe=candidates.find(v=>!insideDoor(v));
   if(safe==null)return null;x=safe;
 }
 const occupiedAt=candidate=>insideDoor(candidate)||enemies.some(e=>!e.dead&&e.buildingId===buildingId&&Math.abs((e.floorY??GROUND)-floorY)<58&&Math.abs((e.x+e.w*.5)-(candidate+28))<minGap);
 if(occupiedAt(x)){
  let placed=false;
  for(let n=1;n<=9;n++){
   const step=Math.ceil(n/2)*minGap,dir=n%2===1?1:-1,candidate=x+step*dir;
   const room=buildingId?buildings.find(b=>b.id===buildingId):null;
   if(room&&(candidate<room.x+32||candidate>room.x+room.w-90))continue;
   if(!occupiedAt(candidate)){x=candidate;placed=true;break;}
  }
  if(!placed)return null;
 }
 if(!meta.ignoreCap){
  const nearby=enemies.reduce((n,e)=>n+(!e.dead&&!e.buildingId&&Math.abs(e.x-x)<260&&Math.abs((e.floorY??GROUND)-floorY)<85?1:0),0);
  if(nearby>=4)return null;
  if(enemies.some(e=>!e.dead&&!e.buildingId&&Math.abs((e.floorY??GROUND)-floorY)<58&&Math.abs(e.x-x)<minGap))return null;
 }
 const size=t===6?1.15:t===3?1.08:looper?1.12:geist?1:uber?1.42:1;
 const e={x,y:floorY,floorY,w:dog?70:looper?78:geist?32:uber?112:t===8?69:[0,1,2].includes(t)?62:56,h:dog?64:looper?126:geist?30.45:uber?154:[0,1,2,8].includes(t)?91:(enemyTypes[t].kind==='robot'?108:enemyTypes[t].kind==='mutant'?105:86),type:t,hp:enemyTypes[t].hp,maxHp:enemyTypes[t].hp,aim:0,fireCooldown:rand(.25,.95),stun:0,dead:false,hit:0,runPhase:rand(0,6),walkBlend:0,attackPending:false,attackTimer:0,attackPhase:rand(0,6),meleeWindup:0,meleeCooldown:rand(.4,1.1),size,buildingId,leapCooldown:rand(.7,1.8),leaping:false,leapTime:0,teslaCooldown:rand(.65,1.5),charging:false,chargeTimer:0,diving:false,diveTime:0,diveCooldown:rand(.7,1.3),diveHit:false,flightPhase:rand(0,6),dogState:'approach',dogWindup:0,dogLeap:0,dogLatch:0,dogBite:0,uberRage:false,uberKnifeCooldown:0,uberBurstCount:0,uberApproach:false,uberOverheadTimer:0,uberOverheadHit:false,uberDeathDrops:false};
 enemies.push(e);return e;
}
function spawnBuilding() {
    const id = buildingSerial++;
    const buildingType = chooseBuildingType();
    const single = buildingType === 2;

    const x = W + 220;

    const b = createBuildingBlueprint(
        id,
        x,
        buildingType,
        GROUND
    );

    const w = b.w;
    const floorYs = b.floorYs;

    buildings.push(b);

    let spawned = 0;

    if (single) {
        // Одноэтажное здание:
        // ровно три защитника, включая гарантированного мутанта.

        const mutantTypes = [3, 4];
        const otherTypes = [0, 1, 2, 3, 4, 8];

        const guaranteedMutant =
            mutantTypes[
                Math.floor(Math.random() * mutantTypes.length)
            ];

        const types = [
            guaranteedMutant,
            otherTypes[Math.floor(Math.random() * otherTypes.length)],
            otherTypes[Math.floor(Math.random() * otherTypes.length)]
        ];

        const slots = [130, 445, 535];

        for (let i = 0; i < 3; i++) {
            const e = spawnEnemy(0, types[i], {
                x: x + slots[i],
                floorY: GROUND,
                buildingId: id,
                ignoreCap: true
            });

            if (e) {
                e.garrison = true;
                spawned++;
            }
        }

        pickups.push({
            x: x + 220,
            y: GROUND - 45,
            w: 28,
            h: 28,
            kind: 'ammo',
            bob: rand(0, 6),
            buildingId: id
        });

        notice =
            'ОДНОЭТАЖНЫЙ БЛОК · ДО 3 ЗАЩИТНИКОВ · МУТАНТЫ ОБНАРУЖЕНЫ';

    } else {
        const total = buildingType === 1 ? 6 : 5;
        const humanCount = total - 1;

        const humanTypes = buildingType === 1
            ? [1, 2, 8, 0, 1]
            : buildingType === 3
                ? [0, 3, 8, 2]
                : buildingType === 4
                    ? [1, 2, 8, 4]
                    : [0, 1, 2, 8];

        const slots = buildingType === 3
            ? [{ dx: 120, floor: 0 }, { dx: 365, floor: 0 }, { dx: 630, floor: 0 }, { dx: 180, floor: 1 }, { dx: 500, floor: 1 }]
            : buildingType === 4
                ? [{ dx: 145, floor: 0 }, { dx: 430, floor: 0 }, { dx: 760, floor: 0 }, { dx: 225, floor: 1 }, { dx: 650, floor: 1 }]
                : [{ dx: 92, floor: 0 }, { dx: 330, floor: 0 }, { dx: 560, floor: 0 }, { dx: 205, floor: 1 }, { dx: 455, floor: 1 }];

        const garrison = slots
            .slice(0, humanCount)
            .map(slot => ({
                type: humanTypes[
                    Math.floor(Math.random() * humanTypes.length)
                ],
                ...slot
            }));

        // Гарантированный мутант на втором этаже.
        garrison.push({
            type: 3,
            dx: w - 145,
            floor: 1
        });

        for (const g of garrison) {
            const e = spawnEnemy(0, g.type, {
                x: x + g.dx,
                floorY: floorYs[g.floor],
                buildingId: id,
                ignoreCap: true
            });

            if (e) {
                e.garrison = true;
                spawned++;
            }
        }

        pickups.push({
            x: x + 170,
            y: GROUND - 48,
            w: 28,
            h: 28,
            kind: 'health',
            bob: rand(0, 6),
            buildingId: id
        });

        pickups.push({
            x: x + 360,
            y: floorYs[1] - 48,
            w: 28,
            h: 28,
            kind: 'ammo',
            bob: rand(0, 6),
            buildingId: id
        });

        notice =
            (buildingType === 1 ? 'ПРОМЫШЛЕННЫЙ КОРПУС' : buildingType === 3 ? 'ГОТИЧЕСКАЯ ЧАСОВНЯ' : buildingType === 4 ? 'КОМАНДНЫЙ СКЛЕП' : 'КАЗАРМЫ')
            + ' · ' + spawned + ' ЗАЩИТНИКОВ';
    }

    b.remaining = spawned;

    const roll = Math.random();

    const treasure = roll < 0.34
        ? { kind: 'gold', value: 250 }
        : roll < 0.67
            ? { kind: 'gold_idol', value: 420 }
            : { kind: 'gold_watch', value: 540 };

    pickups.push({
        x: x + w * 0.58,
        y: floorYs[0] - 48,
        w: 30,
        h: 30,
        ...treasure,
        bob: rand(0, 6),
        buildingId: id
    });
}
// Browser-console debug helpers. Examples: WolfGame.spawnEnemy('ss'), WolfGame.spawnEnemy(3), WolfGame.spawnWeapon('shotgun').
window.WolfGame=window.WolfGame||{};
window.WolfGame.spawnEnemy=function(kind='wehrmacht',xOffset=90){const names={wehrmacht:0,infantry:0,assault:1,scout:2,ss:8,grenadier:3,hunter:4,robot:5,heavyRobot:6,dog:7,looper:9,geist:10,uber:11,ubermutant:11};const type=typeof kind==='number'?kind:(names[String(kind).toLowerCase()]??0);if(type<0||type>=enemyTypes.length)throw new Error('Unknown enemy type: '+kind);const e=spawnEnemy(xOffset,type);if(e){e.alerted=true;e.facingPlayer=true;}return e;};
window.WolfGame.spawnWeapon=function(kind='shotgun',xOffset=95){const names={pistol:0,luger:0,mp40:1,machinegun:1,shotgun:2,rifle:3,panzerfaust:4,rail:5,railcannon:5,tesla:6};const index=typeof kind==='number'?kind:(names[String(kind).toLowerCase()]??weapons.findIndex(w=>w.name.toLowerCase().includes(String(kind).toLowerCase())));if(index<0||index>=weapons.length)throw new Error('Unknown weapon: '+kind);const item={x:W+xOffset,y:GROUND-75,w:30,h:30,kind:'weapon',weapon:index,bob:0};pickups.push(item);return item;};
window.WolfGame.list=function(){return {enemies:enemyTypes.map((e,i)=>({id:i,name:e.name||e.kind})),weapons:weapons.map((w,i)=>({id:i,name:w.name}))};};
function interactDoor(){
 const floor=player.floorIndex,pX=player.x+player.w*.5;
 let nearbyChest=null,chestDistance=78;
 for(const b of buildings)for(const chest of (b.chests||[])){
  if(chest.opened||chest.floor!==floor)continue;
  const cx=b.x+chest.x,fy=chest.floor===1?b.floorYs[1]:GROUND;
  const d=Math.abs(cx-pX);
  if(d<chestDistance&&Math.abs(player.y-fy)<48){nearbyChest={b,chest,x:cx,y:fy};chestDistance=d;}
 }
 if(nearbyChest){
  nearbyChest.chest.opened=true;
  const roll=Math.random(),kind=roll<.32?'ammo':roll<.53?'health':roll<.72?'armor':roll<.88?'grenade':'gold';
  pickups.push({x:nearbyChest.x-14,y:nearbyChest.y-48,w:28,h:28,kind,value:kind==='gold'?180:undefined,bob:0,buildingId:nearbyChest.b.id});
  sfxDoor();addParticles(nearbyChest.x,nearbyChest.y-20,'#e3bf78',12);
  visualFx.push({kind:'chestSpark',x:nearbyChest.x,y:nearbyChest.y-22,life:.5,max:.5});
  notice='СУНДУК ОТКРЫТ · ДОБЫЧА ВЫПАЛА';return;
 }
 let best=null,bestDist=76;
 for(const b of buildings)for(const d of (b.doors||[])){if(d.floor!==floor)continue;const dx=b.x+d.x,dist=Math.abs(dx+20-pX);if(dist<bestDist&&Math.abs(player.y-(floor?GROUND-145:GROUND))<45){best={b,d,dx};bestDist=dist;}}
 if(!best){notice='НЕТ ДВЕРИ РЯДОМ';return;}
 best.d.open=!best.d.open;sfxDoor();addParticles(best.dx+18,floor?GROUND-175:GROUND-30,'#c5b18b',8);visualFx.push({kind:'doorDust',x:best.dx+20,y:floor?GROUND-180:GROUND-65,life:.3,max:.3});notice=best.d.open?'ДВЕРЬ ОТКРЫТА':'ДВЕРЬ ЗАКРЫТА';
}
function tryClimb(){
 if(player.climbTargetY!==null||player.stairBuildingId)return;
 const px=player.x+player.w*.5;
 const b=buildings.find(v=>{if(v.singleStorey)return false;const local=px-v.x;return v.x<px+110&&v.x+v.w>px-110&&((local>=v.stairStart-62&&local<=v.stairEnd+62)||Math.abs(local-v.ladderOffset)<38)});
 if(!b){notice='ПОДОЙДИ К ЛЕСТНИЦЕ ИЛИ СТУПЕНЯМ';return;}
 const local=px-b.x;
 if(local>=b.stairStart-62&&local<=b.stairEnd+62){
   const center=Math.max(b.stairStart+4,Math.min(b.stairEnd-4,local));
   player.x=center-player.w*.5;
   player.stairBuildingId=b.id;
   player.stairTravel=createStairTravel(player,b,GROUND,1.05);
   player.stairProgress=0;
   player.onGround=true;player.vy=0;worldSpeed=0;
   notice=player.floorIndex===1?'СПУСК ПО СТУПЕНЯМ':'ПОДЪЁМ ПО СТУПЕНЯМ';return;
  }
 const onUpper=player.floorIndex===1||player.y<GROUND-60||Math.abs(player.y-b.floorYs[1])<48;const target=onUpper?GROUND:b.floorYs[1];player.x=b.x+b.ladderOffset-player.w*.5;player.climbTargetY=target;player.onGround=false;player.vy=0;player.climbBuildingId=b.id;notice=onUpper?'СПУСК ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ':'ПОДЪЁМ ПО СЛУЖЕБНОЙ ЛЕСТНИЦЕ';
}
function tryDescend(){
 if(player.stairBuildingId){notice='ВЫ УЖЕ НА ЛЕСТНИЦЕ';return;}
 if(player.climbTargetY!==null){notice='ЗАВЕРШИТЕ ТЕКУЩИЙ ПЕРЕХОД';return;}
 const b=buildings.find(b=>!b.singleStorey&&player.floorIndex===1&&Math.abs(player.y-b.floorYs[1])<45);
 if(!b){notice='НЕТ ДОСТУПНОЙ ЛЕСТНИЦЫ';return;}
 // Start at the upper end and let the same explicit traversal state drive Z and W transitions.
 player.x=b.x+b.stairEnd-player.w*.5;
 player.stairBuildingId=b.id;
 player.stairTravel=createStairTravel(player,b,GROUND,1.05);
 player.stairProgress=0;
 player.floorIndex=1;player.onGround=true;player.vy=0;player.climbTargetY=null;
 notice='СПУСК ПО СТУПЕНЯМ';
}
function updateStairTraversal(dt=0){
 if(!player.stairBuildingId)return;
 const b=buildings.find(v=>v.id===player.stairBuildingId);
 const result=advancePlayerStairTraversal(player,b,dt,GROUND);
 if(result.completed)notice=player.floorIndex?'ВЫ ПОДНЯЛИСЬ НА ВТОРОЙ ЭТАЖ':'СПУСК ЗАВЕРШЁН';
}

function spawnAreaClear(x,w,gap=0){
 // Keep the world busy: reject actual intersections, not broad empty safety corridors.
 const overlaps=o=>x-gap<o.x+o.w&&x+w+gap>o.x;
 if(obstacles.some(o=>o.type==='bypass_route'&&overlaps(o)))return false;
 if(obstacles.some(o=>o.type!=='bypass_route'&&overlaps(o)))return false;
 if(covers.some(overlaps))return false;
 // Keep the approach/exit doors of searchlights and radio masts unobstructed.
 if(obstacles.some(o=>(o.type==='searchlight'||o.type==='signal_mast')&&x<o.x+o.w+118&&x+w>o.x-118))return false;
 return true;
}
function spawnCover(offset=rand(20,130)){
 const roll=Math.random(),bunker=roll<.14,bush=!bunker&&roll<.48,high=!bunker&&!bush&&Math.random()<.38;
 const w=bunker?136:(bush?92:(high?82:70)),x=W+offset;
 if(buildings.some(b=>x<b.x+b.w&&x+w>b.x)||!spawnAreaClear(x,w,8))return false;
 covers.push({x,y:GROUND,w,h:bunker?68:(bush?68:(high?118:48)),high:high||bunker,blocksActors:true,blocksProjectiles:true,blocksSight:true,kind:bunker?'полевая огневая ниша':bush?'кусты':high?'бетонный блок':'низкий ящик',bunker,bush});return true;
}
function spawnObstacle(offset=rand(30,100),forcedType=null){
 const spawnX=W+offset;
 const d=distance;let type=forcedType;
 if(!type){const r=Math.random();if(d>430&&r<.095)type='bonus_platform';else{const pool=d<250?['barrel','debris','barbed','mine','concrete','flame','overhang','sandbag']:['barrel','debris','barbed','mine','electric','concrete','flame','overhang','pillar','caltrops','searchlight','stone_sentinel','signal_mast','halftrack','sandbag','gothic_column','reliquary_arch'];type=pool[Math.floor(Math.random()*pool.length)];}}
 const [w,h]=getObstacleDimensions(type),spawnAt=W+offset;const platformY=type==='bonus_platform'?GROUND-148:null;
 if(!spawnAreaClear(spawnAt,w,(type==='searchlight'||type==='signal_mast')?28:8))return false;
 const phase=rand(0,Math.PI*2);
 const verticalCover=createVerticalCover(type,spawnAt,[w,h],phase);
 if(verticalCover){covers.push(verticalCover);return true;}
 const placedObstacle={x:spawnAt,y:GROUND,w,h,type,platformY,phase,active:true,triggered:false,hp:type==='searchlight'?2:undefined,dead:false};
 obstacles.push(placedObstacle);
 if(type==='searchlight'||type==='signal_mast'){
  // Reserve a clean run-in/run-out corridor but retain the tower itself.
  const clearL=spawnAt-245,clearR=spawnAt+w+245;
  obstacles=obstacles.filter(o=>o===placedObstacle||o.type==='bypass_route'||o.x+o.w<clearL||o.x>clearR);
  covers=covers.filter(c=>c.x+c.w<clearL||c.x>clearR);
  const routeW=w+490;
  obstacles.push({id:'route-'+Math.floor(Math.random()*1e9),x:spawnAt-245,y:GROUND,w:routeW,h:145,type:'bypass_route',platformY:GROUND-145,linkedType:type,phase:rand(0,6),active:true});
 }
 return true;
}
function spawnEncounter(){
 // Small encounter templates plus a hard spatial cap prevent five enemies piling into one spot.
 const difficulty=Math.min(1,distance/2200),pattern=Math.floor(Math.random()*(distance<450?4:7));
 if(pattern===0){spawnEnemy();if(Math.random()<.45+difficulty*.15)spawnObstacle(rand(260,370));}
 else if(pattern===1){const t=chooseEnemyType();spawnEnemy(80,t);spawnEnemy(310,Math.random()<.22?7:chooseEnemyType());}
 else if(pattern===2){spawnObstacle(55);spawnObstacle(235,Math.random()<.5?'barbed':'debris');if(Math.random()<.35)spawnEnemy(430);}
 else if(pattern===3){spawnEnemy(90,7);spawnObstacle(330,'mine');}
 else if(pattern===4){spawnEnemy(80,Math.random()<.55?8:chooseEnemyType());spawnObstacle(300,Math.random()<.5?'electric':'barbed');}
 else if(pattern===5){spawnEnemy(70,3);spawnEnemy(300,Math.random()<.5?5:4);spawnObstacle(520,'mine');}
 else {spawnEnemy(75,9);spawnEnemy(325,Math.random()<.5?8:1);spawnObstacle(540,'flame');}
}
function spawnPickup(forcedKind=null){
 const r=Math.random(),unlockedCount=unlocked.filter(Boolean).length;
 let kind=forcedKind||(r<.14?'health':r<.48?'ammo':r<.61?'armor':r<(.81+Math.max(0,4-unlockedCount)*.035)?'weapon':'grenade');
 const x=W+80;
 if(pickups.some(p=>Math.abs((p.x+p.w*.5)-(x+15))<105)||
    obstacles.some(o=>o.type!=='bypass_route'&&x<o.x+o.w+35&&x+30>o.x-35))return false;
 const candidates=[1,2,3,4,5].filter(i=>!unlocked[i]);
 const weapon=candidates.length?candidates[Math.floor(Math.random()*candidates.length)]:[1,2,3,5][Math.floor(Math.random()*4)];
 pickups.push({x,y:GROUND-rand(48,112),w:30,h:30,kind,weapon,bob:rand(0,6)});return true;
}

function pointBlockedByClosedDoor(x,y,floorY){
 for(const b of buildings){for(const d of (b.doors||[])){if(d.open)continue;const doorFloor=d.floor===0?GROUND:GROUND-145;if(Math.abs(doorFloor-floorY)>54)continue;const dx=b.x+d.x-21;if(x>=dx&&x<=dx+42&&y>=doorFloor-78&&y<=doorFloor+4)return true;}}
 return false;
}
function segmentBlockedByClosedDoor(x1,y1,x2,y2,floorY){
 const steps=Math.max(2,Math.ceil(Math.abs(x2-x1)/8));for(let i=0;i<=steps;i++){const t=i/steps;if(pointBlockedByClosedDoor(x1+(x2-x1)*t,y1+(y2-y1)*t,floorY))return true;}return false;
}
function pointBlockedByBuildingGeometry(x,y){
 for(const b of buildings){
  const top=b.top??GROUND-250,upper=b.floorYs?.[1];
  if(y<top||y>GROUND)continue;
  const wall= b.geometry?.outerWall??28;
  if(y>=top+8){
   const atLeftWall=x>=b.x&&x<=b.x+wall,atRightWall=x>=b.x+b.w-wall&&x<=b.x+b.w;
   if(atLeftWall||atRightWall){
    const inOpenOuterDoor=(b.doors||[]).some(d=>d.outer&&d.open&&y>=(d.floor===1?(b.floorYs[1]??GROUND):GROUND)-82&&y<=(d.floor===1?(b.floorYs[1]??GROUND):GROUND)+5&&Math.abs(x-(b.x+d.x))<=66);
    if(!inOpenOuterDoor)return true;
   }
  }
  if(upper!=null){
   if(x>=b.x+26&&x<=b.x+b.w-26&&y>=upper&&y<=upper+12)return true;
   for(const local of (b.lowerDividers||[]))if(Math.abs(x-(b.x+local))<=6&&y>=upper+17&&y<=GROUND-96)return true;
   for(const local of (b.upperDividers||[]))if(Math.abs(x-(b.x+local))<=6&&y>=top+18&&y<=upper-94)return true;
  }
 }
 return false;
}
function traceWorldImpact(x1,y1,x2,y2,floorY=GROUND,halfWidth=0,halfHeight=0,excludeObstacle=null){
 const length=Math.hypot(x2-x1,y2-y1),steps=Math.max(2,Math.ceil(length/5));
 for(let i=1;i<=steps;i++){
  const t=i/steps,x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;
  const left=x-halfWidth, right=x+halfWidth, top=y-halfHeight, bottom=y+halfHeight;
  const coverBlocked=pointBlockedByCover(x,y,covers,{groundY:GROUND,floorY,halfWidth,halfHeight});
  if(coverBlocked)return {x,y,kind:'cover',object:covers.find(c=>c.blocksProjectiles!==false&&right>=c.x&&left<=c.x+c.w&&bottom>=GROUND-c.h&&top<=GROUND)||null};
  const obstacle=obstacles.find(o=>{
   if(o===excludeObstacle||o.dead||['bypass_route','bonus_platform'].includes(o.type))return false;
   const ob=o.type==='overhang'?{x:o.x,y:GROUND-148,w:o.w,h:54}:{x:o.x,y:GROUND-o.h,w:o.w,h:o.h};
   return right>=ob.x&&left<=ob.x+ob.w&&bottom>=ob.y&&top<=ob.y+ob.h;
  });
  if(obstacle)return {x,y,kind:'obstacle',object:obstacle};
  if(pointBlockedByClosedDoor(x,y,floorY))return {x,y,kind:'door',object:null};
  if(pointBlockedByBuildingGeometry(x,y))return {x,y,kind:'building',object:null};
 }
 return null;
}
function segmentBlockedByWorld(x1,y1,x2,y2,floorY,excludeObstacle=null){
 return !!traceWorldImpact(x1,y1,x2,y2,floorY,0,0,excludeObstacle);
}
function sfxPanzerLoad(){sweepTone(420,185,.19,'metal',.028);tone(680,.035,'square',.012,.06);}
function sfxRocketFlight(){sweepTone(260,105,.32,'sawtooth',.019);sweepTone(720,330,.24,'triangle',.009,.04);}
function sfxRocketImpact(){sweepTone(380,74,.12,'triangle',.038);tone(58,.15,'square',.026);}
function sfxExplosion(){sweepTone(92,28,.46,'sawtooth',.075);sweepTone(420,58,.32,'triangle',.035,.018);tone(48,.38,'square',.05);}
function detonatePanzerRocket(rocket){
 if(!rocket||rocket.exploded)return false;
 rocket.exploded=true;rocket.life=0;sfxRocketImpact();
 const x=rocket.x,y=rocket.y,floorY=rocket.floorY??GROUND;
 visualFx.push(
  {kind:'blast',x,y,life:.66,max:.66,radius:PANZER_BLAST_RADIUS},
  {kind:'rocketFireball',x,y,life:.34,max:.34,radius:54},
  {kind:'rocketSmoke',x:x-5,y:y+4,vx:-.65,vy:-.35,life:.82,max:.82,radius:24},
  {kind:'rocketSmoke',x:x+8,y:y-8,vx:.22,vy:-.5,life:.7,max:.7,radius:18}
 );
 addParticles(x,y,'#ffb15c',34);addParticles(x,y,'#ff5b32',22);addParticles(x,y,'#c9c5b9',28);addParticles(x,y,'#fff0b5',12);
 shake=Math.max(shake,7);flash=Math.max(flash,.085);sfxExplosion();
 const targets=collectBlastTargets(enemies,{x,y},{radius:PANZER_BLAST_RADIUS,floorY,maxFloorDelta:68,maxDamage:99,minDamage:1,isBlocked:(ax,ay,bx,by)=>segmentBlockedByWorld(ax,ay,bx,by,floorY)});
 for(const hit of targets){const e=hit.enemy;damageEnemy(e,hit.damage,'explosion');e.hit=.2;e.stun=Math.max(e.stun,1.05);addParticles(hit.x,hit.y,'#e7a75d',8);}
 return true;
}
function resolvePlayerProjectileImpact(b,impact){
 if(!impact)return false;
 const o=impact.object;
 if(b.kind==='panzerRocket'){
  b.x=impact.x;b.y=impact.y;
  if(o?.type==='searchlight'&&!o.dead){o.hp=0;o.dead=true;score+=35;notice='ПРОЖЕКТОР УНИЧТОЖЕН';}
  if(o?.type==='barrel'&&!o.dead)o.dead=true;
  detonatePanzerRocket(b);return true;
 }
 b.life=0;
 if(o?.type==='searchlight'&&!o.dead){o.hp=(o.hp??2)-1;addParticles(impact.x,impact.y,'#ffe7a0',10);visualFx.push({kind:'searchlightSpark',x:impact.x,y:impact.y,life:.28,max:.28});if(o.hp<=0){o.dead=true;score+=35;notice='ПРОЖЕКТОР УНИЧТОЖЕН';addParticles(o.x+o.w*.5,GROUND-o.h+25,'#ffcf78',24);visualFx.push({kind:'blast',x:o.x+o.w*.5,y:GROUND-o.h+25,life:.42,max:.42,radius:58});tone(75,.2,'sawtooth',.05);}}
 else if(o?.type==='barrel'&&!o.dead)detonateBarrel(o);
 else addParticles(impact.x,impact.y,impact.kind==='cover'?'#9ba6a8':'#b3a68b',4);
 return true;
}
function update(dt){if(state!=='playing')return;dt=Math.min(dt,.05);gameClock+=dt;const kRun=!!keys.forward,kBack=!!keys.backward,kCrouch=!!keys.crouch,kSprint=!!keys.shift;
 // Forward sprint; the vertical controls are separate from jumping so the two-storey ruins are traversable.
 if(player.sprintCooldown>0){player.sprintCooldown=Math.max(0,player.sprintCooldown-dt);if(player.sprintCooldown===0)player.sprintEnergy=1;}if(player.exhausted>0)player.exhausted=Math.max(0,player.exhausted-dt);let sprinting=kSprint&&kRun&&!kBack&&player.sprintEnergy>0&&player.exhausted<=0;if(sprinting){player.sprintEnergy=Math.max(0,player.sprintEnergy-dt/3);if(player.sprintEnergy===0){player.exhausted=5;player.sprintCooldown=15;}}let target=0;if(player.climbTargetY!==null||player.stairBuildingId){target=0;keys.forward=keys.backward=false;}else if(kRun&&!kBack)target=kCrouch?2.5:(sprinting?28.8:player.exhausted>0?7.2:14.4);else if(kBack&&!kRun)target=kCrouch?-2.0:(kSprint?-14.4:-4.8);
 if(Math.abs(target)>=14){runCharge=Math.min(1.5,runCharge+dt)}else runCharge=Math.max(0,runCharge-dt*1.8);
 const accel=Math.abs(target)>Math.abs(worldSpeed)?24:30;worldSpeed+=(target-worldSpeed)*Math.min(1,dt*accel);if(Math.abs(worldSpeed)<.08&&!kRun&&!kBack)worldSpeed=0;player.crouch=kCrouch;if(Math.abs(worldSpeed)>.55)player.facing=Math.sign(worldSpeed);if(Math.abs(worldSpeed)>.5&&!player.crouch)player.walk+=dt*Math.abs(worldSpeed)*.9;
 if(keys.climb&&!player.climbLatch){tryClimb();player.climbLatch=true;}if(!keys.climb)player.climbLatch=false;
 const prevY=player.y;
 if(player.climbTargetY!==null)advanceLadderTraversal(player,dt,260,GROUND);
 else {if(keys.jump){if(player.onGround&&!player.crouch){player.vy=-14.8;player.onGround=false;tone(300,.12,'square',.04);keys.jump=false;}}
  if(!player.onGround){player.vy+=34*dt;player.y+=player.vy*60*dt;}}
 if(player.stairBuildingId||player.climbTargetY!==null)worldSpeed=0;const scroll=worldSpeed*60*dt;worldOffset+=scroll*.075;if(scroll>0){distance+=scroll*.075;score+=scroll*.11}
 for(const b of buildings){b.x-=scroll;for(const d of (b.doors||[])){if(d.open||d.floor!==player.floorIndex)continue;const dx=b.x+d.x-21,pbx=playerBox();if(dx<pbx.x+pbx.w&&dx+42>pbx.x&&Math.abs(player.y-(d.floor?GROUND-145:GROUND))<52){b.x+=scroll;worldSpeed=0;notice='ДВЕРЬ ЗАКРЫТА · НАЖМИ E';}}}
 // Keep the player attached to the ladder while climbing; otherwise the scrolling world
 // would slide the ladder away before the vertical traversal finishes.
 if(player.climbTargetY!==null&&player.climbBuildingId){const ladderBuilding=buildings.find(b=>b.id===player.climbBuildingId);if(ladderBuilding)player.x=ladderBuilding.x+ladderBuilding.ladderOffset-player.w*.5;else{player.y=player.climbTargetY;player.floorIndex=player.y<GROUND-10?1:0;player.climbTargetY=null;player.climbBuildingId=null;player.onGround=true;player.vy=0;}}
 // Move over guaranteed elevated service gantries around searchlights and radio masts.
 const bypass=obstacles.find(o=>o.type==='bypass_route'&&o.x<player.x+player.w&&o.x+o.w>player.x);
 if(bypass&&!player.stairBuildingId&&!( !player.onGround && player.vy<0 )){
  const along=player.x+player.w*.5-bypass.x,ramp=118,span=bypass.w;
  let lift=1;if(along<ramp){const t=Math.max(0,Math.min(1,along/ramp));lift=t*t*(3-2*t);}else if(along>span-ramp){const t=Math.max(0,Math.min(1,(span-along)/ramp));lift=t*t*(3-2*t);}
  player.y=GROUND-lift*(GROUND-bypass.platformY);player.onGround=true;player.vy=0;player.floorIndex=lift>.45?1:0;player.bypassRouteId=bypass.id;
 }else if(player.bypassRouteId&&!bypass){player.y=GROUND;player.onGround=true;player.vy=0;player.floorIndex=0;player.bypassRouteId=null;}
 updateStairTraversal(dt);
 // A falling player lands on the first crossed floor, otherwise on the road.
 if(!player.onGround&&player.vy>=0){let landing=GROUND;for(const b of buildings){if(player.x+player.w>b.x+24&&player.x<b.x+b.w-24){const fy=b.floorYs[1];if(prevY<=fy&&player.y>=fy)landing=Math.min(landing,fy);}}for(const o of obstacles){if(o.type==='bonus_platform'&&player.x+player.w>o.x+8&&player.x<o.x+o.w-8&&prevY<=o.platformY&&player.y>=o.platformY)landing=Math.min(landing,o.platformY);}if(player.y>=landing){player.y=landing;player.vy=0;player.onGround=true;player.floorIndex=landing<GROUND-10?1:0;addParticles(player.x+20,player.y-3,'#c3b58e',5);}}
 else if(!player.stairBuildingId&&player.onGround&&player.y<GROUND-10){const supported=buildings.some(b=>player.x+player.w>b.x+24&&player.x<b.x+b.w-24&&Math.abs(player.y-b.floorYs[1])<3)||obstacles.some(o=>(o.type==='bonus_platform'||o.type==='bypass_route')&&player.x+player.w>o.x+8&&player.x<o.x+o.w-8&&Math.abs(player.y-o.platformY)<3)||player.stairBuildingId!==null||player.bypassRouteId!==null;if(!supported){player.onGround=false;player.vy=0;}}
 if(player.panzerLoadTimer>0){player.panzerLoadTimer=Math.max(0,player.panzerLoadTimer-dt);if(player.panzerLoadTimer===0&&weaponIndex===4)notice='PANZERFAUST ГОТОВ · '+weapons[4].ammo+' РАКЕТА';}if(player.reloadTimer>0){player.reloadTimer=Math.max(0,player.reloadTimer-dt);player.reloadAnim=player.reloadTimer/.82;if(player.reloadTimer===0&&player.reloadTarget===weaponIndex){const rw=weapons[weaponIndex];rw.ammo=rw.mag;notice='МАГАЗИН ГОТОВ';tone(470,.1,'triangle',.035);}}player.throwAnim=Math.max(0,(player.throwAnim||0)-dt);attackCooldown=Math.max(0,attackCooldown-dt);if(keys.fire&&attackCooldown<=0)shoot();meleeCooldown=Math.max(0,meleeCooldown-dt);player.meleeAnim=Math.max(0,(player.meleeAnim||0)-dt);damageCooldown=Math.max(0,damageCooldown-dt);player.invuln=Math.max(0,player.invuln-dt);flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*24);
 spawnTimer-=dt;if(spawnTimer<=0){spawnEncounter();spawnTimer=rand(2.45,3.8)*.97/(1+Math.min(.28,distance/11000));}
 coverTimer-=dt;if(coverTimer<=0){if(Math.random()<.8)spawnCover();coverTimer=rand(2.4,4.2);}
 if(distance>=healthNext){spawnPickup('health');healthNext=distance+rand(620,920);}
 if(distance>=nextBuildingDistance){spawnBuilding();nextBuildingDistance=distance+rand(1050,1450);}
 for(const arr of [covers,obstacles,pickups,hazards])for(const o of arr)o.x-=scroll;
 for(const o of obstacles){o.phase+=dt*2.6;if(o.type==='electric')o.active=Math.sin(o.phase)>-.18;else if(o.type==='flame')o.active=Math.sin(o.phase*1.25)>.12;}
 // Searchlights sweep a visible cone; being caught marks the player position for nearby enemies.
 for(const o of obstacles){if(o.type!=='searchlight'||o.dead)continue;const pose=getSearchlightPose(o,gameClock,GROUND);const target={x:playerRenderX()+player.w*.5,y:player.y-45};const inBeam=pointInSearchlight(target,pose,520,Math.PI/2)&&!segmentBlockedByWorld(pose.x,pose.y,target.x,target.y,player.floorIndex===1?GROUND-145:GROUND,o);if(inBeam){o.detectCooldown=(o.detectCooldown||0)-dt;if(o.detectCooldown<=0){o.detectCooldown=.65;o.lastDetection={x:target.x,y:target.y,time:gameClock};for(const foe of enemies){if(foe.dead||Math.abs((foe.floorY??GROUND)-player.y)>90)continue;foe.alerted=true;foe.facingPlayer=true;foe.investigateX=target.x;foe.lastKnownPlayer={x:target.x,y:target.y,time:gameClock};foe.investigateTimer=Math.max(foe.investigateTimer||0,6.5);foe.aim=Math.max(foe.aim||0,.35);}notice='ПРОЖЕКТОР ОБНАРУЖИЛ ВАС · ТРЕВОГА';}}}
 covers=covers.filter(o=>o.x+o.w>-20);obstacles=obstacles.filter(o=>!o.dead&&o.x+o.w>-40&&!buildings.some(b=>o.x<b.x+b.w&&o.x+o.w>b.x));pickups=pickups.filter(o=>o.x+o.w>-30);buildings=buildings.filter(b=>b.x+b.w>-W-200);
 player.peekState=getPeekState(player,covers,!!keys.peek);
 const pb=playerBox();
 // Cover checks: cover must stand between player and threat. The overlap at player position makes full concealment.
 const hiddenBy=(enemy)=>isCoveredFromEnemy(player,covers,enemy.x+enemy.w*.5,{peeking:!!player.peekState?.active})||segmentBlockedByClosedDoor(enemy.x+enemy.w*.5,enemy.y-enemy.h*.55,pb.x+pb.w*.5,player.y-(player.crouch?34:54),enemy.floorY??GROUND);
 for(const e of enemies){
  if(e.buildingId)e.x-=scroll;
  else if(e.type===7){if(e.stun<=0){e.x-=scroll*.82;e.runPhase+=dt*13;}e.y=(e.floorY??GROUND)+Math.sin(e.runPhase)*1.4;}
 else if(e.type===10){

 e.flightPhase+=dt*3.4;

 const geistFloor=e.floorY??GROUND;

 if(e.diving){

   e.diveTime+=dt;
   e.x-=285*dt;

   // Geist атакует в воздухе
   e.y=geistFloor-72-
     Math.sin(
       Math.min(1,e.diveTime/.72)*Math.PI
     )*24;

   if(
     !e.diveHit &&
     Math.abs(e.x-player.x)<64 &&
     Math.abs((e.y-12)-(player.y-48))<55
   ){

     if(damageCooldown<=0)hurt();

     e.diveHit=true;

     addParticles(
       e.x+14,
       e.y-15,
       '#8ef7ef',
       18
     );

     sfxGeist();
   }

   if(e.diveTime>.72){

     e.diving=false;
     e.diveCooldown=2.7;
     e.diveHit=false;

     e.x-=35;
     e.y=geistFloor-76;
   }

 }else{

   // Плавное парение
   e.x-=scroll*.72+11*dt;

   e.y=geistFloor-76+
     Math.sin(e.flightPhase)*13;
 }
}
   else e.x-=scroll*.82;
  e.stun=Math.max(0,e.stun-dt);e.hit=Math.max(0,e.hit-dt);e.launchRecoil=Math.max(0,(e.launchRecoil||0)-dt*60);e.attackPhase=(e.attackPhase||0)+dt;if([0,1,2,8].includes(e.type)){e.runPhase=(e.runPhase||0)+dt*(e.alerted?7.2:3.8);e.walkBlend=Math.min(1,(e.walkBlend||0)+dt*2.4);}
  if(e.type===7){
    // Reliable attack-dog state machine: acquire, bark/wind up, leap, latch and maul.
    const dogGap=e.x-player.x;
    const dogSameFloor=Math.abs((e.floorY??GROUND)-player.y)<58;
    if(!dogSameFloor){
      // Dogs stay on their own storey and cannot bite through floors or leap between levels.
      e.dogState='approach';e.dogWindup=0;e.dogLatch=0;e.aim=0;
      e.x-=Math.max(0,Math.min(110,(dogGap-100)*.55))*dt;
      e.y=e.floorY??GROUND;
    } else if(hiddenBy(e)){
      // A concealed player cannot be latched through a bunker or field barricade.
      e.dogState='approach';e.dogWindup=0;e.dogLatch=0;e.aim=0;
      e.x-=Math.max(0,Math.min(70,(dogGap-100)*.25))*dt;
      e.y=e.floorY??GROUND;
    } else if(e.stun>0){e.dogState='stunned';e.dogLatch=0;e.dogWindup=0;e.aim=0;}
    else {
      if(e.dogState==='stunned')e.dogState='approach';
      if(e.dogState==='approach'){
        e.x-=Math.max(0,Math.min(260,Math.max(90,(dogGap-82)*2.1)))*dt;
        if(dogGap<155){e.dogState='windup';e.dogWindup=.34;e.aim=0;notice='ОВЧАРКА ЗАМЕТИЛА ВАС · ГОТОВИТСЯ К БРОСКУ';tone(190,.09,'sawtooth',.025);}
      }else if(e.dogState==='windup'){
        e.dogWindup-=dt;e.x=Math.max(player.x+player.w+20,e.x-25*dt);e.aim=1-e.dogWindup/.34;
        if(e.dogWindup<=0){e.dogState='leap';e.dogLeap=0;tone(360,.07,'triangle',.035);}
      }else if(e.dogState==='leap'){
        e.dogLeap+=dt;const t=Math.min(1,e.dogLeap/.26),targetX=player.x+player.w-18;
        e.x+=(targetX-e.x)*Math.min(1,dt*18);e.y=(e.floorY??GROUND)-Math.sin(t*Math.PI)*43;
        if(t>=1){if(!player.onGround&&player.y<(e.floorY??GROUND)-52){e.dogState='recover';e.dogRecover=.72;e.x=player.x+player.w+28;e.y=e.floorY??GROUND;notice='ВЫ ПЕРЕПРЫГНУЛИ ОВЧАРКУ!';addParticles(e.x,e.y-28,'#c5a77b',8);}else{e.dogState='latched';e.dogLatch=2.0;e.dogBite=.12;e.biteAnim=.28;e.y=e.floorY??GROUND;e.x=targetX;notice='ОВЧАРКА ВЦЕПИЛАСЬ · F — ОТБРОСИТЬ';}}
      }else if(e.dogState==='latched'&&dogSameFloor){
        e.x=player.x+player.w-18;e.y=e.floorY??GROUND;e.dogLatch-=dt;e.dogBite-=dt;e.aim=1;
        if(e.dogBite<=0){if(damageCooldown<=0){hurt();addParticles(player.x+player.w-1,player.y-30,'#c85b48',10);tone(58,.15,'sawtooth',.06);}e.dogBite=.72;e.biteAnim=.32;} e.biteAnim=Math.max(0,(e.biteAnim||0)-dt);
        if(e.dogLatch<=0){e.dogState='recover';e.dogRecover=.48;e.x+=38;}
      }else if(e.dogState==='recover'){
        e.dogRecover-=dt;e.x+=70*dt;e.y=e.floorY??GROUND;e.aim=0;if(e.dogRecover<=0)e.dogState='approach';
      }
    }
    if(e.dogState!=='leap')e.y=(e.floorY??GROUND)+Math.sin(e.runPhase)*1.1;
  }
  if(e.type===4&&e.stun<=0&&!hiddenBy(e)){const hunterGap=e.x-player.x,hunterSameLevel=Math.abs((e.floorY??GROUND)-player.y)<66;if(hunterGap>20&&hunterGap<102&&hunterSameLevel){e.meleeCooldown=Math.max(0,e.meleeCooldown-dt);if(e.meleeWindup>0){e.meleeWindup-=dt;if(e.meleeWindup<=0){if(Math.abs(e.x-player.x)<112&&damageCooldown<=0){hurt();notice='МУТАНТ-ОХОТНИК УДАРИЛ ВБЛИЗИ';}e.meleeCooldown=1.65;}}else if(e.meleeCooldown<=0){e.meleeWindup=.34;e.aim=0;notice='МУТАНТ-ОХОТНИК ЗАМЫХАЕТСЯ ДЛЯ УДАРА';}}else{e.meleeWindup=0;}}
  if(e.type===9&&!e.dead&&e.stun<=0){
   e.leapCooldown-=dt;e.teslaCooldown-=dt;const gap=e.x-player.x,levelMatch=Math.abs((e.floorY??GROUND)-player.y)<62;
   if(e.charging){e.chargeTimer-=dt;if(e.chargeTimer<=0){enemyBullets.push({type:'teslaPulse',x:e.x+e.w*.48,y:e.y-7,vx:0,vy:0,life:.46,maxLife:.46,age:0,hit:false,floorY:e.floorY??GROUND});e.charging=false;e.teslaCooldown=2.65;sfxTesla();addParticles(e.x+e.w*.5,e.y-8,'#7ceaff',16);}}
   else if(!e.leaping&&levelMatch&&!hiddenBy(e)&&gap>56&&gap<205&&e.teslaCooldown<=0){e.charging=true;e.chargeTimer=.62;e.aim=.01;notice='ЛОПЕР ЗАРЯЖАЕТ ТЕСЛА-ДИСК';}
   if(e.charging)e.aim=Math.max(.01,1-e.chargeTimer/.62);
   if(!e.charging&&!e.leaping&&levelMatch&&!hiddenBy(e)&&gap>205&&gap<390&&e.leapCooldown<=0){e.leaping=true;e.leapTime=0;e.aim=0;sfxTesla();}
   if(e.leaping){e.leapTime+=dt;const t=Math.min(1,e.leapTime/.72);e.x-=205*dt;e.y=(e.floorY??GROUND)-Math.sin(t*Math.PI)*150;if(t>=1){if(Math.abs(e.x-player.x)<112&&levelMatch&&!hiddenBy(e)&&damageCooldown<=0){hurt();addParticles(player.x+20,player.y-20,'#a7f0ee',12);}else if(Math.abs(e.x-player.x)<145){meleeCooldown=Math.max(meleeCooldown,.2);}e.y=e.floorY??GROUND;e.leaping=false;e.leapCooldown=2.35;e.teslaCooldown=Math.max(e.teslaCooldown,.7);}}
  }
  if(e.buildingId){const home=buildings.find(b=>b.id===e.buildingId);if(home){const margin=34;e.x=Math.max(home.x+margin,Math.min(home.x+home.w-e.w-margin,e.x));e.floorY=home.floorYs[e.floorY<GROUND-10?1:0]??GROUND;e.y=e.floorY;}}
  if(e.x+e.w<0)e.dead=true;if(e.dead)continue;
  const playerTargetX=pb.x+pb.w*.5;const dx=(e.x+e.w*.5)-playerTargetX;
  // Define sameLevel before use; V6 read it in the TDZ and crashed on contact.
  const enemyUpper=(e.floorY??GROUND)<GROUND-10;const sameLevel=e.type===10?true:(enemyUpper?player.floorIndex===1:player.floorIndex===0&&Math.abs((e.floorY??GROUND)-player.y)<66);
  const localHidden=hiddenBy(e);
  const awareness=evaluateEnemyAwareness(e,{sameLevel,hidden:localHidden,dx,range:enemyTypes[e.type]?.range||760,playerX:playerTargetX});
  const localVisible=awareness.visible;
  advanceEnemyInvestigation(e,{dt,sameLevel,visible:localVisible,playerX:playerTargetX});
  if([0,1,2,8].includes(e.type)&&e.alerted&&e.stun<=0&&sameLevel&&Math.abs(dx)>72){const pace=e.type===8?84:e.type===1?78:70;e.x-=Math.sign(dx)*pace*dt;e.runPhase=(e.runPhase||0)+dt*(e.type===8?10:8.5);e.walkBlend=Math.min(1,(e.walkBlend||0)+dt*5);e.facingPlayer=dx>0;}
  else if([0,1,2,8].includes(e.type)){e.walkBlend=Math.max(0,(e.walkBlend||0)-dt*3);e.runPhase=(e.runPhase||0)+dt*1.1;}
  if(e.type===11&&e.stun<=0){
   const gap=Math.abs(dx),uberVisible=sameLevel&&!localHidden&&gap<760;if(e.lookDir==null)e.lookDir=dx>0?-1:1;e.uberKnifeCooldown=Math.max(0,(e.uberKnifeCooldown||0)-dt);
   e.runPhase=(e.runPhase||0)+dt*2.2;
   if(!e.uberRage&&e.hp<=Math.max(5,e.maxHp*.28)){e.uberRage=true;e.aim=0;e.attackPending=false;const dir=dx>0?-1:1;enemyBullets.push({type:'knife',x:e.x+(dir<0?5:e.w-5),y:e.y-108,vx:dir*15,vy:-.35,gravity:.045,r:10,life:1.8,floorY:e.floorY??GROUND});visualFx.push({kind:'uberRage',x:e.x+e.w*.5,y:e.y-80,life:.62,max:.62});sweepTone(190,54,.42,'sawtooth',.06);tone(72,.3,'square',.045);notice='UBERMUTANT ВПАЛ В ЯРОСТЬ!';}
   if(e.uberRage){e.aim=0;e.attackPending=false;const verticalBlock=covers.some(c=>c.x<Math.max(e.x,player.x)+Math.min(e.w,player.w)&&c.x+c.w>Math.min(e.x,player.x)&&c.h>42)||obstacles.some(o=>o.type!=='bypass_route'&&o.type!=='bonus_platform'&&o.x<Math.max(e.x,player.x)+Math.min(e.w,player.w)&&o.x+o.w>Math.min(e.x,player.x)&&o.h>48);if(uberVisible&&!verticalBlock&&gap>76){e.x-=Math.sign(dx)*245*dt;e.runPhase+=dt*12;e.walkBlend=1;}}
   else if(uberVisible){
    if(e.uberApproach&&gap>122){
     const blocked=segmentBlockedByWorld(e.x+e.w*.5,e.y-95,player.x+player.w*.5,player.y-45,e.floorY??GROUND);
     if(!blocked){e.x-=Math.sign(dx)*58*dt;e.walkBlend=1;e.runPhase+=dt*3.2;}
    }
    e.aim+=dt;if(e.aim>=3.5&&e.fireCooldown<=0){launchEnemyAttack(e);e.fireCooldown=2.8;e.aim=0;}
   }else e.aim=Math.max(0,e.aim-dt*.8);
   // The overhead cleaver attack has a wind-up, visible swing and a timed hit frame.
   e.uberOverheadTimer=Math.max(0,(e.uberOverheadTimer||0)-dt);
   if(!localHidden&&!player.onGround&&sameLevel&&gap<116&&e.uberKnifeCooldown<=0&&e.uberOverheadTimer<=0){
    e.uberKnifeCooldown=1.05;e.uberOverheadTimer=.46;e.uberOverheadHit=false;
    visualFx.push({kind:'uberOverheadTell',x:e.x+e.w*.5,y:e.y-180,life:.22,max:.22});
   }
   if(e.uberOverheadTimer>0&&!e.uberOverheadHit&&e.uberOverheadTimer<=.22){
    e.uberOverheadHit=true;
    visualFx.push({kind:'knifeArc',x:e.x+e.w*.5,y:e.y-174,life:.28,max:.28});
    addParticles(player.x+player.w*.5,player.y-45,'#c94a55',10);
    sweepTone(420,110,.16,'sawtooth',.04);
    if(!hiddenBy(e)&&Math.abs(playerBox().x+playerBox().w*.5-(e.x+e.w*.5))<126&&damageCooldown<=0){hurt();notice='УДЕРЖИВАЙТЕСЬ: УБЕРМУТАНТ НАНЁС УДАР СВЕРХУ';}
   }
  }

  if(e.type===8&&e.alerted&&e.buildingId&&Math.abs((e.floorY??GROUND)-player.y)<66){
   const room=buildings.find(b=>b.id===e.buildingId);
   if(room){
    const blockedDoor=(room.doors||[]).find(d=>!d.open&&d.floor===(e.floorY<GROUND-10?1:0)&&((room.x+d.x)-(e.x+e.w*.5))*((room.x+d.x)-(player.x+player.w*.5))<0);
    if(blockedDoor){e.doorOpenTimer=(e.doorOpenTimer||0)+dt;if(e.doorOpenTimer>.65){blockedDoor.open=true;e.doorOpenTimer=0;notice='БОЕЦ СС ОТКРЫВАЕТ ДВЕРЬ';tone(180,.08,'square',.025);visualFx.push({kind:'doorDust',x:room.x+blockedDoor.x,y:e.floorY-28,life:.24,max:.24});}}
    // Alerted SS can use the building staircase to pursue a player on the ground floor.
    if(e.floorY<GROUND-10&&player.floorIndex===0){
      const stairX=room.x+room.stairOffset;
      if(Math.abs((e.x+e.w*.5)-stairX)>24){e.x+=Math.sign(stairX-(e.x+e.w*.5))*Math.min(48*dt,Math.abs(stairX-(e.x+e.w*.5)));}
      else {e.stairDescend=(e.stairDescend||0)+dt;if(e.stairDescend>.85){e.floorY=GROUND;e.y=GROUND;e.stairDescend=0;}}
    }
  }
  }
  if(e.buildingId){const home=buildings.find(b=>b.id===e.buildingId);if(home){const margin=34;e.x=Math.max(home.x+margin,Math.min(home.x+home.w-e.w-margin,e.x));e.floorY=home.floorYs[e.floorY<GROUND-10?1:0]??GROUND;e.y=e.floorY;}}
  const hidden=hiddenBy(e),visible=e.type!==7&&e.type!==9&&e.type!==11&&sameLevel&&Math.abs(dx)>40&&Math.abs(dx)<enemyTypes[e.type].range&&!hidden;
  if(e.attackPending){e.attackTimer-=dt;if(e.attackTimer<=0){launchEnemyAttack(e);e.attackPending=false;e.fireCooldown=enemyTypes[e.type].fire;e.aim=0;}}
  else if(visible&&e.stun<=0&&!(e.type===4&&Math.abs(dx)<112)){e.aim+=dt;const aimTime=e.type===11?3.5:e.type===10?1.9:e.type===8?1.45:e.type===6?1.7:e.type===3?1.7:e.type===1?1.0:3;if(e.aim>=aimTime&&e.fireCooldown<=0){
    e.facingPlayer=true;
    if(e.type===6){e.attackPending=true;e.attackTimer=.58;e.aim=0;}
    else {launchEnemyAttack(e);e.fireCooldown=enemyTypes[e.type].fire;e.aim=0;}
  }}else if(!e.attackPending&&e.type!==11)e.aim=0;
  if(e.type===8&&sameLevel&&!hiddenBy(e)&&e.alerted&&e.stun<=0&&Math.abs(dx)<86){
   e.knifeCooldown=Math.max(0,(e.knifeCooldown||0)-dt);
   if(e.knifeCooldown<=0){e.knifeWindup=(e.knifeWindup||0)+dt;e.knifeSwing=Math.min(1,e.knifeWindup/.18);if(e.knifeWindup>=.18){tone(360,.045,'sawtooth',.035);visualFx.push({kind:'knifeArc',x:e.x+e.w*.5,y:e.y-54,life:.2,max:.2});if(damageCooldown<=0&&Math.abs(dx)<72){hurt();notice='УДАР НОЖОМ БОЙЦА СС';addParticles(player.x+player.w*.5,player.y-38,'#d75b4d',8);tone(105,.08,'sawtooth',.035);}e.knifeWindup=0;e.knifeSwing=0;e.knifeCooldown=.82;}}
  }else if(e.type===8){e.knifeWindup=0;e.knifeSwing=0;}
  // Field cover is solid to enemy actors, not merely a sight/projectile blocker.
  resolveActorCoverCollision(e,covers,{groundY:GROUND,playerCenterX:pb.x+pb.w*.5,floorTolerance:58,padding:2});
  if(e.type!==7&&sameLevel&&!hiddenBy(e)&&rectHit(pb,{x:e.x,y:e.y-e.h,w:e.w,h:e.h})&&damageCooldown<=0)hurt();e.fireCooldown-=dt;
 }

 enemies=enemies.filter(e=>!e.dead);
 // Environment collision: spike wire, mines and timed electric coils have different counterplay.
 for(const o of obstacles){
   if(player.floorIndex===1||o.type==='bonus_platform'||o.type==='bypass_route')continue;
   const ob=o.type==='overhang'?{x:o.x,y:GROUND-148,w:o.w,h:54}:{x:o.x,y:GROUND-o.h,w:o.w,h:o.h};
  if(!rectHit(pb,ob))continue;
  if(o.type==='barrel'){detonateBarrel(o);continue;}
  if((o.type==='electric'||o.type==='flame')&&!o.active)continue;
  if(o.type==='overhang'&&player.crouch)continue;
  if(o.type==='mine'){
   if(!o.triggered){o.triggered=true;o.dead=true;addParticles(o.x+o.w/2,GROUND-9,'#ff995d',18);if(Math.abs((o.x+o.w/2)-(player.x+player.w/2))<92)hurt();shake=Math.max(shake,4);tone(72,.2,'sawtooth',.06);}
  }else if(damageCooldown<=0){hurt();o.x+=o.type==='flame'?40:95;}
 }
 obstacles=obstacles.filter(o=>!o.dead);
 // Pickups
 for(const p of pickups){p.bob+=dt*4;const r={x:p.x,y:p.y+Math.sin(p.bob)*5,w:p.w,h:p.h};if(rectHit(pb,r)){if(p.kind==='grenade'){player.grenades=Math.min(2,player.grenades+1);notice='ГРАНАТА +1';tone(520,.12,'sine',.05)}else if(p.kind==='health'){player.hp=Math.min(player.maxHp,player.hp+1);notice='ЗАПАС ЗДОРОВЬЯ +1';tone(690,.2,'sine',.06)}else if(p.kind==='armor'){player.armor=Math.min(player.maxArmor,player.armor+35);notice='БРОНЕЖИЛЕТ +35';tone(760,.16,'triangle',.05)}else if(p.kind==='weapon'){unlocked[p.weapon]=true;weaponIndex=p.weapon;weapons[weaponIndex].ammo=weapons[weaponIndex].mag;notice='ОРУЖИЕ: '+weapons[weaponIndex].name;tone(560,.12,'square',.05)}else if(p.kind==='gold'||p.kind==='gold_idol'||p.kind==='gold_watch'){score+=p.value||200;notice=(p.kind==='gold_idol'?'ЗОЛОТОЙ ИДОЛ':p.kind==='gold_watch'?'ЗОЛОТЫЕ ЧАСЫ':'ЗОЛОТО')+' +'+(p.value||200)+' ОЧКОВ';sfxGold();addParticles(p.x+15,p.y+15,'#f5d47b',12)}else{const w=weapons[weaponIndex];if(weaponIndex===4){notice='БОЕПРИПАСЫ НЕ ПОПОЛНЯЮТ PANZERFAUST';}else{w.ammo=Math.min(w.mag,w.ammo+Math.ceil(w.mag*.45));notice='БОЕПРИПАСЫ';}tone(480,.12,'sine',.05)}p.gone=true}}
 pickups=pickups.filter(p=>!p.gone);
 // Player projectiles travel along the selected aim vector.
 for(const b of bullets){
  const previous=advancePlayerProjectile(b,dt),prevX=previous.x,prevY=previous.y;
  if(b.kind==='panzerRocket'){
   b.angle=Math.atan2(b.vy,b.vx);
   b.trailTimer=(b.trailTimer||0)-dt;
   if(b.trailTimer<=0){
    b.trailTimer=.026;
    const backX=b.x-Math.cos(b.angle)*26,backY=b.y-Math.sin(b.angle)*26;
    visualFx.push(
     {kind:'rocketSmoke',x:backX,y:backY,vx:-Math.cos(b.angle)*.5+rand(-.35,.35),vy:-Math.sin(b.angle)*.5+rand(-.35,.35),life:rand(.42,.7),max:.7,radius:rand(5,10)},
     {kind:'rocketFlame',x:backX,y:backY,vx:-Math.cos(b.angle)*.7,vy:-Math.sin(b.angle)*.7,life:.12,max:.12,radius:rand(5,9)}
    );
    addParticles(backX,backY,Math.random()<.55?'#d1cec4':'#ed843d',2);
   }
  }
  // World geometry is tested before enemy silhouettes, so projectiles cannot hit through cover or walls.
  const worldHit=traceWorldImpact(prevX,prevY,b.x,b.y,b.floorY??GROUND,b.w*.5,b.h*.5);
  if(worldHit){resolvePlayerProjectileImpact(b,worldHit);continue;}
  const br=sweptRect(prevX,prevY,b.x,b.y,b.w,b.h);
  let struck=false;
  for(const e of enemies){
   if(e.dead||Math.abs((e.floorY??GROUND)-(b.floorY??GROUND))>55)continue;
   const hitPart=classifyEnemyHit(br,e);
   if(!hitPart)continue;
   if(b.kind==='panzerRocket'){
    detonatePanzerRocket(b);struck=true;break;
   }
   const headshot=hitPart==='head';
   const shotSide=Math.sign(b.x-(e.x+e.w*.5))||1,uberBackstab=e.type===11&&shotSide!==Math.sign(e.lookDir||1);
   const dealt=b.damage*(headshot?2:1)*(uberBackstab?2:1);damageEnemy(e,dealt,'bullet');e.hit=.1;
   if(uberBackstab){notice='УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН';visualFx.push({kind:'uberBackstab',x:b.x,y:b.y,life:.3,max:.3});}
   if(headshot){score+=8;notice='КРИТИЧЕСКОЕ ПОПАДАНИЕ В ГОЛОВУ';addParticles(b.x,b.y,'#ffe1a0',13);visualFx.push({kind:'headshot',x:b.x,y:b.y,life:.52,max:.52},{kind:'headshotRing',x:b.x,y:b.y,life:.28,max:.28});sfxHeadshot();}
   if(b.x<e.x+e.w*.5){e.alerted=true;e.facingPlayer=true;e.fireCooldown=Math.min(e.fireCooldown,.18);}
   if(b.thrown)e.stun=Math.max(e.stun,.3);addParticles(b.x,b.y,b.color,4);b.life=0;
   struck=true;break;
  }
  if(struck)continue;
 }
 bullets=bullets.filter(b=>b.life>0&&b.x>-80&&b.x<W+80&&b.y>-80&&b.y<H+80);
 for(const b of enemyBullets){
  if(b.type==='teslaPulse'){b.age+=dt;b.life-=dt;const targetX=playerBox().x+playerBox().w*.5,targetY=player.y-(player.crouch?34:54),radius=170*Math.min(1,b.age/b.maxLife),gap=Math.abs(targetX-b.x),sameFloor=Math.abs((player.floorIndex===1?GROUND-145:GROUND)-(b.floorY??GROUND))<55,blocked=segmentBlockedByWorld(b.x,b.y,targetX,targetY,b.floorY??GROUND)||segmentBlockedByCover(b.x,b.y,targetX,targetY,covers,{groundY:GROUND,floorY:b.floorY??GROUND,halfWidth:8,halfHeight:8});if(!b.hit&&sameFloor&&!blocked&&gap<radius&&gap>radius-34&&player.y>(b.floorY??GROUND)-42&&damageCooldown<=0){hurt();b.hit=true;}if(b.life<=0)b.dead=true;continue;}
  const f=dt*60,impactFloor=b.floorY??GROUND;
  if(b.type==='playergrenade'){
   // A thrown grenade is not a hostile projectile: the owner cannot collide with it in-hand.
   b.fuse-=dt;b.x+=b.vx*f;b.y+=b.vy*f;b.vy+=b.gravity*f;b.life-=dt;
   if(b.y>=impactFloor-10){b.y=impactFloor-10;b.bounces=(b.bounces||0)+1;b.vy=-Math.abs(b.vy)*.38;b.vx*=.72;if(Math.abs(b.vy)<2.2){b.vy=0;b.vx*=.84;}}
   if(b.fuse<=0||b.life<=0){
    b.dead=true;const blastRadius=142;addParticles(b.x,b.y,'#f08b42',28);addParticles(b.x,b.y,'#c6b69a',18);visualFx.push({kind:'blast',x:b.x,y:b.y,life:.52,max:.52,radius:blastRadius});shake=Math.max(shake,6);flash=Math.max(flash,.07);tone(62,.24,'sawtooth',.055);
    for(const e of enemies){if(e.dead||Math.abs((e.floorY??GROUND)-impactFloor)>68)continue;const ex=e.x+e.w*.5,ey=e.y-e.h*.48,d=Math.hypot(ex-b.x,ey-b.y);if(d<blastRadius){const damage=Math.max(1,Math.ceil(4*(1-d/blastRadius))+2);damageEnemy(e,damage,'explosion');e.stun=Math.max(e.stun,1.25);e.hit=.16;addParticles(ex,ey,'#e3b16d',8);}}
   }
   continue;
  }
  const enemyProjectilePrev={x:b.x,y:b.y};advanceEnemyProjectile(b,dt);if(b.type==='grenade'&&b.launched&&Math.random()<.7){addParticles(b.x,b.y,'#b5a18a',2);visualFx.push({kind:'muzzleSmoke',x:b.x,y:b.y,life:.22,max:.22});}
  if(b.type==='grenade'&&b.y>=impactFloor-12){
   b.dead=true;addParticles(b.x,impactFloor-10,'#f08b42',16);visualFx.push({kind:'blast',x:b.x,y:impactFloor-10,life:.42,max:.42,radius:90});shake=Math.max(shake,3);
   if(Math.abs((player.x+player.w/2)-b.x)<82&&Math.abs(player.y-impactFloor)<70)hurt();continue;
  }
  if(b.type==='acid'&&b.y>=impactFloor-20){hazards.push({type:'acid',x:b.x-22,y:impactFloor-9,w:48,h:10,life:2.4,tick:0,floorY:impactFloor});b.dead=true;addParticles(b.x,impactFloor-11,'#a6d56d',7);continue;}
  const br={x:b.x-(b.r||5),y:b.y-(b.r||5),w:(b.r||5)*2,h:(b.r||5)*2};
  if(segmentBlockedByCover(enemyProjectilePrev.x,enemyProjectilePrev.y,b.x,b.y,covers,{groundY:GROUND,floorY:impactFloor,halfWidth:b.r||5,halfHeight:b.r||5})){b.dead=true;addParticles(b.x,b.y,'#c3a46c',3);continue;}
  if(segmentBlockedByClosedDoor(b.x-b.vx*f,b.y-b.vy*f,b.x,b.y,impactFloor)){b.dead=true;addParticles(b.x,b.y,'#b7a98b',4);continue;}
  const playerFloor=player.floorIndex===1?GROUND-145:GROUND;if(player.invuln<=0&&Math.abs(playerFloor-impactFloor)<58&&rectHit(br,pb)){b.dead=true;hurt();if(b.type==='acid')hazards.push({type:'acid',x:b.x-20,y:impactFloor-8,w:44,h:9,life:1.7,tick:0,floorY:impactFloor});}
 }
 for(const h of hazards){h.life-=dt;h.tick-=dt;if(Math.abs((h.floorY??GROUND)-player.y)<60&&h.tick<=0&&rectHit(pb,{x:h.x,y:h.y-h.h/2,w:h.w,h:h.h})&&damageCooldown<=0){hurt();h.tick=.65;}}
 hazards=hazards.filter(h=>h.life>0);
 enemyBullets=enemyBullets.filter(b=>!b.dead&&b.life>0&&b.x>-80&&b.x<W+100&&b.y>-100&&b.y<H+100);
 for(const p of particles){p.x+=p.vx*60*dt;p.y+=p.vy*60*dt;p.vy+=12*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);for(const f of muzzleFlashes)f.life-=dt;muzzleFlashes=muzzleFlashes.filter(f=>f.life>0);for(const fx of visualFx){fx.life-=dt;if(fx.kind==='casing'){fx.x+=fx.vx*60*dt;fx.y+=fx.vy*60*dt;fx.vy+=13*dt;fx.rot+=fx.spin*dt;}else if(fx.kind==='rocketSmoke'||fx.kind==='rocketFlame'){fx.x+=(fx.vx||0)*60*dt;fx.y+=(fx.vy||0)*60*dt;fx.radius=(fx.radius||6)+dt*(fx.kind==='rocketSmoke'?18:5);}}visualFx=visualFx.filter(fx=>fx.life>0);
 hudTimer-=dt;if(hudTimer<=0){updateHud();hudTimer=.08;}
}
function launchEnemyAttack(e){
 const targetBox=playerBox();const attack=createEnemyAttackProjectiles(e,targetBox.x+targetBox.w*.5,GROUND,rand);
 const dir=attack.dir;e.lookDir=dir;enemyBullets.push(...attack.projectiles);
 if(e.type===11){e.uberBurstCount=(e.uberBurstCount||0)+1;if(e.uberBurstCount>=2)e.uberApproach=true;sweepTone(145,62,.25,'sawtooth',.055);sweepTone(680,190,.16,'square',.018,.04);addParticles(dir<0?e.x-4:e.x+e.w+4,e.y-98,'#ffd66c',12);
 }else if(e.type===3){const mx=dir<0?e.x-40:e.x+e.w+20;addParticles(mx,e.y-50,'#e4b36c',7);sfxLauncher();
 }else if(e.type===4)tone(205,.1,'sawtooth',.025);
 else if(e.type===5)tone(165,.12,'square',.03);
 else if(e.type===6){addParticles(e.x-8,e.y-62,'#75d9ff',10);tone(85,.22,'sawtooth',.045);
 }else if(e.type===10){e.diving=true;e.diveTime=0;e.diveHit=false;e.aim=0;e.diveCooldown=2.7;sfxGeist();addParticles(e.x+28,e.y-42,'#91f4ee',9);
 }else if(e.type===8)tone(130,.08,'square',.028);
 else if(e.type===1)tone(155,.09,'square',.026);
 else if(e.type===2)tone(235,.1,'triangle',.03);
 else tone(105,.13,'sawtooth',.025);
}
function detonateBarrel(o){if(o.dead||o.type!=='barrel')return;o.dead=true;const cx=o.x+o.w/2,cy=GROUND-25,r=150;addParticles(cx,cy,'#ff5b32',30);addParticles(cx,cy,'#e8b56b',20);visualFx.push({kind:'blast',x:cx,y:cy,life:.55,max:.55,radius:r});shake=Math.max(shake,6);flash=Math.max(flash,.08);tone(58,.28,'sawtooth',.065);for(const e of enemies){if(e.dead||Math.abs((e.floorY??GROUND)-GROUND)>60)continue;const d=Math.hypot(e.x+e.w/2-cx,e.y-e.h*.5-cy);if(d<r){damageEnemy(e,Math.max(1,Math.ceil(4*(1-d/r))),'barrel');e.stun=Math.max(e.stun,1.1);e.hit=.18;}}for(const other of obstacles){if(other!==o&&other.type==='barrel'&&!other.dead&&Math.abs(other.x+other.w/2-cx)<r*.72)detonateBarrel(other);}if(Math.abs(player.x+player.w/2-cx)<r&&Math.abs(player.y-cy)<95)hurt();}
function hurt(){if(damageCooldown>0||player.invuln>0)return;if(player.armor>0){player.armor=Math.max(0,player.armor-25);notice='БРОНЯ ПОГЛОТИЛА УРОН';}else player.hp--;damageCooldown=1.1;player.invuln=1.2;flash=.24;shake=8;if(navigator.vibrate)navigator.vibrate(18);tone(78,.25,'sawtooth',.08);addParticles(player.x+20,player.y-45,'#e36f65',12);if(player.hp<=0){state='gameover';showOverlay('gameover')}}
function getAimAngle(){
 if(keys.aimUp)return -Math.PI/2;
 if(keys.aimDown)return Math.PI/2;
 if(keys.aimUpDiag)return player.facing===-1?-3*Math.PI/4:-Math.PI/4;
 if(keys.aimDownDiag)return player.facing===-1?3*Math.PI/4:Math.PI/4;
 if(mouseAimActive&&mouseAim){
  const aimPose=getPlayerMuzzlePose(player,0,weaponIndex),ox=aimPose.pivotX,oy=aimPose.pivotY,dx=mouseAim.x-ox,dy=mouseAim.y-oy;
  if(Math.hypot(dx,dy)>18)return Math.atan2(dy,dx);
 }
 return player.facing===-1?Math.PI:0;
}
function makeTeslaArc(x1,y1,x2,y2){const points=[{x:x1,y:y1}],segments=7;for(let i=1;i<segments;i++){const t=i/segments;points.push({x:x1+(x2-x1)*t+rand(-13,13),y:y1+(y2-y1)*t+rand(-17,17)});}points.push({x:x2,y:y2});visualFx.push({kind:'teslaArc',points,life:.17,max:.17});}
function fireTesla(originX,originY,angle){
 const floor=player.floorIndex===1?GROUND-145:GROUND;
 const candidates=enemies.filter(e=>!e.dead&&Math.abs((e.floorY??GROUND)-floor)<65).map(e=>{const tx=e.x+e.w*.5,ty=e.y-e.h*.53,dx=tx-originX,dy=ty-originY,dist=Math.hypot(dx,dy),a=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(a-angle),Math.cos(a-angle)),projection=dx*Math.cos(angle)+dy*Math.sin(angle),perp=Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle));return{e,tx,ty,dist,projection,perp,diff};}).filter(v=>v.dist<370&&v.projection>10&&Math.abs(v.diff)<.62&&v.perp<72&&!segmentBlockedByWorld(originX,originY,v.tx,v.ty,floor)).sort((a,b)=>a.projection-b.projection);
 const chain=[];if(candidates.length)chain.push(candidates[0]);while(chain.length<3&&chain.length<candidates.length){const lastTarget=chain[chain.length-1];const next=candidates.find(v=>!chain.some(c=>c.e===v.e)&&Math.hypot(v.tx-lastTarget.tx,v.ty-lastTarget.ty)<156&&!segmentBlockedByWorld(lastTarget.tx,lastTarget.ty,v.tx,v.ty,floor));if(!next)break;chain.push(next);}
 let from={x:originX,y:originY};if(!chain.length){const end={x:originX+Math.cos(angle)*230,y:originY+Math.sin(angle)*230};makeTeslaArc(from.x,from.y,end.x,end.y);addParticles(originX,originY,'#8deeff',5);}
 chain.forEach((t,i)=>{makeTeslaArc(from.x,from.y,t.tx,t.ty);const e=t.e;damageEnemy(e,i===0?weapons[6].damage:1.1,'tesla');e.hit=.14;e.stun=Math.max(e.stun,e.type===7?1.35: .85-i*.08);addParticles(t.tx,t.ty,'#8deeff',7);from={x:t.tx,y:t.ty};});
 if(chain.length){addParticles(originX,originY,'#a4f7ff',7);sfxTesla();}else tone(310,.045,'sine',.012);
}
function shoot(){
 if(state==='start'){startGame();return}if(state!=='playing'||attackCooldown>0||player.reloadTimer>0||(weaponIndex===4&&player.panzerLoadTimer>0))return;
 const w=weapons[weaponIndex];if(w.ammo<=0){if(weaponIndex!==4&&weaponIndex!==5)reload();else melee();return}
 w.ammo--;attackCooldown=w.rate;if(weaponIndex===4){sfxLauncher();sfxRocketFlight();}else sfxShot(weaponIndex);
 // Nearby Wehrmacht and SS react to gunfire even when the muzzle flash is above their floor.
 for(const foe of enemies){if(foe.dead||![0,1,2,8].includes(foe.type))continue;const floorMatch=(foe.floorY??GROUND)<GROUND-10?player.floorIndex===1:player.floorIndex===0;const d=Math.hypot((foe.x+foe.w*.5)-(player.x+player.w*.5),(foe.floorY??GROUND)-(player.y));if(floorMatch&&d<520){foe.alerted=true;foe.facingPlayer=true;foe.aim=Math.max(foe.aim||0,.35);foe.investigateX=playerBox().x+playerBox().w*.5;foe.investigateTimer=2.8;}}
 tone(weaponIndex===2?145:(weaponIndex===4||weaponIndex===5)?65:weaponIndex===1?190:250,.055,'square',.018);
 const angle=getAimAngle(),muzzlePose=getPlayerMuzzlePose(player,angle,weaponIndex),{pivotX,pivotY,originX,originY}=muzzlePose;muzzleFlashes.push({x:originX,y:originY,angle,weapon:weaponIndex,life:.13,max:.13});if(weaponIndex!==4&&weaponIndex!==5&&weaponIndex!==6&&visualFx.length<90)visualFx.push({kind:'casing',x:pivotX-player.facing*3,y:pivotY+2,vx:-player.facing*rand(1.1,2.5),vy:-rand(2.5,4.1),spin:rand(8,15),rot:rand(0,6),life:.82,max:.82});
 if(weaponIndex===6){fireTesla(originX,originY,angle);}else{
  const shots=createPlayerProjectiles({weapon:w,weaponIndex,player,angle,groundY:GROUND,randomRange:rand,maxCount:90-bullets.length});
  bullets.push(...shots);
 }
 if(weaponIndex===4){addParticles(originX,originY,'#ffdb8a',8);player.panzerLoadTimer=w.ammo>0?.46:0;if(player.panzerLoadTimer>0)sfxPanzerLoad();}if(weaponIndex===5){addParticles(originX,originY,'#d8f4ff',14);visualFx.push({kind:'railBeam',x:originX,y:originY,angle,life:.18,max:.18});}if(weaponIndex===6)addParticles(originX,originY,'#8deeff',9);if(w.ammo===0&&weaponIndex!==4&&weaponIndex!==5)reload();
}
function melee(){
 if(state!=='playing'||meleeCooldown>0)return;
 meleeCooldown=.58;player.meleeAnim=.34;player.meleeCooldownAnim=.34;tone(125,.08,'square',.035);
 const reach=player.facing===1?player.x+player.w:player.x-105;
 const playerFloor=player.floorIndex===1?GROUND-145:GROUND;const light=obstacles.find(o=>o.type==='searchlight'&&!o.dead&&Math.abs((o.x+o.w*.5)-(player.x+player.w*.5))<112&&Math.abs((GROUND-o.h)-playerFloor)<220);if(light){light.dead=true;score+=35;notice='ПРОЖЕКТОР РАЗБИТ УДАРОМ';addParticles(light.x+light.w*.5,GROUND-light.h+24,'#ffcf78',22);visualFx.push({kind:'blast',x:light.x+light.w*.5,y:GROUND-light.h+24,life:.42,max:.42,radius:54});tone(82,.18,'sawtooth',.05);sweepTone(260,65,.2,'triangle',.025);return;}let target=enemies.find(e=>!e.dead&&Math.abs((e.floorY??GROUND)-playerFloor)<55&&(player.facing===1?e.x>player.x+12&&e.x<reach+75:e.x<player.x-8&&e.x+e.w>reach-20));
 if(target){if(target.type===11){const side=Math.sign((player.x+player.w*.5)-(target.x+target.w*.5))||1,back=side!==Math.sign(target.lookDir||1);damageEnemy(target,back?2:1,'melee');target.hit=.22;target.stun=back?0:.18;notice=back?'УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН':'УДАР ПО UBERMUTANT';addParticles(target.x+target.w*.5,target.y-82,back?'#ffd27a':'#b8a58a',back?12:7);if(back)visualFx.push({kind:'uberBackstab',x:target.x+target.w*.5,y:target.y-90,life:.3,max:.3});return;}if(target.type===7){const latched=target.dogState==='latched';damageEnemy(target,latched?2:1,'melee');target.stun=latched?.95:.55;target.dogState='recover';target.dogRecover=.9;target.dogLatch=0;target.dogWindup=0;target.x+=player.facing*82;target.y=target.floorY??GROUND;target.hit=.3;score+=5;notice=latched?'ОВЧАРКА ОТБРОШЕНА · ДВОЙНОЙ УРОН':'ОВЧАРКА ОТБРОШЕНА УДАРОМ';addParticles(target.x+30,target.y-30,'#c5a77b',14);tone(92,.12,'sawtooth',.045);return;}if(target.type<3){killEnemy(target,'melee');}else{target.stun=1.25;target.aim=0;target.attackPending=false;target.charging=false;target.diving=false;notice=target.type===7?'ОВЧАРКА ОГЛУШЕНА · 1,25 СЕК':'ВРАГ ОГЛУШЁН · 1,25 СЕК';addParticles(target.x+20,target.y-45,'#d1bd77',8)}}
}

function reload(){if(state!=='playing'||player.reloadTimer>0)return;const w=weapons[weaponIndex];if(w.ammo>=w.mag||w.reloads<=0||(weaponIndex===4||weaponIndex===5)){notice='НЕТ ПАТРОНОВ — НАЖМИ X, ЧТОБЫ ВЫБРОСИТЬ ОРУЖИЕ';return}w.reloads--;player.reloadAnim=.82;player.reloadTarget=weaponIndex;player.reloadTimer=.82;tone(340,.14,'triangle',.04);notice='ПЕРЕЗАРЯДКА…';}
function throwWeapon(){const w=weapons[weaponIndex];if(state!=='playing'||w.ammo>0||(weaponIndex===4||weaponIndex===5)||player.throwAnim>0||player.weaponThrown)return;player.throwAnim=.32;const dir=player.facing||1;bullets.push({x:player.x+32,y:player.y-48,vx:dir*18,vy:-1.4,angle:dir===1?0:Math.PI,w:35,h:12,damage:.5,color:'#b6bfc0',life:.7,type:0,floorY:player.floorIndex===1?GROUND-145:GROUND,thrown:true});w.ammo=0;w.reloads=0;player.weaponThrown=true;notice='ОРУЖИЕ БРОШЕНО';tone(180,.12,'triangle',.05);}
function throwGrenade(){if(state!=='playing'||player.grenades<=0)return;player.grenades--;const dir=player.facing||1,handX=dir>0?player.x+player.w+5:player.x-5,handY=player.y-(player.crouch?31:52);enemyBullets.push({type:'playergrenade',x:handX,y:handY,vx:dir*9.2,vy:-10.4,gravity:.34,r:8,life:2.15,fuse:1.72,bounces:0,floorY:player.floorIndex===1?GROUND-145:GROUND});notice='ГРАНАТА БРОШЕНА · ВЗРЫВ ЧЕРЕЗ 1,7 С';tone(160,.1,'triangle',.05);tone(95,.14,'sine',.025);}
function cycle(d){player.weaponThrown=false;for(let n=0;n<weapons.length;n++){weaponIndex=(weaponIndex+d+weapons.length)%weapons.length;if(unlocked[weaponIndex])break}notice=weapons[weaponIndex].name}
function updateHud(){
 const snapshot=buildHudSnapshot({distance,score,player,weapon:weapons[weaponIndex],weaponIndex,grenadeLimit:2,worldSpeed,keys,hidden:isHidden(),notice});
 $('distance').textContent=snapshot.distance;$('score').textContent=snapshot.score;$('grenades').textContent=snapshot.grenades;$('armor').textContent=snapshot.armor;$('health').textContent=snapshot.health;$('weapon').textContent=snapshot.weapon;$('weapon').style.color=snapshot.weaponColor;$('ammo').textContent=snapshot.ammo;$('mode').textContent=snapshot.mode;$('status').textContent=snapshot.status;
}
function isHidden(){const pb=playerBox(),px=pb.x+pb.w/2,py=player.y-54,pf=player.floorIndex===1?GROUND-145:GROUND;const cover=findPlayerCover(player,covers);const coverHidden=!!cover&&!player.peekState?.active&&(!!cover.high||(player.crouch&&(cover.bush||cover.h>=42)));return coverHidden||pointBlockedByClosedDoor(px,py,pf)}
function drawMountain(points,fill,parallax){
 const off=(worldOffset*parallax)%1500;ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(-100,GROUND);
 for(let i=-1;i<5;i++){const base=i*390-off;for(const [dx,dy] of points)ctx.lineTo(base+dx,dy);}
 ctx.lineTo(W+100,GROUND);ctx.closePath();ctx.fill();
}
function drawCastle(x,baseY,scale=1){
 ctx.save();ctx.translate(x,baseY);ctx.scale(scale,scale);
 // Keep, outer curtain wall and towers, with a snow line on the roofs.
 ctx.fillStyle='#202b34';ctx.fillRect(120,-190,500,190);
 ctx.fillStyle='#35424a';ctx.fillRect(205,-300,175,300);ctx.fillRect(440,-265,145,265);
 ctx.fillStyle='#46545b';ctx.fillRect(70,-225,110,225);ctx.fillRect(565,-215,100,215);
 // Central keep crenellations and roofline.
 ctx.fillStyle='#202a32';ctx.beginPath();ctx.moveTo(190,-300);ctx.lineTo(240,-350);ctx.lineTo(345,-350);ctx.lineTo(392,-300);ctx.closePath();ctx.fill();
 ctx.fillStyle='#617078';ctx.fillRect(225,-315,135,8);ctx.fillRect(448,-278,126,7);ctx.fillRect(79,-237,94,7);ctx.fillRect(573,-228,84,7);
 ctx.fillStyle='#27333b';for(let bx=205;bx<380;bx+=26)ctx.fillRect(bx,-322,13,20);for(let bx=440;bx<580;bx+=24)ctx.fillRect(bx,-286,12,18);
 // Tall corner towers with pointed gothic caps.
 const towers=[[75,-225,100],[570,-215,94],[265,-350,104],[455,-278,78]];
 for(const [tx,ty,tw] of towers){ctx.fillStyle='#26323a';ctx.fillRect(tx,ty,tw,Math.abs(ty));ctx.fillStyle='#5d6b70';ctx.fillRect(tx+8,ty+8,tw-16,7);ctx.fillStyle='#202c35';ctx.beginPath();ctx.moveTo(tx-8,ty+3);ctx.lineTo(tx+tw/2,ty-58);ctx.lineTo(tx+tw+8,ty+3);ctx.closePath();ctx.fill();ctx.fillStyle='#819097';ctx.beginPath();ctx.moveTo(tx+tw/2,ty-58);ctx.lineTo(tx+tw/2+4,ty-12);ctx.lineTo(tx+tw/2,ty-3);ctx.closePath();ctx.fill();}
 // Arched windows glow from within.
 for(let wx=100;wx<650;wx+=55){for(let wy=-195;wy<-24;wy+=54){if(Math.sin(wx*wy)>.2){ctx.fillStyle='#171f27';ctx.fillRect(wx,wy,13,27);ctx.fillStyle='#d4a05b';ctx.globalAlpha=.46+.1*Math.sin(gameClock*2+wx);ctx.fillRect(wx+3,wy+7,7,15);ctx.globalAlpha=1;}}}
 // Portcullis arch and gate.
 ctx.fillStyle='#121c24';ctx.beginPath();ctx.moveTo(300,0);ctx.lineTo(300,-70);ctx.quadraticCurveTo(300,-122,350,-122);ctx.quadraticCurveTo(400,-122,400,-70);ctx.lineTo(400,0);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#637179';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(315,-5);ctx.lineTo(315,-72);ctx.quadraticCurveTo(315,-104,350,-104);ctx.quadraticCurveTo(385,-104,385,-72);ctx.lineTo(385,-5);ctx.stroke();
 ctx.strokeStyle='#45535a';ctx.lineWidth=3;for(let gx=321;gx<385;gx+=12){ctx.beginPath();ctx.moveTo(gx,-4);ctx.lineTo(gx,-85);ctx.stroke();}
 // Snow and battle damage details.
 ctx.fillStyle='#8b9aa0';ctx.globalAlpha=.5;ctx.fillRect(205,-301,175,4);ctx.fillRect(440,-266,145,4);ctx.fillRect(70,-226,110,4);ctx.fillRect(565,-216,100,4);ctx.globalAlpha=1;
 ctx.fillStyle='#111a22';ctx.fillRect(0,-4,690,6);
 // A pair of torch fires on the wall.
 for(const tx of [192,533]){const glow=ctx.createRadialGradient(tx,-44,2,tx,-44,35);glow.addColorStop(0,'#f6c16c99');glow.addColorStop(1,'#e88d3100');ctx.fillStyle=glow;ctx.fillRect(tx-36,-80,72,70);ctx.fillStyle='#e69c4e';ctx.fillRect(tx-3,-51,6,13);}
 ctx.restore();
}
function drawBackgroundStatic(){
 const sky=ctx.createLinearGradient(0,0,0,GROUND);sky.addColorStop(0,'#101b2b');sky.addColorStop(.52,'#455562');sky.addColorStop(1,'#879096');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const moon=ctx.createRadialGradient(1030,108,8,1030,108,150);moon.addColorStop(0,'#f0e8d4aa');moon.addColorStop(1,'#e2e6ed00');ctx.fillStyle=moon;ctx.fillRect(860,-40,340,300);ctx.fillStyle='#d7d7c5';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(1030,108,31,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 drawMountain([[0,400],[95,240],[170,348],[275,190],[370,400]],'#61727f',.035);drawMountain([[0,420],[120,280],[210,360],[340,220],[390,420]],'#3a4b59',.065);
 for(let i=-1;i<3;i++)drawCastle(i*1320+160,431,.9);
 for(let i=-1;i<6;i++){let x=i*360;ctx.fillStyle='#29343c';ctx.fillRect(x,385,260,GROUND-385);ctx.fillStyle='#66747a';ctx.fillRect(x+16,385,210,8);ctx.fillStyle='#3b484e';ctx.fillRect(x+35,397,5,GROUND-397);ctx.fillRect(x+228,397,5,GROUND-397);}
 // Broken stone causeway: irregular flagstones, chipped edges, rubble and dark joints.
 ctx.fillStyle='#55564e';ctx.fillRect(0,GROUND-8,W,18);
 ctx.fillStyle='#777363';ctx.fillRect(0,GROUND-5,W,7);
 ctx.fillStyle='#353a39';ctx.fillRect(0,GROUND+8,W,H-GROUND-8);
 ctx.fillStyle='#242b2b';ctx.fillRect(0,GROUND+12,W,H-GROUND-12);
 const stoneOffset=(worldOffset*.82)%126;
 for(let row=0;row<3;row++){
  const y0=GROUND+15+row*43,shift=row%2?63:0;
  for(let x=-126-shift-stoneOffset;x<W+130;x+=126){
   const w=88+((Math.floor((x+stoneOffset+126)/126)*17+row*13)%32),h=32+(row%2)*5;
   ctx.fillStyle=['#555b58','#62635b','#484f4e','#6b685d'][(Math.floor((x+stoneOffset+126)/126)+row)%4];
   ctx.beginPath();ctx.moveTo(x+5,y0+3);ctx.lineTo(x+17,y0);ctx.lineTo(x+w-8,y0+2);ctx.lineTo(x+w,y0+12);ctx.lineTo(x+w-5,y0+h);ctx.lineTo(x+12,y0+h-2);ctx.lineTo(x,y0+h-12);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#252d2d';ctx.lineWidth=3;ctx.stroke();
   ctx.strokeStyle='#858174';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+17,y0+4);ctx.lineTo(x+w-12,y0+5);ctx.moveTo(x+9,y0+h-10);ctx.lineTo(x+24,y0+h-4);ctx.stroke();
   // Chips and fractures on the stone surface.
   ctx.fillStyle='#292f2e';ctx.beginPath();ctx.moveTo(x+w*.55,y0+8);ctx.lineTo(x+w*.61,y0+17);ctx.lineTo(x+w*.57,y0+24);ctx.lineTo(x+w*.66,y0+30);ctx.lineTo(x+w*.63,y0+31);ctx.lineTo(x+w*.53,y0+24);ctx.lineTo(x+w*.58,y0+16);ctx.closePath();ctx.fill();
   ctx.fillStyle='#898575';ctx.fillRect(x+30,y0+11,7,3);ctx.fillRect(x+w-24,y0+h-9,9,3);
  }
 }
 // Loose masonry along the shoulder and foreground.
 for(let i=0;i<48;i++){
  const x=((i*79-worldOffset*1.1)%(W+90)+W+90)%(W+90)-45;
  const yy=GROUND+18+(i%4)*38; // stable deterministic placement
  ctx.fillStyle=i%3?'#777466':'#444b49';ctx.beginPath();ctx.moveTo(x,yy+5);ctx.lineTo(x+7+(i%5),yy);ctx.lineTo(x+15,yy+4);ctx.lineTo(x+11,yy+10);ctx.lineTo(x+2,yy+9);ctx.closePath();ctx.fill();
 }
 ctx.fillStyle='#11191d';ctx.fillRect(0,H-8,W,8);
}
function buildBackgroundCache(){
 if(backgroundCanvas)return;backgroundCanvas=document.createElement('canvas');backgroundCanvas.width=W;backgroundCanvas.height=H;
 const mainCtx=ctx,oldOffset=worldOffset,oldClock=gameClock;ctx=backgroundCanvas.getContext('2d',{alpha:false});worldOffset=0;gameClock=0;drawBackgroundStatic();ctx=mainCtx;worldOffset=oldOffset;gameClock=oldClock;
}
function drawBackground(){
 if(!backgroundCanvas)buildBackgroundCache();ctx.drawImage(backgroundCanvas,0,0);
 const beamX=630+Math.sin(gameClock*.22)*280;ctx.save();ctx.globalAlpha=.055;ctx.fillStyle='#e1e8e9';ctx.beginPath();ctx.moveTo(160,420);ctx.lineTo(beamX-55,70);ctx.lineTo(beamX+55,70);ctx.closePath();ctx.fill();ctx.restore();
 drawCloudsAndFoliage();for(const e of enemies){if(e.aim>0&&e.x>-30&&e.x<W+30){const hidden=isHidden();ctx.save();ctx.globalAlpha=hidden?.035:.075;ctx.fillStyle='#f0ca73';ctx.beginPath();ctx.moveTo(e.x,e.y-e.h*.62);ctx.lineTo(PLAYER_X-20,player.y-130);ctx.lineTo(PLAYER_X-20,player.y+20);ctx.closePath();ctx.fill();ctx.restore();}}
}

function drawCloudsAndFoliage(){
 // Slow layered storm clouds drift across the moonlit sky.
 for(let i=0;i<5;i++){const x=((i*315-gameClock*(8+i*2))%(W+260)+W+260)%(W+260)-130,y=62+(i%3)*55;ctx.save();ctx.globalAlpha=.10+(i%2)*.035;ctx.fillStyle='#d3d9d8';ctx.beginPath();ctx.ellipse(x,y,72,18,0,0,Math.PI*2);ctx.ellipse(x-34,y+4,42,14,0,0,Math.PI*2);ctx.ellipse(x+35,y+5,49,13,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 // Trees and scrub stay behind the playable lane; low bushes are separate hideable cover.
 for(let i=0;i<9;i++){
  const x=((i*177-worldOffset*.18)%(W+180)+W+180)%(W+180)-90,base=GROUND-3,h=58+(i%4)*17;
  const crownY=base-h, crownR=27+(i%3)*6;
  // Draw trunk first and extend it well into the lower canopy so the parts visibly join.
  ctx.fillStyle='#292c27';ctx.fillRect(x-7,crownY+12,14,base-crownY-12);
  ctx.fillStyle='#514337';ctx.fillRect(x-4,crownY+13,8,base-crownY-16);
  ctx.strokeStyle='#766047';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,crownY+38);ctx.lineTo(x-18,crownY+18);ctx.moveTo(x+1,crownY+43);ctx.lineTo(x+19,crownY+21);ctx.stroke();
  ctx.fillStyle=i%2?'#344b3b':'#3d513d';ctx.beginPath();ctx.arc(x,crownY,crownR,0,Math.PI*2);ctx.arc(x-18,crownY+15,crownR*.72,0,Math.PI*2);ctx.arc(x+19,crownY+16,crownR*.78,0,Math.PI*2);ctx.arc(x,crownY+20,crownR*.76,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#526447';ctx.globalAlpha=.48;ctx.beginPath();ctx.arc(x-8,crownY-8,crownR*.48,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 }
 for(let i=0;i<42;i++){const x=((i*37-worldOffset*.58)%(W+100)+W+100)%(W+100)-50;const spread=10+(i%4)*3;ctx.fillStyle=i%2?'#46513d':'#596246';ctx.beginPath();ctx.ellipse(x,GROUND-4,spread,6,-.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle=i%2?'#78845a':'#68774d';ctx.lineWidth=2;ctx.beginPath();for(let b=0;b<5;b++){const bx=x-8+b*4,lean=((i+b)%3-1)*4;ctx.moveTo(bx,GROUND-4);ctx.lineTo(bx+lean,GROUND-14-(b%3)*3);}ctx.stroke();}
}

function drawIronCross(x,y,size=10){
 ctx.save();ctx.fillStyle='#1a2022';ctx.fillRect(x+size*.36,y,size*.28,size);ctx.fillRect(x,y+size*.36,size,size*.28);ctx.fillStyle='#d4d8d0';ctx.fillRect(x+size*.42,y+size*.08,size*.16,size*.84);ctx.fillRect(x+size*.08,y+size*.42,size*.84,size*.16);ctx.restore();
}
function drawDynamicShadow(x,baseY,w,altitude=0,opacity=.34){
 // Soft radial contact shadow: broad and faint while airborne, tightens as the actor lands.
 const h=Math.max(0,altitude),shift=Math.sin(gameClock*.72+x*.003)*7+h*.07;
 const spread=Math.min(24,h*.10),rx=Math.max(9,w*.48+spread),ry=Math.max(2.2,5.2+spread*.06);
 const alpha=opacity*(1-Math.min(.72,h/240));
 ctx.save();ctx.globalAlpha=alpha;
 const g=ctx.createRadialGradient(x+w*.5+shift,baseY+6,1,x+w*.5+shift,baseY+6,rx);
 g.addColorStop(0,'rgba(8,13,15,.42)');g.addColorStop(.45,'rgba(8,13,15,.22)');g.addColorStop(1,'rgba(8,13,15,0)');
 ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x+w*.5+shift,baseY+6,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawAttackIndicator(e){
 if(e.dead||e.stun>0||(!e.attackPending&&e.aim<=.04&&!e.charging&&!(e.type===7&&['windup','leap','latched'].includes(e.dogState))))return;
 const total=e.type===7?.34:e.type===11?3.5:e.type===10?1.9:e.type===8?1.45:(e.type===6||e.type===3)?1.7:e.type===9?.62:e.type===7?1.4:e.type===1?1:3.0;
 const progress=e.type===7?Math.max(0,Math.min(1,e.dogState==='windup'?1-e.dogWindup/.34:e.dogState==='leap'?1:e.dogState==='latched'?1:0)):e.type===4&&e.meleeWindup>0?Math.max(0,Math.min(1,1-e.meleeWindup/.34)):e.charging?Math.max(0,Math.min(1,1-e.chargeTimer/.62)):(e.attackPending?1:Math.max(0,Math.min(1,e.aim/total)));
 const x=e.x+e.w*.5-24,y=e.y-e.h-(e.type===11?72:19);ctx.save();ctx.fillStyle='#171d20';ctx.fillRect(x,y,48,7);ctx.fillStyle=(e.attackPending||e.charging)?'#ff795f':'#f2ce78';ctx.fillRect(x+1,y+1,46*progress,5);ctx.strokeStyle='#e9d6a4';ctx.lineWidth=1;ctx.strokeRect(x,y,48,7);ctx.restore();
}
function drawStunBadge(e){
 if(e.stun<=0)return;const x=e.x+e.w*.55,y=e.y-e.h-24+Math.sin(gameClock*9)*3;ctx.save();ctx.globalAlpha=Math.min(1,e.stun*1.7);ctx.fillStyle='#f2d47e';ctx.strokeStyle='#3d3322';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#453a2c';ctx.font='bold 15px Consolas';ctx.textAlign='center';ctx.fillText('★',x,y+5);ctx.strokeStyle='#f7dc8d';ctx.lineWidth=2;for(let i=0;i<3;i++){const a=gameClock*5+i*2.1;ctx.beginPath();ctx.arc(x+Math.cos(a)*20,y-3+Math.sin(a)*5,3,0,Math.PI*2);ctx.stroke();}ctx.restore();
}
function drawMutant(e){
 const x=e.x,y=e.y,brute=e.type===3,p=e.attackPhase||0;ctx.save();
 const bob=Math.sin(p*4)*1.5;ctx.translate(0,bob);
 if(brute){
  // Rebuilt grenadier: one coherent head, a single neck, a plated torso and an integrated forearm launcher.
  // Dark olive/ochre bio-armor replaces the old reddish duplicate-face palette.
  ctx.fillStyle='#202522';ctx.beginPath();ctx.ellipse(x+39,y-8,36,10,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#343b32';ctx.fillRect(x+12,y-48,55,42);
  ctx.fillStyle='#69705a';ctx.beginPath();ctx.moveTo(x+9,y-82);ctx.lineTo(x+16,y-99);ctx.lineTo(x+29,y-105);ctx.lineTo(x+52,y-103);ctx.lineTo(x+71,y-84);ctx.lineTo(x+67,y-43);ctx.lineTo(x+12,y-43);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8c9275';ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.lineTo(x+29,y-99);ctx.lineTo(x+50,y-97);ctx.lineTo(x+62,y-81);ctx.lineTo(x+56,y-55);ctx.lineTo(x+21,y-56);ctx.closePath();ctx.fill();
  // Ribbed chest plates, exposed tubing, rivets and a central armored sternum.
  ctx.fillStyle='#252c28';ctx.fillRect(x+27,y-91,28,31);ctx.strokeStyle='#b2a17b';ctx.lineWidth=2;for(let q=0;q<4;q++){ctx.beginPath();ctx.moveTo(x+30+q*7,y-88);ctx.lineTo(x+29+q*7,y-64);ctx.stroke();}
  ctx.fillStyle='#b2a17b';ctx.fillRect(x+34,y-79,15,5);ctx.fillStyle='#3c4840';ctx.fillRect(x+15,y-86,9,19);ctx.fillRect(x+57,y-86,9,19);
  ctx.strokeStyle='#a5aa8b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+18,y-76);ctx.bezierCurveTo(x+8,y-64,x+18,y-53,x+27,y-52);ctx.moveTo(x+58,y-75);ctx.bezierCurveTo(x+72,y-66,x+68,y-54,x+58,y-50);ctx.stroke();
  // Single oversized mutant skull with a sloped cranium, brow ridge, asymmetrical eyes and split jaw.
  ctx.fillStyle='#8b8d70';ctx.beginPath();ctx.moveTo(x+19,y-106);ctx.lineTo(x+15,y-124);ctx.quadraticCurveTo(x+18,y-148,x+39,y-151);ctx.quadraticCurveTo(x+61,y-149,x+64,y-128);ctx.lineTo(x+59,y-105);ctx.lineTo(x+51,y-91);ctx.lineTo(x+29,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#555d4d';ctx.beginPath();ctx.moveTo(x+17,y-130);ctx.lineTo(x+28,y-146);ctx.lineTo(x+42,y-140);ctx.lineTo(x+58,y-147);ctx.lineTo(x+65,y-128);ctx.lineTo(x+57,y-119);ctx.lineTo(x+24,y-120);ctx.closePath();ctx.fill();
  ctx.fillStyle='#191e1a';ctx.beginPath();ctx.ellipse(x+31,y-126,7,5,-.12,0,Math.PI*2);ctx.ellipse(x+50,y-127,6,5,.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e5bd68';ctx.beginPath();ctx.arc(x+31,y-126,2.6,0,Math.PI*2);ctx.arc(x+50,y-127,2.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#353b31';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+22,y-135);ctx.lineTo(x+38,y-132);ctx.moveTo(x+44,y-133);ctx.lineTo(x+59,y-138);ctx.stroke();
  ctx.fillStyle='#70775e';ctx.beginPath();ctx.moveTo(x+40,y-122);ctx.lineTo(x+34,y-108);ctx.lineTo(x+45,y-105);ctx.lineTo(x+51,y-114);ctx.closePath();ctx.fill();
  ctx.fillStyle='#292c26';ctx.beginPath();ctx.moveTo(x+25,y-103);ctx.quadraticCurveTo(x+40,y-112,x+57,y-101);ctx.lineTo(x+52,y-91);ctx.lineTo(x+31,y-91);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d7d1b2';for(let q=0;q<6;q++)ctx.fillRect(x+30+q*4,y-101+(q%2)*2,2.5,6);
  ctx.strokeStyle='#b6a47a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+20,y-119);ctx.lineTo(x+27,y-111);ctx.lineTo(x+23,y-103);ctx.moveTo(x+58,y-119);ctx.lineTo(x+54,y-108);ctx.stroke();
  ctx.fillStyle='#b5a47b';for(const [rx,ry] of [[18,-133],[61,-132],[23,-96],[56,-96]]){ctx.beginPath();ctx.arc(x+rx,y+ry,2.3,0,Math.PI*2);ctx.fill();}
  // Neck collar and segmented shoulder armor.
  ctx.fillStyle='#343b32';ctx.fillRect(x+25,y-59,31,13);ctx.fillStyle='#8d9476';ctx.fillRect(x+17,y-65,13,13);ctx.fillRect(x+53,y-66,14,14);
  // Left arm is a heavy claw; right arm is visibly fused to a steel grenade launcher.
  ctx.strokeStyle='#bd8064';ctx.lineWidth=17;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+18,y-77);ctx.lineTo(x+3,y-59);ctx.lineTo(x-5,y-49);ctx.stroke();
  ctx.fillStyle='#333b3d';ctx.fillRect(x-37,y-58,35,18);ctx.fillStyle='#6d7778';ctx.fillRect(x-34,y-61,31,8);ctx.fillStyle='#20282b';ctx.fillRect(x-5,y-57,13,15);
  ctx.fillStyle='#171e21';ctx.fillRect(x-39,y-55,31,11);ctx.fillStyle='#9aa39d';ctx.fillRect(x-35,y-63,5,5);ctx.fillRect(x-18,y-63,5,5);ctx.fillStyle='#0b1012';ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#87918d';ctx.fillRect(x-37,y-59,24,3);ctx.fillStyle='#111719';ctx.beginPath();ctx.arc(x-40,y-49,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a8b0a8';ctx.lineWidth=2;ctx.stroke();
  ctx.strokeStyle='#a66b56';ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(x+62,y-77);ctx.lineTo(x+76,y-58);ctx.lineTo(x+78,y-38);ctx.stroke();ctx.fillStyle='#c18a70';ctx.beginPath();ctx.arc(x+78,y-33,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#252a2a';ctx.fillRect(x+23,y-16,14,10);ctx.fillRect(x+47,y-16,15,10);ctx.fillStyle='#171c1d';ctx.fillRect(x+17,y-7,22,7);ctx.fillRect(x+45,y-7,23,7);
  if(e.aim>.05){ctx.fillStyle='#f7c16a';ctx.globalAlpha=.55+.45*Math.sin(gameClock*28);ctx.beginPath();ctx.arc(x-40,y-49,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 }else{
  // Mutant hunter: enormous pale, scarred bio-engineered brute with a hunched back and oversized arms.
  const lunge=e.meleeWindup>0?Math.sin((.34-e.meleeWindup)/.34*Math.PI)*8:0;
  ctx.fillStyle='#252a27';ctx.beginPath();ctx.ellipse(x+39,y-10,36,12,0,0,Math.PI*2);ctx.fill();
  // Thick legs and torn dark shorts.
  ctx.fillStyle='#b7aaa0';ctx.beginPath();ctx.moveTo(x+18,y-38);ctx.lineTo(x+31,y-40);ctx.lineTo(x+32,y-7);ctx.lineTo(x+20,y-3);ctx.lineTo(x+12,y-10);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+42,y-39);ctx.lineTo(x+59,y-39);ctx.lineTo(x+66,y-10);ctx.lineTo(x+55,y-3);ctx.lineTo(x+43,y-9);ctx.closePath();ctx.fill();
  ctx.fillStyle='#242725';ctx.beginPath();ctx.moveTo(x+15,y-49);ctx.lineTo(x+60,y-51);ctx.lineTo(x+65,y-25);ctx.lineTo(x+45,y-18);ctx.lineTo(x+19,y-22);ctx.closePath();ctx.fill();
  // Bulky asymmetrical torso and shoulders.
  ctx.fillStyle='#b7a69b';ctx.beginPath();ctx.moveTo(x+19,y-91);ctx.quadraticCurveTo(x+3,y-96,x+1,y-74);ctx.lineTo(x+7,y-47);ctx.quadraticCurveTo(x+17,y-36,x+35,y-43);ctx.quadraticCurveTo(x+52,y-34,x+69,y-47);ctx.lineTo(x+78,y-76);ctx.quadraticCurveTo(x+76,y-99,x+57,y-94);ctx.lineTo(x+48,y-103);ctx.lineTo(x+26,y-103);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d1bdb0';ctx.beginPath();ctx.ellipse(x+37,y-78,23,28,-.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#8d766c';ctx.beginPath();ctx.moveTo(x+17,y-91);ctx.quadraticCurveTo(x+5,y-82,x+17,y-66);ctx.lineTo(x+24,y-58);ctx.lineTo(x+28,y-82);ctx.closePath();ctx.fill();
  ctx.fillStyle='#dbc8b8';ctx.beginPath();ctx.ellipse(x+65,y-75,16,26,.22,0,Math.PI*2);ctx.fill();
  // Massive hanging forearms, with clenched hands and long fingers.
  ctx.strokeStyle='#b9a79b';ctx.lineWidth=15;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+12,y-83);ctx.lineTo(x+2-lunge,y-57);ctx.lineTo(x+7-lunge,y-31);ctx.moveTo(x+68,y-84);ctx.lineTo(x+79+lunge,y-57);ctx.lineTo(x+73+lunge,y-29);ctx.stroke();
  ctx.fillStyle='#9c897e';ctx.beginPath();ctx.ellipse(x+6-lunge,y-27,10,12,-.2,0,Math.PI*2);ctx.ellipse(x+74+lunge,y-25,11,13,.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#d2bdae';ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<3;i++){ctx.moveTo(x+1-lunge+i*5,y-23);ctx.lineTo(x-3-lunge+i*5,y-12);ctx.moveTo(x+70+lunge+i*4,y-22);ctx.lineTo(x+76+lunge+i*4,y-11);}ctx.stroke();
  // Bare, deformed head: bald scalp, sunken eyes, torn mouth and bloodied brow.
  ctx.fillStyle='#bfa99d';ctx.beginPath();ctx.moveTo(x+22,y-105);ctx.quadraticCurveTo(x+17,y-125,x+35,y-132);ctx.quadraticCurveTo(x+55,y-132,x+57,y-112);ctx.lineTo(x+51,y-96);ctx.lineTo(x+29,y-94);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8e3e36';ctx.beginPath();ctx.moveTo(x+22,y-116);ctx.lineTo(x+31,y-124);ctx.lineTo(x+37,y-115);ctx.lineTo(x+47,y-126);ctx.lineTo(x+56,y-116);ctx.lineTo(x+49,y-109);ctx.lineTo(x+30,y-108);ctx.closePath();ctx.fill();
  ctx.fillStyle='#281f1e';ctx.fillRect(x+28,y-113,7,4);ctx.fillRect(x+43,y-114,7,4);ctx.fillStyle='#e2c58b';ctx.fillRect(x+30,y-112,3,2);ctx.fillRect(x+45,y-113,3,2);
  ctx.fillStyle='#4a2928';ctx.beginPath();ctx.moveTo(x+32,y-101);ctx.lineTo(x+50,y-102);ctx.lineTo(x+46,y-95);ctx.lineTo(x+35,y-95);ctx.closePath();ctx.fill();ctx.fillStyle='#d7c9b8';for(let i=0;i<4;i++)ctx.fillRect(x+34+i*3,y-101,2,3);
  // Raised scars and veins across the exposed torso.
  ctx.strokeStyle='#8d4f48';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+18,y-82);ctx.lineTo(x+29,y-73);ctx.lineTo(x+23,y-61);ctx.moveTo(x+52,y-88);ctx.lineTo(x+43,y-77);ctx.lineTo(x+56,y-65);ctx.stroke();
  if(e.meleeWindup>0){ctx.strokeStyle='#e9b47d';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+39,y-57,53,-.9,.9);ctx.stroke();}

 }
 ctx.restore();
}
function drawMachine(e){
 const x=e.x,y=e.y,heavy=e.type===6,p=e.attackPhase||0;ctx.save();
 const servo=Math.sin(p*5)*2;
 ctx.fillStyle='#202a30';ctx.fillRect(x+8,y-42,heavy?60:49,38);ctx.fillStyle=heavy?'#a9a38f':'#839196';ctx.fillRect(x+11,y-82,heavy?58:45,43);ctx.fillStyle='#4b5a60';ctx.fillRect(x+4,y-74,14,29);ctx.fillRect(x+54,y-74,17,30);
 ctx.fillStyle='#1c252a';ctx.fillRect(x+17,y-91,heavy?49:34,19);ctx.fillStyle='#c56e51';ctx.fillRect(x+24,y-86,heavy?32:20,6);
 // Pistons and exposed cable bundles.
 ctx.strokeStyle='#a5b0ad';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+17,y-44);ctx.lineTo(x+13,y-18+servo);ctx.moveTo(x+58,y-44);ctx.lineTo(x+64,y-17-servo);ctx.stroke();
 ctx.strokeStyle='#6d8390';ctx.lineWidth=2;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x+22+i*5,y-79);ctx.lineTo(x+17+i*4,y-48);ctx.stroke();}
 ctx.fillStyle='#56646a';ctx.fillRect(x+4,y-15,24,13);ctx.fillRect(x+49,y-15,25,13);ctx.fillStyle='#151d21';ctx.fillRect(x,y-5,31,5);ctx.fillRect(x+48,y-5,31,5);
 if(heavy){
  // Heavy automaton shoulder cannon and segmented armored plates.
  ctx.fillStyle='#6f7c81';ctx.fillRect(x-5,y-93,25,23);ctx.fillRect(x+56,y-94,25,27);ctx.fillStyle='#20292f';ctx.fillRect(x+61,y-101,21,9);ctx.fillStyle='#e9a45f';ctx.fillRect(x+73,y-100,6,5);
  ctx.fillStyle='#d0c7ac';ctx.fillRect(x+23,y-39,32,8);ctx.fillStyle='#303b42';ctx.fillRect(x+29,y-31,19,6);
 }else{
  ctx.fillStyle='#303d44';ctx.fillRect(x-3,y-68,18,18);ctx.fillStyle='#8ed6d9';ctx.fillRect(x+1,y-65,6,8);
  ctx.fillStyle='#77888d';ctx.fillRect(x+29,y-38,10,18);ctx.fillStyle='#20292d';ctx.fillRect(x+26,y-21,18,8);
 }
 ctx.restore();
}

function drawUberMutant(e){drawUberMutantSprite(ctx,e,gameClock);}
function drawSoldier(e){
 if(e.type===11){drawUberMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===10){drawGeist(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===7){drawWarDog(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(e.type===9){drawLooper(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const t=enemyTypes[e.type],x=e.x,y=e.y;
 if(t.kind==='mutant'){drawMutant(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 if(t.kind==='robot'){drawMachine(e);drawAttackIndicator(e);drawStunBadge(e);return;}
 const ss=t.kind==='ss',scout=e.type===2,assault=e.type===1;
 const gait=(e.walkBlend??1),sway=Math.sin((e.runPhase||0)*1.7)*1.8*gait,step=Math.sin((e.runPhase||0)*3.2)*6*gait;
 const skin=ss?'#c9a18b':'#d0aa8d',coat=ss?'#171c20':scout?'#77745c':assault?'#485849':'#56645e',dark=ss?'#0c1115':'#303a37',pants=ss?'#252a2d':'#4a5149';
 ctx.save();ctx.translate(x,y);ctx.scale(ss?.8316:.74844,.6666);ctx.translate(-x,-y);ctx.translate(0,sway); if(e.hit>0)ctx.globalAlpha=.58;
 // Boots, trousers and articulated knees.
 ctx.fillStyle=pants;ctx.beginPath();ctx.moveTo(x+14,y-47);ctx.lineTo(x+34,y-45);ctx.lineTo(x+32+step,y-9);ctx.lineTo(x+19+step,y-7);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(x+37,y-45);ctx.lineTo(x+53,y-47);ctx.lineTo(x+57-step,y-8);ctx.lineTo(x+43-step,y-7);ctx.closePath();ctx.fill();
 ctx.fillStyle='#171d20';ctx.fillRect(x+14+step,y-10,20,8);ctx.fillRect(x+41-step,y-10,20,8);
 ctx.fillStyle=ss?'#34393b':'#62685d';ctx.fillRect(x+18,y-37,13,5);ctx.fillRect(x+42,y-37,12,5);
 // Belt and torso: SS gets a black tailored tunic, Wehrmacht field-grey with webbing.
 ctx.fillStyle=coat;ctx.beginPath();ctx.moveTo(x+17,y-100);ctx.lineTo(x+10,y-83);ctx.lineTo(x+13,y-48);ctx.lineTo(x+58,y-48);ctx.lineTo(x+63,y-83);ctx.lineTo(x+52,y-100);ctx.closePath();ctx.fill();
 ctx.fillStyle=ss?'#080d11':'#35423d';ctx.fillRect(x+12,y-83,50,5);ctx.fillStyle=ss?'#9b9a8d':'#b3a77f';ctx.fillRect(x+34,y-84,8,7);
 // Jacket lapels, seams and pocket flaps.
 ctx.strokeStyle=ss?'#596065':'#9a9c8d';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+32,y-99);ctx.lineTo(x+27,y-82);ctx.lineTo(x+35,y-75);ctx.moveTo(x+42,y-99);ctx.lineTo(x+47,y-82);ctx.lineTo(x+39,y-75);ctx.stroke();
 ctx.fillStyle=ss?'#242b30':'#69736a';ctx.fillRect(x+17,y-76,12,11);ctx.fillRect(x+46,y-76,12,11);ctx.strokeStyle=ss?'#70777a':'#a9a895';ctx.strokeRect(x+17,y-76,12,11);ctx.strokeRect(x+46,y-76,12,11);
 if(!ss){ctx.fillStyle='#343f3b';ctx.fillRect(x+4,y-91,10,34);ctx.fillRect(x+57,y-91,10,34);ctx.fillStyle='#8a8d7b';ctx.fillRect(x+5,y-89,8,4);ctx.fillRect(x+58,y-89,8,4);}
 // Neck, ears and sculpted face with nose, jaw, eyes and expression.
 ctx.fillStyle=skin;ctx.fillRect(x+30,y-111,13,14);ctx.beginPath();ctx.moveTo(x+22,y-132);ctx.quadraticCurveTo(x+24,y-145,x+37,y-145);ctx.quadraticCurveTo(x+51,y-143,x+53,y-131);ctx.lineTo(x+49,y-112);ctx.quadraticCurveTo(x+37,y-103,x+25,y-113);ctx.closePath();ctx.fill();
 ctx.fillStyle=ss?'#8b5d50':'#9b6c55';ctx.fillRect(x+22,y-130,4,9);ctx.fillRect(x+50,y-130,4,9);
 ctx.fillStyle='#4b342d';ctx.fillRect(x+27,y-133,8,3);ctx.fillRect(x+40,y-133,8,3);ctx.fillStyle='#e4d2b7';ctx.fillRect(x+28,y-128,6,3);ctx.fillRect(x+41,y-128,6,3);ctx.fillStyle='#30302c';ctx.fillRect(x+30,y-128,3,3);ctx.fillRect(x+43,y-128,3,3);
 ctx.fillStyle='#9a705d';ctx.beginPath();ctx.moveTo(x+36,y-127);ctx.lineTo(x+33,y-119);ctx.lineTo(x+39,y-118);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#68483e';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+30,y-113);ctx.quadraticCurveTo(x+37,y-109,x+45,y-114);ctx.stroke();
 if(ss){ctx.fillStyle='#403a34';ctx.fillRect(x+28,y-115,18,3);}else{ctx.fillStyle='#735246';ctx.fillRect(x+29,y-114,5,2);ctx.fillRect(x+40,y-114,5,2);}
 // Distinct headgear: Heer M40/M42 steel helmet; SS black service cap with visor and piping.
 if(ss){
  // Broad SS peaked service cap with crown, piping, visor and front badge.
  ctx.fillStyle='#080d11';ctx.beginPath();ctx.moveTo(x+17,y-137);ctx.quadraticCurveTo(x+19,y-151,x+37,y-155);ctx.quadraticCurveTo(x+57,y-153,x+59,y-137);ctx.lineTo(x+54,y-132);ctx.lineTo(x+22,y-132);ctx.closePath();ctx.fill();
  ctx.fillStyle='#252d32';ctx.beginPath();ctx.moveTo(x+20,y-140);ctx.quadraticCurveTo(x+38,y-147,x+56,y-140);ctx.lineTo(x+55,y-136);ctx.lineTo(x+21,y-136);ctx.closePath();ctx.fill();
  ctx.fillStyle='#080c10';ctx.beginPath();ctx.ellipse(x+38,y-132,24,4,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a5a092';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+22,y-140);ctx.quadraticCurveTo(x+38,y-146,x+55,y-140);ctx.stroke();
  ctx.fillStyle='#b9ad8c';ctx.fillRect(x+34,y-148,9,6);ctx.fillStyle='#292c2a';ctx.fillRect(x+37,y-147,4,4);
 }else{
  ctx.fillStyle='#26312e';ctx.beginPath();ctx.moveTo(x+15,y-136);ctx.quadraticCurveTo(x+16,y-153,x+36,y-156);ctx.quadraticCurveTo(x+55,y-154,x+60,y-137);ctx.quadraticCurveTo(x+40,y-131,x+15,y-136);ctx.closePath();ctx.fill();
  ctx.fillStyle=scout?'#68694f':'#4d5c53';ctx.beginPath();ctx.moveTo(x+18,y-138);ctx.quadraticCurveTo(x+19,y-151,x+37,y-153);ctx.quadraticCurveTo(x+54,y-151,x+57,y-138);ctx.quadraticCurveTo(x+37,y-134,x+18,y-138);ctx.fill();
  ctx.strokeStyle='#9ca294';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+19,y-138);ctx.quadraticCurveTo(x+38,y-143,x+56,y-138);ctx.stroke();
  ctx.fillStyle='#9b9b87';ctx.fillRect(x+26,y-148,20,3);
 }
 // Arms and hands: gloves, cuffs, forearm folds, rifle and sling.
 ctx.strokeStyle=coat;ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+17,y-94);ctx.lineTo(x+5,y-73);ctx.lineTo(x+18,y-62);ctx.moveTo(x+55,y-94);ctx.lineTo(x+68,y-76);ctx.lineTo(x+48,y-66);ctx.stroke();
 ctx.fillStyle=ss?'#171c20':'#4a554e';ctx.fillRect(x+2,y-78,9,6);ctx.fillRect(x+63,y-81,9,6);
 ctx.fillStyle=skin;ctx.beginPath();ctx.arc(x+18,y-61,5,0,Math.PI*2);ctx.arc(x+48,y-65,5,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#20282b';ctx.fillRect(x+14,y-67,43,6);ctx.fillStyle='#68716d';ctx.fillRect(x+18,y-70,34,3);ctx.fillStyle='#161b1d';ctx.fillRect(x+21,y-73,28,3);ctx.fillStyle='#8a918a';ctx.fillRect(x+30,y-68,4,3);
 // A clearly readable rifle/submachine gun held in both hands, with stock, receiver, barrel and sights.
 ctx.fillStyle='#171c1e';ctx.beginPath();ctx.moveTo(x+7,y-75);ctx.lineTo(x+19,y-80);ctx.lineTo(x+56,y-80);ctx.lineTo(x+76,y-77);ctx.lineTo(x+77,y-72);ctx.lineTo(x+55,y-70);ctx.lineTo(x+24,y-70);ctx.lineTo(x+15,y-66);ctx.closePath();ctx.fill();
 ctx.fillStyle='#5a4938';ctx.fillRect(x+17,y-78,12,7);ctx.fillStyle='#303b3e';ctx.fillRect(x+29,y-82,24,11);ctx.fillStyle='#89918b';ctx.fillRect(x+33,y-84,9,2);ctx.fillStyle='#111719';ctx.fillRect(x+53,y-78,25,3);ctx.fillRect(x+75,y-79,8,4);ctx.fillRect(x+38,y-70,5,7);
 ctx.strokeStyle=skin;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+22,y-62);ctx.lineTo(x+32,y-72);ctx.moveTo(x+48,y-65);ctx.lineTo(x+47,y-73);ctx.stroke();
 ctx.strokeStyle='#242a2a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+25,y-59);ctx.lineTo(x+42,y-90);ctx.stroke();
 if(!ss&&scout){ctx.fillStyle='#b5a77b';ctx.fillRect(x+4,y-97,8,7);ctx.fillStyle='#4b564e';ctx.fillRect(x+6,y-96,4,5);}
 if(assault){ctx.fillStyle='#b2aa91';ctx.fillRect(x+17,y-70,8,4);ctx.fillRect(x+49,y-70,8,4);}
 if(ss){const swing=e.knifeSwing||0;ctx.save();ctx.translate(x+57,y-58);ctx.rotate(-.45-swing*1.65);ctx.fillStyle='#30251f';ctx.fillRect(-2,-2,7,13);ctx.fillStyle='#c5cbc5';ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(4,-27);ctx.lineTo(8,-2);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();ctx.restore();}
 ctx.restore();drawAttackIndicator(e);drawStunBadge(e);
}
function drawLooper(e){
 const x=e.x,y=e.y,phase=e.attackPhase||0,jump=Math.max(0,(e.floorY??GROUND)-e.y),pulse=.5+.5*Math.sin(phase*8),reach=Math.sin(phase*11)*3;
 ctx.save();ctx.translate(x+e.w*.5,0);ctx.scale(-1,1);ctx.translate(-(x+e.w*.5),0);
 // No legs: the trunk ends in a bolted Tesla generator plate, the creature moves on its arms.
 const crouch=e.charging?13:0,bodyY=y-46-jump+crouch;
 ctx.fillStyle='#382b28';ctx.beginPath();ctx.moveTo(x+12,bodyY-22);ctx.quadraticCurveTo(x+20,bodyY-51,x+48,bodyY-48);ctx.quadraticCurveTo(x+76,bodyY-42,x+76,bodyY-9);ctx.lineTo(x+62,bodyY+7);ctx.lineTo(x+24,bodyY+6);ctx.closePath();ctx.fill();
 ctx.fillStyle='#8c594b';ctx.beginPath();ctx.moveTo(x+20,bodyY-22);ctx.quadraticCurveTo(x+27,bodyY-49,x+49,bodyY-43);ctx.lineTo(x+64,bodyY-19);ctx.lineTo(x+58,bodyY+2);ctx.lineTo(x+26,bodyY+1);ctx.closePath();ctx.fill();
 // Ragged skin panels, sutures and exposed bio-mechanical ribs.
 ctx.strokeStyle='#d18b69';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+30,bodyY-30);ctx.lineTo(x+43,bodyY-18);ctx.lineTo(x+38,bodyY-3);ctx.moveTo(x+52,bodyY-34);ctx.lineTo(x+58,bodyY-19);ctx.lineTo(x+52,bodyY-5);ctx.stroke();
 ctx.strokeStyle='#2c2726';ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+33+i*7,bodyY-15);ctx.lineTo(x+29+i*7,bodyY-3);ctx.stroke();}
 // Hunched neck and skull-like mask, with one continuous neck joining the torso.
 ctx.fillStyle='#75493e';ctx.beginPath();ctx.moveTo(x+35,bodyY-37);ctx.lineTo(x+37,bodyY-57);ctx.lineTo(x+53,bodyY-61);ctx.lineTo(x+64,bodyY-48);ctx.lineTo(x+60,bodyY-32);ctx.closePath();ctx.fill();
 ctx.fillStyle='#b7a68c';ctx.beginPath();ctx.ellipse(x+52,bodyY-57,18,16,-.18,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#292f2d';ctx.beginPath();ctx.moveTo(x+34,bodyY-59);ctx.lineTo(x+38,bodyY-73);ctx.lineTo(x+58,bodyY-75);ctx.lineTo(x+68,bodyY-62);ctx.lineTo(x+61,bodyY-54);ctx.closePath();ctx.fill();
 ctx.fillStyle='#e3bd73';ctx.globalAlpha=.8+.2*pulse;ctx.fillRect(x+42,bodyY-63,7,4);ctx.fillRect(x+57,bodyY-63,6,4);ctx.globalAlpha=1;
 ctx.fillStyle='#273033';ctx.fillRect(x+43,bodyY-48,19,9);ctx.strokeStyle='#81928a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+54,bodyY-41,7,-.4,2.9);ctx.stroke();
 // Long forearms support the whole creature; both hands have knuckles and hooked fingers.
 ctx.strokeStyle='#6c554c';ctx.lineWidth=13;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x+22,bodyY-29);ctx.lineTo(x+12+reach,bodyY-4);ctx.lineTo(x+19+reach,bodyY+18);ctx.moveTo(x+68,bodyY-28);ctx.lineTo(x+81-reach,bodyY-5);ctx.lineTo(x+74-reach,bodyY+17);ctx.stroke();
 ctx.strokeStyle='#b77a60';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+20,bodyY-27);ctx.lineTo(x+14+reach,bodyY-5);ctx.lineTo(x+20+reach,bodyY+12);ctx.moveTo(x+67,bodyY-26);ctx.lineTo(x+78-reach,bodyY-5);ctx.lineTo(x+73-reach,bodyY+11);ctx.stroke();
 for(const handX of [x+20+reach,x+74-reach]){ctx.fillStyle='#8d5a49';ctx.beginPath();ctx.ellipse(handX,bodyY+17,10,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d1a07b';ctx.lineWidth=2;for(let f=0;f<3;f++){ctx.beginPath();ctx.moveTo(handX-5+f*5,bodyY+19);ctx.lineTo(handX-8+f*5,bodyY+27);ctx.stroke();}}
 // Amputated lower-body terminates in an unmistakable half-spherical Tesla plate.
 const discY=bodyY+10;ctx.fillStyle='#1c282c';ctx.beginPath();ctx.ellipse(x+47,discY+12,33,18,0,0,Math.PI);ctx.fill();ctx.fillStyle='#647f81';ctx.beginPath();ctx.ellipse(x+47,discY+10,31,16,0,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle='#26383e';ctx.beginPath();ctx.ellipse(x+47,discY+10,24,10,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#b5d6d1';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x+47,discY+10,20,7,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#71e5f0';ctx.globalAlpha=.55+.42*pulse;ctx.beginPath();ctx.arc(x+47,discY+10,8+2*pulse,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.fillStyle='#a6b7ab';for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.arc(x+47+Math.cos(a)*25,discY+10+Math.sin(a)*10,2.3,0,Math.PI*2);ctx.fill();}
 // Charge telegraph: electric filaments crawl over the plate before ground discharge.
 if(e.charging){ctx.strokeStyle='#bafcff';ctx.lineWidth=2;ctx.globalAlpha=.7+.3*pulse;for(let i=0;i<5;i++){const sx=x+25+i*11;ctx.beginPath();ctx.moveTo(sx,discY+8);ctx.lineTo(sx+rand(-7,7),discY+20+rand(3,12));ctx.lineTo(sx+rand(-12,12),GROUND-2);ctx.stroke();}ctx.globalAlpha=1;}
 ctx.restore();
}
function drawWarDog(e){
 const x=e.x,y=e.y,phase=e.runPhase||0;ctx.save();ctx.translate(x+35,0);ctx.scale(-1,1);ctx.translate(-(x+35),0);if(e.hit>0)ctx.globalAlpha=.6;
 const stride=Math.sin(phase)*7,lift=Math.max(0,Math.cos(phase))*4;
 ctx.fillStyle='#a16d42';ctx.beginPath();ctx.ellipse(x+34,y-30,28,13,-.08,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#252729';ctx.beginPath();ctx.moveTo(x+10,y-39);ctx.lineTo(x+27,y-47);ctx.lineTo(x+52,y-43);ctx.lineTo(x+61,y-30);ctx.lineTo(x+47,y-22);ctx.lineTo(x+18,y-24);ctx.closePath();ctx.fill();
 ctx.fillStyle='#c08a55';ctx.fillRect(x+47,y-38,18,17);ctx.fillStyle='#3a3029';ctx.fillRect(x+56,y-42,17,12);if(e.dogState==='leap'||e.dogState==='latched'){ctx.fillStyle='#1a1716';ctx.fillRect(x+65,y-29-(e.biteAnim>0?3:0),15,8);ctx.fillStyle='#e4d7bd';for(let k=0;k<3;k++)ctx.fillRect(x+67+k*3,y-28,2,4);}
 ctx.fillStyle='#171c1e';ctx.beginPath();ctx.moveTo(x+53,y-42);ctx.lineTo(x+55,y-62);ctx.lineTo(x+65,y-45);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(x+65,y-43);ctx.lineTo(x+76,y-58);ctx.lineTo(x+75,y-39);ctx.closePath();ctx.fill();
 ctx.fillStyle='#d0a06a';ctx.fillRect(x+66,y-31,12,6);ctx.fillStyle='#f2d9b2';ctx.fillRect(x+68,y-29-(e.biteAnim>0?2:0),7,2);ctx.fillStyle='#111719';ctx.fillRect(x+76,y-31,5,5);ctx.fillStyle='#e5c66d';ctx.fillRect(x+67,y-42,4,4);
 ctx.fillStyle='#343b3b';ctx.fillRect(x+19,y-46,29,8);ctx.fillRect(x+25,y-40,8,17);ctx.fillStyle='#87918b';ctx.fillRect(x+27,y-45,5,4);ctx.fillRect(x+39,y-43,7,4);
 ctx.strokeStyle='#252a2b';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+18,y-42);ctx.lineTo(x+45,y-22);ctx.moveTo(x+43,y-43);ctx.lineTo(x+25,y-22);ctx.stroke();
 for(const l of [{px:13,ph:stride},{px:28,ph:-stride},{px:48,ph:-stride},{px:60,ph:stride}]){ctx.strokeStyle='#6c4b32';ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+l.px,y-24);ctx.lineTo(x+l.px+l.ph*.55,y-11-lift);ctx.lineTo(x+l.px+l.ph*.8,y-4-lift);ctx.stroke();ctx.fillStyle='#242729';ctx.fillRect(x+l.px+l.ph*.8-5,y-5-lift,12,5);}
 ctx.strokeStyle='#27282a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+12,y-34);ctx.quadraticCurveTo(x-3,y-43,x-7,y-31);ctx.stroke();ctx.restore();
}
function drawGeist(e){
 const x=e.x;
 const y=e.y;
 const p=e.flightPhase||0;
 const pulse=.5+.5*Math.sin(p*5);

 ctx.save();

 // Уменьшенная модель
 ctx.translate(x,y);
 ctx.scale(.25,.25);
 ctx.translate(-x,-y);

 ctx.globalAlpha=(e.hit>0?.48:.72)+pulse*.10;
 ctx.shadowColor='#35f7ff';
 ctx.shadowBlur=38;

 // Энергетическая аура
 const aura=ctx.createRadialGradient(
   x+57,y-67,4,
   x+57,y-67,76
 );

 aura.addColorStop(0,'rgba(219,255,255,.95)');
 aura.addColorStop(.18,'rgba(74,246,255,.78)');
 aura.addColorStop(.55,'rgba(26,170,225,.34)');
 aura.addColorStop(1,'rgba(12,71,150,0)');

 ctx.fillStyle=aura;
 ctx.beginPath();
 ctx.ellipse(x+57,y-67,76,87,0,0,Math.PI*2);
 ctx.fill();

 // Основное тело
 const shroud=ctx.createLinearGradient(
   x+26,y-137,
   x+92,y-12
 );

 shroud.addColorStop(0,'rgba(170,255,255,.92)');
 shroud.addColorStop(.28,'rgba(49,222,255,.76)');
 shroud.addColorStop(.68,'rgba(21,126,213,.48)');
 shroud.addColorStop(1,'rgba(20,66,154,.06)');

 ctx.fillStyle=shroud;
 ctx.beginPath();

 ctx.moveTo(x+56,y-145);
 ctx.quadraticCurveTo(x+8,y-119,x+21,y-65);
 ctx.quadraticCurveTo(x+25,y-26,x+56,y-5);
 ctx.quadraticCurveTo(x+90,y-29,x+96,y-68);
 ctx.quadraticCurveTo(x+105,y-119,x+56,y-145);

 ctx.closePath();
 ctx.fill();

 ctx.strokeStyle='rgba(190,255,255,.85)';
 ctx.lineWidth=3;
 ctx.stroke();

 // Энергетические кольца
 for(let i=0;i<3;i++){
   const a=p*1.4+i*2.094;

   ctx.strokeStyle=i===1
     ?'rgba(195,255,255,.8)'
     :'rgba(65,220,255,.68)';

   ctx.lineWidth=5-i;
   ctx.beginPath();

   ctx.ellipse(
     x+56,y-69,
     48+i*9,
     24+i*13,
     a,
     Math.PI*.12,
     Math.PI*1.62
   );

   ctx.stroke();
 }

 // Энергетическое ядро
 ctx.fillStyle='#eaffff';
 ctx.beginPath();
 ctx.ellipse(x+57,y-72,15,23,0,0,Math.PI*2);
 ctx.fill();

 ctx.fillStyle='#4df5ff';
 ctx.beginPath();
 ctx.ellipse(x+57,y-72,9,17,0,0,Math.PI*2);
 ctx.fill();

 // Глаза
 ctx.fillStyle='#efffff';

 for(const ex of [x+43,x+70]){
   ctx.beginPath();
   ctx.arc(ex,y-101,4.2,0,Math.PI*2);
   ctx.fill();
 }

 // Нижние энергетические шлейфы
 ctx.globalAlpha=.72;
 ctx.strokeStyle='#7af6ff';
 ctx.lineWidth=3;

 for(let i=0;i<4;i++){
   const drift=Math.sin(p*2+i*1.7)*9;

   ctx.beginPath();
   ctx.moveTo(x+39+i*11,y-28);

   ctx.quadraticCurveTo(
     x+29+i*12+drift,
     y-5,
     x+35+i*10-drift,
     y+12
   );

   ctx.stroke();
 }

 // Частицы
 ctx.fillStyle='#cfffff';

 for(let i=0;i<7;i++){
   const a=p*2.2+i*.897;

   ctx.beginPath();

   ctx.arc(
     x+56+Math.cos(a)*68,
     y-69+Math.sin(a)*52,
     1.8+(i%3),
     0,
     Math.PI*2
   );

   ctx.fill();
 }

 ctx.restore();
}
function drawHeldWeapon(x,y,offsetY=0){
 const aim=getAimAngle(),localAngle=Math.atan2(Math.sin(aim),player.facing*Math.cos(aim));
 ctx.save();ctx.translate(x+39,y-50+offsetY);ctx.rotate(localAngle);
 const dark='#20282b',edge='#566367',metal='#a6b0ac',wood='#79563b';
 if(player.weaponThrown){ctx.restore();return;}
 if(weaponIndex===0){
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
  // Thumb and curled trigger fingers overlap the grip; wrist remains attached to the arm.
  ctx.fillStyle='#c39b79';ctx.beginPath();ctx.ellipse(4,5,5,4,-.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8e6b52';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(1,5);ctx.lineTo(5,7);ctx.moveTo(3,3);ctx.lineTo(7,5);ctx.stroke();
 }else if(weaponIndex===1){
  ctx.fillStyle=dark;ctx.fillRect(-12,-5,15,5);ctx.fillRect(0,-7,39,10);ctx.fillRect(34,-4,15,4);ctx.fillRect(8,2,8,13);
  ctx.fillStyle=metal;ctx.fillRect(6,-9,23,2);ctx.fillRect(39,-3,10,2);ctx.fillStyle='#34413f';
  ctx.beginPath();ctx.moveTo(18,3);ctx.lineTo(27,3);ctx.lineTo(30,17);ctx.lineTo(23,20);ctx.lineTo(17,9);ctx.closePath();ctx.fill();
  ctx.fillStyle=wood;ctx.fillRect(-13,-4,5,4);ctx.fillStyle=edge;ctx.fillRect(13,-12,3,5);ctx.fillRect(22,-12,3,5);
 }else if(weaponIndex===2){
  ctx.fillStyle=wood;ctx.fillRect(-13,-5,21,7);ctx.fillRect(12,-4,13,8);ctx.fillStyle=dark;ctx.fillRect(0,-7,56,7);ctx.fillRect(48,-5,17,4);
  ctx.fillStyle=metal;ctx.fillRect(8,-9,55,2);ctx.fillRect(47,0,17,2);ctx.fillStyle='#4a3023';ctx.fillRect(9,2,8,13);ctx.fillRect(25,1,16,5);
  ctx.strokeStyle='#a78a62';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(16,3);ctx.lineTo(39,3);ctx.stroke();
 }else if(weaponIndex===3){
  ctx.fillStyle=dark;ctx.fillRect(-12,-5,18,6);ctx.fillRect(1,-8,49,10);ctx.fillRect(46,-5,25,4);ctx.fillRect(13,2,8,15);
  ctx.fillStyle=metal;ctx.fillRect(35,-10,34,2);ctx.fillRect(61,-7,10,3);ctx.fillRect(5,-11,24,3);
  ctx.fillStyle='#303a39';ctx.beginPath();ctx.moveTo(24,2);ctx.lineTo(34,2);ctx.lineTo(38,18);ctx.lineTo(31,21);ctx.lineTo(24,9);ctx.closePath();ctx.fill();
  ctx.fillStyle=wood;ctx.fillRect(-12,-4,9,4);ctx.fillStyle=edge;ctx.fillRect(10,-13,3,5);ctx.fillRect(27,-13,3,5);
  } else if (weaponIndex === 4) {
    // Dedicated PANZERFAUST 60: steel tube, shaped charge, rear venturi and wood grips.
    const loaded=weapons[4].ammo>0;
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
      const loadProgress=player.panzerLoadTimer>0?1-player.panzerLoadTimer/.46:1;
      const slide=player.panzerLoadTimer>0?10+(1-loadProgress)*25:0;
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
}else if(weaponIndex===6){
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
 // Hands grip only the receiver/grip area; they do not obscure the pistol silhouette.
 ctx.fillStyle='#3a3028';ctx.fillRect(1,4,9,6);
 ctx.fillStyle='#6c7658';ctx.fillRect(3,3,6,4);
 if(weaponIndex!==0){ctx.fillStyle='#3a3028';ctx.fillRect(34,-1,10,6);ctx.fillStyle='#6c7658';ctx.fillRect(36,-3,6,4);}
 ctx.restore();
}


function drawMuzzleFlash(f){
 const k=Math.max(0,f.life/f.max),palette=[['#fff2c7','#f5c36b'],['#d6fff0','#57dfb4'],['#f3fbff','#79b9f3'],['#fff0ff','#bd8df0'],['#f8ffff','#69e8f4'],['#eaffff','#65dff6']][f.weapon];
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.globalAlpha=k;const len=[12,17,24,20,34,30,23][f.weapon],wid=[5,8,13,8,15,5,12][f.weapon];ctx.fillStyle=palette[1];ctx.beginPath();ctx.moveTo(0,-wid*.35);ctx.lineTo(len*.55,-wid);ctx.lineTo(len,0);ctx.lineTo(len*.55,wid);ctx.lineTo(0,wid*.35);ctx.closePath();ctx.fill();ctx.fillStyle=palette[0];ctx.fillRect(0,-wid*.22,len*.62,wid*.44);if(f.weapon===4||f.weapon===6){ctx.strokeStyle=f.weapon===6?'#91f4ff':'#b8fbff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(len*.35,0,wid*1.2,-1.1,1.1);ctx.stroke();}ctx.restore();
}

function drawProjectile(b){
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle||0);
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
 const c=!!player.crouch,meleeActive=player.meleeAnim>0;
 if(c){
  ctx.fillStyle='#4c5747';ctx.fillRect(x+3,y-17,21,12);ctx.fillRect(x+19,y-13,25,9);ctx.fillStyle='#272b2b';ctx.fillRect(x+1,y-7,19,6);ctx.fillRect(x+34,y-6,17,5);
  ctx.fillStyle='#56664c';ctx.fillRect(x+5,y-39,36,22);ctx.fillRect(x+20,y-46,23,13);ctx.fillStyle='#c79b75';ctx.fillRect(x+29,y-57,17,14);drawBJHair(x+37,y-49,.78);
  ctx.fillStyle='#39483a';ctx.fillRect(x+14,y-36,10,6);ctx.fillStyle='#dedbd0';ctx.fillRect(x+6,y-34,11,7);ctx.fillStyle='#a64c43';for(let yy=0;yy<7;yy+=2)ctx.fillRect(x+6,y-34+yy,11,1);ctx.fillStyle='#54708a';ctx.fillRect(x+6,y-34,4,3);
  if(!meleeActive)drawHeldWeapon(x,y,12);
 }else{
  const gait=Math.sin(player.walk*1.25),lift=Math.max(0,Math.cos(player.walk*1.25))*4;ctx.strokeStyle='#4c5945';ctx.lineWidth=11;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+12,y-28);ctx.lineTo(x+12+gait*9,y-13-lift);ctx.lineTo(x+12+gait*13,y-4-lift);ctx.moveTo(x+32,y-28);ctx.lineTo(x+32-gait*9,y-13+lift);ctx.lineTo(x+32-gait*13,y-4+lift);ctx.stroke();ctx.fillStyle='#292d2c';ctx.fillRect(x+2+gait*13,y-7-lift,19,7);ctx.fillRect(x+23-gait*13,y-7+lift,20,7);
  ctx.fillStyle='#303e3b';ctx.fillRect(x-2,y-62,10,34);ctx.fillStyle='#53664b';ctx.beginPath();ctx.moveTo(x+7,y-65);ctx.lineTo(x+15,y-72);ctx.lineTo(x+36,y-72);ctx.lineTo(x+44,y-63);ctx.lineTo(x+41,y-27);ctx.lineTo(x+7,y-27);ctx.closePath();ctx.fill();ctx.fillStyle='#778269';ctx.fillRect(x+15,y-62,5,25);ctx.fillRect(x+32,y-62,5,25);ctx.strokeStyle='#303d31';ctx.lineWidth=2;ctx.strokeRect(x+10,y-58,10,11);ctx.strokeRect(x+31,y-58,10,11);ctx.beginPath();ctx.moveTo(x+20,y-69);ctx.lineTo(x+27,y-62);ctx.lineTo(x+34,y-69);ctx.stroke();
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
function drawCover(c){const y=GROUND-c.h;ctx.save();
 if(c.type==='gothic_column'){
  // Former world obstacle: now a non-jump-blocking stone cover object.
  ctx.fillStyle='#343b3c';ctx.fillRect(c.x+10,y+24,c.w-20,c.h-30);
  ctx.fillStyle='#68716d';ctx.fillRect(c.x+4,y+15,c.w-8,15);ctx.fillRect(c.x,y+4,c.w,15);ctx.fillRect(c.x+6,GROUND-19,c.w-12,19);
  ctx.fillStyle='#8f9487';for(let k=0;k<3;k++)ctx.fillRect(c.x+17+k*10,y+28,3,c.h-58);
  ctx.fillStyle='#292f31';ctx.fillRect(c.x+22,y+43,4,c.h-73);ctx.fillRect(c.x+33,y+43,4,c.h-73);
  ctx.strokeStyle='#a7a58f';ctx.lineWidth=1.5;ctx.strokeRect(c.x+5,y+5,c.w-10,8);
  ctx.fillStyle='#d0b46d';ctx.beginPath();ctx.arc(c.x+c.w/2,y+31,3,0,Math.PI*2);ctx.fill();
 }else if(c.type==='reliquary_arch'){
  ctx.fillStyle='#343c3f';ctx.fillRect(c.x+5,y+56,22,c.h-56);ctx.fillRect(c.x+c.w-27,y+56,22,c.h-56);
  ctx.fillStyle='#69746f';ctx.fillRect(c.x,y+45,33,15);ctx.fillRect(c.x+c.w-33,y+45,33,15);
  ctx.beginPath();ctx.moveTo(c.x+16,y+58);ctx.lineTo(c.x+16,y+45);ctx.quadraticCurveTo(c.x+c.w/2,y-18,c.x+c.w-16,y+45);ctx.lineTo(c.x+c.w-16,y+58);ctx.closePath();ctx.fill();
  ctx.fillStyle='#131c20';ctx.beginPath();ctx.moveTo(c.x+34,GROUND);ctx.lineTo(c.x+34,y+57);ctx.quadraticCurveTo(c.x+c.w/2,y+6,c.x+c.w-34,y+57);ctx.lineTo(c.x+c.w-34,GROUND);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#8d958b';ctx.lineWidth=2;for(let gx=c.x+45;gx<c.x+c.w-36;gx+=13){ctx.beginPath();ctx.moveTo(gx,y+75);ctx.lineTo(gx,GROUND-3);ctx.stroke();}
  ctx.strokeStyle='#b58c4c';ctx.beginPath();ctx.moveTo(c.x+38,y+116);ctx.lineTo(c.x+c.w-38,y+116);ctx.stroke();
 }else if(c.bunker){ctx.fillStyle='#59625b';ctx.fillRect(c.x,y+13,c.w,c.h-13);ctx.fillStyle='#737e72';ctx.beginPath();ctx.moveTo(c.x-8,y+17);ctx.lineTo(c.x+8,y+5);ctx.lineTo(c.x+c.w-8,y+5);ctx.lineTo(c.x+c.w+8,y+17);ctx.closePath();ctx.fill();ctx.fillStyle='#171f20';ctx.fillRect(c.x+12,y+25,c.w-24,24);ctx.fillStyle='#a1a18c';ctx.fillRect(c.x+4,y+13,c.w-8,4);ctx.fillStyle='#3d4742';ctx.fillRect(c.x+15,GROUND-9,c.w-30,9);ctx.fillStyle='#202a27';ctx.fillRect(c.x+12,y+22,c.w-24,3);ctx.fillRect(c.x+12,y+48,c.w-24,3);}
 else if(c.bush){
  // A tall, irregular hedge of overlapping leaf masses; no box frame or rectangular backing.
  ctx.fillStyle='#1d2b25';ctx.beginPath();ctx.ellipse(c.x+c.w*.5,GROUND-17,c.w*.52,18,0,0,Math.PI*2);ctx.fill();
  const dark=[[-2,42,21],[18,29,24],[38,40,23],[58,25,25],[78,39,22],[96,31,18]];
  ctx.fillStyle='#293a2e';for(const [dx,cy,r] of dark){ctx.beginPath();ctx.arc(c.x+dx,GROUND-cy,r,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#4a6245';const leaves=[[5,52,14],[24,52,16],[45,58,15],[66,49,17],[86,53,14],[104,44,12],[35,36,14],[72,34,15]];
  for(const [dx,cy,r] of leaves){ctx.beginPath();ctx.arc(c.x+dx,GROUND-cy,r,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#71805a';for(let i=0;i<10;i++){const lx=c.x+5+(i*19)%86,ly=GROUND-43-(i%3)*8;ctx.beginPath();ctx.ellipse(lx,ly,4,8,(i%2?-.6:.6),0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#87956a';ctx.lineWidth=1.5;ctx.globalAlpha=.7;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(c.x+12+i*17,GROUND-8);ctx.quadraticCurveTo(c.x+7+i*17,GROUND-25,c.x+15+i*17,GROUND-39);ctx.stroke();}ctx.globalAlpha=1;
 }
 else{ctx.fillStyle=c.high?'#58636a':'#75684f';ctx.fillRect(c.x,y,c.w,c.h);ctx.fillStyle=c.high?'#879197':'#a28d68';ctx.fillRect(c.x,y,c.w,7);ctx.fillStyle='#303a3e';for(let xx=c.x+12;xx<c.x+c.w-5;xx+=25)ctx.fillRect(xx,y+14,4,c.h-18);}
 if(!c.bush&&!c.bunker&&!c.type){ctx.strokeStyle='#a9b0ab';ctx.globalAlpha=.16;ctx.beginPath();ctx.moveTo(c.x+4,y+1);ctx.lineTo(c.x+c.w-4,y+1);ctx.moveTo(c.x+4,GROUND-2);ctx.lineTo(c.x+c.w-4,GROUND-2);ctx.stroke();}ctx.restore();}
function drawObstacle(o){
 const x=o.x,y=GROUND-o.h;ctx.save();
 if(o.type==='barrel'){
  ctx.fillStyle='#8f302b';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle='#d0b5a0';ctx.fillRect(x,y+9,o.w,6);ctx.fillRect(x,GROUND-12,o.w,5);ctx.fillStyle='#542523';ctx.fillRect(x+7,y+16,o.w-14,24);ctx.fillStyle='#f0d0a5';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText('TNT',x+o.w/2,y+32);ctx.fillStyle='#e2a08a';ctx.fillRect(x+5,y+3,5,5);ctx.fillRect(x+o.w-10,y+3,5,5);
 }else if(o.type==='debris'){
  ctx.fillStyle='#77746a';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle='#9a9384';ctx.fillRect(x+8,y+5,o.w-16,5);ctx.fillStyle='#4c5353';ctx.beginPath();ctx.moveTo(x+8,y+o.h);ctx.lineTo(x+25,y+4);ctx.lineTo(x+39,y+o.h);ctx.fill();
 }else if(o.type==='barbed'){
  ctx.fillStyle='#4d5350';ctx.fillRect(x+5,y+18,o.w-10,5);ctx.fillRect(x+8,y+4,5,o.h-4);ctx.fillRect(x+o.w-13,y+4,5,o.h-4);ctx.strokeStyle='#a3aaa2';ctx.lineWidth=2;ctx.beginPath();for(let px=x+4;px<x+o.w-4;px+=13){ctx.moveTo(px,y+7);ctx.lineTo(px+13,y+o.h-6);ctx.moveTo(px,y+o.h-6);ctx.lineTo(px+13,y+7);}ctx.stroke();ctx.fillStyle='#737a73';ctx.fillRect(x+3,GROUND-4,o.w-6,4);
 }else if(o.type==='mine'){
  ctx.fillStyle='#35413c';ctx.beginPath();ctx.ellipse(x+o.w/2,GROUND-10,o.w*.48,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#69796b';ctx.fillRect(x+7,GROUND-21,o.w-14,10);ctx.fillStyle=o.triggered?'#ff6f4c':Math.sin(o.phase*5)>0?'#f3bd64':'#4f5d4f';ctx.fillRect(x+o.w/2-4,GROUND-23,8,4);ctx.strokeStyle='#242c2a';ctx.strokeRect(x+7,GROUND-21,o.w-14,10);
 }else if(o.type==='electric'){
  ctx.fillStyle='#303a40';ctx.fillRect(x,y,8,o.h);ctx.fillRect(x+o.w-8,y,8,o.h);ctx.fillStyle='#59666b';ctx.fillRect(x+8,y+5,o.w-16,7);ctx.fillRect(x+8,GROUND-12,o.w-16,7);ctx.strokeStyle=o.active?'#71d8ed':'#617077';ctx.lineWidth=3;ctx.beginPath();for(let yy=y+12;yy<GROUND-9;yy+=18){ctx.moveTo(x+9,yy);ctx.lineTo(x+o.w/2+(Math.sin(o.phase*8+yy)*9),yy+8);ctx.lineTo(x+o.w-9,yy+14);}ctx.stroke();if(o.active){ctx.fillStyle='#d8fbff';ctx.fillRect(x+o.w/2-2,y+o.h*.45,4,4);}
 }else if(o.type==='concrete'){
  ctx.fillStyle='#535c5c';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle='#7e8884';ctx.fillRect(x+5,y+6,o.w-10,8);ctx.fillStyle='#394445';ctx.fillRect(x+8,y+24,12,o.h-28);ctx.fillRect(x+o.w-21,y+24,12,o.h-28);ctx.strokeStyle='#a2a9a0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8,y+40);ctx.lineTo(x+o.w-8,y+54);ctx.moveTo(x+10,y+70);ctx.lineTo(x+o.w-17,y+86);ctx.stroke();
 }else if(o.type==='flame'){
  ctx.fillStyle='#343c3e';ctx.fillRect(x+5,GROUND-16,o.w-10,14);ctx.fillStyle='#777c75';ctx.fillRect(x+11,GROUND-25,o.w-22,9);ctx.fillStyle='#282f31';ctx.fillRect(x+o.w/2-7,GROUND-32,14,8);
  if(o.active){ctx.fillStyle='#bf542b';ctx.beginPath();ctx.moveTo(x+10,GROUND-27);ctx.quadraticCurveTo(x+2,GROUND-72,x+o.w*.38,GROUND-93);ctx.quadraticCurveTo(x+o.w*.46,GROUND-60,x+o.w*.52,GROUND-104);ctx.quadraticCurveTo(x+o.w*.82,GROUND-67,x+o.w-8,GROUND-27);ctx.closePath();ctx.fill();ctx.fillStyle='#f7b653';ctx.beginPath();ctx.moveTo(x+20,GROUND-25);ctx.quadraticCurveTo(x+20,GROUND-62,x+o.w*.53,GROUND-75);ctx.quadraticCurveTo(x+o.w*.78,GROUND-45,x+o.w-17,GROUND-25);ctx.closePath();ctx.fill();}
 }else if(o.type==='sandbag'){
  // Low military sandbag barricade: staggered olive canvas sacks with seams and dirt.
  for(let row=0;row<2;row++)for(let j=0;j<5;j++){
   const sx=x+4+j*21+(row%2)*9,sy=GROUND-20-row*17;
   ctx.fillStyle=row===0?'#77745a':'#625f4b';ctx.beginPath();ctx.roundRect(sx,sy,25,17,7);ctx.fill();
   ctx.strokeStyle='#aaa184';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(sx+5,sy+5);ctx.quadraticCurveTo(sx+12,sy+1,sx+20,sy+5);ctx.stroke();
   ctx.fillStyle='#494b3d';ctx.fillRect(sx+3,sy+13,19,2);
  }
 }else if(o.type==='pillar'){ctx.fillStyle='#343e42';ctx.fillRect(x+8,y,o.w-16,o.h);ctx.fillStyle='#7b8580';ctx.fillRect(x,y+5,o.w,12);ctx.fillRect(x+4,GROUND-10,o.w-8,10);ctx.fillStyle='#20292d';ctx.fillRect(x+17,y+25,14,o.h-40);ctx.strokeStyle='#9da69e';ctx.lineWidth=2;ctx.strokeRect(x+8,y,o.w-16,o.h);
   }else if(o.type==='gothic_column'){
  // Freestanding carved limestone pier with a fluted shaft and a weathered capital.
  ctx.fillStyle='#343b3c';ctx.fillRect(x+10,y+24,o.w-20,o.h-30);
  ctx.fillStyle='#68716d';ctx.fillRect(x+4,y+15,o.w-8,15);ctx.fillRect(x,y+4,o.w,15);ctx.fillRect(x+6,GROUND-19,o.w-12,19);
  ctx.fillStyle='#8f9487';for(let k=0;k<3;k++)ctx.fillRect(x+17+k*10,y+28,3,o.h-58);
  ctx.fillStyle='#292f31';ctx.fillRect(x+22,y+43,4,o.h-73);ctx.fillRect(x+33,y+43,4,o.h-73);
  ctx.strokeStyle='#a7a58f';ctx.lineWidth=1.5;ctx.strokeRect(x+5,y+5,o.w-10,8);
  ctx.fillStyle='#d0b46d';ctx.beginPath();ctx.arc(x+o.w/2,y+31,3,0,Math.PI*2);ctx.fill();
 }else if(o.type==='reliquary_arch'){
  // Ornamental but solid stone portal with an iron grille in the central opening.
  ctx.fillStyle='#343c3f';ctx.fillRect(x+5,y+56,22,o.h-56);ctx.fillRect(x+o.w-27,y+56,22,o.h-56);
  ctx.fillStyle='#69746f';ctx.fillRect(x,y+45,33,15);ctx.fillRect(x+o.w-33,y+45,33,15);
  ctx.beginPath();ctx.moveTo(x+16,y+58);ctx.lineTo(x+16,y+45);ctx.quadraticCurveTo(x+o.w/2,y-18,x+o.w-16,y+45);ctx.lineTo(x+o.w-16,y+58);ctx.closePath();ctx.fill();
  ctx.fillStyle='#131c20';ctx.beginPath();ctx.moveTo(x+34,y+GROUND-y);ctx.lineTo(x+34,y+57);ctx.quadraticCurveTo(x+o.w/2,y+6,x+o.w-34,y+57);ctx.lineTo(x+o.w-34,GROUND-y);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#b1a184';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+o.w/2,y+25);ctx.lineTo(x+o.w/2,GROUND);ctx.stroke();
  ctx.strokeStyle='#8d958b';ctx.lineWidth=2;for(let gx=x+45;gx<x+o.w-36;gx+=13){ctx.beginPath();ctx.moveTo(gx,y+75);ctx.lineTo(gx,GROUND-3);ctx.stroke();}
  ctx.strokeStyle='#b58c4c';ctx.beginPath();ctx.moveTo(x+38,y+116);ctx.lineTo(x+o.w-38,y+116);ctx.stroke();
  ctx.fillStyle='#c0a56b';ctx.fillRect(x+o.w/2-4,y+46,8,17);
}else if(o.type==='searchlight'){ctx.fillStyle='#28353a';ctx.fillRect(x+24,y+24,10,o.h-24);ctx.fillStyle='#68767a';ctx.fillRect(x+14,y+55,30,8);ctx.strokeStyle='#8d9998';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+29,y+58);ctx.lineTo(x+8,GROUND-4);ctx.moveTo(x+29,y+58);ctx.lineTo(x+49,GROUND-4);ctx.stroke();ctx.fillStyle='#1b2429';ctx.beginPath();ctx.roundRect(x+4,y+3,50,31,6);ctx.fill();ctx.fillStyle='#98a9a5';ctx.fillRect(x+11,y+10,36,5);ctx.fillStyle='#d6d5b0';ctx.beginPath();ctx.ellipse(x+29,y+22,15,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f2d98b';ctx.globalAlpha=.22+.1*Math.sin(o.phase*2);ctx.beginPath();ctx.moveTo(x+17,y+31);ctx.lineTo(x-90,GROUND);ctx.lineTo(x+140,GROUND);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  }else if(o.type==='stone_sentinel'){
   // Castle gargoyle: crouched stone beast with horns, snarling face and clawed forelimbs (not a bat).
   ctx.fillStyle='#303a3b';ctx.beginPath();ctx.ellipse(x+o.w*.52,GROUND-24,39,19,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#56615d';ctx.beginPath();ctx.moveTo(x+22,GROUND-30);ctx.lineTo(x+26,GROUND-61);ctx.lineTo(x+42,GROUND-78);ctx.lineTo(x+62,GROUND-68);ctx.lineTo(x+77,GROUND-43);ctx.lineTo(x+67,GROUND-25);ctx.closePath();ctx.fill();
   ctx.fillStyle='#737c72';ctx.beginPath();ctx.moveTo(x+43,GROUND-66);ctx.lineTo(x+52,GROUND-91);ctx.lineTo(x+57,GROUND-69);ctx.lineTo(x+71,GROUND-86);ctx.lineTo(x+69,GROUND-57);ctx.closePath();ctx.fill();
   ctx.fillStyle='#242d30';ctx.beginPath();ctx.moveTo(x+52,GROUND-55);ctx.lineTo(x+78,GROUND-49);ctx.lineTo(x+70,GROUND-34);ctx.lineTo(x+48,GROUND-36);ctx.closePath();ctx.fill();
   ctx.fillStyle='#e5b66c';ctx.fillRect(x+57,GROUND-51,5,4);ctx.fillRect(x+69,GROUND-50,4,4);
   ctx.strokeStyle='#8b9588';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+35,GROUND-36);ctx.lineTo(x+20,GROUND-14);ctx.lineTo(x+10,GROUND-12);ctx.moveTo(x+69,GROUND-36);ctx.lineTo(x+83,GROUND-15);ctx.lineTo(x+94,GROUND-13);ctx.stroke();
   ctx.fillStyle='#9aa295';for(const cx of [x+9,x+20,x+84,x+95]){ctx.beginPath();ctx.moveTo(cx-3,GROUND-12);ctx.lineTo(cx+1,GROUND-22);ctx.lineTo(cx+4,GROUND-11);ctx.closePath();ctx.fill();}
   ctx.fillStyle='#414c4b';ctx.fillRect(x+5,GROUND-7,o.w-10,7);
  }else if(o.type==='signal_mast'){ctx.strokeStyle='#59686b';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x+o.w/2,y+12);ctx.lineTo(x+5,GROUND-4);ctx.moveTo(x+o.w/2,y+12);ctx.lineTo(x+o.w-5,GROUND-4);ctx.stroke();ctx.strokeStyle='#a1aaa2';ctx.lineWidth=2.5;ctx.beginPath();for(let yy=y+28;yy<GROUND-4;yy+=24){ctx.moveTo(x+8,yy);ctx.lineTo(x+o.w-8,yy+22);ctx.moveTo(x+o.w-8,yy);ctx.lineTo(x+8,yy+22);}ctx.moveTo(x+o.w/2,y+4);ctx.lineTo(x+o.w/2,y-18);ctx.stroke();ctx.fillStyle='#344349';ctx.fillRect(x+6,y+25,o.w-12,8);ctx.fillStyle=Math.sin(o.phase*5)>0?'#f17b66':'#8d383b';ctx.beginPath();ctx.arc(x+o.w/2,y+2,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#77847e';ctx.fillRect(x-4,GROUND-7,o.w+8,7);
  }else if(o.type==='halftrack'){
   // Wrecked open-top German half-track: front wheels, rear continuous tracks and angular troop hull.
   ctx.fillStyle='#202827';ctx.beginPath();ctx.roundRect(x+42,GROUND-26,86,22,9);ctx.fill();
   ctx.strokeStyle='#788078';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(x+43,GROUND-29,84,25,9);ctx.stroke();
   for(let wx=x+52;wx<x+122;wx+=14){ctx.fillStyle='#414b48';ctx.beginPath();ctx.arc(wx,GROUND-16,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#92998d';ctx.lineWidth=1.5;ctx.stroke();}
   ctx.fillStyle='#4e5c4c';ctx.beginPath();ctx.moveTo(x+12,GROUND-30);ctx.lineTo(x+20,GROUND-55);ctx.lineTo(x+42,GROUND-65);ctx.lineTo(x+118,GROUND-61);ctx.lineTo(x+137,GROUND-36);ctx.lineTo(x+131,GROUND-27);ctx.closePath();ctx.fill();
   ctx.fillStyle='#788477';ctx.beginPath();ctx.moveTo(x+20,GROUND-53);ctx.lineTo(x+43,GROUND-62);ctx.lineTo(x+114,GROUND-58);ctx.lineTo(x+128,GROUND-38);ctx.lineTo(x+32,GROUND-40);ctx.closePath();ctx.fill();
   ctx.fillStyle='#222d2c';ctx.fillRect(x+48,GROUND-56,51,15);ctx.fillStyle='#303b36';ctx.fillRect(x+54,GROUND-53,38,9);
   ctx.fillStyle='#20282a';ctx.beginPath();ctx.arc(x+26,GROUND-24,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#90978a';ctx.lineWidth=3;ctx.stroke();
   ctx.fillStyle='#9b8b68';ctx.fillRect(x+8,GROUND-38,14,4);ctx.fillRect(x+113,GROUND-46,13,4);
   ctx.strokeStyle='#b9a17a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+72,GROUND-58);ctx.lineTo(x+83,GROUND-74);ctx.lineTo(x+91,GROUND-60);ctx.stroke();
   ctx.fillStyle='#a7a293';ctx.globalAlpha=.3+.16*Math.sin(o.phase*3);ctx.beginPath();ctx.arc(x+91,GROUND-77,9,0,Math.PI*2);ctx.arc(x+103,GROUND-85,12,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }else if(o.type==='bypass_route'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*2);
   // A continuous elevated steel service gantry with visible access ramps at both ends.
   ctx.fillStyle='#1a2429';ctx.fillRect(x+4,py+14,o.w-8,GROUND-py-12);ctx.fillStyle='#354247';ctx.fillRect(x+2,py+5,o.w-4,12);ctx.fillStyle='#77827d';ctx.fillRect(x,py,o.w,7);ctx.fillStyle='#a28b59';ctx.fillRect(x+5,py+7,o.w-10,2);ctx.fillStyle='#202b30';ctx.fillRect(x+8,py+9,o.w-16,7);ctx.strokeStyle='#aeb6a6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+4,py-1);ctx.lineTo(x+4,py-15);ctx.moveTo(x+o.w-4,py-1);ctx.lineTo(x+o.w-4,py-15);ctx.stroke();
   for(let sx=x+18;sx<x+o.w-12;sx+=42){ctx.fillStyle='#4b5858';ctx.fillRect(sx,py+18,7,GROUND-py-18);ctx.fillStyle='#929b8e';ctx.fillRect(sx-3,py+18,13,3);}
   // Stair-step approaches make the safe path legible before the obstacle reaches the player.
   for(let side=0;side<2;side++){const bx=side?x+o.w-90:x;for(let i=0;i<6;i++){const sy=side?py+i*24:GROUND-(i+1)*24;const sx=side?bx+i*15:bx+i*15;ctx.fillStyle=i%2?'#3b484a':'#596663';ctx.fillRect(sx,sy,18,7);ctx.fillStyle='#9b9b88';ctx.fillRect(sx,sy,18,2);}}
   ctx.fillStyle=`rgba(113,229,236,${.5+.25*pulse})`;for(let sx=x+35;sx<x+o.w-25;sx+=90){ctx.fillRect(sx,py+3,24,2);}
  }else if(o.type==='bonus_platform'){const py=o.platformY,pulse=.5+.5*Math.sin(o.phase*2.2); 
   // Floating Wehrmacht-era service gantry: riveted steel, field-paint and Veil power cell.
   ctx.fillStyle='#11191e';ctx.fillRect(x-3,py+17,o.w+6,10);ctx.fillStyle='#303b40';ctx.fillRect(x,py+2,o.w,17);ctx.fillStyle='#66716e';ctx.fillRect(x+3,py,o.w-6,5);ctx.fillStyle='#46534f';ctx.fillRect(x+5,py+6,o.w-10,7);ctx.fillStyle='#222d31';ctx.fillRect(x+7,py+14,o.w-14,7);
   ctx.fillStyle='#a48b56';ctx.fillRect(x+7,py+3,o.w-14,2);ctx.fillStyle='#1d2528';ctx.fillRect(x+12,py+8,34,7);ctx.fillRect(x+o.w-46,py+8,34,7);
   ctx.fillStyle='#c2a15f';for(let bx=x+9;bx<x+o.w-8;bx+=18){ctx.beginPath();ctx.arc(bx,py+5,1.4,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#202b30';ctx.fillRect(x+o.w*.5-14,py-3,28,13);ctx.fillStyle=`rgba(111,216,218,${.55+.28*pulse})`;ctx.fillRect(x+o.w*.5-8,py-1,16,8);ctx.fillStyle='#d4e6dc';ctx.fillRect(x+o.w*.5-3,py+1,6,4);
   ctx.strokeStyle='#b9a16b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+o.w*.5-12,py+8);ctx.lineTo(x+o.w*.5-21,py+18);ctx.moveTo(x+o.w*.5+12,py+8);ctx.lineTo(x+o.w*.5+21,py+18);ctx.stroke();
   ctx.fillStyle='#d0b06e';for(const sx of [x+4,x+o.w-8]){ctx.fillRect(sx,py+18,4,8);ctx.fillStyle='#303b40';ctx.fillRect(sx-3,py+24,10,3);}
   ctx.globalAlpha=.16+.12*pulse;ctx.fillStyle='#8ffaff';ctx.fillRect(x+o.w*.5-18,py-7,36,4);ctx.globalAlpha=1;

  }else if(o.type==='caltrops'){ctx.fillStyle='#59615e';for(let cx=x+3;cx<x+o.w;cx+=17){ctx.beginPath();ctx.moveTo(cx,GROUND);ctx.lineTo(cx+8,GROUND-20);ctx.lineTo(cx+15,GROUND);ctx.closePath();ctx.fill();}ctx.fillStyle='#9ca39a';ctx.fillRect(x,GROUND-3,o.w,3);
  }else if(o.type==='overhang'){
  ctx.fillStyle='#3a4142';ctx.fillRect(x,GROUND-150,o.w,13);ctx.fillStyle='#6d7772';ctx.fillRect(x+5,GROUND-155,o.w-10,6);ctx.fillStyle='#9b9f93';for(let sx=x+9;sx<x+o.w-8;sx+=16){ctx.beginPath();ctx.moveTo(sx,GROUND-137);ctx.lineTo(sx+7,GROUND-112);ctx.lineTo(sx+14,GROUND-137);ctx.closePath();ctx.fill();}ctx.fillStyle='#252c2c';ctx.fillRect(x+2,GROUND-165,8,18);ctx.fillRect(x+o.w-10,GROUND-165,8,18);
 }
 ctx.restore();
}
function drawEnemyHazards(){
 for(const h of hazards){ctx.save();ctx.globalAlpha=Math.min(.68,h.life<.5?h.life*1.3:.68);ctx.fillStyle='#9fce63';ctx.beginPath();ctx.ellipse(h.x+h.w/2,h.y,h.w/2,h.h/2,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#dcf0a1';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(h.x+7,h.y);ctx.lineTo(h.x+h.w-8,h.y-1);ctx.stroke();ctx.restore();}
}
function drawEnemyProjectile(b){
 ctx.save();ctx.translate(b.x,b.y);
 if(b.type==='grenade'||b.type==='playergrenade'){ctx.fillStyle=b.type==='playergrenade'?'#59664b':'#65705b';ctx.beginPath();ctx.ellipse(0,0,7,8,.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d6c18b';ctx.lineWidth=1.8;ctx.stroke();ctx.fillStyle='#aeb6a0';ctx.fillRect(-2,-10,5,3);ctx.strokeStyle='#d4c9a4';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(2,-8);ctx.lineTo(7,-12);ctx.lineTo(9,-10);ctx.stroke();if(b.type==='playergrenade'&&Math.floor(gameClock*12)%2===0){ctx.fillStyle='#f4b85c';ctx.fillRect(-1,-12,3,3);}}
 else if(b.type==='acid'){const pulse=.75+.25*Math.sin(gameClock*26);ctx.shadowColor='#a8ed58';ctx.shadowBlur=18;ctx.fillStyle='rgba(133,205,63,.42)';ctx.beginPath();ctx.ellipse(-5,2,13,8,-.22,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a9d95d';ctx.beginPath();ctx.moveTo(-12,0);ctx.quadraticCurveTo(-8,-12,1,-8);ctx.quadraticCurveTo(14,-5,10,3);ctx.quadraticCurveTo(5,12,-4,8);ctx.closePath();ctx.fill();ctx.fillStyle='#f0ffad';ctx.beginPath();ctx.ellipse(-2,-3,4,3,-.4,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#dcff87';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,10*pulse,.3,2.8);ctx.stroke();ctx.fillStyle='#c9f477';for(let i=0;i<3;i++){const a=gameClock*9+i*2.1;ctx.beginPath();ctx.arc(Math.cos(a)*12,Math.sin(a)*7,1.5,0,Math.PI*2);ctx.fill();}}
 else if(b.type==='uberBullet'){ctx.shadowColor='#ffb84f';ctx.shadowBlur=12;ctx.fillStyle='#ffbd55';ctx.fillRect(-7,-3,14,6);ctx.fillStyle='#fff0b5';ctx.fillRect(-3,-2,6,4);}
 else if(b.type==='knife'){ctx.rotate(Math.atan2(b.vy,b.vx));ctx.fillStyle='#252b2b';ctx.fillRect(-2,-2,7,4);ctx.fillStyle='#d8ddd5';ctx.beginPath();ctx.moveTo(3,-3);ctx.lineTo(15,0);ctx.lineTo(3,3);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();}
 else if(b.type==='energy'){ctx.fillStyle='#79d9e8';ctx.fillRect(-7,-3,14,6);ctx.fillStyle='#e4feff';ctx.fillRect(-2,-2,6,4);}
 else if(b.type==='beam'){ctx.fillStyle='#63d8ed';ctx.fillRect(-25,-7,50,14);ctx.fillStyle='#e4fbff';ctx.fillRect(-22,-2,43,4);}
  else if(b.type==='teslaPulse'){const r=170*Math.min(1,(b.age||0)/(b.maxLife||.46));ctx.strokeStyle='#9af6ff';ctx.lineWidth=5;ctx.globalAlpha=Math.max(0,b.life/(b.maxLife||.46));ctx.beginPath();ctx.ellipse(0,(b.floorY??GROUND)-b.y,r*.55,18,0,Math.PI,Math.PI*2);ctx.stroke();ctx.strokeStyle='#e8ffff';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<7;i++){const px=-r+i*r/3;ctx.moveTo(px,GROUND-b.y-8);ctx.lineTo(px+rand(-7,7),GROUND-b.y-rand(16,34));ctx.lineTo(px+rand(-10,10),GROUND-b.y-4);}ctx.stroke();}
  else if(b.type==='geist'){ctx.fillStyle='#9ee9df';ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#effffb';ctx.beginPath();ctx.arc(-2,-2,3,0,Math.PI*2);ctx.fill();}
 else{ctx.fillStyle='#ffca73';ctx.fillRect(-5,-2,10,5);ctx.fillStyle='#fff1bb';ctx.fillRect(-2,-2,4,2);}
 ctx.restore();
}

function drawBarracksDoor(dx,floorY,tag='ROOM',open=false){
 const doorH=102,top=floorY-doorH,w=48;ctx.save();
 ctx.fillStyle='#0c1419';ctx.fillRect(dx,top,w,doorH);ctx.fillStyle='#68736f';ctx.fillRect(dx-4,top-3,w+8,5);ctx.fillRect(dx-4,top,4,doorH);ctx.fillRect(dx+w,top,4,doorH);
 if(open){ctx.fillStyle='#111b1d';ctx.fillRect(dx+5,top+4,39,94);ctx.save();ctx.translate(dx+7,top+5);ctx.transform(.28,.06,.03,1,0,0);ctx.fillStyle='#34433f';ctx.fillRect(0,0,38,94);ctx.strokeStyle='#8b987f';ctx.lineWidth=2;ctx.strokeRect(0,0,38,94);ctx.restore();}
 else{ctx.fillStyle='#34433f';ctx.beginPath();ctx.moveTo(dx+5,top+4);ctx.lineTo(dx+35,top+10);ctx.lineTo(dx+32,floorY-4);ctx.lineTo(dx+5,floorY-4);ctx.closePath();ctx.fill();ctx.strokeStyle='#8b987f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(dx+8,top+8);ctx.lineTo(dx+29,floorY-9);ctx.moveTo(dx+29,top+10);ctx.lineTo(dx+8,floorY-10);ctx.stroke();}
 ctx.fillStyle='#9ba49a';ctx.fillRect(dx+7,top+16,3,11);ctx.fillRect(dx+7,top+49,3,11);ctx.fillStyle='#d1b36e';ctx.beginPath();ctx.arc(dx+27,top+42,2.4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8d9a93';ctx.font='bold 6px Consolas';ctx.textAlign='center';ctx.fillText(tag,dx+w/2,top-4);ctx.restore();
}
function drawTreasureChests(b){
 for(const chest of (b.chests||[])){
  const cx=b.x+chest.x,fy=chest.floor===1?(b.floorYs[1]??GROUND):GROUND,cy=fy-26;
  ctx.save();ctx.translate(cx,cy);
  ctx.fillStyle='#38291f';ctx.fillRect(-19,3,38,23);ctx.fillStyle='#76532f';ctx.fillRect(-18,5,36,17);
  ctx.fillStyle='#b58b4b';ctx.fillRect(-19,3,38,4);ctx.fillRect(-16,11,32,3);ctx.fillRect(-3,4,6,18);
  ctx.strokeStyle='#d8b96b';ctx.lineWidth=1.5;ctx.strokeRect(-16,6,32,16);
  if(chest.opened){
   ctx.save();ctx.translate(-17,1);ctx.rotate(-.62);ctx.fillStyle='#4b3425';ctx.fillRect(0,-11,35,12);ctx.fillStyle='#bc965b';ctx.fillRect(0,-10,35,3);ctx.restore();
   ctx.fillStyle='#121a1d';ctx.fillRect(-15,8,30,14);ctx.fillStyle='#f1c76b';ctx.globalAlpha=.8;ctx.fillRect(-6,5,12,4);ctx.globalAlpha=1;
  }else{
   ctx.fillStyle='#5a3c29';ctx.fillRect(-18,-8,36,12);ctx.fillStyle='#987044';ctx.fillRect(-18,-8,36,4);ctx.fillStyle='#ddc27a';ctx.fillRect(-3,-2,6,8);ctx.fillStyle='#302621';ctx.fillRect(-1,0,2,4);
  }
  ctx.fillStyle='#c9b17b';ctx.fillRect(-21,23,42,3);ctx.restore();
 }
}
function drawBuildingDecor(b){
 const upper=b.floorYs[1],items=b.decor||[];
 items.forEach((kind,index)=>{
  const floor=upper!=null&&index%2===1?1:0,fy=floor===1?upper:GROUND;
  const lowerReference=upper??(b.top+26);
  const ceiling=floor===1?b.top+20:lowerReference+17;
  const cx=b.x+92+((index*137+42)%(Math.max(1,b.w-184)));
  const wallY=floor===1?b.top+55:lowerReference+43;
  ctx.save();
  if(kind==='wall_torch'){
   const tx=cx,ty=wallY+14;ctx.strokeStyle='#817960';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(tx-5,ty+8);ctx.lineTo(tx,ty);ctx.lineTo(tx+6,ty+8);ctx.stroke();
   ctx.fillStyle='#b68b51';ctx.fillRect(tx-5,ty+7,10,7);ctx.fillStyle='#e06a32';ctx.beginPath();ctx.moveTo(tx,ty-22);ctx.quadraticCurveTo(tx-12,ty-9,tx,ty+3);ctx.quadraticCurveTo(tx+11,ty-9,tx,ty-22);ctx.fill();ctx.fillStyle='#ffd07a';ctx.beginPath();ctx.moveTo(tx,ty-15);ctx.quadraticCurveTo(tx-5,ty-6,tx,ty+1);ctx.quadraticCurveTo(tx+5,ty-6,tx,ty-15);ctx.fill();
  }else if(kind==='stained_glass'){
   const sx=cx-24,sy=wallY-16;ctx.fillStyle='#151f27';ctx.beginPath();ctx.moveTo(sx,sy+58);ctx.lineTo(sx,sy+20);ctx.quadraticCurveTo(sx+24,sy-12,sx+48,sy+20);ctx.lineTo(sx+48,sy+58);ctx.closePath();ctx.fill();
   const panes=['#356c83','#8f4d50','#c19c57','#335d73'];for(let q=0;q<4;q++){ctx.fillStyle=panes[q];ctx.globalAlpha=.78;ctx.fillRect(sx+5+(q%2)*19,sy+25+Math.floor(q/2)*15,15,15);}ctx.globalAlpha=1;ctx.strokeStyle='#b7ac8e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,sy+1);ctx.lineTo(cx,sy+58);ctx.moveTo(sx+4,sy+40);ctx.lineTo(sx+44,sy+40);ctx.stroke();ctx.strokeRect(sx,sy+17,48,42);
  }else if(kind==='stone_column'){
   const px=cx-10,py=fy-111;ctx.fillStyle='#303a3c';ctx.fillRect(px,py,20,101);ctx.fillStyle='#77817b';ctx.fillRect(px-7,py-5,34,10);ctx.fillRect(px-8,fy-16,36,13);ctx.fillStyle='#56615e';for(let q=0;q<3;q++)ctx.fillRect(px+4+q*6,py+8,2,82);ctx.strokeStyle='#a4a18c';ctx.lineWidth=1;ctx.strokeRect(px-5,py+3,30,94);
  }else if(kind==='chandelier'){
   const lx=cx,ly=ceiling+35;ctx.strokeStyle='#a6a08f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(lx,ceiling);ctx.lineTo(lx,ly);ctx.stroke();ctx.strokeStyle='#8e754b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(lx-28,ly);ctx.lineTo(lx+28,ly);ctx.moveTo(lx-18,ly-5);ctx.lineTo(lx-18,ly+7);ctx.moveTo(lx+18,ly-5);ctx.lineTo(lx+18,ly+7);ctx.stroke();ctx.fillStyle='#d2b878';for(let q=-1;q<=1;q++){ctx.fillRect(lx+q*18-2,ly-10,4,11);ctx.fillStyle='#ffd47b';ctx.beginPath();ctx.arc(lx+q*18,ly-13,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d2b878';}
  }else if(kind==='candelabra'){
   const bx=cx,by=fy-9;ctx.fillStyle='#34393a';ctx.fillRect(bx-3,by-34,6,31);ctx.fillRect(bx-17,by-27,34,4);ctx.fillRect(bx-21,by-6,42,5);ctx.fillStyle='#b78e4c';ctx.fillRect(bx-2,by-39,4,8);ctx.fillRect(bx-18,by-33,4,8);ctx.fillRect(bx+14,by-33,4,8);ctx.fillStyle='#ffd174';for(const dx of [-16,0,16]){ctx.beginPath();ctx.arc(bx+dx,by-42,3,0,Math.PI*2);ctx.fill();}
  }else if(kind==='tapestry'){
   const tx=cx-25,ty=wallY;ctx.fillStyle='#5b2830';ctx.fillRect(tx,ty,50,76);ctx.strokeStyle='#c3a363';ctx.lineWidth=3;ctx.strokeRect(tx,ty,50,76);ctx.fillStyle='#9f7745';ctx.fillRect(cx-2,ty+7,4,62);ctx.beginPath();ctx.moveTo(cx,ty+13);ctx.lineTo(cx+14,ty+29);ctx.lineTo(cx,ty+48);ctx.lineTo(cx-14,ty+29);ctx.closePath();ctx.fill();ctx.fillStyle='#d4bd7d';ctx.beginPath();ctx.arc(cx,ty+31,5,0,Math.PI*2);ctx.fill();
  }else if(kind==='painting'){
   const px=cx-23,py=wallY+6;ctx.fillStyle='#a47c44';ctx.fillRect(px-4,py-4,54,45);ctx.fillStyle='#151e22';ctx.fillRect(px,py,46,37);ctx.fillStyle='#7c5141';ctx.beginPath();ctx.arc(cx,py+16,10,Math.PI,0);ctx.lineTo(cx+10,py+31);ctx.lineTo(cx-10,py+31);ctx.closePath();ctx.fill();ctx.fillStyle='#d0b575';ctx.fillRect(cx-2,py+7,4,20);ctx.strokeStyle='#d8bf82';ctx.lineWidth=2;ctx.strokeRect(px-2,py-2,50,41);
  }else if(kind==='iron_grille'){
   const gx=cx-27,gy=wallY+5;ctx.strokeStyle='#7c8987';ctx.lineWidth=3;ctx.strokeRect(gx,gy,54,65);for(let q=1;q<5;q++){ctx.beginPath();ctx.moveTo(gx+q*9,gy+2);ctx.lineTo(gx+q*9,gy+63);ctx.stroke();}for(let q=1;q<4;q++){ctx.beginPath();ctx.moveTo(gx+2,gy+q*16);ctx.lineTo(gx+52,gy+q*16);ctx.stroke();}ctx.strokeStyle='#c3a96e';ctx.lineWidth=1;ctx.strokeRect(gx+5,gy+5,44,55);
  }else if(kind==='gothic_arch'){
   const ax=cx-30,ay=fy-135;ctx.strokeStyle='#66716c';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(ax,fy-8);ctx.lineTo(ax,ay+42);ctx.quadraticCurveTo(cx,ay-20,ax+60,ay+42);ctx.lineTo(ax+60,fy-8);ctx.stroke();ctx.strokeStyle='#a3a18c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ax+8,fy-12);ctx.lineTo(ax+8,ay+44);ctx.quadraticCurveTo(cx,ay-4,ax+52,ay+44);ctx.lineTo(ax+52,fy-12);ctx.stroke();ctx.fillStyle='#242c31';ctx.fillRect(cx-11,ay+59,22,35);
  }
  ctx.restore();
 });
}
function drawBuilding(b){
 const x=b.x,w=b.w,top=b.top,upper=b.floorYs[1]??GROUND,ladderX=x+b.ladderOffset;if(x>W+180||x+w<-40)return;ctx.save();
 if(b.singleStorey){
  // Compact one-floor guardhouse with a sloped roof, bunk beds, lockers and a central door.
  ctx.fillStyle='#20292b';ctx.fillRect(x+12,top+24,w-24,GROUND-top-24);ctx.fillStyle='#56615c';ctx.fillRect(x+8,top+18,w-16,9);
  ctx.fillStyle='#343f3d';ctx.beginPath();ctx.moveTo(x-8,top+22);ctx.lineTo(x+105,top-38);ctx.lineTo(x+w-90,top-38);ctx.lineTo(x+w+8,top+22);ctx.closePath();ctx.fill();ctx.strokeStyle='#92958a';ctx.lineWidth=4;ctx.stroke();
  ctx.fillStyle='#11191c';ctx.fillRect(x+32,top+54,w-64,GROUND-top-65);
  for(let q=0;q<3;q++){const bx=x+58+q*185;ctx.fillStyle='#6a5946';ctx.fillRect(bx,GROUND-94,106,8);ctx.fillRect(bx+8,GROUND-86,7,25);ctx.fillRect(bx+91,GROUND-86,7,25);ctx.fillStyle='#8e9a91';ctx.fillRect(bx+8,GROUND-113,90,18);ctx.fillStyle='#b7b09a';ctx.fillRect(bx+12,GROUND-110,82,7);}
  ctx.fillStyle='#3f4a47';ctx.fillRect(x+18,top+72,40,94);ctx.fillStyle='#8b9589';ctx.strokeStyle='#a0a698';ctx.strokeRect(x+18,top+72,40,94);ctx.fillStyle='#9d7849';ctx.fillRect(x+27,top+85,22,8);ctx.fillRect(x+27,top+104,22,8);ctx.fillRect(x+27,top+123,22,8);
  for(const d of b.doors)drawBarracksDoor(x+d.x-21,GROUND,d.outer?'ENTRY':'ROOM',d.open);
  ctx.fillStyle='#d0ad69';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText(b.archetypeName?.toUpperCase()||'FIELD POST',x+w*.5,top+15);
  drawBuildingDecor(b);drawTreasureChests(b);
  ctx.restore();return;
 }
 // Open-front multi-level building with type-specific industrial or barracks interior:
 // Broken roofline, exposed two-level rooms, beams and stonework.
 const gothic=b.buildingType===3,crypt=b.buildingType===4;
 ctx.fillStyle=gothic?'#191d27':crypt?'#211f25':'#171f25';ctx.fillRect(x+20,top,w-40,GROUND-top);ctx.fillStyle=gothic?'#343847':crypt?'#40313a':'#39434a';ctx.fillRect(x,top+22,28,GROUND-top-22);ctx.fillRect(x+w-28,top+10,28,GROUND-top-10);
 ctx.fillStyle=gothic?'#69717a':crypt?'#74605c':'#59646a';ctx.fillRect(x+16,top+20,w-32,9);ctx.fillStyle=gothic?'#24283a':crypt?'#30242c':'#252f35';ctx.fillRect(x+30,top+30,w-60,GROUND-top-30);
 // Three distinct roof profiles.
 if(gothic){
  ctx.fillStyle='#303644';ctx.beginPath();ctx.moveTo(x-12,top+20);ctx.lineTo(x+110,top-34);ctx.lineTo(x+220,top-78);ctx.lineTo(x+335,top-34);ctx.lineTo(x+450,top-78);ctx.lineTo(x+w+12,top+20);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#7b8290';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+4,top+16);ctx.lineTo(x+220,top-72);ctx.lineTo(x+436,top+16);ctx.moveTo(x+430,top+16);ctx.lineTo(x+610,top-72);ctx.lineTo(x+w-4,top+16);ctx.stroke();
  ctx.fillStyle='#b7a27a';ctx.beginPath();ctx.arc(x+w*.5,top+9,18,Math.PI,0);ctx.fill();ctx.fillStyle='#293b50';ctx.beginPath();ctx.arc(x+w*.5,top+9,12,Math.PI,0);ctx.fill();ctx.strokeStyle='#d1bd8a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+w*.5,top-3);ctx.lineTo(x+w*.5,top+20);ctx.moveTo(x+w*.5-12,top+9);ctx.lineTo(x+w*.5+12,top+9);ctx.stroke();
 }else if(crypt){
  ctx.fillStyle='#45363b';ctx.fillRect(x-12,top-24,w+24,44);ctx.fillStyle='#78645c';ctx.fillRect(x-8,top-28,w+16,7);ctx.fillStyle='#2d252a';
  for(const tx of [x+90,x+w-158]){ctx.fillRect(tx,top-78,68,52);ctx.fillStyle='#6d5b55';ctx.beginPath();ctx.moveTo(tx-10,top-73);ctx.lineTo(tx+34,top-110);ctx.lineTo(tx+78,top-73);ctx.closePath();ctx.fill();ctx.fillStyle='#2d252a';}
  ctx.fillStyle='#9b744a';ctx.fillRect(x+w*.5-38,top-21,76,12);ctx.fillStyle='#d4b36c';ctx.fillRect(x+w*.5-3,top-42,6,21);ctx.fillStyle='#4b3336';ctx.fillRect(x+w*.5-15,top-18,30,13);
 }else if(b.variant===0){ctx.fillStyle='#3e4547';ctx.beginPath();ctx.moveTo(x-8,top+18);ctx.lineTo(x+w*.5,top-58);ctx.lineTo(x+w+8,top+18);ctx.closePath();ctx.fill();ctx.strokeStyle='#78817c';ctx.lineWidth=5;for(let q=0;q<7;q++){ctx.beginPath();ctx.moveTo(x+q*88,top+12);ctx.lineTo(x+80+q*88,top-35);ctx.stroke();}}
 else if(b.variant===1){ctx.fillStyle='#596366';ctx.fillRect(x-10,top-25,w+20,27);ctx.fillStyle='#89918b';ctx.fillRect(x-6,top-28,w+12,6);ctx.fillStyle='#343e42';ctx.fillRect(x+35,top-48,74,22);ctx.fillRect(x+w-120,top-44,85,18);}
 else{ctx.fillStyle='#303a40';ctx.beginPath();ctx.moveTo(x-12,top+15);ctx.lineTo(x+130,top-45);ctx.lineTo(x+270,top+15);ctx.lineTo(x+w+10,top-20);ctx.lineTo(x+w+10,top+24);ctx.closePath();ctx.fill();ctx.fillStyle='#77817d';ctx.fillRect(x+8,top+12,w-16,5);}
 ctx.fillStyle='#697278';ctx.fillRect(x+22,top+8,82,14);ctx.fillRect(x+w-132,top+11,108,12);ctx.fillStyle='#343e43';ctx.beginPath();ctx.moveTo(x+94,top+22);ctx.lineTo(x+160,top-18);ctx.lineTo(x+224,top+22);ctx.closePath();ctx.fill();ctx.fillRect(x+250,top+8,44,11);
 // Upper-floor slab and lower lintel.
 ctx.fillStyle='#5a6262';ctx.fillRect(x+26,upper,w-52,12);ctx.fillStyle='#858b80';ctx.fillRect(x+32,upper,w-64,3);ctx.fillStyle='#293238';ctx.fillRect(x+30,upper+12,w-60,5);
 ctx.fillStyle='#424e52';for(let px=x+60;px<x+w-40;px+=92){ctx.fillRect(px,top+28,9,upper-top-28);ctx.fillRect(px,upper+18,9,GROUND-upper-18);}
 // Stairs rise from the ground floor to the upper gallery; the ladder is a second route.
 ctx.fillStyle='#737b76';for(let i=0;i<9;i++){const sx=x+92+i*16,sy=GROUND-10-i*15;ctx.fillRect(sx,sy,19,8);ctx.fillStyle=i%2?'#505c60':'#838a80';ctx.fillRect(sx,sy+7,19,3);}
 ctx.strokeStyle='#a4aaa0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(ladderX-10,GROUND-4);ctx.lineTo(ladderX-10,upper-4);ctx.moveTo(ladderX+10,GROUND-4);ctx.lineTo(ladderX+10,upper-4);ctx.stroke();ctx.lineWidth=2;for(let yy=upper+8;yy<GROUND-4;yy+=16){ctx.beginPath();ctx.moveTo(ladderX-10,yy);ctx.lineTo(ladderX+10,yy);ctx.stroke();}
 // Room partitions: visible masonry separators, one exterior entry and separate doors inside each floor.
 const lowerDividers=(b.lowerDividers||[]).map(local=>x+local);for(const dx of lowerDividers){ctx.fillStyle='#465257';ctx.fillRect(dx-5,upper+17,10,GROUND-upper-96);ctx.fillStyle='#87918a';ctx.fillRect(dx-7,upper+17,14,4);ctx.fillStyle='#333e42';ctx.fillRect(dx-7,GROUND-7,14,7);}
 for(const upperDivider of (b.upperDividers||[]).map(local=>x+local)){ctx.fillStyle='#465257';ctx.fillRect(upperDivider-5,top+18,10,Math.max(18,upper-top-94));ctx.fillStyle='#87918a';ctx.fillRect(upperDivider-7,top+18,14,4);}
 for(const d of b.doors){const fy=d.floor===0?GROUND:upper;drawBarracksDoor(x+d.x-21,fy,d.outer?(d.x<100?'ENTRY':'EXIT'):'ROOM',d.open);}
 ctx.fillStyle='#b1b8a8';ctx.font='bold 8px Consolas';ctx.textAlign='center';for(const room of b.rooms){const base=room.floor===0?GROUND:upper;ctx.globalAlpha=.52;ctx.fillText('ROOM '+room.name,x+(room.x0+room.x1)*.5,base-91);ctx.globalAlpha=1;}
 // Interior furniture and amber lamps.
  for(const fy of [upper+20,GROUND-92]){ctx.fillStyle=b.buildingType===1?'#53636a':'#66533d';ctx.fillRect(x+72,fy+27,62,8);ctx.fillRect(x+78,fy+35,6,16);ctx.fillRect(x+122,fy+35,6,16);ctx.fillStyle='#a27b4d';ctx.fillRect(x+83,fy+7,31,19);ctx.fillStyle='#d3a35f';ctx.globalAlpha=.45;ctx.fillRect(x+94,fy+11,8,11);ctx.globalAlpha=1;}
 // Broken window frames and amber lamps suggest loot and danger deeper inside.
 for(const fy of [top+60,upper+35]){for(let wx=x+42;wx<x+w-65;wx+=105){ctx.fillStyle='#10181d';ctx.fillRect(wx,fy,42,49);ctx.strokeStyle='#69777a';ctx.lineWidth=4;ctx.strokeRect(wx,fy,42,49);ctx.fillStyle='#9d7348';ctx.fillRect(wx+18,fy+18,6,15);}}
 ctx.fillStyle='#262f34';ctx.fillRect(x+2,GROUND-3,w-4,7);ctx.fillStyle='#777f7a';ctx.fillRect(x+4,GROUND-7,w-8,4);
 // A small placard marks the combat room.
 ctx.fillStyle='#b48c4b';ctx.fillRect(x+245,top+31,Math.min(168,w-270),18);ctx.fillStyle='#20282a';ctx.font='bold 9px Consolas';ctx.textAlign='center';ctx.fillText((b.archetypeName||'FORTIFIED BLOCK').toUpperCase(),x+245+Math.min(168,w-270)/2,top+44);
 drawBuildingDecor(b);drawTreasureChests(b);
 ctx.restore();
}
function drawPickup(p){
 const y=p.y+Math.sin(p.bob)*4;ctx.save();
 const color=p.kind==='health'?'#64c79e':p.kind==='armor'?'#80a9b8':p.kind==='weapon'?'#d3a74f':(p.kind==='gold'||p.kind==='gold_idol'||p.kind==='gold_watch')?'#f1c75d':p.kind==='grenade'?'#8d9b65':'#629bd0';ctx.fillStyle=color;ctx.fillRect(p.x,y,p.w,p.h);ctx.fillStyle='#14232a';
 if(p.kind==='gold_idol'){ctx.fillStyle='#f6d06b';ctx.beginPath();ctx.moveTo(p.x+15,y+2);ctx.lineTo(p.x+23,y+11);ctx.lineTo(p.x+20,y+24);ctx.lineTo(p.x+10,y+24);ctx.lineTo(p.x+7,y+11);ctx.closePath();ctx.fill();ctx.fillStyle='#9a6927';ctx.fillRect(p.x+11,y+9,8,4);ctx.fillStyle='#fff0a5';ctx.fillRect(p.x+13,y+4,4,5);ctx.fillStyle='#8a6127';ctx.fillRect(p.x+6,y+25,19,3);ctx.strokeStyle='#ffe59a';ctx.lineWidth=1.5;ctx.strokeRect(p.x+7,y+2,16,24);}else if(p.kind==='gold_watch'){ctx.fillStyle='#e9bd54';ctx.beginPath();ctx.arc(p.x+15,y+16,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff0a4';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#775124';ctx.beginPath();ctx.arc(p.x+15,y+16,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f8e3a0';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.x+15,y+16);ctx.lineTo(p.x+15,y+10);ctx.moveTo(p.x+15,y+16);ctx.lineTo(p.x+20,y+18);ctx.stroke();ctx.strokeStyle='#e6c46c';ctx.beginPath();ctx.moveTo(p.x+15,y+4);ctx.lineTo(p.x+15,y-2);ctx.quadraticCurveTo(p.x+25,y-4,p.x+25,y+4);ctx.stroke();}else if(p.kind==='grenade'){ctx.fillStyle='#526448';ctx.beginPath();ctx.arc(p.x+14,y+15,10,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d5c28d';ctx.fillRect(p.x+11,y+3,7,5);ctx.fillRect(p.x+12,y+8,5,3);}else if(p.kind==='health'){ctx.fillStyle='#e5e6d8';ctx.fillRect(p.x+5,y+5,20,20);ctx.fillStyle='#b33f38';ctx.fillRect(p.x+12,y+7,6,16);ctx.fillRect(p.x+7,y+12,16,6);}else if(p.kind==='armor'){ctx.fillStyle='#243c49';ctx.beginPath();ctx.moveTo(p.x+6,y+5);ctx.lineTo(p.x+24,y+5);ctx.lineTo(p.x+22,y+22);ctx.lineTo(p.x+15,y+27);ctx.lineTo(p.x+8,y+22);ctx.closePath();ctx.fill();ctx.strokeStyle='#b9d4dc';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#b9d4dc';ctx.fillRect(p.x+13,y+8,4,13);}else if(p.kind==='weapon'){if(p.weapon===6){ctx.fillStyle='#26373e';ctx.fillRect(p.x+5,y+7,20,19);ctx.fillStyle='#a66c3c';for(let q=0;q<3;q++)ctx.strokeRect(p.x+8+q*5,y+5,3,22);ctx.fillStyle='#83eaff';ctx.fillRect(p.x+12,y+11,7,9);ctx.fillStyle='#efffff';ctx.fillRect(p.x+14,y+12,3,5);}else{ctx.fillRect(p.x+5,y+13,20,5);ctx.fillRect(p.x+17,y+8,4,5);}}else if(p.kind==='gold'){ctx.fillStyle='#8b6426';ctx.fillRect(p.x+9,y+1,12,9);ctx.fillStyle='#b02f2b';ctx.fillRect(p.x+9,y+1,5,9);ctx.fillStyle='#f5d477';ctx.beginPath();ctx.arc(p.x+14,y+17,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff0a5';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#986a25';ctx.beginPath();ctx.moveTo(p.x+14,y+9);ctx.lineTo(p.x+17,y+15);ctx.lineTo(p.x+23,y+16);ctx.lineTo(p.x+18,y+20);ctx.lineTo(p.x+19,y+26);ctx.lineTo(p.x+14,y+23);ctx.lineTo(p.x+9,y+26);ctx.lineTo(p.x+10,y+20);ctx.lineTo(p.x+5,y+16);ctx.lineTo(p.x+11,y+15);ctx.closePath();ctx.fill();}else{ctx.fillRect(p.x+7,y+8,16,14);ctx.fillRect(p.x+12,y+4,7,5);}ctx.restore();
}
function drawAtmosphereFx(){
 // Low-cost deterministic ash motes and cold lens streaks add motion without allocating sprites.
 ctx.save();for(let i=0;i<34;i++){const x=((i*91-worldOffset*.24-gameClock*(7+i%4*2))%(W+40)+W+40)%(W+40)-20;const y=85+(i*67+Math.sin(gameClock*1.7+i)*16)%(GROUND-105);ctx.globalAlpha=.10+(i%4)*.035;ctx.fillStyle=i%5===0?'#e6be78':'#d9e3e2';ctx.fillRect(x,y,i%6===0?3:1.5,i%6===0?3:1.5);}ctx.globalAlpha=.08;ctx.fillStyle='#d1dfdf';for(let i=0;i<4;i++){const x=((i*390-worldOffset*.14)%(W+250)+W+250)%(W+250)-125;ctx.fillRect(x,115+i*53,170,1);}ctx.restore();
}
function drawEnergyEffects(){
 for(const e of enemies){if(e.dead)continue;if(e.type===9&&e.charging){const pulse=.6+.4*Math.sin(gameClock*22);ctx.save();ctx.globalAlpha=.35+.3*pulse;ctx.strokeStyle='#aefaff';ctx.lineWidth=2;for(let i=0;i<5;i++){const sx=e.x+15+i*13,sy=e.y-25;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+rand(-8,8),sy+18);ctx.lineTo(sx+rand(-18,18),GROUND-3);ctx.stroke();}ctx.restore();}else if(e.type===10&&e.diving){ctx.save();ctx.globalAlpha=.55;ctx.strokeStyle='#9bffff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(e.x+45,e.y-24);ctx.lineTo(e.x+70,e.y+10);ctx.lineTo(e.x+52,e.y+36);ctx.stroke();ctx.restore();}}
}

function drawSignalEffects(){
 for(const o of obstacles){if(o.x<-180||o.x>W+180)continue;
  if(o.type==='searchlight'){
   const pose=getSearchlightPose(o,gameClock,GROUND),sx=pose.x,sy=pose.y,angle=pose.angle;
   ctx.save();ctx.translate(sx,sy);ctx.rotate(-angle);const beam=ctx.createRadialGradient(0,0,12,0,0,520);beam.addColorStop(0,'rgba(255,244,195,.34)');beam.addColorStop(.32,'rgba(255,235,176,.18)');beam.addColorStop(.72,'rgba(255,225,150,.07)');beam.addColorStop(1,'rgba(255,228,153,0)');ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,520,0,Math.PI);ctx.closePath();ctx.fill();ctx.fillStyle='#fff4d0';ctx.shadowColor='#ffe8a4';ctx.shadowBlur=22;ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.restore();
  }else if(o.type==='signal_mast'){
   const sx=o.x+o.w*.5,sy=GROUND-o.h;ctx.save();ctx.strokeStyle='#aab3ad';ctx.lineWidth=2;for(let k=0;k<3;k++){const yy=sy+28+k*35;ctx.beginPath();ctx.arc(sx,yy,18+k*7,Math.PI*1.08,Math.PI*1.92);ctx.stroke();}ctx.fillStyle=Math.sin(gameClock*5+o.phase)>0?'#ff6b57':'#d7b66b';ctx.shadowColor='#f06c56';ctx.shadowBlur=13;ctx.beginPath();ctx.arc(sx,sy+4,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
}
function drawVisualFx(){
 for(const fx of visualFx){const k=Math.max(0,fx.life/fx.max);ctx.save();ctx.globalAlpha=k;
  if(fx.kind==='rocketSmoke'){const r=fx.radius||8;ctx.globalAlpha=k*.34;const cloud=ctx.createRadialGradient(fx.x,fx.y,1,fx.x,fx.y,r);cloud.addColorStop(0,'rgba(218,218,205,.5)');cloud.addColorStop(.55,'rgba(135,143,139,.28)');cloud.addColorStop(1,'rgba(95,105,104,0)');ctx.fillStyle=cloud;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='rocketFlame'){ctx.globalAlpha=k*.9;ctx.fillStyle='#ef5a2c';ctx.beginPath();ctx.moveTo(fx.x+10,fx.y);ctx.lineTo(fx.x- (fx.radius||8),fx.y-3);ctx.lineTo(fx.x-3,fx.y);ctx.lineTo(fx.x-(fx.radius||8),fx.y+3);ctx.closePath();ctx.fill();ctx.fillStyle='#ffd27a';ctx.fillRect(fx.x-4,fx.y-1.2,8,2.4);}
  else if(fx.kind==='rocketFireball'){const r=(fx.radius||54)*(1-k*.6);const fire=ctx.createRadialGradient(fx.x,fx.y,1,fx.x,fx.y,r);fire.addColorStop(0,'#fff6c8');fire.addColorStop(.25,'#ffd06b');fire.addColorStop(.66,'#f05a2d');fire.addColorStop(1,'rgba(125,34,24,0)');ctx.globalAlpha=k*.85;ctx.fillStyle=fire;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='chestSpark'){ctx.strokeStyle='#ffe5a0';ctx.lineWidth=2;for(let i=0;i<8;i++){const a=i*Math.PI/4,r=8+(1-k)*22;ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*4,fx.y+Math.sin(a)*4);ctx.lineTo(fx.x+Math.cos(a)*r,fx.y+Math.sin(a)*r);ctx.stroke();}}
  else if(fx.kind==='casing'){ctx.translate(fx.x,fx.y);ctx.rotate(fx.rot);ctx.fillStyle='#7e4f20';ctx.fillRect(-3,-1.4,7,3);ctx.fillStyle='#e3bd62';ctx.fillRect(-2,-1,4,2);ctx.fillStyle='#fff0ad';ctx.fillRect(1,-1,2,1);}
  else if(fx.kind==='teslaArc'){ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#73eaff';ctx.lineWidth=5;ctx.beginPath();fx.points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});ctx.stroke();ctx.strokeStyle='#f0ffff';ctx.lineWidth=1.8;ctx.beginPath();fx.points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});ctx.stroke();}
  else if(fx.kind==='headshot'){const t=1-k;ctx.strokeStyle='#fff0b6';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(fx.x,fx.y,5+t*23,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#ffb45f';ctx.lineWidth=2;for(let i=0;i<12;i++){const a=i*Math.PI/6,r=8+t*17;ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*r,fx.y+Math.sin(a)*r);ctx.lineTo(fx.x+Math.cos(a)*(r+7+4*t),fx.y+Math.sin(a)*(r+7+4*t));ctx.stroke();}ctx.fillStyle='#fff7d6';ctx.globalAlpha=k*.9;ctx.beginPath();ctx.arc(fx.x,fx.y,3+t*5,0,Math.PI*2);ctx.fill();}
   else if(fx.kind==='headshotRing'){const t=1-k;ctx.strokeStyle='#fff8d4';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(fx.x,fx.y,4+t*31,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=k*.55;ctx.fillStyle='#ffd27a';ctx.beginPath();ctx.arc(fx.x,fx.y,2+t*9,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='uberRage'){ctx.strokeStyle='#ff694d';ctx.lineWidth=4;ctx.beginPath();ctx.arc(fx.x,fx.y,18+(1-k)*58,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ff8a50';ctx.globalAlpha=k*.35;ctx.beginPath();ctx.arc(fx.x,fx.y,28+(1-k)*30,0,Math.PI*2);ctx.fill();}
  else if(fx.kind==='uberBackstab'){ctx.strokeStyle='#ffdc7b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(fx.x-12,fx.y-12);ctx.lineTo(fx.x+12,fx.y+12);ctx.moveTo(fx.x+12,fx.y-12);ctx.lineTo(fx.x-12,fx.y+12);ctx.stroke();}
  else if(fx.kind==='uberDeathCore'){const t=1-k;ctx.save();ctx.globalAlpha=k*.8;ctx.shadowColor='#bd4cff';ctx.shadowBlur=24;ctx.fillStyle='#9d36d8';ctx.beginPath();ctx.arc(fx.x,fx.y,8+t*38,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f0c5ff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(fx.x,fx.y,14+t*60,0,Math.PI*2);ctx.stroke();ctx.restore();}
  else if(fx.kind==='uberDeath'){ctx.strokeStyle='#d85cff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(fx.x,fx.y,18+(1-k)*85,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#f0c5ff';ctx.lineWidth=2;for(let i=0;i<10;i++){const a=i*Math.PI/5;ctx.beginPath();ctx.moveTo(fx.x+Math.cos(a)*18,fx.y+Math.sin(a)*18);ctx.lineTo(fx.x+Math.cos(a)*(48+(1-k)*42),fx.y+Math.sin(a)*(48+(1-k)*42));ctx.stroke();}}
  else if(fx.kind==='knifeArc'){const t=1-k;ctx.strokeStyle='#e6e9dd';ctx.lineWidth=4;ctx.beginPath();ctx.arc(fx.x,fx.y,13+t*23,-.9,.65);ctx.stroke();ctx.strokeStyle='#aeb6ad';ctx.lineWidth=1.5;ctx.stroke();}
  else if(fx.kind==='muzzleSmoke'){ctx.fillStyle='#c5c9b8';ctx.beginPath();ctx.arc(fx.x,fx.y,4+(1-k)*13,0,Math.PI*2);ctx.fill();}
   else if(fx.kind==='doorDust'){ctx.fillStyle='#c5b18b';ctx.beginPath();ctx.arc(fx.x,fx.y,3+(1-k)*12,0,Math.PI*2);ctx.fill();}
   else if(fx.kind==='blast'){const t=1-k,r=fx.radius*(.18+.82*t);ctx.globalAlpha=(1-t)*.42;const glow=ctx.createRadialGradient(fx.x,fx.y,2,fx.x,fx.y,fx.radius*.68);glow.addColorStop(0,'#fff5c5');glow.addColorStop(.22,'#ffbb62');glow.addColorStop(1,'#e85b2700');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx.x,fx.y,fx.radius*.68,0,Math.PI*2);ctx.fill();ctx.globalAlpha=k*.86;ctx.strokeStyle='#ffd38a';ctx.lineWidth=2+5*k;ctx.beginPath();ctx.arc(fx.x,fx.y,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=k*.58;ctx.strokeStyle='#f28a47';ctx.lineWidth=2;ctx.beginPath();ctx.arc(fx.x,fx.y,r*.72,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
 }
}
function draw(){
 ctx.save();if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake));
 drawBackground();drawAtmosphereFx();drawSignalEffects();
 for(const b of buildings)drawBuilding(b);
 // Height-aware moving contact shadows are rendered for visible actors, including dogs and upper-floor enemies.
 for(const o of obstacles)if(o.x>-100&&o.x<W+100)drawDynamicShadow(o.x,GROUND,o.w,o.h*.12,.2);
 for(const c of covers)if(c.x>-100&&c.x<W+100)drawDynamicShadow(c.x,GROUND,c.w,c.h*.15,.22);
 for(const e of enemies)if(e.x>-120&&e.x<W+120)drawDynamicShadow(e.x,e.type===10?e.y+38:(e.floorY??GROUND),e.w,Math.max(0,(e.floorY??GROUND)-e.y),e.type===7?.42:e.type===10?.10:.30);
 const playerFloor=player.floorIndex===1?GROUND-145:GROUND;drawDynamicShadow(player.x,playerFloor,player.w,Math.max(0,playerFloor-player.y),.38);
 for(const o of obstacles)if(o.x>-120&&o.x<W+120)drawObstacle(o);for(const c of covers)if(c.x>-120&&c.x<W+120)drawCover(c);for(const p of pickups)if(p.x>-40&&p.x<W+40)drawPickup(p);for(const e of enemies)if(e.x>-120&&e.x<W+120)drawSoldier(e);
 drawEnemyHazards();drawEnergyEffects();for(const b of bullets)drawProjectile(b);for(const b of enemyBullets)drawEnemyProjectile(b);
 for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;if(p.shape==='circle'){ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}else ctx.fillRect(p.x,p.y,p.size,p.size)}ctx.globalAlpha=1;drawVisualFx();for(const f of muzzleFlashes)drawMuzzleFlash(f);drawPlayer();
 if(flash>0){ctx.fillStyle=`rgba(210,45,36,${flash*1.3})`;ctx.fillRect(0,0,W,H)}ctx.restore();
 if(state==='paused'){ctx.fillStyle='#080f16aa';ctx.fillRect(0,0,W,H);ctx.fillStyle='#f2e7cf';ctx.textAlign='center';ctx.font='bold 42px Consolas';ctx.fillText('ПАУЗА',W/2,H/2)}
}

function showOverlay(kind){const el=$('overlay'),panel=$('menuPanel');el.classList.remove('hidden');panel.className='panel '+kind+'Panel';if(kind==='start'){panel.innerHTML=`<div class="menuTopline"><span>CLASSIFIED FIELD DOSSIER</span><span class="menuSerial">1944&nbsp; // &nbsp;EUROPEAN THEATRE</span></div><div class="menuHeading"><div class="menuEmblem" aria-hidden="true"><span>W</span></div><div class="menuTitleGroup"><div class="kicker">OPERATION WOLFENSTEIN&nbsp; · &nbsp;TOP SECRET</div><h1 class="logo">Escape from <span>castle</span><em>Wolfenstein</em></h1></div></div><div class="subtitle">Б.Дж. Бласковиц прорывается через сектор руин и укреплений. Поднимайся в разрушенные двухэтажные здания: внутри разные гарнизоны: казармы и промышленные корпуса с несколькими комнатами, а также одноэтажные посты максимум с тремя защитниками и как минимум одним мутантом разных типов, боеприпасы и ровно одна золотая реликвия. Tesla Gun может случайно появиться в одном из зданий. Остерегайся биомеханических Лоперов, пикирующих Geist и редкого элитного босса Ubermutant.</div><div class="menuMeta"><span>INFILTRATION</span><i></i><span>COMBAT</span><i></i><span>SURVIVAL</span></div><div class="rule"></div><div class="sectionCaption">FIELD MANUAL <span> / </span> CONTROLS</div><div class="controls"><div><span class="key">← / D</span> бежать вперёд</div><div><span class="key">→ / A</span> идти назад</div><div><span class="key">SPACE</span> прыжок</div><div><span class="key">S / ↓</span> присесть / ползти</div><div><span class="key">W</span> войти на лестницу / подняться</div><div><span class="key">Z</span> спуск по лестнице с верхнего этажа</div><div><span class="key">J / K / ЛКМ</span> огонь; мышь задаёт направление</div><div><span class="key">F / V</span> удар / оттолкнуть собаку · <span class="key">X</span> выбросить пустое оружие</div><div><span class="key">I / O / U / M</span> вверх / вниз / диагональный огонь</div><div><span class="key">СОБАКА</span> перепрыгни её SPACE или оттолкни F / V при захвате</div><div><span class="key">R</span> перезарядка · <span class="key">Q</span> смена оружия · <span class="key">E</span> дверь / сундук · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">ESC</span> пауза · <span class="key">T</span> рестарт</div></div><div class="actions"><button id="startBtn">НАЧАТЬ ПРОРЫВ</button><button class="secondary" id="soundBtn">ЗВУК: ${soundOn?'ВКЛ':'ВЫКЛ'}</button></div><div class="note">Бронежилет имеет отдельную шкалу и поглощает урон до здоровья. Лопер прыгает и выпускает круговой разряд с тесла-диска по земле. Geist пикирует и оставляет электрический след. Новые объекты: прожекторная вышка, каменная горгулья, радиомачта, разбитый полугусеничный броневик и парящие бонус-платформы. Прожектор и радиомачта всегда имеют автоматический обходной верхний трап; лестницы проходятся шаг за шагом. Tesla Gun цепляет электрической дугой до трёх целей и оглушает их. На смартфоне игра автоматически поворачивает сцену в альбомную ориентацию; полноэкранный режим не запрашивается.</div>`;bindMenu()}
 if(kind==='gameover'){panel.innerHTML=`<div class="kicker">SIGNAL LOST / RUN TERMINATED</div><h1 class="logo">MISSION <span>FAILED</span></h1><div class="subtitle">Бласковиц пал в секторе. Но маршрут бесконечен — попробуй ещё раз.</div><div class="rule"></div><div class="controls"><div><b>ДИСТАНЦИЯ</b> ${Math.floor(distance)} м</div><div><b>СЧЁТ</b> ${Math.floor(score)}</div></div><div class="actions"><button id="startBtn">ПОВТОРИТЬ ЗАБЕГ</button><button class="secondary" id="menuBtn">В МЕНЮ</button></div>`;$('startBtn').onclick=startGame;$('menuBtn').onclick=()=>{state='start';showOverlay('start')}}
 if(kind==='paused'){panel.innerHTML=`<div class="menuTopline"><span>FIELD DOSSIER / PAUSED</span><span class="menuSerial">OPERATION WOLFENSTEIN</span></div><div class="kicker">COMBAT STATUS · ${Math.floor(distance)} M · SCORE ${Math.floor(score)}</div><h1 class="logo">ПАУ<span>ЗА</span></h1><div class="subtitle">Прорыв приостановлен. Проверь управление и выбери дальнейшее действие.</div><div class="rule"></div><div class="sectionCaption">УПРАВЛЕНИЕ <span> / </span> ОСНОВНЫЕ ДЕЙСТВИЯ</div><div class="controls"><div><span class="key">← / D</span> движение вперёд</div><div><span class="key">→ / A</span> движение назад</div><div><span class="key">SPACE</span> прыжок / перепрыгнуть собаку</div><div><span class="key">SHIFT</span> спринт</div><div><span class="key">S / ↓</span> присесть · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">J / K / ЛКМ</span> стрелять</div><div><span class="key">F / V</span> удар ближнего боя</div><div><span class="key">G</span> бросить гранату</div><div><span class="key">R</span> перезарядка</div><div><span class="key">Q</span> сменить оружие</div><div><span class="key">E</span> открыть / закрыть дверь</div><div><span class="key">X</span> выбросить пустое оружие</div></div><div class="sectionCaption" style="margin-top:18px">ЗДАНИЯ <span> / </span> ЛЕСТНИЦЫ</div><div class="controls"><div><span class="key">W</span> начать подъём по лестнице</div><div><span class="key">Z</span> быстрый спуск с верхнего этажа</div><div><span class="key">КНОПКА</span> «ЛЕСТНИЦА» — начать переход</div><div><span class="key">КНОПКА</span> «СПУСК ВНИЗ» — спуститься (вертикальный переход)</div></div><div class="sectionCaption" style="margin-top:18px">СОСТОЯНИЕ СНАРЯЖЕНИЯ</div><div class="controls"><div><b>Здоровье:</b> ${player.hp}/${player.maxHp}</div><div><b>Броня:</b> ${Math.round(player.armor)}</div><div><b>Гранаты:</b> ${player.grenades}/2</div><div><b>Оружие:</b> ${weapons[weaponIndex].name}</div></div><div class="actions"><button id="resumeBtn">ПРОДОЛЖИТЬ</button><button class="secondary" id="restartBtn">НАЧАТЬ ЗАНОВО</button><button class="secondary" id="menuBtn">ГЛАВНОЕ МЕНЮ</button><button class="secondary" id="pauseSoundBtn">ЗВУК: ${soundOn?'ВКЛ':'ВЫКЛ'}</button></div><div class="note">Совет: хедшоты наносят двойной урон. Прожекторы могут выдать твоё местоположение врагам. Ubermutant опасен на дистанции и в ближнем бою.</div>`;$('resumeBtn').onclick=()=>{state='playing';el.classList.add('hidden');last=performance.now()};$('restartBtn').onclick=startGame;$('menuBtn').onclick=()=>{state='start';showOverlay('start')};$('pauseSoundBtn').onclick=()=>{soundOn=!soundOn;$('pauseSoundBtn').textContent='ЗВУК: '+(soundOn?'ВКЛ':'ВЫКЛ')}}}
function bindMenu(){$('startBtn').onclick=startGame;$('soundBtn').onclick=()=>{soundOn=!soundOn;$('soundBtn').textContent='ЗВУК: '+(soundOn?'ВКЛ':'ВЫКЛ')}}
function startGame(){if(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches&&screen.orientation&&screen.orientation.lock){screen.orientation.lock('landscape').catch(()=>{});}reset();$('overlay').classList.add('hidden');ensureAudio();last=performance.now();draw()}
function togglePause(){if(state==='playing'){keys.fire=false;state='paused';showOverlay('paused')}else if(state==='paused'){state='playing';$('overlay').classList.add('hidden');last=performance.now()}}
function isCode(e,...codes){return codes.includes(e.code)}
function keyDown(e){const key=(e.key||'').toLowerCase();
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(isCode(e,'ArrowLeft','KeyD'))keys.forward=true;if(isCode(e,'ArrowRight','KeyA'))keys.backward=true;
  if(isCode(e,'ShiftLeft','ShiftRight'))keys.shift=true;
  if(isCode(e,'KeyS','ArrowDown','ControlLeft','ControlRight'))keys.crouch=true;
  if(isCode(e,'KeyC'))keys.peek=true;
  if(isCode(e,'Space','ArrowUp'))keys.jump=true;if(isCode(e,'KeyW'))keys.climb=true;if(isCode(e,'KeyZ')&&!e.repeat)tryDescend();
  if(isCode(e,'KeyI','Numpad8'))keys.aimUp=true;if(isCode(e,'KeyO','Numpad2'))keys.aimDown=true;
  if(isCode(e,'KeyU','Numpad7'))keys.aimUpDiag=true;if(isCode(e,'KeyM','Numpad3'))keys.aimDownDiag=true;
  if(isCode(e,'KeyJ','KeyK','Enter','Numpad0')||['j','k','о','л'].includes(key)){keys.fire=true;if(!e.repeat)shoot()}
  if(isCode(e,'KeyF','KeyV','Numpad1')||['f','v','а'].includes(key)){if(!e.repeat)melee()}
  if(isCode(e,'KeyX')||key==='x'||key==='ч'){if(!e.repeat)throwWeapon()}
  if(isCode(e,'Escape')){if(!e.repeat)togglePause()}
  if(isCode(e,'KeyT')&&(state==='gameover'||state==='playing'))startGame();
  if(isCode(e,'KeyQ')||key==='q'||key==='й')cycle(-1);if(isCode(e,'KeyE')||key==='e'||key==='у'){if(!e.repeat)interactDoor();}
  if(isCode(e,'KeyR'))reload();if(isCode(e,'KeyG'))throwGrenade();
 }
 function keyUp(e){const key=(e.key||'').toLowerCase();
 if(isCode(e,'ArrowLeft','KeyD'))keys.forward=false;
 if(isCode(e,'ArrowRight','KeyA'))keys.backward=false;
 if(isCode(e,'ShiftLeft','ShiftRight'))keys.shift=false;
 if(isCode(e,'KeyS','ArrowDown','ControlLeft','ControlRight'))keys.crouch=false;
 if(isCode(e,'KeyC'))keys.peek=false;
 if(isCode(e,'Space','ArrowUp'))keys.jump=false;
 if(isCode(e,'KeyW'))keys.climb=false;
 if(isCode(e,'KeyI','Numpad8'))keys.aimUp=false;
 if(isCode(e,'KeyO','Numpad2'))keys.aimDown=false;
 if(isCode(e,'KeyU','Numpad7'))keys.aimUpDiag=false;
 if(isCode(e,'KeyM','Numpad3'))keys.aimDownDiag=false;
 if(isCode(e,'KeyJ','KeyK','Enter','Numpad0')||['j','k','о','л'].includes(key))keys.fire=false;
}
window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);
window.addEventListener('blur',()=>{mouseAimActive=false;keys.forward=keys.backward=keys.shift=keys.crouch=keys.peek=keys.jump=keys.climb=keys.fire=keys.aimUp=keys.aimDown=keys.aimUpDiag=keys.aimDownDiag=false});
const updateAimFromPointer=e=>{const r=canvas.getBoundingClientRect();mouseAim={x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};mouseAimActive=true};canvas.addEventListener('pointermove',e=>{const samples=e.getCoalescedEvents?e.getCoalescedEvents():[e];updateAimFromPointer(samples[samples.length-1]||e);},{passive:true});
canvas.addEventListener('pointerleave',()=>{mouseAimActive=false});
canvas.addEventListener('pointerdown',e=>{if(state==='playing'&&e.button===0&&e.pointerType!=='touch')shoot()});
// Mobile input is owned by a separate pointer-based module; each pointer holds its own action.
bindTouchInput({
 actionPad:$('actionPad'),moveStick:$('touchStick'),moveKnob:$('touchKnob'),
 aimStick:$('touchAim'),aimKnob:$('touchAimKnob'),touchActions:$('touchActions'),keys,
 getAimTarget:angle=>{const pose=getPlayerMuzzlePose(player,0,weaponIndex);return{x:pose.pivotX+Math.cos(angle)*500,y:pose.pivotY+Math.sin(angle)*500};},
 setMouseAim:point=>{mouseAim=point;},setMouseAimActive:active=>{mouseAimActive=active;},
 handlers:{fire:shoot,melee,interact:interactDoor,throwWeapon,climb:tryClimb,descend:tryDescend,reload,grenade:throwGrenade,pause:togglePause}
});

function resize(){const shell=$('shell');const vw=window.visualViewport?.width||window.innerWidth,vh=window.visualViewport?.height||window.innerHeight;const portrait=vw<700&&vh>vw;if(portrait){shell.style.width=vh+'px';shell.style.height=vw+'px';shell.style.left='50%';shell.style.top='50%';shell.style.right='auto';shell.style.bottom='auto';shell.style.transform='translate(-50%,-50%) rotate(90deg)';}else{shell.style.width=vw+'px';shell.style.height=vh+'px';shell.style.left='0';shell.style.top='0';shell.style.right='0';shell.style.bottom='0';shell.style.transform='none';}}window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});window.addEventListener('orientationchange',resize,{passive:true});resize();
function frame(now){const dt=Math.min((now-last)/1000||0,.033);last=now;if(state==='playing')update(dt);draw();requestAnimationFrame(frame)}
player=createPlayerState({x:PLAYER_X,y:GROUND});weapons.forEach((w,i)=>{w.ammo=w.mag;w.reloads=(i===1||i===6)?2:((i===4||i===5)?0:4)});showOverlay('start');updateHud();buildBackgroundCache();last=performance.now();requestAnimationFrame(frame);
})();

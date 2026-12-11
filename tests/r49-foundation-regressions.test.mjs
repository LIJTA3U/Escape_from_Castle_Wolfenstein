import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlayerInsideEnemyBuilding, updateEnemyOffscreenLifecycle } from '../js/modules/enemies/enemy-lifecycle.js';
import { resolveSurfaceMaterial, SURFACE_MATERIALS } from '../js/modules/world/surface-materials.js';
import { createDeterministicReplay } from '../js/modules/core/deterministic-replay.js';
import { createExteriorWindowSystem, findExteriorWindowCrossing } from '../js/modules/world/exterior-window-system.js';

test('building garrison remains retained until the full player body clears exterior threshold', () => {
 const building={id:'b',x:100,w:400,floorYs:[590,430]}; const enemy={buildingId:'b',x:-100,w:34};
 assert.equal(isPlayerInsideEnemyBuilding(enemy,{x:490,w:42},{x:490,w:42},[building]),true);
 assert.equal(updateEnemyOffscreenLifecycle(enemy,{dt:1,playerInsideHome:true}),false);
 assert.equal(enemy.offscreenTime,0);
 assert.equal(isPlayerInsideEnemyBuilding(enemy,{x:526,w:42},{x:526,w:42},[building]),false);
});

test('surface registry is canonical and exposes shared acoustic/physical properties',()=>{
 assert.equal(resolveSurfaceMaterial('steel_plate'),SURFACE_MATERIALS.steel);
 assert.equal(resolveSurfaceMaterial('wood').debris,'splinters');
 assert.equal(resolveSurfaceMaterial('metal').conductive,true);
 assert.ok(SURFACE_MATERIALS.stone.friction> SURFACE_MATERIALS.mud.friction);
});

test('deterministic replay restores seed and dispatches input commands in fixed tick order',()=>{
 let seed=0; const received=[]; const replay=createDeterministicReplay({getSeed:()=>seed,applySeed:value=>{seed=value;},dispatch:(name,payload)=>received.push([name,payload])});
 replay.begin({scene:'bridge'}); replay.record('right',{pressed:true},2); replay.record('jump',{},4); const log=replay.stop();
 const run=replay.replay({...log,seed:991},{reset:()=>received.push(['reset',null])});
 assert.deepEqual(run.run(),{ticks:5,commands:2,complete:true});
 assert.equal(seed,991); assert.deepEqual(received,[['reset',null],['right',{pressed:true}],['jump',{}]]);
});

test('broken exterior window portal only accepts a same-floor body-sized aperture',()=>{
 const building={id:'b',x:100,w:400,floorYs:[590,430],geometry:{outerWall:28}};
 const pane={id:'w',type:'exterior_window',x:100,localX:2,y:320,w:22,h:108,passageWidth:52,passageLocalX:-13,floorY:430,floorIndex:1,buildingId:'b',wallSide:'left',dead:true};
 const obstacles=[pane];
 assert.ok(findExteriorWindowCrossing({building,obstacles,floorIndex:1,playerBox:{x:80,y:330,w:42,h:80},scroll:0}));
 assert.equal(findExteriorWindowCrossing({building,obstacles,floorIndex:0,playerBox:{x:80,y:510,w:42,h:80},scroll:0}),null);
 assert.equal(findExteriorWindowCrossing({building,obstacles,floorIndex:1,playerBox:{x:80,y:330,w:60,h:80},scroll:0}),null);
});

test('exterior glass damage persists a correctly aligned broken aperture on the owning facade',()=>{
 const building={id:'b',x:100,w:400,brokenExteriorWindows:[]}; const pane={id:'w',type:'exterior_window',x:102,y:320,w:22,h:108,passageWidth:52,passageLocalX:87,floorY:430,floorIndex:1,buildingId:'b',wallSide:'left',hp:1,maxHp:2,dead:false};
 const game={obstacles:[pane],buildings:[building],visualFx:[],score:0,player:{y:430}};
 const system=createExteriorWindowSystem({game}); assert.equal(system.damageExteriorWindow(pane,{damage:1},{x:110,y:350}),true);
 assert.equal(building.brokenExteriorWindows[0].localX,2); assert.equal(building.brokenExteriorWindows[0].passageLocalX,87);
});

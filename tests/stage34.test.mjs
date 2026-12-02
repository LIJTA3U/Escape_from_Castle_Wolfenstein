import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceEnemyStatus } from '../js/modules/enemies/enemy-status-system.js';
import { getEnemyTargeting } from '../js/modules/enemies/enemy-targeting-system.js';
import { BUILDING_FLOOR_SPACING, getBuildingFloorY } from '../js/modules/world/building-geometry.js';

test('enemy status system advances shared timers without changing health or identity', () => {
  const enemy={type:0,stun:.5,hit:.2,launchRecoil:6,attackPhase:1,runPhase:0,walkBlend:0,hp:40,alerted:false};
  advanceEnemyStatus(enemy,.1);
  assert.equal(enemy.stun,.4);
  assert.ok(Math.abs(enemy.hit-.1)<1e-9);
  assert.ok(Math.abs(enemy.launchRecoil)<1e-9);
  assert.equal(enemy.attackPhase,1.1);
  assert.equal(enemy.hp,40);
  assert.ok(enemy.runPhase>0);
});

test('enemy targeting separates floor, concealment and range decisions', () => {
  const enemy={type:1,x:400,y:590,w:40,floorY:590};
  const player={floorIndex:0,y:590};
  const box={x:200,y:500,w:40,h:80};
  assert.equal(getEnemyTargeting(enemy,box,player,590,false,760).visible,true);
  assert.equal(getEnemyTargeting(enemy,box,player,590,true,760).visible,false);
  assert.equal(getEnemyTargeting(enemy,box,{...player,floorIndex:1},590,false,760).sameLevel,false);
});

test('shared upper-floor geometry includes the Stage 3.6 height increase', () => {
  assert.equal(BUILDING_FLOOR_SPACING,191.7625);
  assert.equal(getBuildingFloorY(590,1),398.2375);
  assert.equal(getBuildingFloorY(590,0),590);
});

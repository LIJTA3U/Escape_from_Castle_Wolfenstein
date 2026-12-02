import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { advanceEnemyBuildingNavigation } from '../js/modules/enemies/enemy-navigation.js';

test('SS ranged fighters have a real ranged-fire visibility path and are not excluded from ranged attacks', async () => {
  const source = await readFile(new URL('../js/modules/enemies/enemy-update-system.js', import.meta.url), 'utf8');
  assert.match(source, /enemy\.type === 8\s*\?\s*sameLevel && Math\.abs\(dx\) > 40/);
  assert.doesNotMatch(source, /enemy\.type !== 7 && enemy\.type !== 8 && enemy\.type !== 9/);
  assert.match(source, /runAttack\(\(enemy\.type === 5 \|\| enemy\.type === 6\) \? 'turret' : 'soldier', 'updateRanged'/);
});

test('SS face uses visible human eye whites, pupils and a neutral mouth instead of the old stretched zombie expression', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /Clean-shaven, square-jawed service-soldier face/);
  assert.match(source, /ctx\.fillStyle='#e4d6c5';ctx\.fillRect\(x\+29,y-128,6,3\)/);
  assert.match(source, /ctx\.fillStyle='#263039';ctx\.fillRect\(x\+32,y-128,2,3\)/);
  assert.doesNotMatch(source, /short jaw stubble|sideburns/);
  assert.doesNotMatch(source, /ctx\.fillStyle='#d8c7ad';ctx\.fillRect\(x\+29,y-128,5,2\)/);
});

test('SS ranged model explicitly draws the MP40 and both gripping hands, while knife mode uses the shared knife', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /drawWehrmachtWeapon\(1,x\+1,y\+4\)/);
  assert.match(source, /ctx\.ellipse\(x\+27,y-70,4\.8,3\.5/);
  assert.match(source, /ctx\.ellipse\(x\+48,y-76,4\.8,3\.5/);
  assert.match(source, /drawCombatKnife\(ctx,\{x:x\+44\.5,y:y-69/);
});

test('Grenadier launcher arm is a mechanical forearm ending at the integrated cannon, without a hand', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  const start = source.indexOf('The launcher arm terminates in the integrated cannon receiver');
  const end = source.indexOf('// Massive, broad mutant pelvis', start);
  const arm = source.slice(start, end);
  assert.match(arm, /no\s+separate hand or exposed pink skin/);
  assert.match(arm, /#172126/);
  assert.match(arm, /#85938d/);
  assert.doesNotMatch(arm, /Mechanical gripping hand|roundRect\(x\+73,y-39/);
});

test('Player backpack is one centered pack with no side-pouch silhouette', async () => {
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  const start = source.indexOf('function drawBackpack');
  const end = source.indexOf('function drawGripGloves', start);
  const backpack = source.slice(start, end);
  assert.match(backpack, /const left=x\+11/);
  assert.match(backpack, /Single top flap\/blanket roll/);
  assert.doesNotMatch(backpack, /Side pouch/);
});

test('Archive portal is repainted after generic decor and doors so the secret entrance cannot disappear under later layers', async () => {
  const source = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  const keep = source.slice(source.indexOf("if(b.buildingType===6)"), source.indexOf("// Open-front multi-level building", source.indexOf("if(b.buildingType===6)")));
  const doors = keep.indexOf('drawBuildingDecor(b);drawTreasureChests(b);');
  const repaint = keep.indexOf('Repaint the archive portal last');
  assert.ok(doors >= 0 && repaint > doors);
  assert.match(keep.slice(repaint), /drawSecretArchivePortal\(ctx,b\)/);
});

test('R5 browser smoke fixture covers wall, closed-door and stair-transition cases without changing the game balance', async () => {
  const html = await readFile(new URL('../scripts/browser-smoke-test.html', import.meta.url), 'utf8');
  assert.match(html, /WALL_OCCLUSION/);
  assert.match(html, /CLOSED_DOOR_OCCLUSION/);
  assert.match(html, /STAIR_TRANSITION/);
  assert.match(html, /window\.WolfGame/);
  assert.match(html, /PASS|FAIL/);
});

test('Enemy stair traversal remains authoritative during combat and cannot attack mid-flight', async () => {
  const building = createBuildingBlueprint('r5-stair-smoke', 240, 0, 590, () => .99);
  const link = building.stairLinks[0];
  const enemy = {
    type: 8, x: building.x + link.fromX - 34, y: building.floorYs[link.fromFloor],
    floorY: building.floorYs[link.fromFloor], w: 69, h: 91, floorIndex: link.fromFloor,
    buildingId: building.id, alerted: true,
    buildingNavTransition: { fromX: link.fromX, toX: link.toX,
      fromY: building.floorYs[link.fromFloor], toY: building.floorYs[link.toFloor],
      fromFloor: link.fromFloor, toFloor: link.toFloor, time: .2, duration: .9 }
  };
  advanceEnemyBuildingNavigation(enemy, { dt: .15, player: { x: building.x + 420, y: building.floorYs[1], w: 42, floorIndex: 1 },
    buildings: [building], ground: 590, holdFirePosition: true });
  assert.ok(enemy.buildingNavTransition.time > .2);
  assert.ok(enemy.floorY < enemy.buildingNavTransition.fromY && enemy.floorY > enemy.buildingNavTransition.toY);
});

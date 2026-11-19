import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDING_FLOOR_SPACING, getBuildingFloorY } from '../js/modules/building-geometry.js';
import { createBuildingBlueprint } from '../js/modules/building-generation.js';

test('Stage 3.6 raises second floors by a further 15 percent and shares the new height', () => {
  assert.ok(Math.abs(BUILDING_FLOOR_SPACING - 191.7625) < 1e-9);
  assert.equal(getBuildingFloorY(590, 1), 590 - BUILDING_FLOOR_SPACING);
  for (const type of [0, 1, 3, 4]) {
    const building = createBuildingBlueprint(`raised-${type}`, 0, type, 590, () => 0);
    assert.equal(building.floorYs[1], 590 - BUILDING_FLOOR_SPACING);
    assert.equal(building.geometry.floorHeight, BUILDING_FLOOR_SPACING);
  }
});

test('roof gargoyle draw call is wired into building rendering', async () => {
  const { readFile } = await import('node:fs/promises');
  const renderer = await readFile(new URL('../js/modules/building-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /for \(const gargoyle of \(b\.roofGargoyles \|\| \[\]\)\)/);
  assert.match(renderer, /drawRoofGargoyle\(ctx, x \+ gargoyle\.x/);
});

test('upper floor room keeps full clearance when the floor slab is raised', () => {
  for (const type of [0, 1, 3, 4]) {
    const building = createBuildingBlueprint(`clearance-${type}`, 0, type, 590, () => 0);
    assert.equal(building.floorYs[1] - building.top, 160);
    assert.equal(building.geometry.upperStoreyClearance, 160);
  }
});

test('stair geometry scales its steps to the complete floor rise', async () => {
  const { readFile } = await import('node:fs/promises');
  const renderer = await readFile(new URL('../js/modules/building-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /Math\.ceil\(\(GROUND-upper\)\/16\)/);
  assert.match(renderer, /stairRise=\(GROUND-upper\)\/stairSteps/);
});

test('roof gargoyle canvas primitive is extracted from building composition renderer', async () => {
  const { readFile } = await import('node:fs/promises');
  const renderer = await readFile(new URL('../js/modules/building-renderer.js', import.meta.url), 'utf8');
  const roof = await readFile(new URL('../js/modules/building-roof-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /import \{ drawRoofGargoyle \} from '\.\/building-roof-renderer\.js'/);
  assert.match(roof, /export function drawRoofGargoyle\(ctx,/);
});

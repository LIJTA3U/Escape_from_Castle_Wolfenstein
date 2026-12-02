import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';

test('all exterior building exits are placed on ground floor', () => {
  for (const type of [0, 1, 3, 4]) {
    const building = createBuildingBlueprint(`door-${type}`, 0, type, 590);
    const exits = building.doors.filter(door => door.outer);
    assert.ok(exits.length >= 2);
    assert.ok(exits.every(door => door.floor === 0));
  }
});

test('gothic chapels always receive roof gargoyles; other multi-storey buildings use the increased chance', () => {
  for (const type of [0, 1, 4]) {
    const likely = createBuildingBlueprint(`gargoyle-${type}`, 0, type, 590, () => 0.48);
    assert.equal(likely.roofGargoyles.length, 2);
    const unlikely = createBuildingBlueprint(`plain-${type}`, 0, type, 590, () => 0.50);
    assert.deepEqual(unlikely.roofGargoyles, []);
    assert.ok(Math.abs(likely.roofGargoyleChance - 0.49) < 1e-9);
  }
  const gothic = createBuildingBlueprint('gothic-guaranteed', 0, 3, 590, () => 0.999);
  assert.equal(gothic.roofGargoyleChance, 1);
  assert.equal(gothic.roofGargoyles.length, 2);
  const fieldPost = createBuildingBlueprint('field-post', 0, 2, 590, () => 0);
  assert.deepEqual(fieldPost.roofGargoyles, []);
});

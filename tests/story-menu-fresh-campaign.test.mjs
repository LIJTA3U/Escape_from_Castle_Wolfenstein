import test from 'node:test';
import assert from 'node:assert/strict';
import { getLegacyCheckpointRestorePlan } from '../js/modules/story/story-game-runtime.js';

test('fresh campaign safely skips legacy checkpoint restoration when checkpointId is null', () => {
  assert.equal(getLegacyCheckpointRestorePlan({ checkpointId: null, checkpointState: {} }), null);
  assert.equal(getLegacyCheckpointRestorePlan({}), null);
});

test('legacy checkpoint restoration maps only supported checkpoint IDs into authored ranges', () => {
  assert.deepEqual(getLegacyCheckpointRestorePlan({ checkpointId: 'totenkopf-main-control-room' }), {
    id: 'totenkopf-main-control-room', distance: 6000
  });
  assert.deepEqual(getLegacyCheckpointRestorePlan({ checkpointId: 'river-approach', checkpointState: { distance: 7500 } }), {
    id: 'river-approach', distance: 7500
  });
  assert.equal(getLegacyCheckpointRestorePlan({ checkpointId: 'unknown-checkpoint' }), null);
  assert.equal(getLegacyCheckpointRestorePlan({ checkpointId: 'perimeter-approach' }), null);
});

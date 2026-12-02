import test from 'node:test';
import assert from 'node:assert/strict';
import { updatePlayerDeathSequence } from '../js/modules/player/player-death-sequence.js';
import { createProgressionSystem } from '../js/modules/progression/progression-system.js';

test('death tableau freezes world, counts down five seconds and completes once', () => {
  const events=[]; const game={gameClock:0,deathSequence:{remaining:5,onComplete:()=>events.push('complete')}};
  assert.equal(updatePlayerDeathSequence(game,.1,{updateEffects:dt=>events.push(`fx:${dt}`),updateHud:()=>events.push('hud')}),true);
  assert.equal(game.deathSequence.remaining,4.9); assert.deepEqual(events,['fx:0.1','hud']);
  updatePlayerDeathSequence(game,4.9); assert.equal(game.deathSequence,null); assert.equal(events.at(-1),'complete');
});

test('SS knife achievement is a distinct persistent progression action', () => {
  const store={value:null,getItem(){return this.value},setItem(_k,v){this.value=v}};
  const progression=createProgressionSystem(store,()=>new Date('2026-12-01T00:00:00Z'));
  const unlocked=progression.recordAction('ss_knife_kill');
  assert.equal(unlocked.id,'ss_knife_kill');
  assert.match(unlocked.title,/ИРОНИЯ/);
  assert.equal(progression.recordAction('ss_knife_kill'),null);
});

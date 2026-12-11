import test from 'node:test';
import assert from 'node:assert/strict';
import { updatePlayerDeathSequence } from '../js/modules/player/player-death-sequence.js';
import { createProgressionSystem } from '../js/modules/progression/progression-system.js';

test('death tableau freezes world, counts down 3.5 seconds and completes once', () => {
  const events=[]; const game={gameClock:0,deathSequence:{remaining:3.5,onComplete:()=>events.push('complete')}};
  assert.equal(updatePlayerDeathSequence(game,.1,{updateEffects:dt=>events.push(`fx:${dt}`),updateHud:()=>events.push('hud')}),true);
  assert.equal(game.deathSequence.remaining,3.4); assert.deepEqual(events,['fx:0.1','hud']);
  updatePlayerDeathSequence(game,3.4); assert.equal(game.deathSequence,null); assert.equal(events.at(-1),'complete');
});

test('SS knife achievement is a distinct persistent progression action', () => {
  const store={value:null,getItem(){return this.value},setItem(_k,v){this.value=v}};
  const progression=createProgressionSystem(store,()=>new Date('2026-12-01T00:00:00Z'));
  const unlocked=progression.recordAction('ss_knife_kill');
  assert.equal(unlocked.id,'ss_knife_kill');
  assert.equal(unlocked.title, 'СПАСИБО ЗА ОРУЖИЕ');
  assert.equal(progression.recordAction('ss_knife_kill'),null);
});

test('Geist, Totenkopf rocket and Chapter 1 achievements are global persistent unlocks', () => {
  const storage = { value: null, getItem() { return this.value; }, setItem(_key, value) { this.value = value; }, removeItem() { this.value = null; } };
  const now = () => new Date('2026-12-03T12:00:00.000Z');
  const progression = createProgressionSystem(storage, now);
  assert.equal(progression.recordAction('geist_kill')?.id, 'geist_hunter');
  assert.equal(progression.recordAction('geist_kill'), null);
  assert.equal(progression.recordAction('rocket_system_destroyed')?.id, 'rocket_cutter');
  assert.equal(progression.recordAction('chapter1_complete')?.id, 'chapter1_complete');
  const restored = createProgressionSystem(storage, now);
  assert.equal(restored.getAchievements().find(item => item.id === 'geist_hunter').unlocked, true);
  assert.equal(restored.getAchievements().find(item => item.id === 'rocket_cutter').unlocked, true);
  assert.equal(restored.getAchievements().find(item => item.id === 'chapter1_complete').unlocked, true);
  assert.equal(restored.getProgress().unlockedCount, 3);
});

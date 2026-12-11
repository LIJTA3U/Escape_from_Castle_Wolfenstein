import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { createPlayerUpdateSystem } from '../js/modules/player/player-update-system.js';
import { createAudioRuntime } from '../js/modules/audio/audio-runtime.js';
import { createWeaponAudio } from '../js/modules/weapons/weapon-audio.js';
import { createRadioControlSystem } from '../js/modules/combat/radio-control-system.js';
import { reportEnemyNearMiss, reportNearbyEnemyFire } from '../js/modules/enemies/enemy-perception.js';
import { createEnvironmentSpawnSystem } from '../js/modules/world/environment-spawn.js';
import { createBuildingPopulationSystem } from '../js/modules/world/building-population.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';

const GROUND = 590;

test('backward sprint turns the player around and reuses the normal walking gait', () => {
  const player = createPlayerState({ x: 210, y: GROUND });
  const keys = { backward: true, shift: true };
  const game = { player, keys, gameClock: 0, runCharge: 0, worldSpeed: 0, exitWallBlocked: false };
  const movement = createPlayerUpdateSystem({ game, keys, ground: GROUND });
  movement.updateMotion({ dt: .25 });
  assert.ok(game.worldSpeed < -1, 'reverse input moves the world in the opposite direction');
  assert.equal(player.facing, -1, 'the player turns to face the direction of backward movement');
  assert.equal(player.backpedal, false, 'there is no separate backpedal animation state');
  assert.ok(player.walk > 0, 'the same forward gait clock advances while the player is turned around');
});

test('player renderer has no dedicated backward-walk pose and uses the ordinary gait cycle', async () => {
  const source = await readFile(new URL('../js/modules/player/player-renderer.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /backpedal|retreatStep|heelLift/);
  assert.match(source, /const phase = \(Number\(walkPhase\) \|\| 0\) \* 1\.25/);
  assert.match(source, /horizontalSpeed/);
  assert.match(source, /leftLift/);
  assert.match(source, /rightLift/);
});

test('near-missed bullets alert their target and nearby colleagues on the same floor', () => {
  const player = { x: 180, y: GROUND, w: 42, h: 86, floorIndex: 0 };
  const target = { type: 0, x: 500, y: GROUND, w: 60, h: 96, floorY: GROUND };
  const ally = { type: 1, x: 640, y: GROUND, w: 60, h: 96, floorY: GROUND };
  const distant = { type: 2, x: 1050, y: GROUND, w: 60, h: 96, floorY: GROUND };
  const upper = { type: 0, x: 590, y: GROUND - 160, w: 60, h: 96, floorY: GROUND - 145 };
  assert.ok(reportEnemyNearMiss(target, player, { duration: 3.5, ground: GROUND }));
  const count = reportNearbyEnemyFire([target, ally, distant, upper], target, player, {
    radius: 300, duration: 3.2, ground: GROUND, floorTolerance: 72
  });
  assert.equal(count, 1);
  assert.equal(target.awarenessState, 'alert');
  assert.equal(ally.awarenessState, 'alert');
  assert.equal(distant.alerted, undefined, 'distant enemies do not hear an isolated near miss');
  assert.equal(upper.alerted, undefined, 'enemies on another floor do not receive the ground-floor report');
});

test('player projectile simulation checks shot paths for near misses and shares direct-hit reports', async () => {
  const source = await readFile(new URL('../js/modules/player/player-projectile-system.js', import.meta.url), 'utf8');
  assert.match(source, /pointSegmentDistance\(headX, headY, previousX, previousY, projectile\.x, projectile\.y\)/);
  assert.match(source, /reportEnemyNearMiss\(enemy, game\.player/);
  assert.match(source, /reportNearbyEnemyFire\(enemies, enemy, game\.player/);
});

test('dog audio palette exposes bark, growl and bite sounds without requiring recorded assets', () => {
  const audio = createAudioRuntime({ isEnabled: () => false });
  for (const name of ['sfxDogBark', 'sfxDogGrowl', 'sfxDogBite']) {
    assert.equal(typeof audio[name], 'function');
    assert.doesNotThrow(() => audio[name]());
  }
});


test('Panzerfaust plays its own loading completion cue after the round is seated', () => {
  const completed = [];
  const game = {
    player: { panzerLoadTimer: .05, emptyClickCooldown: 0, reloadTimer: 0, reloadAnim: 0,
      throwAnim: 0, meleeAnim: 0, invuln: 0 },
    weaponIndex: 4, weapons: [{}, {}, {}, {}, { ammo: 1 }],
    attackCooldown: 0, meleeCooldown: 0, damageCooldown: 0, flash: 0, shake: 0
  };
  const movement = createPlayerUpdateSystem({ game, onReloadComplete: index => completed.push(index) });
  movement.updateActionTimers(.05);
  assert.deepEqual(completed, [4]);
  assert.equal(game.player.panzerLoadTimer, 0);
});

test('weapon reload, magazine seating and empty-click sounds have a distinct profile for every weapon', () => {
  const calls = [];
  const audio = createWeaponAudio({
    tone: (...args) => calls.push(['tone', ...args]),
    sweep: (...args) => calls.push(['sweep', ...args])
  });
  const signatures = [];
  for (let weapon = 0; weapon < 7; weapon += 1) {
    calls.length = 0;
    audio.reloadStart(weapon);
    audio.magazineSwap(weapon);
    audio.emptyClick(weapon);
    signatures.push(JSON.stringify(calls));
  }
  assert.equal(new Set(signatures).size, 7, 'all seven weapons have unique reload and dry-fire Foley');
});

test('destroying the radio bunker rooftop command centre grants points and its own achievement once', () => {
  const center = { type: 'radio_control_center', x: 400, y: 120, w: 124, h: 54, hp: 2, maxHp: 6, dead: false };
  const game = { obstacles: [center], visualFx: [], score: 0, notice: '', shake: 0 };
  const achievements = [];
  const fx = [];
  const system = createRadioControlSystem({
    game,
    addParticles: (...args) => fx.push(args),
    trackAchievement: id => achievements.push(id),
    tone() {}
  });
  assert.equal(system.damageRadioControlCenter(center, { damage: 1 }), true);
  assert.equal(center.hp, 1);
  assert.equal(game.score, 0, 'partial damage is not rewarded');
  assert.equal(system.damageRadioControlCenter(center, { damage: 1 }), true);
  assert.equal(center.dead, true);
  assert.equal(game.score, 500);
  assert.deepEqual(achievements, ['radio_control_center']);
  assert.match(game.notice, /\+500/);
  assert.ok(game.visualFx.some(effect => effect.kind === 'radioControlBlast'));
  assert.ok(fx.length >= 5, 'destruction produces a multi-layered debris burst');
  assert.equal(system.damageRadioControlCenter(center, { damage: 99 }), false);
  assert.equal(game.score, 500, 'destroyed equipment cannot be farmed for extra points');
  assert.equal(achievements.length, 1);
});

test('radio bunker receives a dedicated rooftop control target and extra aerial equipment', async () => {
  const game = { buildingSerial: 0, buildings: [], obstacles: [], pickups: [], enemies: [], drops: [] };
  const population = createBuildingPopulationSystem({
    game, width: 1280, ground: GROUND, random: () => .5, rand: () => 0,
    createBuildingBlueprint, chooseBuildingType: () => 5, spawnEnemy: () => null
  });
  const result = population.spawnBuilding(5, 80);
  assert.ok(result);
  const bunker = game.buildings.find(item => item.type === 5 || item.archetype?.type === 5 || item.id === 0);
  const center = game.obstacles.find(item => item.type === 'radio_control_center');
  assert.ok(center, 'radio bunker spawn includes its roof command centre');
  assert.equal(center.y, bunker.top - 54);
  assert.equal(center.buildingId, bunker.id);
  const renderer = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /radio/);
  assert.match(renderer, /antenna|dish|relay/i);
});

test('a new armoured emplacement is available as player cover', () => {
  const game = { distance: 0, obstacles: [], covers: [], buildings: [], pickups: [] };
  const spawn = createEnvironmentSpawnSystem({
    game, width: 1280, ground: GROUND, random: () => .85, rand: () => 0,
    getObstacleDimensions: () => [70, 50], createVerticalCover: () => null,
    spawnEnemy: () => null, chooseEnemyType: () => 0
  });
  assert.equal(spawn.spawnCover(40), true);
  const cover = game.covers[0];
  assert.equal(cover.type, 'field_emplacement');
  assert.equal(cover.armouredEmplacement, true);
  assert.equal(cover.blocksActors, true);
  assert.equal(cover.blocksProjectiles, true);
  assert.equal(cover.w, 142);
  assert.equal(cover.h, 96);
});

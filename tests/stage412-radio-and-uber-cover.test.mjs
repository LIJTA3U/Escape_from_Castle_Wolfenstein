import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createRadioAmbienceSystem } from '../js/modules/audio/radio-ambience-system.js';
import { createAudioRuntime } from '../js/modules/audio/audio-runtime.js';
import { getCoversInMeleeReach } from '../js/modules/world/cover-destruction.js';
import { createEnemyAttackRuntime } from '../js/modules/enemies/enemy-attack-runtime.js';

const GROUND = 590;

test('radio bunker reserves a field transceiver inside the control room', () => {
  const building = createBuildingBlueprint('radio-field-test', 300, 5, GROUND, () => .5);
  const radio = building.interiorLayout.decor.find(item => item.kind === 'field_radio');
  assert.ok(radio, 'the radio is an actual interior decor placement, not a rooftop target');
  assert.equal(radio.floor, 0);
  assert.equal(radio.room, 'CONTROL ROOM');
  assert.ok(radio.center > 250 && radio.center < 510);
  assert.ok(building.decor.includes('field_radio'));
});

test('radio chatter is spatially limited to the occupied radio bunker and remains sparse', () => {
  const building = createBuildingBlueprint(41, 100, 5, GROUND, () => .5);
  const player = { x: building.x + 150, y: GROUND, w: 42, floorIndex: 0 };
  const game = { player, buildings: [building] };
  const bursts = [];
  const radio = createRadioAmbienceSystem({ game, getPlayer: () => player,
    playRadioBurst: event => bursts.push(event), random: () => .5, ground: GROUND,
    minInterval: 8, maxInterval: 12 });
  assert.equal(radio.update(.5), true);
  assert.equal(bursts.length, 0, 'entry delay avoids a sharp immediate noise');
  radio.update(.5);
  assert.equal(bursts.length, 1);
  assert.equal(bursts[0].buildingId, building.id);
  radio.update(7.9);
  assert.equal(bursts.length, 1, 'a long interval prevents repetitive radio chatter');
  radio.update(2.2);
  assert.equal(bursts.length, 2);
  player.x = building.x - 100;
  assert.equal(radio.update(.1), false);
  assert.equal(radio.activeBuildingId, null);
});

test('radio sound palette exposes a procedural static/chatter cue without a recorded asset', () => {
  const audio = createAudioRuntime({ isEnabled: () => false });
  assert.equal(typeof audio.sfxRadioChatter, 'function');
  assert.doesNotThrow(() => audio.sfxRadioChatter());
});

test('Ubermutant knife arc selects every nearby cover on its own floor and excludes distant or upper-floor pieces', () => {
  const covers = [
    { x: 420, w: 70, h: 60, floorY: GROUND },
    { x: 570, w: 70, h: 60, floorY: GROUND },
    { x: 760, w: 70, h: 60, floorY: GROUND },
    { x: 440, w: 70, h: 60, floorY: GROUND - 145 },
    { x: 450, w: 70, h: 60, floorY: GROUND, dead: true }
  ];
  assert.deepEqual(getCoversInMeleeReach(covers, 510, GROUND, { radius: 166 }).map(item => item.x), [420, 570]);
});


test('Ubermutant suppresses a covered target with machine-gun fire before entering knife range', () => {
  const launches = [];
  const runtime = createEnemyAttackRuntime({ hurt: () => {}, addParticles: () => {}, tone: () => {},
    sweepTone: () => {}, sfxTesla: () => {}, launchEnemyAttack: enemy => launches.push(enemy),
    segmentBlockedByWorld: () => false, playerBox: () => ({ x: 200, y: 504, w: 42, h: 86 }),
    ground: GROUND, random: () => .5 });
  const player = { x: 200, y: GROUND, w: 42, h: 86, onGround: true };
  const cover = { x: 430, w: 68, h: 70, floorY: GROUND, blocksActors: true, blocksSight: true };
  const enemy = { type: 11, x: 700, y: GROUND, w: 112, h: 154, floorY: GROUND,
    hp: 37, maxHp: 37, alerted: true, stun: 0, aim: 0, fireCooldown: 0, uberBreakCooldown: 0 };
  const state = { notice: '' };
  runtime.updateUberMutant(enemy, { dt: .8, player, hidden: true, damageCooldown: 0,
    dx: enemy.x + enemy.w * .5 - (player.x + player.w * .5), sameLevel: true,
    covers: [cover], obstacles: [], enemyBullets: [], visualFx: [], state, hasVisualKnowledge: true });
  assert.equal(launches.length, 1);
  assert.match(state.notice, /ПОДАВЛЯЕТ УКРЫТИЕ/);
  assert.equal(enemy.uberBreakTimer, 0, 'the boss does not waste its knife animation outside melee reach');
});

test('Ubermutant switches to a dual-knife strike at close cover range and registers one hit', () => {
  const runtime = createEnemyAttackRuntime({ hurt: () => {}, addParticles: () => {}, tone: () => {},
    sweepTone: () => {}, sfxTesla: () => {}, launchEnemyAttack: () => {},
    segmentBlockedByWorld: () => false, playerBox: () => ({ x: 300, y: 504, w: 42, h: 86 }),
    ground: GROUND, random: () => .5 });
  const player = { x: 300, y: GROUND, w: 42, h: 86, onGround: true };
  const covers = [
    { x: 390, w: 70, h: 68, floorY: GROUND, blocksActors: true, blocksSight: true, hp: 18 },
    { x: 540, w: 70, h: 68, floorY: GROUND, blocksActors: true, blocksSight: true, hp: 20 },
    { x: 720, w: 70, h: 68, floorY: GROUND, blocksActors: true, blocksSight: true, hp: 24 },
    { x: 420, w: 70, h: 68, floorY: GROUND - 145, blocksActors: true, blocksSight: true, hp: 24 }
  ];
  const enemy = { type: 11, x: 460, y: GROUND, w: 112, h: 154, floorY: GROUND,
    hp: 37, maxHp: 37, alerted: true, stun: 0, aim: 0, fireCooldown: 0, uberBreakCooldown: 0 };
  const visualFx = [], state = { notice: '' };
  let registeredHits = 0;
  const onObstacleDestroyed = (target, source) => {
    assert.equal(source.uberBreakIsCover, true);
    for (const cover of getCoversInMeleeReach(covers, source.x + source.w * .5, source.floorY, { radius: 166 })) {
      cover.hp -= 10;
      registeredHits += 1;
    }
    return true;
  };
  const options = { player, hidden: true, damageCooldown: 0,
    dx: enemy.x + enemy.w * .5 - (player.x + player.w * .5), sameLevel: true,
    covers, obstacles: [], enemyBullets: [], visualFx, state, hasVisualKnowledge: true, onObstacleDestroyed };
  runtime.updateUberMutant(enemy, { ...options, dt: .01 });
  assert.equal(enemy.uberBreakIsCover, true);
  assert.ok(enemy.uberBreakTimer > 0);
  assert.ok(visualFx.some(fx => fx.kind === 'uberCoverKnifeTell'));
  runtime.updateUberMutant(enemy, { ...options, dt: .83 });
  assert.equal(registeredHits, 2, 'the strike deals damage to every nearby same-floor cover');
  assert.equal(covers[0].hp, 8);
  assert.equal(covers[1].hp, 10);
  assert.equal(covers[2].hp, 24, 'a distant cover is outside the knife arc');
  assert.equal(covers[3].hp, 24, 'a cover on another floor is not struck');
  assert.match(state.notice, /НОЖАМИ/);
  runtime.updateUberMutant(enemy, { ...options, dt: .2 });
  assert.equal(registeredHits, 2, 'one animation hit window cannot damage covers repeatedly');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerActions } from '../js/modules/player/player-actions.js';
import { createPlayerState } from '../js/modules/player/player-state.js';
import { selectBlazkowiczActionSpriteFrame } from '../js/modules/player/player-sprite-atlas.js';
import { createWorldSpawnSystem } from '../js/modules/world/world-spawn-system.js';
import { createPickupSystem } from '../js/modules/world/pickup-system.js';
import { createEnvironmentAmbienceSystem } from '../js/modules/audio/environment-ambience-system.js';
import { readFile } from 'node:fs/promises';
const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('MP-43 bayonet is available after pickup and deals exactly 3 damage', () => {
  const player = createPlayerState({ x: 100, y: 590 });
  player.hasMp43Bayonet = true;
  const enemy = { type: 1, x: 190, y: 590, w: 34, h: 78, dead: false, floorY: 590 };
  const game = { state: 'playing', player, enemies: [enemy], obstacles: [], visualFx: [], weapons: Array.from({length:7},()=>({ammo:8,mag:12,damage:5})),
    unlocked: [true,true,true,true,false,false,false], weaponIndex: 3, meleeCooldown: 0, score: 0, gameClock: 1,
    bullets: [], enemyBullets: [], muzzleFlashes: [], notice: '' };
  const hits = [], sounds = [];
  const actions = createPlayerActions({ game, getBuildingFloorY: () => 590, isMeleeTargetReachable: () => true,
    damageEnemy: (_enemy, damage, kind) => hits.push({damage,kind}), sfxBayonetSwing: () => sounds.push('swing'),
    sfxBayonetHit: () => sounds.push('hit'), setNotice: message => { game.notice = message; } });
  actions.melee();
  assert.deepEqual(hits, [{damage:3,kind:'bayonet'}]);
  assert.equal(player.meleeAnimKind, 'bayonet');
  assert.ok(game.meleeCooldown > 0);
  assert.deepEqual(sounds, ['swing','hit']);
  assert.match(game.notice, /ШТЫК MP-43/);
});

test('MP-43 bayonet uses a 1% roll at roadside supply opportunities and is collected only once', () => {
  const spawned = [];
  const game = { mode: 'endless', distance: 1600, unlocked: [true,true,true,true,false,false,false],
    player: createPlayerState(), spawnTimer: 10, coverTimer: 10, healthNext: 9000, nextBuildingDistance: 9000 };
  const world = createWorldSpawnSystem({ getState: () => game, random: () => .009, rand: min => min,
    spawnEncounter: () => false, spawnCover: () => false, spawnPickup: kind => { spawned.push(kind); return true; }, spawnBuilding: () => false });
  world.updateSpawning(5);
  assert.deepEqual(spawned, ['mp43_bayonet']);
  const pickup = { kind:'mp43_bayonet', x:10,y:10,w:30,h:30 };
  game.pickups = [pickup]; game.obstacles = []; game.covers = []; game.buildings = [];
  const system = createPickupSystem({ game, rectHit: (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y,
    applyAmmoPickup: () => ({added:0}), collectWeaponPickup: () => false });
  system.update({dt:1/60,playerBox:{x:10,y:10,w:30,h:30}});
  assert.equal(game.player.hasMp43Bayonet,true);
  assert.equal(game.pickups.length,0);
});

test('MP-43 bayonet does not spawn when the 1% roadside roll misses', () => {
  const spawned = [];
  const game = { mode: 'endless', distance: 1600, unlocked: [true,true,true,true,false,false,false],
    player: createPlayerState(), spawnTimer: 10, coverTimer: 10, healthNext: 9000, nextBuildingDistance: 9000 };
  const world = createWorldSpawnSystem({ getState: () => game, random: () => .02, rand: min => min,
    spawnEncounter: () => false, spawnCover: () => false, spawnPickup: kind => { spawned.push(kind ?? 'ordinary'); return true; }, spawnBuilding: () => false });
  world.updateSpawning(5);
  assert.deepEqual(spawned, ['ordinary']);
});

test('jump uses the clean dedicated 4x4 action atlas instead of unrelated kneeling cells', () => {
  const up = selectBlazkowiczActionSpriteFrame({ player: {hp:3,onGround:false,vy:-9,jumpAnimPhase:'up'} });
  const apex = selectBlazkowiczActionSpriteFrame({ player: {hp:3,onGround:false,vy:0,jumpAnimPhase:'apex'} });
  const down = selectBlazkowiczActionSpriteFrame({ player: {hp:3,onGround:false,vy:8,jumpAnimPhase:'down'} });
  assert.deepEqual([up.actionSx,up.actionSy,apex.actionSx,apex.actionSy,down.actionSx,down.actionSy],[0,0,128,0,256,0]);
  assert.ok([up,apex,down].every(frame => frame.atlas === 'action' && frame.sw === 128 && frame.sh === 112));
});

test('ambience chooses room/material footfalls and sparse ambient events without overlapping the simulation', () => {
  const calls = [];
  const game = { state:'playing', worldSpeed:8, chapterPhase:'bridge', player:{x:100,y:590,w:42,h:86,onGround:true,floorIndex:0,crouch:false},
    buildings:[], obstacles:[{type:'bridge_chain',x:120,w:30,dead:false}] };
  const system = createEnvironmentAmbienceSystem({ game, playFootstep:(surface,room,distant)=>calls.push(['step',surface,room,distant]),
    playAmbient:(kind)=>calls.push(['ambient',kind]), random:()=>.1 });
  system.update(.3);
  assert.ok(calls.some(call => call[0] === 'step' && call[1] === 'metal'));
  system.update(10);
  assert.ok(calls.some(call => call[0] === 'ambient'));
  game.state='paused'; const count=calls.length; system.update(20); assert.equal(calls.length,count);
});

test('AudioManager is destructured before environment ambience is instantiated and exposes per-weapon sound profiles', async () => {
  const game = await read('../js/game.js');
  assert.ok(game.indexOf('} = audioManager;') < game.indexOf('createEnvironmentAmbienceSystem('));
  const audio = await read('../js/modules/audio/audio-manager.js');
  assert.match(audio,/function sfxShot\(kind = 0\)[\s\S]*?const profiles = \[/);
  assert.match(audio,/function sfxAmbient\(kind = 'machine'/);
  assert.match(audio,/function sfxBayonetSwing\(/);
  assert.match(audio,/function sfxBayonetHit\(/);
});


test('Tesla fire writes arcs into the shared game.visualFx collection and never reads an undeclared global', () => {
  const player = createPlayerState({ x:100, y:590 });
  player.facing = 1;
  const game = { state:'playing', player, enemies:[], obstacles:[], visualFx:[], weapons:Array.from({length:7},()=>({ammo:8,damage:8})),
    unlocked:[true,true,true,true,true,true,true], weaponIndex:6, gameClock:0, score:0, notice:'', keys:{} };
  const actions = createPlayerActions({game, getBuildingFloorY:()=>590});
  assert.doesNotThrow(()=>actions.fireTesla(150,520,0));
  assert.ok(game.visualFx.some(effect=>effect.kind==='teslaArc'));
});

test('HUD portrait supports distinct reactions for weapon swap, dog bite, electrical hit and explosion', async () => {
  const source = await read('../js/modules/ui/wolfenstein-retro-hud.js');
  for (const reaction of ['weaponChange','dogBite','electric','explosion']) assert.ok(source.includes(`'${reaction}'`));
  const input = await read('../js/modules/player/player-actions.js');
  assert.match(input,/triggerPlayerPortraitReaction\(actor, 'weaponChange'/);
  const dog = await read('../js/modules/enemies/attack-controllers/dog-attack-controller.js');
  assert.match(dog,/hurt\(1, 'dog-bite'\)/);
  const loper = await read('../js/modules/enemies/attack-controllers/looper-attack-controller.js');
  assert.match(loper,/hurt\(1, 'electric'\)/);
});


test('MP-43 bayonet pickup is accepted by the same developer spawn API as other world pickups', async () => {
  const source = await read('../js/modules/ui/developer-console.js');
  assert.match(source, /'grenade', 'mp43_bayonet', 'gold'/);
});

test('dog and electric damage causes select their own HUD portrait reactions', async () => {
  const damage = await read('../js/modules/player/player-damage-controller.js');
  assert.match(damage, /dog\|bite\|fang/);
  assert.match(damage, /electric\|tesla\|looper\|loper/);
  const dog = await read('../js/modules/enemies/attack-controllers/dog-attack-controller.js');
  assert.match(dog, /hurt\(1, 'dog-bite'\)/);
  const loper = await read('../js/modules/enemies/attack-controllers/looper-attack-controller.js');
  assert.match(loper, /hurt\(1, 'electric'\)/);
});

test('weapon, brass casing and metal impact render paths keep transient state in the shared effects collection', async () => {
  const action = await read('../js/modules/player/player-actions.js');
  const impact = await read('../js/modules/player/player-projectile-impact.js');
  const effects = await read('../js/modules/rendering/effects-renderer.js');
  const weapons = await read('../js/modules/weapons/weapon-sprite-atlas.js');
  assert.match(action,/kind: 'casing', weapon: weaponIndex/);
  assert.match(action,/casingTint:/);
  assert.match(impact,/kind:'metalImpactSparks'/);
  assert.match(effects,/fx\.kind==='metalImpactSparks'/);
  assert.match(weapons,/animation === 'reload'/);
});

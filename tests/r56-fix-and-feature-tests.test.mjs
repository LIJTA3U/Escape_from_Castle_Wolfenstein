import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createPlayerState, triggerPlayerPortraitReaction, PLAYER_PORTRAIT_REACTIONS } from '../js/modules/player/player-state.js';
import { drawRetroBlazkowiczFace } from '../js/modules/ui/wolfenstein-retro-hud.js';
import { createEnemyAISystem } from '../js/modules/enemies/enemy-ai.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { createDeveloperConsole } from '../js/modules/ui/developer-console.js';

const sourceText = path => readFile(new URL(path, import.meta.url), 'utf8');

test('R56 bootstrap resolves perception blocker only after the system graph is destructured', async () => {
  const source = await sourceText('../js/game.js');
  const destructuringEnd = source.indexOf('} = gameSystemGraph;');
  const blockerAssignment = source.indexOf('perceptionWorldBlocker = segmentBlockedByPerception;');
  assert.ok(destructuringEnd >= 0, 'game-system graph destructuring exists');
  assert.ok(blockerAssignment > destructuringEnd,
    'segmentBlockedByPerception must leave its TDZ before it is assigned to the perception blocker');
});

test('main-menu theme uses overture.mp3 and resolves to the supplied local MP3', async () => {
  const audioManager = await sourceText('../js/modules/audio/audio-manager.js');
  assert.match(audioManager, /assets\/audio\/overture\.mp3/);
  assert.doesNotMatch(audioManager, /Black_Sun_Citadel_Siege_Overture\.mp3/);
  const media = await stat(new URL('../assets/audio/overture.mp3', import.meta.url));
  assert.ok(media.size > 100_000, 'the referenced local MP3 exists and is not an empty placeholder');
});

test('Luger, MP40 and knife source sprites are restricted to Sprite mode while Canvas remains procedural', async () => {
  const base = '../assets/sprites/weapons/source/';
  for (const filename of ['luger.png', 'knife_1.png', 'mp40.png']) {
    const info = await stat(new URL(base + filename, import.meta.url));
    assert.ok(info.size > 2_000, `${filename} should be a real image`);
  }
  const canvasRenderer = await sourceText('../js/modules/weapons/weapon-renderer.js');
  const playerRenderer = await sourceText('../js/modules/player/player-renderer.js');
  const knifeRenderer = await sourceText('../js/modules/combat/knife-renderer.js');
  assert.match(canvasRenderer, /if \(!options\.spriteAtlas \|\| options\.pickup\)/,
    'the default Canvas renderer uses the procedural weapon model');
  assert.match(canvasRenderer, /if\(!options\.spriteAtlas\)/,
    'weapon images are selected only by the explicit Sprite atlas path');
  assert.doesNotMatch(canvasRenderer, /drawSuppliedCanvasWeapon|suppliedWeaponImages/);
  assert.match(playerRenderer, /playerRenderMode!==\'sprite\'/);
  assert.match(playerRenderer, /drawHeldWeapon\(x,y,0,\{spriteAtlas:true,facing,aimAngle(?:,rigOverride:motionRig,bodyFrameOrigin)?\}\)/);
  assert.match(knifeRenderer, /useSprite = false/);
  assert.match(knifeRenderer, /const sprite = useSprite \? getKnifeSprite\(\) : null/,
    'the knife PNG is opt-in and does not leak into Canvas rendering');
});

test('portrait reactions arbitrate priority and cycle through three deterministic variants', () => {
  const player = createPlayerState();
  assert.ok(PLAYER_PORTRAIT_REACTIONS.includes('nearMiss'));
  assert.ok(PLAYER_PORTRAIT_REACTIONS.includes('headshot'));
  assert.equal(triggerPlayerPortraitReaction(player, 'damage', .8), true);
  assert.equal(triggerPlayerPortraitReaction(player, 'fire', .2), false,
    'lower priority firing must not erase a fresh damage reaction');
  assert.equal(player.portraitReaction, 'damage');
  player.portraitReactionTimer = 0;
  assert.equal(triggerPlayerPortraitReaction(player, 'nearMiss', .52), true);
  const variants = [player.portraitReactionVariant];
  triggerPlayerPortraitReaction(player, 'nearMiss', .52); variants.push(player.portraitReactionVariant);
  triggerPlayerPortraitReaction(player, 'nearMiss', .52); variants.push(player.portraitReactionVariant);
  assert.deepEqual(variants, [2, 0, 1]);
});

test('portrait visual variants alter the pixel face while retaining the same reaction type', () => {
  const renderVariant = variant => {
    const fills = [];
    const target = {};
    const ctx = new Proxy(target, {
      get(object, property) {
        if (property === 'fillRect') return (...args) => fills.push([object.fillStyle, ...args]);
        if (property in object) return object[property];
        return () => {};
      },
      set(object, property, value) { object[property] = value; return true; }
    });
    const canvas = { width: 48, height: 48, getContext: () => ctx };
    assert.equal(drawRetroBlazkowiczFace(canvas, {
      health: 100, reaction: 'nearMiss', reactionVariant: variant, reactionProgress: .4
    }), true);
    return fills;
  };
  assert.notDeepEqual(renderVariant(0), renderVariant(1));
  assert.notDeepEqual(renderVariant(1), renderVariant(2));
});

test('confirmed visual detection creates a single spotted reaction for a contact window', () => {
  const player = createPlayerState({ x: 100, y: 590 });
  const enemy = { type: 0, x: 260, y: 590, w: 42, h: 70, floorY: 590,
    guardLookDir: -1, awarenessState: 'patrol', suspicionTime: 0, investigateTimer: 0 };
  const ai = createEnemyAISystem({ enemyTypes: [{ range: 760 }], hiddenBy: () => false });
  const options = { dt: .7, player,
    playerBox: { x: 100, y: 504, w: 42, h: 86 }, buildings: [], detectionRate: 1 };
  const first = ai.update(enemy, options);
  assert.equal(first.state, 'alert');
  assert.equal(player.portraitReaction, 'spotted');
  const serial = player.portraitReactionSerial;
  ai.update(enemy, { ...options, dt: .1 });
  assert.equal(player.portraitReactionSerial, serial,
    'a continuous visual contact does not restart the same HUD reaction every frame');
});

test('an incoming hostile projectile that narrowly misses triggers the near-miss portrait', () => {
  const player = createPlayerState({ x: 100, y: 590 });
  const projectile = { type: 'rifle', x: 60, y: 547, vx: 30, vy: 0, r: 3, floorY: 590, life: 1 };
  const game = { player, covers: [], obstacles: [], enemyBullets: [projectile], hazards: [],
    visualFx: [], damageCooldown: 0, shake: 0, flash: 0, notice: '' };
  const playerBox = { x: 100, y: 504, w: 42, h: 86 };
  const system = createEnemyProjectileSystem({
    game, getPlayerBox: () => playerBox, getPlayerFloor: () => 590,
    rectHit: () => false, advanceProjectile: bullet => { bullet.x += 30; },
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false, hurt: () => assert.fail('near miss must not damage the player'),
    addParticles: () => {}, tone: () => {}, applyBlast: () => {}
  });
  system.update(.016, playerBox);
  assert.equal(player.portraitReaction, 'nearMiss');
  assert.equal(projectile.playerNearMissed, true);
});

test('WolfGame adds runtime, weapon equip, portrait and projectile console commands', async () => {
  const player = createPlayerState();
  const weapons = [
    { name: 'Luger P08', ammo: 8, reloads: 3, mag: 8, maxReserve: 24 },
    { name: 'MP40', ammo: 30, reloads: 4, mag: 30, maxReserve: 120 }
  ];
  const game = { player, state: 'playing', mode: 'endless', weaponIndex: 0, unlocked: [true, false],
    weapons, enemies: [], buildings: [], covers: [], obstacles: [], pickups: [], bullets: [{}],
    enemyBullets: [{}, {}], visualFx: [], particles: [] };
  let hudUpdates = 0;
  const api = createDeveloperConsole({ windowRef: {}, game, weapons, enemyTypes: [{ name: 'Soldier' }],
    spawnEnemy: () => null, buildingPopulation: { spawnBuilding: () => null },
    documentRef: null, updateHud: () => { hudUpdates++; } });
  assert.ok(api);
  assert.equal(api.equipWeapon('mp40', { unlock: true }).index, 1);
  assert.equal(game.unlocked[1], true);
  assert.equal(api.triggerPortraitReaction('nearMiss', .6).reaction, 'nearMiss');
  const snapshot = api.getRuntimeSnapshot();
  assert.equal(snapshot.entities.enemyProjectiles, 2);
  assert.deepEqual(api.clearProjectiles(), { player: 1, enemy: 2 });
  assert.equal(api.getRuntimeSnapshot().entities.playerProjectiles, 0);
  assert.ok(api.list().portraitReactions.includes('headshot'));
  assert.ok(hudUpdates >= 2);
  assert.match((await sourceText('../js/modules/ui/developer-console.js')), /WolfGame\.getRuntimeSnapshot/);
});

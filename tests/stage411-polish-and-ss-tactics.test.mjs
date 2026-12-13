import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { enemyTypes } from '../js/modules/core/game-config.js';
import { buildHudSnapshot } from '../js/modules/ui/hud-system.js';
import { createEnemyUpdateSystem } from '../js/modules/enemies/enemy-update-system.js';
import { assignSSSquadRoles, getSSFlankTargetX } from '../js/modules/enemies/ss-squad-system.js';
import { createEnemyProjectileSystem } from '../js/modules/enemies/enemy-projectile-system.js';
import { advanceEnemyProjectile } from '../js/modules/combat/projectile-system.js';
import { createWorldRendererSystems } from '../js/modules/world/world-renderer-systems.js';
import { createEnemyRenderer } from '../js/modules/enemies/rendering/enemy-renderer.js';
import { createBuildingRenderer, getInteriorDecorBounds } from '../js/modules/world/building-renderer.js';

const GROUND = 590;

function canvasSpy() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(_target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') {
        return (...args) => {
          calls.push([String(key), ...args]);
          return { addColorStop: (...stop) => calls.push(['addColorStop', ...stop]) };
        };
      }
      if (key === 'measureText') return text => ({ width: String(text).length * 5 });
      return (...args) => calls.push([String(key), ...args]);
    },
    set(_target, key, value) { calls.push(['set', String(key), value]); return true; }
  });
  return { ctx, calls };
}

function makeGame(player, enemies = [], covers = []) {
  return {
    player, enemies, buildings: [], covers, obstacles: [...covers], enemyBullets: [], visualFx: [],
    bullets: [], pickups: [], hazards: [], particles: [], muzzleFlashes: [], drops: [], unlocked: [], weapons: [],
    weaponIndex: 0, gameClock: 0, distance: 0, score: 0, worldSpeed: 0, worldOffset: 0,
    runCharge: 0, spawnTimer: 0, coverTimer: 0, healthNext: 0, flash: 0, shake: 0,
    meleeCooldown: 0, damageCooldown: 0, notice: '', state: 'playing'
  };
}

test('Panzerfaust HUD shows the live rocket count with correct Russian plural forms', () => {
  const player = { hp: 5, maxHp: 5, armor: 0, grenades: 0, sprintEnergy: 1 };
  for (const weaponIndex of [4, 2]) {
    const snapshot = buildHudSnapshot({ player, weaponIndex, weapon: {
      name: 'PANZERFAUST', kind: 'rocket', ammo: 0, mag: 2, maxAmmo: 4, reloads: 0
    } });
    assert.equal(snapshot.ammo, 'НЕТ РАКЕТ');
    assert.doesNotMatch(snapshot.ammo, /0\s*\/\s*2/);
  }
  const loaded = buildHudSnapshot({ player, weaponIndex: 4, weapon: {
    name: 'PANZERFAUST', kind: 'rocket', ammo: 1, mag: 2, maxAmmo: 4, reloads: 0
  } });
  assert.equal(loaded.ammo, '1 РАКЕТА');
  const two = buildHudSnapshot({ player, weaponIndex: 4, weapon: { name: 'PANZERFAUST', kind: 'rocket', ammo: 2, mag: 2, maxAmmo: 4 } });
  const four = buildHudSnapshot({ player, weaponIndex: 4, weapon: { name: 'PANZERFAUST', kind: 'rocket', ammo: 4, mag: 2, maxAmmo: 4 } });
  assert.equal(two.ammo, '2 РАКЕТЫ');
  assert.equal(four.ammo, '4 РАКЕТЫ');
});

test('SS commander starts a full eight-second anti-cover grenade warning after spotting the player', () => {
  let hidden = false;
  const player = { x: 350, y: GROUND, w: 42, h: 82, crouch: false, floorIndex: 0, invuln: 0 };
  const cover = { x: 330, w: 110, h: 62, high: true, blocksSight: true };
  const ss = { type: 8, x: 480, y: GROUND, floorY: GROUND, w: 62, h: 110,
    hp: 6, stun: 0, hit: 0, fireCooldown: 1, floorIndex: 0, dead: false };
  const game = makeGame(player, [ss], [cover]);
  const aiSystem = {
    update(enemy) { return { dx: enemy.x + enemy.w * .5 - (player.x + player.w * .5), sameLevel: true, hidden, visible: !hidden }; },
    updateBuildingNavigation() {}
  };
  const attackRuntime = Object.fromEntries([
    'updateDog', 'updateHunter', 'updateSniffer', 'updateLooper', 'updateUberMutant', 'updateRanged', 'updateSSKnife'
  ].map(name => [name, () => {}]));
  const updateSystem = createEnemyUpdateSystem({
    game, enemyTypes, aiSystem, attackRuntime, ground: GROUND,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    hiddenBy: () => hidden, hurt: () => {}, addParticles: () => {}, sfxGeist: () => {}, tone: () => {},
    resolveActorCoverCollision: () => {}, rectHit: () => false
  });

  updateSystem.update({ dt: .016 }); // The SS sees the player before he ducks behind cover.
  assert.equal(ss.ssSawPlayer, true);
  player.crouch = true;
  hidden = true;
  updateSystem.update({ dt: .016 });
  assert.equal(ss.ssCoverGrenadeState, 'windup');
  assert.equal(ss.ssCoverGrenadeTimer, 8, 'the warning must start at a full eight seconds');
  updateSystem.update({ dt: 7.999 });
  assert.ok(ss.ssCoverGrenadeTimer > 0 && ss.ssCoverGrenadeTimer < .002);
  assert.equal(game.enemyBullets.length, 0, 'the throw must not start before the full warning elapses');
  updateSystem.update({ dt: .0011 });
  assert.equal(game.enemyBullets.length, 1);
  assert.equal(game.enemyBullets[0].type, 'ssATGrenade');
  assert.equal(game.enemyBullets[0].targetCover, cover);
});


test('SS squad coordination assigns suppressor and flanker roles and moves the flanker around cover', () => {
  const player = { x: 100, y: GROUND, w: 42, h: 82, crouch: true, floorIndex: 0, invuln: 0 };
  const cover = { x: 80, w: 100, h: 62, high: true, blocksSight: true };
  const commander = { type: 8, x: 250, y: GROUND, floorY: GROUND, w: 62, h: 110,
    hp: 6, stun: 0, hit: 0, fireCooldown: 1, floorIndex: 0, dead: false };
  const flanker = { type: 8, x: 480, y: GROUND, floorY: GROUND, w: 62, h: 110,
    hp: 6, stun: 0, hit: 0, fireCooldown: 1, floorIndex: 0, dead: false };
  const squad = [commander, flanker];
  const roles = assignSSSquadRoles(squad);
  assert.equal(roles.get(commander).role, 'commander-suppressor');
  assert.equal(roles.get(flanker).role, 'flanker');
  assert.equal(getSSFlankTargetX(flanker, player, cover), 235);

  const game = makeGame(player, squad, [cover]);
  const aiSystem = {
    update(enemy) { return { dx: enemy.x + enemy.w * .5 - (player.x + player.w * .5), sameLevel: true, hidden: false, visible: true }; },
    updateBuildingNavigation() {}
  };
  const attackRuntime = Object.fromEntries([
    'updateDog', 'updateHunter', 'updateSniffer', 'updateLooper', 'updateUberMutant', 'updateRanged', 'updateSSKnife'
  ].map(name => [name, () => {}]));
  const updateSystem = createEnemyUpdateSystem({
    game, enemyTypes, aiSystem, attackRuntime, ground: GROUND,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    hiddenBy: () => false, hurt: () => {}, addParticles: () => {}, sfxGeist: () => {}, tone: () => {},
    resolveActorCoverCollision: () => {}, rectHit: () => false
  });
  const initialFlankerX = flanker.x;
  updateSystem.update({ dt: .1 });
  assert.equal(commander.ssSuppressing, true, 'the first soldier lays down faster suppressing fire');
  assert.ok(flanker.x < initialFlankerX, 'the second soldier advances toward the near side of cover');
  assert.equal(flanker.ssRole, 'flanker');
  assert.equal(commander.ssCoverGrenadeTimer, 8, 'the commander also warns before attacking the cover');
});

test('SS anti-tank grenade destroys the targeted cover and damages Blazkowicz in its blast radius', () => {
  const player = { x: 350, y: GROUND, w: 42, h: 82, crouch: true, invuln: 0 };
  const cover = { x: 330, w: 110, h: 62, high: true };
  const grenade = { type: 'ssATGrenade', x: 480, y: GROUND - 78, vx: -3, vy: 0,
    gravity: .19, r: 10, life: .75, fuse: .5, targetX: 385, targetY: GROUND - 32,
    targetCover: cover, floorY: GROUND, launched: true };
  const game = makeGame(player, [], [cover]);
  game.enemyBullets.push(grenade);
  let damageCount = 0;
  const system = createEnemyProjectileSystem({
    game, ground: GROUND, getPlayerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getPlayerFloor: () => GROUND, rectHit: () => false, advanceProjectile: advanceEnemyProjectile,
    segmentBlockedByWorld: () => false, segmentBlockedByCover: () => false,
    segmentBlockedByClosedDoor: () => false, hurt: () => { damageCount += 1; },
    addParticles: () => {}, tone: () => {}, applyBlast: () => {}, visualRandom: () => 0,
    onExplosion: () => {}
  });
  system.update(.51);
  assert.equal(game.covers.includes(cover), false);
  assert.equal(game.obstacles.includes(cover), false);
  assert.equal(damageCount, 1);
  assert.ok(game.visualFx.some(effect => effect.kind === 'coverDebris'));
});

test('Sniffer renderer draws the hunched, long-armed model and four moving shadow lobes', () => {
  const { ctx, calls } = canvasSpy();
  const game = makeGame({ x: 0, y: GROUND, w: 42, h: 80 }, []);
  const enemyRenderer = createEnemyRenderer({ ctx, game, enemyTypes });
  enemyRenderer.drawSoldier({ type: 13, x: 100, y: GROUND, w: 98, h: 136, sniffPhase: 1.4,
    sniffFacing: -1, snifferState: 'windup', sniffWindup: .2, sniffVariant: 'lungeClaw', stun: 0, hit: 0 });
  assert.ok(calls.filter(([name]) => name === 'ellipse').length >= 8, 'large shoulder/hand/foot anatomy should render');
  assert.ok(calls.filter(([name]) => name === 'createLinearGradient').length >= 3, 'flesh and mask need layered shading');
  const world = createWorldRendererSystems({ ctx, game, width: 1280, height: 720, ground: GROUND });
  world.drawSnifferShadow(100, GROUND, 98, 0, 1.4, 'charge', .54);
  assert.equal(calls.filter(([name]) => name === 'createRadialGradient').length, 4,
    'dynamic shadow should have separate torso, hands and feet lobes');
});

test('Interior decoration has a roof clearance margin and portrait transform is restored', () => {
  const building = { x: 40, w: 720, top: 37, floorYs: [GROUND, GROUND - 193, GROUND - 386] };
  for (let floor = 0; floor < 3; floor++) {
    const bounds = getInteriorDecorBounds(building, floor, GROUND);
    assert.equal(bounds.safeTop - bounds.ceilingY, 48);
    assert.ok(bounds.safeBottom < bounds.floorY);
    assert.ok(bounds.height > 0);
    assert.ok(bounds.decorScaleY > 0 && bounds.decorScaleY <= 1);
  }
  const topFloorBounds = getInteriorDecorBounds(building, 2, GROUND);
  assert.ok(topFloorBounds.decorScaleY < 1, 'tall top-floor props are scaled into the ceiling-safe room volume');
  assert.ok(topFloorBounds.decorBaseY < topFloorBounds.floorY, 'props stay above the floor slab');
  const reliquaryY = Math.max(topFloorBounds.floorY - 78, topFloorBounds.safeTop + 36);
  const reliquaryTop = topFloorBounds.decorBaseY + (reliquaryY - 25 - topFloorBounds.floorY) * topFloorBounds.decorScaleY;
  const reliquaryBottom = topFloorBounds.decorBaseY + (reliquaryY + 74 - topFloorBounds.floorY) * topFloorBounds.decorScaleY;
  assert.ok(reliquaryTop >= topFloorBounds.safeTop, 'Black Sun relic stays below the roof clearance');
  assert.ok(reliquaryBottom <= topFloorBounds.safeBottom, 'Black Sun relic stays above the floor clearance');
  const { ctx, calls } = canvasSpy();
  const game = makeGame({ x: 0, y: GROUND, w: 42, h: 80 });
  const renderer = createBuildingRenderer({ ctx, game, width: 1280, height: 720, ground: GROUND });
  renderer.drawBuildingDecor({ ...building, interiorLayout: {
    decor: [{ kind: 'strasser_portrait', index: 0, floor: 2, center: 240 }]
  }, decor: [] });
  const scale = calls.find(call => call[0] === 'scale' && Math.abs(call[1] - .58) < .0001);
  assert.ok(scale, 'Strasse plaque should use the reduced scale');
  assert.ok(calls.some(([name]) => name === 'clip'), 'all decor is clipped below the safe ceiling line');
  assert.equal(calls.filter(([name]) => name === 'save').length, calls.filter(([name]) => name === 'restore').length,
    'portrait local transform must not leak into the next decor item');
});

test('Shield soldier pelvis and upper-thigh drawings overlap the leg tops', () => {
  const { ctx, calls } = canvasSpy();
  const game = makeGame({ x: 0, y: GROUND, w: 42, h: 80 });
  const renderer = createEnemyRenderer({ ctx, game, enemyTypes });
  renderer.drawSoldier({ type: 12, x: 100, y: GROUND, w: 82, h: 126, shieldVisualScale: .8,
    shieldFacingVisual: -1, lookDir: -1, runPhase: .4, walkBlend: .5, stun: 0, hit: 0 });
  const moveCalls = calls.filter(([name]) => name === 'moveTo').map(call => call.slice(1));
  assert.ok(moveCalls.some(([x, y]) => x === 115 && y === GROUND - 61), 'pelvis plate spans over the upper legs');
  assert.ok(moveCalls.some(([x, y]) => x === 118 && y === GROUND - 48), 'thigh plates bridge the waist and legs');
});


test('document branding and start menu use the exact product name and current field briefing', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const menu = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(html, /<title>Escape from Castle Wolfenstein<\/title>/);
  assert.match(html, /aria-label="Escape from Castle Wolfenstein"/);
  assert.match(html, /FIELD BUILD 4\.58\.0/);
  assert.match(html, /pcMenuFeatures/);
  assert.match(html, /ГЛАВА I \/ СЮЖЕТНАЯ КАМПАНИЯ/);
  assert.match(html, /выбрался из казематов/);
  assert.doesNotMatch(html, /остановил ритуал Генриха I/);
  assert.match(html, /B/);
  assert.match(menu, /pcMenuLogo/);
  assert.match(menu, /escape-from-castle-wolfenstein-logo\.svg/);
  assert.match(menu, /8-секундную подготовку/);
  assert.match(css, /\.pcMenuFeatures/);
});

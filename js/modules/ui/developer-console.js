import { getBuildingFloorY } from '../world/building-geometry.js';
import { findPickupPlacement } from '../world/pickup-placement.js';
import { createExteriorWindowObjects } from '../world/exterior-window-system.js';

const DEBUG_ENEMY_NAMES = Object.freeze({
  wehrmacht: 0, infantry: 0, assault: 1, scout: 2, grenadier: 3, hunter: 4,
  turret: 5, lightturret: 5, heavyturret: 6, robot: 5, heavyrobot: 6,
  dog: 7, ss: 8, looper: 9, geist: 10, uber: 11, ubermutant: 11,
  shield: 12, shieldbearer: 12, shieldedwehrmacht: 12, schwerer: 12,
  sniffer: 13, sniff: 13, blutschleicher: 13, gemein: 13, nuchach: 13, 'нюхач': 13
});

const DEBUG_WEAPON_NAMES = Object.freeze({
  pistol: 0, luger: 0, mp40: 1, machinegun: 1, shotgun: 2,
  rifle: 3, panzerfaust: 4, rail: 5, railcannon: 5, tesla: 6
});

const DEBUG_BUILDING_NAMES = Object.freeze({
  barracks: 0, factory: 1, industrial: 1, industrial_block: 1,
  checkpoint: 2, fieldpost: 2, field_post: 2, chapel: 3, gothic: 3,
  gothic_chapel: 3, crypt: 4, command: 4, command_crypt: 4,
  radio_bunker: 5, radiobunker: 5, iron_foundry: 7, foundry: 7,
  tesla_lab: 8, teslalab: 8, iron_bastion: 9, ironbastion: 9, bastion: 9, black_sun_keep: 6,
  gothic_keep: 6, castlevania_keep: 6, castlevania: 6
});

const PICKUP_KINDS = new Set([
  'health', 'ammo', 'ammo_belt', 'armor', 'grenade', 'gold',
  'gold_idol', 'gold_watch', 'gold_reliquary', 'gold_crown',
  'gold_black_sun', 'secret_documents'
]);

/** Install the optional developer console outside the core game bootstrap module. */
export function createDeveloperConsole({
  windowRef = globalThis.window,
  game,
  width = 1280,
  ground = 590,
  enemyTypes = [],
  weapons = [],
  spawnEnemy,
  spawnObstacle,
  spawnCover,
  buildingPopulation,
  runSeedManager,
  resetRandomStreams = () => {},
  gameplayRandomSystem,
  getActiveSeed = () => null,
  startGame = () => {},
  recordSystem,
  noDamageKillStreak,
  progressionSystem,
  performanceProfiler,
  eventJournal,
  documentRef = globalThis.document,
  getObjectChecks = () => 0,
  showIntro = () => false,
  storyDebug = null
} = {}) {
  if (!windowRef || !game || typeof spawnEnemy !== 'function' || !buildingPopulation) return null;
  const api = windowRef.WolfGame || (windowRef.WolfGame = {});
  api.showIntro = () => showIntro();
  if (storyDebug) api.storyDebug = storyDebug;

  api.spawnEnemy = function (kind = 'wehrmacht', xOffset = 90, options = {}) {
    options ||= {};
    const key = String(kind).toLowerCase().replace(/[ _-]/g, '');
    const type = typeof kind === 'number' ? kind : (DEBUG_ENEMY_NAMES[key] ?? -1);
    if (!Number.isInteger(type) || type < 0 || type >= enemyTypes.length) throw new Error('Unknown enemy type: ' + kind);
    if (typeof xOffset === 'object' && xOffset !== null) {
      options = xOffset;
      xOffset = Number.isFinite(options.xOffset) ? options.xOffset : 90;
    }
    if (!Number.isFinite(xOffset)) throw new TypeError('enemy spawn offset must be finite');
    const enemy = spawnEnemy(xOffset, type, options);
    if (enemy) eventJournal?.record('spawn', { seed: getActiveSeed(), type, x: enemy.x, y: enemy.y, debug: true });
    if (enemy && options.alerted !== false) {
      enemy.alerted = true;
      enemy.facingPlayer = true;
      if (type === 12) enemy.lookDir = -1;
      if (type === 7) {
        enemy.dogAlerted = true;
        enemy.dogState = 'approach';
        enemy.dogLastSeenX = game.player.x + game.player.w * 0.5;
        enemy.dogSearchTimer = 5.5;
      }
    }
    return enemy;
  };

  api.spawnEnemyGroup = function (kind = 'wehrmacht', count = 4, spacing = 86, options = {}) {
    if (count && typeof count === 'object') {
      options = count;
      count = Number.isInteger(options.count) ? options.count : 4;
      spacing = Number.isFinite(options.spacing) ? options.spacing : 86;
    }
    options ||= {};
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      throw new RangeError('enemy group count must be an integer from 1 to 20');
    }
    if (!Number.isFinite(spacing) || spacing < 32 || spacing > 320) {
      throw new RangeError('enemy group spacing must be between 32 and 320');
    }
    const startOffset = Number.isFinite(options.xOffset) ? options.xOffset : 90;
    const spawned = [];
    for (let index = 0; index < count; index += 1) {
      const enemy = api.spawnEnemy(kind, startOffset + index * spacing, options);
      if (enemy) spawned.push(enemy);
    }
    if (!spawned.length) throw new Error('Enemy group could not be placed');
    return spawned;
  };
  api.spawnWave = api.spawnEnemyGroup;

  api.spawnWeapon = function (kind = 'shotgun', xOffset = 95) {
    if (!Number.isFinite(xOffset)) throw new TypeError('weapon spawn offset must be finite');
    const key = String(kind).toLowerCase().replace(/[ _-]/g, '');
    const index = typeof kind === 'number' ? kind
      : (DEBUG_WEAPON_NAMES[key] ?? weapons.findIndex(weapon => weapon.name.toLowerCase().replace(/[ _-]/g, '').includes(key)));
    if (!Number.isInteger(index) || index < 0 || index >= weapons.length) throw new Error('Unknown weapon: ' + kind);
    const item = { x: width + xOffset, y: ground - 75, w: 30, h: 30, kind: 'weapon', weapon: index, bob: 0 };
    const placed = findPickupPlacement(item, { obstacles: game.obstacles, covers: game.covers, ground });
    if (!placed) throw new Error('Pickup placement is blocked');
    game.pickups.push(placed);
    return placed;
  };

  api.spawnPickup = function (kind = 'health', xOffset = 90, options = {}) {
    options ||= {};
    if (!Number.isFinite(xOffset)) throw new TypeError('pickup spawn offset must be finite');
    if (!PICKUP_KINDS.has(String(kind))) throw new Error('Unknown pickup: ' + kind);
    let item;
    if (kind === 'secret_documents') {
      const building = game.buildings.find(candidate => candidate.id === options.buildingId);
      if (!building) throw new Error('Secret documents require an existing multi-storey buildingId');
      const topFloor = building.floorYs.length - 1;
      if (topFloor <= 0) throw new Error('Secret documents only spawn in multi-storey buildings');
      const floor = options.floor ?? topFloor;
      if (floor !== topFloor) throw new Error('Secret documents are restricted to the top floor');
      const room = building.rooms.find(candidate => candidate.floor === topFloor);
      if (!room) throw new Error('The building has no top-floor room for documents');
      const localX = Number.isFinite(options.localX) ? options.localX
        : (xOffset !== 90 ? xOffset : (room.x0 + room.x1) * 0.5);
      if (localX < room.x0 + 18 || localX > room.x1 - 18) {
        throw new RangeError('Secret documents must be placed inside a top-floor room');
      }
      const floorY = building.floorYs[topFloor];
      item = {
        x: building.x + localX - 15,
        y: floorY - (Number.isFinite(options.height) ? options.height : 48),
        w: 30, h: 30, kind,
        value: Number.isFinite(options.value) ? options.value : 6000,
        bob: 0, buildingId: building.id, floorIndex: topFloor
      };
      const placed = findPickupPlacement(item, {
        obstacles: game.obstacles, covers: game.covers, ground,
        searchRadius: 0
      });
      if (!placed || placed.x < building.x + room.x0 || placed.x + placed.w > building.x + room.x1) {
        throw new Error('Secret-document placement is blocked inside the top-floor room');
      }
      game.pickups.push(placed);
      return placed;
    }

    const floor = getBuildingFloorY(ground, Math.max(0, Math.min(2, Math.floor(Number(options.floor) || 0))));
    item = {
      x: width + xOffset,
      y: floor - (Number.isFinite(options.height) ? options.height : 64),
      w: 30, h: 30, kind, value: options.value, bob: 0
    };
    const placed = findPickupPlacement(item, { obstacles: game.obstacles, covers: game.covers, ground });
    if (!placed) throw new Error('Pickup placement is blocked');
    game.pickups.push(placed);
    return placed;
  };

  api.spawnSecretDocuments = function (buildingId, localX) {
    return api.spawnPickup('secret_documents', 90, { buildingId, localX });
  };

  api.spawnObstacle = function (kind = 'clockwork_lift', xOffset = 90) {
    const allowed = ['clockwork_lift', 'fortress_lift', 'vertical_platform', 'bonus_platform',
      'gothic_step', 'sandbag', 'shell_crater', 'gothic_column', 'reliquary_arch'];
    if (!allowed.includes(String(kind))) throw new Error('Unknown obstacle type: ' + kind);
    if (!Number.isFinite(xOffset)) throw new TypeError('obstacle offset must be finite');
    const before = game.covers.length;
    if (!spawnObstacle(xOffset, String(kind))) throw new Error('Obstacle placement is blocked');
    if (game.covers.length > before) return game.covers.at(-1);
    return game.obstacles.at(-1) || null;
  };

  api.spawnCover = function (offset = 90, kind = null) {
    if (typeof offset === 'string') {
      const requestedKind = offset;
      offset = Number.isFinite(kind) ? kind : 90;
      kind = requestedKind;
    }
    if (!Number.isFinite(offset)) throw new TypeError('cover offset must be finite');
    const before = game.covers.length;
    if (!spawnCover(offset, kind)) throw new Error('Cover placement is blocked');
    return game.covers.length > before ? game.covers.at(-1) : null;
  };

  api.spawnBuilding = function (kind = null, xOffset = 220) {
    const key = String(kind ?? '').toLowerCase().replace(/[ -]/g, '_');
    const type = kind == null ? null : (typeof kind === 'number' ? kind : (DEBUG_BUILDING_NAMES[key] ?? -1));
    if (type !== null && (!Number.isInteger(type) || type < 0 || type > 9)) throw new Error('Unknown building type: ' + kind);
    return buildingPopulation.spawnBuilding(type, xOffset);
  };
  api.spawnRadioBunker = function (xOffset = 220) {
    return api.spawnBuilding('radio_bunker', xOffset);
  };

  api.spawnEnemyOnFloor = function (kind = 'wehrmacht', buildingId, floor = 0, localX = null) {
    if (!Number.isInteger(buildingId)) throw new TypeError('buildingId must be an integer from WolfGame.spawnBuilding');
    const building = game.buildings.find(item => item.id === buildingId);
    if (!building) throw new Error('Building not found: ' + buildingId);
    if (!Number.isInteger(floor) || floor < 0 || floor >= building.floorYs.length) {
      throw new RangeError(`floor must be between 0 and ${Math.max(0, building.floorYs.length - 1)}`);
    }
    const room = (building.rooms || []).find(item => item.floor === floor);
    if (!room) throw new Error('The requested floor has no valid room');
    const x = Number.isFinite(localX) ? localX : (room.x0 + room.x1) * .5;
    if (x < room.x0 + 48 || x > room.x1 - 48) throw new RangeError('localX must stay inside the selected room');
    const enemy = api.spawnEnemy(kind, { buildingId, floorY: building.floorYs[floor], floorIndex: floor,
      x: building.x + x, xOffset: 90, alerted: true });
    if (!enemy) throw new Error('Enemy placement is blocked on the requested floor');
    return enemy;
  };

  api.setPlayerVitals = function ({ hp, armor } = {}) {
    if (!game.player || !Number.isFinite(game.player.hp) || !Number.isFinite(game.player.armor)) {
      throw new Error('Player vitals are unavailable');
    }
    if (hp !== undefined) {
      if (!Number.isFinite(hp) || hp < 0 || hp > game.player.maxHp) throw new RangeError(`hp must be between 0 and ${game.player.maxHp}`);
      game.player.hp = hp;
    }
    if (armor !== undefined) {
      if (!Number.isFinite(armor) || armor < 0 || armor > game.player.maxArmor) throw new RangeError(`armor must be between 0 and ${game.player.maxArmor}`);
      game.player.armor = armor;
    }
    return { hp: game.player.hp, armor: game.player.armor };
  };

  api.setWeaponAmmo = function (kind, { ammo, reloads } = {}) {
    const key = String(kind ?? '').toLowerCase().replace(/[ _-]/g, '');
    const index = typeof kind === 'number' ? kind
      : (DEBUG_WEAPON_NAMES[key] ?? weapons.findIndex(weapon => weapon.name.toLowerCase().replace(/[ _-]/g, '').includes(key)));
    if (!Number.isInteger(index) || index < 0 || index >= weapons.length) throw new Error('Unknown weapon: ' + kind);
    const weapon = weapons[index];
    const maxAmmo = Number.isFinite(weapon.mag) ? weapon.mag : Number.MAX_SAFE_INTEGER;
    const maxReloads = Number.isFinite(weapon.maxReserve) ? weapon.maxReserve : Number.MAX_SAFE_INTEGER;
    if (ammo !== undefined) {
      if (!Number.isInteger(ammo) || ammo < 0 || ammo > maxAmmo) throw new RangeError(`ammo must be an integer from 0 to ${maxAmmo}`);
      weapon.ammo = ammo;
    }
    if (reloads !== undefined) {
      if (!Number.isInteger(reloads) || reloads < 0 || reloads > maxReloads) throw new RangeError(`reloads must be an integer from 0 to ${maxReloads}`);
      weapon.reloads = reloads;
    }
    return { name: weapon.name, ammo: weapon.ammo, reloads: weapon.reloads };
  };

  api.spawnWindow = function (buildingId, floor = 0, index = 0) {
    if (!Number.isInteger(buildingId)) throw new TypeError('buildingId must be an integer; use the id returned by spawnBuilding');
    if (!Number.isInteger(floor) || floor < 0) throw new RangeError('floor must be a zero-based non-negative integer');
    if (!Number.isInteger(index) || index < 0 || index > 1) throw new RangeError('window index must be 0 (left wall) or 1 (right wall)');
    const building = game.buildings.find(item => item.id === buildingId);
    if (!building) throw new Error('Building not found: ' + buildingId);
    const candidate = createExteriorWindowObjects(building).find(item => item.floorIndex === floor && item.anchorIndex === index);
    if (!candidate) throw new Error('No exterior wall-window anchor for this floor/index; inspect WolfGame.list().exteriorWindows');
    const existingIndex = game.obstacles.findIndex(item => item.id === candidate.id);
    if (existingIndex >= 0 && !game.obstacles[existingIndex].dead) return game.obstacles[existingIndex];
    if (existingIndex >= 0) game.obstacles.splice(existingIndex, 1);
    game.obstacles.push(candidate);
    return candidate;
  };

  api.setSeed = function (seed) {
    const activeSeed = runSeedManager.pin(seed);
    resetRandomStreams(activeSeed);
    startGame();
    return activeSeed;
  };
  api.getSeed = () => getActiveSeed();
  api.getRecords = () => recordSystem.getRecords();
  api.getBestRecord = () => recordSystem.getBest();
  api.getKillStreak = () => noDamageKillStreak.getState();
  api.clearRecords = () => recordSystem.clear();
  api.getAchievements = () => progressionSystem.getAchievements();
  api.getProgress = () => progressionSystem.getProgress();
  api.clearProgression = () => progressionSystem.clear();
  api.getRandomState = () => gameplayRandomSystem.getState();
  let devHud = null;
  let devHudVisible = false;
  api.setPerformanceProfiling = enabled => performanceProfiler.setEnabled(enabled);
  api.setSlowFrameThreshold = value => performanceProfiler.setSlowThreshold(value);
  api.setDevHud = enabled => {
    devHudVisible = !!enabled;
    if (devHudVisible && documentRef && !devHud) {
      devHud = documentRef.createElement('pre');
      devHud.id = 'wolfgame-dev-hud';
      Object.assign(devHud.style, { position:'fixed', left:'10px', top:'10px', zIndex:'99999', margin:'0', padding:'9px 11px', background:'rgba(3,10,14,.88)', color:'#9ef0bd', border:'1px solid #4a8068', font:'12px/1.45 monospace', pointerEvents:'none', whiteSpace:'pre-wrap', display:'none' });
      (documentRef.body || documentRef.documentElement).appendChild(devHud);
    }
    if (devHud) devHud.style.display = devHudVisible ? 'block' : 'none';
    return devHudVisible;
  };
  api.updateDevHud = () => {
    if (!devHudVisible || !devHud) return;
    const stats = api.getPerformanceStats();
    const metrics = stats.metrics || {};
    const fmt = name => { const m = metrics[name]; return m ? `${m.lastMs.toFixed(2)} ms / p95 ${m.p95Ms.toFixed(2)}` : '—'; };
    devHud.textContent = `WOLFGAME DEV | seed ${getActiveSeed()}\nSIM ${fmt('loop.update')} | RENDER ${fmt('loop.render')}\nEnemies ${stats.entityCounts.enemies} | shots ${stats.entityCounts.playerProjectiles + stats.entityCounts.enemyProjectiles}\nFX ${stats.entityCounts.effects} | particles ${stats.entityCounts.particles}\nSlow frames ${performanceProfiler.getSlowFrames().length} | object checks ${stats.entityCounts.objectChecks}`;
  };
  api.recordEvent = (type, data) => eventJournal?.record(type, { seed: getActiveSeed(), ...data });
  api.getEventJournal = options => eventJournal?.getEvents(options) || [];
  api.clearEventJournal = () => eventJournal?.clear();
  api.getPerformanceStats = () => ({
    ...performanceProfiler.getStats(),
    slowFrames: performanceProfiler.getSlowFrames(),
    entityCounts: {
      enemies: game.enemies.length, playerProjectiles: game.bullets.length,
      enemyProjectiles: game.enemyBullets.length, particles: game.particles.length,
      effects: game.visualFx.length, objectChecks: getObjectChecks()
    }
  });
  api.list = () => ({
    enemies: enemyTypes.map((enemy, index) => ({ id: index, name: enemy.name || enemy.kind })),
    weapons: weapons.map((weapon, index) => ({ id: index, name: weapon.name })),
    buildings: ['barracks', 'factory', 'checkpoint', 'gothic_chapel', 'command_crypt',
      'radio_bunker', 'black_sun_keep', 'iron_foundry', 'tesla_lab'],
    activeBuildings: game.buildings.map(building => ({
      id: building.id, type: building.archetype, floors: building.floorYs.length, x: Math.round(building.x)
    })),
    covers: game.covers.map(item => ({ x: Math.round(item.x), w: item.w, h: item.h, kind: item.kind || item.type || 'cover' })),
    obstacles: ['clockwork_lift', 'fortress_lift', 'vertical_platform', 'bonus_platform',
      'gothic_step', 'sandbag', 'shell_crater', 'gothic_column', 'reliquary_arch', 'exterior_window'],
    exteriorWindows: game.obstacles.filter(item => item.type === 'exterior_window').map(item => ({
      buildingId: item.buildingId, floor: item.floorIndex, index: item.anchorIndex,
      side: item.wallSide, hp: item.hp, maxHp: item.maxHp, dead: item.dead
    })),
    pickups: [...PICKUP_KINDS],
    interiorDecor: ['gothic_organ', 'strasser_portrait', 'ornate_mirror', 'stained_glass',
      'stone_column', 'gothic_arch', 'wall_torch', 'chandelier', 'tapestry', 'black_sun_reliquary', 'field_radio']
  });
  api.help = () => ({
    spawnCover: "WolfGame.spawnCover(90) | WolfGame.spawnCover('armoured_emplacement', 90) | WolfGame.spawnCover(90, 'bunker') | WolfGame.spawnObstacle('gothic_column', 120) | WolfGame.spawnObstacle('reliquary_arch', 180)",
    spawnWindow: "const b = WolfGame.spawnBuilding('factory', 220); WolfGame.spawnWindow(b.id, 0, 0) // left wall; index 1 = right wall",
    spawnEnemy: "WolfGame.spawnEnemy('grenadier'|'dog'|'sniffer'|'нюхач'|'lightturret'|'heavyturret', 90) | WolfGame.spawnEnemyGroup('ss', 4, 86) | WolfGame.spawnWave('wehrmacht', 6, 72)",
    spawnWeapon: "WolfGame.spawnWeapon('tesla', 95)",
    spawnPickup: "WolfGame.spawnPickup('ammo_belt', 90) | WolfGame.spawnPickup('gold_black_sun', 90, {floor:2, value:1320}) | WolfGame.spawnPickup('gold_crown', 90, {floor:2, value:980})",
    spawnSecretDocuments: "const b = WolfGame.spawnBuilding('black_sun_keep', 220); WolfGame.spawnSecretDocuments(b.id) // top-floor room only",
    spawnBuilding: "WolfGame.spawnBuilding('black_sun_keep'|'castlevania_keep', 220) | WolfGame.spawnBuilding('radio_bunker'|'iron_foundry'|'tesla_lab'|'gothic_chapel'|'command_crypt'|'iron_bastion', 220) | WolfGame.spawnRadioBunker(220)",
    spawnEnemyOnFloor: "const b = WolfGame.spawnBuilding('black_sun_keep', 220); WolfGame.spawnEnemyOnFloor('sniffer', b.id, 2)",
    playerVitals: "WolfGame.setPlayerVitals({hp:5, armor:100})",
    weaponAmmo: "WolfGame.setWeaponAmmo('mp40', {ammo:30, reloads:3})",
    spawnObstacle: "WolfGame.spawnObstacle('gothic_step', 90) | WolfGame.spawnObstacle('clockwork_lift'|'fortress_lift'|'vertical_platform'|'bonus_platform'|'sandbag'|'shell_crater'|'gothic_column'|'reliquary_arch', 90)",
    floors: "WolfGame.spawnPickup('health', 90, {floor:0|1|2})",
    seed: "WolfGame.setSeed(12345); WolfGame.getSeed()",
    records: 'WolfGame.getRecords(); WolfGame.getBestRecord(); WolfGame.clearRecords()',
    progression: 'WolfGame.getAchievements(); WolfGame.getProgress(); WolfGame.clearProgression()',
    list: 'WolfGame.list()',
    profiling: 'WolfGame.setPerformanceProfiling(true); WolfGame.setDevHud(true); WolfGame.setDevHud(false); WolfGame.getPerformanceStats(); WolfGame.getPerformanceStats().slowFrames; WolfGame.setSlowFrameThreshold(30); WolfGame.setPerformanceProfiling(false)',
    journal: 'WolfGame.getSeed(); WolfGame.recordEvent("ai-note", {enemyId: 12}); WolfGame.getEventJournal(); WolfGame.clearEventJournal()',
    intro: 'WolfGame.showIntro() // повторно открыть вступительный комикс'
  });
  return api;
}

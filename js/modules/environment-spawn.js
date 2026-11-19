/** Runtime population for road-side cover, hazards, set pieces and pickups. */
export function createEnvironmentSpawnSystem({
  game, width = 1280, ground = 590, random = Math.random,
  rand = (a, b) => a + random() * (b - a),
  getObstacleDimensions, createVerticalCover, spawnEnemy, chooseEnemyType
} = {}) {
  if (!game || typeof getObstacleDimensions !== 'function' || typeof createVerticalCover !== 'function'
    || typeof spawnEnemy !== 'function' || typeof chooseEnemyType !== 'function') {
    throw new TypeError('environment spawn requires game state and generation dependencies');
  }

  function spawnAreaClear(x, w, gap = 0) {
    const overlaps = object => x - gap < object.x + object.w && x + w + gap > object.x;
    if (game.obstacles.some(o => o.type === 'bypass_route' && overlaps(o))) return false;
    if (game.obstacles.some(o => o.type !== 'bypass_route' && overlaps(o))) return false;
    if (game.covers.some(overlaps)) return false;
    return !game.obstacles.some(o => (o.type === 'searchlight' || o.type === 'signal_mast')
      && x < o.x + o.w + 118 && x + w > o.x - 118);
  }

  function spawnCover(offset = rand(20, 130)) {
    const roll = random(), bunker = roll < 0.14, bush = !bunker && roll < 0.48;
    const high = !bunker && !bush && random() < 0.38;
    const w = bunker ? 136 : bush ? 92 : high ? 82 : 70;
    const x = width + offset;
    if (game.buildings.some(b => x < b.x + b.w && x + w > b.x) || !spawnAreaClear(x, w, 8)) return false;
    game.covers.push({ x, y: ground, w, h: bunker ? 68 : bush ? 68 : high ? 118 : 48,
      high: high || bunker, blocksActors: true, blocksProjectiles: true, blocksSight: true,
      kind: bunker ? 'полевая огневая ниша' : bush ? 'кусты' : high ? 'бетонный блок' : 'низкий ящик', bunker, bush });
    return true;
  }

  function spawnObstacle(offset = rand(30, 100), forcedType = null) {
    const d = game.distance;
    let type = forcedType;
    if (!type) {
      const roll = random();
      if (d > 520 && roll < 0.055) type = 'vertical_platform';
      else if (d > 430 && roll < 0.15) type = 'bonus_platform';
      else {
        const pool = d < 250
          ? ['barrel', 'debris', 'barbed', 'mine', 'concrete', 'flame', 'overhang', 'sandbag']
          : ['barrel', 'debris', 'barbed', 'mine', 'electric', 'concrete', 'flame', 'overhang', 'pillar',
            'caltrops', 'searchlight', 'signal_mast', 'halftrack', 'sandbag', 'gothic_column', 'reliquary_arch'];
        type = pool[Math.floor(random() * pool.length)];
      }
    }
    const [w, h] = getObstacleDimensions(type), spawnAt = width + offset;
    if (!spawnAreaClear(spawnAt, w, (type === 'searchlight' || type === 'signal_mast') ? 28 : 8)) return false;
    const phase = rand(0, Math.PI * 2);
    const platformY = type === 'bonus_platform' ? ground - 148
      : type === 'vertical_platform' ? ground - 30 - (0.5 + 0.5 * Math.sin(phase)) * 116 : null;
    const verticalCover = createVerticalCover(type, spawnAt, [w, h], phase);
    if (verticalCover) { game.covers.push(verticalCover); return true; }
    const placedObstacle = { id: type === 'vertical_platform' ? `lift-${Math.floor(d)}-${game.obstacles.length}` : undefined,
      x: spawnAt, y: ground, w, h, type, platformY,
      platformBaseY: type === 'vertical_platform' ? ground - 30 : null,
      platformTravel: type === 'vertical_platform' ? 116 : 0,
      platformSpeed: type === 'vertical_platform' ? 0.82 : 0,
      phase, active: true, triggered: false,
      hp: type === 'searchlight' ? 2 : undefined, dead: false };
    game.obstacles.push(placedObstacle);
    if (type === 'searchlight' || type === 'signal_mast') {
      const clearL = spawnAt - 245, clearR = spawnAt + w + 245;
      game.obstacles = game.obstacles.filter(o => o === placedObstacle || o.type === 'bypass_route' || o.x + o.w < clearL || o.x > clearR);
      game.covers = game.covers.filter(c => c.x + c.w < clearL || c.x > clearR);
      const routeW = w + 490;
      game.obstacles.push({ id: 'route-' + Math.floor(random() * 1e9), x: spawnAt - 245, y: ground,
        w: routeW, h: 145, type: 'bypass_route', platformY: ground - 145, linkedType: type,
        phase: rand(0, 6), active: true });
    }
    return true;
  }

  function spawnEncounter() {
    const difficulty = Math.min(1, game.distance / 2200);
    const pattern = Math.floor(random() * (game.distance < 450 ? 4 : 7));
    // Keep the established encounter compositions and timing, but vary each
    // actor/set-piece anchor within its safe lane so openings do not repeat at
    // identical coordinates even when the same encounter family is selected.
    if (pattern === 0) { spawnEnemy(rand(48, 122)); if (random() < 0.45 + difficulty * 0.15) spawnObstacle(rand(260, 370)); }
    else if (pattern === 1) { const type = chooseEnemyType(); spawnEnemy(rand(48, 112), type); spawnEnemy(rand(270, 392), random() < 0.22 ? 7 : chooseEnemyType()); }
    else if (pattern === 2) { spawnObstacle(rand(35, 82)); spawnObstacle(rand(205, 270), random() < 0.5 ? 'barbed' : 'debris'); if (random() < 0.35) spawnEnemy(rand(390, 475)); }
    else if (pattern === 3) { spawnEnemy(rand(55, 132), 7); spawnObstacle(rand(285, 370), 'mine'); }
    else if (pattern === 4) { spawnEnemy(rand(48, 118), random() < 0.55 ? 8 : chooseEnemyType()); spawnObstacle(rand(265, 355), random() < 0.5 ? 'electric' : 'barbed'); }
    else if (pattern === 5) { spawnEnemy(rand(48, 118), 3); spawnEnemy(rand(275, 395), random() < 0.5 ? 5 : 4); spawnObstacle(rand(480, 565), 'mine'); }
    else { spawnEnemy(rand(48, 118), 9); spawnEnemy(rand(275, 395), random() < 0.5 ? 8 : 1); spawnObstacle(rand(500, 585), 'flame'); }
  }

  function spawnPickup(forcedKind = null) {
    const roll = random(), unlockedCount = game.unlocked.filter(Boolean).length;
    const kind = forcedKind || (roll < 0.14 ? 'health' : roll < 0.48 ? 'ammo' : roll < 0.61 ? 'armor'
      : roll < (0.81 + Math.max(0, 4 - unlockedCount) * 0.035) ? 'weapon' : 'grenade');
    const x = width + 80;
    if (game.pickups.some(p => Math.abs((p.x + p.w * 0.5) - (x + 15)) < 105)
      || game.obstacles.some(o => o.type !== 'bypass_route' && x < o.x + o.w + 35 && x + 30 > o.x - 35)) return false;
    // A dropped Luger returns to the same ordinary bonus-pickup pool as other weapons.
    // Tesla Gun remains a building reward rather than a roadside random weapon.
    const candidates = [0, 1, 2, 3, 4, 5].filter(i => !game.unlocked[i]);
    const fallback = [0, 1, 2, 3, 5];
    const pool = candidates.length ? candidates : fallback;
    const weapon = pool[Math.floor(random() * pool.length)];
    game.pickups.push({ x, y: ground - rand(48, 112), w: 30, h: 30, kind, weapon, bob: rand(0, 6) });
    return true;
  }

  return Object.freeze({ spawnAreaClear, spawnCover, spawnObstacle, spawnEncounter, spawnPickup });
}

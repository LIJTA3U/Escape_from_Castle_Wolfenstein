const BOSS_ID = 'chapter1-scribe-boss';
const CRATE_BEFORE_ID = 'chapter1-scribe-prebattle-supplies';
const CRATE_BLACKSUN_ID = 'chapter1-scribe-blacksun-supplies';
const BOSS_MAX_HP = 60;
const SCRIBE_CRATE_WIDTH = 88;
const SCRIBE_CRATE_HEIGHT = 62;
const WORLD_DISTANCE_PER_PIXEL = .075;
const BLACK_SUN_DURATION = 15;
const BLACK_SUN_GHOSTS = 15;

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const overlaps = (a, b) => !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * Story-only bridge boss. The actor is stored in the shared enemy collection
 * and receives normal player projectiles/damage/hitboxes; this controller owns
 * only the Scribe's authored phases, movement, Veil spells and arena lock.
 */
export function createScribeBridgeBossSystem({
  game, storyRuntime, river, spawnEnemy = () => null,
  playerBox = () => ({ x: game.player?.x || 0, y: (game.player?.y || 590) - 80, w: game.player?.w || 42, h: 80 }),
  rectHit = overlaps, addParticles = () => {}, tone = () => {}, setNotice = message => { game.notice = message; },
  progressionSystem = null, onAchievementUnlocked = () => {}, playVoice = () => {}, ground = 590
} = {}) {
  if (!game || !game.player || !Array.isArray(game.enemies) || !Array.isArray(game.obstacles) ||
      !Array.isArray(game.enemyBullets) || !storyRuntime?.getCampaignSave || !river?.getBridgeScene ||
      typeof spawnEnemy !== 'function' || typeof playerBox !== 'function' || typeof rectHit !== 'function') {
    throw new TypeError('ScribeBridgeBoss requires Story runtime, shared enemy collections and the river bridge scene');
  }

  let actor = null;
  let preBattleCrate = null;
  let blackSunCrate = null;
  let fightActive = false;
  let phaseTwoTimer = 0;
  let ghostSpawnTimer = 0;
  let summonTimer = 0;
  let shieldTimer = 0;
  let teleportTimer = 0;
  let phaseShiftTimer = 0;
  let orbTimer = 0;
  let doubleOrbTimer = 0;
  let blackSunEnergy = 0;
  let lastVoiceAt = -Infinity;
  const playedVoiceLines = new Set();
  let firstVeilShiftVoicePlayed = false;
  let afterimageTimer = 0;
  let elapsed = 0;
  let disposed = false;
  let endlessDebugActive = false;
  let endlessDebugDeck = null;
  let endlessDebugState = {};
  let endlessDebugSerial = 0;

  const campaign = () => storyRuntime.getCampaignSave();
  const bossState = () => endlessDebugActive ? endlessDebugState : (campaign().boss || {});
  const persist = patch => {
    if (endlessDebugActive) { Object.assign(endlessDebugState, patch); return; }
    storyRuntime.debug.setBossState?.(patch);
  };
  const player = () => game.player;
  const bridge = () => endlessDebugActive
    ? { active: true, riverCrossed: false, deck: endlessDebugDeck, platformY: endlessDebugDeck?.platformY }
    : river.getBridgeScene();
  const floorY = () => Number.isFinite(bridge().platformY) ? bridge().platformY : ground - 100;
  const centerX = entity => (Number(entity?.x) || 0) + (Number(entity?.w) || 0) * .5;
  const near = (a, b, radius = 108) => Math.abs(centerX(a) - centerX(b)) <= radius &&
    Math.abs((Number(a?.y) || ground) - (Number(b?.floorY) || floorY())) <= 72;
  const makeCrate = (id, x, label, floor) => ({
    id, type: 'scribe_supply_crate', x, y: floor - SCRIBE_CRATE_HEIGHT, w: SCRIBE_CRATE_WIDTH, h: SCRIBE_CRATE_HEIGHT, floorY: floor,
    storyScribeCrate: true, crateLabel: label, opened: false, dead: false,
    blocksActors: false, blocksProjectiles: false, blocksSight: false, decorative: true,
    keepInsideBuilding: true
  });

  function ensurePreBattleCrate(deck) {
    if (!deck?.active || bossState().preBattleCrateOpened) return;
    const ramp = Number(deck.transitionRampLength) || 420;
    const floor = deck.platformY ?? ground - 100;
    if (!preBattleCrate || preBattleCrate.dead || !game.obstacles.includes(preBattleCrate)) {
      preBattleCrate = game.obstacles.find(item => item.id === CRATE_BEFORE_ID && !item.dead) ||
        makeCrate(CRATE_BEFORE_ID, deck.x + ramp + 96, 'RAIL CANNON', floor);
      preBattleCrate.x = deck.x + ramp + 96;
      preBattleCrate.w = SCRIBE_CRATE_WIDTH;
      preBattleCrate.h = SCRIBE_CRATE_HEIGHT;
      preBattleCrate.y = floor - SCRIBE_CRATE_HEIGHT;
      preBattleCrate.floorY = floor;
      preBattleCrate.dead = false;
      if (!game.obstacles.includes(preBattleCrate)) game.obstacles.push(preBattleCrate);
    }
  }

  function ensureBlackSunCrate(deck) {
    if (!deck?.active || bossState().blackSunCrateOpened) return;
    if (blackSunCrate && !blackSunCrate.dead && game.obstacles.includes(blackSunCrate)) return;
    const px = clamp(player().x + 112, deck.x + 80, deck.x + deck.w - 118);
    blackSunCrate = game.obstacles.find(item => item.id === CRATE_BLACKSUN_ID) ||
      makeCrate(CRATE_BLACKSUN_ID, px, 'TESLA GUN', deck.platformY ?? ground - 100);
    if (!game.obstacles.includes(blackSunCrate)) game.obstacles.push(blackSunCrate);
  }

  function createSupplyPickups(crate, kind) {
    const floor = crate.floorY ?? floorY();
    const baseX = crate.x + 4;
    const y = floor - 32;
    const add = (suffix, pickupKind, extra = {}) => game.pickups.push({
      id: `${crate.id}:${suffix}`, x: baseX + (game.pickups.filter(item => String(item.id || '').startsWith(crate.id)).length % 4) * 31,
      y, w: 26, h: 26, floorY: floor, stayOnSurface: true, bob: 0, dead: false, gone: false,
      storyScribeSupply: true, kind: pickupKind, ...extra
    });
    if (kind === 'rail') {
      game.unlocked[5] = true;
      const rail = game.weapons[5];
      if (rail) rail.ammo = Math.max(Number(rail.ammo) || 0, 2);
      game.weaponIndex = 5;
      player().weaponThrown = false;
      player().weaponPickupGlareTimer = 2.4;
      add('ammo-belt', 'ammo_belt');
      add('health', 'health');
      add('shield', 'armor');
      game.notice = 'РЕЙГАН ПОЛАЧЕН · 2 ЗАРЯДА · ЛЕНТА · ЗДОРОВЬЕ · ЩИТ';
    } else {
      game.unlocked[6] = true;
      const tesla = game.weapons[6];
      if (tesla) tesla.ammo = Math.max(1, Number(tesla.ammo) || 0);
      game.weaponIndex = 6;
      player().weaponThrown = false;
      player().weaponPickupGlareTimer = 2.4;
      add('ammo-belt', 'ammo_belt');
      add('health', 'health');
      add('shield', 'armor');
      game.notice = 'ТЕСЛА-ГАН ПОЛУЧЕН · ЛЕНТА · ЗДОРОВЬЕ · ЩИТ';
    }
    tone(580, .14, 'triangle', .05);
    addParticles(crate.x + crate.w * .5, floor - 25, '#7ddcf3', 14);
  }

  function openCrate(crate, stateField, kind) {
    if (!crate || crate.opened || bossState()[stateField]) return false;
    crate.opened = true;
    crate.dead = true;
    persist({ [stateField]: true });
    game.obstacles = game.obstacles.filter(item => item !== crate);
    if (crate.id === CRATE_BEFORE_ID) preBattleCrate = null;
    else blackSunCrate = null;
    createSupplyPickups(crate, kind);
    return true;
  }

  function playerOnDeck(deck) {
    if (!deck?.active) return false;
    if (player().bypassRouteId === deck.id) return true;
    const box = playerBox();
    const platformBand = { x: deck.x + 12, y: (deck.platformY ?? floorY()) - 90, w: deck.w - 24, h: 106 };
    return rectHit(box, platformBand) && Math.abs((Number(player().y) || ground) - (deck.platformY ?? floorY())) < 82;
  }

  function setArenaLock(deck = bridge().deck) {
    if (!deck || !Number.isFinite(deck.x) || !Number.isFinite(deck.w) || deck.w <= 0) {
      player().storyBossLock = null;
      return false;
    }
    const distance = Math.max(0, Number(game.distance) || 0);
    const playerCenter = centerX(player());
    // Recompute the world-distance lock from the *current* bridge endpoints.
    // The old one-time snapshot became stale as the deck scrolled under the
    // stationary camera anchor, eventually clamping both movement directions.
    // Do not add a player-relative +/-1050px window: it can collapse a long deck
    // into an artificial moving cage as the encounter progresses.
    const leftBound = (Number(deck.x) || 0) + 38;
    const rightBound = (Number(deck.x) || 0) + (Number(deck.w) || 0) - 38;
    player().storyBossLock = {
      active: true,
      minDistance: Math.max(0, distance + (leftBound - playerCenter) * WORLD_DISTANCE_PER_PIXEL),
      maxDistance: Math.max(distance + 1, distance + (rightBound - playerCenter) * WORLD_DISTANCE_PER_PIXEL),
      leftWorldX: leftBound,
      rightWorldX: rightBound,
      bossId: BOSS_ID
    };
    return true;
  }

  function createBoss(deck, restored = false) {
    if (actor && !actor.dead && game.enemies.includes(actor)) return actor;
    const saved = bossState();
    // Place the encounter in the first playable section of the 1,250 m span.
    const savedActor = game.enemies.find(enemy => enemy.type === 14 && enemy.storyBossId === BOSS_ID &&
      (enemy.id === BOSS_ID || enemy.storyBossManaged === true) && !enemy.dead) || null;
    const fx = restored
      ? clamp(centerX(player()) + 420, deck.x + 130, deck.x + deck.w - 160)
      : clamp(deck.x + Number(deck.transitionRampLength || 420) + 700,
        centerX(player()) + 320, centerX(player()) + 620);
    actor = savedActor || {
      id: BOSS_ID, storyBossId: BOSS_ID, storyBossManaged: true, storySetPiece: 'chapter1-bridge',
      type: 14, family: 'boss', subtype: 'scribe', role: 'veil-caster',
      x: fx, y: deck.platformY ?? ground - 100, floorY: deck.platformY ?? ground - 100,
      w: 88, h: 166, hp: clamp(Number.isFinite(saved.scribeHp) ? saved.scribeHp : BOSS_MAX_HP, 1, BOSS_MAX_HP),
      maxHp: BOSS_MAX_HP, dead: false, deathProcessed: false, hit: 0, stun: 0,
      facingPlayer: true, aim: 0, attackPhase: 0, runPhase: 0, walkBlend: 0,
      scribeCastTimer: 0, scribePhaseShiftActive: false, scribeShieldActive: false, scribeAttackWarning: null,
      scribeAfterimageTimer: 0, scribeDialogue: '', dialogueTimer: 0,
      scribeSummonIndex: 0, scribeBossDamageSource: null
    };
    actor.x = restored
      ? clamp(savedActor ? Number(actor.x) || fx : fx, centerX(player()) + 190, centerX(player()) + 680)
      : clamp(Number(actor.x) || fx, deck.x + 130, deck.x + deck.w - 160);
    actor.y = deck.platformY ?? ground - 100;
    actor.floorY = deck.platformY ?? ground - 100;
    actor.hp = clamp(Number(actor.hp) || saved.scribeHp || BOSS_MAX_HP, 1, BOSS_MAX_HP);
    actor.maxHp = BOSS_MAX_HP;
    actor.dead = false;
    actor.deathProcessed = false;
    actor.hit = 0;
    actor.stun = 0;
    actor.scribePhaseShiftActive = false;
    actor.scribePhaseShiftTimer = 0;
    actor.scribeAfterimageTimer = 0;
    actor.scribeAnimationState = 'idle';
    actor.storyBossManaged = true;
    actor.storyBossId = BOSS_ID;
    actor.family = 'boss'; actor.subtype = 'scribe'; actor.role = 'veil-caster';
    // Give the player a readable opening window before the first Veil spell
    // and reposition. Later cycles use the same visible countdown telegraph.
    teleportTimer = 4.8;
    orbTimer = 2.35;
    doubleOrbTimer = 3.25;
    actor.scribeAttackWarning = null;
    if (!game.enemies.includes(actor)) game.enemies.push(actor);
    persist({ scribeSpawned: true, scribeHp: clamp(actor.hp, 0, BOSS_MAX_HP) });
    fightActive = true;
    if (!endlessDebugActive) setArenaLock(deck);
    if (!restored) {
      setNotice('КНИЖНИК: «Du bist weit gekommen, Blazkowicz. Doch diese Brücke wird dein Grab.»');
      speak(actor, 0, true);
      tone(96, .34, 'sawtooth', .065);
      addParticles(actor.x + actor.w * .5, actor.y - 80, '#5ccfff', 28);
    }
    return actor;
  }

  const scribeLines = Object.freeze([
    Object.freeze({ line: 'Du bist weit gekommen, Blazkowicz. Doch diese Brücke wird dein Grab.', voice: 0 }),
    Object.freeze({ line: 'Du wirst diese Brücke niemals lebend verlassen.', voice: 1 }),
    Object.freeze({ line: 'Knie nieder! Die Nachtsonne erwacht!', voice: 2 }),
    Object.freeze({ line: 'UMBRA VIGILAT.', voice: 3 }),
    Object.freeze({ line: 'SCUTUM TENEBRIS!', voice: 4 }),
    Object.freeze({ line: 'NON TRANSIBIS.', voice: 5 })
  ]);
  const MIN_VOICE_GAP = 7.5;
  function speak(actorRef, index = 0, force = false) {
    const lineIndex = clamp(index, 0, scribeLines.length - 1);
    if (!actorRef || playedVoiceLines.has(lineIndex) || (!force && elapsed - lastVoiceAt < MIN_VOICE_GAP)) return false;
    const line = scribeLines[lineIndex];
    playedVoiceLines.add(lineIndex);
    lastVoiceAt = elapsed;
    actorRef.scribeDialogue = line.line;
    actorRef.dialogueTimer = 4.1;
    playVoice(line.voice);
    game.notice = `КНИЖНИК: «${line.line}»`;
    return true;
  }

  function shieldNearbyAllies() {
    const center = actor.x + actor.w * .5;
    let shielded = 0;
    for (const enemy of game.enemies) {
      if (enemy === actor || enemy.dead || ![9, 10, 13].includes(enemy.type)) continue;
      if (Math.abs((enemy.x + enemy.w * .5) - center) > 540 || Math.abs((enemy.floorY ?? floorY()) - floorY()) > 74) continue;
      enemy.scribeShieldActive = true;
      enemy.scribeShieldTimer = 2.85;
      enemy.scribeMindControlled = true;
      enemy.alerted = true;
      enemy.awarenessState = 'alert';
      enemy.awarenessTimer = Math.max(Number(enemy.awarenessTimer) || 0, 3.2);
      shielded += 1;
      if (shielded >= 3) break;
    }
    if (shielded) {
      actor.scribeShieldActive = true;
      actor.scribeShieldTimer = 1.65;
      game.visualFx.push({ kind: 'scribeShieldPulse', x: center, y: actor.y - 80, life: .42, max: .42, radius: 115 });
      addParticles(center, actor.y - 78, '#67c9ff', 16);
      if (!playedVoiceLines.has(4)) speak(actor, 4);
      tone(420, .18, 'triangle', .04);
    } else {
      actor.scribeShieldActive = true;
      actor.scribeShieldTimer = 2.25;
      game.visualFx.push({ kind: 'scribeShieldPulse', x: center, y: actor.y - 80, life: .42, max: .42, radius: 80 });
      tone(460, .16, 'triangle', .04);
    }
  }

  function teleport(actorRef, deck) {
    const oldX = actorRef.x;
    const minX = deck.x + 96;
    const maxX = deck.x + deck.w - actorRef.w - 96;
    const playerX = player().x + (player().w || 42) * .5;
    const candidates = [playerX + 230, playerX - 250, playerX + 145, playerX - 170]
      .map(value => clamp(value, minX, maxX));
    let nextX = candidates.find(value => Math.abs(value - oldX) > 125) ?? clamp(oldX + (oldX < playerX ? 220 : -220), minX, maxX);
    actorRef.scribeAfterimageX = oldX;
    actorRef.scribeAfterimageY = actorRef.y;
    actorRef.scribeAfterimageTimer = .38;
    actorRef.x = nextX;
    actorRef.scribePhaseShiftActive = true;
    actorRef.scribePhaseShiftTimer = 1.9;
    phaseShiftTimer = 4.8;
    game.visualFx.push({ kind: 'scribeVeilDash', x: oldX + actorRef.w * .5, y: actorRef.y - 78,
      toX: nextX + actorRef.w * .5, life: .32, max: .32, radius: 38 });
    addParticles(oldX + actorRef.w * .5, actorRef.y - 78, '#66d5ff', 18);
    addParticles(nextX + actorRef.w * .5, actorRef.y - 78, '#a7ecff', 18);
    if (!firstVeilShiftVoicePlayed && speak(actorRef, 3)) firstVeilShiftVoicePlayed = true;
    tone(640, .13, 'sawtooth', .04);
  }

  function launchShadowOrb(actorRef) {
    const target = playerBox();
    const startX = actorRef.x + actorRef.w * .5;
    const startY = actorRef.y - 92;
    const tx = target.x + target.w * .5;
    const ty = target.y + target.h * .44;
    const dx = tx - startX, dy = ty - startY;
    const length = Math.max(1, Math.hypot(dx, dy));
    const speed = 9.8;
    game.enemyBullets.push({
      id: `scribe-shadow-${Math.floor(elapsed * 1000)}-${game.enemyBullets.length}`,
      type: 'scribeShadow', ownerType: 14, ownerId: BOSS_ID,
      x: startX, y: startY, vx: dx / length * speed, vy: dy / length * speed,
      w: 20, h: 20, r: 10, damage: 1.5, floorY: actorRef.floorY ?? floorY(),
      life: 3.2, dead: false
    });
    if (!playedVoiceLines.has(1)) speak(actorRef, 1);
    actorRef.scribeCastTimer = .75;
    game.visualFx.push({ kind: 'scribeSpellCast', x: startX, y: startY, life: .35, max: .35, radius: 30 });
    addParticles(startX, startY, '#69caff', 9);
    tone(310, .11, 'triangle', .035);
  }

  function launchDoubleShadowOrbs(actorRef) {
    const target = playerBox();
    const startX = actorRef.x + actorRef.w * .5;
    const startY = actorRef.y - 92;
    const tx = target.x + target.w * .5;
    const ty = target.y + target.h * .44;
    for (const spread of [-0.16, 0.16]) {
      const dx = tx - startX, dy = ty - startY;
      const angle = Math.atan2(dy, dx) + spread;
      const speed = 9.2;
      game.enemyBullets.push({
        id: `scribe-shadow-dual-${Math.floor(elapsed * 1000)}-${game.enemyBullets.length}`,
        type: 'scribeShadowTrail', ownerType: 14, ownerId: BOSS_ID,
        x: startX, y: startY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        w: 22, h: 22, r: 11, damage: 1.25, gravity: .14, floorY: actorRef.floorY ?? floorY(),
        life: 3.2, dead: false, leavesTrail: true
      });
    }
    if (!playedVoiceLines.has(5)) speak(actorRef, 5);
    actorRef.scribeCastTimer = .95;
    game.visualFx.push({ kind: 'scribeDualCast', x: startX, y: startY, life: .42, max: .42, radius: 42 });
    addParticles(startX, startY, '#8a72e8', 16);
    tone(250, .18, 'triangle', .05);
  }

  function spawnControlledAlly(deck) {
    const active = game.enemies.filter(enemy => !enemy.dead && enemy.storyBossSummon && (enemy.type === 9 || enemy.type === 13)).length;
    if (active >= 5) return false;
    const type = (Math.floor(elapsed / 3.1) % 2) === 0 ? 13 : 9;
    const x = Math.max(1420, centerX(player()) + 520) + (Math.floor(elapsed * 2) % 3) * 28;
    const summoned = spawnEnemy(90, type, {
      x, floorY: deck.platformY ?? floorY(), floorIndex: 0,
      allowVisibleSpawn: false, scribeOffscreenSummon: true, ignoreCap: true,
      storyBossSummon: true, bossId: BOSS_ID
    });
    if (summoned) {
      summoned.storyBossSummon = true;
      summoned.storyBossId = BOSS_ID;
      summoned.scribeMindControlled = true;
      summoned.awarenessState = 'alert';
      summoned.alerted = true;
      summoned.lastKnownPlayer = { x: player().x, floorY: deck.platformY ?? floorY() };
      addParticles(summoned.x + summoned.w * .5, summoned.y - 48, '#65c9f3', 5);
      return true;
    }
    return false;
  }

  function spawnBlackSunGhost(deck) {
    const index = bossState().ghostsSpawned ?? 0;
    if (index >= BLACK_SUN_GHOSTS) return false;
    const x = Math.max(1460, centerX(player()) + 560) + (index % 3) * 34;
    const ghost = spawnEnemy(90, 10, {
      x, single: true, floorY: deck.platformY ?? floorY(), floorIndex: 0,
      allowVisibleSpawn: false, scribeOffscreenSummon: true, ignoreCap: true,
      storyBossSummon: true, bossId: BOSS_ID
    });
    if (!ghost) return false;
    ghost.storyBossSummon = true;
    ghost.storyBossId = BOSS_ID;
    ghost.scribeMindControlled = true;
    ghost.geistBlinkCooldown = 1.4 + (index % 4) * .2;
    persist({ ghostsSpawned: index + 1 });
    addParticles(ghost.x + ghost.w * .5, ghost.y - 36, '#80e7e2', 9);
    return true;
  }

  function beginBlackSun(deck, actorRef) {
    if (bossState().phaseTwoStarted) return;
    persist({ phaseTwoStarted: true, scribeHp: Math.min(30, Math.max(0, actorRef.hp)) });
    phaseTwoTimer = BLACK_SUN_DURATION;
    ghostSpawnTimer = 0;
    blackSunEnergy = 0;
    actorRef.scribeBlackSunAbsorbing = true;
    player().blackSunPhaseActive = true;
    player().blackSunPhaseRemaining = BLACK_SUN_DURATION;
    ensureBlackSunCrate(deck);
    const oldX = actorRef.x;
    actorRef.scribeAfterimageX = oldX;
    actorRef.scribeAfterimageY = actorRef.y;
    actorRef.scribeAfterimageTimer = .38;
    actorRef.x = clamp(player().x + 330, deck.x + 120, deck.x + deck.w - actorRef.w - 120);
    actorRef.scribeShieldActive = true;
    actorRef.scribeShieldTimer = 2.6;
    speak(actorRef, 2, true);
    game.visualFx.push({ kind: 'scribeBlackSunOpen', x: player().x + 100, y: actorRef.y - 90, life: 1.8, max: 1.8, radius: 520 });
    addParticles(player().x + 100, actorRef.y - 90, '#5db9e8', 42);
    tone(72, .6, 'sawtooth', .055);
    setNotice('ЧЁРНОЕ СОЛНЦЕ · 15 СЕКУНД · ПЯТНАДЦАТЬ GEIST', 4.8);
  }

  function completeBlackSun(actorRef) {
    player().blackSunPhaseActive = false;
    player().blackSunPhaseRemaining = 0;
    persist({ phaseTwoCompleted: true, ghostsSpawned: BLACK_SUN_GHOSTS, blackSunEnergy: Math.round(blackSunEnergy) });
    if (actorRef) {
      // The empowered Scribe keeps a persistent directional shield after returning.
      actorRef.scribeShieldActive = true;
      actorRef.scribeShieldTimer = 999999;
      actorRef.scribeReflectiveShield = true;
      actorRef.scribePhaseShiftActive = false;
      actorRef.scribePhaseShiftTimer = 0;
      actorRef.scribeBlackSunAbsorbing = false;
      actorRef.scribeEmpowered = true;
    }
    game.visualFx.push({ kind: 'scribeBlackSunClose', x: player().x + 120, y: floorY() - 88, life: .72, max: .72, radius: 290 });
    setNotice('КНИЖНИК ПОГЛОТИЛ ЭНЕРГИЮ ЧЁРНОГО СОЛНЦА · НОВАЯ АТАКА', 4.5);
    doubleOrbTimer = .8;
    tone(180, .42, 'triangle', .045);
  }

  function ensureThulianMedallion(actorRef = null) {
    if (game.mode !== 'story' || bossState().scribeMedallionCollected || player().hasThulianMedallion) return false;
    const existing = game.pickups.find(item => item.kind === 'thulian_medallion' && !item.gone);
    if (existing) {
      const center = existing.x + (Number(existing.w) || 32) * .5;
      existing.w = 48; existing.h = 48; existing.x = center - 24; existing.y = floorY() - 48;
      return true;
    }
    const x = actorRef ? actorRef.x + actorRef.w * .5 - 24 : player().x + 56;
    game.pickups.push({ id: 'chapter1-scribe-thulian-medallion', kind: 'thulian_medallion',
      x, y: floorY() - 48, w: 48, h: 48, bob: 0, stayOnSurface: true, dead: false, gone: false,
      storyScribeReward: true, description: 'ТУЛИЙСКИЙ МЕДАЛЬОН БЕЗ КРИСТАЛЛОВ' });
    persist({ scribeMedallionDropped: true });
    return true;
  }

  function defeat(actorRef) {
    if (bossState().scribeDefeated) return;
    actorRef.dead = true;
    actorRef.deathProcessed = true;
    ensureThulianMedallion(actorRef);
    actorRef.scribePhaseShiftActive = false;
    actorRef.scribeShieldActive = false;
    persist({ scribeDefeated: true, scribeSpawned: true, scribeHp: 0,
      phaseTwoCompleted: true, ghostsSpawned: endlessDebugActive ? (endlessDebugState.ghostsSpawned || 0) : BLACK_SUN_GHOSTS });
    const achievement = progressionSystem?.recordAction?.('scribe_kill');
    if (achievement) onAchievementUnlocked(achievement);
    player().storyBossLock = null;
    player().blackSunPhaseActive = false;
    player().blackSunPhaseRemaining = 0;
    for (const enemy of game.enemies) {
      if (enemy !== actorRef && enemy.storyBossId === BOSS_ID) {
        enemy.scribeShieldActive = false;
        enemy.dead = true;
        enemy.deathProcessed = true;
      }
    }
    game.enemyBullets = game.enemyBullets.filter(bullet => bullet.ownerId !== BOSS_ID);
    game.visualFx.push({ kind: 'scribeBossDefeat', x: actorRef.x + actorRef.w * .5, y: actorRef.y - 82, life: 1.1, max: 1.1, radius: 120 });
    addParticles(actorRef.x + actorRef.w * .5, actorRef.y - 70, '#83d7ff', 46);
    tone(160, .55, 'sawtooth', .065);
    game.notice = 'КНИЖНИК ПОВЕРЖЕН · ПЕРЕПРАВА ОТКРЫТА';
    fightActive = false;
    actor = null;
  }

  function update(dt = 0) {
    const inStoryEncounter = game.mode === 'story';
    const inEndlessDebugEncounter = game.mode === 'endless' && endlessDebugActive;
    if (disposed || (!inStoryEncounter && !inEndlessDebugEncounter)) {
      if (player().storyBossLock?.bossId === BOSS_ID) player().storyBossLock = null;
      player().blackSunPhaseActive = false;
      player().blackSunPhaseRemaining = 0;
        return;
    }
    const delta = Math.max(0, Number(dt) || 0);
    elapsed += delta;
    const scene = bridge();
    const save = bossState();
    // The carried medallion is campaign progress, not transient player-only state.
    // Rehydrate it after a checkpoint/refresh before trying to respawn the reward.
    if (save.scribeMedallionCollected) player().hasThulianMedallion = true;
    if (save.scribeDefeated && !save.scribeMedallionCollected) ensureThulianMedallion();
    if (player().hasThulianMedallion && !save.scribeMedallionCollected) persist({ scribeMedallionCollected: true });
    if (!scene.active || scene.riverCrossed || save.scribeDefeated) return;
    const deck = scene.deck;
    if (!deck) return;

    ensurePreBattleCrate(deck);

    // Rehydrate an active boss from CampaignSave after a reload/respawn.
    if (!actor && save.scribeSpawned && !save.scribeDefeated) {
      createBoss(deck, true);
      if (save.phaseTwoStarted && !save.phaseTwoCompleted) {
        phaseTwoTimer = BLACK_SUN_DURATION;
        player().blackSunPhaseActive = true;
        player().blackSunPhaseRemaining = BLACK_SUN_DURATION;
            actor.scribeBlackSunAbsorbing = true;
        ensureBlackSunCrate(deck);
      }
    }

    const atBridgeEntrance = centerX(player()) >= deck.x - 100 && centerX(player()) <= deck.x + 520;
    const reachedBossMarker = centerX(player()) >= deck.x + 520 && playerOnDeck(deck);
    if (!fightActive && !save.scribeSpawned &&
        ((save.preBattleCrateOpened && (playerOnDeck(deck) || atBridgeEntrance)) || reachedBossMarker)) {
      // Opening the crate is the intended trigger; the physical entrance marker
      // is a fail-safe if the player skips supplies or the support-height value
      // differs by a few pixels after a checkpoint restore.
      createBoss(deck, false);
    }
    if (fightActive && actor && (actor.dead || Number(actor.hp) <= 0)) { defeat(actor); return; }
    if (!fightActive || !actor) return;

    const scroll = (Number(game.worldSpeed) || 0) * 60 * delta;
    actor.x -= scroll;
    actor.hit = Math.max(0, (Number(actor.hit) || 0) - delta);
    actor.stun = Math.max(0, (Number(actor.stun) || 0) - delta);
    actor.y = deck.platformY ?? floorY();
    actor.floorY = actor.y;
    actor.attackPhase = (Number(actor.attackPhase) || 0) + delta;
    actor.scribeAfterimageTimer = Math.max(0, (Number(actor.scribeAfterimageTimer) || 0) - delta);
    actor.dialogueTimer = Math.max(0, (Number(actor.dialogueTimer) || 0) - delta);
    if (actor.dialogueTimer <= 0) actor.scribeDialogue = '';
    if (!actor.scribePhaseShiftActive && !actor.scribeBlackSunAbsorbing && delta > 0) {
      const playerCenter = centerX(player());
      const actorCenter = centerX(actor);
      const side = actorCenter >= playerCenter ? 1 : -1;
      const targetX = playerCenter + side * 300 - actor.w * .5;
      const stride = clamp(targetX - actor.x, -78 * delta, 78 * delta);
      const minWalkX = deck.x + (Number(deck.transitionRampLength) || 420) + 36;
      const maxWalkX = deck.x + deck.w - (Number(deck.transitionRampLength) || 420) - actor.w - 36;
      actor.x = clamp(actor.x + stride, minWalkX, maxWalkX);
      actor.walkBlend = Math.abs(stride) > .4 ? 1 : 0;
      if (actor.walkBlend) actor.runPhase = (Number(actor.runPhase) || 0) + delta * 6.4;
      actor.facingPlayer = actorCenter > playerCenter;
    } else actor.walkBlend = 0;
    actor.scribeCastTimer = Math.max(0, (Number(actor.scribeCastTimer) || 0) - delta);
    actor.scribeShieldTimer = Math.max(0, (Number(actor.scribeShieldTimer) || 0) - delta);
    actor.scribeShieldActive = actor.scribeShieldTimer > 0;
    actor.scribePhaseShiftTimer = Math.max(0, (Number(actor.scribePhaseShiftTimer) || 0) - delta);
    actor.scribePhaseShiftActive = actor.scribePhaseShiftTimer > 0;
    actor.scribeAnimationState = actor.scribePhaseShiftActive || actor.scribeCastTimer > 0 || actor.scribeShieldActive || actor.scribeBlackSunAbsorbing
      ? 'cast' : Number(actor.hit) > 0 || Number(actor.stun) > 0 ? 'hit' : Number(actor.walkBlend) > .12 ? 'walk' : 'idle';
    for (const ally of game.enemies) {
      if (!ally.storyBossSummon || ally.dead) continue;
      ally.scribeShieldTimer = Math.max(0, (Number(ally.scribeShieldTimer) || 0) - delta);
      ally.scribeShieldActive = ally.scribeShieldTimer > 0;
    }

    if (Number(actor.hp) <= BOSS_MAX_HP * .5 && !save.phaseTwoStarted) beginBlackSun(deck, actor);
    const currentSave = bossState();
    if (currentSave.phaseTwoStarted && !currentSave.phaseTwoCompleted) {
      phaseTwoTimer = Math.max(0, phaseTwoTimer - delta);
      player().blackSunPhaseActive = phaseTwoTimer > 0;
      player().blackSunPhaseRemaining = phaseTwoTimer;
      if (phaseTwoTimer > 0) {
        blackSunEnergy = Math.min(100, blackSunEnergy + delta * (100 / BLACK_SUN_DURATION));
        actor.scribeBlackSunAbsorbing = true;
        actor.scribeShieldActive = true;
        actor.scribeShieldTimer = Math.max(actor.scribeShieldTimer || 0, .2);
        if (Math.random() < .24) {
          const sx = actor.x + actor.w * .5 + (Math.random() - .5) * 90;
          game.visualFx.push({ kind: 'blackSunEnergyStream', x: sx, y: actor.y - 230, toX: actor.x + actor.w * .5, toY: actor.y - 95, life: .55, max: .55, radius: 18 });
        }
      }
      ghostSpawnTimer -= delta;
      if (phaseTwoTimer > 0 && ghostSpawnTimer <= 0 && (bossState().ghostsSpawned || 0) < BLACK_SUN_GHOSTS) {
        if (spawnBlackSunGhost(deck)) ghostSpawnTimer = .86;
        else ghostSpawnTimer = .18;
      }
      ensureBlackSunCrate(deck);
      if (phaseTwoTimer <= 0) completeBlackSun(actor);
    }

    // Keep the entire encounter on the lowered deck and stop the player at the
    // two world-distance limits. Jump/crouch/aim/fire remain fully available.
    if (!endlessDebugActive) setArenaLock(deck);

    summonTimer -= delta;
    if (!actor.scribeBlackSunAbsorbing && summonTimer <= 0) {
      spawnControlledAlly(deck);
      summonTimer = 3.25;
    }

    shieldTimer -= delta;
    if (shieldTimer <= 0) {
      shieldNearbyAllies();
      shieldTimer = 5.2;
    }

    teleportTimer -= delta;
    if (teleportTimer <= 0 && !actor.scribePhaseShiftActive && !actor.scribeBlackSunAbsorbing) {
      teleport(actor, deck);
      teleportTimer = 4.8;
    }

    orbTimer -= delta;
    if (orbTimer <= 0 && !actor.scribePhaseShiftActive && !actor.scribeBlackSunAbsorbing) {
      launchShadowOrb(actor);
      orbTimer = 2.35;
    }

    doubleOrbTimer -= delta;
    const attackWarnings = [
      { kind: 'shadow-orb', label: 'СФЕРА ТЕНИ', timer: orbTimer, total: 2.35 },
      { kind: 'veil-shift', label: 'СДВИГ ЗАВЕСЫ', timer: teleportTimer, total: 4.8 },
      ...(bossState().phaseTwoCompleted && actor.scribeEmpowered
        ? [{ kind: 'double-orb', label: 'ДВОЙНАЯ СФЕРА', timer: doubleOrbTimer, total: 3.25 }] : [])
    ].filter(item => item.timer > 0 && item.timer <= 1.55)
      .sort((a, b) => a.timer - b.timer);
    actor.scribeAttackWarning = !actor.scribePhaseShiftActive && !actor.scribeBlackSunAbsorbing && attackWarnings.length
      ? { ...attackWarnings[0], remaining: attackWarnings[0].timer }
      : null;
    // Reuse the same neutral overhead progress bar as ordinary enemies. The
    // renderer consumes `aim` only; attack labels/countdown cards are not shown.
    actor.aim = actor.scribeAttackWarning
      ? clamp((1 - actor.scribeAttackWarning.remaining / Math.max(.01, actor.scribeAttackWarning.total)) * 3, 0, 3)
      : 0;
    if (bossState().phaseTwoCompleted && actor.scribeEmpowered && doubleOrbTimer <= 0 && !actor.scribePhaseShiftActive && !actor.scribeBlackSunAbsorbing) {
      launchDoubleShadowOrbs(actor);
      doubleOrbTimer = 3.25;
    }

    if (Number(actor.hp) < Number(save.scribeHp) || Math.round(Number(actor.hp)) !== Math.round(Number(save.scribeHp))) {
      persist({ scribeHp: clamp(actor.hp, 0, BOSS_MAX_HP) });
    }
    if (actor.hp <= 0 || actor.dead) defeat(actor);
  }

  function handleInteract() {
    if (game.mode !== 'story' && !(game.mode === 'endless' && endlessDebugActive)) return false;
    const px = centerX(player());
    const sameFloor = Math.abs((Number(player().y) || ground) - floorY()) < 95;
    if (preBattleCrate && !preBattleCrate.dead && sameFloor && Math.abs(px - centerX(preBattleCrate)) <= 112) {
      openCrate(preBattleCrate, 'preBattleCrateOpened', 'rail');
      return true;
    }
    if (blackSunCrate && !blackSunCrate.dead && sameFloor && Math.abs(px - centerX(blackSunCrate)) <= 112) {
      openCrate(blackSunCrate, 'blackSunCrateOpened', 'tesla');
      return true;
    }
    if (fightActive && actor && Math.abs(px - centerX(actor)) < 106) {
      setNotice('КНИЖНИК НЕ ПОДПУСКАЕТ К СЕБЕ · ОТСТУПЛЕНИЕ ЗАКРЫТО');
      return true;
    }
    return false;
  }

  function debugSpawn() {
    if (game.mode !== 'story') throw new Error('Scribe bridge boss is Story Mode only');
    const deck = bridge().deck;
    if (!deck) throw new Error('Lower the Story bridge before spawning the Scribe');
    deck.active = true;
    if (!preBattleCrate) {
      preBattleCrate = makeCrate(CRATE_BEFORE_ID, deck.x + 82, 'RAIL CANNON', deck.platformY ?? floorY());
      game.obstacles.push(preBattleCrate);
    }
    return { deck, crate: preBattleCrate };
  }

  function debugSpawnEndless() {
    if (game.mode !== 'endless') throw new Error('WolfGame.spawnScribe() is available only in Endless Mode');
    if (fightActive && actor && !actor.dead) return { actor, deck: endlessDebugDeck, crate: preBattleCrate };
    endlessDebugActive = true;
    endlessDebugSerial += 1;
    endlessDebugState = { scribeSpawned: false, scribeDefeated: false, scribeHp: BOSS_MAX_HP,
      preBattleCrateOpened: false, blackSunCrateOpened: false, phaseTwoStarted: false,
      phaseTwoCompleted: false, ghostsSpawned: 0 };
    const floor = Number.isFinite(player().floorY) ? player().floorY : (Number(player().y) || ground);
    const arenaX = Math.max(0, Number(player().x) - 96);
    endlessDebugDeck = { id: `endless-scribe-arena-${endlessDebugSerial}`, x: arenaX, w: 920,
      platformY: floor, active: true, debugOnly: true };
    actor = null;
    preBattleCrate = makeCrate(CRATE_BEFORE_ID, Math.max(arenaX + 52, Number(player().x) - 22), 'RAIL CANNON', floor);
    blackSunCrate = null;
    game.obstacles = game.obstacles.filter(item => item.id !== CRATE_BEFORE_ID && item.id !== CRATE_BLACKSUN_ID);
    game.obstacles.push(preBattleCrate);
    // Developer/debug spawning is an explicit spawn request: create the boss
    // immediately rather than requiring a second interaction with the crate and
    // a fragile player-on-platform check. The Rail crate remains as optional loot.
    const spawnedActor = createBoss(endlessDebugDeck, false);
    game.notice = 'WOLFGAME: КНИЖНИК ПОЯВИЛСЯ · ЯЩИК С РЕЙГАНОМ ОСТАЁТСЯ ДОСТУПЕН';
    tone(180, .2, 'triangle', .04);
    return { deck: endlessDebugDeck, crate: preBattleCrate, actor: spawnedActor };
  }

  function resetForRun() {
    // The run session replaces game.enemies, but this controller also owns a
    // closure reference to its actor. Clear both sides or the orphan can keep
    // advancing its attack timers and damage the player while no sprite exists.
    if (actor) {
      actor.dead = true;
      actor.deathProcessed = true;
    }
    actor = null;
    fightActive = false;
    phaseTwoTimer = 0;
    ghostSpawnTimer = 0;
    summonTimer = 0;
    shieldTimer = 0;
    teleportTimer = 0;
    phaseShiftTimer = 0;
    orbTimer = 0;
    doubleOrbTimer = 0;
    blackSunEnergy = 0;
    afterimageTimer = 0;
    if (actor) actor.scribeAttackWarning = null;
    lastVoiceAt = -Infinity;
    playedVoiceLines.clear();
    firstVeilShiftVoicePlayed = false;
    elapsed = 0;
    player().storyBossLock = null;
    player().blackSunPhaseActive = false;
    player().blackSunPhaseRemaining = 0;
    game.enemyBullets = game.enemyBullets.filter(bullet => bullet.ownerId !== BOSS_ID);
    game.enemies = game.enemies.filter(enemy => enemy.storyBossId !== BOSS_ID);
    game.obstacles = game.obstacles.filter(item => ![CRATE_BEFORE_ID, CRATE_BLACKSUN_ID].includes(item.id));
    game.pickups = game.pickups.filter(item => !item.storyScribeSupply);
    endlessDebugActive = false;
    endlessDebugDeck = null;
    endlessDebugState = {};
  }

  function dispose() {
    disposed = true;
    if (player().storyBossLock?.bossId === BOSS_ID) player().storyBossLock = null;
    player().blackSunPhaseActive = false;
    game.enemies = game.enemies.filter(enemy => enemy.storyBossId !== BOSS_ID);
    game.enemyBullets = game.enemyBullets.filter(bullet => bullet.ownerId !== BOSS_ID);
    game.obstacles = game.obstacles.filter(item => ![CRATE_BEFORE_ID, CRATE_BLACKSUN_ID].includes(item.id));
    game.pickups = game.pickups.filter(item => !item.storyScribeSupply);
    endlessDebugActive = false; endlessDebugDeck = null; endlessDebugState = {};
  }

  return Object.freeze({ update, handleInteract, debugSpawn, debugSpawnEndless, resetForRun, getSnapshot: () => Object.freeze({
    active: fightActive, spawned: bossState().scribeSpawned === true, defeated: bossState().scribeDefeated === true,
    hp: actor?.hp ?? bossState().scribeHp ?? BOSS_MAX_HP, maxHp: BOSS_MAX_HP,
    phaseTwo: bossState().phaseTwoStarted === true, blackSunRemaining: phaseTwoTimer,
    ghostsSpawned: bossState().ghostsSpawned || 0, bossId: actor?.id || BOSS_ID
  }), dispose });
}

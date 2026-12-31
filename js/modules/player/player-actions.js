import { isShieldFrontSource } from '../enemies/shield-soldier.js';
import { triggerPlayerPortraitReaction } from './player-state.js';
import { reportEnemyUnderFire } from '../enemies/enemy-perception.js';
import { isMeleeTargetReachable } from '../combat/melee-targeting.js';
import { getPlayerMuzzlePose, createPlayerProjectiles } from './player-combat.js';
import { getPlayerLogicalFloorY } from './player-floor-utils.js';
import { createEnemyAttackProjectiles } from '../enemies/enemy-attack-system.js';
import { findNextUnlockedWeapon, dropEmptyWeapon, dropWeapon as dropAnyWeapon } from '../weapons/weapon-inventory.js';
import { calculateThrownWeaponDamage, calculateThrownWeaponVelocity } from '../weapons/thrown-weapon-physics.js';
import { createConductiveNetwork } from '../world/conductive-network.js';
import { WORLD_PLATFORM_TYPES } from '../world/world-generation.js';
import { enemyTypes as DEFAULT_ENEMY_TYPES } from '../core/game-config.js';

/** Player combat and inventory commands. Dependencies are explicit; no game.js imports. */

const REDUCED_TESLA_DAMAGE_KINDS = new Set(['soldier', 'ss', 'shield', 'mutant', 'looper', 'geist', 'sniffer']);

/** Tesla Gun is less effective against infantry/mutants and stronger against machinery/Ubermutants. */
export function getTeslaDamageMultiplier(enemy, definitions = DEFAULT_ENEMY_TYPES) {
  const kind = definitions?.[enemy?.type]?.kind || enemy?.kind;
  if (kind === 'turret') return 1.25;
  if (kind === 'uber') return 1.5;
  if (REDUCED_TESLA_DAMAGE_KINDS.has(kind)) return 0.7;
  return 1;
}

/** Tesla deals exactly 1.25 HP per contact against the Scribe, independent of chain position. */
export function getTeslaHitDamage(enemy, baseDamage, definitions = DEFAULT_ENEMY_TYPES) {
  if (enemy?.storyBossManaged === true || enemy?.storyBossId === 'chapter1-scribe-boss' || enemy?.type === 14) return 1.25;
  return Math.max(0, Number(baseDamage) || 0) * getTeslaDamageMultiplier(enemy, definitions);
}

/** Trace a Tesla ray to the last unobstructed point before a world blocker. */
export function traceTeslaRayEndpoint(originX, originY, angle, maxDistance, isBlocked, stepSize = 10) {
  if (![originX, originY, angle, maxDistance, stepSize].every(Number.isFinite) ||
      maxDistance < 0 || stepSize <= 0 || typeof isBlocked !== 'function') {
    throw new TypeError('Tesla ray tracing requires finite geometry and a blocker callback');
  }
  const pointAt = distance => ({ x: originX + Math.cos(angle) * distance, y: originY + Math.sin(angle) * distance });
  let clearDistance = 0;
  for (let distance = Math.min(stepSize, maxDistance); distance <= maxDistance + 1e-6; distance = Math.min(maxDistance, distance + stepSize)) {
    const point = pointAt(distance);
    if (isBlocked(point.x, point.y)) {
      let low = clearDistance, high = distance;
      for (let i = 0; i < 10; i += 1) {
        const mid = (low + high) * .5;
        const probe = pointAt(mid);
        if (isBlocked(probe.x, probe.y)) high = mid;
        else low = mid;
      }
      const safeDistance = Math.max(0, low - 3);
      return Object.freeze({ ...pointAt(safeDistance), distance: safeDistance, blocked: true });
    }
    clearDistance = distance;
    if (distance >= maxDistance) break;
  }
  return Object.freeze({ ...pointAt(maxDistance), distance: maxDistance, blocked: false });
}
export function createPlayerActions({
  game,
  enemyTypes = DEFAULT_ENEMY_TYPES,
  ground = 590,
  width = 1280,
  randomRange = (min, max) => min + Math.random() * (max - min),
  visualRandomRange = (min, max) => min + Math.random() * (max - min),
  getPlayerBox,
  getBuildingFloorY,
  getPlayerMuzzlePose: muzzlePose = getPlayerMuzzlePose,
  createPlayerProjectiles: makePlayerProjectiles = createPlayerProjectiles,
  createEnemyAttackProjectiles: makeEnemyAttackProjectiles = createEnemyAttackProjectiles,
  isMeleeTargetReachable: canReachMeleeTarget = isMeleeTargetReachable,
  isShieldFrontSource: shieldFrontSource = isShieldFrontSource,
  findNextUnlockedWeapon: findNextWeapon = findNextUnlockedWeapon,
  dropEmptyWeapon: dropEmptyWeaponLegacy = dropEmptyWeapon,
  dropWeapon: dropWeaponFromInventory = dropAnyWeapon,
  segmentBlockedByWorld = () => false,
  damageEnemy = () => {},
  damageTeslaGenerator = () => false,
  damageRadioControlCenter = () => false,
  killEnemy = () => {},
  sfxLauncher = () => {},
  sfxPanzerLoad = () => {},
  sfxRocketFlight = () => {},
  sfxRailCannon = () => {},
  sfxShot = () => {},
  sfxSuppressedShot = () => {},
  sfxReloadStart = () => {},
  sfxEmptyClick = () => {},
  sfxTesla = () => {},
  sfxGeist = () => {},
  sfxKnifeDraw = () => {},
  sfxKnifeSwing = () => {},
  sfxKnifeHit = () => {},
  sfxBayonetSwing = () => {},
  sfxBayonetHit = () => {},
  tone = () => {},
  sweepTone = () => {},
  addParticles = () => {},
  dogPerceptionSystem,
  emitNoise = null,
  emitVisual = null,
  onStart = () => {},
  onEvent = () => {},
  setNotice = (message, duration = 3.5) => { game.notice = message; },
  makeTeslaArc: createTeslaArc
} = {}) {
  if (!game || !game.player || !Array.isArray(game.weapons)) {
    throw new TypeError('PlayerActions requires live game state');
  }

  const player = () => game.player;
  const damageEnemyWithFeedback = (enemy, damage, cause) => {
    const aliveBefore = !!enemy && !enemy.dead && !enemy.deathProcessed && Number(enemy.hp) > 0;
    const result = damageEnemy(enemy, damage, cause);
    if (aliveBefore && (enemy.dead || enemy.deathProcessed || Number(enemy.hp) <= 0)) {
      triggerPlayerPortraitReaction(player(), 'kill', .72);
    }
    return result;
  };
  const weapons = game.weapons;
  const markPlayerActivity = actor => {
    if (!actor) return;
    actor.idleTimer = 0; actor.idleGesture = null; actor.idleGestureTimer = 0; actor.idleGestureDuration = 0;
  };
  const publishPlayerNoise = event => {
    const actor = player();
    const payload = { ...event, source: 'player', buildingId: event.buildingId ?? actor.buildingId ?? null,
      floorIndex: event.floorIndex ?? actor.floorIndex ?? 0 };
    if (typeof emitNoise === 'function') emitNoise(payload);
    else dogPerceptionSystem?.emitNoise(payload);
  };
  const publishPlayerVisual = event => {
    if (typeof emitVisual === 'function') emitVisual({ ...event, source: 'player' });
  };

  function getAimAngle() {
    const keys = game.keys;
    const actor = player();
    if (keys.aimUp) return -Math.PI / 2;
    if (keys.aimDown) return Math.PI / 2;
    if (keys.aimUpDiag) return actor.facing === -1 ? -3 * Math.PI / 4 : -Math.PI / 4;
    if (keys.aimDownDiag) return actor.facing === -1 ? 3 * Math.PI / 4 : Math.PI / 4;
    if (game.mouseAimActive && game.mouseAim) {
      const pose = muzzlePose(actor, 0, game.weaponIndex);
      const dx = game.mouseAim.x - pose.pivotX;
      const dy = game.mouseAim.y - pose.pivotY;
      if (Math.hypot(dx, dy) > 18) return Math.atan2(dy, dx);
    }
    return actor.facing === -1 ? Math.PI : 0;
  }

  function makeTeslaArc(x1, y1, x2, y2) {
    if (typeof createTeslaArc === 'function') return createTeslaArc(x1, y1, x2, y2);
    const points = [{ x: x1, y: y1 }];
    const segments = 7;
    for (let index = 1; index < segments; index++) {
      const t = index / segments;
      points.push({
        x: x1 + (x2 - x1) * t + visualRandomRange(-13, 13),
        y: y1 + (y2 - y1) * t + visualRandomRange(-17, 17)
      });
    }
    points.push({ x: x2, y: y2 });
    game.visualFx.push({ kind: 'teslaArc', points, life: 0.17, max: 0.17 });
  }

  function fireTesla(originX, originY, angle) {
    const actor = player();
    const floor = getPlayerLogicalFloorY(actor, ground);
    const conductiveNetwork = createConductiveNetwork(game);
    const sourceContext = { buildingId: actor.buildingId ?? null, floorIndex: actor.floorIndex || 0, floorY: floor };
    const candidates = game.enemies
      .filter(enemy => !enemy.dead && Math.abs((enemy.floorY ?? ground) - floor) < 65)
      .map(enemy => {
        const tx = enemy.x + enemy.w * 0.5;
        const ty = enemy.y - enemy.h * 0.53;
        const dx = tx - originX;
        const dy = ty - originY;
        const dist = Math.hypot(dx, dy);
        const targetAngle = Math.atan2(dy, dx);
        const diff = Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle));
        const projection = dx * Math.cos(angle) + dy * Math.sin(angle);
        const perp = Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle));
        const direct = !segmentBlockedByWorld(originX, originY, tx, ty, floor);
        const conductivePath = direct ? null : conductiveNetwork.findPath(
          { x: originX, y: originY }, { x: tx, y: ty },
          { fromContext: sourceContext, toContext: { buildingId: enemy.buildingId ?? null,
            floorIndex: enemy.floorIndex ?? actor.floorIndex ?? 0, floorY: enemy.floorY ?? floor } });
        return { enemy, tx, ty, dist, projection, perp, diff, direct, conductivePath };
      })
      .filter(item => item.dist < 370 && item.projection > 10 && Math.abs(item.diff) < 0.62 &&
        item.perp < 105 && (item.direct || item.conductivePath))
      .sort((a, b) => a.projection - b.projection);

    const generatorCandidates = (game.obstacles || [])
      .filter(obstacle => ['tesla_generator', 'radio_control_center'].includes(obstacle.type) && !obstacle.dead &&
        Math.abs((obstacle.floorY ?? ground) - floor) < 65)
      .map(generator => {
        const tx = generator.x + generator.w * .5;
        const ty = generator.type === 'radio_control_center'
          ? generator.y + generator.h * .5
          : (generator.floorY ?? ground) - (generator.h || 108) * .54;
        const dx = tx - originX, dy = ty - originY;
        const dist = Math.hypot(dx, dy);
        const projection = dx * Math.cos(angle) + dy * Math.sin(angle);
        const perp = Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle));
        return { generator, tx, ty, dist, projection, perp };
      })
      .filter(item => item.dist < 370 && item.projection > 10 && item.perp < 72 &&
        !segmentBlockedByWorld(originX, originY, item.tx, item.ty, floor, item.generator, null, 0, 0, item.generator.buildingId))
      .sort((a, b) => a.projection - b.projection);

    const lightCandidates = (game.obstacles || [])
      .filter(obstacle => ['searchlight', 'searchlight_arc', 'spotlight', 'projector'].includes(obstacle.type) && !obstacle.dead &&
        Math.abs((obstacle.floorY ?? floor) - floor) < 85)
      .map(light => {
        const tx = light.x + light.w * .5;
        const ty = Number.isFinite(light.y) ? light.y + light.h * .42 : ground - light.h * .56;
        const dx = tx - originX, dy = ty - originY;
        const dist = Math.hypot(dx, dy);
        const projection = dx * Math.cos(angle) + dy * Math.sin(angle);
        const perp = Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle));
        return { light, tx, ty, dist, projection, perp };
      })
      .filter(item => item.dist < 390 && item.projection > 8 && item.perp < 82 &&
        !segmentBlockedByWorld(originX, originY, item.tx, item.ty, floor, item.light))
      .sort((a, b) => a.projection - b.projection);

    const firstGenerator = generatorCandidates[0];
    const firstLight = lightCandidates[0];
    const nearestNonLight = Math.min(firstGenerator?.projection ?? Infinity, candidates[0]?.projection ?? Infinity);
    if (firstLight && firstLight.projection < nearestNonLight) {
      makeTeslaArc(originX, originY, firstLight.tx, firstLight.ty);
      firstLight.light.dead = true; firstLight.light.hp = 0; firstLight.light.deadTimer = 1.2;
      game.score += 35; game.notice = 'ПРОЖЕКТОР УНИЧТОЖЕН ТЕСЛА-РАЗРЯДОМ';
      addParticles(firstLight.tx, firstLight.ty, '#8deeff', 22);
      addParticles(firstLight.tx, firstLight.ty, '#f6d08a', 9);
      game.visualFx.push({ kind: 'searchlightBreak', x: firstLight.tx, y: firstLight.ty, life: .62, max: .62, radius: 52 });
      sfxTesla(); return;
    }
    const generatorFirst = !!firstGenerator && firstGenerator.projection <= (candidates[0]?.projection ?? Infinity);
    if (generatorFirst) {
      makeTeslaArc(originX, originY, firstGenerator.tx, firstGenerator.ty);
      if (firstGenerator.generator.type === 'radio_control_center') damageRadioControlCenter(firstGenerator.generator, { kind: 'tesla', damage: weapons[6].damage });
      else damageTeslaGenerator(firstGenerator.generator, { kind: 'tesla', damage: weapons[6].damage });
      addParticles(firstGenerator.tx, firstGenerator.ty, '#8deeff', 9);
      sfxTesla();
      return;
    }

    const chain = [];
    if (candidates.length) chain.push(candidates[0]);
    while (chain.length < 3 && chain.length < candidates.length) {
      const lastTarget = chain[chain.length - 1];
      const next = candidates.find(item => {
        if (chain.some(existing => existing.enemy === item.enemy) ||
            Math.hypot(item.tx - lastTarget.tx, item.ty - lastTarget.ty) >= 210) return false;
        if (!segmentBlockedByWorld(lastTarget.tx, lastTarget.ty, item.tx, item.ty, floor)) return true;
        const path = conductiveNetwork.findPath({ x: lastTarget.tx, y: lastTarget.ty }, { x: item.tx, y: item.ty }, {
          fromContext: { buildingId: lastTarget.enemy.buildingId ?? null,
            floorIndex: lastTarget.enemy.floorIndex ?? actor.floorIndex ?? 0, floorY: lastTarget.enemy.floorY ?? floor },
          toContext: { buildingId: item.enemy.buildingId ?? null,
            floorIndex: item.enemy.floorIndex ?? actor.floorIndex ?? 0, floorY: item.enemy.floorY ?? floor }
        });
        if (path) item.chainPath = path;
        return !!path;
      });
      if (!next) break;
      chain.push(next);
    }

    let from = { x: originX, y: originY };
    if (!chain.length) {
      const end = traceTeslaRayEndpoint(originX, originY, angle, 230,
        (x, y) => segmentBlockedByWorld(originX, originY, x, y, floor), 8);
      // A beam stops a few pixels in front of opaque geometry. It never paints
      // an electrical arc through masonry, closed doors or solid machinery.
      makeTeslaArc(from.x, from.y, end.x, end.y);
      addParticles(end.x, end.y, end.blocked ? '#d5e0dc' : '#8deeff', end.blocked ? 3 : 5);
      if (end.blocked) game.visualFx.push({ kind: 'teslaArcImpact', x: end.x, y: end.y, life: .12, max: .12, radius: 9 });
    }
    chain.forEach((target, index) => {
      const path = target.chainPath || (index === 0 ? target.conductivePath : null);
      if (path?.length) {
        for (const conductor of path) {
          makeTeslaArc(from.x, from.y, conductor.x, conductor.y);
          from = { x: conductor.x, y: conductor.y };
        }
      }
      makeTeslaArc(from.x, from.y, target.tx, target.ty);
      const enemy = target.enemy;
      if (enemy.type === 12 && shieldFrontSource(enemy, from.x)) {
        enemy.shieldFlash = 0.28;
        addParticles(target.tx, target.ty, '#fff0ad', 9);
        addParticles(target.tx, target.ty, '#9ba9a5', 5);
        game.visualFx.push({ kind: 'shieldImpact', x: target.tx, y: target.ty - 28,
          returnedToPlayer: false, life: 0.28, max: 0.28 });
        tone(510, 0.075, 'square', 0.035);
        setNotice('ЭЛЕКТРИЧЕСТВО ОТСКОЧИЛО ОТ ЩИТА', 2);
      } else {
        const baseDamage = index === 0 ? weapons[6].damage : 1.1;
        reportEnemyUnderFire(enemy, game.player, { duration: 4.5 });
        damageEnemyWithFeedback(enemy, getTeslaHitDamage(enemy, baseDamage, enemyTypes), 'tesla');
        enemy.hit = 0.14;
        // The beam must remain on the same enemy for 2.5 seconds before a
        // single stun is earned. All subsequent contacts apply a movement slow
        // instead of repeatedly resetting the enemy's action state.
        const now = Number.isFinite(game.gameClock) ? game.gameClock : 0;
        const lastHit = Number(enemy.teslaLastHitTime);
        const exposureGap = Number.isFinite(lastHit) ? Math.max(0, now - lastHit) : Infinity;
        if (!Number.isFinite(lastHit) || exposureGap > 0.62) {
          enemy.teslaExposureTime = 0;
        } else {
          enemy.teslaExposureTime = (enemy.teslaExposureTime || 0) + exposureGap;
        }
        enemy.teslaLastHitTime = now;
        enemy.teslaSlowTimer = Math.max(enemy.teslaSlowTimer || 0, 0.72);
        if (!enemy.teslaStunDelivered && (enemy.teslaExposureTime || 0) >= 2.5) {
          enemy.stun = Math.max(enemy.stun || 0, 0.72);
          enemy.teslaStunDelivered = true;
          game.notice = 'ТЕСЛА-РАЗРЯД ОГЛУШИЛ ЦЕЛЬ · ДАЛЬШЕ ТОЛЬКО ЗАМЕДЛЕНИЕ';
        }
        addParticles(target.tx, target.ty, '#8deeff', 7);
      }
      from = { x: target.tx, y: target.ty };
    });
    if (chain.length) {
      addParticles(originX, originY, '#a4f7ff', 7);
      sfxTesla();
    } else {
      tone(310, 0.045, 'sine', 0.012);
    }
  }

  function shoot() {
    if (game.state === 'start') { onStart(); return; }
    const actor = player();
    const weaponIndex = game.weaponIndex;
    const attackCooldown = game.attackCooldown;
    if (game.state !== 'playing' || attackCooldown > 0 || actor.reloadTimer > 0 ||
      (weaponIndex === 4 && actor.panzerLoadTimer > 0)) return;
    markPlayerActivity(actor);
    const weapon = weapons[weaponIndex];
    if (weapon.ammo <= 0) {
      if ((actor.emptyClickCooldown || 0) <= 0) {
        sfxEmptyClick(weaponIndex);
        actor.emptyClickCooldown = .22;
      }
      if (weaponIndex !== 4 && weaponIndex !== 5) reload();
      else melee();
      return;
    }
    weapon.ammo--;
    game.attackCooldown = weapon.rate;
    actor.fireAnim = 0.18;
    actor.weaponRecoil = Math.max(Number(actor.weaponRecoil) || 0, [0.85, 1.05, 1.42, 1.2][weaponIndex] || 1.1);
    triggerPlayerPortraitReaction(actor, weapon.ammo <= 1 ? 'lowAmmo' : 'fire', weapon.ammo <= 1 ? .42 : .18);
    const suppressedLuger = weaponIndex === 0 && weapon.suppressed === true;
    if (weaponIndex === 4) { sfxLauncher(); sfxRocketFlight(); }
    else if (weaponIndex === 5) sfxRailCannon();
    else if (suppressedLuger) sfxSuppressedShot();
    else sfxShot(weaponIndex);

    // Gunfire is propagated through the perception event bus below. Do not
    // write the player's exact position directly into every nearby soldier:
    // hearing should create an investigation point, not instant visual alert.

    if (weaponIndex !== 5) tone(
      weaponIndex === 2 ? 145 : weaponIndex === 4 ? 65 : weaponIndex === 1 ? 190 : 250,
      0.055, 'square', suppressedLuger ? 0.003 : 0.018
    );
    const angle = getAimAngle();
    const muzzlePose = muzzlePoseFor(actor, angle, weaponIndex);
    const { pivotX, pivotY, originX, originY } = muzzlePose;
    const soundFloor = actor.onGround && Number.isFinite(actor.y)
      ? actor.y : getBuildingFloorY(ground, actor.floorIndex || 0);
    const gunshotRadius = suppressedLuger ? 205 : weaponIndex === 4 || weaponIndex === 5 ? 920
      : weaponIndex === 6 ? 780 : weaponIndex === 2 ? 740 : 640;
    // Dogs localize the shooter, not a muzzle point that can sit high above the
    // floor or beyond a doorway. This makes nearby shots perceptible in every pose.
    publishPlayerNoise({
      x: actor.x + actor.w * .5, y: actor.y - 36, floorY: soundFloor,
      radius: gunshotRadius, kind: suppressedLuger ? 'suppressed-gunfire' : weaponIndex === 4 ? 'panzerfaust' : weaponIndex === 5 ? 'rail-shot' : 'gunfire',
      level: suppressedLuger ? 28 : 100, life: suppressedLuger ? 1.65 : 3.6, suppressed: suppressedLuger
    });
    publishPlayerVisual({ x: originX, y: originY, floorY: soundFloor, kind: 'muzzle-flash', level: suppressedLuger ? 12 : 100, life: suppressedLuger ? .12 : .7 });
    onEvent('shot', { weapon: weaponIndex, x: originX, y: originY, floorY: soundFloor });
    game.muzzleFlashes.push({ x: originX, y: originY, angle, weapon: weaponIndex, suppressed: suppressedLuger, life: 0.13, max: 0.13 });
    if (![4, 5, 6].includes(weaponIndex) && game.visualFx.length < 90) {
      game.visualFx.push({
        kind: 'casing', weapon: weaponIndex,
        x: pivotX - actor.facing * 3, y: pivotY + 2,
        vx: -actor.facing * visualRandomRange(weaponIndex === 2 ? 2.1 : 1.1, weaponIndex === 2 ? 3.8 : 2.5),
        vy: -visualRandomRange(2.5, weaponIndex === 2 ? 5.2 : 4.1), spin: visualRandomRange(8, 15),
        rot: visualRandomRange(0, 6), life: 0.82, max: 0.82,
        floorY: soundFloor, bounceCount: 0, casingScale: weaponIndex === 2 ? 1.35 : weaponIndex === 3 ? 1.15 : 1,
        casingTint: weaponIndex === 3 ? '#c29a52' : weaponIndex === 2 ? '#c98e43' : '#e3bd62'
      });
    }
    if (weaponIndex === 6) {
      fireTesla(originX, originY, angle);
    } else {
      const shots = makePlayerProjectiles({
        weapon, weaponIndex, player: actor, angle, groundY: ground,
        randomRange, maxCount: 90 - game.bullets.length
      });
      game.bullets.push(...shots);
    }
    if (weaponIndex === 4) {
      addParticles(originX, originY, '#ffdb8a', 8);
      actor.panzerLoadTimer = weapon.ammo > 0 ? 0.46 : 0;
      if (actor.panzerLoadTimer > 0) sfxPanzerLoad();
    }
    if (weaponIndex === 5) {
      addParticles(originX, originY, '#d8f4ff', 14);
      game.visualFx.push({ kind: 'railBeam', x: originX, y: originY, angle, life: 0.18, max: 0.18 });
    }
    if (weaponIndex === 6) addParticles(originX, originY, '#8deeff', 9);
    if (weapon.ammo === 0 && weaponIndex !== 4 && weaponIndex !== 5) reload();
  }

  function muzzlePoseFor(actor, angle, weaponIndex) {
    return muzzlePose(actor, angle, weaponIndex);
  }

  function toggleMeleeWeapon() {
    const actor = player();
    if (game.state !== 'playing') return false;
    if (!actor.hasCombatKnife) {
      setNotice('БОЕВОЙ НОЖ НЕ НАЙДЕН · SS МОГУТ ЕГО УРОНИТЬ');
      return false;
    }
    markPlayerActivity(actor);
    actor.meleeMode = actor.meleeMode === 'knife' ? 'fist' : 'knife';
    actor.knifeComboStep = 0;
    actor.knifeComboTimer = 0;
    if (actor.meleeMode === 'knife') sfxKnifeDraw();
    else tone(185, .055, 'triangle', .025);
    setNotice(actor.meleeMode === 'knife' ? 'БОЕВОЙ НОЖ В РУКЕ · B — КУЛАКИ'
      : 'КУЛАКИ · B — БОЕВОЙ НОЖ');
    return true;
  }

  function melee() {
    const actor = player();
    if (game.state !== 'playing' || game.meleeCooldown > 0) return;
    markPlayerActivity(actor);
    const bayonetMode = actor.hasMp43Bayonet === true && game.weaponIndex === 3 && !actor.weaponThrown;
    const knifeMode = !bayonetMode && actor.hasCombatKnife === true && actor.meleeMode === 'knife';
    const bladeMode = knifeMode || bayonetMode;
    let comboStep = 0;
    if (bayonetMode) {
      actor.knifeComboStep = 0; actor.knifeComboTimer = 0;
      game.meleeCooldown = .58; actor.meleeAnimKind = 'bayonet'; actor.meleeComboStep = 0;
      sfxBayonetSwing();
    } else if (knifeMode) {
      comboStep = actor.knifeComboTimer > 0 ? (actor.knifeComboStep % 3) + 1 : 1;
      actor.knifeComboStep = comboStep;
      actor.knifeComboTimer = .82;
      game.meleeCooldown = comboStep === 3 ? .48 : .39;
      actor.meleeAnimKind = 'knife';
      actor.meleeComboStep = comboStep;
      sfxKnifeSwing(comboStep);
    } else {
      actor.knifeComboStep = 0;
      actor.knifeComboTimer = 0;
      game.meleeCooldown = 0.58;
      actor.meleeAnimKind = 'fist';
      actor.meleeComboStep = 0;
      tone(125, 0.08, 'square', 0.035);
    }
    actor.meleeAnim = 0.34;
    triggerPlayerPortraitReaction(actor, bladeMode ? 'bayonet' : 'melee', .34);
    actor.meleeCooldownAnim = 0.34;
    const meleeFloor = actor.onGround && Number.isFinite(actor.y) ? actor.y
      : getBuildingFloorY(ground, actor.floorIndex || 0);
    const baseRadius = bayonetMode ? 210 : knifeMode ? 175 : 150;
    publishPlayerNoise({ x: actor.x + actor.w * .5, y: actor.y - 36, floorY: meleeFloor,
      radius: baseRadius, kind: bladeMode ? (bayonetMode ? 'bayonet-swing' : 'knife-swing') : 'melee', level: bayonetMode ? 36 : knifeMode ? 31 : 26, life: .9 });
    publishPlayerVisual({ x: actor.x + actor.w * .5 + (actor.facing || 1) * (knifeMode ? 42 : 34),
      y: actor.y - 44, floorY: meleeFloor, kind: bladeMode ? (bayonetMode ? 'bayonet-swing' : 'knife-swing') : 'melee-swing',
      level: knifeMode ? 34 : 24, life: .32 });
    const reachDistance = bayonetMode ? 168 : knifeMode ? (comboStep === 3 ? 140 : 124) : 105;
    const reach = actor.facing === 1 ? actor.x + actor.w : actor.x - reachDistance;
    const playerFloor = getBuildingFloorY(ground, actor.floorIndex || 0);
    const light = game.obstacles.find(item => ['searchlight','searchlight_arc'].includes(item.type) && !item.dead &&
      Math.abs((item.x + item.w * 0.5) - (actor.x + actor.w * 0.5)) < 112 &&
      Math.abs((ground - item.h) - playerFloor) < 220);
    if (light) {
      light.dead = true;
      game.score += 35;
      setNotice('ПРОЖЕКТОР РАЗБИТ УДАРОМ');
      addParticles(light.x + light.w * 0.5, ground - light.h + 24, '#ffcf78', 22);
      game.visualFx.push({ kind: 'blast', x: light.x + light.w * 0.5,
        y: ground - light.h + 24, life: 0.42, max: 0.42, radius: 54 });
      tone(82, 0.18, 'sawtooth', 0.05);
      sweepTone(260, 65, 0.2, 'triangle', 0.025);
      return;
    }

    // The Tesla lab coils are destructible by either melee stance. Keep the
    // same floor/range/line-of-sight checks as ordinary close combat so the
    // generator cannot be damaged through a wall or from another storey.
    const generator = game.obstacles.find(item => item?.type === 'tesla_generator' && !item.dead &&
      Math.abs((item.floorY ?? ground) - playerFloor) < 62 &&
      (actor.facing === 1
        ? item.x + item.w > actor.x + actor.w - 8 && item.x < actor.x + actor.w + (bladeMode ? 168 : 116)
        : item.x < actor.x + 8 && item.x + item.w > actor.x - (bladeMode ? 168 : 116)) &&
      !segmentBlockedByWorld(actor.x + actor.w * .5, actor.y - 42,
        item.x + item.w * .5, (item.floorY ?? playerFloor) - item.h * .54, playerFloor, item));
    if (generator) {
      damageTeslaGenerator(generator, { kind: 'melee', damage: bayonetMode ? 2.25 : knifeMode ? 1.8 : 1.25 });
      addParticles(generator.x + generator.w * .5,
        (generator.floorY ?? playerFloor) - generator.h * .54, '#8deeff', 8);
      tone(96, .12, 'sawtooth', .045);
      return;
    }

    const target = game.enemies.find(enemy => !enemy.dead &&
      (actor.facing === 1
        ? enemy.x > actor.x + 12 && enemy.x < reach + (bladeMode ? (bayonetMode ? 126 : 98) : 75)
        : enemy.x < actor.x - 8 && enemy.x + enemy.w > reach - (bladeMode ? (bayonetMode ? 48 : 30) : 20)) &&
      canReachMeleeTarget({ player: actor, enemy, playerFloor, facing: actor.facing, segmentBlockedByWorld }));
    if (!target) return;

    const applyBladeHit = () => {
      const bladeDamage = bayonetMode ? 3 : 2;
      damageEnemyWithFeedback(target, bladeDamage, bayonetMode ? 'bayonet' : 'knife');
      target.hit = 0.24;
      if (target.type === 7) {
        target.dogState = 'recover'; target.dogRecover = .9; target.dogLatch = 0; target.dogWindup = 0;
        target.x += actor.facing * 66; target.y = target.floorY ?? ground;
      }
      if (bayonetMode) sfxBayonetHit(); else sfxKnifeHit();
      const targetX = target.x + target.w * .5;
      const targetY = target.y - (target.type === 11 ? 82 : 48);
      addParticles(targetX, targetY, '#d7e1d7', 9 + comboStep * 2);
      game.visualFx.push({ kind: bayonetMode ? 'bayonetHit' : 'knifeHit', x: targetX, y: targetY, step: comboStep, life: .28, max: .28 });
      setNotice(bayonetMode ? 'ШТЫК MP-43 · УРОН 3' : `БОЕВОЙ НОЖ · КОМБО ${comboStep}/3 · УРОН 2`);
    };

    if (target.type === 12) {
      const sourceX = actor.x + actor.w * 0.5;
      if (shieldFrontSource(target, sourceX)) {
        target.shieldFlash = 0.28;
        const facing = Math.sign(target.lookDir || -1);
        const impactX = target.x + target.w * 0.5 + facing * 34;
        const impactY = target.y - 54;
        game.visualFx.push({ kind: 'shieldImpact', x: impactX, y: impactY,
          angle: facing > 0 ? 0 : Math.PI, returnedToPlayer: false, life: 0.3, max: 0.3 });
        addParticles(impactX, impactY, '#fff0ad', 9);
        addParticles(impactX, impactY, '#9ba9a5', 5);
        if (bladeMode) { if (bayonetMode) sfxBayonetHit(); else sfxKnifeHit(); } else tone(510, 0.075, 'square', 0.04);
        setNotice('УДАР ОТСКОЧИЛ ОТ ЩИТА · ОБОЙДИТЕ СЗАДИ');
      } else if (bladeMode) {
        applyBladeHit();
      } else {
        damageEnemyWithFeedback(target, 2, 'melee');
        target.hit = 0.22;
        target.stun = 0.28;
        addParticles(target.x + target.w * 0.5, target.y - 55, '#d6d8c7', 10);
        setNotice('ЩИТОНОСЕЦ ПОЛУЧИЛ УДАР СО СПИНЫ');
        tone(92, 0.09, 'sawtooth', 0.035);
      }
      return;
    }
    if (bladeMode) {
      applyBladeHit();
      return;
    }
    if (target.type === 11) {
      const side = Math.sign((actor.x + actor.w * 0.5) - (target.x + target.w * 0.5)) || 1;
      const back = side !== Math.sign(target.lookDir || 1);
      damageEnemyWithFeedback(target, back ? 2 : 1, 'melee');
      target.hit = 0.22;
      target.stun = back ? 0 : 0.18;
      setNotice(back ? 'УДАР В СПИНУ UBERMUTANT · ДВОЙНОЙ УРОН' : 'УДАР ПО UBERMUTANT');
      addParticles(target.x + target.w * 0.5, target.y - 82,
        back ? '#ffd27a' : '#b8a58a', back ? 12 : 7);
      if (back) game.visualFx.push({ kind: 'uberBackstab', x: target.x + target.w * 0.5,
        y: target.y - 90, life: 0.3, max: 0.3 });
      return;
    }
    if (target.type === 7) {
      const latched = target.dogState === 'latched';
      damageEnemyWithFeedback(target, latched ? 2 : 1, 'melee');
      target.stun = latched ? 0.95 : 0.55;
      target.dogState = 'recover';
      target.dogRecover = 0.9;
      target.dogLatch = 0;
      target.dogWindup = 0;
      target.x += actor.facing * 82;
      target.y = target.floorY ?? ground;
      target.hit = 0.3;
      game.score += 5;
      setNotice(latched ? 'ОВЧАРКА ОТБРОШЕНА · ДВОЙНОЙ УРОН' : 'ОВЧАРКА ОТБРОШЕНА УДАРОМ');
      addParticles(target.x + 30, target.y - 30, '#c5a77b', 14);
      tone(92, 0.12, 'sawtooth', 0.045);
      return;
    }
    if (target.type === 5 || target.type === 6) {
      damageEnemyWithFeedback(target, 1, 'melee');
      target.hit = 0.18;
      setNotice('УДАР ПО КОРПУСУ ТУРЕЛИ · ОГЛУШЕНИЯ НЕТ');
      addParticles(target.x + target.w * .5, target.y - 42, '#d1bd77', 7);
      return;
    }
    if (target.type < 3) {
      killEnemy(target, 'melee');
      triggerPlayerPortraitReaction(actor, 'kill', .72);
    } else {
      target.stun = 1.25;
      target.aim = 0;
      target.attackPending = false;
      target.charging = false;
      target.diving = false;
      setNotice('ВРАГ ОГЛУШЁН · 1,25 СЕК');
      addParticles(target.x + 20, target.y - 45, '#d1bd77', 8);
    }
  }

  function reload() {
    const actor = player();
    if (game.state !== 'playing' || actor.reloadTimer > 0) return;
    markPlayerActivity(actor);
    const weapon = weapons[game.weaponIndex];
    if (weapon.ammo >= weapon.mag || weapon.reloads <= 0 || game.weaponIndex === 4 || game.weaponIndex === 5) {
      if ((actor.emptyClickCooldown || 0) <= 0) {
        sfxEmptyClick(game.weaponIndex);
        actor.emptyClickCooldown = .22;
      }
      setNotice('НЕТ ПАТРОНОВ — НАЖМИ X, ЧТОБЫ ВЫБРОСИТЬ ОРУЖИЕ');
      return;
    }
    weapon.reloads--;
    actor.reloadAnim = 0.82;
    triggerPlayerPortraitReaction(actor, 'reload', .5);
    actor.reloadTarget = game.weaponIndex;
    actor.reloadTimer = 0.82;
    sfxReloadStart(game.weaponIndex);
    const floorY = actor.onGround && Number.isFinite(actor.y) ? actor.y
      : getBuildingFloorY(ground, actor.floorIndex || 0);
    publishPlayerNoise({ x: actor.x + actor.w * .5, y: actor.y - 35, floorY,
      radius: 260, kind: 'reload', level: 32, life: 1.6 });
    publishPlayerVisual({ x: actor.x + actor.w * .5, y: actor.y - 42, floorY,
      kind: 'weapon-handling', level: 24, life: .55 });
    tone(340, 0.14, 'triangle', 0.025);
    setNotice('ПЕРЕЗАРЯДКА…');
  }

  function throwWeapon() {
    const actor = player();
    const weaponIndex = game.weaponIndex;
    const weapon = weapons[weaponIndex];
    if (game.state !== 'playing' || !weapon || typeof dropWeaponFromInventory !== 'function') return false;
    const speed = Math.max(Math.abs(Number(game.worldSpeed) || 0), Math.abs(Number(actor.vx) || 0));
    const ammo = Math.max(0, Math.floor(Number(weapon.ammo) || 0));
    const reserve = Math.max(0, Math.floor(Number(weapon.reloads) || 0));
    const payload = dropWeaponFromInventory({ weapon, weaponIndex, unlocked: game.unlocked, player: actor });
    if (!payload) return false;
    markPlayerActivity(actor);
    actor.throwAnim = 0.32;
    const direction = actor.facing || 1;
    const velocity = calculateThrownWeaponVelocity(speed, direction);
    const floorY = actor.onGround && Number.isFinite(actor.y) ? actor.y
      : getBuildingFloorY(ground, actor.floorIndex || 0);
    const dimensions = [[25,10],[34,11],[29,17],[38,12],[44,16],[47,7],[37,18]][weaponIndex] || [30,12];
    game.bullets.push({
      kind: 'thrownWeapon', weaponIndex, ammo: payload.ammo ?? ammo, reloads: payload.reloads ?? reserve,
      x: actor.x + (direction > 0 ? actor.w + 4 : -4), y: actor.y - 46,
      vx: velocity.vx, vy: velocity.vy, gravity: .14, spin: direction * (7.5 + velocity.speedRatio * 4.5),
      angle: direction > 0 ? 0 : Math.PI, w: dimensions[0], h: dimensions[1],
      damage: calculateThrownWeaponDamage(weaponIndex, speed), speedAtThrow: speed,
      color: weapon.color || '#b6bfc0', life: 2.4, type: weaponIndex, floorY, thrown: true,
      pickupCreated: false, buildingId: actor.buildingId ?? null, floorIndex: actor.floorIndex || 0
    });
    const nextWeapon = findNextWeapon(weaponIndex, 1, game.unlocked);
    if (nextWeapon >= 0) {
      game.weaponIndex = nextWeapon;
      actor.weaponThrown = false;
      triggerPlayerPortraitReaction(actor, 'weaponChange', .42);
    }
    setNotice(`БРОШЕНО: ${weapon.name} · УРОН ${calculateThrownWeaponDamage(weaponIndex, speed).toFixed(1)}`);
    publishPlayerNoise({ x: actor.x + actor.w * .5, y: actor.y - 42, floorY,
      radius: 310, kind: 'weapon-throw', level: 44, life: 1.4 });
    publishPlayerVisual({ x: actor.x + actor.w * .5 + direction * 34, y: actor.y - 48, floorY,
      kind: 'weapon-throw', level: 42, life: .42 });
    tone(180, 0.12, 'triangle', 0.05);
    return true;
  }

  function throwStone() {
    const actor = player();
    if (game.state !== 'playing') return false;
    const now = Number(game.gameClock) || 0;
    if (now - (actor.lastStoneAt ?? -10) < 1.05) return false;
    actor.lastStoneAt = now;
    markPlayerActivity(actor);
    const direction = actor.facing || 1;
    actor.stoneThrowAnim = 0.42;
    triggerPlayerPortraitReaction(actor, 'stoneThrow', .42);
    actor.stoneThrowFacing = direction;
    // The stone is attached to the palm during the wind-up. The projectile
    // system releases it only when the throwing arm reaches the forward snap.
    const handX = actor.x + actor.w * .5;
    const handY = actor.y - (actor.crouch ? 43 : 66);
    const floorY = actor.onGround && Number.isFinite(actor.y) ? actor.y : getBuildingFloorY(ground, actor.floorIndex || 0);
    game.bullets.push({ kind: 'thrownStone', type: 'thrownStone', x: handX, y: handY,
      vx: 0, vy: 0, gravity: .28, w: 11, h: 9, angle: direction * -.35, spin: direction * 8.5,
      floorY, life: 3.2, damage: 0, bounces: 0, decoy: true, landed: false,
      launched: false, releaseDelay: .32, launchFacing: direction });
    publishPlayerNoise({ x: handX, y: handY, floorY, radius: 95, kind: 'stone-throw', level: 18, life: .65 });
    publishPlayerVisual({ x: handX, y: handY, floorY, kind: 'stone-throw', level: 12, life: .18 });
    tone(155, .09, 'triangle', .028);
    tone(238, .07, 'sine', .016);
    setNotice('КАМЕНЬ БРОШЕН · ОТВЛЕКАЮЩИЙ ШУМ', 1.8);
    return true;
  }

  function throwGrenade() {
    const actor = player();
    if (game.state !== 'playing' || actor.grenades <= 0) return;
    markPlayerActivity(actor);
    actor.grenades--;
    actor.grenadeThrowAnim = 0.48;
    const direction = actor.facing || 1;
    const handX = direction > 0 ? actor.x + actor.w + 5 : actor.x - 5;
    const handY = actor.y - (actor.crouch ? 31 : 52);
    const logicalFloorY = getBuildingFloorY(ground, actor.floorIndex || 0);
    // When the player is standing on a raised platform, actor.y is the real
    // contact surface. floorIndex is only a coarse storey label and can point
    // at a building floor hundreds of pixels below the platform.
    const platformTypes = new Set(WORLD_PLATFORM_TYPES);
    const supportPlatform = actor.onGround && Array.isArray(game.obstacles)
      ? game.obstacles.find(obstacle => !obstacle.dead && platformTypes.has(obstacle.type) &&
        Number.isFinite(obstacle.platformY) && obstacle.id != null &&
        actor.x + actor.w > obstacle.x + 8 && actor.x < obstacle.x + obstacle.w - 8 &&
        Math.abs(actor.y - obstacle.platformY) <= 4)
      : null;
    const floorY = actor.onGround && Number.isFinite(actor.y) ? actor.y : logicalFloorY;
    const supportPlatformId = supportPlatform?.id ?? actor.verticalPlatformId ?? null;
    game.enemyBullets.push({
      type: 'playergrenade', x: handX, y: handY, vx: direction * 9.2,
      vy: -10.4, gravity: 0.34, r: 8, life: 2.15, fuse: 1.72, bounces: 0,
      floorY, fallbackFloorY: supportPlatform ? ground : logicalFloorY, supportPlatformId, touchedGround: false
    });
    triggerPlayerPortraitReaction(actor, 'grenadeThrow', .42);
    setNotice('ГРАНАТА БРОШЕНА · ВЗРЫВ ЧЕРЕЗ 1,7 С');
    publishPlayerNoise({ x: handX, y: handY, floorY, radius: 390, kind: 'grenade', level: 72, life: 1.8 });
    publishPlayerVisual({ x: handX, y: handY, floorY, kind: 'grenade-throw', level: 58, life: .8 });
    tone(160, 0.1, 'triangle', 0.05);
    tone(95, 0.14, 'sine', 0.025);
  }

  function selectWeapon(index) {
    if (game.state !== 'playing' || !Number.isInteger(index) || index < 0 || index >= weapons.length) return;
    if (!game.unlocked[index]) {
      setNotice('ЭТО ОРУЖИЕ ЕЩЁ НЕ НАЙДЕНО', 2.4);
      return;
    }
    game.weaponIndex = index;
    player().weaponThrown = false;
    triggerPlayerPortraitReaction(player(), 'weaponChange', .42);
    setNotice(weapons[index].name);
  }

  function cycle(direction) {
    const next = findNextWeapon(game.weaponIndex, direction, game.unlocked);
    if (next < 0) {
      player().weaponThrown = true;
      setNotice('НЕТ ДОСТУПНОГО ОРУЖИЯ');
      return;
    }
    selectWeapon(next);
  }

  return Object.freeze({
    getAimAngle,
    makeTeslaArc,
    fireTesla,
    shoot,
    melee,
    toggleMeleeWeapon,
    reload,
    throwWeapon,
    throwStone,
    throwGrenade,
    selectWeapon,
    cycle
  });
}

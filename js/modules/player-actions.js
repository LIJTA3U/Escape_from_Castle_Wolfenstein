import { isShieldFrontSource } from './shield-soldier.js';
import { reportEnemyUnderFire } from './enemy-perception.js';
import { isMeleeTargetReachable } from './melee-targeting.js';
import { getPlayerMuzzlePose, createPlayerProjectiles } from './player-combat.js';
import { createEnemyAttackProjectiles } from './enemy-attack-system.js';
import { findNextUnlockedWeapon, dropEmptyWeapon } from './weapon-inventory.js';
import { enemyTypes as DEFAULT_ENEMY_TYPES } from './game-config.js';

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
  dropEmptyWeapon: dropWeapon = dropEmptyWeapon,
  segmentBlockedByWorld = () => false,
  damageEnemy = () => {},
  damageTeslaGenerator = () => false,
  killEnemy = () => {},
  sfxLauncher = () => {},
  sfxPanzerLoad = () => {},
  sfxRocketFlight = () => {},
  sfxRailCannon = () => {},
  sfxShot = () => {},
  sfxReloadStart = () => {},
  sfxEmptyClick = () => {},
  sfxTesla = () => {},
  sfxGeist = () => {},
  tone = () => {},
  sweepTone = () => {},
  addParticles = () => {},
  dogPerceptionSystem,
  onStart = () => {},
  onEvent = () => {},
  setNotice = (message, duration = 3.5) => { game.notice = message; },
  makeTeslaArc: createTeslaArc
} = {}) {
  if (!game || !game.player || !Array.isArray(game.weapons)) {
    throw new TypeError('PlayerActions requires live game state');
  }

  const player = () => game.player;
  const weapons = game.weapons;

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
    const floor = getBuildingFloorY(ground, actor.floorIndex || 0);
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
        return { enemy, tx, ty, dist, projection, perp, diff };
      })
      .filter(item => item.dist < 370 && item.projection > 10 && Math.abs(item.diff) < 0.62 &&
        item.perp < 72 && !segmentBlockedByWorld(originX, originY, item.tx, item.ty, floor))
      .sort((a, b) => a.projection - b.projection);

    const generatorCandidates = (game.obstacles || [])
      .filter(obstacle => obstacle.type === 'tesla_generator' && !obstacle.dead &&
        Math.abs((obstacle.floorY ?? ground) - floor) < 65)
      .map(generator => {
        const tx = generator.x + generator.w * .5;
        const ty = ground - (generator.h || 108) * .54;
        const dx = tx - originX, dy = ty - originY;
        const dist = Math.hypot(dx, dy);
        const projection = dx * Math.cos(angle) + dy * Math.sin(angle);
        const perp = Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle));
        return { generator, tx, ty, dist, projection, perp };
      })
      .filter(item => item.dist < 370 && item.projection > 10 && item.perp < 72 &&
        !segmentBlockedByWorld(originX, originY, item.tx, item.ty, floor, item.generator))
      .sort((a, b) => a.projection - b.projection);

    const firstGenerator = generatorCandidates[0];
    const generatorFirst = !!firstGenerator && (!candidates.length || firstGenerator.projection < candidates[0].projection);
    if (generatorFirst) {
      makeTeslaArc(originX, originY, firstGenerator.tx, firstGenerator.ty);
      damageTeslaGenerator(firstGenerator.generator, { kind: 'tesla', damage: weapons[6].damage });
      addParticles(firstGenerator.tx, firstGenerator.ty, '#8deeff', 9);
      sfxTesla();
      return;
    }

    const chain = [];
    if (candidates.length) chain.push(candidates[0]);
    while (chain.length < 3 && chain.length < candidates.length) {
      const lastTarget = chain[chain.length - 1];
      const next = candidates.find(item => !chain.some(existing => existing.enemy === item.enemy) &&
        Math.hypot(item.tx - lastTarget.tx, item.ty - lastTarget.ty) < 156 &&
        !segmentBlockedByWorld(lastTarget.tx, lastTarget.ty, item.tx, item.ty, floor));
      if (!next) break;
      chain.push(next);
    }

    let from = { x: originX, y: originY };
    if (!chain.length) {
      const end = { x: originX + Math.cos(angle) * 230, y: originY + Math.sin(angle) * 230 };
      makeTeslaArc(from.x, from.y, end.x, end.y);
      addParticles(originX, originY, '#8deeff', 5);
    }
    chain.forEach((target, index) => {
      makeTeslaArc(from.x, from.y, target.tx, target.ty);
      const enemy = target.enemy;
      if (enemy.type === 12 && shieldFrontSource(enemy, from.x)) {
        enemy.shieldFlash = 0.28;
        addParticles(target.tx, target.ty, '#fff0ad', 9);
        addParticles(target.tx, target.ty, '#9ba9a5', 5);
        visualFx.push({ kind: 'shieldImpact', x: target.tx, y: target.ty - 28,
          returnedToPlayer: false, life: 0.28, max: 0.28 });
        tone(510, 0.075, 'square', 0.035);
        setNotice('ЭЛЕКТРИЧЕСТВО ОТСКОЧИЛО ОТ ЩИТА', 2);
      } else {
        const baseDamage = index === 0 ? weapons[6].damage : 1.1;
        reportEnemyUnderFire(enemy, game.player, { duration: 4.5 });
        damageEnemy(enemy, baseDamage * getTeslaDamageMultiplier(enemy, enemyTypes), 'tesla');
        enemy.hit = 0.14;
        enemy.stun = Math.max(enemy.stun, enemy.type === 7 ? 1.35 : 0.85 - index * 0.08);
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
    if (weaponIndex === 4) { sfxLauncher(); sfxRocketFlight(); }
    else if (weaponIndex === 5) sfxRailCannon();
    else sfxShot(weaponIndex);

    const currentPlayerBox = getPlayerBox();
    for (const foe of game.enemies) {
      if (foe.dead || ![0, 1, 2, 8, 12].includes(foe.type)) continue;
      const floorMatch = (foe.floorY ?? ground) < ground - 10
        ? actor.floorIndex === 1 : actor.floorIndex === 0;
      const distance = Math.hypot(
        (foe.x + foe.w * 0.5) - (actor.x + actor.w * 0.5),
        (foe.floorY ?? ground) - actor.y
      );
      if (floorMatch && distance < 520) {
        foe.alerted = true;
        foe.facingPlayer = true;
        foe.aim = Math.max(foe.aim || 0, 0.35);
        foe.investigateX = currentPlayerBox.x + currentPlayerBox.w * 0.5;
        foe.investigateTimer = 2.8;
      }
    }

    if (weaponIndex !== 5) tone(
      weaponIndex === 2 ? 145 : weaponIndex === 4 ? 65 : weaponIndex === 1 ? 190 : 250,
      0.055, 'square', 0.018
    );
    const angle = getAimAngle();
    const muzzlePose = muzzlePoseFor(actor, angle, weaponIndex);
    const { pivotX, pivotY, originX, originY } = muzzlePose;
    const soundFloor = actor.onGround && Number.isFinite(actor.y)
      ? actor.y : getBuildingFloorY(ground, actor.floorIndex || 0);
    const gunshotRadius = weaponIndex === 4 || weaponIndex === 5 ? 820
      : weaponIndex === 6 ? 680 : weaponIndex === 2 ? 620 : 520;
    dogPerceptionSystem?.emitNoise({ x: originX, y: originY, floorY: soundFloor,
      radius: gunshotRadius, kind: 'gunfire', life: 2.6 });
    onEvent('shot', { weapon: weaponIndex, x: originX, y: originY, floorY: soundFloor });
    game.muzzleFlashes.push({ x: originX, y: originY, angle, weapon: weaponIndex, life: 0.13, max: 0.13 });
    if (![4, 5, 6].includes(weaponIndex) && game.visualFx.length < 90) {
      game.visualFx.push({
        kind: 'casing', x: pivotX - actor.facing * 3, y: pivotY + 2,
        vx: -actor.facing * visualRandomRange(1.1, 2.5),
        vy: -visualRandomRange(2.5, 4.1), spin: visualRandomRange(8, 15),
        rot: visualRandomRange(0, 6), life: 0.82, max: 0.82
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

  function melee() {
    const actor = player();
    if (game.state !== 'playing' || game.meleeCooldown > 0) return;
    game.meleeCooldown = 0.58;
    actor.meleeAnim = 0.34;
    actor.meleeCooldownAnim = 0.34;
    tone(125, 0.08, 'square', 0.035);
    const reach = actor.facing === 1 ? actor.x + actor.w : actor.x - 105;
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

    const target = game.enemies.find(enemy => !enemy.dead &&
      (actor.facing === 1
        ? enemy.x > actor.x + 12 && enemy.x < reach + 75
        : enemy.x < actor.x - 8 && enemy.x + enemy.w > reach - 20) &&
      canReachMeleeTarget({ player: actor, enemy, playerFloor, facing: actor.facing, segmentBlockedByWorld }));
    if (!target) return;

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
        tone(510, 0.075, 'square', 0.04);
        setNotice('УДАР ОТСКОЧИЛ ОТ ЩИТА · ОБОЙДИТЕ СЗАДИ');
      } else {
        damageEnemy(target, 2, 'melee');
        target.hit = 0.22;
        target.stun = 0.28;
        addParticles(target.x + target.w * 0.5, target.y - 55, '#d6d8c7', 10);
        setNotice('ЩИТОНОСЕЦ ПОЛУЧИЛ УДАР СО СПИНЫ');
        tone(92, 0.09, 'sawtooth', 0.035);
      }
      return;
    }
    if (target.type === 11) {
      const side = Math.sign((actor.x + actor.w * 0.5) - (target.x + target.w * 0.5)) || 1;
      const back = side !== Math.sign(target.lookDir || 1);
      damageEnemy(target, back ? 2 : 1, 'melee');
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
      damageEnemy(target, latched ? 2 : 1, 'melee');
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
    if (target.type < 3) {
      killEnemy(target, 'melee');
    } else {
      target.stun = 1.25;
      target.aim = 0;
      target.attackPending = false;
      target.charging = false;
      target.diving = false;
      setNotice(target.type === 7 ? 'ОВЧАРКА ОГЛУШЕНА · 1,25 СЕК' : 'ВРАГ ОГЛУШЁН · 1,25 СЕК');
      addParticles(target.x + 20, target.y - 45, '#d1bd77', 8);
    }
  }

  function reload() {
    const actor = player();
    if (game.state !== 'playing' || actor.reloadTimer > 0) return;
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
    actor.reloadTarget = game.weaponIndex;
    actor.reloadTimer = 0.82;
    sfxReloadStart(game.weaponIndex);
    tone(340, 0.14, 'triangle', 0.025);
    setNotice('ПЕРЕЗАРЯДКА…');
  }

  function throwWeapon() {
    const actor = player();
    const weaponIndex = game.weaponIndex;
    const weapon = weapons[weaponIndex];
    if (game.state !== 'playing' || weaponIndex === 5 || !dropWeapon({
      weapon, weaponIndex, unlocked: game.unlocked, player: actor, allowDrop: weaponIndex !== 5
    })) return;
    actor.throwAnim = 0.32;
    const direction = actor.facing || 1;
    game.bullets.push({
      x: actor.x + 32, y: actor.y - 48, vx: direction * 18, vy: -1.4,
      angle: direction === 1 ? 0 : Math.PI, w: 35, h: 12, damage: 0.5,
      color: '#b6bfc0', life: 0.7, type: 0,
      floorY: getBuildingFloorY(ground, actor.floorIndex || 0), thrown: true
    });
    setNotice('ОРУЖИЕ БРОШЕНО');
    tone(180, 0.12, 'triangle', 0.05);
  }

  function throwGrenade() {
    const actor = player();
    if (game.state !== 'playing' || actor.grenades <= 0) return;
    actor.grenades--;
    const direction = actor.facing || 1;
    const handX = direction > 0 ? actor.x + actor.w + 5 : actor.x - 5;
    const handY = actor.y - (actor.crouch ? 31 : 52);
    const logicalFloorY = getBuildingFloorY(ground, actor.floorIndex || 0);
    // When the player is standing on a raised platform, actor.y is the real
    // contact surface. floorIndex is only a coarse storey label and can point
    // at a building floor hundreds of pixels below the platform.
    const platformTypes = new Set(['bonus_platform', 'gothic_step', 'vertical_platform',
      'fortress_lift', 'clockwork_lift']);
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
    setNotice('ГРАНАТА БРОШЕНА · ВЗРЫВ ЧЕРЕЗ 1,7 С');
    dogPerceptionSystem?.emitNoise({
      x: handX, y: handY, floorY, radius: 390, kind: 'grenade', life: 1.8
    });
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
    reload,
    throwWeapon,
    throwGrenade,
    selectWeapon,
    cycle
  });
}

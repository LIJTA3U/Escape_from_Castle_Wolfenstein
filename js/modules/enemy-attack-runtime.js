import { chooseHunterMeleeVariant, chooseSnifferAttack, getSSRangedWindup, SS_ATTACK_WINDUP, SNIFFER_ATTACK_WINDUP } from './enemy-attack-system.js';
import { isEnemyOnPlayerFloor } from './player-floor-utils.js';

/** Runtime attack decisions and attack-state transitions for enemy archetypes. */
export function createEnemyAttackRuntime({
  hurt,
  addParticles,
  tone,
  sweepTone,
  sfxTesla,
  launchEnemyAttack,
  segmentBlockedByWorld,
  playerBox,
  ground = 590,
  random = Math.random
} = {}) {
  const required = { hurt, addParticles, tone, sweepTone, sfxTesla, launchEnemyAttack,
    segmentBlockedByWorld, playerBox };
  if (Object.entries(required).some(([, callback]) => typeof callback !== 'function')) {
    throw new TypeError('Enemy attack runtime requires combat, presentation and targeting callbacks');
  }

  function updateDog(enemy, {
    dt, player, hidden, visible = !hidden, canAttack = visible,
    targetX = player.x + player.w * 0.5, sameLevel = true,
    damageCooldown, state
  }) {
    if (!enemy || enemy.dead || enemy.type !== 7) return;
    const floorY = enemy.floorY ?? 590;
    const playerCenterX = player.x + player.w * 0.5;
    const attackState = ['windup', 'leap', 'latched', 'recover'].includes(enemy.dogState);
    const towardPlayer = Number.isFinite(targetX) ? targetX : playerCenterX;
    const centerX = enemy.x + enemy.w * 0.5;
    const delta = towardPlayer - centerX;
    const direction = Math.sign(delta) || enemy.facing || -1;
    enemy.facing = direction;

    if (enemy.stun > 0) {
      enemy.dogState = 'stunned';
      enemy.dogLatch = 0;
      enemy.dogWindup = 0;
      enemy.aim = 0;
    } else if (enemy.dogState === 'stunned') {
      enemy.dogState = enemy.dogAlerted ? 'approach' : 'patrol';
    }

    // An already-started leap must not become a way to attack through newly
    // entered cover or across floors. Abort before moving/damaging this tick.
    if (enemy.stun <= 0 && ['leap', 'latched'].includes(enemy.dogState) && (!canAttack || !sameLevel)) {
      enemy.dogState = 'recover';
      enemy.dogRecover = Math.max(enemy.dogRecover || 0, .52);
      enemy.dogLatch = 0;
      enemy.dogWindup = 0;
      enemy.dogLeap = 0;
      enemy.dogLeapTargetX = null;
      enemy.aim = 0;
      enemy.y = floorY;
    }

    if (enemy.stun <= 0 && enemy.dogState === 'leap') {
      enemy.dogLeap += dt;
      const t = Math.min(1, enemy.dogLeap / .26);
      const leapTargetX = Number.isFinite(enemy.dogLeapTargetX)
        ? enemy.dogLeapTargetX : player.x + player.w - 18;
      enemy.x += (leapTargetX - enemy.x) * Math.min(1, dt * 18);
      enemy.y = floorY - Math.sin(t * Math.PI) * 43;
      if (t >= 1) {
        const playerStillInRange = Math.abs((enemy.x + enemy.w * .5) - playerCenterX) < 68;
        if (!player.onGround && player.y < floorY - 52) {
          enemy.dogState = 'recover'; enemy.dogRecover = .72;
          enemy.x = player.x + player.w + 28; enemy.y = floorY;
          state.notice = 'ВЫ ПЕРЕПРЫГНУЛИ ОВЧАРКУ!';
          addParticles(enemy.x, enemy.y - 28, '#c5a77b', 8);
        } else if (playerStillInRange && sameLevel && canAttack) {
          enemy.dogState = 'latched'; enemy.dogLatch = 2.0; enemy.dogBite = .12;
          enemy.biteAnim = .28; enemy.y = floorY; enemy.x = player.x + player.w - 18;
          state.notice = 'ОВЧАРКА ВЦЕПИЛАСЬ · F — ОТБРОСИТЬ';
        } else {
          enemy.dogState = 'recover'; enemy.dogRecover = .72;
          enemy.y = floorY;
          state.notice = 'ОВЧАРКА ПРОМАХНУЛАСЬ';
          addParticles(enemy.x + enemy.w * .5, floorY - 12, '#c5a77b', 6);
        }
      }
    } else if (enemy.stun <= 0 && enemy.dogState === 'latched' && !sameLevel) {
      enemy.dogState = 'recover';
      enemy.dogRecover = .48;
      enemy.dogLatch = 0;
      enemy.aim = 0;
    } else if (enemy.stun <= 0 && enemy.dogState === 'latched' && sameLevel && canAttack) {
      enemy.x = player.x + player.w - 18;
      enemy.y = floorY;
      enemy.dogLatch -= dt; enemy.dogBite -= dt; enemy.aim = 1;
      if (enemy.dogBite <= 0) {
        if (damageCooldown <= 0) {
          hurt(); addParticles(player.x + player.w - 1, player.y - 30, '#c85b48', 10);
          tone(58, .15, 'sawtooth', .06);
        }
        enemy.dogBite = .72; enemy.biteAnim = .32;
      }
      enemy.biteAnim = Math.max(0, (enemy.biteAnim || 0) - dt);
      if (enemy.dogLatch <= 0) {
        enemy.dogState = 'recover'; enemy.dogRecover = .48;
        enemy.x += direction * -38;
      }
    } else if (enemy.stun <= 0 && enemy.dogState === 'recover') {
      enemy.dogRecover -= dt;
      const awayFromPlayer = Math.sign(centerX - playerCenterX) || -direction;
      enemy.x += awayFromPlayer * 70 * dt;
      enemy.y = floorY;
      enemy.aim = 0;
      if (enemy.dogRecover <= 0) {
        enemy.dogState = enemy.dogAlerted ? 'approach' : 'patrol';
        enemy.dogLeapTargetX = null;
      }
    } else if (enemy.stun <= 0 && enemy.dogState === 'windup') {
      if (!canAttack || !sameLevel) {
        enemy.dogState = 'approach';
        enemy.dogWindup = 0;
        enemy.aim = 0;
      } else {
        enemy.dogWindup -= dt;
        enemy.x += direction * Math.min(25 * dt, Math.max(0, Math.abs(delta) - 78));
        enemy.aim = Math.max(0, 1 - enemy.dogWindup / .34);
        if (enemy.dogWindup <= 0) {
          enemy.dogState = 'leap';
          enemy.dogLeap = 0;
          enemy.dogLeapTargetX = player.x + player.w - 18;
          enemy.dogLeapDirection = direction;
          tone(360, .07, 'triangle', .035);
        }
      }
    } else if (enemy.stun <= 0 && ['approach', 'tracking', 'investigate'].includes(enemy.dogState) && enemy.dogAlerted) {
      if (!Number.isFinite(targetX)) {
        enemy.dogState = 'search';
      } else if (!canAttack || !sameLevel) {
        const trackSpeed = enemy.dogState === 'investigate' ? 72 : (enemy.dogTrackSpeed || 92);
        const trackStep = Math.min(Math.abs(delta), trackSpeed * dt);
        enemy.x += direction * trackStep;
        enemy.runPhase = (enemy.runPhase || 0) + dt * (enemy.dogState === 'investigate' ? 5.2 : 7.2);
        enemy.aim = 0;
      } else if (Math.abs(delta) < 155) {
        enemy.dogState = 'windup'; enemy.dogWindup = .34; enemy.aim = 0;
        state.notice = 'ОВЧАРКА ЗАМЕТИЛА ВАС · ГОТОВИТСЯ К БРОСКУ';
        tone(190, .09, 'sawtooth', .025);
      } else {
        const chaseSpeed = Math.max(90, Math.min(260, (Math.abs(delta) - 82) * 2.1));
        enemy.x += direction * chaseSpeed * dt;
        enemy.runPhase = (enemy.runPhase || 0) + dt * 13;
        enemy.aim = 0;
      }
    } else if (enemy.stun <= 0 && !attackState && ['patrol', 'sit', 'lie', 'search', 'stunned'].includes(enemy.dogState)) {
      enemy.aim = 0;
      enemy.y = floorY;
    }

    enemy.facing = enemy.dogState === 'patrol'
      ? (enemy.dogPatrolDirection || enemy.facing || -1)
      : (enemy.dogState === 'leap' ? (enemy.dogLeapDirection || direction) : direction);
    if (enemy.dogState === 'leap') return;
    if (['sit', 'lie', 'stunned'].includes(enemy.dogState)) enemy.y = floorY;
    else enemy.y = floorY + Math.sin(enemy.runPhase || 0) * 1.1;
  }

  function updateHunter(enemy, { dt, player, hidden, sameLevel, damageCooldown, state }) {
    if (!enemy || enemy.dead || enemy.type !== 4 || enemy.stun > 0 || hidden) return;
    const distance = Math.abs(enemy.x - player.x);
    const onSameLevel = typeof sameLevel === 'boolean' ? sameLevel : isEnemyOnPlayerFloor(enemy, player, ground, 66);
    enemy.meleeAnim = Math.max(0, (enemy.meleeAnim || 0) - dt);
    if (distance < 106 && onSameLevel) {
      enemy.meleeCooldown = Math.max(0, (enemy.meleeCooldown || 0) - dt);
      if (enemy.meleeWindup > 0) {
        enemy.meleeWindup -= dt;
        enemy.meleeAnim = Math.max(enemy.meleeAnim, .08);
        if (enemy.meleeWindup <= 0) {
          if (distance < (enemy.meleeVariant === 'doubleClaw' ? 112 : 100) && damageCooldown <= 0) {
            hurt();
            const away = player.x + player.w * .5 >= enemy.x + enemy.w * .5 ? 1 : -1;
            if (enemy.meleeVariant === 'powerPunch') {
              player.knockbackVelocity = away * 1140; player.knockbackTime = .28;
              state.notice = 'МУТАНТ-ОХОТНИК ОБРУШИЛ ТЯЖЁЛЫЙ КУЛАК';
              addParticles(player.x + player.w * .5, player.y - 42, '#a6d56d', 16);
            } else if (enemy.meleeVariant === 'doubleClaw') {
              state.notice = 'МУТАНТ-ОХОТНИК ПРОВЁЛ ДВОЙНОЙ РАЗРЫВАЮЩИЙ УДАР';
              addParticles(player.x + player.w * .5, player.y - 44, '#b5cd82', 14);
            } else {
              state.notice = enemy.meleeVariant === 'leftSwipe'
                ? 'МУТАНТ-ОХОТНИК РАССЁК СЛЕВА НАПРАВО'
                : 'МУТАНТ-ОХОТНИК РАССЁК СПРАВА НАЛЕВО';
              addParticles(player.x + player.w * .5, player.y - 38, '#a6d56d', 10);
            }
            enemy.meleeImpact = .22;
          }
          enemy.meleeCooldown = enemy.meleeVariant === 'doubleClaw' ? 1.9 : 1.55;
          enemy.meleeRecover = .22;
          enemy.meleePose = enemy.meleeVariant;
          enemy.meleeVariant = null;
        }
      } else if (enemy.meleeCooldown <= 0 && (enemy.meleeRecover || 0) <= 0) {
        enemy.meleeVariant = chooseHunterMeleeVariant(random);
        enemy.meleePose = enemy.meleeVariant;
        const durations = { powerPunch: .46, leftSwipe: .30, rightSwipe: .30, doubleClaw: .39 };
        enemy.meleeWindup = durations[enemy.meleeVariant];
        enemy.meleeAnim = enemy.meleeWindup;
        enemy.meleePhase = 0;
        enemy.aim = 0;
        state.notice = ({ powerPunch: 'МУТАНТ-ОХОТНИК ЗАНОСИТ ТЯЖЁЛЫЙ КУЛАК', leftSwipe: 'МУТАНТ-ОХОТНИК ГОТОВИТ ЛЕВЫЙ РУБЯЩИЙ УДАР', rightSwipe: 'МУТАНТ-ОХОТНИК ГОТОВИТ ПРАВЫЙ РУБЯЩИЙ УДАР', doubleClaw: 'МУТАНТ-ОХОТНИК РАСКРЫВАЕТ ОБЕ КОГТИСТЫЕ РУКИ' })[enemy.meleeVariant];
      }
      enemy.meleeRecover = Math.max(0, (enemy.meleeRecover || 0) - dt);
    } else {
      enemy.meleeWindup = 0; enemy.meleeVariant = null;
      enemy.meleeRecover = Math.max(0, (enemy.meleeRecover || 0) - dt);
    }
  }

  function updateSniffer(enemy, { dt, player, hidden, sameLevel, damageCooldown, state, visualFx = [] }) {
    if (!enemy || enemy.dead || enemy.type !== 13 || enemy.stun > 0) return;
    const floorY = enemy.floorY ?? 590;
    const playerCenter = player.x + player.w * .5;
    const center = enemy.x + enemy.w * .5;
    const dx = playerCenter - center;
    const gap = Math.abs(dx);
    const direction = Math.sign(dx) || enemy.sniffFacing || -1;
    const wasWindingUp = (enemy.sniffWindup || 0) > 0 || enemy.snifferState === 'windup';

    const gaitState = enemy.snifferState || 'sniff';
    const gaitSpeed = gaitState === 'charge' ? 7.2 : gaitState === 'stalk' ? 5.6 : 2.2;
    enemy.sniffPhase = (enemy.sniffPhase || 0) + dt * gaitSpeed;
    enemy.sniffCooldown = Math.max(0, (enemy.sniffCooldown || 0) - dt);
    enemy.sniffRecover = Math.max(0, (enemy.sniffRecover || 0) - dt);
    enemy.sniffFacing = direction;
    enemy.sniffCrouch = Math.max(0, (enemy.sniffCrouch || 0) - dt * 2.6);

    if (!sameLevel || hidden) {
      enemy.snifferState = 'sniff';
      enemy.quadrupedRun = false;
      enemy.sniffWindup = 0;
      enemy.sniffCrouch = 0;
      enemy.y = floorY;
      return;
    }

    if (wasWindingUp) {
      const total = enemy.sniffVariant === 'lungeClaw' ? SNIFFER_ATTACK_WINDUP.lungeClaw : SNIFFER_ATTACK_WINDUP.rake;
      enemy.snifferState = 'windup';
      enemy.sniffWindup = Math.max(0, (enemy.sniffWindup || 0) - dt);
      const progress = Math.max(0, Math.min(1, 1 - enemy.sniffWindup / total));
      // The shoulder cage drops and the forelimbs brace on the ground throughout the tell.
      enemy.sniffCrouch = Math.max(enemy.sniffCrouch, Math.min(1, progress * 1.35));
      const currentGap = Math.abs(playerCenter - (enemy.x + enemy.w * .5));
      const braceRange = enemy.sniffVariant === 'lungeClaw' ? 88 : 74;
      if (currentGap > braceRange) {
        enemy.x += direction * Math.min(48 * dt, Math.max(0, currentGap - braceRange));
      }
      if (enemy.sniffWindup <= .001) {
        const impactGap = Math.abs(playerCenter - (enemy.x + enemy.w * .5));
        const range = enemy.sniffVariant === 'lungeClaw' ? 118 : 98;
        if (impactGap < range && damageCooldown <= 0) {
          hurt();
          if (enemy.sniffVariant === 'lungeClaw') {
            player.knockbackVelocity = direction * 460;
            player.knockbackTime = .16;
            state.notice = 'НЮХАЧ ВПИЛСЯ КОГТЯМИ';
          } else {
            state.notice = 'НЮХАЧ РАЗОРВАЛ КОГТЯМИ';
          }
          addParticles(playerCenter, player.y - 36, '#91a37a', 12);
        } else {
          state.notice = 'НЮХАЧ ПРОМАХНУЛСЯ';
          addParticles(center, floorY - 24, '#777e6c', 7);
        }
        visualFx.push({ kind: 'snifferSlash', x: center + direction * 35, y: floorY - 54,
          facing: direction, attack: enemy.sniffVariant, life: .32, max: .32 });
        tone(enemy.sniffVariant === 'lungeClaw' ? 74 : 106, .11, 'sawtooth', .035);
        enemy.sniffRecover = .48;
        enemy.sniffCooldown = enemy.sniffVariant === 'lungeClaw' ? 1.7 : 1.3;
        enemy.snifferState = 'recover';
        enemy.sniffVariant = null;
        enemy.sniffCrouch = .85;
      }
    } else if (enemy.sniffRecover > 0) {
      enemy.snifferState = 'recover';
      enemy.quadrupedRun = false;
      enemy.y = floorY;
      enemy.sniffCrouch = Math.max(enemy.sniffCrouch, enemy.sniffRecover / .48 * .75);
    } else if (gap < 142 && enemy.sniffCooldown <= 0) {
      enemy.sniffVariant = chooseSnifferAttack(random);
      enemy.sniffWindup = enemy.sniffVariant === 'lungeClaw'
        ? SNIFFER_ATTACK_WINDUP.lungeClaw : SNIFFER_ATTACK_WINDUP.rake;
      enemy.snifferState = 'windup';
      enemy.quadrupedRun = false;
      enemy.sniffCrouch = .08;
      enemy.attackPhase = (enemy.attackPhase || 0) + Math.PI * .5;
      visualFx.push({ kind: 'snifferTell', x: center, y: floorY - 64, life: .55, max: .55 });
      state.notice = 'НЮХАЧ ОПУСКАЕТ КОРПУС · ГОТОВИТ ВЫПАД';
      tone(170, .075, 'triangle', .024);
    } else {
      // The Sniffer never rises into a bipedal run: it gallops low on both hands
      // and hind legs, accelerating as it closes the gap to the player.
      enemy.snifferState = gap < 220 ? 'stalk' : 'charge';
      if (gap > 62 && gap < 760) {
        const speed = enemy.snifferState === 'charge' ? 278 : 188;
        const step = Math.min(speed * dt, Math.max(0, gap - 76));
        enemy.x += direction * step;
      }
      // Keep the collision body planted; the renderer animates a low-amplitude
      // sinusoidal shoulder/hip motion from the same continuous phase.
      enemy.y = floorY;
      enemy.quadrupedRun = true;
    }

    if (enemy.dynamiteVariant && enemy.hp <= 1 && !enemy.dynamiteFusing) {
      enemy.dynamiteFusing = true;
      enemy.dynamiteFuse = .38;
      visualFx.push({ kind: 'snifferFuse', x: enemy.x + enemy.w * .5, y: floorY - 70, life: .38, max: .38 });
      tone(720, .04, 'square', .03);
    }
    if (enemy.dynamiteFusing) enemy.dynamiteFuse = Math.max(0, enemy.dynamiteFuse - dt);
  }

  function updateLooper(enemy, { dt, player, hidden, sameLevel, damageCooldown, enemyBullets, state }) {
    if (enemy.type !== 9 || enemy.dead || enemy.stun > 0) return;
    enemy.leapCooldown -= dt;
    enemy.teslaCooldown -= dt;
    const gap = enemy.x - player.x;
    const onSameLevel = typeof sameLevel === 'boolean' ? sameLevel : isEnemyOnPlayerFloor(enemy, player, ground, 62);
    if (enemy.charging) {
      enemy.chargeTimer -= dt;
      if (enemy.chargeTimer <= 0) {
        enemyBullets.push({ type: 'teslaPulse', x: enemy.x + enemy.w * .48, y: enemy.y - 7,
          vx: 0, vy: 0, life: .46, maxLife: .46, age: 0, hit: false, floorY: enemy.floorY ?? 590 });
        enemy.charging = false;
        enemy.teslaCooldown = 2.65;
        sfxTesla();
        addParticles(enemy.x + enemy.w * .5, enemy.y - 8, '#7ceaff', 16);
      }
    } else if (!enemy.leaping && onSameLevel && !hidden && gap > 56 && gap < 205 && enemy.teslaCooldown <= 0) {
      enemy.charging = true; enemy.chargeTimer = .62; enemy.aim = .01;
      state.notice = 'ЛОПЕР ЗАРЯЖАЕТ ТЕСЛА-ДИСК';
    }
    if (enemy.charging) enemy.aim = Math.max(.01, 1 - enemy.chargeTimer / .62);
    if (!enemy.charging && !enemy.leaping && onSameLevel && !hidden && gap > 205 && gap < 390 && enemy.leapCooldown <= 0) {
      enemy.leaping = true; enemy.leapTime = 0; enemy.aim = 0; sfxTesla();
    }
    if (enemy.leaping) {
      enemy.leapTime += dt;
      const t = Math.min(1, enemy.leapTime / .72);
      enemy.x -= 205 * dt;
      enemy.y = (enemy.floorY ?? 590) - Math.sin(t * Math.PI) * 150;
      if (t >= 1) {
        if (Math.abs(enemy.x - player.x) < 112 && onSameLevel && !hidden && damageCooldown <= 0) {
          hurt(); addParticles(player.x + 20, player.y - 20, '#a7f0ee', 12);
        } else if (Math.abs(enemy.x - player.x) < 145) {
          state.meleeCooldown = Math.max(state.meleeCooldown, .2);
        }
        enemy.y = enemy.floorY ?? 590;
        enemy.leaping = false;
        enemy.leapCooldown = 2.35;
        enemy.teslaCooldown = Math.max(enemy.teslaCooldown, .7);
      }
    }
  }

  function updateUberMutant(enemy, {
    dt, player, hidden, damageCooldown, dx, sameLevel, covers, obstacles,
    enemyBullets, visualFx, state, isCurrentlyHidden = () => hidden
  }) {
    if (!enemy || enemy.dead || enemy.type !== 11 || enemy.stun > 0) return;
    const gap = Math.abs(dx);
    const visible = sameLevel && !hidden && gap < 760;
    if (enemy.lookDir == null) enemy.lookDir = dx > 0 ? -1 : 1;
    enemy.uberKnifeCooldown = Math.max(0, (enemy.uberKnifeCooldown || 0) - dt);
    enemy.uberMeleeCooldown = Math.max(0, (enemy.uberMeleeCooldown || 0) - dt);
    enemy.runPhase = (enemy.runPhase || 0) + dt * 2.2;
    if (!enemy.uberRage && enemy.hp <= Math.max(5, enemy.maxHp * .28)) {
      enemy.uberRage = true; enemy.aim = 0; enemy.attackPending = false;
      const dir = dx > 0 ? -1 : 1;
      enemyBullets.push({ type: 'knife', x: enemy.x + (dir < 0 ? 5 : enemy.w - 5), y: enemy.y - 108,
        vx: dir * 15, vy: -.35, gravity: .045, r: 10, life: 1.8, floorY: enemy.floorY ?? 590 });
      visualFx.push({ kind: 'uberRage', x: enemy.x + enemy.w * .5, y: enemy.y - 80, life: .62, max: .62 });
      sweepTone(190, 54, .42, 'sawtooth', .06);
      tone(72, .3, 'square', .045);
      state.notice = 'UBERMUTANT ВПАЛ В ЯРОСТЬ!';
    }
    if (enemy.uberRage) {
      enemy.aim = 0; enemy.attackPending = false;
      const verticalBlock = covers.some(cover => cover.x < Math.max(enemy.x, player.x) + Math.min(enemy.w, player.w) &&
        cover.x + cover.w > Math.min(enemy.x, player.x) && cover.h > 42) ||
        obstacles.some(obstacle => obstacle.type !== 'bypass_route' && obstacle.type !== 'bonus_platform' && obstacle.type !== 'gothic_step' && obstacle.type !== 'secret_exit' &&
          obstacle.x < Math.max(enemy.x, player.x) + Math.min(enemy.w, player.w) &&
          obstacle.x + obstacle.w > Math.min(enemy.x, player.x) && obstacle.h > 48);
      if (visible && !verticalBlock && gap > 76) {
        enemy.x -= Math.sign(dx) * 245 * dt;
        enemy.runPhase += dt * 12;
        enemy.walkBlend = 1;
      }
    } else if (visible) {
      if (enemy.uberApproach && gap > 122) {
        const blocked = segmentBlockedByWorld(enemy.x + enemy.w * .5, enemy.y - 95,
          player.x + player.w * .5, player.y - 45, enemy.floorY ?? 590);
        if (!blocked) {
          enemy.x -= Math.sign(dx) * 58 * dt;
          enemy.walkBlend = 1;
          enemy.runPhase += dt * 3.2;
        }
      }
      enemy.aim += dt;
      if (enemy.aim >= 3.5 && enemy.fireCooldown <= 0) {
        launchEnemyAttack(enemy);
        enemy.fireCooldown = 2.8;
        enemy.aim = 0;
      }
    } else {
      enemy.aim = Math.max(0, enemy.aim - dt * .8);
    }

    // Grounded dual-knife combo: raise both blades, cross-cut, then recover.
    // It is separate from the anti-air overhead stab so the boss has a readable
    // close-range attack even when Blazkowicz stays on the ground.
    enemy.uberMeleeDuration = Math.max(.5, Number(enemy.uberMeleeDuration) || .76);
    enemy.uberMeleeTimer = Math.max(0, (enemy.uberMeleeTimer || 0) - dt);
    if (visible && player.onGround && gap < 154 && enemy.uberMeleeCooldown <= 0 &&
        enemy.uberMeleeTimer <= 0 && enemy.uberOverheadTimer <= 0) {
      enemy.lookDir = dx > 0 ? -1 : 1;
      enemy.uberMeleeTimer = enemy.uberMeleeDuration;
      enemy.uberMeleeHit = false;
      enemy.uberMeleeCooldown = 1.42;
      enemy.aim = 0;
      enemy.attackPending = false;
      visualFx.push({ kind: 'uberKnifeTell', x: enemy.x + enemy.w * .5, y: enemy.y - 132,
        facing: enemy.lookDir, life: .24, max: .24 });
      sweepTone(300, 170, .13, 'sawtooth', .035);
      state.notice = 'УБЕРМУТАНТ ПОДНИМАЕТ ОБА НОЖА';
    }
    if (enemy.uberMeleeTimer > 0) {
      enemy.aim = 0;
      enemy.attackPending = false;
      const progress = 1 - enemy.uberMeleeTimer / enemy.uberMeleeDuration;
      if (!enemy.uberMeleeHit && progress >= .48) {
        enemy.uberMeleeHit = true;
        const currentPlayerBox = playerBox();
        const playerCenterX = currentPlayerBox.x + currentPlayerBox.w * .5;
        const mutantCenterX = enemy.x + enemy.w * .5;
        const playerCenterY = currentPlayerBox.y + currentPlayerBox.h * .5;
        const blocked = segmentBlockedByWorld(mutantCenterX, enemy.y - 96,
          playerCenterX, playerCenterY, enemy.floorY ?? ground);
        visualFx.push({ kind: 'uberKnifeCross', x: playerCenterX, y: player.y - 45,
          facing: enemy.lookDir || 1, life: .3, max: .3 });
        addParticles(playerCenterX, player.y - 45, '#c94a55', 12);
        sweepTone(510, 105, .2, 'sawtooth', .052);
        tone(84, .12, 'square', .035);
        if (!isCurrentlyHidden() && !blocked && sameLevel && player.onGround &&
            Math.abs(playerCenterX - mutantCenterX) < 158 && damageCooldown <= 0) {
          hurt();
          state.notice = 'УБЕРМУТАНТ РАССЁК ВАС ДВУМЯ НОЖАМИ';
        } else {
          state.notice = 'УБЕРМУТАНТ ПРОМАХНУЛСЯ НОЖАМИ';
        }
      }
    }

    // The overhead cleaver attack is reserved for airborne players.
    enemy.uberOverheadTimer = Math.max(0, (enemy.uberOverheadTimer || 0) - dt);
    if (!hidden && !player.onGround && sameLevel && gap < 116 && enemy.uberKnifeCooldown <= 0 &&
        enemy.uberOverheadTimer <= 0 && enemy.uberMeleeTimer <= 0) {
      enemy.uberKnifeCooldown = 1.05;
      enemy.uberOverheadTimer = .46;
      enemy.uberOverheadHit = false;
      visualFx.push({ kind: 'uberOverheadTell', x: enemy.x + enemy.w * .5, y: enemy.y - 180, life: .22, max: .22 });
    }
    if (enemy.uberOverheadTimer > 0 && !enemy.uberOverheadHit && enemy.uberOverheadTimer <= .22) {
      enemy.uberOverheadHit = true;
      visualFx.push({ kind: 'knifeArc', x: enemy.x + enemy.w * .5, y: enemy.y - 174, life: .28, max: .28 });
      addParticles(player.x + player.w * .5, player.y - 45, '#c94a55', 10);
      sweepTone(420, 110, .16, 'sawtooth', .04);
      const currentPlayerBox = playerBox();
      if (!isCurrentlyHidden() && Math.abs(currentPlayerBox.x + currentPlayerBox.w * .5 - (enemy.x + enemy.w * .5)) < 126 && damageCooldown <= 0) {
        hurt(); state.notice = 'УДЕРЖИВАЙТЕСЬ: УБЕРМУТАНТ НАНЁС УДАР СВЕРХУ';
      }
    }
  }

  function updateRanged(enemy, { dt, visible, dx, launchEnemyAttack: launch = launchEnemyAttack, enemyType }) {
    if (!enemy || enemy.dead || !enemyType) return;
    if (enemy.attackPending) {
      if ((enemy.type === 5 || enemy.type === 6) && !visible) {
        // A remembered turret shot is cancelled if the line becomes obstructed
        // during its tell/charge rather than firing blindly through cover.
        enemy.attackPending = false;
        enemy.attackTimer = 0;
        enemy.turretCharge = 0;
        enemy.aim = 0;
        return;
      }
      enemy.attackTimer -= dt;
      if (enemy.type === 6) enemy.turretCharge = Math.max(0, Math.min(1, 1 - Math.max(0, enemy.attackTimer) / .58));
      if (enemy.attackTimer <= 0) {
        launch(enemy);
        enemy.attackPending = false;
        enemy.turretCharge = 0;
        enemy.fireCooldown = enemyType.fire * (enemy.type === 8 && enemy.ssSuppressing ? .68 : 1);
        enemy.aim = 0;
      }
    } else if (visible && enemy.stun <= 0 && !(enemy.type === 4 && Math.abs(dx) < 112)) {
      enemy.aim += dt;
      const aimTime = enemy.type === 11 ? 3.5 : enemy.type === 12 ? 1.05 : enemy.type === 10 ? 1.9 : enemy.type === 8 ? getSSRangedWindup(enemy) :
        enemy.type === 6 ? 1.7 : enemy.type === 3 ? 1.7 : enemy.type === 1 ? 1.0 : 3;
      if (enemy.aim >= aimTime && enemy.fireCooldown <= 0 && !(enemy.type === 12 && enemy.shieldTurning)) {
        enemy.facingPlayer = true;
        if (enemy.type === 6 || enemy.type === 12) {
          enemy.attackPending = true;
          enemy.attackTimer = enemy.type === 12 ? .22 : .58;
          enemy.aim = 0;
        } else {
          launch(enemy);
          enemy.fireCooldown = enemyType.fire * (enemy.type === 8 && enemy.ssSuppressing ? .68 : 1);
          enemy.aim = 0;
        }
      }
    } else if (!enemy.attackPending && enemy.type !== 11) {
      enemy.aim = 0;
    }
  }

  function updateSSKnife(enemy, { dt, sameLevel, hidden, dx, player, damageCooldown, state, visualFx }) {
    if (!enemy || enemy.dead || enemy.type !== 8) return;
    if (sameLevel && !hidden && enemy.alerted && enemy.stun <= 0 && Math.abs(dx) < 86) {
      enemy.knifeCooldown = Math.max(0, (enemy.knifeCooldown || 0) - dt);
      if (enemy.knifeCooldown <= 0) {
        enemy.knifeWindup = (enemy.knifeWindup || 0) + dt;
        enemy.knifeSwing = Math.min(1, enemy.knifeWindup / SS_ATTACK_WINDUP.knife);
        if (enemy.knifeWindup >= SS_ATTACK_WINDUP.knife) {
          tone(360, .045, 'sawtooth', .035);
          visualFx.push({ kind: 'knifeArc', x: enemy.x + enemy.w * .5, y: enemy.y - 54, life: .2, max: .2 });
          if (damageCooldown <= 0 && Math.abs(dx) < 72) {
            hurt(); state.notice = 'УДАР НОЖОМ БОЙЦА СС';
            addParticles(player.x + player.w * .5, player.y - 38, '#d75b4d', 8);
            tone(105, .08, 'sawtooth', .035);
          }
          enemy.knifeWindup = 0;
          enemy.knifeSwing = 0;
          enemy.knifeCooldown = .82;
        }
      }
    } else {
      enemy.knifeWindup = 0;
      enemy.knifeSwing = 0;
    }
  }

  return Object.freeze({
    updateDog, updateHunter, updateSniffer, updateLooper, updateUberMutant, updateRanged, updateSSKnife
  });
}

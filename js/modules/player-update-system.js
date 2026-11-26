import { formatRocketAmmo } from './ammo-format.js';

/**
 * Player-owned movement, physics and timers for one simulation step.
 * Sprint recovery runs before movement; action timers run after movement so the
 * world pipeline preserves the original gameplay timing. World/building collisions
 * remain owned by their dedicated systems.
 */
export function createPlayerUpdateSystem({
  game,
  keys = null,
  ground = 590,
  tryClimb = () => {},
  advanceLadderTraversal = () => {},
  tone = () => {},
  onReloadComplete = () => {}
} = {}) {
  if (!game || typeof game !== 'object' || !game.player) {
    throw new TypeError('player update system requires game state');
  }
  if (typeof onReloadComplete !== 'function' || typeof tryClimb !== 'function' ||
      typeof advanceLadderTraversal !== 'function' || typeof tone !== 'function' ||
      !Number.isFinite(ground)) {
    throw new TypeError('player update system requires valid movement and timer callbacks');
  }
  const input = keys ?? game.keys ?? Object.create(null);
  if (!input || typeof input !== 'object') throw new TypeError('player update system requires an input state');

  function updateSprintTimers(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');
    const player = game.player;
    if (player.sprintCooldown > 0) {
      player.sprintCooldown = Math.max(0, player.sprintCooldown - dt);
      if (player.sprintCooldown === 0) player.sprintEnergy = 1;
    }
    if (player.exhausted > 0) player.exhausted = Math.max(0, player.exhausted - dt);
  }

  /** Advance player motion/physics before buildings and world entities update. */
  function updateMotion(frame = {}) {
    const { dt } = frame;
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('player motion requires a non-negative dt');
    const player = game.player;
    game.gameClock += dt;

    if ((player.knockbackTime || 0) > 0) {
      const step = Math.min(dt, player.knockbackTime);
      player.x += (player.knockbackVelocity || 0) * step;
      player.knockbackTime = Math.max(0, player.knockbackTime - step);
      player.knockbackVelocity = (player.knockbackVelocity || 0) * Math.max(0, 1 - step / .28);
      if (player.knockbackTime === 0) player.knockbackVelocity = 0;
    }

    const kRun = !!input.forward;
    const kBack = !!input.backward;
    const kCrouch = !!input.crouch;
    const kSprint = !!input.shift;
    updateSprintTimers(dt);

    const sprinting = kSprint && kRun && !kBack && player.sprintEnergy > 0 && player.exhausted <= 0;
    if (sprinting) {
      player.sprintEnergy = Math.max(0, player.sprintEnergy - dt / 3);
      if (player.sprintEnergy === 0) {
        player.exhausted = 5;
        player.sprintCooldown = 15;
      }
    }

    let target = 0;
    if (player.climbTargetY !== null || player.stairBuildingId) {
      target = 0;
      input.forward = input.backward = false;
    } else if (kRun && !kBack) {
      target = kCrouch ? 2.5 : (sprinting ? 28.8 : player.exhausted > 0 ? 7.2 : 14.4);
    } else if (kBack && !kRun) {
      // Reverse sprint is available from the beginning. The starting castle exit
      // is the actual boundary: its collision system sets exitWallBlocked while
      // the player is pressing backward against the gate.
      target = game.exitWallBlocked ? 0 : (kCrouch ? -2.0 : (kSprint ? -14.4 : -4.8));
    }
    if (!kBack) game.exitWallBlocked = false;

    if (Math.abs(target) >= 14) game.runCharge = Math.min(1.5, game.runCharge + dt);
    else game.runCharge = Math.max(0, game.runCharge - dt * 1.8);

    const accel = Math.abs(target) > Math.abs(game.worldSpeed) ? 24 : 30;
    game.worldSpeed += (target - game.worldSpeed) * Math.min(1, dt * accel);
    if (Math.abs(game.worldSpeed) < .08 && !kRun && !kBack) game.worldSpeed = 0;
    player.crouch = kCrouch;
    // Backward movement is a retreat: keep the character looking forward and
    // reverse the gait cycle instead of turning the sprite into a forward runner.
    player.backpedal = kBack && !kRun && Math.abs(game.worldSpeed) > .5 && !player.crouch;
    // Retreat keeps the player facing the threat; the renderer uses a distinct
    // reverse-running pose instead of merely playing the forward gait backwards.
    if (kBack && !kRun) player.facing = 1;
    else if (Math.abs(game.worldSpeed) > .55) player.facing = Math.sign(game.worldSpeed);
    if (Math.abs(game.worldSpeed) > .5 && !player.crouch) {
      player.walk += dt * Math.abs(game.worldSpeed) * .9 * (player.backpedal ? -1 : 1);
    }

    if (input.climb && !player.climbLatch) {
      tryClimb();
      player.climbLatch = true;
    }
    if (!input.climb) player.climbLatch = false;

    const previousPlayerY = player.y;
    if (player.climbTargetY !== null) advanceLadderTraversal(player, dt, 260, ground);
    else {
      if (input.jump) {
        if (player.onGround && !player.crouch) {
          player.verticalPlatformId = null;
          player.vy = -14.8;
          player.onGround = false;
          tone(300, .12, 'square', .04);
          input.jump = false;
        }
      }
      if (!player.onGround) {
        player.vy += 34 * dt;
        player.y += player.vy * 60 * dt;
      }
    }

    if (player.stairBuildingId || player.climbTargetY !== null) game.worldSpeed = 0;
    const scroll = game.worldSpeed * 60 * dt;
    game.worldOffset += scroll * .075;
    if (scroll > 0) {
      game.distance += scroll * .075;
      game.score += scroll * .11;
    }
    frame.previousPlayerY = previousPlayerY;
    frame.scroll = scroll;
  }

  function updateActionTimers(dt, { fireHeld = false, fire = () => {} } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');
    if (typeof fire !== 'function') throw new TypeError('fire must be a function');
    const player = game.player;

    player.emptyClickCooldown = Math.max(0, (player.emptyClickCooldown || 0) - dt);

    if (player.panzerLoadTimer > 0) {
      player.panzerLoadTimer = Math.max(0, player.panzerLoadTimer - dt);
      if (player.panzerLoadTimer === 0 && game.weaponIndex === 4) {
        game.notice = 'PANZERFAUST ГОТОВ · ' + formatRocketAmmo(game.weapons[4].ammo);
        onReloadComplete(4); // Distinct breech/round seating cue for the launcher.
      }
    }

    if (player.reloadTimer > 0) {
      player.reloadTimer = Math.max(0, player.reloadTimer - dt);
      player.reloadAnim = player.reloadTimer / .82;
      if (player.reloadTimer === 0 && player.reloadTarget === game.weaponIndex) {
        const weapon = game.weapons[game.weaponIndex];
        weapon.ammo = Math.min(weapon.mag, Number.isFinite(weapon.maxAmmo) ? Math.max(0, weapon.maxAmmo) : weapon.mag);
        game.notice = 'МАГАЗИН ГОТОВ';
        onReloadComplete(game.weaponIndex);
      }
    }

    player.throwAnim = Math.max(0, (player.throwAnim || 0) - dt);
    game.attackCooldown = Math.max(0, game.attackCooldown - dt);
    if (fireHeld && game.attackCooldown <= 0) fire();
    game.meleeCooldown = Math.max(0, game.meleeCooldown - dt);
    player.meleeAnim = Math.max(0, (player.meleeAnim || 0) - dt);
    game.damageCooldown = Math.max(0, game.damageCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    game.flash = Math.max(0, game.flash - dt);
    game.shake = Math.max(0, game.shake - dt * 24);
  }

  return Object.freeze({ updateMotion, updateSprintTimers, updateActionTimers });
}

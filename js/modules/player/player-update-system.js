import { triggerPlayerPortraitReaction } from './player-state.js';
import { formatRocketAmmo } from '../weapons/ammo-format.js';
import { resolveSurfaceMaterial } from '../world/surface-materials.js';
import { WORLD_PLATFORM_TYPES } from '../world/world-generation.js';

export const PLAYER_NORMAL_JUMP_VELOCITY = -14.8;
export const PLAYER_RUNUP_JUMP_VELOCITY = -17.3;
export const PLAYER_RUNUP_CHARGE_REQUIRED = .55;
export const PLAYER_RUNUP_SPEED_REQUIRED = 13.2;
// With the game's 34px/s² gravity and 60Hz movement scale this produces a
// compact ~60px hop, enough to reach a broken upper-storey pane while keeping
// the crouched 44px collision profile.
export const PLAYER_CROUCH_JUMP_VELOCITY = -8.2;

/** Clamp forward/reverse world scroll to the active Scribe bridge arena bounds. */
export function clampWorldSpeedToStoryBossArena(game, dt, metresPerPixel = .075) {
  if (!game || typeof game !== 'object' || !Number.isFinite(dt) || dt < 0 ||
      !Number.isFinite(metresPerPixel) || metresPerPixel <= 0) {
    throw new TypeError('Arena movement clamp requires game state and a non-negative frame delta');
  }
  const lock = game.player?.storyBossLock;
  if (lock?.active !== true || lock.bossId !== 'chapter1-scribe-boss') return game.worldSpeed;
  const distance = Number(game.distance) || 0;
  const scale = 60 * dt * metresPerPixel;
  const projectedDistance = distance + (Number(game.worldSpeed) || 0) * scale;
  if (game.worldSpeed > 0 && Number.isFinite(lock.maxDistance) && projectedDistance > lock.maxDistance) {
    game.worldSpeed = scale > 0 ? Math.max(0, (lock.maxDistance - distance) / scale) : 0;
  } else if (game.worldSpeed < 0 && Number.isFinite(lock.minDistance) && projectedDistance < lock.minDistance) {
    game.worldSpeed = scale > 0 ? Math.min(0, (lock.minDistance - distance) / scale) : 0;
  }
  return game.worldSpeed;
}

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
    // BuildingUpdateSystem consumes these values on every world tick, even if
    // the player is frozen in a death pose or another early-return state.
    frame.previousPlayerY = Number.isFinite(player.y) ? player.y : ground;
    frame.scroll = 0;
    game.gameClock += dt;
    player.dropThroughTimer = Math.max(0, (Number(player.dropThroughTimer) || 0) - dt);
    if (game.deathSequence || player.deathPose) {
      player.vx = 0; player.vy = 0; player.walkBlend = 0;
      return;
    }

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
      target = game.secretWallBlocked ? 0 : kCrouch ? 2.5 : (sprinting ? 28.8 : player.exhausted > 0 ? 7.2 : 14.4);
    } else if (kBack && !kRun) {
      // Reverse sprint is available from the beginning. The starting castle exit
      // is the actual boundary: its collision system sets exitWallBlocked while
      // the player is pressing backward against the gate.
      target = game.exitWallBlocked ? 0 : (kCrouch ? -2.0 : (kSprint ? -14.4 : -4.8));
    }
    if (!kBack) game.exitWallBlocked = false;
    else game.secretWallBlocked = false;

    const doingSomething = kRun || kBack || kCrouch || kSprint || !!input.jump || !!input.climb ||
      !!input.fire || !!input.melee || !!input.reload || !!input.grenade || !!input.throwStone ||
      Math.abs(game.worldSpeed) > .75 || (player.reloadTimer || 0) > 0 || (player.meleeAnim || 0) > 0 ||
      (player.throwAnim || 0) > 0 || (player.stoneThrowAnim || 0) > 0 || (player.invuln || 0) > .12;
    if (doingSomething) {
      player.idleTimer = 0;
      player.idleGesture = null;
      player.idleGestureTimer = 0;
      player.idleGestureDuration = 0;
    } else if (!player.idleGesture) {
      player.idleTimer = (Number(player.idleTimer) || 0) + dt;
      if (player.idleTimer >= 12) {
        const gestures = ['adjustBelt', 'lookAround', 'regrip'];
        const index = (Number(player.idleGestureIndex) || 0) % gestures.length;
        player.idleGesture = gestures[index];
        player.idleGestureIndex = (index + 1) % gestures.length;
        player.idleGestureDuration = player.idleGesture === 'lookAround' ? 1.45 : 1.15;
        player.idleGestureTimer = player.idleGestureDuration;
        player.idleTimer = 0;
      }
    }

    if (Math.abs(target) >= 14) game.runCharge = Math.min(1.5, game.runCharge + dt);
    else game.runCharge = Math.max(0, game.runCharge - dt * 1.8);

    const underfootObstacle = (game.obstacles || []).find(item => !item.dead &&
      item.x < player.x + player.w && item.x + item.w > player.x &&
      Math.abs((item.platformY ?? item.floorY ?? player.y) - player.y) < 20);
    const underfootCover = (game.covers || []).find(item => !item.dead &&
      item.x < player.x + player.w && item.x + item.w > player.x &&
      Math.abs((item.floorY ?? player.y) - player.y) < 18);
    const surface = underfootObstacle?.material || underfootObstacle?.surface || underfootObstacle?.type ||
      underfootCover?.material || underfootCover?.surface || 'stone';
    const material = resolveSurfaceMaterial(surface);
    player.surfaceMaterial = material.id;
    // Traction is now the same material contract that drives footsteps and impacts.
    // Slick mud/glass reduce acceleration; rough stone/gravel provide more grip.
    const traction = .68 + material.friction * .4;
    const crouchMotion = kCrouch || player.crouch;
    const accel = (crouchMotion
      ? (Math.abs(target) > Math.abs(game.worldSpeed) ? 12 : 16)
      : (Math.abs(target) > Math.abs(game.worldSpeed) ? 24 : 30)) * traction;
    game.worldSpeed += (target - game.worldSpeed) * Math.min(1, dt * accel);
    if (Math.abs(game.worldSpeed) < .08 && !kRun && !kBack) game.worldSpeed = 0;
    // Once a low hop starts, keep the short collision/visual profile until the
    // landing frame even if the player releases the crouch key mid-air.
    player.crouch = kCrouch || (player.crouchJump && !player.onGround);
    // Backward input turns the actor around; locomotion always uses the same
    // forward gait. The signed world scroll moves scenery and enemies behind him.
    player.backpedal = false;
    if (kBack && !kRun) player.facing = -1;
    else if (Math.abs(game.worldSpeed) > .55) player.facing = Math.sign(game.worldSpeed);
    const gaitSpeed = Math.abs(game.worldSpeed);
    if (player.crouch || gaitSpeed < .5) player.spriteRunActive = false;
    else if (!player.spriteRunActive && gaitSpeed >= 13.2) player.spriteRunActive = true;
    else if (player.spriteRunActive && gaitSpeed <= 11.8) player.spriteRunActive = false;
    const onLadder = player.climbTargetY !== null;
    const onStairs = !!player.stairBuildingId;
    if (gaitSpeed > .5 && !onLadder && !onStairs && !player.crouch) {
      if (player.onGround) player.walk += dt * gaitSpeed * .9;
      const runRate = Math.min(10, 8.6 + Math.max(0, gaitSpeed - 13.2) * .045);
      const tiredWalkRate = 3.4 + Math.min(1, gaitSpeed / 13.2) * 3.8;
      if (gaitSpeed >= 13.2) player.spriteRunPhase = (player.spriteRunPhase || 0) + dt * runRate;
      else player.spriteWalkPhase = (player.spriteWalkPhase || 0) + dt * tiredWalkRate;
    } else if (gaitSpeed > .5 && !onLadder && !onStairs && player.crouch) {
      // Same crouch gait for forward and reverse movement; no reverse-only clip.
      player.spriteCrouchWalkPhase = (player.spriteCrouchWalkPhase || 0) + dt * 4.5;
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
        if (player.onGround) {
          const standingOnPlatform = player.verticalPlatformId != null || player.bypassRouteId != null ||
            (Array.isArray(game.obstacles) ? game.obstacles : []).some(obstacle => (WORLD_PLATFORM_TYPES.includes(obstacle.type) || obstacle.type === 'bypass_route') &&
              obstacle.active !== false && !obstacle.dead && Number.isFinite(obstacle.platformY) &&
              player.x + player.w > obstacle.x + 8 && player.x < obstacle.x + obstacle.w - 8 && Math.abs(player.y - obstacle.platformY) < 24);
          // Jump is always a jump. Down+crouch plus jump is the deliberate
          // drop-through gesture; standing on a platform alone never disables jumping.
          const dropThrough = !!input.crouch && standingOnPlatform;
          if (standingOnPlatform && Number.isFinite(player.storyRouteFloorY)) {
            // A jump may clear platform IDs, but combat must still target the
            // surface the player launched from until the next landing.
            player.storyRouteFloorY = player.y;
          }
          player.verticalPlatformId = null;
          player.bypassRouteId = null;
          player.storyEvacRouteId = null;
          player.stairBuildingId = null;
          player.stairTravel = null;
          player.stairProgress = 0;
          player.climbTargetY = null;
          player.climbBuildingId = null;
          player.dropThroughTimer = dropThrough ? .42 : 0;
          player.crouchJump = !dropThrough && !!player.crouch;
          const runupCharge = Math.max(0, Number(game.runCharge) || 0);
          const runupSpeed = Math.abs(Number(game.worldSpeed) || 0);
          const hasRunup = !dropThrough && !player.crouchJump &&
            runupCharge >= PLAYER_RUNUP_CHARGE_REQUIRED && runupSpeed >= PLAYER_RUNUP_SPEED_REQUIRED;
          player.runupJumping = hasRunup;
          player.runupJumpTimer = hasRunup ? 1.15 : 0;
          player.runupJumpCharge = hasRunup ? runupCharge : 0;
          player.runupJumpSpeed = hasRunup ? runupSpeed : 0;
          player.vy = dropThrough ? 2.4 : player.crouchJump ? PLAYER_CROUCH_JUMP_VELOCITY
            : hasRunup ? PLAYER_RUNUP_JUMP_VELOCITY : PLAYER_NORMAL_JUMP_VELOCITY;
          player.onGround = false;
          if (!dropThrough) { player.jumpAnimPhase = 'up'; triggerPlayerPortraitReaction(player, 'jump', .22); }
          tone(dropThrough ? 190 : player.crouchJump ? 360 : 300, .12, 'square', .04);
          input.jump = false;
          if (dropThrough) input.crouch = false;
        }
      }
      if (!player.onGround) {
        if (player.runupJumpTimer > 0) player.runupJumpTimer = Math.max(0, player.runupJumpTimer - dt);
        if (player.jumpAnimPhase === 'up' && player.vy >= -1.6) player.jumpAnimPhase = 'apex';
        if (player.vy >= 1.8) player.jumpAnimPhase = 'down';
        player.vy += 34 * dt;
        player.y += player.vy * 60 * dt;
      } else {
        player.runupJumping = false;
        player.runupJumpTimer = 0;
        player.runupJumpCharge = 0;
        player.runupJumpSpeed = 0;
      }
    }

    if (player.stairBuildingId || player.climbTargetY !== null) game.worldSpeed = 0;
    clampWorldSpeedToStoryBossArena(game, dt);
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
    player.rocketJumpCooldown = Math.max(0, (Number(player.rocketJumpCooldown) || 0) - dt);
    player.rocketJumpActiveTimer = Math.max(0, (Number(player.rocketJumpActiveTimer) || 0) - dt);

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
    player.stoneThrowAnim = Math.max(0, (player.stoneThrowAnim || 0) - dt);
    player.grenadeThrowAnim = Math.max(0, (player.grenadeThrowAnim || 0) - dt);
    player.fireAnim = Math.max(0, (player.fireAnim || 0) - dt);
    player.weaponRecoil = Math.max(0, (Number(player.weaponRecoil) || 0) - dt * 5.8);
    player.landAnim = Math.max(0, (player.landAnim || 0) - dt);
    if (player.airborneLastFrame && player.onGround) { player.landAnim = Math.max(player.landAnim, .16); player.jumpAnimPhase = null; triggerPlayerPortraitReaction(player, 'impact', .28); }
    player.airborneLastFrame = !player.onGround;
    player.weaponPickupGlareTimer = Math.max(0, (player.weaponPickupGlareTimer || 0) - dt);
    player.portraitReactionTimer = Math.max(0, (player.portraitReactionTimer || 0) - dt);
    if (player.portraitReactionTimer <= 0) { player.portraitReaction = ''; player.portraitReactionDuration = 0; }
    player.pickupAnim = Math.max(0, (player.pickupAnim || 0) - dt);
    if (player.medallionPickupLineTimer > 0) {
      player.medallionPickupLineTimer = Math.max(0, player.medallionPickupLineTimer - dt);
      if (player.medallionPickupLineTimer === 0) player.medallionPickupLine = '';
    }
    if (player.idleGestureTimer > 0) {
      player.idleGestureTimer = Math.max(0, player.idleGestureTimer - dt);
      if (player.idleGestureTimer === 0) { player.idleGesture = null; player.idleGestureDuration = 0; }
    }
    if (fireHeld) { player.idleTimer = 0; player.idleGesture = null; player.idleGestureTimer = 0; }
    game.attackCooldown = Math.max(0, game.attackCooldown - dt);
    if (fireHeld && game.attackCooldown <= 0) fire();
    game.meleeCooldown = Math.max(0, game.meleeCooldown - dt);
    player.meleeAnim = Math.max(0, (player.meleeAnim || 0) - dt);
    player.knifeComboTimer = Math.max(0, (player.knifeComboTimer || 0) - dt);
    if (player.knifeComboTimer === 0) player.knifeComboStep = 0;
    game.damageCooldown = Math.max(0, game.damageCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.damagePulse = Math.max(0, (player.damagePulse || 0) - dt);
    if (player.damagePulse === 0) player.damagePulseKind = null;
    game.flash = Math.max(0, game.flash - dt);
    game.shake = Math.max(0, game.shake - dt * 24);
  }

  return Object.freeze({ updateMotion, updateSprintTimers, updateActionTimers });
}

import { getPlayerLogicalFloorY } from '../player/player-floor-utils.js';
import { calculateAcousticTransmission, calculateAmbientMasking } from '../core/acoustic-propagation.js';
/** Player detection and last-known-position acquisition for every enemy archetype. */
const INVESTIGATORS = new Set([0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13]);
// Regular guards have a forward-facing field of view. Mutants, beasts, turrets
// and supernatural enemies retain their specialised perception rules.
const DIRECTIONAL_GUARDS = new Set([0, 1, 2, 3, 8]);
const GUARD_VISION_HALF_ANGLE = 62 * Math.PI / 180;

export function isInsideGuardVisionCone(enemy, { playerX, playerY, enemyEyeY, dx } = {}) {
  if (!enemy || !DIRECTIONAL_GUARDS.has(enemy.type)) return true;
  const centerX = enemy.x + (enemy.w || 0) * 0.5;
  const targetX = Number.isFinite(playerX) ? playerX : centerX - (Number(dx) || 0);
  const deltaX = targetX - centerX;
  const deltaY = Number.isFinite(playerY) && Number.isFinite(enemyEyeY) ? playerY - enemyEyeY : 0;
  const distance = Math.hypot(deltaX, deltaY);
  const facing = Math.sign(enemy.guardLookDir ?? enemy.facing ?? 1) || 1;
  if (distance <= 0 || deltaX * facing <= 0) return false;
  return (deltaX * facing) / distance >= Math.cos(GUARD_VISION_HALF_ANGLE);
}

function orientGuardToward(enemy, targetX) {
  if (!enemy || !DIRECTIONAL_GUARDS.has(enemy.type) || !Number.isFinite(targetX)) return;
  const direction = Math.sign(targetX - (enemy.x + (enemy.w || 0) * 0.5));
  if (direction) enemy.guardLookDir = direction;
}

/**
 * A confirmed hit gives the victim a short-lived last-known player position,
 * even when the attacker was hidden behind cover or outside normal sight.
 * Turrets remember the same coordinates but never move from their mount.
 */
export function reportEnemyUnderFire(enemy, player, { duration = 4.5, ground = 590 } = {}) {
  if (!enemy || enemy.dead || !player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return null;
  const x = player.x + (Number(player.w) || 0) * 0.5;
  const floorY = getPlayerLogicalFloorY(player, ground);
  const y = player.y - (Number(player.h) || 86) * 0.5;
  const known = { x, y, floorY };
  enemy.alerted = true;
  enemy.awarenessState = 'alert';
  enemy.suspicionTime = 0;
  enemy.facingPlayer = x < enemy.x + enemy.w * 0.5;
  orientGuardToward(enemy, x);
  enemy.investigateX = x;
  enemy.investigateY = y;
  enemy.investigateFloorY = floorY;
  enemy.lastKnownPlayer = known;
  enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, duration);
  enemy.aim = Math.max(enemy.aim || 0, 0.18);
  if (enemy.type === 5 || enemy.type === 6) {
    enemy.turretKnownTarget = known;
    enemy.turretTargetTimer = Math.max(enemy.turretTargetTimer || 0, duration);
  } else if (enemy.type === 7) {
    // Dogs use their own scent/target state machine rather than generic pursuit.
    enemy.dogAlerted = true;
    enemy.dogLastSeenX = x;
    enemy.dogLastSeenY = player.y;
    enemy.dogTargetSource = 'incoming-fire';
    enemy.dogSearchTimer = Math.max(enemy.dogSearchTimer || 0, duration);
    if (!['windup', 'leap', 'latched', 'recover'].includes(enemy.dogState)) {
      enemy.dogState = 'investigate';
    }
  }
  return known;
}


/** Alert nearby allies when a squad member is hit or narrowly missed by fire. */
export function reportNearbyEnemyFire(enemies, witness, player, {
  radius = 420, duration = 4.2, ground = 590, floorTolerance = 72, candidateEnemies = enemies
} = {}) {
  if (!Array.isArray(enemies) || !Array.isArray(candidateEnemies) || !witness || witness.dead || !player) return 0;
  const wx = witness.x + (Number(witness.w) || 0) * 0.5;
  const wy = witness.floorY ?? ground;
  let alerted = 0;
  for (const ally of candidateEnemies) {
    if (!ally || ally === witness || ally.dead) continue;
    const allyFloor = ally.floorY ?? ground;
    if (Math.abs(allyFloor - wy) > floorTolerance) continue;
    const ax = ally.x + (Number(ally.w) || 0) * 0.5;
    if (Math.abs(ax - wx) > radius) continue;
    if (Math.hypot(ax - wx, allyFloor - wy) > radius) continue;
    if (reportEnemyUnderFire(ally, player, { duration, ground })) alerted++;
  }
  return alerted;
}

/** A bullet crossing close to an enemy is enough to trigger a search response. */
export function reportEnemyNearMiss(enemy, player, { duration = 3.5, ground = 590, shot = null } = {}) {
  if (!enemy || enemy.dead || !player) return null;
  const playerX = player.x + (Number(player.w) || 0) * .5;
  const closestX = Number.isFinite(shot?.x) ? shot.x : playerX;
  const closestY = Number.isFinite(shot?.y) ? shot.y : player.y - (player.h || 86) * .5;
  const dx = Number.isFinite(shot?.vx) ? shot.vx : (closestX - playerX || 1);
  const dy = Number.isFinite(shot?.vy) ? shot.vy : 0;
  const length = Math.max(1, Math.hypot(dx, dy));
  const uncertainty = 105 + Math.abs(Math.sin((enemy.x + (shot?.x || 0)) * .017)) * 95;
  const guessed = { x: closestX - dx / length * uncertainty,
    y: closestY - dy / length * uncertainty * .35,
    floorY: Number.isFinite(shot?.floorY) ? shot.floorY : getPlayerLogicalFloorY(player, ground),
    radius: uncertainty };
  enemy.alerted = true;
  enemy.awarenessState = 'alert';
  enemy.suspicionTime = 0;
  enemy.facingPlayer = guessed.x < enemy.x + enemy.w * .5;
  orientGuardToward(enemy, guessed.x);
  enemy.investigateX = guessed.x; enemy.investigateY = guessed.y;
  enemy.investigateFloorY = guessed.floorY;
  enemy.heardNoise = { ...guessed, kind: 'near-miss', strength: .72 };
  enemy.lastKnownStimulus = { ...enemy.heardNoise, time: 0 };
  enemy.lastKnownPlayer = null;
  enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, duration);
  enemy.underFireTimer = Math.max(enemy.underFireTimer || 0, .45);
  // Suppressive near-misses update awareness and search intent, but do not
  // erase a ranged attack's aim/wind-up. Otherwise automatic fire can keep
  // resetting an enemy's aim every frame and permanently silence it.
  return guessed;
}

export function reportNearbyEnemyNearMiss(enemies, witness, player, options = {}) {
  if (!Array.isArray(enemies) || !witness || witness.dead || !player) return 0;
  const wx = witness.x + (witness.w || 0) * .5, wy = witness.floorY ?? options.ground ?? 590;
  let count = 0;
  const excluded = options.excludeEnemies;
  const candidates = Array.isArray(options.candidateEnemies) ? options.candidateEnemies : enemies;
  for (const ally of candidates) {
    if (!ally || ally === witness || ally.dead || excluded?.has?.(ally)) continue;
    const ax = ally.x + (ally.w || 0) * .5, af = ally.floorY ?? options.ground ?? 590;
    if (Math.abs(af - wy) > (options.floorTolerance ?? 72) || Math.abs(ax - wx) > (options.radius ?? 300)) continue;
    reportEnemyNearMiss(ally, player, options); count++;
  }
  return count;
}



/** Generic hearing response. Sound creates an investigation target, never visual confirmation. */
export function reportEnemiesToNoise(enemies, event, {
  ground = 590, isWorldBlocked = () => false, floorTolerance = 150, maskingSources = [], maskingBuildings = []
} = {}) {
  if (!Array.isArray(enemies) || !event || !Number.isFinite(event.x) ||
      !Number.isFinite(event.y) || !Number.isFinite(event.radius) || event.radius <= 0) return 0;
  const sourceFloor = Number.isFinite(event.floorY) ? event.floorY : ground;
  const duration = Math.max(1.2, Math.min(6.5, (Number(event.life) || 2.2) * 1.25));
  let listeners = 0;
  for (const enemy of enemies) {
    if (!enemy || enemy.dead || enemy.type === 7) continue;
    const floorY = Number.isFinite(enemy.floorY) ? enemy.floorY : ground;
    if (Math.abs(floorY - sourceFloor) > floorTolerance) continue;
    const x = enemy.x + (Number(enemy.w) || 0) * .5;
    const y = enemy.y - (Number(enemy.h) || 54) * .5;
    const distance = Math.hypot(x - event.x, (y - event.y) * .55);
    const blocked = isWorldBlocked(x, y, event.x, event.y, floorY);
    const listener = { ...enemy, floorY };
    const masking = calculateAmbientMasking(event, listener, maskingSources, { isWorldBlocked, buildings: maskingBuildings, floorY: ground });
    const acoustic = calculateAcousticTransmission(event, listener, { blocked, floorY: ground, maskingFactor: masking.factor });
    const radius = acoustic.radius;
    if (radius <= 0 || distance > radius) continue;
    const strength = Math.max(0, 1 - distance / radius) * acoustic.transmission;
    if (strength < (Number(event.minimumHearingStrength) || 0.035)) continue;
    // Hearing identifies a sector, not the exact emitter coordinates. Low-strength
    // or occluded sounds deliberately create a wider search ellipse.
    const uncertainty = Math.min(220, Math.max(34, 42 + (1 - strength) * 154 + (blocked ? 34 : 0)));
    const seed = Math.sin((x * .013 + event.sequence * 1.91 + (event.kind?.length || 3)) * 2.17);
    const searchX = event.x + seed * uncertainty;
    const searchY = event.y + Math.cos(event.sequence * .71 + x * .01) * uncertainty * .18;
    enemy.heardNoise = { x: searchX, y: searchY, floorY: sourceFloor, radius: uncertainty,
      kind: event.kind || 'noise', source: event.source || 'environment', strength,
      transmission: acoustic.transmission, occluded: acoustic.blocked, floorSteps: acoustic.floorSteps,
      masked: masking.amount > 0.04, masking: masking.amount, maskedBy: masking.sourceId };
    enemy.investigateX = searchX;
    enemy.investigateY = searchY;
    enemy.investigateFloorY = sourceFloor;
    enemy.lastKnownStimulus = { ...enemy.heardNoise, time: 0 };
    enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, duration * (.42 + strength * .72));
    enemy.facingPlayer = searchX < x;
    orientGuardToward(enemy, searchX);
    if (!enemy.alerted) enemy.awarenessState = strength > .42 ? 'search' : 'suspicion';
    enemy.soundSuspicion = Math.max(enemy.soundSuspicion || 0, strength);
    enemy.aim = enemy.alerted ? Math.max(enemy.aim || 0, strength * .12) : Math.max(enemy.aim || 0, strength * .035);
    listeners++;
  }
  return listeners;
}

/** Geist reads a living target through a short supernatural pulse, even through mundane concealment. */
export function reportGeistPresence(enemies, event, { ground = 590, floorTolerance = 100 } = {}) {
  if (!Array.isArray(enemies) || !event || !Number.isFinite(event.x) || !Number.isFinite(event.radius)) return 0;
  let sensed = 0;
  const floorY = Number.isFinite(event.floorY) ? event.floorY : ground;
  for (const enemy of enemies) {
    if (!enemy || enemy.dead || enemy.type !== 10 || Math.abs((enemy.floorY ?? ground) - floorY) > floorTolerance) continue;
    const center = enemy.x + enemy.w * .5;
    if (Math.abs(center - event.x) > event.radius) continue;
    enemy.geistSenseTimer = Math.max(enemy.geistSenseTimer || 0, Number(event.life) || .7);
    enemy.geistSenseTarget = { x: event.x, y: event.y, floorY, time: 0 };
    enemy.investigateX = event.x;
    enemy.investigateY = event.y;
    enemy.investigateFloorY = floorY;
    enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, .9);
    enemy.alerted = true;
    enemy.awarenessState = 'alert';
    enemy.facingPlayer = event.x < center;
    orientGuardToward(enemy, event.x);
    sensed++;
  }
  return sensed;
}

export function evaluateEnemyAwareness(enemy, {
  sameLevel, hidden, dx, range = 760, playerX, playerY, enemyEyeY,
  investigateDuration = 2.8, dt = null, detectionRate = 1
}) {
  const inVisionCone = isInsideGuardVisionCone(enemy, { playerX, playerY, enemyEyeY, dx });
  const rawVisible = !!sameLevel && !hidden && inVisionCone && Math.abs(dx) > 38 && Math.abs(dx) < range;
  if (!enemy) return { visible: rawVisible, canAttack: rawVisible, alerted: false, state: 'patrol', recentVisualContact: rawVisible };
  if (dt != null) enemy.visualContactTimer = Math.max(0, (enemy.visualContactTimer || 0) - Math.max(0, dt));
  if (rawVisible) {
    enemy.visualContactTimer = 2.4;
    enemy.lastVisualContact = { x: Number.isFinite(playerX) ? playerX : enemy.x, floorY: enemy.floorY ?? 590 };
    orientGuardToward(enemy, playerX);
  }
  const recentVisualContact = rawVisible || (enemy.visualContactTimer || 0) > 0;
  if (!INVESTIGATORS.has(enemy.type)) {
    return { visible: rawVisible, canAttack: rawVisible, alerted: !!enemy.alerted,
      state: enemy.awarenessState || 'patrol', visualContact: rawVisible, recentVisualContact,
      playerLocationKnown: recentVisualContact };
  }
  if (!['patrol', 'suspicion', 'search', 'alert'].includes(enemy.awarenessState)) enemy.awarenessState = enemy.alerted ? 'alert' : 'patrol';
  if (enemy.alerted) enemy.awarenessState = 'alert';
  if (rawVisible) {
    if (enemy.awarenessState !== 'alert') {
      if (dt == null) { enemy.awarenessState = 'alert'; enemy.alerted = true; enemy.suspicionTime = 0; }
      else {
        enemy.awarenessState = 'suspicion';
        enemy.suspicionTime = Math.max(0, enemy.suspicionTime || 0) + Math.max(0, dt) * Math.max(.35, Math.min(1.65, Number(detectionRate) || 1));
      }
      if (Number.isFinite(playerX)) {
        enemy.investigateX = playerX;
        enemy.lastKnownPlayer = { x: playerX, y: enemy.floorY ?? 590 };
        enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, investigateDuration);
      }
      enemy.facingPlayer = playerX < enemy.x + enemy.w * .5;
      if (dt != null && enemy.suspicionTime >= .58) {
        enemy.awarenessState = 'alert';
        enemy.alerted = true;
      }
    } else {
      enemy.awarenessState = 'alert';
      enemy.suspicionTime = 0;
    }
  } else {
    if (enemy.awarenessState === 'suspicion') {
      enemy.awarenessState = 'search';
      enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, 2.2);
    } else if (enemy.awarenessState === 'alert' && (enemy.investigateTimer || 0) > 0) {
      enemy.awarenessState = 'search';
    } else if ((enemy.investigateTimer || 0) <= 0) {
      enemy.awarenessState = 'patrol';
      enemy.alerted = false;
      enemy.suspicionTime = 0;
    }
  }
  const canAttack = rawVisible && enemy.awarenessState === 'alert';
  return { visible: canAttack, canAttack, alerted: !!enemy.alerted,
    state: enemy.awarenessState, visualContact: rawVisible, recentVisualContact,
    playerLocationKnown: recentVisualContact };
}

export function isPlayerHiddenFromEnemy({
  player, covers, enemy, playerBox, peekActive = false, isDoorBlocked = () => false,
  isCovered = null, isWorldBlocked = null
} = {}) {
  if (!player || !enemy || !playerBox) return false;
  const covered = isCovered
    ? isCovered(player, covers, enemy.x + enemy.w * 0.5, { peeking: peekActive, ignoreCover: enemy.flankClearedCover || null })
    : false;
  const eyeHeight = enemy.type === 7 ? 0.54 : 0.78;
  const eyeY = enemy.y - enemy.h * eyeHeight;
  const doorBlocked = isDoorBlocked(
    enemy.x + enemy.w * 0.5,
    eyeY,
    playerBox.x + playerBox.w * 0.5,
    player.y - (player.crouch ? 34 : 54),
    enemy.floorY ?? 590
  );
  const worldBlocked = typeof isWorldBlocked === 'function'
    && isWorldBlocked(
      enemy.x + enemy.w * 0.5,
      eyeY,
      playerBox.x + playerBox.w * 0.5,
      player.y - (player.crouch ? 34 : 54),
      enemy.floorY ?? 590
    );
  return covered || doorBlocked || worldBlocked;
}


/** Alarm events broadcast a search sector, not a perfect player location. */
export function reportEnemiesToAlarm(enemies, event, { ground = 590, floorTolerance = 180 } = {}) {
  if (!Array.isArray(enemies) || !event || !Number.isFinite(event.x) || !Number.isFinite(event.range)) return 0;
  let alerted = 0;
  for (const enemy of enemies) {
    if (!enemy || enemy.dead) continue;
    const floorY = enemy.floorY ?? ground;
    if (Math.abs(floorY - (event.floorY ?? ground)) > floorTolerance) continue;
    const dx = (enemy.x + (enemy.w || 0) * .5) - event.x;
    if (Math.abs(dx) > event.range) continue;
    const uncertainty = 75 + Math.abs(Math.sin((enemy.x + event.sequence) * .013)) * 145;
    enemy.alerted = true; enemy.awarenessState = 'search'; enemy.lastKnownPlayer = null;
    enemy.investigateX = event.x + Math.sign(dx || 1) * uncertainty;
    orientGuardToward(enemy, enemy.investigateX);
    enemy.investigateY = event.y + Math.cos(enemy.x * .01) * uncertainty * .12;
    enemy.investigateFloorY = floorY;
    enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, Math.min(7, event.ttl || 4));
    enemy.radioAlertSource = event.source;
    alerted++;
  }
  return alerted;
}

/** Searchlight sweep reports a single recent player position to the whole nearby squad. */
export function scanSearchlights({
  game, dt, clock, ground = 590, getPlayerTarget, getPose, pointInSearchlight,
  isWorldBlocked, emitEvent = () => {}, range = 520, alertDuration = 6.5
} = {}) {
  let detected = false;
  for (const obstacle of game.obstacles) {
    if (!['searchlight','searchlight_arc'].includes(obstacle.type) || obstacle.dead) continue;
    const pose = getPose(obstacle, clock, ground);
    const target = getPlayerTarget();
    const playerFloor = getPlayerLogicalFloorY(game.player, ground);
    const inBeam = (pointInSearchlight(target, pose, range, Math.PI / 2) ||
      (obstacle.type === 'searchlight_arc' && pointInSearchlight(target, { ...pose, angle: pose.secondaryAngle, x: pose.x + 18 }, range, Math.PI / 2)))
      && !isWorldBlocked(pose.x, pose.y, target.x, target.y, playerFloor, obstacle);
    if (!inBeam) continue;
    obstacle.detectCooldown = (obstacle.detectCooldown || 0) - dt;
    if (obstacle.detectCooldown > 0) continue;
    obstacle.detectCooldown = 0.65;
    obstacle.lastDetection = { x: target.x, y: target.y, time: clock };
    emitEvent({ type: 'alarm', source: 'searchlight', kind: 'searchlight-detection', x: target.x, y: target.y,
      floorY: playerFloor, range: range * 1.8, ttl: alertDuration, confidence: 1 });
    for (const enemy of game.enemies) {
      if (enemy.dead || Math.abs((enemy.floorY ?? ground) - playerFloor) > 90) continue;
      enemy.alerted = true;
      enemy.awarenessState = 'alert';
      enemy.suspicionTime = 0;
      enemy.facingPlayer = true;
      enemy.investigateX = target.x;
      enemy.lastKnownPlayer = { x: target.x, y: target.y, time: clock };
      enemy.investigateTimer = Math.max(enemy.investigateTimer || 0, alertDuration);
      enemy.aim = Math.max(enemy.aim || 0, 0.35);
    }
    game.notice = 'ПРОЖЕКТОР ОБНАРУЖИЛ ВАС · ТРЕВОГА';
    detected = true;
  }
  return detected;
}

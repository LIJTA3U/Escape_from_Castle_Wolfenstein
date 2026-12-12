const MG42_FIRST_BURST_DELAY = 6;
const MG42_BURST_SHOTS = 6;
const MG42_BURST_INTERVAL = 0.095;
const MG42_PROJECTILE_SPEED = 15.5;

/** MG 42 nest controller: one six-round burst after each six-second wind-up. */
export function createMG42EmplacementSystem({
  game, ground = 590, addParticles = () => {}, tone = () => {}, emitNoise = () => {}, random = Math.random
} = {}) {
  if (!game || !Array.isArray(game.obstacles) || !Array.isArray(game.enemyBullets)) {
    throw new TypeError('MG42 emplacement system requires shared obstacle and hostile projectile arrays');
  }

  function fireShot(nest) {
    const player = game.player;
    if (!player || player.hp <= 0 || player.alive === false) return false;
    if (nest.operatorEverSpawned && (!nest.operator || nest.operator.dead || nest.operator.hp <= 0)) return false;
    const playerCenter = (Number(player.x) || 0) + (Number(player.w) || 42) * .5;
    const targetX = playerCenter;
    const targetY = (Number(player.y) || ground) - (player.crouch ? 31 : 48);
    const nestCenter = nest.x + nest.w * .5;
    const facing = targetX < nestCenter ? -1 : 1;
    nest.aimFacing = facing;
    // Start just outside the nest's solid collision bounds so the rounds do
    // not collide with their own sandbag/steel emplacement on the first step.
    const muzzleX = facing < 0 ? nest.x - 3 : nest.x + nest.w + 3;
    const muzzleY = ground - 49;
    const dx = targetX - muzzleX;
    const dy = targetY - muzzleY;
    const length = Math.max(1, Math.hypot(dx, dy));
    const vx = dx / length * MG42_PROJECTILE_SPEED;
    const vy = dy / length * MG42_PROJECTILE_SPEED;
    game.enemyBullets.push({
      type: 'mg42', ownerType: nest.operatorType, ownerId: nest.id,
      mg42NestId: nest.id, x: muzzleX, y: muzzleY, vx, vy,
      r: 2.8, w: 12, h: 3, damage: 1, life: 2.25,
      floorY: ground, fallbackFloorY: ground, gravity: 0, dead: false
    });
    nest.shotsFired = (Number(nest.shotsFired) || 0) + 1;
    nest.muzzleFlash = .075;
    addParticles(muzzleX, muzzleY, '#f2c77b', 2);
    addParticles(muzzleX, muzzleY, '#9ba6a2', 1);
    return true;
  }

  function beginBurst(nest) {
    nest.burstRemaining = MG42_BURST_SHOTS;
    nest.burstTimer = 0;
    nest.fireTimer = 0;
    game.visualFx.push({ kind: 'mg42Burst', x: nest.x + nest.w * .5,
      y: ground - 48, life: .42, max: .42, radius: 34 });
    emitNoise({ type: 'noise', source: 'enemy', kind: 'mg42-burst',
      x: nest.x + nest.w * .5, y: ground - 48, floorY: ground,
      radius: 1180, intensity: 1, life: 2.1, material: 'steel' });
    tone(94, .08, 'sawtooth', .038);
  }

  function assignReplacementOperator(nest) {
    if (!nest.operatorEverSpawned && !nest.operator) return true; // legacy/test-authored nest without an actor contract
    if (nest.operator && !nest.operator.dead && nest.operator.hp > 0) return nest.operator;
    nest.operator = null;
    const eligible = (game.enemies || []).filter(enemy => enemy && !enemy.dead && enemy.hp > 0
      && [0, 1, 2, 8].includes(enemy.type) && !enemy.seatedMG42
      && !enemy.buildingId && Math.abs((enemy.floorY ?? ground) - ground) < 48
      && Math.abs((enemy.x + (enemy.w || 0) * .5) - (nest.x + nest.w * .5)) <= 220)
      .sort((a, b) => Math.abs(a.x - nest.x) - Math.abs(b.x - nest.x));
    const replacement = eligible[0];
    if (!replacement) return null;
    replacement.seatedMG42 = true;
    replacement.mg42NestId = nest.id;
    replacement.crouch = true;
    replacement.walkBlend = 0;
    replacement.x = nest.x + 34;
    replacement.y = ground;
    replacement.floorY = ground;
    replacement.aim = 1;
    nest.operator = replacement;
    nest.operatorType = replacement.type;
    nest.operatorFaction = replacement.type === 8 ? 'ss' : 'wehrmacht';
    nest.operatorEverSpawned = true;
    nest.fireTimer = Math.max(Number(nest.fireTimer) || 0, 1.1);
    nest.burstRemaining = 0;
    return replacement;
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('MG42 update dt must be non-negative');
    for (const nest of game.obstacles) {
      if (nest?.type !== 'mg42_nest') continue;
      if (nest.dead) {
        nest.deadTimer = Math.max(0, (Number(nest.deadTimer) || 0) - dt);
        nest.muzzleFlash = 0;
        continue;
      }
      nest.muzzleFlash = Math.max(0, (Number(nest.muzzleFlash) || 0) - dt);
      const operator = assignReplacementOperator(nest);
      if (!operator && nest.operatorEverSpawned) {
        nest.burstRemaining = 0;
        nest.fireTimer = Math.max(0.25, Number(nest.fireTimer) || 0.25);
        continue;
      }
      let remaining = dt;
      // The loop is stable for both normal fixed steps and large test/replay
      // steps. At t=6.0 the first shot is emitted immediately, then five more
      // rounds follow at 95 ms intervals.
      let guard = 0;
      while (guard++ < 32) {
        const burstRemaining = Math.max(0, Math.floor(Number(nest.burstRemaining) || 0));
        if (burstRemaining > 0) {
          const burstTimer = Math.max(0, Number(nest.burstTimer) || 0);
          if (burstTimer <= 1e-8) {
            fireShot(nest);
            nest.burstRemaining = burstRemaining - 1;
            if (nest.burstRemaining <= 0) {
              nest.fireTimer = MG42_FIRST_BURST_DELAY;
              nest.burstTimer = 0;
              break;
            }
            nest.burstTimer = MG42_BURST_INTERVAL;
            if (remaining <= 1e-8) break;
          }
          const step = Math.min(remaining, Math.max(0, Number(nest.burstTimer) || 0));
          nest.burstTimer = Math.max(0, (Number(nest.burstTimer) || 0) - step);
          remaining = Math.max(0, remaining - step);
          if (remaining <= 1e-8 && nest.burstTimer > 0) break;
          continue;
        }
        const fireTimer = Math.max(0, Number(nest.fireTimer ?? MG42_FIRST_BURST_DELAY));
        if (fireTimer <= 1e-8) {
          beginBurst(nest);
          continue;
        }
        if (remaining <= 1e-8) break;
        const step = Math.min(remaining, fireTimer);
        nest.fireTimer = Math.max(0, fireTimer - step);
        remaining = Math.max(0, remaining - step);
        if (remaining <= 1e-8 && nest.fireTimer > 0) break;
      }
      if (operator && typeof operator === 'object' && operator.seatedMG42) {
        const windingUp = Math.max(0, Number(nest.burstRemaining) || 0) <= 0
          && Math.max(0, Number(nest.fireTimer) || 0) > 0;
        operator.mg42WindingUp = windingUp;
        operator.mg42TellTimer = windingUp ? Math.max(0, Number(nest.fireTimer) || 0) : 0;
        operator.mg42TellDuration = MG42_FIRST_BURST_DELAY;
        operator.mg42Firing = !windingUp && Math.max(0, Number(nest.burstRemaining) || 0) > 0;
      }
    }
  }

  return Object.freeze({ update, fireShot });
}

export const MG42_EMPLACEMENT_TUNING = Object.freeze({
  firstBurstDelay: MG42_FIRST_BURST_DELAY,
  burstShots: MG42_BURST_SHOTS,
  burstInterval: MG42_BURST_INTERVAL,
  projectileSpeed: MG42_PROJECTILE_SPEED
});

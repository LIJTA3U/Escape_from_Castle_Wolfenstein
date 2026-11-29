/** Builds enemy projectile volleys and applies archetype-specific firing feedback. */
export function createEnemyCombatController({
  game,
  ground = 590,
  getPlayerBox,
  randomRange,
  createProjectiles,
  addParticles = () => {},
  tone = () => {},
  sweepTone = () => {},
  sfxLauncher = () => {},
  sfxGeist = () => {}
} = {}) {
  if (!game || !Array.isArray(game.enemyBullets) || typeof getPlayerBox !== 'function' ||
      typeof randomRange !== 'function' || typeof createProjectiles !== 'function') {
    throw new TypeError('EnemyCombatController requires game, targeting and projectile dependencies');
  }

  function launchEnemyAttack(enemy) {
    const rememberedTurretTarget = (enemy.type === 5 || enemy.type === 6) && enemy.turretAttackTarget;
    const targetBox = rememberedTurretTarget
      ? { x: rememberedTurretTarget.x - 0.5, y: rememberedTurretTarget.y - 0.5, w: 1, h: 1 }
      : getPlayerBox();
    const attack = createProjectiles(
      enemy,
      targetBox.x + targetBox.w * .5,
      ground,
      randomRange,
      targetBox.y + targetBox.h * .5
    );
    const direction = attack.dir;
    enemy.lookDir = direction;
    game.enemyBullets.push(...attack.projectiles.map(projectile => ({ ...projectile, ownerType: enemy.type, ownerId: enemy.id ?? null })));

    if (enemy.type === 12) {
      const mx = direction < 0 ? enemy.x - 12 : enemy.x + enemy.w + 12;
      const my = enemy.y - 54;
      enemy.shieldShotPhase = 1;
      game.visualFx.push(
        { kind: 'shieldMuzzle', x: mx, y: my, angle: direction < 0 ? Math.PI : 0, life: .14, max: .14 },
        { kind: 'casing', x: mx - direction * 7, y: my + 3, vx: -direction * 1.8, vy: -2.8, spin: 11, rot: 0, life: .7, max: .7 }
      );
      addParticles(mx, my, '#ffd49a', 7);
      sweepTone(260, 92, .12, 'sawtooth', .028);
      tone(72, .09, 'square', .032);
    }

    if (enemy.type === 11) {
      enemy.uberBurstCount = (enemy.uberBurstCount || 0) + 1;
      if (enemy.uberBurstCount >= 2) enemy.uberApproach = true;
      sweepTone(145, 62, .25, 'sawtooth', .055);
      sweepTone(680, 190, .16, 'square', .018, .04);
      addParticles(direction < 0 ? enemy.x - 4 : enemy.x + enemy.w + 4, enemy.y - 98, '#ffd66c', 12);
    } else if (enemy.type === 3) {
      const mx = direction < 0 ? enemy.x - 40 : enemy.x + enemy.w + 20;
      addParticles(mx, enemy.y - 50, '#e4b36c', 7);
      sfxLauncher();
    } else if (enemy.type === 4) {
      tone(205, .1, 'sawtooth', .025);
    } else if (enemy.type === 5) {
      enemy.turretRecoil = .18;
      enemy.turretShotFlash = .16;
      const muzzle = attack.projectiles[1] || attack.projectiles[0];
      game.visualFx.push({
        kind: 'turretMuzzle', x: muzzle.x, y: muzzle.y,
        angle: Math.atan2(muzzle.vy, muzzle.vx), heavy: false, life: .16, max: .16
      });
      addParticles(muzzle.x, muzzle.y, '#ffc078', 9);
      sweepTone(210, 105, .11, 'square', .035);
      tone(92, .055, 'triangle', .025);
    } else if (enemy.type === 6) {
      enemy.turretRecoil = .28;
      enemy.turretShotFlash = .22;
      enemy.turretCharge = 0;
      const muzzle = attack.projectiles[0];
      game.visualFx.push(
        { kind: 'turretMuzzle', x: muzzle.x, y: muzzle.y, angle: Math.atan2(muzzle.vy, muzzle.vx), heavy: true, life: .22, max: .22 },
        { kind: 'turretShockwave', x: muzzle.x, y: muzzle.y, life: .28, max: .28 }
      );
      addParticles(muzzle.x, muzzle.y, '#8defff', 17);
      sweepTone(680, 90, .22, 'sawtooth', .055);
      tone(58, .16, 'triangle', .035);
    } else if (enemy.type === 10) {
      enemy.diving = true;
      enemy.diveTime = 0;
      enemy.diveHit = false;
      enemy.aim = 0;
      enemy.diveCooldown = 2.7;
      sfxGeist();
      addParticles(enemy.x + 28, enemy.y - 42, '#91f4ee', 9);
    } else if (enemy.type === 8) {
      tone(130, .08, 'square', .028);
    } else if (enemy.type === 1) {
      tone(155, .09, 'square', .026);
    } else if (enemy.type === 2) {
      tone(235, .1, 'triangle', .03);
    } else {
      tone(105, .13, 'sawtooth', .025);
    }
    return attack;
  }

  return Object.freeze({ launchEnemyAttack });
}

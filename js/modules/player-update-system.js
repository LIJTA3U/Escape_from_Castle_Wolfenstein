/**
 * Player-owned timers are advanced here; movement and world collision stay in game.js.
 * The two update phases are deliberately separate so the coordinator preserves the
 * historical order: sprint recovery before movement, action timers after movement.
 */
export function createPlayerUpdateSystem({ game, onReloadComplete = () => {} } = {}) {
  if (!game || typeof game !== 'object' || !game.player) {
    throw new TypeError('player update system requires game state');
  }
  if (typeof onReloadComplete !== 'function') {
    throw new TypeError('player update system requires a reload callback');
  }

  function updateSprintTimers(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');
    const player = game.player;
    if (player.sprintCooldown > 0) {
      player.sprintCooldown = Math.max(0, player.sprintCooldown - dt);
      if (player.sprintCooldown === 0) player.sprintEnergy = 1;
    }
    if (player.exhausted > 0) player.exhausted = Math.max(0, player.exhausted - dt);
  }

  function updateActionTimers(dt, { fireHeld = false, fire = () => {} } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');
    if (typeof fire !== 'function') throw new TypeError('fire must be a function');
    const player = game.player;

    if (player.panzerLoadTimer > 0) {
      player.panzerLoadTimer = Math.max(0, player.panzerLoadTimer - dt);
      if (player.panzerLoadTimer === 0 && game.weaponIndex === 4) {
        game.notice = 'PANZERFAUST ГОТОВ · ' + game.weapons[4].ammo + ' РАКЕТА';
      }
    }

    if (player.reloadTimer > 0) {
      player.reloadTimer = Math.max(0, player.reloadTimer - dt);
      player.reloadAnim = player.reloadTimer / .82;
      if (player.reloadTimer === 0 && player.reloadTarget === game.weaponIndex) {
        const weapon = game.weapons[game.weaponIndex];
        weapon.ammo = weapon.mag;
        game.notice = 'МАГАЗИН ГОТОВ';
        onReloadComplete();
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

  return Object.freeze({ updateSprintTimers, updateActionTimers });
}

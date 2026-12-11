/** Damage and destruction transaction for MG 42 emplacement obstacles. */
export function createMG42DestructionSystem({
  game, ground = 590, addParticles = () => {}, tone = () => {},
  trackAchievement = () => {}, emitNoise = () => {}
} = {}) {
  if (!game || !Array.isArray(game.obstacles) || !Array.isArray(game.visualFx)) {
    throw new TypeError('MG42 destruction system requires live obstacle and visual-effect collections');
  }

  function damageMG42Nest(nest, projectile = {}, impact = {}) {
    if (!nest || nest.dead || nest.type !== 'mg42_nest') return false;
    const weaponType = Number.isInteger(projectile.type) ? projectile.type : projectile.weaponIndex;
    // One direct Luger hit removes one durability point: exactly five P08 hits.
    // Heavier ordnance may destroy it faster, but no ordinary shot is ignored.
    const damage = weaponType === 0 ? 1
      : weaponType === 4 ? 5
        : weaponType === 5 ? 7
          : weaponType === 3 ? 2
            : 1;
    nest.hp = Math.max(0, (Number(nest.hp) || 5) - damage);
    nest.hitFlash = .24;
    const hitX = Number.isFinite(impact.x) ? impact.x : nest.x + nest.w * .5;
    const hitY = Number.isFinite(impact.y) ? impact.y : ground - 44;
    addParticles(hitX, hitY, '#ffd27a', 5);
    addParticles(hitX, hitY, '#89999c', 3);

    if (nest.hp <= 0) {
      nest.dead = true;
      nest.burstRemaining = 0;
      nest.burstTimer = 0;
      nest.fireTimer = 999;
      nest.deadTimer = 1.8;
      game.score = Math.max(0, Number(game.score) || 0) + 250;
      game.visualFx.push({ kind: 'blast', x: nest.x + nest.w * .5, y: ground - 46,
        life: .54, max: .54, radius: 64 });
      game.visualFx.push({ kind: 'mg42WreckSmoke', x: nest.x + nest.w * .5, y: ground - 63,
        life: 1.3, max: 1.3, radius: 32 });
      addParticles(nest.x + nest.w * .5, ground - 46, '#f0a15a', 24);
      addParticles(nest.x + nest.w * .5, ground - 42, '#79898b', 17);
      game.notice = 'ПУЛЕМЁТНОЕ ГНЕЗДО MG 42 УНИЧТОЖЕНО';
      game.shake = Math.max(Number(game.shake) || 0, 3.8);
      tone(66, .28, 'sawtooth', .055);
      trackAchievement('mg42_nest_destroyed');
      emitNoise({ type: 'noise', source: 'player', kind: 'mg42-wreck',
        x: nest.x + nest.w * .5, y: ground - 46, floorY: ground,
        radius: 900, intensity: 1, life: 2.4, material: 'steel' });
    }
    return true;
  }

  return Object.freeze({ damageMG42Nest });
}

/** Destructible entrance to the guaranteed Black Sun document archive. */
export function createSecretArchiveSystem({ game, addParticles = () => {}, tone = () => {}, emitNoise = () => {} } = {}) {
  if (!game || !Array.isArray(game.obstacles)) throw new TypeError('SecretArchiveSystem requires live game obstacles');

  function damageSecretWall(wall, projectile = {}, impact = {}) {
    if (!wall || wall.type !== 'secret_weak_wall' || wall.dead) return false;
    const kind = projectile.kind || projectile.type || 'bullet';
    const damage = Math.max(.25, Number(projectile.damage) || (kind === 'panzerRocket' ? 3 : kind === 'rail' ? 7 : kind === 'shotgunPellet' ? .5 : 1));
    wall.hp = Math.max(0, (Number(wall.hp) || wall.maxHp || 9) - damage);
    wall.hitFlash = .18;
    const cx = Number.isFinite(impact.x) ? impact.x : wall.x + wall.w * .5;
    const cy = Number.isFinite(impact.y) ? impact.y : wall.y + wall.h * .5;
    addParticles(cx, cy, '#b8a58d', 5);
    addParticles(cx, cy, '#69747a', 3);
    if (wall.hp > 0) {
      game.notice = 'СЛАБАЯ КЛАДКА ТРЕСНУЛА';
      tone(185, .035, 'triangle', .025);
      return true;
    }

    wall.dead = true;
    wall.deadTimer = 0;
    wall.destroyedAt = game.gameClock || 0;
    const building = (game.buildings || []).find(item => item.id === wall.buildingId);
    if (building?.secretRoom) {
      building.secretRoom.wallDestroyed = true;
      building.secretRoom.openedAt = game.gameClock || 0;
      building.secretRoom.openingWidth = wall.w;
    }
    game.score = (game.score || 0) + 250;
    game.notice = 'ТАЙНЫЙ ПРОХОД ОТКРЫТ · +250';
    game.visualFx ||= [];
    game.visualFx.push({ kind: 'secretWallCollapse', x: cx, y: cy, life: .72, max: .72, radius: 74 });
    addParticles(cx, cy, '#bba98b', 28);
    addParticles(cx, cy, '#52636a', 18);
    addParticles(cx, cy, '#d6bd89', 8);
    game.shake = Math.max(game.shake || 0, 3.2);
    tone(92, .21, 'sawtooth', .055);
    tone(310, .08, 'triangle', .024);
    emitNoise({ type: 'noise', source: 'player', kind: 'secret-wall-collapse', x: cx, y: cy,
      floorY: wall.floorY ?? cy, range: 740, ttl: 4.8, level: 88 });
    return true;
  }

  return Object.freeze({ damageSecretWall });
}

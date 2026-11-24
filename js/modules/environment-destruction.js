/** Destructible environment and explosive projectile effects. */
<<<<<<< HEAD
export const PANZER_BLAST_RADIUS = 160.6; // 10% above the Stage 4.2.1 radius of 146 px
export function createEnvironmentDestructionSystem({
  game,
  ground = 590,
  panzerBlastRadius = PANZER_BLAST_RADIUS,
=======
export function createEnvironmentDestructionSystem({
  game,
  ground = 590,
  panzerBlastRadius = 146,
>>>>>>> b6a4d645ddea68c43903f47bf56d353654cf033e
  getDogPerceptionSystem = () => null,
  addParticles = () => {},
  applyBlast = () => {},
  segmentBlockedByWorld = () => false,
  hurt = () => {},
  sfxRocketImpact = () => {},
  sfxExplosion = () => {},
  tone = () => {}
} = {}) {
  if (!game || !Array.isArray(game.obstacles) || !game.player || typeof applyBlast !== 'function') {
    throw new TypeError('EnvironmentDestructionSystem requires game state and blast dependencies');
  }

  function detonatePanzerRocket(rocket) {
    if (!rocket || rocket.exploded) return false;

    rocket.exploded = true;
    rocket.life = 0;
    sfxRocketImpact();

    const x = rocket.x;
    const y = rocket.y;
    const floorY = rocket.floorY ?? ground;
    getDogPerceptionSystem()?.emitNoise({
      x, y, floorY, radius: 1250, kind: 'explosion', life: 3.2
    });

    game.visualFx.push(
      { kind: 'blast', x, y, life: .66, max: .66, radius: panzerBlastRadius },
      { kind: 'rocketFireball', x, y, life: .34, max: .34, radius: 54 },
      { kind: 'rocketSmoke', x: x - 5, y: y + 4, vx: -.65, vy: -.35, life: .82, max: .82, radius: 24 },
      { kind: 'rocketSmoke', x: x + 8, y: y - 8, vx: .22, vy: -.5, life: .7, max: .7, radius: 18 }
    );
    addParticles(x, y, '#ffb15c', 34);
    addParticles(x, y, '#ff5b32', 22);
    addParticles(x, y, '#c9c5b9', 28);
    addParticles(x, y, '#fff0b5', 12);
    game.shake = Math.max(game.shake, 7);
    game.flash = Math.max(game.flash, .085);
    sfxExplosion();

    applyBlast({ x, y }, {
      radius: panzerBlastRadius,
      floorY,
      maxFloorDelta: 68,
      maxDamage: 99,
      minDamage: 1,
      damageType: 'explosion',
      particleColor: '#e7a75d',
      particleCount: 8,
      isBlocked: (ax, ay, bx, by) => segmentBlockedByWorld(ax, ay, bx, by, floorY),
      onTarget: ({ enemy }) => {
        enemy.hit = .2;
        enemy.stun = Math.max(enemy.stun, 1.05);
      }
    });
    return true;
  }

  function detonateBarrel(obstacle) {
    if (!obstacle || obstacle.dead || obstacle.type !== 'barrel') return false;
    obstacle.dead = true;

    const cx = obstacle.x + obstacle.w / 2;
    const cy = ground - 25;
    const radius = 150;
    addParticles(cx, cy, '#ff5b32', 30);
    addParticles(cx, cy, '#e8b56b', 20);
    game.visualFx.push({ kind: 'blast', x: cx, y: cy, life: .55, max: .55, radius });
    game.shake = Math.max(game.shake, 6);
    game.flash = Math.max(game.flash, .08);
    tone(58, .28, 'sawtooth', .065);

    applyBlast({ x: cx, y: cy }, {
      radius,
      floorY: ground,
      maxFloorDelta: 60,
      maxDamage: 4,
      minDamage: 1,
      damageType: 'barrel',
      particleCount: 0,
      damageForTarget: hit => Math.max(1, Math.ceil(4 * hit.falloff)),
      onTarget: ({ enemy }) => {
        enemy.stun = Math.max(enemy.stun, 1.1);
        enemy.hit = .18;
      }
    });

    // Mark the current barrel dead before recursing so a chain reaction is finite.
    for (const other of game.obstacles) {
      if (other !== obstacle && other.type === 'barrel' && !other.dead &&
          Math.abs(other.x + other.w / 2 - cx) < radius * .72) {
        detonateBarrel(other);
      }
    }

    if (Math.abs(game.player.x + game.player.w / 2 - cx) < radius &&
        Math.abs(game.player.y - cy) < 95) {
      hurt();
    }
    return true;
  }

  return Object.freeze({ detonatePanzerRocket, detonateBarrel });
}

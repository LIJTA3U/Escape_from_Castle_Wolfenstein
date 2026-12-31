import { reportEnemyUnderFire } from '../enemies/enemy-perception.js';

/** Destructible environment and explosive projectile effects. */
export const PANZER_BLAST_RADIUS = 160.6; // 10% above the Stage 4.2.1 radius of 146 px
export function createEnvironmentDestructionSystem({
  game,
  ground = 590,
  panzerBlastRadius = PANZER_BLAST_RADIUS,
  getDogPerceptionSystem = () => null,
  emitNoise = null,
  addParticles = () => {},
  applyBlast = () => {},
  segmentBlockedByWorld = () => false,
  hurt = () => {},
  sfxRocketImpact = () => {},
  sfxExplosion = () => {},
  tone = () => {},
  damageCoversInBlast = () => []
} = {}) {
  if (!game || !Array.isArray(game.obstacles) || !game.player || typeof applyBlast !== 'function') {
    throw new TypeError('EnvironmentDestructionSystem requires game state and blast dependencies');
  }

  // Keep environmental explosions on the same perception channel as player
  // actions. The legacy dog adapter remains as a fallback for isolated users
  // of this module, but the live game supplies the shared event-bus publisher.
  function publishNoise(event) {
    const payload = { ...event, source: event.source || 'player' };
    if (typeof emitNoise === 'function') emitNoise(payload);
    else getDogPerceptionSystem()?.emitNoise(payload);
  }

  function detonatePanzerRocket(rocket) {
    if (!rocket || rocket.exploded) return false;

    rocket.exploded = true;
    rocket.life = 0;
    sfxRocketImpact();

    const x = rocket.x;
    const y = rocket.y;
    const floorY = rocket.floorY ?? ground;
    publishNoise({ x, y, floorY, radius: 1250, kind: 'explosion', life: 3.2, source: 'player' });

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
      damageType: 'panzerfaust',
      particleColor: '#e7a75d',
      particleCount: 8,
      isBlocked: (ax, ay, bx, by) => segmentBlockedByWorld(ax, ay, bx, by, floorY),
      onTarget: ({ enemy }) => {
        reportEnemyUnderFire(enemy, game.player, { duration: 5.5 });
        enemy.hit = .2;
        enemy.stun = Math.max(enemy.stun, 1.05);
      }
    });
    return true;
  }

  function detonateBarrel(obstacle, sourceEnemy = null) {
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
    publishNoise({ x: cx, y: cy, floorY: ground, radius: 920,
      kind: 'explosion', life: 2.8, source: sourceEnemy ? 'enemy' : 'player' });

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
        detonateBarrel(other, sourceEnemy);
      }
    }

    if (Math.abs(game.player.x + game.player.w / 2 - cx) < radius &&
        Math.abs(game.player.y - cy) < 95) {
      hurt(1, 'explosion');
    }
    return true;
  }

  function destroyObstacle(obstacle, sourceEnemy = null) {
    if (!obstacle || obstacle.dead || obstacle.buildingId || obstacle.type === 'exterior_window') return false;
    if (obstacle.type === 'barrel') return detonateBarrel(obstacle, sourceEnemy);
    const destructible = new Set(['mine','debris','concrete','sandbag','halftrack','pillar','electric','flame',
      'barbed','caltrops','searchlight','searchlight_arc','signal_mast','gothic_column','reliquary_arch','iron_bunker_pylon','tesla_generator']);
    if (!destructible.has(obstacle.type)) return false;
    obstacle.dead = true;
    const x = obstacle.x + obstacle.w * .5;
    const y = ground - Math.min(26, Math.max(10, obstacle.h * .42));
    if (obstacle.type === 'mine') {
      const floorY = sourceEnemy?.floorY ?? ground;
      const bossX = sourceEnemy ? sourceEnemy.x + sourceEnemy.w * .5 : x;
      const bossY = sourceEnemy ? sourceEnemy.y - sourceEnemy.h * .45 : y;
      const selfDistance = Math.hypot(bossX - x, bossY - y);
      // Mines are never a harmless obstacle: the Ubermutant is included in the
      // blast radius even when it has to smash the mine from a short distance.
      const radius = Math.max(190, selfDistance + 26);
      addParticles(x, y, '#ff6a35', 26);
      addParticles(x, y, '#e4b36c', 22);
      addParticles(x, y, '#c9c5b9', 16);
      game.visualFx.push({ kind: 'blast', x, y, life: .62, max: .62, radius },
        { kind: 'mineExplosion', x, y, life: .5, max: .5, radius: radius * .72 });
      game.shake = Math.max(game.shake, 7);
      game.flash = Math.max(game.flash, .08);
      tone(56, .3, 'sawtooth', .068);
      publishNoise({ x, y, floorY, radius: 1250, kind: 'explosion', life: 3.2,
        source: sourceEnemy ? 'enemy' : 'player' });
      applyBlast({ x, y }, {
        radius, floorY, maxFloorDelta: 90, maxDamage: 9, minDamage: 2,
        damageType: 'explosion', particleColor: '#e7a75d', particleCount: 8,
        damageForTarget: hit => hit.enemy === sourceEnemy ? Math.max(4, Math.ceil(8 * hit.falloff)) : hit.damage,
        onTarget: ({ enemy }) => { enemy.stun = Math.max(enemy.stun || 0, 1.0); enemy.hit = .22; }
      });
      // The shared blast collector targets enemies; resolve the player here so
      // a proximity/contact detonation is a real explosion rather than a flash.
      const player = game.player;
      const playerX = player.x + (player.w || 42) * .5;
      const playerY = (Number.isFinite(player.y) ? player.y : ground) - (player.h || 86) * .5;
      const playerFloorY = Number.isFinite(player.floorY) ? player.floorY
        : Number.isFinite(player.y) ? player.y : ground;
      if (Math.abs(playerFloorY - floorY) <= 90 && Math.hypot(playerX - x, playerY - y) <= radius) {
        hurt(2, 'mine-explosion');
      }
      if (sourceEnemy && !sourceEnemy.dead && selfDistance > radius) {
        // Defensive fallback for malformed floor metadata; normal mine blasts
        // include the boss through the shared blast target collector above.
        sourceEnemy.hp = Math.max(0, (sourceEnemy.hp || 1) - 3);
        sourceEnemy.hit = .24;
        sourceEnemy.stun = Math.max(sourceEnemy.stun || 0, .8);
      }
      return true;
    }
    if (obstacle.type === 'searchlight' || obstacle.type === 'searchlight_arc') {
      game.visualFx.push({ kind: 'searchlightBreak', x, y: y - 10, life: .82, max: .82, radius: 64, fixtureKind: obstacle.type });
      addParticles(x, y - 10, '#ffe4a0', 18); addParticles(x, y - 10, '#829094', 12);
    } else if (obstacle.type === 'signal_mast') {
      game.visualFx.push({ kind: 'signalMastBreak', x, y: y - 34, life: 1.05, max: 1.05, radius: 64 });
      addParticles(x, y - 34, '#ff715f', 16); addParticles(x, y - 25, '#8a9690', 12);
    } else if (obstacle.type === 'flame') {
      game.visualFx.push({ kind: 'flameExtinguish', x, y: y - 12, life: .92, max: .92, radius: 40 });
      addParticles(x, y - 10, '#c6c2b1', 14); addParticles(x, y - 12, '#a66f42', 5);
    } else if (obstacle.type === 'electric' || obstacle.type === 'tesla_generator') {
      game.visualFx.push({ kind: 'electricLightShort', x, y: y - 28, life: .72, max: .72, radius: 48 });
      addParticles(x, y - 25, '#9ff7ff', 16); addParticles(x, y - 22, '#9da9a5', 8);
    } else {
      addParticles(x, y, '#b8aa8e', 18);
      addParticles(x, y, '#7e8b8b', 10);
      game.visualFx.push({ kind: 'uberObstacleBreak', x, y, life: .5, max: .5, radius: 48 });
    }
    game.shake = Math.max(game.shake, 2.5);
    tone(82, .12, 'square', .035);
    return true;
  }

  return Object.freeze({ detonatePanzerRocket, detonateBarrel, destroyObstacle });
}

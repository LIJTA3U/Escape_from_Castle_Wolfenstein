import { createEnemyUpdateSystem } from './enemy-update-system.js';
import { createEnemyBuildingExitQueue } from './enemy-building-exit-queue.js';
import { resolveActorCoverCollision, getPeekState, isCoveredFromEnemy } from '../world/cover-system.js';
import { createEnemyAISystem } from './enemy-ai.js';
import { createEnemyAttackRuntime } from './enemy-attack-runtime.js';
import { createDogAISystem } from './dog-ai.js';
import { createDogPackSystem } from './dog-pack-system.js';
import { isPlayerHiddenFromEnemy } from './enemy-perception.js';
import { createEnemyCombatController } from './enemy-combat-controller.js';
import { createEnemyAttackProjectiles } from './enemy-attack-system.js';
import { createActorTargetProxy } from './geist-threat-system.js';

/** AI graph owns awareness, tactical planning, enemy movement and attack orchestration. */
export function createAISystemGraph({
  game, width: W = 1280, ground: GROUND = 590, enemyTypes, random = Math.random,
  rand = (min, max) => min + random() * (max - min),
  playerBox, rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
  getPlayer = () => game.player, dogPerceptionSystem, segmentBlockedByCover = () => false,
  hurt = () => {}, damageEnemy = () => ({ applied: 0 }), damageCover = () => {}, isWorldBlocked = () => false,
  isPerceptionBlocked = isWorldBlocked, emitPerceptionAlarm = () => {},
  segmentBlockedByClosedDoor = () => false, destroyObstacle = () => false,
  addParticles = () => {}, tone = () => {}, sweepTone = () => {},
  sfxLauncher = () => {}, sfxGeist = () => {}, sfxTesla = () => {}, sfxDogBark = () => {},
  sfxDogGrowl = () => {}, sfxDogBite = () => {}
} = {}) {
  if (!game || typeof playerBox !== 'function' || !dogPerceptionSystem) {
    throw new TypeError('AISystemGraph requires game state, playerBox and dog perception');
  }
  const resolveEnemyHidden = (enemy, pb) => {
    const player = getPlayer();
    return isPlayerHiddenFromEnemy({ player, covers: game.covers, enemy, playerBox: pb,
      peekActive: !!player.peekState?.active,
      isCovered: (sourcePlayer, sourceCovers, enemyX, options) =>
        isCoveredFromEnemy(sourcePlayer, sourceCovers, enemyX, options),
      isDoorBlocked: segmentBlockedByClosedDoor,
      isWorldBlocked: enemy.type === 10 ? null : isPerceptionBlocked });
  };
  const enemyAISystem = createEnemyAISystem({ enemyTypes, ground: GROUND,
    hiddenBy: resolveEnemyHidden, worldBlocked: isWorldBlocked });
  const enemyCombatController = createEnemyCombatController({ game, ground: GROUND,
    getPlayerBox: playerBox, randomRange: rand, createProjectiles: createEnemyAttackProjectiles,
    addParticles, tone, sweepTone, sfxLauncher, sfxGeist });
  const launchEnemyAttack = enemy => enemyCombatController.launchEnemyAttack(enemy);
  const enemyAttackRuntime = createEnemyAttackRuntime({ hurt, damageEnemy, addParticles, tone, sweepTone, sfxTesla,
    launchEnemyAttack, segmentBlockedByWorld: isWorldBlocked, playerBox, ground: GROUND, random, sfxGeist });
  const dogAISystem = createDogAISystem({ random });
  const dogPackSystem = createDogPackSystem();
  const enemyBuildingExitQueue = createEnemyBuildingExitQueue({ game, releaseInterval: 1.15,
    spacingRadius: 300, maxNearExit: 2, maxNearPlayer: 4, playerPressureRadius: 640 });
  const enemyUpdateSystem = createEnemyUpdateSystem({
    game, enemyTypes, aiSystem: enemyAISystem, attackRuntime: enemyAttackRuntime,
    dogAISystem, dogPerceptionSystem, dogPackSystem, buildingExitQueue: enemyBuildingExitQueue,
    damageCover, isWorldBlocked, ground: GROUND, playerBox, hiddenBy: resolveEnemyHidden,
    hurt, damageEnemy, addParticles, sfxGeist, tone, resolveActorCoverCollision, rectHit,
    sfxDogBark, sfxDogGrowl, sfxDogBite, isPerceptionBlocked, emitPerceptionAlarm,
    canShootDirect: (enemy, target, targetBox) => {
      const floor = Number.isFinite(enemy.floorY) ? enemy.floorY : GROUND;
      const sourceX = enemy.x + enemy.w * .5, sourceY = enemy.y - enemy.h * .58;
      const targetX = targetBox.x + targetBox.w * .5;
      const targetY = target.y - (target.crouch ? 30 : 54);
      return !isPerceptionBlocked(sourceX, sourceY, targetX, targetY, floor) &&
        !segmentBlockedByCover(sourceX, sourceY, targetX, targetY, game.covers,
          { groundY: GROUND, floorY: floor, halfWidth: 4, halfHeight: 4 }) &&
        !segmentBlockedByClosedDoor(sourceX, sourceY, targetX, targetY, floor);
    },
    width: W, random, destroyObstacle
  });
  return Object.freeze({ resolveEnemyHidden, enemyAISystem, enemyCombatController, launchEnemyAttack,
    enemyAttackRuntime, dogAISystem, dogPackSystem, enemyBuildingExitQueue, enemyUpdateSystem });
}

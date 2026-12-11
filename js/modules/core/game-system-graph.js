import { createWorldSystemGraph } from '../world/world-system-graph.js';
import { createCombatSystemGraph } from '../combat/combat-system-graph.js';
import { createAISystemGraph } from '../enemies/ai-system-graph.js';
import { segmentBlockedByCover } from '../world/cover-system.js';
import { getBuildingFloorY } from '../world/building-geometry.js';

/**
 * Top-level composition root. The world, combat and AI graphs are constructed
 * independently and communicate through explicit callbacks/dependency objects.
 * Browser lifecycle and presentation remain in game.js.
 */
export function createGameSystemGraph({
  game: gameState, width: W = 1280, height: H = 720, ground: GROUND = 590,
  enemyTypes, progressionSystem, random = Math.random,
  rand = (min, max) => min + random() * (max - min), visualRand = random,
  rectHit, playerBox, playerRenderX, getPlayer: getPlayerFn = () => gameState.player,
  sweptRect, getDamageCooldown = () => gameState.damageCooldown || 0,
  keys = {}, getBuildingFloorY: floorY = getBuildingFloorY,
  advanceLadderTraversal = () => {},
  addParticles = () => {}, tone = () => {}, sweepTone = () => {},
  sfxGold = () => {}, sfxDoor = () => {}, sfxHeadshot = () => {}, sfxLauncher = () => {},
  sfxPanzerLoad = () => {}, sfxRocketFlight = () => {}, sfxRocketImpact = () => {},
  sfxExplosion = () => {}, sfxTesla = () => {}, sfxGeist = () => {},
  sfxDogBark = () => {}, sfxDogGrowl = () => {}, sfxDogBite = () => {},
  sfxMagazineSwap = () => {}, sfxMetalImpact = () => {}, dogPerceptionSystem, perceptionEventBus,
  emitPerceptionNoise = () => {}, emitPerceptionAlarm = () => {}, eventJournal, getActiveSeed = () => null,
  getGameLifecycle = () => null, showOverlay = () => {}, updateHud = () => {},
  setNotice: setNoticeFn = (message) => { gameState.notice = message; },
  onAchievementUnlocked = null,
  tryCheckpointRespawn = () => false,
  segmentBlockedByWorldOverride = null
} = {}) {
  if (!gameState || typeof playerBox !== 'function' || typeof rectHit !== 'function') {
    throw new TypeError('GameSystemGraph requires a live game state, playerBox and rectHit');
  }
  if (!dogPerceptionSystem || !perceptionEventBus) {
    throw new TypeError('GameSystemGraph requires the shared perception bus and dog perception system');
  }
  const game = gameState;
  const getPlayer = getPlayerFn;
  const setNotice = setNoticeFn;
  const achievementBridge = { current: () => null };
  const trackAchievement = action => achievementBridge.current(action);

  // World first: it provides geometry, building traversal and spawn topology.
  const worldGraph = createWorldSystemGraph({
    game, width: W, height: H, ground: GROUND, enemyTypes, random, rand,
    rectHit, playerBox, playerRenderX, getPlayer, keys, getBuildingFloorY: floorY,
    advanceLadderTraversal, addParticles, tone, sfxGold, sfxDoor, sfxMagazineSwap,
    eventJournal, getActiveSeed, perceptionEventBus, emitPerceptionNoise,
    trackAchievement, segmentBlockedByWorldOverride
  });

  // Combat receives world collision/window services; world callbacks to achievements
  // are late-bound through the bridge above to avoid a circular module dependency.
  const combatGraph = createCombatSystemGraph({
    game, width: W, height: H, ground: GROUND, enemyTypes, progressionSystem,
    random, rand, visualRand, rectHit, playerBox, sweptRect,
    getPlayer, getDamageCooldown, getBuildingFloorY: floorY,
    addParticles, tone, sweepTone, sfxGold, sfxHeadshot, sfxLauncher,
    sfxRocketImpact, sfxExplosion, sfxTesla, sfxGeist, sfxMetalImpact,
    dogPerceptionSystem, perceptionEventBus, emitPerceptionNoise,
    eventJournal, getActiveSeed, getGameLifecycle, showOverlay, updateHud, setNotice,
    onAchievementUnlocked, tryCheckpointRespawn, worldGraph
  });
  achievementBridge.current = combatGraph.trackAchievement;

  // AI is the final graph: it consumes world visibility/navigation and combat
  // damage/projectile callbacks, but neither subsystem imports the AI graph.
  const aiGraph = createAISystemGraph({
    game, width: W, ground: GROUND, enemyTypes, random, rand, playerBox, rectHit, getPlayer,
    dogPerceptionSystem, segmentBlockedByCover,
    hurt: combatGraph.hurt, damageEnemy: combatGraph.damageEnemy, damageCover: combatGraph.damageCover,
    isWorldBlocked: worldGraph.segmentBlockedByWorld,
    isPerceptionBlocked: worldGraph.segmentBlockedByPerception,
    emitPerceptionAlarm,
    segmentBlockedByClosedDoor: worldGraph.segmentBlockedByClosedDoor,
    destroyObstacle: combatGraph.destroyObstacle,
    addParticles, tone, sweepTone, sfxLauncher, sfxGeist, sfxTesla,
    sfxDogBark, sfxDogGrowl, sfxDogBite
  });

  return Object.freeze({ ...worldGraph, ...combatGraph, ...aiGraph,
    graphs: Object.freeze({ world: worldGraph, combat: combatGraph, ai: aiGraph }) });
}

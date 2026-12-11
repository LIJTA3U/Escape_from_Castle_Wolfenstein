import { DOG_AI_CONFIG } from './dog-ai.js';
import { canDogPerceiveAcrossFloors } from './dog-perception.js';
import { getEnemyMovementScale as getDogMovementScale } from './enemy-status-system.js';

/** Dedicated dog perception/decision/attack stage. Smell and hearing remain independent of sight. */
export function createEnemyDogUpdateStage({
  game, ground = 590, aiSystem, dogAISystem, dogPerceptionSystem, attack,
  clampToBuilding = () => {}, resolveActorCoverCollision = () => {}, isWorldBlocked = () => false,
  sfxDogBark = () => {}, sfxDogGrowl = () => {}, sfxDogBite = () => {}
} = {}) {
  if (!aiSystem || typeof aiSystem.update !== 'function' || !dogAISystem || typeof dogAISystem.update !== 'function') {
    throw new TypeError('Dog update stage requires generic and canine AI systems');
  }

  function update(enemy, context = {}) {
    const { dt = 0, scroll = 0, enemyWorldScroll = scroll, player = game.player,
      buildings = game.buildings, covers = game.covers, obstacles = game.obstacles, pb, hiddenByEnemy = () => false,
      dogRoles = new Map(), damageCooldown = game.damageCooldown, state = { notice: game.notice } } = context;
    if (!enemy || enemy.type !== 7) return null;

    const geist = enemy.hostileGeistTarget && !enemy.hostileGeistTarget.dead ? enemy.hostileGeistTarget : null;
    if (geist) {
      enemy.dogRetreatTimer = Math.max(Number(enemy.dogRetreatTimer) || 0, 1.9);
      enemy.dogRetreatFromX = geist.x + (geist.w || 0) * .5;
      enemy.dogTargetSource = 'geist-fear';
    }
    if ((enemy.dogRetreatTimer || 0) > 0) {
      enemy.dogRetreatTimer = Math.max(0, enemy.dogRetreatTimer - dt);
      const floorY = enemy.floorY ?? ground;
      const centerX = enemy.x + enemy.w * .5;
      const away = Math.sign(centerX - (Number(enemy.dogRetreatFromX) || centerX - 1)) || 1;
      const step = Math.min(154 * Math.max(.25, getDogMovementScale(enemy)), 154) * dt;
      const candidate = enemy.x + away * step;
      const blocked = isWorldBlocked(centerX, floorY - (enemy.h || 62) * .48,
        candidate + enemy.w * .5, floorY - (enemy.h || 62) * .48, floorY, null, null,
        Math.max(8, enemy.w * .43), Math.max(9, enemy.h * .42));
      if (!blocked) enemy.x = candidate;
      enemy.facing = -away; enemy.lookDir = -away; enemy.y = floorY; enemy.walkBlend = blocked ? 0 : .78;
      enemy.runPhase = (enemy.runPhase || 0) + dt * 7.2;
      enemy.dogState = 'retreat'; enemy.dogAlerted = true; enemy.dogWindup = 0; enemy.dogLeap = 0;
      enemy.dogLatch = 0; enemy.dogObstacleHop = null; enemy.dogLeapTargetX = null; enemy.aim = 0;
      if (enemy.dogRetreatTimer <= 0) { enemy.dogTargetSource = null; enemy.dogState = 'search'; enemy.dogSearchTimer = Math.max(enemy.dogSearchTimer || 0, .8); }
      return { ai: aiSystem.update(enemy, { dt, player, playerBox: pb, buildings, hidden: true }), handled: true, retreating: true };
    }
    if (enemy.flankPlan?.active || enemy.worldOccludedByBuildingId) return null;

    enemy.dogSfxCooldown = Math.max(0, (enemy.dogSfxCooldown || 0) - dt);
    clampToBuilding(enemy, buildings, ground);
    const dogMovementStartX = enemy.x;
    const dogMovementFloor = enemy.floorY ?? ground;
    const ai = aiSystem.update(enemy, { dt, player, playerBox: pb, buildings,
      hidden: hiddenByEnemy(enemy), sightRangeScale: context.sightRangeScale ?? 1, detectionRate: context.detectionRate ?? 1 });
    const visibleToDog = ai.sameLevel && !ai.hidden && Math.abs(ai.dx) < DOG_AI_CONFIG.sightRange;
    // Patrol bounds stay anchored to the scrolling world even while the dog is stunned.
    const scrollDelta = enemy.buildingId ? scroll : enemyWorldScroll;
    const dogRoom = enemy.buildingId ? buildings.find(building => building.id === enemy.buildingId) : null;
    const patrolBounds = dogRoom ? {
      minX: dogRoom.x + 34,
      maxX: dogRoom.x + dogRoom.w - enemy.w - 34
    } : null;
    const senses = dogPerceptionSystem?.sense(enemy, { isWorldBlocked, maskingSources: obstacles, maskingBuildings: buildings,
      canSenseAcrossFloors: (dog, event) => canDogPerceiveAcrossFloors(dog, event, buildings) }) || { heard: null, scent: null };
    const packRole = dogRoles.get(enemy) || { role: 'solo', targetX: null, canAttack: true };
    const dogStateBeforeDecision = enemy.dogState;
    const blockedCooldown = (enemy.dogBlockedDoorCooldown || 0) > 0;
    const dogDecision = dogAISystem.update(enemy, {
      dt, player, visible: visibleToDog && !blockedCooldown, sameLevel: ai.sameLevel,
      scrollDelta, patrolBounds, heard: senses.heard, scent: senses.scent,
      packRole: packRole.role, packTargetX: (() => {
        const goal = Number.isFinite(packRole.targetX) ? packRole.targetX : enemy.dogLastSeenX;
        if (!Number.isFinite(goal)) return null;
        const cx = enemy.x + enemy.w * .5, fy = enemy.floorY ?? ground;
        const cy = (enemy.y ?? fy) - (enemy.h || 60) * .48;
        if (!isWorldBlocked(cx, cy, goal, cy, fy, null, null, enemy.w * .42, enemy.h * .4)) {
          enemy.dogBypassTimer = 0; return goal;
        }
        if (!(enemy.dogBypassTimer > 0)) {
          const leftBlocked = isWorldBlocked(cx, cy, cx - 82, cy, fy, null, null, enemy.w * .42, enemy.h * .4);
          const rightBlocked = isWorldBlocked(cx, cy, cx + 82, cy, fy, null, null, enemy.w * .42, enemy.h * .4);
          enemy.dogBypassDirection = leftBlocked && !rightBlocked ? 1
            : rightBlocked && !leftBlocked ? -1 : (enemy.dogBypassDirection || (goal >= cx ? 1 : -1));
          enemy.dogBypassTimer = 1.25;
        }
        enemy.dogBypassTimer = Math.max(0, enemy.dogBypassTimer - dt);
        return cx + (enemy.dogBypassDirection || 1) * 112;
      })(), packCanAttack: packRole.canAttack
    });
    if (enemy.dogSfxCooldown <= 0 && enemy.dogState !== dogStateBeforeDecision &&
        ['investigate', 'tracking', 'approach'].includes(enemy.dogState)) {
      sfxDogBark();
      enemy.dogSfxCooldown = 1.05;
    }
    const blockedPortal = enemy.buildingNavBlockedDoor;
    const targetAcrossBlockedPortal = blockedPortal && !blockedPortal.open &&
      blockedPortal.floor === (enemy.floorIndex || 0) &&
      (dogDecision.targetX - ((dogRoom?.x ?? 0) + blockedPortal.x)) *
        (enemy.buildingNavBlockedDirection || 1) > 0;
    const doorWait = (enemy.dogBlockedDoorCooldown || 0) > 0 || targetAcrossBlockedPortal;
    // The attack controller owns the blocked-door timer so it is decremented
    // exactly once per simulation tick (also in standalone controller tests).
    const dogStateBeforeAttack = enemy.dogState;
    attack(enemy, {
      dt, player, hidden: !dogDecision.canAttack || doorWait, visible: dogDecision.visible && !doorWait,
      canAttack: dogDecision.canAttack && !doorWait,
      targetX: doorWait ? dogMovementStartX + enemy.w * .5 : dogDecision.targetX,
      sameLevel: ai.sameLevel, damageCooldown, state, covers, obstacles
    });
    if (enemy.dogSfxCooldown <= 0 && enemy.dogState !== dogStateBeforeAttack) {
      if (enemy.dogState === 'windup') { sfxDogGrowl(); enemy.dogSfxCooldown = .72; }
      else if (enemy.dogState === 'latched') { sfxDogBite(); enemy.dogSfxCooldown = .72; }
    }
    const dogStartCenter = dogMovementStartX + enemy.w * .5;
    const dogEndCenter = enemy.x + enemy.w * .5;
    const dogEndCenterY = enemy.y - enemy.h * .48;
    const dogStartCenterY = dogMovementFloor - enemy.h * .48;
    const dogMoved = Math.abs(dogEndCenter - dogStartCenter) > .01 ||
      Math.abs(dogEndCenterY - dogStartCenterY) > .01;
    if (dogMoved && isWorldBlocked(dogStartCenter, dogStartCenterY,
        dogEndCenter, dogEndCenterY, dogMovementFloor, null, null,
        Math.max(8, enemy.w * .47), Math.max(9, enemy.h * .46))) {
      // Stop at the last known safe position. Do not clear the alert or restart
      // the whole state machine every frame; that old reset caused visible
      // twitching at a wall and repeated leap attempts through the same blocker.
      enemy.x = dogMovementStartX;
      enemy.y = dogMovementFloor;
      enemy.dogBlockedFacing ??= enemy.facing || -1;
      enemy.dogBlockedDoorCooldown = Math.max(enemy.dogBlockedDoorCooldown || 0, .9);
      enemy.dogWorldBlocked = true;
      if (['leap', 'latched'].includes(enemy.dogState)) {
        enemy.dogState = 'recover';
        enemy.dogRecover = Math.max(enemy.dogRecover || 0, .62);
        enemy.dogWindup = 0;
        enemy.dogLeap = 0;
        enemy.dogLeapTargetX = null;
        enemy.dogLatch = 0;
      } else if (!enemy.dogAlerted) {
        enemy.dogState = 'patrol';
        enemy.dogPatrolDirection = -(enemy.dogPatrolDirection || enemy.facing || -1);
        enemy.dogBlockedWait = Math.max(enemy.dogBlockedWait || 0, .72);
      } else {
        enemy.dogState = 'search';
        enemy.dogSearchTimer = Math.max(enemy.dogSearchTimer || 0, .8);
      }
      enemy.aim = 0;
    }
    return { ai, handled: true };
  }

  return Object.freeze({ update });
}

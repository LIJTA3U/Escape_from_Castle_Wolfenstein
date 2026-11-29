/**
 * Stage 3: turn perception into a compact intent. Pure by design: no actor,
 * world, health or animation fields are changed here.
 */
export function createEnemyDecisionStage() {
  return Object.freeze({
    update(enemy, targeting, perception) {
      if (!enemy || !targeting || !perception) {
        throw new TypeError('Enemy decision stage requires enemy, targeting and perception results');
      }
      const investigating = !perception.visible && (enemy.investigateTimer || 0) > 0 &&
        Number.isFinite(enemy.investigateX);
      const mode = perception.visible ? 'engage' : investigating ? 'investigate' : 'patrol';
      return Object.freeze({
        mode,
        visible: !!perception.visible,
        canAttack: !!perception.canAttack,
        sameLevel: !!targeting.sameLevel,
        hidden: !!targeting.hidden,
        targetX: investigating ? enemy.investigateX : targeting.playerCenterX,
        targetFloorY: investigating ? (enemy.investigateFloorY ?? targeting.enemyFloor) : targeting.enemyFloor
      });
    }
  });
}

/** Create a complete player state with all optional movement/combat fields initialized. */
export function createPlayerState({ x = 210, y = 590, width = 42, height = 86 } = {}) {
  return {
    x, y, w: width, h: height, vy: 0, knockbackVelocity: 0, knockbackTime: 0, onGround: true, crouch: false,
    crouchJump: false, windowExitTransit: null,
    spriteRunPhase: 0, spriteWalkPhase: 0, spriteCrouchWalkPhase: 0, spriteRunActive: false,
    panzerLoadTimer: 0, peekState: null, hp: 2, maxHp: 5, armor: 0, maxArmor: 100,
    invuln: 0, walk: 0, facing: 1, backpedal: false, meleeAnim: 0, meleeCooldownAnim: 0,
    hasCombatKnife: false, meleeMode: 'fist', knifeComboStep: 0, knifeComboTimer: 0, meleeAnimKind: 'fist',
    climbTargetY: null, climbBuildingId: null, climbStartY: null, floorIndex: 0, climbLatch: false,
    stairBuildingId: null, stairTravel: null, stairProgress: 0, bypassRouteId: null, verticalPlatformId: null,
    grenades: 0, sprintEnergy: 1, sprintCooldown: 0, exhausted: 0,
    reloadAnim: 0, reloadTimer: 0, reloadTarget: -1, emptyClickCooldown: 0, throwAnim: 0,
    stoneThrowAnim: 0, stoneThrowFacing: 1,
    idleTimer: 0, idleGesture: null, idleGestureTimer: 0, idleGestureDuration: 0, idleGestureIndex: 0,
    weaponPickupGlareTimer: 0,
    portraitReaction: '', portraitReactionTimer: 0,
    pickupAnim: 0,
    damagePulse: 0, damagePulseKind: null,
    fireAnim: 0, grenadeThrowAnim: 0, landAnim: 0, airborneLastFrame: false,
    weaponThrown: false
  };
}

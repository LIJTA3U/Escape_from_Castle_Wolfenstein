const PORTRAIT_REACTION_PRIORITY = Object.freeze({
  jump: 10, fire: 20, grenadeThrow: 20, stoneThrow: 20, reload: 22,
  weaponChange: 24, melee: 26, lowAmmo: 30, pickup: 38, heal: 40,
  bayonet: 42, secret: 44, spotted: 48, radio: 50, kill: 56,
  headshot: 60, nearMiss: 65, impact: 68, damage: 80, dogBite: 88,
  electric: 90, explosion: 92, grenade: 94, tesla: 96
});
export const PLAYER_PORTRAIT_REACTIONS = Object.freeze(Object.keys(PORTRAIT_REACTION_PRIORITY));

/** Start a deterministic, priority-aware HUD portrait expression. */
export function triggerPlayerPortraitReaction(player, reaction, duration = 0.55) {
  if (!player || typeof player !== 'object') return false;
  const name = String(reaction || '').trim();
  if (!Object.hasOwn(PORTRAIT_REACTION_PRIORITY, name)) return false;
  if (!Number.isFinite(duration) || duration <= 0 || duration > 6) {
    throw new RangeError('portrait reaction duration must be greater than 0 and at most 6 seconds');
  }
  const current = String(player.portraitReaction || '');
  const currentPriority = PORTRAIT_REACTION_PRIORITY[current] || 0;
  const nextPriority = PORTRAIT_REACTION_PRIORITY[name];
  if ((Number(player.portraitReactionTimer) || 0) > 0 && currentPriority > nextPriority) return false;
  player.portraitReactionSerial = (Math.max(0, Math.floor(Number(player.portraitReactionSerial) || 0)) + 1) % 1_000_000;
  player.portraitReactionVariant = player.portraitReactionSerial % 3;
  player.portraitReaction = name;
  player.portraitReactionTimer = duration;
  player.portraitReactionDuration = duration;
  return true;
}

/** Create a complete player state with all optional movement/combat fields initialized. */
export function createPlayerState({ x = 210, y = 590, width = 42, height = 86 } = {}) {
  return {
    x, y, w: width, h: height, vy: 0, knockbackVelocity: 0, knockbackTime: 0, onGround: true, crouch: false,
    crouchJump: false, runupJumping: false, runupJumpTimer: 0, runupJumpCharge: 0, runupJumpSpeed: 0, windowExitTransit: null,
    spriteRunPhase: 0, spriteWalkPhase: 0, spriteCrouchWalkPhase: 0, spriteRunActive: false,
    panzerLoadTimer: 0, peekState: null, hp: 3, maxHp: 5, armor: 0, maxArmor: 100,
    invuln: 0, walk: 0, facing: 1, backpedal: false, meleeAnim: 0, meleeCooldownAnim: 0,
    hasCombatKnife: false, meleeMode: 'fist', knifeComboStep: 0, knifeComboTimer: 0, meleeAnimKind: 'fist',
    climbTargetY: null, climbBuildingId: null, climbStartY: null, floorIndex: 0, climbLatch: false,
    stairBuildingId: null, stairTravel: null, stairProgress: 0, bypassRouteId: null, verticalPlatformId: null,
    storyRouteFloorY: null,
    grenades: 0, sprintEnergy: 1, sprintCooldown: 0, exhausted: 0,
    reloadAnim: 0, reloadTimer: 0, reloadTarget: -1, emptyClickCooldown: 0, throwAnim: 0,
    stoneThrowAnim: 0, stoneThrowFacing: 1,
    idleTimer: 0, idleGesture: null, idleGestureTimer: 0, idleGestureDuration: 0, idleGestureIndex: 0,
    weaponPickupGlareTimer: 0, weaponRecoil: 0, hasMp43Bayonet: false,
    portraitReaction: '', portraitReactionTimer: 0, portraitReactionDuration: 0,
    portraitReactionVariant: 0, portraitReactionSerial: 0,
    pickupAnim: 0,
    damagePulse: 0, damagePulseKind: null,
    fireAnim: 0, grenadeThrowAnim: 0, landAnim: 0, airborneLastFrame: false, jumpAnimPhase: null,
    rocketJumpCooldown: 0, rocketJumpActiveTimer: 0, weaponThrown: false
  };
}

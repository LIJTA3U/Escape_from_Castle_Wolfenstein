/** Context-aware footsteps and sparse environmental Foley; audio stays in AudioManager. */
export function createEnvironmentAmbienceSystem({ game, playFootstep = () => {}, playAmbient = () => {}, random = Math.random } = {}) {
  if (!game || !game.player || typeof playFootstep !== 'function' || typeof playAmbient !== 'function') {
    throw new TypeError('EnvironmentAmbienceSystem requires game state and audio callbacks');
  }
  let stepTimer = .18;
  let ambienceTimer = 7 + random() * 5;
  let lastRoom = '';

  function resolveRoom() {
    const player = game.player;
    const cx = player.x + player.w * .5;
    const floor = Number(player.floorIndex) || 0;
    const building = (game.buildings || []).find(item => !item.destroyed && cx >= item.x + 12 && cx <= item.x + item.w - 12 &&
      (floor === 0 || (item.floorYs?.length || 0) > floor));
    const nearby = (game.obstacles || []).filter(item => !item.dead && Math.abs(item.x + item.w * .5 - cx) < 280);
    const electric = nearby.some(item => ['electric', 'tesla_generator', 'searchlight', 'searchlight_arc'].includes(item.type));
    const bridge = String(game.activeStoryCheckpoint || game.chapterPhase || '').toLowerCase().includes('river') ||
      nearby.some(item => ['bridge_chain', 'bridge_support', 'metal_bridge'].includes(item.type));
    const wood = String(game.activeStoryCheckpoint || '').toLowerCase().includes('sawmill');
    return { building, floor, electric, bridge, wood, room: building ? 'interior' : 'outdoor', surface: wood ? 'wood' : bridge || floor > 0 ? 'metal' : 'stone' };
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('EnvironmentAmbienceSystem dt must be non-negative');
    if (game.state !== 'playing') return;
    const player = game.player;
    const context = resolveRoom();
    const roomKey = `${context.room}:${context.surface}:${context.floor}`;
    if (roomKey !== lastRoom) { lastRoom = roomKey; ambienceTimer = Math.min(ambienceTimer, 2.4); }

    const speed = Math.abs(Number(game.worldSpeed) || 0);
    if (player.onGround && !player.crouch && speed > 1.4 && !player.stairBuildingId && player.climbTargetY == null) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        playFootstep(context.surface, context.room, false);
        stepTimer = Math.max(.22, .42 - Math.min(.15, speed / 150));
      }
    } else stepTimer = Math.min(stepTimer, .12);

    ambienceTimer -= dt;
    if (ambienceTimer > 0) return;
    let kind = 'machine';
    if (context.electric && random() < .72) kind = 'electric-crackle';
    else if (context.bridge && random() < .68) kind = 'metal-creak';
    else if (!context.building && random() < .38) kind = 'distant-steps';
    else if (context.wood && random() < .55) kind = 'metal-creak';
    playAmbient(kind, context.room === 'interior' ? .82 : .68);
    ambienceTimer = 8.5 + random() * 8.5;
  }
  function reset() { stepTimer = .16; ambienceTimer = 7 + random() * 4; lastRoom = ''; }
  return Object.freeze({ update, reset, resolveRoom });
}

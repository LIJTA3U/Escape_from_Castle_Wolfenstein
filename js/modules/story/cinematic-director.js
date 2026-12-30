const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Reusable presentation layer for authored cinematic sequences.
 * Dialogue progression/persistence remains with the owning scene, while this
 * director owns camera easing, actor pose cues, sound-bed mix and one-shot cues.
 */
export function createCinematicDirector({
  game, width = 1280, getActors = () => ({}), setSceneMix = () => {},
  playAudioCue = () => {}
} = {}) {
  if (!game) throw new TypeError('CinematicDirector requires shared game state');
  let active = false;
  let activeCueKey = '';
  let mix = 1;

  function begin({ initialZoom = 1, initialOffsetX = 0, initialMix = .84 } = {}) {
    if (active) return false;
    active = true;
    mix = clamp(initialMix, 0, 1);
    game.storyCinematicActive = true;
    game.cinematicCamera = { active: true, offsetX: initialOffsetX, zoom: initialZoom };
    setSceneMix(mix);
    return true;
  }

  function applyShot({ focus = 'both', zoom = 1, animation = 'idle',
    actorAnimations = null, mix: nextMix = mix, cue = null, cueKey = '', dt = 1 / 60 } = {}) {
    if (!active) return false;
    const actors = getActors() || {};
    const player = actors.player || game.player || {};
    const kessler = actors.kessler || null;
    let focusX = width * .5;
    if (focus === 'player') focusX = (Number(player.x) || 0) + (Number(player.w) || 42) * .5;
    else if (focus === 'kessler' && kessler) focusX = (Number(kessler.x) || 0) + (Number(kessler.w) || 62) * .5;
    else if (kessler) focusX = ((Number(player.x) || 0) + (Number(player.w) || 42) * .5 +
      (Number(kessler.x) || 0) + (Number(kessler.w) || 62) * .5) * .5;
    const camera = game.cinematicCamera || (game.cinematicCamera = { active: true, offsetX: 0, zoom: 1 });
    const blend = 1 - Math.exp(-Math.max(0, Number(dt) || 0) * 8);
    camera.offsetX = lerp(Number(camera.offsetX) || 0, width * .5 - focusX, blend);
    camera.zoom = lerp(Number(camera.zoom) || 1, clamp(zoom, .94, 1.2), blend);
    camera.active = true;

    const clock = Number(game.gameClock) || 0;
    const cues = actorAnimations || { kessler: animation };
    for (const [actorId, pose] of Object.entries(cues)) {
      const actor = actorId === 'player' ? player : actorId === 'kessler' ? kessler : actors[actorId];
      if (!actor || typeof actor !== 'object') continue;
      actor.animationState = typeof pose === 'string' ? pose : (pose?.animation || 'idle');
      actor.animationTime = clock;
      actor.cinematicAnimationWeight = clamp(pose?.weight ?? 1, 0, 1);
      if (actorId === 'kessler') {
        actor.lookAtPlayer = true;
        actor.cinematicSpotlight = true;
        actor.facing = (Number(player.x) || 0) + (Number(player.w) || 42) * .5 <
          (Number(actor.x) || 0) + (Number(actor.w) || 62) * .5 ? -1 : 1;
      }
    }

    const safeMix = clamp(nextMix, 0, 1);
    if (Math.abs(safeMix - mix) > .015) { mix = safeMix; setSceneMix(mix); }
    if (cue && cueKey && cueKey !== activeCueKey) {
      activeCueKey = cueKey;
      playAudioCue(cue, { mix, stepKey: cueKey });
    }
    return true;
  }

  function cue(cueName, cueKey = cueName) {
    if (!active || !cueName || cueKey === activeCueKey) return false;
    activeCueKey = cueKey;
    playAudioCue(cueName, { mix, stepKey: cueKey });
    return true;
  }

  function snapshot() {
    const camera = game.cinematicCamera || {};
    return Object.freeze({ active, mix, cueKey: activeCueKey,
      camera: Object.freeze({ offsetX: Number(camera.offsetX) || 0, zoom: Number(camera.zoom) || 1 }) });
  }

  function restore(saved = {}) {
    if (active) return false;
    begin({ initialZoom: saved.camera?.zoom ?? 1, initialOffsetX: saved.camera?.offsetX ?? 0,
      initialMix: saved.mix ?? .84 });
    activeCueKey = typeof saved.cueKey === 'string' ? saved.cueKey : '';
    return true;
  }

  function end({ restoreMix = true } = {}) {
    if (!active) return false;
    active = false;
    if (game.cinematicCamera) {
      game.cinematicCamera.active = false;
      game.cinematicCamera.offsetX = 0;
      game.cinematicCamera.zoom = 1;
    }
    game.storyCinematicActive = false;
    activeCueKey = '';
    mix = 1;
    if (restoreMix) setSceneMix(1);
    return true;
  }

  return Object.freeze({ begin, applyShot, cue, snapshot, restore, end,
    get active() { return active; } });
}

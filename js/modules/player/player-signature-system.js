import { findPlayerCover } from '../world/cover-system.js';

const FOOTSTEP_INTERVALS = Object.freeze({ crouch: 0.94, walk: 0.6, run: 0.42, sprint: 0.3 });
const SURFACE_NOISE = Object.freeze({ glass: 1.48, gravel: 1.28, rubble: 1.24, debris: 1.2, metal: 1.35, steel: 1.35, grate: 1.3,
  tile: 1.08, wood: 1.12, stone: 1, concrete: 1, water: 0.92, mud: 0.76, foliage: 0.66, grass: 0.72, dirt: 0.82, sand: 0.78 });

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}

/** Live noise/visibility model. It emits gameplay events rather than merely decorating the HUD. */
export function createPlayerSignatureSystem({ eventBus, ground = 590 } = {}) {
  if (!eventBus || typeof eventBus.emit !== 'function' || typeof eventBus.subscribe !== 'function') {
    throw new TypeError('PlayerSignatureSystem requires a perception event bus');
  }
  let noisePulse = 0;
  let visibilityPulse = 0;
  let footstepTimer = 0;
  let geistPulseTimer = 0;
  let scentTimer = 0;
  let latest = Object.freeze({ noiseLevel: 0, visibilityLevel: 18, position: 'POS —', covered: false, lightExposure: 38, lightingSource: 'ambient', inShadow: false });

  const unsubscribe = eventBus.subscribe('noise', event => {
    if (event.source !== 'player') return;
    const level = Number.isFinite(event.level) ? event.level : Math.min(100, (event.radius || 0) / 8.5);
    noisePulse = Math.max(noisePulse, clamp(level));
    if (['gunfire', 'grenade', 'panzerfaust', 'rail-shot'].includes(event.kind) ||
        String(event.kind || '').includes('explosion')) {
      visibilityPulse = Math.max(visibilityPulse, event.kind === 'gunfire' || event.kind === 'rail-shot' ? 100 : 88);
    }
  });
  const unsubscribeVisual = eventBus.subscribe('sight', event => {
    if (event.source === 'player') visibilityPulse = Math.max(visibilityPulse, clamp(event.level ?? 96));
  });

  function update(dt, { player, game, covers = [], obstacles = [], lighting = null } = {}) {
    if (!player || !game) return latest;
    const step = Math.max(0, Number(dt) || 0);
    noisePulse = Math.max(0, noisePulse - step * 31);
    visibilityPulse = Math.max(0, visibilityPulse - step * 43);
    geistPulseTimer = Math.max(0, geistPulseTimer - step);
    scentTimer = Math.max(0, scentTimer - step);

    const speed = Math.max(Math.abs(Number(game.worldSpeed) || 0), Math.abs(Number(player.vx) || 0));
    const moving = speed > 1 || !!(game.keys?.left || game.keys?.right || game.keys?.up || game.keys?.down);
    const sprinting = moving && (speed > 21 || (player.sprintEnergy < 1 && player.exhausted <= 0));
    const running = moving && !sprinting && speed > 12;
    const crouched = !!player.crouch;
    const stance = !moving ? (crouched ? 'crouch' : 'still')
      : crouched ? 'crouch' : sprinting ? 'sprint' : running ? 'run' : 'walk';
    const interval = stance === 'crouch' ? FOOTSTEP_INTERVALS.crouch
      : stance === 'sprint' ? FOOTSTEP_INTERVALS.sprint
        : stance === 'run' ? FOOTSTEP_INTERVALS.run : FOOTSTEP_INTERVALS.walk;

    if (moving) {
      footstepTimer -= step;
      if (footstepTimer <= 0) {
        let surface = 'dirt';
        const underfoot = obstacles.find(item => !item.dead && item.x < player.x + player.w &&
          item.x + item.w > player.x && Math.abs((item.platformY ?? item.floorY ?? player.y) - player.y) < 20);
        const coverSurface = covers.find(item => !item.dead && item.x < player.x + player.w && item.x + item.w > player.x &&
          Math.abs((item.floorY ?? player.y) - player.y) < 18);
        if (coverSurface?.surface || coverSurface?.material) surface = String(coverSurface.surface || coverSurface.material).toLowerCase();
        if (underfoot) surface = String(underfoot.material || underfoot.surface || underfoot.type || 'stone').toLowerCase();
        const multiplier = Object.entries(SURFACE_NOISE).find(([key]) => surface.includes(key))?.[1] ?? 1;
        const baseRadius = stance === 'crouch' ? 88 : stance === 'walk' ? 176 : stance === 'run' ? 270 : 360;
        const radius = Math.round(baseRadius * multiplier);
        eventBus.emit({ type: 'noise', source: 'player', kind: 'footstep', x: player.x + player.w * .5,
          y: player.y - (crouched ? 22 : 36), floorY: Number.isFinite(player.y) ? player.y : ground,
          radius, level: stance === 'crouch' ? 13 : stance === 'walk' ? 34 : stance === 'run' ? 66 : 91, life: 1.2, surface });
        footstepTimer = interval;
      }
    } else {
      footstepTimer = Math.min(footstepTimer, 0.12);
    }

    const cover = crouched ? findPlayerCover(player, covers) : findPlayerCover(player, covers);
    const peeking = !!player.peekState?.active;
    let visibility = !moving ? (crouched ? 15 : 39)
      : crouched ? 29 : sprinting ? 96 : running ? 81 : 61;
    if (cover) visibility -= crouched ? 19 : 9;
    if (peeking) visibility += 22;
    const lightExposure = clamp(lighting?.exposure ?? 38);
    const lightingModifier = (lightExposure - 38) * 0.56;
    visibility = clamp(visibility + visibilityPulse + lightingModifier, 4, 100);
    const movementNoise = !moving ? 0 : stance === 'crouch' ? 12 : stance === 'walk' ? 27 : stance === 'run' ? 54 : 78;
    const noiseLevel = clamp(Math.max(movementNoise, noisePulse));
    if (scentTimer <= 0) {
      const scentStrength = stance === 'sprint' ? 1 : stance === 'run' ? .82 : stance === 'walk' ? .58 : crouched ? .24 : .34;
      eventBus.emit({ type: 'scent', source: 'player', kind: 'player-trail',
        x: player.x + player.w * .5, y: player.y - (crouched ? 18 : 30),
        floorY: Number.isFinite(player.y) ? player.y : ground,
        range: 260 + Math.round(scentStrength * 150), ttl: 9 + scentStrength * 3,
        strength: scentStrength, stance });
      scentTimer = moving ? (crouched ? .34 : .18) : .48;
    }

    const floorIndex = Math.max(0, Math.floor(Number(player.floorIndex) || 0));
    const worldX = Math.max(0, Math.round((Number(game.worldOffset) || 0) + (Number(player.x) || 0)));
    const position = `X ${String(worldX).padStart(4, '0')} · FLOOR ${floorIndex + 1}`;

    // Geist receives a distinct supernatural life-signature pulse. This is not a
    // normal sound event and therefore bypasses ordinary soldier hearing rules.
    const geistNearby = (game.enemies || []).some(enemy => !enemy.dead && enemy.type === 10 &&
      Math.abs((enemy.floorY ?? ground) - (player.y ?? ground)) < 100 &&
      Math.abs((enemy.x + enemy.w * .5) - (player.x + player.w * .5)) <= 430);
    if (geistNearby && geistPulseTimer <= 0) {
      eventBus.emit({ type: 'supernatural', source: 'player', kind: 'life-signature',
        x: player.x + player.w * .5, y: player.y - 36, floorY: player.y ?? ground, radius: 430, life: 0.7 });
      geistPulseTimer = 0.42;
    }

    latest = Object.freeze({ noiseLevel: Math.round(noiseLevel), visibilityLevel: Math.round(visibility),
      position, covered: !!cover, stance, moving, surface: cover?.material || '—',
      lightExposure: Math.round(lightExposure), lightingSource: lighting?.source || 'ambient',
      inShadow: !!lighting?.inShadow, inSearchlight: !!lighting?.inSearchlight });
    return latest;
  }

  function getState() { return latest; }
  function reset() {
    noisePulse = 0; visibilityPulse = 0; footstepTimer = 0; geistPulseTimer = 0; scentTimer = 0;
    latest = Object.freeze({ noiseLevel: 0, visibilityLevel: 18, position: 'POS —', covered: false, lightExposure: 38, lightingSource: 'ambient', inShadow: false });
  }
  function destroy() { unsubscribe(); unsubscribeVisual(); }

  return Object.freeze({ update, getState, reset, destroy });
}

/** Lightweight canine senses: short-lived sound events and a fading player scent trail. */
export const DOG_SENSE_CONFIG = Object.freeze({
  scentInterval: 0.18,
  scentLifetime: 11,
  scentDetectionRange: 350,
  scentFloorTolerance: 72,
  scentSignalThreshold: 0.045,
  scentTrailLimit: 96,
  soundLifetime: 3.2,
  hearingFloorTolerance: 190
});

export function createDogPerceptionSystem({ config = DOG_SENSE_CONFIG, autoScent = true } = {}) {
  const sounds = [];
  const scentTrail = [];
  let scentClock = 0;
  let nextSoundId = 1;

  function emitNoise({ x, y, floorY = y, radius, range, kind = 'noise', life, ttl, source = 'environment' } = {}) {
    radius = Number.isFinite(radius) ? radius : Number.isFinite(range) ? range : 500;
    life = Number.isFinite(life) ? life : Number.isFinite(ttl) ? ttl : config.soundLifetime;
    if (![x, y, floorY, radius, life].every(Number.isFinite) || radius <= 0 || life <= 0) return null;
    const event = { id: nextSoundId++, x, y, floorY, radius, range: radius, kind, source, life, ttl: life, maxLife: life };
    sounds.push(event);
    if (sounds.length > 48) sounds.splice(0, sounds.length - 48);
    return event;
  }

  function emitScent({ x, y, floorY = y, radius, range, life, ttl, strength = 1, source = 'environment', kind = 'scent' } = {}) {
    radius = Number.isFinite(radius) ? radius : Number.isFinite(range) ? range : config.scentDetectionRange;
    life = Number.isFinite(life) ? life : Number.isFinite(ttl) ? ttl : config.scentLifetime;
    if (![x, y, floorY, radius, life, strength].every(Number.isFinite) || radius <= 0 || life <= 0) return null;
    const point = { x, y, floorY, radius, range: radius, kind, source, strength: Math.max(0, Math.min(1, strength)), life, ttl: life, maxLife: life };
    scentTrail.push(point);
    if (scentTrail.length > config.scentTrailLimit) scentTrail.splice(0, scentTrail.length - config.scentTrailLimit);
    return point;
  }

  function update(dt, player, { scroll = 0, floorY = player?.y ?? 590 } = {}) {
    if (!Number.isFinite(dt) || dt < 0 || !Number.isFinite(scroll)) {
      throw new RangeError('Dog perception update requires finite dt and scroll');
    }
    for (const event of sounds) { event.life -= dt; event.x -= scroll; }
    let write = 0;
    for (let read = 0; read < sounds.length; read++) if (sounds[read].life > 0) sounds[write++] = sounds[read];
    sounds.length = write;

    for (const scent of scentTrail) { scent.life -= dt; scent.x -= scroll; }
    write = 0;
    for (let read = 0; read < scentTrail.length; read++) if (scentTrail[read].life > 0) scentTrail[write++] = scentTrail[read];
    scentTrail.length = write;

    // Runtime games publish stance-aware scent events through the shared
    // perception bus. Automatic trails are retained only for standalone users
    // of this system; autoScent:false must never silently recreate them.
    if (!player || !autoScent) return;
    scentClock -= dt;
    if (scentClock <= 0) {
      scentClock = config.scentInterval;
      const x = player.x + player.w * 0.5;
      const y = player.y - 8;
      const strength = player.crouch ? 0.24 : 0.34;
      const radius = config.scentDetectionRange;
      const last = scentTrail[scentTrail.length - 1];
      if (!last || Math.hypot(last.x - x, last.y - y) > 12 || last.floorY !== floorY) {
        scentTrail.push({ x, y, floorY, radius, range: radius, strength,
          life: config.scentLifetime, ttl: config.scentLifetime, maxLife: config.scentLifetime });
        if (scentTrail.length > config.scentTrailLimit) scentTrail.shift();
      } else {
        last.life = config.scentLifetime;
        last.ttl = config.scentLifetime;
        last.maxLife = config.scentLifetime;
        last.strength = strength;
      }
    }
  }

  function sense(enemy, { isWorldBlocked = () => false } = {}) {
    if (!enemy || enemy.dead) return { heard: null, scent: null };
    const x = enemy.x + enemy.w * 0.5;
    const y = enemy.y - enemy.h * 0.45;
    const floorY = enemy.floorY ?? 590;
    let heard = null;
    let bestSound = 0;
    for (const event of sounds) {
      if (Math.abs(event.floorY - floorY) > config.hearingFloorTolerance) continue;
      const dx = event.x - x;
      // Dogs localize muzzle flashes and impacts above their head; vertical separation
      // attenuates sound less than horizontal distance.
      const distance = Math.hypot(dx, (event.y - y) * 0.34);
      const blocked = isWorldBlocked(x, y, event.x, event.y, floorY);
      const gunfire = event.kind === 'gunfire' || event.kind === 'gunshot';
      const effectiveRadius = event.radius * (blocked ? (gunfire ? 0.9 : 0.68) : (gunfire ? 1.28 : 1.12));
      const strength = (1 - distance / effectiveRadius) * (event.life / event.maxLife);
      if (distance <= effectiveRadius && strength > bestSound) {
        bestSound = strength;
        const bearing = Math.sin((enemy.x * .013 + event.id * 1.71) * 2.3);
        const uncertainty = 44 + (1 - Math.min(1, strength)) * 112 + (blocked ? 24 : 0);
        heard = { x: event.x + bearing * uncertainty,
          y: event.y + Math.cos(event.id * .83 + enemy.x * .009) * uncertainty * .13,
          radius: uncertainty, kind: event.kind, source: event.source || 'environment', strength };
      }
    }

    let scent = null;
    let bestScent = 0;
    for (let i = scentTrail.length - 1; i >= 0; i--) {
      const point = scentTrail[i];
      if (Math.abs(point.floorY - floorY) > config.scentFloorTolerance) continue;
      const distance = Math.hypot(point.x - x, point.y - y);
      const blocked = isWorldBlocked(x, y, point.x, point.y, floorY);
      // Each event carries the player's stance-dependent range and strength.
      // A crouched trail is shorter/weaker; age and obstruction attenuate it
      // further. Smell still bends around walls instead of behaving like sight.
      const scentStrength = Math.max(0, Math.min(1, Number(point.strength ?? 1)));
      const pointRange = Number.isFinite(point.radius) ? point.radius
        : Number.isFinite(point.range) ? point.range : config.scentDetectionRange;
      const effectiveRadius = Math.min(config.scentDetectionRange * 1.25,
        pointRange * (0.55 + 0.45 * scentStrength));
      const lifeFactor = point.life / Math.max(0.001, point.maxLife ?? point.life);
      const signal = (1 - distance / effectiveRadius) * scentStrength
        * lifeFactor * (blocked ? 0.72 : 1);
      if (effectiveRadius > 0 && distance <= effectiveRadius &&
          signal >= config.scentSignalThreshold && signal > bestScent) {
        bestScent = signal;
        scent = { x: point.x, y: point.y, strength: signal, sourceStrength: scentStrength,
          radius: effectiveRadius, age: 1 - lifeFactor, blocked };
      }
    }
    return { heard, scent };
  }

  function clear() { sounds.length = 0; scentTrail.length = 0; scentClock = 0; }

  return Object.freeze({ emitNoise, emitScent, update, sense, clear,
    get sounds() { return sounds; }, get scentTrail() { return scentTrail; } });
}

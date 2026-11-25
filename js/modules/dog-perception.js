/** Lightweight canine senses: short-lived sound events and a fading player scent trail. */
export const DOG_SENSE_CONFIG = Object.freeze({
  scentInterval: 0.18,
  scentLifetime: 11,
  scentDetectionRange: 350,
  scentTrailLimit: 96,
  soundLifetime: 3.2,
  hearingFloorTolerance: 190
});

export function createDogPerceptionSystem({ config = DOG_SENSE_CONFIG } = {}) {
  const sounds = [];
  const scentTrail = [];
  let scentClock = 0;
  let nextSoundId = 1;

  function emitNoise({ x, y, floorY = y, radius = 500, kind = 'noise', life = config.soundLifetime } = {}) {
    if (![x, y, floorY, radius, life].every(Number.isFinite) || radius <= 0 || life <= 0) return null;
    const event = { id: nextSoundId++, x, y, floorY, radius, kind, life, maxLife: life };
    sounds.push(event);
    if (sounds.length > 48) sounds.splice(0, sounds.length - 48);
    return event;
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

    if (!player) return;
    scentClock -= dt;
    if (scentClock <= 0) {
      scentClock = config.scentInterval;
      const x = player.x + player.w * 0.5;
      const y = player.y - 8;
      const last = scentTrail[scentTrail.length - 1];
      if (!last || Math.hypot(last.x - x, last.y - y) > 12 || last.floorY !== floorY) {
        scentTrail.push({ x, y, floorY, life: config.scentLifetime, maxLife: config.scentLifetime });
        if (scentTrail.length > config.scentTrailLimit) scentTrail.shift();
      } else {
        last.life = config.scentLifetime;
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
      const effectiveRadius = event.radius * (blocked ? 0.68 : 1.12);
      const strength = (1 - distance / effectiveRadius) * (event.life / event.maxLife);
      if (distance <= effectiveRadius && strength > bestSound) {
        bestSound = strength;
        heard = { x: event.x, y: event.y, kind: event.kind, strength };
      }
    }

    let scent = null;
    let bestScent = 0;
    for (let i = scentTrail.length - 1; i >= 0; i--) {
      const point = scentTrail[i];
      if (Math.abs(point.floorY - floorY) > config.hearingFloorTolerance) continue;
      const distance = Math.hypot(point.x - x, point.y - y);
      const blocked = isWorldBlocked(x, y, point.x, point.y, floorY);
      // Smell bends around cover and walls: unlike sight, obstruction attenuates it
      // instead of erasing the trace completely.
      const strength = (1 - distance / config.scentDetectionRange)
        * (point.life / point.maxLife) * (blocked ? 0.72 : 1);
      if (distance <= config.scentDetectionRange && strength > bestScent) {
        bestScent = strength;
        scent = { x: point.x, y: point.y, strength };
      }
    }
    return { heard, scent };
  }

  function clear() { sounds.length = 0; scentTrail.length = 0; scentClock = 0; }

  return Object.freeze({ emitNoise, update, sense, clear,
    get sounds() { return sounds; }, get scentTrail() { return scentTrail; } });
}

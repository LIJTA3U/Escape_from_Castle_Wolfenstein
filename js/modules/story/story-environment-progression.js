const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const smoothStep = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };

/** Continuous weights shared by visual background and environmental audio transitions. */
export function getStoryEnvironmentBlend(worldDistance = 0, riverState = null) {
  const distance = Math.max(0, Number(worldDistance) || 0);
  const castleToPerimeter = smoothStep((distance - 4650) / 1450);
  const perimeterToRiver = smoothStep((distance - 6250) / 1650);
  const crossed = riverState?.riverCrossed === true;
  const crossingDistance = Number.isFinite(riverState?.riverCrossedDistance)
    ? riverState.riverCrossedDistance : crossed ? distance : 0;
  // Let the Black Forest canopy and the mill yard fade in over the far-bank approach, reaching the mill clearing before the player reaches the yard.
  const riverToSawmill = crossed ? smoothStep((distance - crossingDistance - 85) / 520) : 0;
  const weights = {
    castle: 1 - castleToPerimeter,
    perimeter: castleToPerimeter * (1 - perimeterToRiver),
    river: perimeterToRiver * (1 - riverToSawmill),
    sawmill: riverToSawmill
  };
  const total = Object.values(weights).reduce((sum, item) => sum + item, 0) || 1;
  for (const key of Object.keys(weights)) weights[key] /= total;
  return Object.freeze({ ...weights, distance, crossingDistance, crossed });
}

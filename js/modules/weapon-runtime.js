/**
 * Creates per-run weapon state without mutating shared weapon definitions.
 * Runtime objects intentionally retain the existing flat shape so gameplay
 * systems can migrate incrementally without changing their public contracts.
 */
export function createWeaponRuntime(definition, overrides = {}) {
  if (!definition || typeof definition !== 'object') {
    throw new TypeError('A weapon definition is required');
  }

  return {
    ...definition,
    ammo: overrides.ammo ?? definition.ammo ?? definition.mag ?? 0,
    reloads: overrides.reloads ?? definition.reloads ?? 0,
    suppressed: Boolean(overrides.suppressed ?? false)
  };
}

/** Restore mutable ammunition state from an immutable definition. */
export function resetWeaponRuntime(runtime, definition, overrides = {}) {
  if (!runtime || !definition) {
    throw new TypeError('Weapon runtime and definition are required');
  }

  runtime.ammo = overrides.ammo ?? definition.mag ?? 0;
  runtime.reloads = overrides.reloads ?? definition.reloads ?? 0;
  runtime.suppressed = Boolean(overrides.suppressed ?? false);
  return runtime;
}

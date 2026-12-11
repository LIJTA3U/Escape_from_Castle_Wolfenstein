/** Canonical enemy family taxonomy. Type IDs remain the save/console contract. */
const ARCHETYPES = Object.freeze({
  0: Object.freeze({ family: 'soldier', subtype: 'wehrmacht-rifleman', role: 'rifle' }),
  1: Object.freeze({ family: 'soldier', subtype: 'wehrmacht-assault', role: 'assault' }),
  2: Object.freeze({ family: 'soldier', subtype: 'wehrmacht-scout', role: 'scout' }),
  3: Object.freeze({ family: 'mutant', subtype: 'grenadier', role: 'explosive' }),
  4: Object.freeze({ family: 'mutant', subtype: 'hunter', role: 'melee' }),
  5: Object.freeze({ family: 'turret', subtype: 'light-turret', role: 'sentry' }),
  6: Object.freeze({ family: 'turret', subtype: 'heavy-turret', role: 'heavy-sentry' }),
  7: Object.freeze({ family: 'beast', subtype: 'war-dog', role: 'tracker' }),
  8: Object.freeze({ family: 'soldier', subtype: 'ss-elite', role: 'squad', unique: true }),
  9: Object.freeze({ family: 'mutant', subtype: 'looper', role: 'ranged-mutant' }),
  10: Object.freeze({ family: 'supernatural', subtype: 'geist', role: 'blink-hunter' }),
  11: Object.freeze({ family: 'boss', subtype: 'ubermutant', role: 'boss' }),
  12: Object.freeze({ family: 'soldier', subtype: 'shield-bearer', role: 'shield' }),
  13: Object.freeze({ family: 'mutant', subtype: 'sniffer', role: 'stalker' }),
  14: Object.freeze({ family: 'boss', subtype: 'scribe', role: 'veil-caster', unique: true })
});

export const ENEMY_FAMILIES = Object.freeze(['soldier', 'mutant', 'boss', 'turret', 'supernatural', 'beast']);
export const ENEMY_ARCHETYPES = ARCHETYPES;

export function getEnemyArchetype(type) {
  return ARCHETYPES[type] || Object.freeze({ family: 'unknown', subtype: `unknown-${String(type)}`, role: 'unknown' });
}
export function getEnemyFamily(type) { return getEnemyArchetype(type).family; }
export function getEnemyTypesByFamily(family) {
  return Object.freeze(Object.keys(ARCHETYPES).filter(type => ARCHETYPES[type].family === family).map(Number));
}

import { createDogAttackController } from './enemy-attack-controllers/dog-attack-controller.js';
import { createGrenadierCoverController } from './enemy-attack-controllers/grenadier-cover-controller.js';
import { createHunterAttackController } from './enemy-attack-controllers/hunter-attack-controller.js';
import { createSnifferAttackController } from './enemy-attack-controllers/sniffer-attack-controller.js';
import { createLooperAttackController } from './enemy-attack-controllers/looper-attack-controller.js';
import { createUberMutantAttackController } from './enemy-attack-controllers/uber-mutant-attack-controller.js';
import { createRangedAttackController } from './enemy-attack-controllers/ranged-attack-controller.js';
import { createSSKnifeAttackController } from './enemy-attack-controllers/ss-knife-attack-controller.js';
import { createSoldierFamilyController } from './enemy-family-controllers/soldier-family-controller.js';
import { createMutantFamilyController } from './enemy-family-controllers/mutant-family-controller.js';
import { createBossFamilyController } from './enemy-family-controllers/boss-family-controller.js';
import { createTurretFamilyController } from './enemy-family-controllers/turret-family-controller.js';
import { createSupernaturalFamilyController } from './enemy-family-controllers/supernatural-family-controller.js';
import { createBeastFamilyController } from './enemy-family-controllers/beast-family-controller.js';

/**
 * Small facade that assembles independent archetype controllers. Combat state
 * transitions live in enemy-attack-controllers/, not in this coordinator.
 */
export function createEnemyAttackRuntime(dependencies = {}) {
  const required = ['hurt','addParticles','tone','sweepTone','sfxTesla','launchEnemyAttack','segmentBlockedByWorld','playerBox'];
  for (const key of required) {
    if (typeof dependencies[key] !== 'function') {
      throw new TypeError('Enemy attack runtime requires ' + key);
    }
  }
  const controllers = {
    updateDog: createDogAttackController(dependencies),
    updateGrenadierCoverGrenade: createGrenadierCoverController(dependencies),
    updateHunter: createHunterAttackController(dependencies),
    updateSniffer: createSnifferAttackController(dependencies),
    updateLooper: createLooperAttackController(dependencies),
    updateUberMutant: createUberMutantAttackController(dependencies),
    updateRanged: createRangedAttackController(dependencies),
    updateSSKnife: createSSKnifeAttackController(dependencies)
  };
  const families = Object.freeze({
    soldier: createSoldierFamilyController(controllers),
    mutant: createMutantFamilyController(controllers),
    boss: createBossFamilyController(controllers),
    turret: createTurretFamilyController(controllers),
    supernatural: createSupernaturalFamilyController(),
    beast: createBeastFamilyController(controllers)
  });
  return Object.freeze({ ...controllers, families });
}

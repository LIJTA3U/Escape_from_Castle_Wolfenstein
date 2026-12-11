import { createDogAttackController } from './attack-controllers/dog-attack-controller.js';
import { createGrenadierCoverController } from './attack-controllers/grenadier-cover-controller.js';
import { createHunterAttackController } from './attack-controllers/hunter-attack-controller.js';
import { createSnifferAttackController } from './attack-controllers/sniffer-attack-controller.js';
import { createLooperAttackController } from './attack-controllers/looper-attack-controller.js';
import { createUberMutantAttackController } from './attack-controllers/uber-mutant-attack-controller.js';
import { createRangedAttackController } from './attack-controllers/ranged-attack-controller.js';
import { createSSKnifeAttackController } from './attack-controllers/ss-knife-attack-controller.js';
import { createGeistAttackController } from './attack-controllers/geist-attack-controller.js';
import { createSoldierFamilyController } from './family-controllers/soldier-family-controller.js';
import { createMutantFamilyController } from './family-controllers/mutant-family-controller.js';
import { createBossFamilyController } from './family-controllers/boss-family-controller.js';
import { createTurretFamilyController } from './family-controllers/turret-family-controller.js';
import { createSupernaturalFamilyController } from './family-controllers/supernatural-family-controller.js';
import { createBeastFamilyController } from './family-controllers/beast-family-controller.js';

/**
 * Small facade that assembles independent archetype controllers. Combat state
 * transitions live in enemy-attack-controllers/, not in this coordinator.
 */
export function createEnemyAttackRuntime(dependencies = {}) {
  const geistController = createGeistAttackController(dependencies);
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
    updateSSKnife: createSSKnifeAttackController(dependencies),
    updateGeist: geistController.updateGeist
  };
  const families = Object.freeze({
    soldier: createSoldierFamilyController(controllers),
    mutant: createMutantFamilyController(controllers),
    boss: createBossFamilyController(controllers),
    turret: createTurretFamilyController(controllers),
    supernatural: createSupernaturalFamilyController({ updateGeist: controllers.updateGeist }),
    beast: createBeastFamilyController(controllers)
  });
  return Object.freeze({ ...controllers, families });
}

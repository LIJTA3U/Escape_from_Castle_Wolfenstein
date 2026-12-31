import { CHAPTER_1_ROCKET_BRIEF } from './objective-tracker.js';
import { getChapterOneObjectivePresentation } from './story-objective-adapter.js';

const STORY_BAND_START = 5850;
const STORY_BASE_START = 6000;
const STORY_BAND_END = 6550;
const COMMAND_HALL_HEIGHT_BOOST = 48;
const COMMAND_HALL_SILO_OFFSET = 166;
const OUTER_COMPOUND_AHEAD_DISTANCE = 360;
const BASE_LAYOUT = Object.freeze([
  Object.freeze({ role: 'industrial-approach', type: 1, offset: 80, label: 'INDUSTRIAL APPROACH' }),
  Object.freeze({ role: 'rocket-command', type: 4, offset: 1120, label: 'RAKETENLEITSTELLE' }),
  Object.freeze({ role: 'tesla-laboratory', type: 8, offset: 2350, label: 'TESLA LABOR' }),
  Object.freeze({ role: 'radio-bunker', type: 5, offset: 3430, label: 'FUNKZENTRALE' })
]);

const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));

/**
 * Authored Totenkopf facility built from the game's existing building, enemy,
 * obstacle, collision and rendering systems. It does not own alternate physics.
 */
export function createTotenkopfBaseSystem({
  game,
  spawnBuilding,
  storyRuntime,
  perceptionEventBus,
  addParticles = () => {},
  tone = () => {},
  playExplosion = () => {},
  spawnEnemy = null,
  setNotice = (message) => { game.notice = message; },
  ground = 590,
  documentRef = globalThis.document
} = {}) {
  if (!game || typeof spawnBuilding !== 'function' || !storyRuntime?.debug?.getSnapshot ||
      !storyRuntime.debug.dispatch || !storyRuntime.debug.createRocketSabotageSequence) {
    throw new TypeError('TotenkopfBaseSystem requires the shared game, story runtime and building spawner');
  }

  let spawned = false;
  let facilities = [];
  let commandBuilding = null;
  let teslaBuilding = null;
  let radioBuilding = null;
  let primaryGenerator = null;
  let radioCenter = null;
  let rocket = null;
  let consoleObject = null;
  let outerExit = null;
  let outerExitGate = null;
  let outerCompoundObjects = [];
  let outerCompoundRoutes = [];
  let outerCompoundEntered = false;
  let sabotage = null;
  let alarmSent = false;
  let teslaEventSent = false;
  let radioEventSent = false;
  let evacuationEventSent = false;

  const campaign = () => storyRuntime.getCampaignSave?.() || {};
  const snapshot = () => storyRuntime.debug.getSnapshot();
  const player = () => game.player || {};
  const playerCenterX = () => (Number(player().x) || 0) + (Number(player().w) || 0) * .5;
  const playerFloorY = () => Number.isFinite(player().y) ? player().y : ground;
  const sameConsoleFloor = () => (player().floorIndex || 0) === (consoleObject?.floorIndex || 0) &&
    Math.abs(playerFloorY() - (consoleObject?.floorY ?? ground)) <= 48;

  function nearConsole() {
    if (!consoleObject || consoleObject.dead || !sameConsoleFloor()) return false;
    return Math.abs(playerCenterX() - (consoleObject.x + consoleObject.w * .5)) <= 104;
  }

  function notify(message, duration = 3.6) {
    setNotice(message, duration);
  }

  function updateMissionPanel() {
    // Objective copy/progress is rendered by the single shared StoryMissionPanel.
    // This local hook deliberately performs no DOM writes.
  }

  function tagFacility(building, role, label) {
    if (!building) return null;
    building.storyFacilityId = 'totenkopf';
    building.storyRole = role;
    building.storyLabel = label;
    for (const obstacle of game.obstacles || []) {
      if (obstacle.buildingId === building.id) obstacle.storyFacilityId = 'totenkopf';
    }
    return building;
  }

  function raiseCommandHallRoof() {
    if (!commandBuilding || commandBuilding.storyCommandHallHeightAdjusted) return false;
    if (Number.isFinite(commandBuilding.top)) commandBuilding.top -= COMMAND_HALL_HEIGHT_BOOST;
    commandBuilding.storyCommandHallHeightAdjusted = true;
    return true;
  }

  function spawnCommandGuards() {
    if (!commandBuilding || typeof spawnEnemy !== 'function') return 0;
    const floorY = commandBuilding.floorYs?.[1] ?? ground - 160;
    const guardSlots = [
      { id: 'command-console-west', dx: 238, type: 0 },
      { id: 'command-console-centre', dx: 326, type: 8 },
      { id: 'command-console-east', dx: 408, type: 1 },
      { id: 'command-crypt-guard', dx: 598, type: 2 },
      { id: 'command-overwatch', dx: 786, type: 8 }
    ];
    let spawnedGuards = 0;
    for (const slot of guardSlots) {
      if ((game.enemies || []).some(enemy => enemy?.storyCommandGuardId === slot.id && !enemy.dead)) continue;
      const enemy = spawnEnemy(0, slot.type, {
        x: commandBuilding.x + slot.dx, floorY, floorIndex: 1,
        buildingId: commandBuilding.id, ignoreCap: true, guardLookDir: -1
      });
      if (!enemy) continue;
      enemy.storyFacilityId = 'totenkopf';
      enemy.storyCommandGuardId = slot.id;
      enemy.storyCommandGuard = true;
      enemy.alerted = true;
      enemy.awarenessState = 'alert';
      enemy.guardLookDir = -1;
      spawnedGuards++;
    }
    return spawnedGuards;
  }

  function createFence(id, x, generatorId) {
    const fence = {
      id, type: 'electric', x, y: ground - 118, w: 42, h: 118,
      phase: .2, active: true, hp: Infinity, maxHp: Infinity,
      storyFacilityId: 'totenkopf', linkedGeneratorId: generatorId,
      storyPoweredDevice: true, decorative: false
    };
    game.obstacles.push(fence);
    return fence;
  }

  function emitBaseAlarm() {
    if (alarmSent || !rocket || !commandBuilding) return false;
    alarmSent = true;
    perceptionEventBus?.emit?.({ type: 'alarm', source: 'totenkopf-v2-self-destruct',
      x: rocket.x + rocket.w * .5, y: ground - 116, floorY: ground, range: 5200, ttl: 12,
      kind: 'totenkopf-full-alert', buildingId: commandBuilding.id });
    return true;
  }

  function restoreRadioDisruption() {
    if (!radioCenter || radioEventSent) return false;
    radioEventSent = true;
    perceptionEventBus?.emit?.({ type: 'radio', source: 'totenkopf-radio-bunker', kind: 'radio-control-destroyed',
      x: radioCenter.x + radioCenter.w * .5, y: radioCenter.y + radioCenter.h * .5,
      floorY: radioCenter.floorY ?? ground, range: 1280, ttl: 7.5 });
    return true;
  }


  function createSabotageSequence() {
    sabotage = storyRuntime.debug.createRocketSabotageSequence({
      durationSeconds: 4.5,
      canInteract: nearConsole,
      isInterrupted: () => (Number(player().damagePulse) || 0) > 0,
      onProgress: progress => { if (consoleObject) consoleObject.sabotageProgress = clamp01(progress); },
      onInterrupted: () => {
        if (consoleObject) consoleObject.sabotageProgress = 0;
        notify('САМОУНИЧТОЖЕНИЕ ПРЕРВАНО · ПОВТОРИТЕ ПОПЫТКУ', 2.5);
      },
      onCompleted: () => {
        if (rocket) rocket.destroyed = true;
        if (commandBuilding?.storyRocketSilo) commandBuilding.storyRocketSilo.rocketDestroyed = true;
        game.storyRocketYardDestroyed = true;
        if (consoleObject) { consoleObject.dead = true; consoleObject.sabotageProgress = 1; }
        const blastX = rocket ? rocket.x + rocket.w * .5 : commandBuilding.x + commandBuilding.w * .5;
        const blastY = rocket ? rocket.y + rocket.h * .62 : ground - 180;
        game.visualFx.push({ kind: 'blast', x: blastX, y: blastY, life: .9, max: .9, radius: 172 });
        addParticles(blastX, blastY, '#f2d59b', 34);
        addParticles(blastX, blastY - 38, '#59636a', 24);
        addParticles(blastX, blastY - 58, '#e58a48', 18);
        // The two reserve V2 silhouettes are rendered deeper in the same shaft.
        // Detonate them independently so all three rockets visibly erupt during
        // the player's self-destruct sequence rather than simply disappearing.
        const silo = commandBuilding?.storyRocketSilo;
        if (silo) {
          const st = silo.topY, sb = silo.bottomY, sx = silo.left, sw = silo.width;
          const reserves = [
            { x: sx + 62 + 14, y: (st + 104 + sb - 82) * .5, radius: 104 },
            { x: sx + sw - 90 + 14, y: (st + 132 + sb - 92) * .5, radius: 98 }
          ];
          for (const reserve of reserves) {
            game.visualFx.push({ kind: 'totenkopfRocketBlast', x: reserve.x, y: reserve.y,
              life: .82, max: .82, radius: reserve.radius });
            addParticles(reserve.x, reserve.y, '#f2d59b', 18);
            addParticles(reserve.x, reserve.y - 22, '#59636a', 14);
            addParticles(reserve.x, reserve.y - 34, '#e58a48', 12);
          }
        }
        game.shake = Math.max(game.shake || 0, 9);
        game.flash = Math.max(game.flash || 0, .12);
        playExplosion();
        tone(58, .38, 'sawtooth', .075);
        emitBaseAlarm();
        notify('V2 УНИЧТОЖЕНА · НА БАЗЕ ОБЪЯВЛЕНА ПОЛНАЯ БОЕВАЯ ТРЕВОГА', 6);
      }
    });
  }

  function adoptRestoredWorld() {
    facilities = (game.buildings || []).filter(building => building?.storyFacilityId === 'totenkopf');
    commandBuilding = facilities.find(building => building.storyRole === 'rocket-command') || null;
    teslaBuilding = facilities.find(building => building.storyRole === 'tesla-laboratory') || null;
    radioBuilding = facilities.find(building => building.storyRole === 'radio-bunker') || null;
    primaryGenerator = (game.obstacles || []).find(item => item.storyObjectiveId === 'totenkopf-tesla-generator') || null;
    radioCenter = (game.obstacles || []).find(item => item.storyObjectiveId === 'totenkopf-radio-centre') || null;
    rocket = (game.obstacles || []).find(item => item.type === 'totenkopf_v2') || null;
    consoleObject = (game.obstacles || []).find(item => item.type === 'rocket_control_console') || null;
    outerExit = (game.obstacles || []).find(item => item.type === 'totenkopf_outer_exit') || null;
    outerExitGate = (game.obstacles || []).find(item => item.type === 'story_outer_compound_gate') || null;
    outerCompoundObjects = (game.obstacles || []).filter(item => item.storyOuterCompound === true);
    outerCompoundRoutes = outerCompoundObjects.filter(item => item.storyEvacuationRoute === true);
    spawned = !!commandBuilding && !!consoleObject && !!rocket;
    if (!spawned) return false;
    raiseCommandHallRoof();
    spawnCommandGuards();
    if (commandBuilding && rocket) {
      // R37 snapshots stored the V2 as a freestanding yard prop. Re-adoption
      // migrates only its world-object placement into the R38 shaft; the
      // durable destroyed flag always comes from CampaignSave.
      const siloWidth = 276;
      const siloCenterX = commandBuilding.x + commandBuilding.w * .565;
      const siloTopY = commandBuilding.top - COMMAND_HALL_SILO_OFFSET;
      commandBuilding.storyRocketSilo ||= {
        id: 'totenkopf-v2-launch-shaft', centerX: siloCenterX,
        left: siloCenterX - siloWidth * .5, width: siloWidth,
        topY: siloTopY, bottomY: ground - 18, rocketDestroyed: false
      };
      Object.assign(rocket, {
        x: commandBuilding.storyRocketSilo.centerX - 42,
        y: commandBuilding.storyRocketSilo.topY + 30,
        w: 84,
        h: Math.max(220, ground - commandBuilding.storyRocketSilo.topY - 112),
        floorY: ground, worldY: true, buildingId: commandBuilding.id,
        storyFacilityId: 'totenkopf', keepInsideBuilding: true,
        decorative: true, renderedInBuilding: true
      });
      commandBuilding.storyRocketSilo.rocketDestroyed = !!(campaign().main?.rocketDestroyed || campaign().main?.rocketLaunchPrevented);
      game.storyRocketYardDestroyed = commandBuilding.storyRocketSilo.rocketDestroyed;
    }
    const saved = campaign();
    alarmSent = !!saved.main?.rocketDestroyed;
    teslaEventSent = !!saved.optional?.teslaGeneratorDestroyed;
    radioEventSent = !!saved.optional?.radioCentreDestroyed;
    evacuationEventSent = !!saved.escape?.outerCompoundReached;
    outerCompoundEntered = !!saved.escape?.outerCompoundEntered;
    if (saved.main?.rocketDestroyed) {
      rocket.destroyed = true; rocket.dead = true; consoleObject.dead = true;
      if (commandBuilding?.storyRocketSilo) commandBuilding.storyRocketSilo.rocketDestroyed = true;
    }
    if (saved.optional?.teslaGeneratorDestroyed) { if (primaryGenerator) primaryGenerator.dead = true; disableTeslaCircuit(); }
    if (saved.optional?.radioCentreDestroyed && radioCenter) radioCenter.dead = true;
    if (outerCompoundEntered && outerExit) outerExit.triggered = true;
    if (outerCompoundEntered && !outerExitGate) createOuterCompound();
    if (saved.escape?.outerCompoundReached && outerExitGate) outerExitGate.triggered = true;
    createSabotageSequence();
    return true;
  }

  function spawnBase() {
    if (spawned) return false;
    facilities = BASE_LAYOUT.map(layout => {
      const building = spawnBuilding(layout.type, layout.offset);
      if (!building) throw new Error(`Failed to place Totenkopf facility: ${layout.role}`);
      return tagFacility(building, layout.role, layout.label);
    });
    [commandBuilding, teslaBuilding, radioBuilding] = [facilities[1], facilities[2], facilities[3]];
    raiseCommandHallRoof();
    spawnCommandGuards();
    game.storyRocketYardDestroyed = !!(campaign().main?.rocketDestroyed || campaign().main?.rocketLaunchPrevented);

    const teslaGenerators = (game.obstacles || []).filter(obstacle => obstacle.type === 'tesla_generator' && obstacle.buildingId === teslaBuilding.id);
    primaryGenerator = teslaGenerators[1] || teslaGenerators[0] || null;
    if (primaryGenerator) {
      primaryGenerator.storyFacilityId = 'totenkopf';
      primaryGenerator.storyObjectiveId = 'totenkopf-tesla-generator';
      primaryGenerator.storyObjectivePrimary = true;
    }

    radioCenter = (game.obstacles || []).find(obstacle => obstacle.type === 'radio_control_center' && obstacle.buildingId === radioBuilding.id) || null;
    if (radioCenter) {
      radioCenter.storyFacilityId = 'totenkopf';
      radioCenter.storyObjectiveId = 'totenkopf-radio-centre';
    }

    const generatorId = primaryGenerator?.id || `totenkopf-tesla-${teslaBuilding.id}`;
    // Tesla-powered barriers are placed in the narrow alleys between authored buildings.
    createFence('totenkopf-powered-fence-alpha', facilities[0].x + facilities[0].w + 55, generatorId);
    createFence('totenkopf-powered-fence-bravo', teslaBuilding.x + teslaBuilding.w + 47, generatorId);

    // The rocket-command block is a dedicated launch hall, not an ordinary
    // type-4 crypt. The vertical shaft is an authored part of this facility.
    const siloWidth = 276;
    const siloCenterX = commandBuilding.x + commandBuilding.w * .565;
    const siloTopY = commandBuilding.top - COMMAND_HALL_SILO_OFFSET;
    commandBuilding.storyRocketSilo = {
      id: 'totenkopf-v2-launch-shaft', centerX: siloCenterX,
      left: siloCenterX - siloWidth * .5, width: siloWidth,
      topY: siloTopY, bottomY: ground - 18, rocketDestroyed: false
    };
    const commandFloor = commandBuilding.floorYs?.[1] ?? ground - 160;
    consoleObject = {
      id: 'totenkopf-main-rocket-control-console', type: 'rocket_control_console',
      x: commandBuilding.x + 136, y: commandFloor - 92, w: 72, h: 92,
      floorY: commandFloor, floorIndex: 1, worldY: true,
      buildingId: commandBuilding.id, storyFacilityId: 'totenkopf',
      decorative: true, keepInsideBuilding: true, dead: false,
      sabotageProgress: 0
    };
    game.obstacles.push(consoleObject);

    // The V2 is physically located inside the authored shaft. Its obstacle
    // record owns destruction/campaign state while the building renderer draws
    // the rocket as part of the launch-hall architecture.
    rocket = {
      id: 'totenkopf-v2-rocket', type: 'totenkopf_v2',
      x: siloCenterX - 42, y: siloTopY + 30,
      w: 84, h: Math.max(220, ground - siloTopY - 112), floorY: ground, worldY: true,
      buildingId: commandBuilding.id, storyFacilityId: 'totenkopf',
      decorative: true, keepInsideBuilding: true, renderedInBuilding: true,
      destroyed: false, dead: false
    };
    game.obstacles.push(rocket);

    outerExit = {
      id: 'totenkopf-outer-compound-entry', type: 'totenkopf_outer_exit',
      x: radioBuilding.x + radioBuilding.w + 92, y: ground - 166,
      w: 94, h: 166, floorY: ground, worldY: true,
      storyFacilityId: 'totenkopf', decorative: true, keepInsideBuilding: false,
      dead: false, triggered: false
    };
    game.obstacles.push(outerExit);

    const saved = campaign();
    if (saved.main?.rocketDestroyed || saved.main?.rocketLaunchPrevented) {
      rocket.destroyed = true;
      rocket.dead = true;
      rocket.destroyedAt = 'restored-from-campaign-save';
      consoleObject.dead = true;
      commandBuilding.storyRocketSilo.rocketDestroyed = true;
      emitBaseAlarm();
    }
    if (saved.optional?.teslaGeneratorDestroyed && primaryGenerator) {
      primaryGenerator.dead = true;
      teslaEventSent = true;
      disableTeslaCircuit();
    }
    if (saved.optional?.radioCentreDestroyed && radioCenter) {
      radioCenter.dead = true;
      restoreRadioDisruption();
    }
    if (saved.escape?.outerCompoundEntered) {
      outerExit.triggered = true;
      outerCompoundEntered = true;
      createOuterCompound();
    }
    if (saved.escape?.outerCompoundReached && outerExitGate) {
      outerExitGate.triggered = true;
      evacuationEventSent = true;
    }

    createSabotageSequence();

    spawned = true;
    notify('TOTENKOPF · КОМПЛЕКС ВПЕРЕДИ · НАЙДИТЕ ГЛАВНЫЙ ПУНКТ УПРАВЛЕНИЯ', 5);
    updateMissionPanel();
    return true;
  }

  function createOuterCompound() {
    if (outerExitGate || !outerExit) return false;
    // Build the north-wall approach well ahead of the exit trigger. The old
    // route began at the player's feet and spawned a full-height wall around
    // the actor in the same frame the trigger was crossed.
    const routeX = outerExit.x + outerExit.w - 24 + OUTER_COMPOUND_AHEAD_DISTANCE;
    const routeWidth = 610;
    const lowerRoute = {
      id: 'chapter1-evac-service-ditch-route', type: 'bypass_route',
      x: routeX, y: ground, w: routeWidth, h: 122, platformY: ground - 32,
      storyOuterCompound: true, storyEvacuationRoute: true,
      storyRouteLevel: 'lower', storyEvacRouteId: 'service-ditch',
      active: true, phase: .4, keepInsideBuilding: true, dead: false
    };
    const upperRoute = {
      id: 'chapter1-evac-north-wall-route', type: 'bypass_route',
      x: routeX + 8, y: ground, w: routeWidth - 16, h: 180, platformY: ground - 108,
      storyOuterCompound: true, storyEvacuationRoute: true,
      storyRouteLevel: 'upper', storyEvacRouteId: 'north-wall',
      active: true, phase: 1.7, keepInsideBuilding: true, dead: false
    };
    const wall = {
      id: 'chapter1-outer-perimeter-wall', type: 'story_outer_wall',
      x: routeX - 30, y: ground - 212, w: routeWidth + 92, h: 212,
      storyOuterCompound: true, decorative: true, keepInsideBuilding: true, dead: false
    };
    const towerA = {
      id: 'chapter1-outer-watchtower-west', type: 'story_outer_tower',
      x: routeX + 72, y: ground - 246, w: 86, h: 246,
      storyOuterCompound: true, decorative: true, keepInsideBuilding: true, dead: false
    };
    const towerB = {
      id: 'chapter1-outer-watchtower-east', type: 'story_outer_tower',
      x: routeX + routeWidth - 132, y: ground - 224, w: 86, h: 224,
      storyOuterCompound: true, decorative: true, keepInsideBuilding: true, dead: false
    };
    const barricade = {
      id: 'chapter1-outer-ditch-barricade', type: 'barrel',
      x: routeX + 326, y: ground - 64, w: 56, h: 64,
      floorY: ground, storyOuterCompound: true, decorative: false,
      hp: 8, maxHp: 8, dead: false, phase: .2
    };
    outerExitGate = {
      id: 'chapter1-outer-compound-gate', type: 'story_outer_compound_gate',
      x: routeX + routeWidth - 70, y: ground - 146, w: 48, h: 146,
      floorY: ground, storyOuterCompound: true, decorative: true,
      keepInsideBuilding: true, dead: false, triggered: false
    };
    outerCompoundObjects = [lowerRoute, upperRoute, wall, towerA, towerB, barricade, outerExitGate];
    outerCompoundRoutes = [lowerRoute, upperRoute];
    game.obstacles.push(...outerCompoundObjects);
    notify('ВНЕШНИЙ ПЕРИМЕТР · ВЫБЕРИТЕ ПУТЬ ЧЕРЕЗ СЕВЕРНУЮ СТЕНУ ИЛИ СЕРВИСНЫЙ ЖЕЛОБ', 5);
    return true;
  }

  function disableTeslaCircuit() {
    if (!primaryGenerator) return;
    for (const obstacle of game.obstacles || []) {
      if (obstacle.linkedGeneratorId !== primaryGenerator.id) continue;
      obstacle.disabledPermanently = true;
      obstacle.active = false;
    }
    if (teslaBuilding) {
      teslaBuilding.powerDisabled = true;
      teslaBuilding.powerDisabledAt = Number(game.gameClock) || 0;
      for (const fixture of teslaBuilding.interiorLayout?.decor || []) {
        if (['wall_torch', 'wall_lamp', 'ceiling_lamp', 'industrial_lamp', 'signal_lamp', 'chandelier', 'candelabra'].includes(fixture.kind)) {
          fixture.active = false;
        }
      }
    }
    // The sudden transformer/generator shutdown is a loud environmental cue.
    // Guards hear a noisy sector and investigate; this does not reveal the
    // player's exact position or instantly confirm visual contact.
    if (!primaryGenerator.powerCutNoiseSent) {
      primaryGenerator.powerCutNoiseSent = true;
      perceptionEventBus?.emit?.({ type: 'noise', source: 'environment', sourceId: primaryGenerator.id,
        kind: 'power-cut', x: primaryGenerator.x + (primaryGenerator.w || 0) * .5,
        y: (primaryGenerator.floorY ?? ground) - 36, floorY: primaryGenerator.floorY ?? ground,
        radius: 900, intensity: .96, life: 4.4, buildingId: teslaBuilding.id,
        floorIndex: 0 });
    }
  }

  function processTeslaObjective() {
    if (!primaryGenerator || !primaryGenerator.dead || teslaEventSent) return;
    // The local power circuit reacts to destruction immediately; the campaign
    // objective is committed independently and may be completed before the main console.
    disableTeslaCircuit();
    teslaEventSent = storyRuntime.debug.dispatch('tesla-generator-destroyed', {
      objectId: primaryGenerator.id, source: 'totenkopf-tesla-lab'
    });
    if (teslaEventSent) notify('ГЕНЕРАТОР TESLA УНИЧТОЖЕН · СВЯЗАННЫЕ ЭЛЕКТРОБАРЬЕРЫ ОТКЛЮЧЕНЫ', 5);
  }

  function onRadioCenterDestroyed(event) {
    if (!spawned || radioEventSent || !radioCenter || !event) return false;
    const expectedX = radioCenter.x + radioCenter.w * .5;
    if (Math.abs((Number(event.x) || 0) - expectedX) > Math.max(100, radioCenter.w)) return false;
    radioEventSent = storyRuntime.debug.dispatch('radio-centre-destroyed', {
      objectId: radioCenter.id, source: 'totenkopf-radio-bunker'
    });
    if (radioEventSent) notify('РАДИОЦЕНТР TOTENKOPF УНИЧТОЖЕН · КООРДИНАЦИЯ ПОДКРЕПЛЕНИЙ НАРУШЕНА', 5);
    return radioEventSent;
  }

  function handleInteract() {
    if (game.mode !== 'story' || !spawned || !nearConsole()) return false;
    const state = snapshot();
    if (state.phase === 'rocketControlReached') {
      if (sabotage?.begin()) {
        notify('САМОУНИЧТОЖЕНИЕ V2 · НЕ ПОКИДАЙТЕ ПУЛЬТ', 3);
        return true;
      }
      if (sabotage?.getSnapshot?.().status === 'running') {
        notify('ПРОЦЕДУРА САМОУНИЧТОЖЕНИЯ УЖЕ ИДЁТ', 1.8);
        return true;
      }
    }
    if (state.main?.rocketLaunchPrevented) notify('СИСТЕМА V2 УЖЕ УНИЧТОЖЕНА · НАЙДИТЕ ВЫХОД', 2.8);
    else notify('ПУЛЬТ ГОТОВ · ПРОВЕРЬТЕ СОСТОЯНИЕ СИСТЕМЫ', 2.2);
    return true;
  }

  function checkOuterExit() {
    const state = snapshot();
    if (!outerCompoundEntered && outerExit && !outerExit.triggered &&
        state.phase === 'evacuation' && state.main?.rocketLaunchPrevented &&
        (player().floorIndex || 0) === 0 && Math.abs(playerFloorY() - ground) <= 50) {
      const px = playerCenterX();
      if (px >= outerExit.x - 26 && px <= outerExit.x + outerExit.w + 26) {
        if (storyRuntime.debug.dispatch('outer-compound-entered', {
          physical: true, source: 'totenkopf-outer-compound-entry', distance: game.distance,
          floorIndex: player().floorIndex || 0, playerY: playerFloorY()
        })) {
          outerCompoundEntered = true;
          outerExit.triggered = true;
          createOuterCompound();
        }
      }
    }
    if (!outerCompoundEntered || evacuationEventSent || !outerExitGate || outerExitGate.triggered) return;
    const px = playerCenterX();
    const py = playerFloorY();
    const touchingGate = px >= outerExitGate.x - 28 && px <= outerExitGate.x + outerExitGate.w + 28 &&
      (player().floorIndex || 0) <= 1 && py >= ground - 132 && py <= ground + 8;
    if (!touchingGate) return;
    const routeId = player().storyEvacRouteId;
    if (!['north-wall', 'service-ditch'].includes(routeId)) return;
    if (!snapshot().escape?.routeId) {
      storyRuntime.debug.dispatch('evacuation-route-selected', {
        physical: true, routeId, source: 'outer-compound-physical-route'
      });
    }
    if (storyRuntime.debug.dispatch('base-evacuated', {
      physical: true, routeId, source: 'outer-compound-exit-gate',
      distance: game.distance, floorIndex: player().floorIndex || 0, playerY: playerFloorY()
    })) {
      evacuationEventSent = true;
      outerExitGate.triggered = true;
      notify('ВНЕШНИЙ ПЕРИМЕТР ПРОЙДЕН · ДОБЕРИТЕСЬ ДО РЕКИ', 5);
    }
  }

  function resetLocal() {
    sabotage?.reset?.();
    spawned = false;
    facilities = [];
    commandBuilding = teslaBuilding = radioBuilding = null;
    primaryGenerator = radioCenter = rocket = consoleObject = outerExit = null;
    outerExitGate = null;
    outerCompoundObjects = [];
    outerCompoundRoutes = [];
    outerCompoundEntered = false;
    sabotage = null;
    alarmSent = teslaEventSent = radioEventSent = evacuationEventSent = false;
  }

  function update(dt = 0) {
    if (game.mode !== 'story') {
      const panel = documentRef?.getElementById?.('storyMissionPanel');
      if (spawned) resetLocal();
      return;
    }
    if (game.distance < STORY_BAND_START) {
      if (spawned) resetLocal();
      const panel = documentRef?.getElementById?.('storyMissionPanel');
      return;
    }
    if (!spawned && game.distance >= STORY_BASE_START && game.distance <= STORY_BAND_END) spawnBase();
    if (!spawned) return;
    const rocketDestroyed = !!(campaign().main?.rocketDestroyed || campaign().main?.rocketLaunchPrevented);
    game.storyRocketYardDestroyed = rocketDestroyed;
    if (commandBuilding?.storyRocketSilo) commandBuilding.storyRocketSilo.rocketDestroyed = rocketDestroyed;

    // Discover the room from proximity to its authored console, not a waypoint marker.
    if (nearConsole() && snapshot().phase === 'baseEntered') {
      if (storyRuntime.debug.dispatch('rocket-control-reached', { source: 'found-main-control-room' })) {
        notify('ГЛАВНЫЙ ПУНКТ УПРАВЛЕНИЯ НАЙДЕН · E — ЗАПУСТИТЬ САМОУНИЧТОЖЕНИЕ', 5);
      }
    }
    sabotage?.update?.(Math.max(0, Number(dt) || 0));
    processTeslaObjective();
    checkOuterExit();
    updateMissionPanel();
  }

  return Object.freeze({
    update,
    handleInteract,
    onRadioCenterDestroyed,
    adoptRestoredWorld,
    reset: resetLocal,
    debugSpawn: () => { if (game.mode !== 'story') throw new Error('Totenkopf debug spawn is Story Mode only'); spawnBase(); return facilities; },
    getSnapshot: () => Object.freeze({
      spawned, facilities: Object.freeze([...facilities]),
      phase: snapshot().phase,
      rocketDestroyed: !!rocket?.destroyed,
      outerCompoundEntered, outerCompoundRoutes: Object.freeze([...outerCompoundRoutes]),
      outerCompoundReached: evacuationEventSent,
      sabotage: sabotage?.getSnapshot?.() || null
    })
  });
}

export const TOTENKOPF_BASE_LAYOUT = BASE_LAYOUT;
export const TOTENKOPF_BASE_DISTANCE_BAND = Object.freeze({ start: STORY_BASE_START, randomSuppressionStart: STORY_BAND_START, randomSuppressionEnd: STORY_BAND_END });

/** Runtime facade that also binds the shared radio event bus to the authored radio centre. */
export function createTotenkopfBaseRuntime(options = {}) {
  const system = createTotenkopfBaseSystem(options);
  const unsubscribe = options.perceptionEventBus?.subscribe?.('radio', event => {
    if (event.kind === 'radio-control-destroyed') system.onRadioCenterDestroyed(event);
  }) || (() => {});
  return Object.freeze({ ...system, dispose: unsubscribe });
}

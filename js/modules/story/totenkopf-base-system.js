import { CHAPTER_1_ROCKET_BRIEF } from './objective-tracker.js';

const STORY_BAND_START = 5850;
const STORY_BASE_START = 6000;
const STORY_BAND_END = 6550;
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
  let sabotage = null;
  let alarmSent = false;
  let teslaEventSent = false;
  let radioEventSent = false;
  let evacuationEventSent = false;
  let lastPanelText = '';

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

  function updateMissionPanel(state = snapshot(), sabotageState = sabotage?.getSnapshot?.()) {
    const panel = documentRef?.getElementById?.('storyMissionPanel');
    const text = documentRef?.getElementById?.('storyMissionText');
    const progressWrap = documentRef?.getElementById?.('storySabotageMeter');
    const progressFill = documentRef?.getElementById?.('storySabotageFill');
    if (!panel) return;
    const active = game.mode === 'story' && spawned;
    panel.hidden = !active;
    if (!active) return;

    let title = 'ПРОНИКНУТЬ НА РАКЕТНУЮ БАЗУ TOTENKOPF';
    if (state.phase === 'baseEntered') title = 'НАЙТИ ГЛАВНЫЙ ПУНКТ УПРАВЛЕНИЯ';
    else if (state.phase === 'rocketControlReached') title = sabotageState?.status === 'running'
      ? 'САМОУНИЧТОЖЕНИЕ V2 · НЕ ПОКИДАЙТЕ ПОСТ'
      : 'ОСТАНОВИТЬ ЗАПУСК V2 · НАЖМИТЕ E У ПУЛЬТА';
    else if (state.phase === 'selfDestructArmed' || state.phase === 'rocketDestroyed' || state.phase === 'evacuation') {
      title = 'НАЙТИ ВЫХОД И ДОБРАТЬСЯ ДО ВНЕШНЕГО ПЕРИМЕТРА';
    }
    else if (state.escape?.outerCompoundReached) title = 'ВНЕШНИЙ ПЕРИМЕТР ДОСТИГНУТ';
    if (text && title !== lastPanelText) { text.textContent = title; lastPanelText = title; }
    if (progressWrap) progressWrap.hidden = sabotageState?.status !== 'running';
    if (progressFill) progressFill.style.width = `${Math.round(clamp01(sabotageState?.progress) * 100)}%`;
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

  function spawnBase() {
    if (spawned) return false;
    facilities = BASE_LAYOUT.map(layout => {
      const building = spawnBuilding(layout.type, layout.offset);
      if (!building) throw new Error(`Failed to place Totenkopf facility: ${layout.role}`);
      return tagFacility(building, layout.role, layout.label);
    });
    [commandBuilding, teslaBuilding, radioBuilding] = [facilities[1], facilities[2], facilities[3]];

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

    const commandFloor = commandBuilding.floorYs?.[1] ?? ground - 160;
    consoleObject = {
      id: 'totenkopf-main-rocket-control-console', type: 'rocket_control_console',
      x: commandBuilding.x + 356, y: commandFloor - 92, w: 72, h: 92,
      floorY: commandFloor, floorIndex: 1, worldY: true,
      buildingId: commandBuilding.id, storyFacilityId: 'totenkopf',
      decorative: true, keepInsideBuilding: true, dead: false,
      sabotageProgress: 0
    };
    game.obstacles.push(consoleObject);

    // V2 prop sits in the service yard immediately behind the command building.
    rocket = {
      id: 'totenkopf-v2-rocket', type: 'totenkopf_v2',
      x: commandBuilding.x + commandBuilding.w + 72, y: ground - 246,
      w: 76, h: 246, floorY: ground, worldY: true,
      storyFacilityId: 'totenkopf', decorative: true, keepInsideBuilding: false,
      destroyed: false, dead: false
    };
    game.obstacles.push(rocket);

    outerExit = {
      id: 'totenkopf-outer-compound-exit', type: 'totenkopf_outer_exit',
      x: radioBuilding.x + radioBuilding.w + 92, y: ground - 166,
      w: 94, h: 166, floorY: ground, worldY: true,
      storyFacilityId: 'totenkopf', decorative: true, keepInsideBuilding: false,
      dead: false, triggered: false
    };
    game.obstacles.push(outerExit);

    const saved = campaign();
    if (saved.main?.rocketDestroyed || saved.main?.rocketLaunchPrevented) {
      rocket.destroyed = true;
      rocket.destroyedAt = 'restored-from-campaign-save';
      consoleObject.dead = true;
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
    if (saved.escape?.outerCompoundReached) {
      outerExit.triggered = true;
      evacuationEventSent = true;
    }

    sabotage = storyRuntime.debug.createRocketSabotageSequence({
      durationSeconds: 4.5,
      canInteract: nearConsole,
      isInterrupted: () => (Number(player().damagePulse) || 0) > 0,
      onProgress: progress => {
        if (consoleObject) consoleObject.sabotageProgress = clamp01(progress);
      },
      onInterrupted: () => {
        if (consoleObject) consoleObject.sabotageProgress = 0;
        notify('САМОУНИЧТОЖЕНИЕ ПРЕРВАНО · ПОВТОРИТЕ ПОПЫТКУ', 2.5);
      },
      onCompleted: () => {
        if (rocket) rocket.destroyed = true;
        if (consoleObject) { consoleObject.dead = true; consoleObject.sabotageProgress = 1; }
        const blastX = rocket ? rocket.x + rocket.w * .5 : commandBuilding.x + commandBuilding.w + 95;
        const blastY = ground - 116;
        game.visualFx.push({ kind: 'blast', x: blastX, y: blastY, life: .9, max: .9, radius: 172 });
        addParticles(blastX, blastY, '#f2d59b', 34);
        addParticles(blastX, blastY - 38, '#59636a', 24);
        addParticles(blastX, blastY - 58, '#e58a48', 18);
        game.shake = Math.max(game.shake || 0, 9);
        game.flash = Math.max(game.flash || 0, .12);
        playExplosion();
        tone(58, .38, 'sawtooth', .075);
        emitBaseAlarm();
        notify('V2 УНИЧТОЖЕНА · НА БАЗЕ ОБЪЯВЛЕНА ПОЛНАЯ БОЕВАЯ ТРЕВОГА', 6);
      }
    });

    spawned = true;
    lastPanelText = '';
    notify('TOTENKOPF · КОМПЛЕКС ВПЕРЕДИ · НАЙДИТЕ ГЛАВНЫЙ ПУНКТ УПРАВЛЕНИЯ', 5);
    updateMissionPanel();
    return true;
  }

  function disableTeslaCircuit() {
    if (!primaryGenerator) return;
    for (const obstacle of game.obstacles || []) {
      if (obstacle.linkedGeneratorId !== primaryGenerator.id) continue;
      obstacle.disabledPermanently = true;
      obstacle.active = false;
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
    if (!outerExit || outerExit.triggered || evacuationEventSent) return;
    const state = snapshot();
    if (state.phase !== 'evacuation' || !state.main?.rocketLaunchPrevented) return;
    if ((player().floorIndex || 0) !== 0 || Math.abs(playerFloorY() - ground) > 50) return;
    const px = playerCenterX();
    if (px < outerExit.x - 26 || px > outerExit.x + outerExit.w + 26) return;
    if (storyRuntime.debug.dispatch('base-evacuated', { source: 'totenkopf-outer-compound-exit' })) {
      evacuationEventSent = true;
      outerExit.triggered = true;
      notify('ВНЕШНИЙ ПЕРИМЕТР ДОСТИГНУТ · ЦЕЛЬ ВЫПОЛНЕНА', 5);
    }
  }

  function resetLocal() {
    sabotage?.reset?.();
    spawned = false;
    facilities = [];
    commandBuilding = teslaBuilding = radioBuilding = null;
    primaryGenerator = radioCenter = rocket = consoleObject = outerExit = null;
    sabotage = null;
    alarmSent = teslaEventSent = radioEventSent = evacuationEventSent = false;
    lastPanelText = '';
  }

  function update(dt = 0) {
    if (game.mode !== 'story') {
      const panel = documentRef?.getElementById?.('storyMissionPanel');
      if (panel) panel.hidden = true;
      if (spawned) resetLocal();
      return;
    }
    if (game.distance < STORY_BAND_START) {
      if (spawned) resetLocal();
      const panel = documentRef?.getElementById?.('storyMissionPanel');
      if (panel) panel.hidden = true;
      return;
    }
    if (!spawned && game.distance >= STORY_BASE_START) spawnBase();
    if (!spawned) return;

    // Discover the room from proximity to its authored console, not a waypoint marker.
    if (nearConsole() && snapshot().phase === 'baseEntered') {
      if (storyRuntime.debug.dispatch('rocket-control-reached', { source: 'found-main-control-room' })) {
        notify('ГЛАВНЫЙ ПУНКТ УПРАВЛЕНИЯ НАЙДЕН · E — ЗАПУСТИТЬ САМОУНИЧТОЖЕНИЕ', 5);
      }
    }
    sabotage?.update?.(Math.max(0, Number(dt) || 0));
    processTeslaObjective();
    checkOuterExit();
    updateMissionPanel(snapshot(), sabotage?.getSnapshot?.());
  }

  return Object.freeze({
    update,
    handleInteract,
    onRadioCenterDestroyed,
    reset: resetLocal,
    getSnapshot: () => Object.freeze({
      spawned, facilities: Object.freeze([...facilities]),
      phase: snapshot().phase,
      rocketDestroyed: !!rocket?.destroyed,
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

import { createCinematicDirector } from './cinematic-director.js';

const SCENE_STEPS = Object.freeze([
  Object.freeze({ state: 'approach', duration: 2.4, focus: 'both', zoom: 1.02, audioCue: 'wind-bed', mix: .78, lines: [
    Object.freeze({ speaker: '', text: 'Шум погони остаётся далеко позади. Во дворе лесопилки слышен только ветер.' })
  ] }),
  Object.freeze({ state: 'cameraFocusBJ', duration: 2.1, focus: 'player', zoom: 1.14, audioCue: 'camera-focus', mix: .76, lines: [] }),
  Object.freeze({ state: 'kesslerReveal', duration: 6.2, focus: 'kessler', zoom: 1.12, animation: 'alert', audioCue: 'kessler-reveal', mix: .72, lines: [
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Стойте. Не подходите ближе. Кто вас направил?' })
  ] }),
  Object.freeze({ state: 'identityCheck', duration: 10.4, focus: 'both', zoom: 1.08, animation: 'talking', audioCue: 'dialogue-room', mix: .74, lines: [
    Object.freeze({ speaker: 'Б.Дж. Бласковиц', text: 'Ричард Уэсли. Он поручил мне найти вас у лесопилки.' }),
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Ричард… Значит, вы и есть тот, кого он отправил.' })
  ] }),
  Object.freeze({ state: 'wesleyReference', duration: 10.2, focus: 'both', zoom: 1.06, animation: 'talking', audioCue: 'paper-reveal', mix: .72, lines: [
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Он умел видеть дальше остальных. И редко просил о помощи без причины.' }),
    Object.freeze({ speaker: 'Б.Дж. Бласковиц', text: 'Он не успел рассказать всего. Но оставил мне это.' }),
    Object.freeze({ speaker: 'Б.Дж. Бласковиц', text: 'И ещё я нашёл странный Тулийский медальон. Он пуст — без кристаллов. Вы знаете, что это?', requiresMedallion: true }),
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Тулийский?.. Покажите. Не трогайте его больше голыми руками. Я никогда не видел такого.', requiresMedallion: true })
  ] }),
  Object.freeze({ state: 'folderHandoff', duration: 10.8, focus: 'both', zoom: 1.1, animation: 'gesturing', audioCue: 'folder-handoff', mix: .74, lines: [
    Object.freeze({ speaker: 'Б.Дж. Бласковиц', text: 'Здесь собранные сведения о ракетной базе.' }),
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Дайте взглянуть. Такие документы нельзя оставлять на виду.' })
  ] }),
  Object.freeze({ state: 'missionContext', duration: 6.6, focus: 'kessler', zoom: 1.07, animation: 'talking', audioCue: 'sawmill-machinery', mix: .7, lines: [
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Сначала разберём бумаги. Затем решим, кому и как их передать. Здесь слишком открыто.' })
  ] }),
  Object.freeze({ state: 'shelterInvitation', duration: 7.0, focus: 'both', zoom: 1.0, animation: 'gesturing', audioCue: 'sawmill-winddown', mix: .76, lines: [
    Object.freeze({ speaker: 'Людвиг Кесслер', text: 'Пойдёмте внутрь. Там безопаснее. Ричард заслужил, чтобы его поручение было выполнено.' })
  ] }),
  Object.freeze({ state: 'sceneComplete', duration: 1.8, focus: 'both', zoom: .98, animation: 'idle', audioCue: 'scene-resolve', mix: .84, lines: [] })
]);

const REQUIRED_OBJECTIVES = Object.freeze([
  'locate-main-control-room', 'stop-v2-launch', 'reach-outer-compound',
  'cross-river', 'reach-sawmill', 'kessler-encounter-available'
]);
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const lerp = (a, b, t) => a + (b - a) * t;

/** Deterministic in-world finale; camera/input/audio remain shared runtime services. */
export function createKesslerFinalSceneSystem({
  game, storyRuntime, getKessler = () => null, getPlayerBox = () => null,
  isPositionSafe = () => true, hasLineOfSight = () => true,
  setInputLock = () => {}, setSceneMix = () => {}, playCinematicCue = () => {}, pauseGame = () => {},
  onChapterResults = () => {}, onNotice = () => {}, documentRef = globalThis.document,
  width = 1280, ground = 590
} = {}) {
  if (!game || !storyRuntime?.getCampaignSave || !storyRuntime?.debug?.dispatch) {
    throw new TypeError('KesslerFinalScene requires shared game and story runtime');
  }
  let active = false;
  let disposed = false;
  let stepIndex = 0;
  let stepElapsed = 0;
  let lineIndex = 0;
  let lineElapsed = 0;
  let visibleCharacters = 0;
  let overlay = null;
  let subtitleNode = null;
  let speakerNode = null;
  let skipButton = null;
  let continueButton = null;
  let currentError = null;
  let inputLocked = false;
  let timelinePersistTimer = .75;

  const campaign = () => storyRuntime.getCampaignSave() || {};
  const step = () => SCENE_STEPS[stepIndex] || SCENE_STEPS[SCENE_STEPS.length - 1];
  const linesForStep = () => step().lines.filter(item => !item.requiresMedallion || game.player?.hasThulianMedallion === true);
  const line = () => linesForStep()[lineIndex] || null;
  const actor = () => getKessler();
  const player = () => game.player || {};
  const cinematicDirector = createCinematicDirector({ game, width,
    getActors: () => ({ player: player(), kessler: actor() }),
    setSceneMix, playAudioCue: (cue, context) => playCinematicCue(cue, context) });
  const playerBox = () => getPlayerBox() || {
    x: Number(player().x) || 0, y: (Number(player().y) || ground) - 70,
    w: Number(player().w) || 42, h: Number(player().h) || 70
  };
  const actorBox = npc => ({ x: npc.x, y: npc.floorAnchorY - (npc.h || 140), w: npc.w || 62, h: npc.h || 140 });

  function createOverlay() {
    if (!documentRef?.createElement || overlay) return overlay;
    overlay = documentRef.createElement('section');
    overlay.className = 'kesslerSceneUI';
    overlay.id = 'kesslerSceneUI';
    overlay.setAttribute?.('aria-live', 'polite');
    overlay.setAttribute?.('aria-label', 'Сцена встречи с Людвигом Кесслером');
    const upper = documentRef.createElement('div'); upper.className = 'kesslerSceneTopline';
    const chapter = documentRef.createElement('span'); chapter.textContent = 'ЛЕСОПИЛКА · ВСТРЕЧА';
    const sceneState = documentRef.createElement('span'); sceneState.className = 'kesslerSceneState';
    sceneState.textContent = 'КОНТАКТ';
    upper.append(chapter, sceneState);
    const progressTrack = documentRef.createElement('div'); progressTrack.className = 'kesslerSceneProgress';
    const progressFill = documentRef.createElement('i'); progressFill.className = 'kesslerSceneProgressFill';
    progressTrack.append(progressFill);
    const dialogue = documentRef.createElement('div'); dialogue.className = 'kesslerSceneDialogue';
    const actorStrip = documentRef.createElement('div'); actorStrip.className = 'kesslerSceneActors';
    const bjTag = documentRef.createElement('span'); bjTag.className = 'kesslerActorTag'; bjTag.textContent = 'Б.ДЖ. БЛАСКОВИЦ';
    const kesslerTag = documentRef.createElement('span'); kesslerTag.className = 'kesslerActorTag is-kessler'; kesslerTag.textContent = 'ЛЮДВИГ КЕССЛЕР';
    actorStrip.append(bjTag, kesslerTag);
    speakerNode = documentRef.createElement('strong'); speakerNode.className = 'kesslerSceneSpeaker';
    subtitleNode = documentRef.createElement('p'); subtitleNode.className = 'kesslerSceneSubtitle';
    const actionCaption = documentRef.createElement('div'); actionCaption.className = 'kesslerSceneAction';
    actionCaption.textContent = 'ПЕРЕДАЧА ДОКУМЕНТОВ · ЛЕСОПИЛКА';
    dialogue.append(actorStrip, speakerNode, subtitleNode, actionCaption);
    const controls = documentRef.createElement('div'); controls.className = 'kesslerSceneControls';
    const hint = documentRef.createElement('span'); hint.className = 'kesslerSceneHint';
    hint.textContent = 'ENTER — ПОКАЗАТЬ / ДАЛЕЕ · ESC — ПРОПУСТИТЬ';
    continueButton = documentRef.createElement('button'); continueButton.type = 'button'; continueButton.className = 'kesslerSceneContinue';
    continueButton.textContent = 'ДАЛЕЕ';
    continueButton.addEventListener?.('click', () => advanceDialogue());
    skipButton = documentRef.createElement('button'); skipButton.type = 'button'; skipButton.className = 'kesslerSceneSkip';
    skipButton.textContent = 'ПРОПУСТИТЬ';
    skipButton.addEventListener?.('click', () => skip());
    controls.append(hint, continueButton, skipButton);
    overlay.append(upper, progressTrack, dialogue, controls);
    documentRef.body?.appendChild?.(overlay);
    overlay._progressFill = progressFill;
    overlay._stateLabel = sceneState;
    overlay._actionCaption = actionCaption;
    return overlay;
  }

  function currentLineDuration() {
    const text = line()?.text || '';
    return Math.max(7, text.length / 16 + 3);
  }

  function showLine() {
    createOverlay();
    const current = line();
    const text = current?.text || '';
    visibleCharacters = Math.min(text.length, Math.max(0, Math.floor(lineElapsed * 16)));
    if (speakerNode) speakerNode.textContent = current?.speaker || (step().state === 'approach' ? 'ЗА КАДРОМ' : '');
    if (subtitleNode) subtitleNode.textContent = text.slice(0, visibleCharacters);
    if (overlay) {
      overlay.dataset.state = step().state;
      if (overlay._stateLabel) overlay._stateLabel.textContent = String(step().state).replace(/[A-Z]/g, c => ` ${c}`).toUpperCase();
      if (overlay._progressFill) overlay._progressFill.style.width = `${((stepIndex + (lineIndex + 1) / Math.max(1, linesForStep().length)) / SCENE_STEPS.length) * 100}%`;
      if (overlay._actionCaption) {
        const captions = { approach: 'ПОГОНЯ ОСТАЁТСЯ ПОЗАДИ', cameraFocusBJ: 'БЛАСКОВИЦ ПРИБЛИЖАЕТСЯ К КОНТАКТУ',
          kesslerReveal: 'КЕССЛЕР ПРОВЕРЯЕТ ЛИЧНОСТЬ', identityCheck: 'ПРОВЕРКА ПАРОЛЯ И ПОРУЧЕНИЯ',
          wesleyReference: 'ПАМЯТЬ О РИЧАРДЕ УЭСЛИ', folderHandoff: 'ПЕРЕДАЧА ДОСЬЕ',
          missionContext: 'ОЦЕНКА ДОКУМЕНТОВ', shelterInvitation: 'ПРИГЛАШЕНИЕ В УКРЫТИЕ',
          sceneComplete: 'ВСТРЕЧА СОСТОЯЛАСЬ' };
        overlay._actionCaption.textContent = captions[step().state] || 'ВСТРЕЧА';
      }
    }
    if (continueButton) continueButton.textContent = visibleCharacters < text.length ? 'ПОКАЗАТЬ' : 'ДАЛЕЕ';
  }

  function advanceDialogue() {
    if (!active) return false;
    const current = line();
    if (!current) { moveNext(); applyStagePresentation(); return true; }
    if (visibleCharacters < current.text.length) {
      lineElapsed = Math.max(lineElapsed, current.text.length / 16);
      visibleCharacters = current.text.length;
      showLine();
      return true;
    }
    moveNext();
    applyStagePresentation();
    return true;
  }

  function onSceneKeyDown(event) {
    if (!active) return;
    if (event.code === 'Escape') {
      event.preventDefault?.(); event.stopPropagation?.(); event.stopImmediatePropagation?.();
      skip(); return;
    }
    if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space') {
      event.preventDefault?.(); event.stopPropagation?.(); event.stopImmediatePropagation?.();
      if (!event.repeat) advanceDialogue();
    }
  }

  function showOverlay(visible) {
    createOverlay();
    overlay?.classList?.toggle('is-active', visible);
    if (visible) documentRef?.addEventListener?.('keydown', onSceneKeyDown, true);
    else documentRef?.removeEventListener?.('keydown', onSceneKeyDown, true);
    if (documentRef?.body?.classList) documentRef.body.classList.toggle('kesslerSceneActive', visible);
  }

  function snapshot() {
    return Object.freeze({ active, state: step().state, lineIndex, stepIndex, elapsed: stepElapsed, lineElapsed, visibleCharacters,
      cinematic: cinematicDirector.snapshot(), chapterComplete: !!campaign().ending?.chapterComplete, error: currentError?.message || null });
  }

  function prerequisites() {
    const save = campaign();
    const requiredDone = REQUIRED_OBJECTIVES.every(id => save.completedObjectives?.includes(id));
    return game.mode === 'story' && save.phase === 'sawmillApproach' && save.escape?.riverCrossed === true &&
      save.sawmill?.approachReached === true && save.sawmill?.kesslerSpawned === true &&
      save.sawmill?.kesslerEncounterAvailable === true && save.sawmill?.kesslerSceneReady === true &&
      !save.ending?.kesslerScenePlayed && !save.ending?.chapterComplete && requiredDone;
  }

  function positionActors(npc) {
    const bj = player();
    const playerFloor = Math.max(0, Number(bj.floorIndex) || 0);
    const originalNpcFloor = Math.max(0, Number(npc.floorIndex) || 0);
    if (playerFloor !== originalNpcFloor && !npc.storySawmill) return false;
    const playerFloorY = Number(bj.y) || ground;
    const tolerance = 48;
    if (Math.abs(playerFloorY - (Number(npc.floorAnchorY) || ground)) > tolerance && !npc.storySawmill) return false;

    const floorY = Number(npc.floorAnchorY) || ground;
    const playerWidth = Number(bj.w) || 42;
    const npcWidth = Number(npc.w) || 62;
    const playerHeight = Number(bj.h) || 86;
    const npcHeight = Number(npc.h) || 140;
    // Prefer already valid near-camera actors. If the saved world placement is
    // far outside the viewport, use fixed cinematic floor anchors but commit
    // only after both collision volumes and their line of sight are validated.
    const npcXs = [Number(npc.x), Number(npc.safeSceneAnchor?.x), width * .62, width * .68]
      .filter((value, index, list) => Number.isFinite(value) && list.findIndex(other => Math.abs(other - value) < 1) === index);
    const playerXsForNpc = npcX => [Number(bj.x), npcX - playerWidth - 64, width * .32, width * .38]
      .filter((value, index, list) => Number.isFinite(value) && value >= 12 && value + playerWidth <= width - 12 && list.findIndex(other => Math.abs(other - value) < 1) === index);
    for (const npcX of npcXs) {
      if (npcX < 12 || npcX + npcWidth > width - 12) continue;
      const npcCandidate = { ...npc, x: npcX, y: floorY - npcHeight, floorAnchorY: floorY, floorY, floorIndex: playerFloor };
      const nBox = actorBox(npcCandidate);
      if (!isPositionSafe(nBox, npcCandidate)) continue;
      for (const playerX of playerXsForNpc(npcX)) {
        const pBox = { ...playerBox(), x: playerX, y: floorY - playerHeight, w: playerWidth, h: playerHeight };
        if (pBox.x + pBox.w > nBox.x - 18 || pBox.x < nBox.x - 360) continue;
        if (!isPositionSafe(pBox, bj)) continue;
        const pCenter = pBox.x + pBox.w * .5;
        const nCenter = nBox.x + nBox.w * .5;
        if (Math.abs(pCenter - nCenter) > 250 || !hasLineOfSight(pCenter, floorY - 44, nCenter, floorY - 44, floorY)) continue;
        npc.x = npcX; npc.y = floorY - npcHeight; npc.floorAnchorY = floorY; npc.floorY = floorY; npc.floorIndex = playerFloor;
        bj.x = playerX; bj.y = floorY; bj.vy = 0; bj.onGround = true; bj.floorIndex = playerFloor;
        bj.facing = 1; bj.aimAngle = 0; bj.aiming = false; bj.crouch = false; bj.cinematicSpotlight = true;
        return true;
      }
    }
    return false;
  }

  function setCameraFocus(dt = 1 / 60) {
    const current = step();
    const currentLine = line();
    const cue = currentLine?.audioCue || current.audioCue || null;
    const cueKey = currentLine?.audioCue ? `${current.state}:line:${lineIndex}` : `${current.state}:stage`;
    let kesslerAnimation = current.animation || 'idle';
    if (currentLine?.speaker === 'Людвиг Кесслер') kesslerAnimation = 'talking';
    else if (current.state === 'cameraFocusBJ') kesslerAnimation = 'turning';
    else if (current.state === 'folderHandoff') kesslerAnimation = 'gesturing';
    else if (current.state === 'kesslerReveal') kesslerAnimation = stepElapsed < 1.4 ? 'alert' : 'talking';
    cinematicDirector.applyShot({ focus: current.focus, zoom: current.zoom,
      actorAnimations: { kessler: kesslerAnimation }, animation: kesslerAnimation,
      mix: current.state === 'approach'
        ? lerp(.84, .48, clamp01(stepElapsed / current.duration)) : (current.mix ?? .74),
      cue, cueKey, dt });
  }

  function applyStagePresentation(cameraDelta = 1 / 60) {
    const current = step();
    const npc = actor();
    if (npc) {
      const bjCenter = (player().x || 0) + (player().w || 42) * .5;
      npc.facing = bjCenter < npc.x + npc.w * .5 ? -1 : 1;
      npc.cinematicSpotlight = true;
    }
    if (player()) player().cinematicSpotlight = true;
    if (overlay?._actionCaption) {
      const captions = { approach: 'БЛАСКОВИЦ ПРИБЛИЖАЕТСЯ К ЛЮДВИГУ КЕССЛЕРУ', cameraFocusBJ: 'ПЕРЕД КОНТАКТОМ · ПРОВЕРКА ОКРУЖЕНИЯ', kesslerReveal: 'КЕССЛЕР ПРОВЕРЯЕТ ЛИЧНОСТЬ ПРИШЕДШЕГО', identityCheck: 'ПОДТВЕРЖДЕНИЕ · ИМЯ РИЧАРДА УЭСЛИ', wesleyReference: 'ВСПОМИНАЯ РИЧАРДА УЭСЛИ', folderHandoff: 'БЛАСКОВИЦ ПЕРЕДАЁТ ПАПКУ ДОКУМЕНТОВ', missionContext: 'КЕССЛЕР ИЗУЧАЕТ СВЕДЕНИЯ О TOTENKOPF', shelterInvitation: 'ПРИГЛАШЕНИЕ В УКРЫТИЕ ЛЕСОПИЛКИ', sceneComplete: 'КОНТАКТ УСТАНОВЛЕН' };
      overlay._actionCaption.textContent = captions[current.state] || 'ВСТРЕЧА · ЛЕСОПИЛКА';
    }
    if (current.state === 'folderHandoff') {
      const bjCenter = (player().x || 0) + (player().w || 42) * .5;
      const npcCenter = (npc?.x || bjCenter + 100) + (npc?.w || 62) * .5;
      const progress = clamp01(stepElapsed / current.duration);
      game.cinematicFolder = { active: true, x: lerp(bjCenter + 12, npcCenter - 14, progress), y: ground - 78, progress };
    } else if (game.cinematicFolder) game.cinematicFolder.active = false;
    setCameraFocus(cameraDelta);
    showLine();
  }

  function persistStep({ fastForward = false } = {}) {
    const accepted = storyRuntime.debug.dispatch('kessler-scene-state-changed', {
      state: step().state, lineIndex, sequenceIndex: stepIndex, elapsed: stepElapsed, lineElapsed, fastForward
    });
    if (!accepted) throw new Error(`Не удалось сохранить состояние сцены: ${step().state}`);
    applyStagePresentation();
  }

  function persistTimeline() {
    const accepted = storyRuntime.debug.dispatch('kessler-scene-state-changed', {
      state: step().state, lineIndex, sequenceIndex: stepIndex,
      elapsed: stepElapsed, lineElapsed, timeline: true
    });
    if (!accepted) throw new Error(`Не удалось сохранить таймлайн сцены: ${step().state}`);
  }

  function setCinematicInputLock(locked) {
    if (locked) {
      if (inputLocked) return;
      inputLocked = true; // Mark first so a throwing adapter still gets an unlock attempt.
      setInputLock(true);
      return;
    }
    if (!inputLocked) return;
    inputLocked = false;
    setInputLock(false);
  }

  function releaseRuntime({ restoreMix = true } = {}) {
    active = false;
    game.storyCinematicActive = false;
    try { cinematicDirector.end({ restoreMix }); } catch {
      if (game.cinematicCamera) { game.cinematicCamera.active = false; game.cinematicCamera.offsetX = 0; game.cinematicCamera.zoom = 1; }
      if (restoreMix) { try { setSceneMix(1); } catch { /* Audio recovery is best-effort. */ } }
    }
    if (game.cinematicFolder) game.cinematicFolder.active = false;
    const npc = actor();
    if (npc) { npc.animationState = 'idle'; npc.lookAtPlayer = false; npc.cinematicSpotlight = false; }
    if (player()) { player().cinematicUnarmed = false; player().cinematicSpotlight = false; }
    showOverlay(false);
    // Unlock and restore audio independently: one failing adapter must never leave
    // the player permanently frozen after an error path.
    try { setCinematicInputLock(false); } catch { inputLocked = false; /* best-effort unlock */ }
    // CinematicDirector restores the audio mix together with the camera.
  }

  function complete() {
    let committed = false;
    try {
      if (step().state !== 'sceneComplete') {
        stepIndex = SCENE_STEPS.length - 1; stepElapsed = 0; lineIndex = 0; lineElapsed = 0;
        persistStep();
      }
      committed = storyRuntime.debug.dispatch('kessler-scene-completed', { state: 'sceneComplete', sequenceComplete: true });
      if (!committed) throw new Error('Финал не прошёл проверку CampaignSave');
      releaseRuntime({ restoreMix: true });
      try { pauseGame(); } catch { /* completion remains committed if lifecycle UI fails */ }
      try { onChapterResults(storyRuntime.debug.getSnapshot()); }
      catch { onNotice('ГЛАВА ЗАВЕРШЕНА · ИТОГОВЫЙ ЭКРАН НЕ УДАЛОСЬ ОТКРЫТЬ', 4.2); }
      return true;
    } catch (error) {
      currentError = error;
      if (!campaign().ending?.chapterComplete) {
        try { storyRuntime.debug.dispatch('kessler-scene-aborted', { reason: 'scene-error', message: String(error?.message || error) }); } catch { /* release is still mandatory */ }
      }
      releaseRuntime({ restoreMix: true });
      onNotice(campaign().ending?.chapterComplete
        ? 'ГЛАВА ЗАВЕРШЕНА · УПРАВЛЕНИЕ ВОССТАНОВЛЕНО'
        : 'СЦЕНА ПРЕРВАНА · УПРАВЛЕНИЕ ВОССТАНОВЛЕНО. ПОВТОРИТЕ ВЗАИМОДЕЙСТВИЕ.', 4.2);
      return !!campaign().ending?.chapterComplete;
    } finally {
      if (!active && inputLocked) {
        try { setCinematicInputLock(false); } catch { inputLocked = false; /* safety unlock */ }
      }
    }
  }

  function start() {
    if (disposed || active || !prerequisites()) return false;
    const npc = actor();
    if (!npc || npc.dead || npc.storyNpcId !== 'ludwig-kessler') return false;
    if (!positionActors(npc)) {
      onNotice('НЕЛЬЗЯ НАЧАТЬ ВСТРЕЧУ · ПРОВЕРЬТЕ ПОЛ И СВОБОДНЫЙ ПРОХОД', 3.5);
      return false;
    }
    const accepted = storyRuntime.debug.dispatch('kessler-scene-started', {
      physical: true, mode: game.mode, actorId: 'ludwig-kessler',
      playerSafe: true, npcSafe: true, floorIndex: Number(player().floorIndex) || 0
    });
    if (!accepted) return false;
    active = true;
    game.storyCinematicActive = true;
    if (player()) { player().cinematicUnarmed = true; player().cinematicSpotlight = true; }
    currentError = null;
    stepIndex = 0; stepElapsed = 0; lineIndex = 0; lineElapsed = 0;
    game.cinematicFolder = { active: false, x: 0, y: ground - 78, progress: 0 };
    try {
      cinematicDirector.begin({ initialZoom: 1, initialOffsetX: 0, initialMix: .84 });
      setCinematicInputLock(true);
      showOverlay(true);
      applyStagePresentation();
      onNotice('', 0);
      return true;
    } catch (error) {
      currentError = error;
      try { storyRuntime.debug.dispatch('kessler-scene-aborted', { reason: 'scene-start-error' }); } catch { /* unlock below */ }
      releaseRuntime({ restoreMix: true });
      return false;
    }
  }

  function moveNext() {
    const current = step();
    if (lineIndex + 1 < current.lines.length) {
      lineIndex += 1; lineElapsed = 0; visibleCharacters = 0; timelinePersistTimer = 1.0; persistStep(); return;
    }
    if (stepIndex + 1 >= SCENE_STEPS.length) { complete(); return; }
    stepIndex += 1; stepElapsed = 0; lineIndex = 0; lineElapsed = 0; visibleCharacters = 0; timelinePersistTimer = 1.0;
    persistStep();
  }

  function update(dt = 0) {
    if (!active || disposed || !Number.isFinite(dt) || dt <= 0) return false;
    const delta = Math.min(.1, Math.max(0, dt));
    game.gameClock = (Number(game.gameClock) || 0) + delta;
    stepElapsed += delta; lineElapsed += delta;
    timelinePersistTimer -= delta;
    if (timelinePersistTimer <= 0) {
      try { persistTimeline(); } catch (error) { currentError = error; }
      timelinePersistTimer = 1.0;
    }
    const current = step();
    if (current.state === 'folderHandoff' && game.cinematicFolder) {
      const progress = clamp01(stepElapsed / current.duration);
      game.cinematicFolder.progress = progress;
      const bjCenter = (player().x || 0) + (player().w || 42) * .5;
      const npc = actor();
      const npcCenter = (npc?.x || bjCenter + 100) + (npc?.w || 62) * .5;
      game.cinematicFolder.x = lerp(bjCenter + 12, npcCenter - 14, progress);
    }
    const currentLine = line();
    if (currentLine) {
      visibleCharacters = Math.min(currentLine.text.length, Math.floor(lineElapsed * 16));
      const lineDone = visibleCharacters >= currentLine.text.length;
      if (lineDone && lineElapsed >= currentLineDuration()) moveNext();
    } else if (stepElapsed >= current.duration) moveNext();
    if (active) applyStagePresentation(delta);
    return true;
  }

  function skip() {
    if (!active) return false;
    try {
      stepIndex = SCENE_STEPS.length - 1; stepElapsed = 0; lineIndex = 0; lineElapsed = 0;
      persistStep({ fastForward: true });
      return complete();
    } catch (error) {
      currentError = error;
      try { storyRuntime.debug.dispatch('kessler-scene-aborted', { reason: 'skip-error' }); } catch { /* unlock below */ }
      releaseRuntime({ restoreMix: true });
      onNotice('НЕ УДАЛОСЬ ЗАВЕРШИТЬ СЦЕНУ · УПРАВЛЕНИЕ ВОССТАНОВЛЕНО', 4.2);
      return false;
    }
  }

  // Restore an unfinished cutscene from its saved beat, line and typewriter
  // time. Actor/camera state is reconstructed from the authored timeline.
  function resume() {
    if (disposed || active) return false;
    const savedEnding = campaign().ending || {};
    if (!savedEnding.sceneInProgress || savedEnding.chapterComplete || savedEnding.kesslerScenePlayed) return false;
    const npc = actor();
    if (!npc || npc.dead || npc.storyNpcId !== 'ludwig-kessler') return false;
    const restoredStep = SCENE_STEPS.findIndex(item => item.state === savedEnding.sceneState);
    if (restoredStep < 0) return false;
    // Preserve restored positions when they are already safe; only re-place the
    // participants through the existing collision-aware search when required.
    const pBox = playerBox();
    const nBox = actorBox(npc);
    const alreadySafe = isPositionSafe(pBox, player()) && isPositionSafe(nBox, npc) &&
      hasLineOfSight(pBox.x + pBox.w*.5, pBox.y + pBox.h*.5, nBox.x + nBox.w*.5, nBox.y + nBox.h*.5, npc.floorY || ground);
    if (!alreadySafe && !positionActors(npc)) return false;
    active = true;
    currentError = null;
    stepIndex = restoredStep;
    lineIndex = Math.max(0, Math.min(Math.max(0, linesForStep().length - 1), Number(savedEnding.sceneLineIndex) || 0));
    stepElapsed = Math.min(step().duration, Math.max(0, Number(savedEnding.sceneElapsed) || 0));
    lineElapsed = Math.max(0, Number(savedEnding.sceneLineElapsed) || 0);
    visibleCharacters = Math.min(line()?.text?.length || 0, Math.floor(lineElapsed * 16));
    timelinePersistTimer = 1.0;
    game.storyCinematicActive = true;
    if (player()) { player().cinematicUnarmed = true; player().cinematicSpotlight = true; }
    game.cinematicFolder = { active: false, x: 0, y: ground - 78, progress: 0 };
    try {
      cinematicDirector.restore({ mix: .74, camera: { offsetX: 0, zoom: step().zoom } });
      setCinematicInputLock(true);
      showOverlay(true);
      applyStagePresentation();
      onNotice('', 0);
      return true;
    } catch (error) {
      currentError = error;
      try { storyRuntime.debug.dispatch('kessler-scene-aborted', { reason: 'restore-error' }); } catch { /* release below */ }
      releaseRuntime({ restoreMix: true });
      return false;
    }
  }

  const savedEnding = campaign().ending || {};
  const resumePending = () => !!campaign().ending?.sceneInProgress && !active;

  function dispose() {
    if (disposed) return;
    if (active) {
      try { storyRuntime.debug.dispatch('kessler-scene-aborted', { reason: 'runtime-dispose' }); } catch { /* unlock below */ }
      releaseRuntime({ restoreMix: true });
    }
    disposed = true;
    overlay?.remove?.();
    documentRef?.removeEventListener?.('keydown', onSceneKeyDown, true);
    overlay = speakerNode = subtitleNode = skipButton = continueButton = null;
  }

  return Object.freeze({ start, resume, update, skip, dispose, getSnapshot: snapshot, get resumePending() { return resumePending(); },
    get active() { return active; }, get states() { return SCENE_STEPS.map(item => item.state); } });
}

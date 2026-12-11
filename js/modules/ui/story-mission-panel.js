import { getChapterOneObjectivePresentation } from '../story/story-objective-adapter.js';

const MAIN_OBJECTIVES = Object.freeze([
  ['approach-totenkopf', 'Продвигаться к ракетной базе'],
  ['locate-main-control-room', 'Найти главный пункт управления'],
  ['stop-v2-launch', 'Остановить запуск V2'],
  ['reach-outer-compound', 'Покинуть ракетную базу'],
  ['find-river-crossing', 'Найти способ пересечь реку'],
  ['bridge-lowered', 'Опустить подъёмный мост'],
  ['cross-river', 'Добраться до противоположного берега'],
  ['reach-sawmill', 'Добраться до лесопилки'],
  ['kessler-encounter-available', 'Установить контакт с Кесслером'],
  ['kessler-conversation-complete', 'Завершить встречу с Кесслером']
]);
const OPTIONAL_OBJECTIVES = Object.freeze([
  ['tesla-generator-destroyed', 'Отключить генератор Tesla'],
  ['radio-centre-disabled', 'Вывести из строя радиоцентр']
]);

/** Collapsible Story-only mission journal docked beside the HUD/render switches. */
export function createStoryMissionPanel({ documentRef = globalThis.document, getMode = () => 'endless', getCampaignSave = () => ({}), getSabotageState = () => null } = {}) {
  const toggle = documentRef?.getElementById?.('storyMissionToggle');
  const panel = documentRef?.getElementById?.('storyMissionPanel');
  const details = documentRef?.getElementById?.('storyMissionDetails');
  const list = documentRef?.getElementById?.('storyMissionChecklist');
  const toggleText = documentRef?.getElementById?.('storyMissionToggleText');
  const runline = documentRef?.getElementById?.('storyRunline');
  const saveBadge = documentRef?.getElementById?.('storySaveBadge');
  const saveLabel = documentRef?.getElementById?.('storySaveLabel');
  if (!toggle || !panel || !details || !list) return Object.freeze({ update() {}, dispose() {} });

  let expanded = false;
  let renderedKey = '';

  const onToggle = () => {
    expanded = !expanded;
    panel.hidden = !expanded;
    details.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.querySelector('[data-mission-chevron]')?.replaceChildren(documentRef.createTextNode(expanded ? '−' : '+'));
    panel.dataset.expanded = String(expanded);
  };
  toggle.addEventListener('click', onToggle);

  function update() {
    const active = getMode() === 'story';
    toggle.hidden = !active;
    if (!active) {
      expanded = false;
      details.hidden = true;
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (toggleText) toggleText.textContent = 'ЗАДАЧИ';
      if (runline) runline.hidden = true;
      toggle.querySelector('[data-mission-chevron]')?.replaceChildren(documentRef.createTextNode('+'));
      return;
    }
    const save = getCampaignSave() || {};
    if (saveBadge) {
      const checkpointLabels = {
        'perimeter-approach': 'ВНЕШНИЙ ПЕРИМЕТР',
        'totenkopf-main-control-room': 'ПУНКТ УПРАВЛЕНИЯ',
        'totenkopf-emergency-evacuation': 'ЭВАКУАЦИЯ',
        'totenkopf-outer-compound': 'ВНЕШНИЙ КОМПАУНД',
        'river-approach': 'ПОДХОД К РЕКЕ',
        'river-opposite-bank': 'ПРОТИВОПОЛОЖНЫЙ БЕРЕГ',
        'sawmill-arrival': 'ЛЕСОПИЛКА'
      };
      const label = checkpointLabels[save.checkpointId] || 'ТОЧКА СОХРАНЕНИЯ';
      const saved = save.checkpointId !== 'perimeter-approach' || save.checkpointState?.worldSnapshot?.version === 1 || Number(save.checkpointState?.distance) > 0;
      if (saveLabel) saveLabel.textContent = `${saved ? 'СОХРАНЕНО' : 'СТАРТ'} · ${label}`;
      if (saveLabel) saveLabel.title = saveLabel.textContent;
      if (runline) runline.hidden = false;
    }
    const sabotage = getSabotageState?.() || null;
    const objective = getChapterOneObjectivePresentation(save, sabotage);
    if (toggleText) { toggleText.textContent = 'ЦЕЛИ'; toggleText.title = objective.title; }
    toggle.title = `ЦЕЛИ · ${objective.title}`;
    toggle.setAttribute('aria-label', `Цели: ${objective.title}`);
    const title = documentRef.getElementById('storyMissionText');
    if (title) { title.textContent = objective.title; title.title = objective.title; }
    const sabotageWrap = documentRef.getElementById('storySabotageMeter');
    const sabotageFill = documentRef.getElementById('storySabotageFill');
    if (sabotageWrap) sabotageWrap.hidden = sabotage?.status !== 'running';
    if (sabotageFill) sabotageFill.style.width = `${Math.round(Math.max(0, Math.min(1, Number(sabotage?.progress) || 0)) * 100)}%`;
    const completed = new Set(save.completedObjectives || []);
    if (save.main?.rocketControlReached) completed.add('locate-main-control-room');
    if (save.main?.rocketDestroyed || save.main?.rocketLaunchPrevented) completed.add('stop-v2-launch');
    if (save.escape?.outerCompoundReached) completed.add('reach-outer-compound');
    if (save.escape?.riverCrossed || save.bridge?.mechanismActivated || save.escape?.alternateRouteStarted) completed.add('find-river-crossing');
    if (save.bridge?.deckLowered || Number(save.bridgeProgress) >= 1) completed.add('bridge-lowered');
    if (save.escape?.riverCrossed) completed.add('cross-river');
    if (save.sawmill?.approachReached) completed.add('reach-sawmill');
    if (save.sawmill?.kesslerEncounterAvailable || save.sawmill?.kesslerSceneReady) completed.add('kessler-encounter-available');
    if (save.ending?.chapterComplete || save.ending?.kesslerScenePlayed) completed.add('kessler-conversation-complete');
    if (save.optional?.teslaGeneratorDestroyed) completed.add('tesla-generator-destroyed');
    if (save.optional?.radioCentreDestroyed) completed.add('radio-centre-disabled');
    const key = `${objective.id}|${[...completed].sort().join('|')}|${save.phase || ''}|${save.bridge?.mechanismActivated === true}|${save.bridge?.motorAvailable !== false}`;
    if (key !== renderedKey) {
      const rows = [...MAIN_OBJECTIVES, ...OPTIONAL_OBJECTIVES].map(([id, label]) => {
        const done = completed.has(id);
        const optional = OPTIONAL_OBJECTIVES.some(item => item[0] === id);
        const current = !done && objective.id === id;
        return `<li class="${done ? 'is-complete' : ''} ${optional ? 'is-optional' : ''} ${current ? 'is-active' : ''}" data-objective-id="${id}"><span class="missionCheck" aria-hidden="true">${done ? '✓' : current ? '▶' : optional ? '○' : '·'}</span><span>${label}</span>${current ? '<small>ТЕКУЩАЯ</small>' : optional ? '<small>ДОП. ЦЕЛЬ</small>' : ''}</li>`;
      }).join('');
      list.innerHTML = rows;
      renderedKey = key;
    }
    panel.hidden = !expanded;
    details.hidden = !expanded;
  }

  function dispose() { toggle.removeEventListener('click', onToggle); }
  return Object.freeze({ update, dispose, get expanded() { return expanded; } });
}

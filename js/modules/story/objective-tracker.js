/** Idempotent objective ledger shared by Story Mode HUD, journal and save data. */
export function createObjectiveTracker({ definitions = [], completed = [], onComplete = () => {} } = {}) {
  const byId = new Map();
  for (const definition of definitions) {
    if (!definition || typeof definition.id !== 'string' || !definition.id || byId.has(definition.id)) {
      throw new TypeError('Objective definitions require unique non-empty ids');
    }
    byId.set(definition.id, Object.freeze({ ...definition }));
  }
  const completeIds = new Set(Array.isArray(completed) ? completed.filter(id => byId.has(id)) : []);

  function complete(id, context = null) {
    const definition = byId.get(id);
    if (!definition || completeIds.has(id)) return false;
    completeIds.add(id);
    onComplete(definition, context);
    return true;
  }

  function reset(completed = []) {
    completeIds.clear();
    for (const id of Array.isArray(completed) ? completed : []) if (byId.has(id)) completeIds.add(id);
    return [...completeIds];
  }

  return Object.freeze({
    complete,
    reset,
    isComplete: id => completeIds.has(id),
    getCompleted: () => [...completeIds],
    getSnapshot: () => [...byId.values()].map(item => ({ ...item, complete: completeIds.has(item.id) }))
  });
}

export const CHAPTER_1_ROCKET_BRIEF = Object.freeze({
  title: 'РАКЕТНАЯ БАЗА TOTENKOPF',
  briefing: 'Немецкое Сопротивление сообщает, что Мёртвая голова намерен запустить по Лондону ракету V2 с новым химическим боезарядом неизвестной разрушительной силы. Все ракеты оснащены переключателем самоуничтожения, обычно расположенным в главном пункте управления. Внутреннее устройство базы практически неизвестно: путь к пункту управления предстоит найти самостоятельно. После уничтожения ракеты ожидается полная боевая тревога. Необходимо выбраться с базы и добраться до внешнего периметра.',
  objectives: Object.freeze([
    'Найти главный пункт управления ракетами.',
    'Остановить запуск ракеты V2 до старта.',
    'Найти выход и добраться до внешнего периметра.'
  ])
});

export const CHAPTER_1_OBJECTIVES = Object.freeze([
  Object.freeze({ id: 'locate-main-control-room', kind: 'main', title: 'Найти главный пункт управления ракетами' }),
  Object.freeze({ id: 'stop-v2-launch', kind: 'main', title: 'Остановить запуск ракеты V2 до старта' }),
  Object.freeze({ id: 'reach-outer-compound', kind: 'main', title: 'Найти выход и добраться до внешнего периметра' }),
  Object.freeze({ id: 'tesla-generator-destroyed', kind: 'optional', title: 'Уничтожить генератор Tesla' }),
  Object.freeze({ id: 'radio-centre-disabled', kind: 'optional', title: 'Вывести из строя радиоцентр' }),
  Object.freeze({ id: 'find-river-crossing', kind: 'main', title: 'Найти способ пересечь реку' }),
  Object.freeze({ id: 'bridge-lowered', kind: 'main', title: 'Опустить подъёмный мост' }),
  Object.freeze({ id: 'cross-river', kind: 'main', title: 'Добраться до противоположного берега' }),
  Object.freeze({ id: 'reach-sawmill', kind: 'main', title: 'Добраться до лесопилки' }),
  Object.freeze({ id: 'kessler-encounter-available', kind: 'main', title: 'Установить контакт с Людвигом Кесслером' }),
  Object.freeze({ id: 'kessler-conversation-complete', kind: 'main', title: 'Встретиться с Людвигом Кесслером' })
]);

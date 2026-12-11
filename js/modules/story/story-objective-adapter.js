/** Single authoritative mapping from persisted story state to the primary HUD objective. */
export function getChapterOneObjectivePresentation(state = {}, sabotageState = null) {
  const phase = state.phase || 'approach';
  if (phase === 'approach') return Object.freeze({ id: 'approach-totenkopf', title: 'ПРОДВИГАТЬСЯ К РАКЕТНОЙ БАЗЕ' });
  if (phase === 'baseEntered') return Object.freeze({ id: 'locate-main-control-room', title: 'НАЙТИ ГЛАВНЫЙ ПУНКТ УПРАВЛЕНИЯ' });
  if (phase === 'rocketControlReached') return Object.freeze({
    id: 'stop-v2-launch',
    title: sabotageState?.status === 'running' ? 'САМОУНИЧТОЖЕНИЕ V2 · НЕ ПОКИДАЙТЕ ПОСТ' : 'ОСТАНОВИТЬ ЗАПУСК V2 · НАЖМИТЕ E У ПУЛЬТА'
  });
  if (phase === 'selfDestructArmed' || phase === 'rocketDestroyed' || phase === 'evacuation') {
    if (!state.escape?.outerCompoundEntered) return Object.freeze({ id: 'reach-outer-compound', title: 'ПОКИНУТЬ РАКЕТНУЮ БАЗУ' });
    if (!state.escape?.outerCompoundReached) return Object.freeze({ id: 'reach-outer-compound', title: 'ДОБРАТЬСЯ ДО ВНЕШНЕГО ПЕРИМЕТРА' });
    return Object.freeze({ id: 'find-river-crossing', title: 'НАЙТИ СПОСОБ ПЕРЕСЕЧЬ РЕКУ' });
  }
  if (phase === 'riverApproach') {
    if (state.bridge?.motorAvailable === false) return Object.freeze({ id: 'find-river-crossing', title: 'ИСПОЛЬЗОВАТЬ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД' });
    if (state.bridge?.mechanismActivated) return Object.freeze({ id: 'bridge-lowered', title: 'ОПУСТИТЬ ПОДЪЁМНЫЙ МОСТ' });
    return Object.freeze({ id: 'find-river-crossing', title: 'НАЙТИ СПОСОБ ПЕРЕСЕЧЬ РЕКУ' });
  }
  if (phase === 'bridgeLowering') return Object.freeze({ id: 'bridge-lowered', title: state.bridge?.motorAvailable === false ? 'ИСПОЛЬЗОВАТЬ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД' : 'ОПУСТИТЬ ПОДЪЁМНЫЙ МОСТ' });
  if (phase === 'bridgePassable') return Object.freeze({ id: 'cross-river', title: 'ДОБРАТЬСЯ ДО ПРОТИВОПОЛОЖНОГО БЕРЕГА' });
  if (phase === 'riverCrossed') return Object.freeze({ id: 'sawmill-approach', title: 'ДОБРАТЬСЯ ДО ЛЕСОПИЛКИ' });
  if (phase === 'sawmillApproach') return Object.freeze({ id: 'kessler-encounter-available', title: state.sawmill?.kesslerEncounterAvailable ? 'КЕССЛЕР ГОТОВ К ВСТРЕЧЕ' : 'НАЙТИ ЛЮДВИГА КЕССЛЕРА' });
  if (phase === 'kesslerScene' || phase === 'chapterComplete') return Object.freeze({ id: 'kessler-encounter-available', title: 'КЕССЛЕР ГОТОВ К ВСТРЕЧЕ' });
  return Object.freeze({ id: null, title: 'ПРОДОЛЖАТЬ МИССИЮ' });
}

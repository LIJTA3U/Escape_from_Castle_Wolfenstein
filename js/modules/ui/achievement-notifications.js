const ICONS = Object.freeze({
  mg42_nest_destroyed: '⚙',
  run_100_kills: '☠',
  chapter1_complete: 'I',
  rocket_cutter: '↗',
  geist_hunter: '✧'
});

/**
 * Non-blocking, Steam-inspired achievement toast queue.
 * Notifications are created only from newly returned progression unlocks.
 */
export function createAchievementNotificationSystem({
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  rootId = 'achievementToasts',
  duration = 4300,
  exitDuration = 300
} = {}) {
  if (!documentRef?.createElement) {
    return Object.freeze({ notify: () => false, dispose: () => {}, get queued() { return 0; } });
  }

  let root = documentRef.getElementById?.(rootId) || null;
  if (!root) {
    root = documentRef.createElement('div');
    root.id = rootId;
    root.className = 'achievementToasts';
    root.setAttribute?.('aria-live', 'polite');
    root.setAttribute?.('aria-relevant', 'additions');
    root.setAttribute?.('aria-atomic', 'false');
    documentRef.body?.appendChild?.(root);
  }

  const queue = [];
  const seen = new Set();
  let activeNode = null;
  let showTimer = null;
  let removeTimer = null;
  let disposed = false;

  const setTimer = (callback, delay) => windowRef?.setTimeout
    ? windowRef.setTimeout(callback, delay) : globalThis.setTimeout(callback, delay);
  const clearTimer = timer => {
    if (timer == null) return;
    if (windowRef?.clearTimeout) windowRef.clearTimeout(timer);
    else globalThis.clearTimeout(timer);
  };

  function createCard(achievement) {
    const card = documentRef.createElement('article');
    card.className = 'achievementToast';
    card.setAttribute?.('role', 'status');
    card.dataset && (card.dataset.achievementId = achievement.id);

    const icon = documentRef.createElement('div');
    icon.className = 'achievementToastIcon';
    icon.setAttribute?.('aria-hidden', 'true');
    icon.textContent = ICONS[achievement.id] || '✦';

    const copy = documentRef.createElement('div');
    copy.className = 'achievementToastCopy';
    const eyebrow = documentRef.createElement('small');
    eyebrow.className = 'achievementToastEyebrow';
    eyebrow.textContent = 'ДОСТИЖЕНИЕ РАЗБЛОКИРОВАНО';
    const title = documentRef.createElement('strong');
    title.className = 'achievementToastTitle';
    title.textContent = String(achievement.title || 'НОВОЕ ДОСТИЖЕНИЕ');
    const description = documentRef.createElement('span');
    description.className = 'achievementToastDescription';
    description.textContent = String(achievement.description || 'Запись добавлена в архив.');
    copy.append(eyebrow, title, description);
    card.append(icon, copy);
    return card;
  }

  function pump() {
    if (disposed || activeNode || queue.length === 0) return;
    const achievement = queue.shift();
    const card = createCard(achievement);
    activeNode = card;
    root.appendChild(card);

    // Force the entering state to be committed before adding the visible class.
    void card.offsetWidth;
    card.classList?.add('is-visible');
    showTimer = setTimer(() => {
      showTimer = null;
      if (!activeNode) return;
      activeNode.classList?.remove('is-visible');
      activeNode.classList?.add('is-leaving');
      removeTimer = setTimer(() => {
        removeTimer = null;
        activeNode?.remove?.();
        activeNode = null;
        pump();
      }, exitDuration);
    }, duration);
  }

  function notify(achievement) {
    if (disposed || !achievement || typeof achievement.id !== 'string' || seen.has(achievement.id)) return false;
    seen.add(achievement.id);
    queue.push({
      id: achievement.id,
      title: achievement.title,
      description: achievement.description
    });
    pump();
    return true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimer(showTimer);
    clearTimer(removeTimer);
    showTimer = null;
    removeTimer = null;
    queue.length = 0;
    activeNode?.remove?.();
    activeNode = null;
  }

  return Object.freeze({ notify, dispose, get queued() { return queue.length + (activeNode ? 1 : 0); } });
}

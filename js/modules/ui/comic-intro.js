const STORAGE_KEY = 'ecw.comic-intro.seen.v1';
const EVENT_NAME = 'wolf:show-comic-intro';

/** One-page six-panel story prologue. It is presentation-only and never mutates game state. */
export function createComicIntro({ windowRef = globalThis.window, documentRef = globalThis.document,
  imageUrl = new URL('../../../assets/story/comic-intro.webp?v=4.11.1', import.meta.url).href,
  storage = null } = {}) {
  if (!windowRef || !documentRef?.createElement || !documentRef.body) return null;
  let root = null;
  let dismissed = false;
  if (!storage) { try { storage = windowRef.localStorage; } catch { storage = null; } }

  const close = ({ remember = true } = {}) => {
    if (!root) return false;
    root.remove();
    root = null;
    dismissed = true;
    if (remember) {
      try { storage?.setItem(STORAGE_KEY, '1'); } catch { /* storage may be disabled */ }
    }
    return true;
  };

  const show = ({ force = true } = {}) => {
    if (root) return true;
    if (!force && dismissed) return false;
    root = documentRef.createElement('section');
    root.className = 'comicIntro';
    root.id = 'comicIntro';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Вступительный комикс Escape from Castle Wolfenstein');
    const sheet = documentRef.createElement('img');
    sheet.className = 'comicIntroSheet';
    sheet.src = imageUrl;
    sheet.alt = 'Шесть кадров: выход Бласковица из замка, воспоминания о погибшем напарнике Ричарде Уэсли по прозвищу Агент Один и предстоящий путь к связному Кесслеру';
    sheet.decoding = 'async';
    sheet.fetchPriority = 'high';
    const footer = documentRef.createElement('div');
    footer.className = 'comicIntroFooter';
    const hint = documentRef.createElement('span');
    hint.textContent = '17 МАРТА 1943 · ДОЛИНА ВОЛЬФЕНШТАЙНА';
    const skip = documentRef.createElement('button');
    skip.type = 'button';
    skip.className = 'comicIntroSkip';
    skip.textContent = 'ПРОПУСТИТЬ  ›';
    skip.addEventListener('click', () => close());
    footer.append(hint, skip);
    root.append(sheet, footer);
    documentRef.body.append(root);
    skip.focus({ preventScroll: true });
    return true;
  };

  const onKeyDown = event => {
    if (!root) return;
    if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      close();
    }
  };
  const onShow = () => show({ force: true });
  windowRef.addEventListener('keydown', onKeyDown, true);
  windowRef.addEventListener(EVENT_NAME, onShow);

  let seen = false;
  try { seen = storage?.getItem(STORAGE_KEY) === '1'; } catch { /* private browsing */ }
  if (!seen) show({ force: true });

  const api = Object.freeze({ show: () => show({ force: true }), close: () => close(), get visible() { return !!root; } });
  return api;
}

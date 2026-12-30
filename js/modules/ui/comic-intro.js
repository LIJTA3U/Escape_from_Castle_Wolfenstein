const STORAGE_KEY = 'ecw.comic-intro.seen.v1';
const EVENT_NAME = 'wolf:show-comic-intro';

export const COMIC_DIALOGUE_LINES = Object.freeze([
  'За тайным выходом — караульный двор. Прожекторы, часовые, десятки бойцов и жуткие твари… Сначала надо выбраться за периметр.',
  'Я нашёл папку с секретными документами. В них подтверждаются зловещие слухи о замке Вольфенштайн и территории вокруг него. В папке содержится информация об операции «Воскрешение», проекте «Оружие мести», записях Хельги фон Шаббс о раскопках и упоминаниях некоей операции «Нахтзонне».',
  'Уэсли... Я не смог спасти тебя... Я отомщу им!',
  'Твоими последними словами были: «Найди нашего связного Кесслера у лесопилки, передай ему папку и заверши задание, Бласко, что бы ни случилось». Я не подведу тебя.',
  'Перед побегом я узнал, что ракеты V2 Тотенкопфа, являющиеся частью проекта «Оружие мести», несут неизвестную химическую боеголовку. Цель — Лондон. Я ни за что не дам ей взлететь.',
  'Я должен найти диспетчерскую, уничтожить ракеты и уйти с базы, полной нацистов. Звучит просто, не так ли? За мостом река — лесопилка. Надеюсь, что Кесслер ждёт меня там.'
]);

/**
 * Shrink each dialogue line only as far as necessary for its authored balloon.
 * `scrollWidth` and `scrollHeight` are checked after every pass, so long text
 * cannot silently escape the fixed art's speech-bubble boundaries on mobile or
 * desktop. Returns the final pixel size selected for each measurable element.
 */
export function fitComicDialogueBubbles(bubbles, { maxFontSize = null, minFontSize = 5.2, step = 0.25, getComputedStyleRef = globalThis.getComputedStyle } = {}) {
  const fitted = [];
  for (const bubble of bubbles || []) {
    if (!bubble?.style || !(Number(bubble.clientWidth) > 0) || !(Number(bubble.clientHeight) > 0)) continue;
    // Clear the previous inline size before reading the media-query result; this
    // lets the same line grow again when a window is resized from mobile to desktop.
    bubble.style.fontSize = '';
    const cssFontSize = Number.parseFloat(getComputedStyleRef?.(bubble)?.fontSize);
    let size = Number.isFinite(maxFontSize) ? maxFontSize : (Number.isFinite(cssFontSize) ? cssFontSize : 10);
    bubble.style.overflow = 'hidden';
    bubble.style.overflowWrap = 'anywhere';
    bubble.style.hyphens = 'auto';
    bubble.style.lineHeight = '1.1';
    while (size > minFontSize) {
      bubble.style.fontSize = `${size.toFixed(2)}px`;
      if (bubble.scrollWidth <= bubble.clientWidth + 1 && bubble.scrollHeight <= bubble.clientHeight + 1) break;
      size = Math.max(minFontSize, size - step);
    }
    bubble.style.fontSize = `${size.toFixed(2)}px`;
    fitted.push(size);
  }
  return fitted;
}

/** One-page six-panel story prologue. It is presentation-only and never mutates game state. */
export function createComicIntro({ windowRef = globalThis.window, documentRef = globalThis.document,
  imageUrl = new URL('../../../assets/story/comic-intro.webp?v=4.65.0', import.meta.url).href,
  storage = null, onDismiss = () => {} } = {}) {
  if (!windowRef || !documentRef?.createElement || !documentRef.body) return null;
  let root = null;
  let dismissed = false;
  let seen = false;
  let dialogueBubbles = [];
  const fitDialogue = () => fitComicDialogueBubbles(dialogueBubbles, {
    minFontSize: 5.2, getComputedStyleRef: windowRef.getComputedStyle?.bind(windowRef)
  });
  const scheduleFit = () => {
    const requestFrame = windowRef.requestAnimationFrame?.bind(windowRef) || (callback => callback());
    requestFrame(() => { if (root) fitDialogue(); });
  };
  if (!storage) { try { storage = windowRef.localStorage; } catch { storage = null; } }

  const close = ({ remember = true } = {}) => {
    if (!root) return false;
    root.remove();
    root = null;
    dialogueBubbles = [];
    dismissed = true;
    if (remember) {
      try { storage?.setItem(STORAGE_KEY, '1'); } catch { /* storage may be disabled */ }
      seen = true;
    }
    try { onDismiss({ remember, seen }); } catch { /* presentation callbacks must not block dismissal */ }
    return true;
  };

  const show = ({ force = true, skipLabel = 'В ГЛАВНОЕ МЕНЮ  ›' } = {}) => {
    if (root) return true;
    if (!force && dismissed) return false;
    root = documentRef.createElement('section');
    root.className = 'comicIntro';
    root.id = 'comicIntro';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Вступительный комикс Escape from Castle Wolfenstein');
    const page = documentRef.createElement('div');
    page.className = 'comicIntroPage';
    const sheet = documentRef.createElement('img');
    sheet.className = 'comicIntroSheet';
    sheet.alt = 'Шесть кадров: последний коридор и наружная дверь внутри периметра, воспоминания о Ричарде Уэсли — Агенте Один, продолжение побега и ночная долина с рекой и лесопилкой вдали';
    sheet.decoding = 'async';
    sheet.fetchPriority = 'high';
    page.append(sheet);
    COMIC_DIALOGUE_LINES.forEach((line, index) => {
      const bubbleText = documentRef.createElement('p');
      bubbleText.className = `comicIntroDialogue comicIntroDialogue--${index + 1}`;
      bubbleText.lang = 'ru';
      bubbleText.textContent = line;
      bubbleText.setAttribute('aria-label', line);
      page.append(bubbleText);
      dialogueBubbles.push(bubbleText);
    });
    sheet.addEventListener?.('load', scheduleFit, { once: true });
    sheet.src = imageUrl;
    const footer = documentRef.createElement('div');
    footer.className = 'comicIntroFooter';
    const hint = documentRef.createElement('span');
    hint.textContent = '17 МАРТА 1943 · ДОЛИНА ВОЛЬФЕНШТАЙНА';
    const skip = documentRef.createElement('button');
    skip.type = 'button';
    skip.className = 'comicIntroSkip';
    skip.textContent = skipLabel;
    skip.addEventListener('click', () => close());
    footer.append(hint, skip);
    const transcript = documentRef.createElement('section');
    transcript.className = 'comicIntroTranscript';
    transcript.setAttribute('aria-label', 'Текст вступительного комикса');
    COMIC_DIALOGUE_LINES.forEach((line, index) => {
      const entry = documentRef.createElement('p');
      const number = documentRef.createElement('span');
      number.className = 'comicIntroTranscriptNumber';
      number.textContent = String(index + 1).padStart(2, '0');
      const text = documentRef.createElement('span');
      text.textContent = line;
      entry.append(number, text);
      transcript.append(entry);
    });
    root.append(page, transcript, footer);
    documentRef.body.append(root);
    scheduleFit();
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
  const onResize = () => scheduleFit();
  windowRef.addEventListener('resize', onResize);

  try { seen = storage?.getItem(STORAGE_KEY) === '1'; } catch { /* private browsing */ }
  dismissed = seen;

  // The comic is opened only by an explicit menu action. It must never cover the
  // menu's start buttons during application boot or steal the first click.
  const api = Object.freeze({
    show: () => show({ force: true }),
    showOnce: () => show({ force: false, skipLabel: 'ПРОДОЛЖИТЬ  ›' }),
    close: () => close(),
    get visible() { return !!root; },
    get seen() { return seen; }
  });
  return api;
}

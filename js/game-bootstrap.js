/** Thin browser bootstrap. index.html loads the composition root before this module. */
let started = false;
let runtimeReady = false;
let launchStage = 'module-registration';

const stageLabels = Object.freeze({
  'module-registration': 'Регистрация игровых модулей',
  'composition-root': 'Создание игрового runtime',
  'runtime-construction': 'Инициализация игровых подсистем',
  'resource-load': 'Загрузка игрового ресурса',
  runtime: 'Игровой процесс'
});

function showBootFailure(error, stage = launchStage) {
  const technical = error instanceof Error ? error.message : String(error || 'Неизвестная ошибка');
  let panel = document.getElementById('bootFailure');
  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'bootFailure';
    panel.className = 'bootFailurePanel';
    panel.setAttribute('role', 'alert');
    panel.setAttribute('aria-live', 'assertive');
    document.body.appendChild(panel);
  }
  panel.replaceChildren();
  const emblem = document.createElement('div');
  emblem.className = 'bootFailureEmblem';
  emblem.textContent = '!';
  const title = document.createElement('h1');
  title.textContent = 'ИГРА НЕ СМОГЛА ЗАПУСТИТЬСЯ';
  const description = document.createElement('p');
  description.textContent = 'Инициализация была остановлена. Главное меню не скрыто, игровой мир не запущен.';
  const stageLine = document.createElement('div');
  stageLine.className = 'bootFailureStage';
  stageLine.textContent = `ЭТАП: ${stageLabels[stage] || stage}`;
  const detail = document.createElement('code');
  detail.textContent = technical || 'Техническая причина не указана';
  const actions = document.createElement('div');
  actions.className = 'bootFailureActions';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'ПОВТОРИТЬ ЗАПУСК';
  retry.addEventListener('click', () => window.location.reload());
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'В ГЛАВНОЕ МЕНЮ';
  back.hidden = typeof window.WolfGame?.showMainMenu !== 'function';
  back.addEventListener('click', () => window.WolfGame?.showMainMenu?.());
  actions.append(retry, back);
  const hint = document.createElement('small');
  hint.textContent = 'Подробности доступны в консоли разработчика. Откройте игру через локальный HTTP-сервер.';
  panel.append(emblem, title, description, stageLine, detail, actions, hint);
  document.documentElement.dataset.gameBoot = 'failed';
  document.documentElement.dataset.gameBootStep = stage;
  console.error(`[Wolfenstein bootstrap] ${stage}`, error);
}

function reportRuntimeError(error, stage = 'runtime') {
  if (typeof window.WolfGame?.reportRuntimeError === 'function') {
    window.WolfGame.reportRuntimeError({ stage, error });
    return;
  }
  showBootFailure(error, stage);
}

function start() {
  if (started) return;
  started = true;
  try {
    launchStage = 'composition-root';
    document.documentElement.dataset.gameBootStep = launchStage;
    const bootstrap = window.bootstrapWolfGame;
    if (typeof bootstrap !== 'function') {
      throw new Error('game.js не зарегистрировал window.bootstrapWolfGame; проверьте загрузку ES-модулей и порядок script');
    }
    launchStage = 'runtime-construction';
    document.documentElement.dataset.gameBootStep = launchStage;
    const runtime = bootstrap();
    if (!runtime?.gameRuntime?.gameLoop || !runtime?.gameRuntime?.gameLifecycle || !runtime?.gameRuntime?.menuController) {
      throw new Error('Game bootstrap не вернул полный активный runtime (loop/lifecycle/menu)');
    }
    runtimeReady = true;
    document.documentElement.dataset.gameBoot = 'ready';
    document.documentElement.dataset.gameBootStep = 'ready';
    document.getElementById('bootFailure')?.remove();
  } catch (error) {
    started = false;
    runtimeReady = false;
    showBootFailure(error, launchStage);
  }
}

window.addEventListener('error', event => {
  const target = event.target;
  if (target && target !== window) {
    const resource = target.src || target.href || target.currentSrc || target.tagName || 'unknown resource';
    reportRuntimeError(new Error(`Не удалось загрузить ресурс: ${resource}`), 'resource-load');
    return;
  }
  const error = event.error || new Error(event.message || 'Неизвестное исключение браузера');
  if (!started || !runtimeReady) showBootFailure(error, launchStage);
  else reportRuntimeError(error, 'runtime');
}, true);

window.addEventListener('unhandledrejection', event => {
  const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason || 'Unhandled promise rejection'));
  if (!started || !runtimeReady) showBootFailure(error, launchStage);
  else reportRuntimeError(error, 'runtime');
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}

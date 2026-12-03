import { DISTANCE_MILESTONES } from '../progression/progression-system.js';

export const START_MENU_TIPS = Object.freeze([
  'Тактика СС: заметив игрока в укрытии, командир начинает 8-секундную подготовку противотанковой гранаты; напарник пытается обойти укрытие, пока остальные ведут прикрывающий огонь',
  'Хедшоты наносят двойной урон, поэтому целись выше корпуса, когда враг открыт',
  'Выстрелы и разбитое стекло создают шум: ближайшие патрули могут сменить маршрут и проверить источник',
  'Брошенный камень отвлекает противников — используй его, чтобы разорвать линию наблюдения или пройти мимо поста',
  'Прожекторы могут выдать твоё местоположение: пережди свет в укрытии или уничтожь источник наблюдения',
  'Собаки ориентируются на близость и звук; не стой на месте, когда они начинают рывок',
  'Мины срабатывают при контакте: обходи их или уничтожай выстрелом с безопасного расстояния',
  'Генераторы Теслы опасны рядом с катушками, но их можно вывести из строя и расчистить проход',
  'Спринт быстрее обычного бега, но расходует выносливость; короткие ускорения помогают сохранить запас',
  'Разбитые наружные окна становятся проходами между этажом и улицей — проверь проём после разрушения стекла',
  'Тяжёлые враги опасны на ближней дистанции: сохраняй пространство и используй укрытия, чтобы выиграть время'
]);

/** DOM/menu ownership, isolated from gameplay systems and the browser entry point. */
export function createMenuController({
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  screenRef = globalThis.screen,
  getGameState,
  recordSystem,
  progressionSystem,
  weapons,
  getSoundOn = () => true,
  setSoundOn = () => {},
  getGameLifecycle = () => null,
  ensureAudio = () => {},
  pauseAudio = () => {},
  resumeAudio = () => {},
  draw = () => {},
  onStartMode = () => {}
} = {}) {
  if (!documentRef?.getElementById || typeof getGameState !== 'function' ||
      !recordSystem || !progressionSystem || !Array.isArray(weapons)) {
    throw new TypeError('MenuController is missing required dependencies');
  }

  const $ = id => documentRef.getElementById(id);
  let startTipIndex = 0;

  function showOverlay(kind, runResult = null) {
    const game = getGameState();
    if (kind === 'start' || kind === 'gameover') pauseAudio();
    const el = $('overlay');
    const panel = $('menuPanel');
    if (!el || !panel) return;
    el.classList.remove('hidden');
    panel.className = `panel ${kind}Panel`;

    if (kind === 'start') {
      const tip = START_MENU_TIPS[startTipIndex % START_MENU_TIPS.length];
      startTipIndex = (startTipIndex + 1) % START_MENU_TIPS.length;
      panel.innerHTML = `
  <div class="menuTopline"><span>CLASSIFIED FIELD DOSSIER</span><span class="menuSerial">17 МАРТА 1943&nbsp; // &nbsp;CASTLE WOLFENSTEIN&nbsp; // &nbsp;FIELD BUILD 4.17.0</span></div>
  <div class="menuHeading"><div class="menuEmblem" aria-hidden="true"><span>W</span></div><div class="menuTitleGroup"><div class="kicker">OPERATION WOLFENSTEIN&nbsp; · &nbsp;TOP SECRET</div><h1 class="logo">Escape from <span>Castle</span><em>Wolfenstein</em></h1></div></div>
  <div class="subtitle">После операций Wolfenstein 3D и боёв внутри замка из Return to Castle Wolfenstein Б.Дж. Бласковиц покинул казематы. Ритуал Генриха I ещё не остановлен, а внешние операции Паранормальной дивизии остаются впереди. Сейчас нужно вырваться за периметр Вольфенштайна.</div>
  <div class="chapterBrief"><div class="chapterBriefTop"><span>ПЕРЕХВАЧЕННАЯ СВОДКА · 17.03.1943</span><b>ГЛАВА I / ВНЕШНИЙ ПЕРИМЕТР</b></div><p>Гарнизон СС запирает ворота. Прожекторы прочёсывают долину, радиомачты передают приказ о блокаде. Последний сигнал Сопротивления указывает на старую лесопилку. До линии отхода — казармы, турели и патрульные посты. <strong>Задача: выбраться из окрестностей замка.</strong></p></div>
  <div class="menuMeta"><span>ОТХОД</span><i></i><span>СТЕЛС</span><i></i><span>БОЙ</span><i></i><span>BUILD 4.17.0</span></div>
  <div class="menuFeatures" aria-label="Ключевые возможности">
   <div class="menuFeature"><b>НОВЫЙ ПРОТИВНИК</b><strong>НЮХАЧ</strong><span>Низкая стойка, когти и предупреждение перед атакой</span></div>
   <div class="menuFeature"><b>ЭЛИТНЫЙ ОТРЯД</b><strong>БОЙЦЫ СС</strong><span>Подавление огнём, фланговый манёвр и граната против укрытий</span></div>
   <div class="menuFeature"><b>ГОТИЧЕСКАЯ ЛОКАЦИЯ</b><strong>ЧЁРНАЯ ЦИТАДЕЛЬ</strong><span>Три этажа и семь защитников</span></div>
   <div class="menuFeature"><b>СНАРЯЖЕНИЕ</b><strong>ЗОЛОТЫЕ РЕЛИКВИИ</strong><span>Корона и печать Чёрного Солнца</span></div>
  </div>
  <div class="rule"></div><div class="sectionCaption">ПОЛЕВОЕ РУКОВОДСТВО <span> / </span> УПРАВЛЕНИЕ</div>
  <div class="controls">
   <div><span class="key">→ / D</span> вперёд</div><div><span class="key">← / A</span> назад</div>
   <div><span class="key">SPACE</span> прыжок</div><div><span class="key">SHIFT</span> спринт</div>
   <div><span class="key">S / ↓</span> присесть</div><div><span class="key">W / Z</span> подъём / спуск по лестнице</div>
   <div><span class="key">J / K / ЛКМ</span> стрельба</div><div><span class="key">F / V</span> ближний бой / оттолкнуть собаку<br><span class="key">B</span> переключить кулаки / боевой нож</div><div><span class="key">H</span> бросить камень для отвлечения</div>
   <div><span class="key">1–7 / NUMPAD</span> выбрать оружие</div><div><span class="key">Q</span> следующее оружие</div>
   <div><span class="key">E</span> дверь / сундук</div><div><span class="key">C</span> выглянуть из укрытия</div>
   <div><span class="key">R</span> перезарядка</div><div><span class="key">G</span> граната</div>
   <div><span class="key">ESC</span> пауза</div><div><span class="key">T</span> рестарт</div><div><span class="key">F2</span> переключить ретро / полевой HUD</div>
  </div>
  <div class="actions modeActions"><button id="startBtn">БЕСКОНЕЧНЫЙ РЕЖИМ</button><button id="storyBtn" class="storyModeButton">СЮЖЕТНАЯ КАМПАНИЯ · ГЛАВА I</button><button class="secondary" id="recordsBtn">ТАБЛИЦА РЕКОРДОВ</button><button class="secondary" id="soundBtn">ЗВУК: ${getSoundOn() ? 'ВКЛ' : 'ВЫКЛ'}</button></div>
  <div class="note">Совет: ${tip}. Консоль разработчика: <code>WolfGame.help()</code> — справка, <code>WolfGame.list()</code> — список команд и объектов.</div>`;
      bindMenu();
    }

    if (kind === 'records') {
      const records = recordSystem.getRecords();
      const achievements = progressionSystem.getAchievements();
      const progress = progressionSystem.getProgress();
      const nextMilestone = DISTANCE_MILESTONES.find(item => item.distance > progress.furthestDistance);
      const milestoneHint = nextMilestone
        ? `Следующий рубеж: ${nextMilestone.distance.toLocaleString('ru-RU')} м — ${nextMilestone.rewardLabel} и ${nextMilestone.points} очков.`
        : 'Все дистанционные рубежи пройдены.';
      const bestScore = records[0]?.score ?? 0;
      const bestDistance = records.reduce((best, item) => Math.max(best, item.distance), 0);
      const achievementPercent = Math.round(progress.unlockedCount / Math.max(1, progress.totalAchievements) * 100);
      const recordRows = records.map((record, index) =>
        `<div class="recordRow"><div class="recordMain"><b>${record.score.toLocaleString('ru-RU')} <small>ОЧКОВ</small></b><span>${record.distance.toLocaleString('ru-RU')} м пройдено</span></div><div class="recordDistance"><span>${record.date ? new Date(record.date).toLocaleDateString('ru-RU') : ''}</span></div></div>`
      ).join('');
      const achievementRows = achievements.map(item =>
        `<div class="achievementRow ${item.unlocked ? 'unlocked' : 'locked'}"><div class="achievementIcon">${item.unlocked ? '✦' : '◈'}</div><div class="achievementCopy"><b>${item.title}</b><span>${item.description}</span>${item.unlocked ? `<small>ПОЛУЧЕНО · ${new Date(item.date).toLocaleDateString('ru-RU')}</small>` : '<small>СЕКРЕТНОЕ ЗАДАНИЕ · НЕ ВЫПОЛНЕНО</small>'}</div></div>`
      ).join('');
      panel.innerHTML = `<div class="menuTopline"><span>PLAYER ARCHIVE / RECORDS</span><span class="menuSerial">FIELD BUILD 4.17.0</span></div><div class="recordsTopAction"><button class="secondary" id="backMenuBtn" type="button">← НАЗАД В ГЛАВНОЕ МЕНЮ</button></div><div class="kicker">PERSONAL COMBAT ARCHIVE · CLASSIFIED</div><h1 class="logo">ЛИЧНАЯ <span>ИСТОРИЯ</span></h1><div class="recordSummary"><div><small>ЛУЧШИЙ СЧЁТ</small><b>${bestScore.toLocaleString('ru-RU')}</b><span>очков</span></div><div><small>ДАЛЬНЯЯ ДИСТАНЦИЯ</small><b>${bestDistance.toLocaleString('ru-RU')}</b><span>метров</span></div><div><small>АРХИВ ДОСТИЖЕНИЙ</small><b>${achievementPercent}%</b><span>${progress.unlockedCount} / ${progress.totalAchievements} открыто</span></div></div><div class="achievementProgress"><div><span>ПРОГРЕСС КОЛЛЕКЦИИ</span><b>${achievementPercent}%</b></div><i><u style="width:${achievementPercent}%"></u></i></div><div class="subtitle">${milestoneHint} Рекорды и достижения хранятся локально в этом браузере.</div><div class="rule"></div><div class="sectionCaption">ЛУЧШИЕ ЛИЧНЫЕ РЕЗУЛЬТАТЫ <span> / </span> АРХИВ</div><div class="recordList">${recordRows || '<div class="emptyState">АРХИВ ПУСТ. ЗАВЕРШИ ПЕРВЫЙ ЗАБЕГ, ЧТОБЫ ЗАПИСАТЬ РЕЗУЛЬТАТ.</div>'}</div><div class="sectionCaption achievementHeading">КОЛЛЕКЦИЯ ДОСТИЖЕНИЙ <span> / </span> ${progress.unlockedCount} ИЗ ${progress.totalAchievements}</div><div class="achievementList">${achievementRows}</div>`;
      $('backMenuBtn').onclick = () => { getGameLifecycle()?.toMenu?.(); pauseAudio(); showOverlay('start'); };
    }

    if (kind === 'gameover') {
      const records = recordSystem.getRecords();
      const savedRecord = runResult?.record || null;
      const runIndex = savedRecord ? records.findIndex(record => record.date === savedRecord.date &&
        record.score === savedRecord.score && record.distance === savedRecord.distance) : -1;
      const topRows = records.slice(0, 5).map((record, index) => {
        const currentRun = index === runIndex;
        return `<div class="recordRow ${currentRun ? 'currentRun' : ''}"><div class="recordMain"><b>${record.score.toLocaleString('ru-RU')} <small>ОЧКОВ</small></b><span>${record.distance.toLocaleString('ru-RU')} м пройдено ${currentRun ? '· ТЕКУЩИЙ ЗАБЕГ' : ''}</span></div><div class="recordDistance"><span>${record.date ? new Date(record.date).toLocaleDateString('ru-RU') : ''}</span></div></div>`;
      }).join('');
      const bestDistance = records.reduce((best, record) => Math.max(best, record.distance), 0);
      panel.innerHTML = `<div class="menuTopline"><span>FIELD DOSSIER / CASUALTY REPORT</span><span class="menuSerial">OPERATION ASHEN PERIMETER · 4.17.0</span></div><div class="kicker">SIGNAL LOST / RUN TERMINATED</div><h1 class="logo">MISSION <span>FAILED</span></h1><div class="subtitle">Бласковиц пал, пытаясь покинуть окрестности замка. Оперативный отчёт сохранён в архиве.</div><div class="recordSummary gameoverSummary"><div><small>ДИСТАНЦИЯ</small><b>${Math.floor(game.distance).toLocaleString('ru-RU')}</b><span>метров</span></div><div><small>РЕЗУЛЬТАТ</small><b>${Math.floor(game.score).toLocaleString('ru-RU')}</b><span>очков</span></div></div><div class="recordBestLine"><span>ЛУЧШИЙ СЧЁТ</span><b>${(records[0]?.score || 0).toLocaleString('ru-RU')}</b><i></i><span>РЕКОРД ДИСТАНЦИИ</span><b>${bestDistance.toLocaleString('ru-RU')} м</b></div><div class="sectionCaption">ИСТОРИЯ ЗАБЕГОВ <span> / </span> ПОСЛЕДНИЕ РЕЗУЛЬТАТЫ</div><div class="recordList gameoverRecords">${topRows || '<div class="emptyState">ПОКА НЕТ СОХРАНЁННЫХ РЕКОРДОВ</div>'}</div><div class="actions"><button id="startBtn">ПОВТОРИТЬ ЗАБЕГ</button><button class="secondary" id="menuBtn">В МЕНЮ</button></div>`;
      $('startBtn').onclick = startGame;
      $('menuBtn').onclick = () => { getGameLifecycle()?.toMenu?.(); showOverlay('start'); };
    }

    if (kind === 'paused') {
      const player = game.player;
      const weapon = weapons[game.weaponIndex];
      panel.innerHTML = `<div class="menuTopline"><span>FIELD DOSSIER / PAUSED</span><span class="menuSerial">OPERATION ASHEN PERIMETER · 4.17.0</span></div><div class="kicker">COMBAT STATUS · ${Math.floor(game.distance)} M · SCORE ${Math.floor(game.score)}</div><h1 class="logo">ПАУ<span>ЗА</span></h1><div class="subtitle">Отход приостановлен. Проверь управление и выбери дальнейшее действие.</div><div class="rule"></div><div class="sectionCaption">УПРАВЛЕНИЕ <span> / </span> ОСНОВНЫЕ ДЕЙСТВИЯ</div><div class="controls"><div><span class="key">→ / D</span> движение вперёд</div><div><span class="key">← / A</span> движение назад</div><div><span class="key">SPACE</span> прыжок / перепрыгнуть собаку</div><div><span class="key">SHIFT</span> спринт</div><div><span class="key">S / ↓</span> присесть · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">J / K / ЛКМ</span> стрелять</div><div><span class="key">F / V</span> удар ближнего боя</div><div><span class="key">B</span> переключить кулаки / боевой нож</div><div><span class="key">H</span> бросить камень для отвлечения</div><div><span class="key">G</span> бросить гранату</div><div><span class="key">R</span> перезарядка</div><div><span class="key">Q</span> сменить оружие · <span class="key">1–7 / NUMPAD 1–7</span> выбрать слот</div><div><span class="key">E</span> открыть / закрыть дверь</div><div><span class="key">X</span> выбросить пустое оружие</div><div><span class="key">F2</span> переключить ретро / полевой HUD</div></div><div class="sectionCaption" style="margin-top:18px">ЗДАНИЯ <span> / </span> ЛЕСТНИЦЫ</div><div class="controls"><div><span class="key">W</span> начать подъём по лестнице</div><div><span class="key">Z</span> быстрый спуск с верхнего этажа</div><div><span class="key">КНОПКА</span> «ЛЕСТНИЦА» — начать переход</div><div><span class="key">КНОПКА</span> «СПУСК ВНИЗ» — спуститься (вертикальный переход)</div></div><div class="sectionCaption" style="margin-top:18px">СОСТОЯНИЕ СНАРЯЖЕНИЯ</div><div class="controls"><div><b>Здоровье:</b> ${player.hp}/${player.maxHp}</div><div><b>Броня:</b> ${Math.round(player.armor)}</div><div><b>Гранаты:</b> ${player.grenades}/2</div><div><b>Оружие:</b> ${weapon.name}</div></div><div class="actions"><button id="resumeBtn">ПРОДОЛЖИТЬ</button><button class="secondary" id="restartBtn">НАЧАТЬ ЗАНОВО</button><button class="secondary" id="menuBtn">ГЛАВНОЕ МЕНЮ</button><button class="secondary" id="pauseSoundBtn">ЗВУК: ${getSoundOn() ? 'ВКЛ' : 'ВЫКЛ'}</button></div><div class="note">Совет: хедшоты наносят двойной урон. Прожекторы могут выдать твоё местоположение врагам. Ubermutant опасен на дистанции и в ближнем бою.</div>`;
      $('resumeBtn').onclick = () => { getGameLifecycle()?.resume?.(); resumeAudio(); el.classList.add('hidden'); };
      $('restartBtn').onclick = startGame;
      $('menuBtn').onclick = () => { getGameLifecycle()?.toMenu?.(); showOverlay('start'); };
      $('pauseSoundBtn').onclick = () => {
        setSoundOn(!getSoundOn());
        $('pauseSoundBtn').textContent = `ЗВУК: ${getSoundOn() ? 'ВКЛ' : 'ВЫКЛ'}`;
      };
    }
  }

  function bindMenu() {
    $('startBtn').onclick = () => startGame('endless');
    if ($('storyBtn')) $('storyBtn').onclick = () => startGame('story');
    $('recordsBtn').onclick = () => showOverlay('records');
    $('soundBtn').onclick = () => {
      setSoundOn(!getSoundOn());
      $('soundBtn').textContent = `ЗВУК: ${getSoundOn() ? 'ВКЛ' : 'ВЫКЛ'}`;
    };
  }

  function startGame(mode = getGameState()?.mode || 'endless') {
    const selectedMode = mode === 'story' ? 'story' : 'endless';
    onStartMode(selectedMode);
    if (windowRef?.matchMedia?.('(pointer:coarse)').matches && screenRef?.orientation?.lock) {
      screenRef.orientation.lock('landscape').catch(() => {});
    }
    getGameLifecycle()?.startNewGame?.();
    $('overlay')?.classList.add('hidden');
    ensureAudio();
    draw();
  }

  function togglePause() {
    const game = getGameState();
    const lifecycle = getGameLifecycle();
    if (game.state === 'playing') {
      game.keys.fire = false;
      if (lifecycle?.pause?.()) { pauseAudio(); showOverlay('paused'); }
    } else if (game.state === 'paused') {
      lifecycle?.resume?.();
      resumeAudio();
      $('overlay')?.classList.add('hidden');
    }
  }

  return Object.freeze({ showOverlay, bindMenu, startGame, togglePause });
}

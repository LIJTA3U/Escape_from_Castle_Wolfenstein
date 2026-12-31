import { DISTANCE_MILESTONES } from '../progression/progression-system.js';
import { hasCampaignProgress } from '../story/campaign-save.js';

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
  'Тяжёлые враги опасны на ближней дистанции: сохраняй пространство и используй укрытия, чтобы выиграть время',
  'Если Бласковиц покинул казематы, держись внешнего периметра и ищи безопасный путь к реке'
]);

const ACHIEVEMENT_ICON_GLYPHS = Object.freeze({
  first_headshot: '◎', sniffer_hunter: '♨', uber_slayer: '⚔', relic_seeker: '◆',
  high_ground: '⛰', dogcatcher: '♞', turret_silencer: '⌖', mg42_nest_destroyed: '⚙', run_100_kills: '☠', tesla_saboteur: 'ϟ',
  radio_silencer: '⌁', ss_knife_kill: '†', shield_breaker: '⛨', full_arsenal: '▤',
  untouchable: '◇', keep_treasure: '♜', secret_archive: '▣', geist_hunter: '☾',
  scribe_slayer: '✥', rocket_cutter: '➶', chapter1_complete: 'Ⅰ',
  first_mile: '↗', deep_push: '⇢', long_march: '⇶', black_sun_route: '◉', beyond_the_front: '↠'
});

function achievementDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ru-RU');
}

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
  getCampaignSave = () => ({}),
  onNewCampaign = () => {},
  showIntro = () => false,
  ensureAudio = () => {},
  pauseAudio = () => {},
  resumeAudio = () => {},
  setInputLock = () => {},
  draw = () => {},
  onStartMode = () => {},
  onModeChanged = () => {},
  onAfterStart = () => {},
  onGameplayStarted = () => {},
  onMenuMusicRequested = () => {}
} = {}) {
  if (!documentRef?.getElementById || typeof getGameState !== 'function' ||
      !recordSystem || !progressionSystem || !Array.isArray(weapons)) {
    throw new TypeError('MenuController is missing required dependencies');
  }

  const $ = id => documentRef.getElementById(id);
  let startTipIndex = 0;
  let archiveReturnState = 'mainMenu';
  let archiveSection = 'achievements';
  let recordsFilter = 'all';
  let startInProgress = false;
  let diagnosticVisible = false;
  let lastStartRequest = { mode: 'endless', options: {} };

  function showOverlay(kind, runResult = null) {
    const game = getGameState();
    if (kind === 'start' || kind === 'gameover') pauseAudio();
    if (kind === 'records' && archiveReturnState === 'pauseMenu') setInputLock(true);
    if (kind === 'paused') setInputLock(false);
    const el = $('overlay');
    const panel = $('menuPanel');
    if (!el || !panel) return;
    el.classList.remove('hidden');
    el.classList.toggle('pcMenuOverlay', kind === 'start');
    el.classList.toggle('archiveOverlay', kind === 'records');
    panel.className = kind === 'start' ? 'pcMainMenu'
      : kind === 'records' ? 'archiveScreen'
        : `panel ${kind}Panel`;
    if (kind !== 'diagnostics') diagnosticVisible = false;

    if (kind === 'start') {
      const save = getCampaignSave() || {};
      const hasStoryProgress = hasCampaignProgress(save);
      const campaignStatus = save.ending?.chapterComplete ? 'Глава I завершена'
        : hasStoryProgress ? 'Последний прогресс сохранён'
          : 'Кампания не начата';
      panel.innerHTML = `
       <aside class="pcMenuRail">
        <img class="pcMenuLogo" src="${new URL('../../../assets/ui/escape-from-castle-wolfenstein-logo.svg?v=4.76.0', import.meta.url).href}" alt="Escape from Castle Wolfenstein">
        <div class="pcMenuBuild">PC FIELD EDITION<br>FIELD BUILD 4.76.0 · STORY BUILD</div>
        <nav class="pcMenuNav" aria-label="Главное меню">
         <button id="continueStoryBtn" ${hasStoryProgress ? '' : 'disabled'}><span class="menuNavIcon">▶</span><span>ПРОДОЛЖИТЬ КАМПАНИЮ</span></button>
         <button id="newCampaignBtn"><span class="menuNavIcon">✦</span><span>НОВАЯ КАМПАНИЯ</span></button>
         <button id="startBtn"><span class="menuNavIcon">∞</span><span>БЕСКОНЕЧНЫЙ РЕЖИМ</span></button>
         <button id="recordsBtn"><span class="menuNavIcon">▤</span><span>АРХИВ ОПЕРАТИВНИКА</span></button>
         <button id="soundBtn"><span class="menuNavIcon">♫</span><span>ЗВУК: ${getSoundOn() ? 'ВКЛЮЧЁН' : 'ВЫКЛЮЧЕН'}</span></button>
        </nav>
        <section class="pcMenuTools" aria-label="Справочные разделы">
         <div class="pcMenuToolsActions">
          <button id="controlsToggleBtn" class="pcMenuToolButton" type="button" aria-expanded="false" aria-controls="controlsPanel">
           <span class="pcMenuToolIcon" aria-hidden="true">⌨</span><strong>УПРАВЛЕНИЕ И КЛАВИШИ</strong><small>Показать раскладку управления</small>
          </button>
          <button id="helpOpenBtn" class="pcMenuToolButton" type="button" aria-haspopup="dialog" aria-controls="fieldHelpDialog">
           <span class="pcMenuToolIcon" aria-hidden="true">▤</span><strong>ОТКРЫТЬ СПРАВКУ</strong><small>Цели, тактика и игровые системы</small>
          </button>
          <button id="introReplayBtn" class="pcMenuToolButton pcMenuToolButton--comic" type="button">
           <span class="pcMenuToolIcon" aria-hidden="true">▧</span><strong>ВСТУПИТЕЛЬНЫЙ КОМИКС</strong><small>Повторить историю побега</small>
          </button>
         </div>
         <div id="controlsPanel" class="pcControlsPanel" hidden>
          <div class="controls">
           <div><span class="key">→ / D</span> вперёд</div><div><span class="key">← / A</span> назад</div>
           <div><span class="key">SPACE</span> прыжок / спрыгнуть с платформы</div><div><span class="key">SHIFT</span> спринт</div>
           <div><span class="key">S / ↓</span> присесть</div><div><span class="key">W / Z</span> подъём / спуск по лестнице</div>
           <div><span class="key">J / K / ЛКМ</span> стрельба</div><div><span class="key">F / V</span> ближний бой / оттолкнуть собаку</div>
           <div><span class="key">B</span> переключить кулаки / нож</div><div><span class="key">H</span> бросить камень</div>
           <div><span class="key">1–7</span> выбрать оружие</div><div><span class="key">Q</span> следующее оружие</div>
           <div><span class="key">E</span> дверь / сундук / сюжетное взаимодействие</div><div><span class="key">C</span> выглянуть из укрытия</div>
           <div><span class="key">R</span> перезарядка</div><div><span class="key">G</span> граната</div>
           <div><span class="key">ESC</span> пауза</div><div><span class="key">T</span> рестарт забега</div>
           <div><span class="key">F2</span> полевой / ретро HUD</div><div><span class="key">F3</span> Canvas / Sprite Player</div>
          </div>
         </div>
         <div class="mobileTouchGuide" aria-label="Управление на телефоне">
          <b>УПРАВЛЕНИЕ НА ТЕЛЕФОНЕ</b>
          <span>Левый джойстик — движение.</span>
          <span>Нажми на игровое поле — оружие наведётся на точку и выстрелит; веди палец, чтобы менять прицел.</span>
          <span>Кнопки справа — действия. Пауза — слева сверху.</span>
         </div>
        </section>
        <div class="pcMenuRailFooter">ЛОКАЛЬНЫЕ СОХРАНЕНИЯ<br>CAMPAIGN + GLOBAL PROGRESSION</div>
       </aside>
       <main class="pcMenuMain">
        <div class="pcMenuTopline"><span>TACTICAL OPERATIONS INTERFACE</span><b>17 MAR 1943 · CASTLE WOLFENSTEIN</b></div>
        <section class="pcMenuHero">
         <span class="pcMenuHeroTag">CLASSIFIED · CHAPTER I</span>
         <div class="pcMenuKicker">ГЛАВА I · ПОБЕГ ИЗ ЗАМКА</div>
         <h1>ESCAPE FROM<br><em>CASTLE WOLFENSTEIN</em></h1>
         <p>Б.Дж. Бласковиц вырвался из казематов замка, но путь к отходу ещё не открыт. Тревога, патрули и неизвестный маршрут через долину отделяют его от Сопротивления.</p>
        </section>
        <div class="pcMenuColumns">
         <section class="pcMenuBrief">
          <div class="pcSectionLabel">СЮЖЕТ · ГЛАВА I</div>
          <p>Мёртвая голова готовит запуск ракеты V2 с химической боеголовкой по Лондону. Бласковиц должен добраться до главного пункта управления Totenkopf, сорвать запуск, пережить полную тревогу, эвакуироваться через внешний периметр и пересечь реку. На лесопилке его ждёт Людвиг Кесслер — участник Сопротивления и бывший журналист, связанный с ячейкой «Крейзау».</p>
          <p class="campaignSaveStatus" aria-live="polite">${campaignStatus}</p>
         </section>
         <section class="pcMenuFeatures">
          <div class="pcSectionLabel">ОСОБЕННОСТИ ИГРЫ</div>
          <div class="pcFeatureRow"><span class="pcFeatureIcon">⌖</span><span><b>СТЕЛС И ВОСПРИЯТИЕ</b>Шум, видимость, укрытия, патрули и локальная радиокоординация</span></div>
          <div class="pcFeatureRow"><span class="pcFeatureIcon">⚙</span><span><b>АВТОРСКИЙ КОМПЛЕКС TOTENKOPF</b>Четыре специализированных корпуса, V2, Tesla и радиоцентр</span></div>
          <div class="pcFeatureRow"><span class="pcFeatureIcon">⚡</span><span><b>ОПАСНЫЕ ПРОТИВНИКИ</b>Geist, мутанты, турели, элитные отряды и Нюхач</span></div>
          <div class="pcFeatureRow"><span class="pcFeatureIcon">▧</span><span><b>СПРАЙТЫ И CANVAS</b>Полевой и ретро HUD, два режима отображения игрока</span></div>
         </section>
        </div>
        <section id="fieldHelpDialog" class="pcHelpDialog" hidden>
         <article class="pcHelpCard" role="dialog" aria-modal="true" aria-labelledby="fieldHelpTitle">
          <header class="pcHelpHeader"><div><span>FIELD MANUAL · CHAPTER I</span><h2 id="fieldHelpTitle">СПРАВКА ОПЕРАТИВНИКА</h2></div><button id="helpCloseBtn" type="button">ЗАКРЫТЬ</button></header>
          <div class="pcHelpBody">
           <section><h3>ЗАДАЧА ОПЕРАЦИИ</h3><p>Покинуть внешний периметр замка, добраться до комплекса Тотенкопф, сорвать запуск V2 с химической боеголовкой, выбраться к реке и найти связного Людвига Кесслера у лесопилки.</p></section>
           <section><h3>СКРЫТНОСТЬ И ОБНАРУЖЕНИЕ</h3><p>Шум выстрелов, шагов по стеклу и разрушения привлекает патрули. Прожекторы увеличивают заметность. Приседание, укрытия и тень снижают вероятность обнаружения; брошенный камень отвлекает часовых.</p></section>
           <section><h3>БОЙ И СНАРЯЖЕНИЕ</h3><p>Хедшоты наносят повышенный урон. Следи за боезапасом и перезарядками, используй гранаты против групп и не подпускай тяжёлых противников на ближнюю дистанцию.</p></section>
           <section><h3>МИР И ВЗАИМОДЕЙСТВИЕ</h3><p>Клавиша E используется для дверей, контейнеров и сюжетных объектов. Лестницы, окна, разрушимые укрытия и альтернативные маршруты позволяют менять путь через здания и периметр. На обходных платформах нажми S/↓ + SPACE, чтобы спрыгнуть вниз, не возвращаясь к лестнице.</p></section>
           <section><h3>ВЕРТИКАЛЬНОЕ ПЕРЕМЕЩЕНИЕ</h3><p>W начинает подъём по лестнице, Z — спуск с верхнего этажа. SPACE выполняет обычный прыжок. На ступенях вышек и обходных галереях S/↓ + SPACE позволяет безопасно сбросить высоту; после приземления управление возвращается автоматически.</p></section>
           <section><h3>ОРУЖИЕ И БОЕПРИПАСЫ</h3><p>Цифры 1–7 выбирают слот оружия, Q переключает следующее доступное оружие, R перезаряжает магазин. PANZERFAUST и Rail Cannon имеют ограниченный боезапас: сохраняй их для тяжёлых целей и бронированных объектов. Tesla Gun эффективна по группам и механическим целям.</p></section>
           <section><h3>ЗДОРОВЬЕ И ВЫЖИВАНИЕ</h3><p>Броня принимает часть входящего урона, но не заменяет здоровье. Аптечки и боеприпасы могут находиться на верхних платформах и в тайниках. Не стой под прожектором после обнаружения: патруль может передать тревогу по радио.</p></section>
           <section><h3>СОХРАНЕНИЯ И ДОСТИЖЕНИЯ</h3><p>В Story Mode контрольные точки сохраняют положение и локальное состояние мира. Continue Campaign восстанавливает последнюю записанную точку. Достижения и рекорды хранятся отдельно от сохранения кампании и не сбрасываются при новой кампании.</p></section>
           <section><h3>РЕЖИМЫ</h3><p>Сюжетная кампания сохраняет контрольные точки и состояние заданий. Бесконечный режим — отдельный забег на дистанцию и результат. Глобальные достижения доступны из меню и паузы.</p></section>
          </div>
         </article>
        </section>
        <footer class="pcMenuFooter"><span>ENDLESS MODE · DEFAULT MODE</span><span>STORY MODE · CHAPTER I</span><span>BUILD 4.76.0</span></footer>
       </main>`;
      bindMenu();
      onMenuMusicRequested();
      $('continueStoryBtn')?.addEventListener('click', () => startGame('story', { continueCampaign: true }));
      $('newCampaignBtn')?.addEventListener('click', () => startGame('story', { newCampaign: true }));
      $('introReplayBtn')?.addEventListener('click', () => showIntroFromMenu());
    }

    if (kind !== 'start') el.classList.remove('pcMenuOverlay');

    if (kind === 'records') {
      const records = recordSystem.getRecords();
      const achievements = progressionSystem.getAchievements();
      const progress = progressionSystem.getProgress();
      const sortedRecords = [...records].sort((a, b) => b.score - a.score || b.distance - a.distance);
      const bestScore = sortedRecords[0]?.score ?? 0;
      const bestDistance = Math.max(
        Number(progress.furthestDistance) || 0,
        sortedRecords.reduce((best, item) => Math.max(best, Number(item.distance) || 0), 0)
      );
      const achievementPercent = Math.round(progress.unlockedCount / Math.max(1, progress.totalAchievements) * 100);
      const achievementMarkup = item => {
        const glyph = ACHIEVEMENT_ICON_GLYPHS[item.id] || '✦';
        const date = achievementDate(item.date);
        return `<article class="archiveAchievementCard ${item.unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="archiveAchievementGlyph" aria-hidden="true">${glyph}</div>
          <div class="archiveAchievementCopy">
            <div class="archiveAchievementState">${item.unlocked ? 'ЗАПИСЬ ПОДТВЕРЖДЕНА' : 'ЗАПИСЬ ЗАСЕКРЕЧЕНА'}</div>
            <h3>${item.title}</h3>
            <p>${item.description}</p>
            <small>${item.unlocked ? `ПОЛУЧЕНО · ${date || 'ДАТА НЕ СОХРАНЕНА'}` : 'УСЛОВИЕ НЕ ВЫПОЛНЕНО'}</small>
          </div>
          <span class="archiveAchievementStamp" aria-hidden="true">${item.unlocked ? '✓' : '—'}</span>
        </article>`;
      };
      const recordRows = sortedRecords.map((record, index) => `
        <article class="archiveRecordCard">
          <div class="archiveRecordRank">${String(index + 1).padStart(2, '0')}</div>
          <div class="archiveRecordMain">
            <span>БОЕВОЙ РЕЗУЛЬТАТ</span>
            <strong>${record.score.toLocaleString('ru-RU')} <small>ОЧКОВ</small></strong>
            <small>${record.distance.toLocaleString('ru-RU')} м · ${achievementDate(record.date) || 'ДАТА НЕ СОХРАНЕНА'}</small>
          </div>
          <div class="archiveRecordDistance"><b>${record.distance.toLocaleString('ru-RU')}</b><span>МЕТРОВ</span></div>
        </article>`).join('');

      const renderAchievementList = filter => {
        const selected = filter === 'unlocked' ? achievements.filter(item => item.unlocked)
          : filter === 'locked' ? achievements.filter(item => !item.unlocked)
            : [...achievements].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
        const achievementList = $('achievementList');
        if (achievementList) {
          achievementList.innerHTML = selected.map(achievementMarkup).join('') ||
            '<div class="archiveEmptyState">В ЭТОМ РАЗДЕЛЕ ПОКА НЕТ ЗАПИСЕЙ</div>';
        }
        for (const button of panel.querySelectorAll('[data-achievement-filter]')) {
          const active = button.dataset.achievementFilter === filter;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', String(active));
        }
        recordsFilter = filter;
      };

      const returnLabel = archiveReturnState === 'pauseMenu' ? 'В ПАУЗУ' : 'ГЛАВНОЕ МЕНЮ';
      const hasPauseReturn = archiveReturnState === 'pauseMenu';
      panel.innerHTML = `
        <header class="archiveTopbar">
          <div class="archiveBrand">
            <span class="archiveBrandEmblem" aria-hidden="true">⌖</span>
            <div><small>FIELD OPERATIONS · PERSONNEL FILE</small><strong>АРХИВ ОПЕРАТИВНИКА</strong></div>
          </div>
          <div class="archiveTopStatus"><i></i><span>ЛИЧНОЕ ДЕЛО · ЛОКАЛЬНЫЙ ПРОФИЛЬ</span></div>
          <div class="archiveTopActions">
            <button class="archiveActionButton secondary" id="archiveBackBtn" type="button">${returnLabel}</button>
            ${hasPauseReturn ? '<button class="archiveActionButton archiveContinueButton" id="archiveContinueBtn" type="button">ПРОДОЛЖИТЬ ИГРУ</button>' : ''}
          </div>
        </header>
        <div class="archiveLayout">
          <aside class="archiveSidebar" aria-label="Профиль и навигация архива">
            <section class="archiveProfileCard">
              <div class="archiveProfileEmblem" aria-hidden="true"><span>W</span><i></i></div>
              <div class="archiveProfileName"><small>ОПЕРАТИВНИК · 001</small><strong>Б.ДЖ. БЛАСКОВИЦ</strong><span>ОПЕРАЦИЯ: ВОЛЬФЕНШТАЙН</span></div>
            </section>
            <section class="archiveProfileStats" aria-label="Личные показатели">
              <div><small>ЛУЧШИЙ СЧЁТ</small><strong>${bestScore.toLocaleString('ru-RU')}</strong><span>ОЧКОВ</span></div>
              <div><small>МАКСИМАЛЬНАЯ ДИСТАНЦИЯ</small><strong>${bestDistance.toLocaleString('ru-RU')}</strong><span>МЕТРОВ</span></div>
              <div><small>УБИЙСТВА ЗА ВСЁ ВРЕМЯ</small><strong>${Math.max(0, Math.floor(Number(progress.totalKills) || 0)).toLocaleString('ru-RU')}</strong><span>ПРОТИВНИКОВ</span></div>
              <div><small>ДОСТИЖЕНИЯ</small><strong>${progress.unlockedCount}<span> / ${progress.totalAchievements}</span></strong><span>${achievementPercent}% ВЫПОЛНЕНО</span></div>
            </section>
            <div class="archiveProgressTrack" aria-label="Прогресс достижений ${achievementPercent}%"><i style="width:${achievementPercent}%"></i></div>
            <nav class="archiveSectionNav" aria-label="Разделы архива">
              <button type="button" data-archive-section="achievements" aria-pressed="true"><span>✦</span> ДОСТИЖЕНИЯ <b>${progress.unlockedCount}</b></button>
              <button type="button" data-archive-section="records" aria-pressed="false"><span>▤</span> ЛИЧНЫЕ РЕКОРДЫ <b>${sortedRecords.length}</b></button>
            </nav>
            <div class="archiveSidebarFooter"><span>СОХРАНЕНИЕ ПРОФИЛЯ</span><b>ЛОКАЛЬНО · АКТИВНО</b></div>
          </aside>
          <main class="archiveMain">
            <div class="archiveMainHeading">
              <div><span class="archiveEyebrow">PERSONAL COMBAT DOSSIER / 1943</span>
                <h1 id="archiveHeading">ДОСТИЖЕНИЯ</h1>
                <p id="archiveDescription">Подтверждённые операции, испытания и личные заслуги оперативника</p>
              </div>
              <div class="archiveHeadingCount"><strong>${achievementPercent}%</strong><span>ОБЩИЙ ПРОГРЕСС</span></div>
            </div>
            <div class="archiveSectionToolbar">
              <div class="archiveFilterLabel">ФИЛЬТР ДОСТИЖЕНИЙ</div>
              <nav class="achievementFilters" aria-label="Фильтр достижений">
                <button type="button" data-achievement-filter="all" aria-pressed="true">ВСЕ</button>
                <button type="button" data-achievement-filter="unlocked" aria-pressed="false">ОТКРЫТЫЕ</button>
                <button type="button" data-achievement-filter="locked" aria-pressed="false">НЕ ОТКРЫТЫЕ</button>
              </nav>
            </div>
            <section class="archiveContentPane" id="archiveAchievementsPane" aria-label="Список достижений">
              <div class="archiveAchievementGrid" id="achievementList" aria-live="polite"></div>
            </section>
            <section class="archiveContentPane archiveRecordsPane" id="archiveRecordsPane" aria-label="Личные рекорды" hidden>
              <div class="archiveRecordsIntro"><span>PERSONAL BESTS / VERIFIED RUNS</span><p>Результаты, сохранённые игровым архивом. Пустые записи не создаются.</p></div>
              <div class="archiveRecordList">${recordRows || '<div class="archiveEmptyState">ЛИЧНЫЕ РЕКОРДЫ ПОКА НЕ ЗАПИСАНЫ. ЗАВЕРШИ ЗАБЕГ, ЧТОБЫ ПОЯВИЛАСЬ ПЕРВАЯ ЗАПИСЬ.</div>'}</div>
            </section>
            <footer class="archiveFooter"><span>ESCAPE FROM CASTLE WOLFENSTEIN</span><span>ПЕРСОНАЛЬНЫЙ АРХИВ · ${progress.unlockedCount} / ${progress.totalAchievements}</span></footer>
          </main>
        </div>`;

      const achievementsPane = $('archiveAchievementsPane');
      const recordsPane = $('archiveRecordsPane');
      const filterToolbar = panel.querySelector('.archiveSectionToolbar');
      const heading = $('archiveHeading');
      const description = $('archiveDescription');
      const setArchiveSection = section => {
        archiveSection = section === 'records' ? 'records' : 'achievements';
        const showingAchievements = archiveSection === 'achievements';
        if (achievementsPane) achievementsPane.hidden = !showingAchievements;
        if (recordsPane) recordsPane.hidden = showingAchievements;
        if (filterToolbar) filterToolbar.hidden = !showingAchievements;
        if (heading) heading.textContent = showingAchievements ? 'ДОСТИЖЕНИЯ' : 'ЛИЧНЫЕ РЕКОРДЫ';
        if (description) description.textContent = showingAchievements
          ? 'Подтверждённые операции, испытания и личные заслуги оперативника'
          : 'Лучшие результаты завершённых забегов и максимальная пройденная дистанция';
        for (const button of panel.querySelectorAll('[data-archive-section]')) {
          const active = button.dataset.archiveSection === archiveSection;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', String(active));
        }
      };
      renderAchievementList(recordsFilter);
      setArchiveSection(archiveSection);
      panel.querySelectorAll('[data-archive-section]').forEach(button =>
        button.addEventListener('click', () => setArchiveSection(button.dataset.archiveSection)));
      panel.querySelectorAll('[data-achievement-filter]').forEach(button =>
        button.addEventListener('click', () => renderAchievementList(button.dataset.achievementFilter)));

      $('archiveBackBtn').onclick = () => {
        if (archiveReturnState === 'pauseMenu') { setInputLock(false); showOverlay('paused'); return; }
        getGameLifecycle()?.toMenu?.();
        pauseAudio();
        showOverlay('start');
      };
      $('archiveContinueBtn')?.addEventListener('click', () => {
        if (getGameState()?.state !== 'paused') return;
        setInputLock(false);
        const resumed = getGameLifecycle()?.resume?.();
        if (resumed !== true) { setInputLock(true); return; }
        resumeAudio();
        $('overlay')?.classList.add('hidden');
      });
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
      panel.innerHTML = `<div class="menuTopline"><span>FIELD DOSSIER / CASUALTY REPORT</span><span class="menuSerial">OPERATION ASHEN PERIMETER · 4.76.0</span></div><div class="kicker">SIGNAL LOST / RUN TERMINATED</div><h1 class="logo">MISSION <span>FAILED</span></h1><div class="subtitle">Бласковиц пал, пытаясь покинуть окрестности замка. Оперативный отчёт сохранён в архиве.</div><div class="recordSummary gameoverSummary"><div><small>ДИСТАНЦИЯ</small><b>${Math.floor(game.distance).toLocaleString('ru-RU')}</b><span>метров</span></div><div><small>РЕЗУЛЬТАТ</small><b>${Math.floor(game.score).toLocaleString('ru-RU')}</b><span>очков</span></div><div><small>УБИЙСТВА</small><b>${Math.floor(Math.max(0, Number(game.runKills) || 0)).toLocaleString('ru-RU')}</b><span>противников за забег</span></div></div><div class="recordBestLine"><span>ЛУЧШИЙ СЧЁТ</span><b>${(records[0]?.score || 0).toLocaleString('ru-RU')}</b><i></i><span>РЕКОРД ДИСТАНЦИИ</span><b>${bestDistance.toLocaleString('ru-RU')} м</b></div><div class="sectionCaption">ИСТОРИЯ ЗАБЕГОВ <span> / </span> ПОСЛЕДНИЕ РЕЗУЛЬТАТЫ</div><div class="recordList gameoverRecords">${topRows || '<div class="emptyState">ПОКА НЕТ СОХРАНЁННЫХ РЕКОРДОВ</div>'}</div><div class="actions"><button id="startBtn">ПОВТОРИТЬ ЗАБЕГ</button><button class="secondary" id="menuBtn">В МЕНЮ</button></div>`;
      $('startBtn').onclick = () => {
        const request = lastStartRequest || { mode: game?.mode === 'story' ? 'story' : 'endless', options: {} };
        if (request.mode === 'story') startGame('story', { continueCampaign: true });
        else startGame('endless', request.options || {});
      };
      $('menuBtn').onclick = () => { getGameLifecycle()?.toMenu?.(); showOverlay('start'); };
    }

    if (kind === 'chapterComplete') {
      const save = getCampaignSave() || {};
      const achievements = progressionSystem.getAchievements().filter(item => item.unlocked &&
        ['chapter1_complete', 'rocket_cutter', 'geist_hunter'].includes(item.id));
      const achievementRows = achievements.map(item => `<div class="chapterResultAchievement"><b>${item.title}</b><span>${item.description}</span></div>`).join('');
      const objectiveRows = [
        ['V2 · запуск предотвращён', save.main?.rocketLaunchPrevented === true],
        ['Генератор Tesla', save.optional?.teslaGeneratorDestroyed === true],
        ['Радиоцентр', save.optional?.radioCentreDestroyed === true],
        ['Внешний периметр', save.escape?.outerCompoundReached === true],
        ['Переправа через реку', save.escape?.riverCrossed === true],
        ['Встреча с Кесслером', save.ending?.kesslerScenePlayed === true]
      ].map(([label, done]) => `<div class="chapterResultRow ${done ? 'is-complete' : ''}"><span>${label}</span><b>${done ? 'ВЫПОЛНЕНО' : 'НЕ ВЫПОЛНЕНО'}</b></div>`).join('');
      const checkpointLabels = {
        'totenkopf-main-control-room': 'Главный пункт управления',
        'totenkopf-emergency-evacuation': 'Аварийная эвакуация',
        'totenkopf-outer-compound': 'Внешний периметр',
        'river-approach': 'Подход к реке',
        'river-opposite-bank': 'Противоположный берег',
        'sawmill-arrival': 'Лесопилка'
      };
      const checkpoint = checkpointLabels[save.checkpointId] || 'Контрольные точки сохранены';
      panel.innerHTML = `<div class="menuTopline"><span>FIELD DOSSIER / CHAPTER DEBRIEF</span><span class="menuSerial">OPERATION WOLFENSTEIN · 4.76.0</span></div><div class="kicker">MISSION RECORD · CHAPTER I</div><h1 class="logo">ГЛАВА I <span>ЗАВЕРШЕНА</span></h1><div class="subtitle">Кесслер принял документы. Встреча состоялась, а сведения о ракетной базе переданы человеку, которому доверял Ричард Уэсли. Дальнейшая операция пока не входит в эту версию кампании.</div><div class="chapterResultSection"><div class="sectionCaption">ИТОГИ ОПЕРАЦИИ <span> / </span> ОБЪЕКТИВЫ</div><div class="chapterResultList">${objectiveRows}</div></div><div class="chapterResultSection"><div class="sectionCaption">КОНТРОЛЬНЫЕ ТОЧКИ <span> / </span> ПОСЛЕДНЯЯ ЗАПИСЬ</div><div class="chapterResultCheckpoint">${checkpoint}</div></div><div class="chapterResultSection"><div class="sectionCaption">ПОЛУЧЕННЫЕ ДОСТИЖЕНИЯ <span> / </span> АРХИВ</div><div class="chapterResultAchievements">${achievementRows || '<div class="emptyState">Новые достижения не получены.</div>'}</div></div><div class="subtitle chapterNextNotice">Следующая глава ещё не реализована. Можно вернуться в главное меню или начать первую главу заново.</div><div class="actions chapterCompleteActions"><button id="chapterContinueBtn" disabled title="Следующая глава пока не реализована">СЛЕДУЮЩАЯ ГЛАВА · НЕДОСТУПНА</button><button class="secondary" id="chapterNewBtn">НОВАЯ КАМПАНИЯ</button><button class="secondary" id="chapterMenuBtn">В ГЛАВНОЕ МЕНЮ</button></div>`;
      $('chapterNewBtn').onclick = () => startGame('story', { newCampaign: true });
      $('chapterMenuBtn').onclick = () => { getGameLifecycle()?.toMenu?.(); pauseAudio(); showOverlay('start'); };
    }

    if (kind === 'paused') {
      const player = game.player;
      const weapon = weapons[game.weaponIndex];
      panel.innerHTML = `<div class="menuTopline"><span>FIELD DOSSIER / PAUSED</span><span class="menuSerial">OPERATION ASHEN PERIMETER · 4.76.0</span></div><div class="kicker">COMBAT STATUS · ${Math.floor(game.distance)} M · SCORE ${Math.floor(game.score)}</div><h1 class="logo">ПАУ<span>ЗА</span></h1><div class="subtitle">Отход приостановлен. Проверь управление и выбери дальнейшее действие.</div><div class="mobileTouchGuide mobileTouchGuide--pause" aria-label="Управление на телефоне"><b>УПРАВЛЕНИЕ НА ТЕЛЕФОНЕ</b><span>Левый джойстик — движение. Нажатие по игровой области — навести оружие и выстрелить; перетаскивание пальца меняет прицел.</span><span>Кнопки справа — прыжок, присед, действия и смена оружия. Пауза — кнопка в верхнем левом углу.</span></div><div class="rule"></div><div class="sectionCaption">УПРАВЛЕНИЕ <span> / </span> ОСНОВНЫЕ ДЕЙСТВИЯ</div><div class="controls"><div><span class="key">→ / D</span> движение вперёд</div><div><span class="key">← / A</span> движение назад</div><div><span class="key">SPACE</span> прыжок / спрыгнуть с платформы</div><div><span class="key">SHIFT</span> спринт</div><div><span class="key">S / ↓</span> присесть · <span class="key">C</span> выглянуть из укрытия</div><div><span class="key">J / K / ЛКМ</span> стрелять</div><div><span class="key">F / V</span> удар ближнего боя</div><div><span class="key">B</span> переключить кулаки / боевой нож</div><div><span class="key">H</span> бросить камень для отвлечения</div><div><span class="key">G</span> бросить гранату</div><div><span class="key">R</span> перезарядка</div><div><span class="key">Q</span> сменить оружие · <span class="key">1–7 / NUMPAD 1–7</span> выбрать слот</div><div><span class="key">E</span> открыть / закрыть дверь</div><div><span class="key">X</span> бросить текущее оружие</div><div><span class="key">F2</span> переключить ретро / полевой HUD</div></div><div class="sectionCaption" style="margin-top:18px">ЗДАНИЯ <span> / </span> ЛЕСТНИЦЫ</div><div class="controls"><div><span class="key">W</span> начать подъём по лестнице</div><div><span class="key">Z</span> быстрый спуск с верхнего этажа</div><div><span class="key">КНОПКА</span> «ЛЕСТНИЦА» — начать переход</div><div><span class="key">КНОПКА</span> «СПУСК ВНИЗ» — спуститься (вертикальный переход)</div></div><div class="sectionCaption" style="margin-top:18px">СОСТОЯНИЕ СНАРЯЖЕНИЯ</div><div class="controls"><div><b>Здоровье:</b> ${player.hp}/${player.maxHp}</div><div><b>Броня:</b> ${Math.round(player.armor)}</div><div><b>Гранаты:</b> ${player.grenades}/2</div><div><b>Оружие:</b> ${weapon.name}</div></div><div class="actions"><button id="resumeBtn">ПРОДОЛЖИТЬ</button><button class="secondary" id="restartBtn">НАЧАТЬ ЗАНОВО</button><button class="secondary" id="pauseAchievementsBtn">ДОСТИЖЕНИЯ</button><button class="secondary" id="menuBtn">ГЛАВНОЕ МЕНЮ</button><button class="secondary" id="pauseSoundBtn">ЗВУК: ${getSoundOn() ? 'ВКЛ' : 'ВЫКЛ'}</button></div><div class="note">Совет: хедшоты наносят двойной урон. Прожекторы могут выдать твоё местоположение врагам. Ubermutant опасен на дистанции и в ближнем бою.</div>`;
      $('resumeBtn').onclick = () => { getGameLifecycle()?.resume?.(); resumeAudio(); el.classList.add('hidden'); };
      $('restartBtn').onclick = startGame;
      $('pauseAchievementsBtn').onclick = () => { archiveReturnState = 'pauseMenu'; archiveSection = 'achievements'; recordsFilter = 'all'; showOverlay('records'); };
      $('menuBtn').onclick = () => { getGameLifecycle()?.toMenu?.(); showOverlay('start'); };
      $('pauseSoundBtn').onclick = () => {
        setSoundOn(!getSoundOn());
        $('pauseSoundBtn').textContent = `ЗВУК: ${getSoundOn() ? 'ВКЛ' : 'ВЫКЛ'}`;
      };
    }
  }

  function showIntroFromMenu() {
    showIntro();
    showOverlay('start');
  }

  function bindMenu() {
    $('controlsToggleBtn')?.addEventListener('click', event => {
      const button = event.currentTarget;
      const controls = $('controlsPanel');
      if (!controls) return;
      const expanded = button.getAttribute('aria-expanded') === 'true';
      controls.hidden = expanded;
      button.setAttribute('aria-expanded', String(!expanded));
      button.classList.toggle('is-expanded', !expanded);
    });
    $('helpOpenBtn')?.addEventListener('click', () => {
      const dialog = $('fieldHelpDialog');
      if (!dialog) return;
      dialog.hidden = false;
      $('helpCloseBtn')?.focus?.({ preventScroll: true });
    });
    $('helpCloseBtn')?.addEventListener('click', () => {
      const dialog = $('fieldHelpDialog');
      if (!dialog) return;
      dialog.hidden = true;
      $('helpOpenBtn')?.focus?.({ preventScroll: true });
    });
    $('startBtn')?.addEventListener('click', () => startGame('endless'));
    $('recordsBtn')?.addEventListener('click', () => { archiveReturnState = 'mainMenu'; archiveSection = 'achievements'; recordsFilter = 'all'; showOverlay('records'); });
    $('soundBtn')?.addEventListener('click', () => {
      setSoundOn(!getSoundOn());
      $('soundBtn').innerHTML = `<span class="menuNavIcon">♫</span><span>ЗВУК: ${getSoundOn() ? 'ВКЛЮЧЁН' : 'ВЫКЛЮЧЕН'}</span>`;
    });
  }

  function showDiagnostic({ stage = 'runtime', error = null, userMessage = '' } = {}) {
    if (diagnosticVisible) return false;
    diagnosticVisible = true;
    const lifecycle = getGameLifecycle();
    if (getGameState()?.state === 'playing') lifecycle?.pause?.();
    pauseAudio();
    const technical = error instanceof Error ? error.message : String(error ?? 'Unknown error');
    const stageLabels = {
      'mode-selection': 'Выбор режима',
      'new-campaign-reset': 'Сброс новой кампании',
      'run-session-reset': 'Создание игровой сессии',
      'checkpoint-restore': 'Восстановление сохранения',
      'state-transition': 'Переход в игровой режим',
      'first-render': 'Первый кадр игры',
      'runtime': 'Игровой процесс',
      'resource-load': 'Загрузка ресурса',
      'module-registration': 'Регистрация модулей',
      'composition-root': 'Создание игрового runtime'
    };
    const friendly = userMessage || ({
      'mode-selection': 'Не удалось подготовить выбранный игровой режим.',
      'new-campaign-reset': 'Не удалось начать новую кампанию. Существующее сохранение не продолжено.',
      'run-session-reset': 'Не удалось подготовить игровую сессию. Проверьте диагностику запуска.',
      'checkpoint-restore': 'Не удалось восстановить контрольную точку. Кампания не была запущена с пустым состоянием.',
      'state-transition': 'Игра не смогла перейти из меню в игровой режим.',
      'first-render': 'Игровой мир не удалось отобразить. Запуск остановлен.',
      'resource-load': 'Не удалось загрузить игровой ресурс.',
      'runtime': 'Во время работы игры произошла ошибка. Симуляция приостановлена.'
    }[stage] || 'Игра обнаружила ошибку запуска или выполнения.');
    const panel = $('menuPanel');
    const overlay = $('overlay');
    if (!panel || !overlay) return false;
    overlay.classList.remove('hidden', 'pcMenuOverlay', 'archiveOverlay');
    panel.className = 'panel startupFailurePanel';
    panel.innerHTML = `
      <div class="startupFailureMark" aria-hidden="true">!</div>
      <div class="kicker">СИСТЕМА ЗАПУСКА · ДИАГНОСТИКА</div>
      <h1 class="logo">ЗАПУСК <span>ПРЕРВАН</span></h1>
      <p class="subtitle">${friendly}</p>
      <section class="startupFailureDetails">
        <div><small>ЭТАП</small><b>${stageLabels[stage] || stageLabels.runtime}</b></div>
        <div><small>ТЕХНИЧЕСКАЯ ПРИЧИНА</small><code></code></div>
      </section>
      <div class="actions">
        <button id="diagnosticRetryBtn" type="button">ПОВТОРИТЬ ЗАПУСК</button>
        <button class="secondary" id="diagnosticMenuBtn" type="button">В ГЛАВНОЕ МЕНЮ</button>
      </div>
      <div class="note">Подробности записаны в консоль разработчика. Сохранение не удалено автоматически.</div>`;
    panel.querySelector('code').textContent = technical || 'Причина не указана';
    $('diagnosticRetryBtn').onclick = () => {
      diagnosticVisible = false;
      const request = lastStartRequest || { mode: 'endless', options: {} };
      startGame(request.mode, request.options);
    };
    $('diagnosticMenuBtn').onclick = () => {
      diagnosticVisible = false;
      if (getGameState()?.state === 'paused') lifecycle?.toMenu?.();
      else if (getGameState()?.state === 'playing') { lifecycle?.pause?.(); lifecycle?.toMenu?.(); }
      else lifecycle?.toMenu?.();
      pauseAudio();
      showOverlay('start');
    };
    console.error(`[Wolfenstein runtime] ${stage}`, error);
    return true;
  }

  function startGame(mode = getGameState()?.mode || 'endless', options = {}) {
    if (startInProgress || getGameState()?.state === 'playing') return false;
    startInProgress = true;
    const selectedMode = mode === 'story' ? 'story' : 'endless';
    const requestOptions = {
      newCampaign: options.newCampaign === true,
      continueCampaign: options.continueCampaign === true
    };
    lastStartRequest = { mode: selectedMode, options: requestOptions };
    let stage = 'mode-selection';
    try {
      if (requestOptions.newCampaign) {
        stage = 'new-campaign-reset';
        onNewCampaign();
      }
      stage = 'mode-selection';
      if (windowRef?.matchMedia?.('(pointer:coarse)').matches && screenRef?.orientation?.lock) {
        const lockResult = screenRef.orientation.lock('landscape');
        lockResult?.catch?.(() => {});
      }
      stage = 'run-session-reset';
      const lifecycle = getGameLifecycle();
      if (!lifecycle || typeof lifecycle.startNewGame !== 'function') {
        throw new Error('GameLifecycle is not available');
      }
      const started = lifecycle.startNewGame({
        beforeTransition: () => {
          // RunSession resets the world first. Re-apply the explicitly selected
          // mode after reset so no reset adapter can leave a stale Story mode.
          stage = 'mode-selection';
          onStartMode(selectedMode);
          if (getGameState()?.mode !== selectedMode) {
            throw new Error(`Selected mode mismatch: expected ${selectedMode}, got ${getGameState()?.mode}`);
          }
          onModeChanged(selectedMode);
          stage = 'checkpoint-restore';
          onAfterStart(selectedMode, requestOptions);
        }
      });
      if (started !== true) {
        stage = 'state-transition';
        throw new Error(`GameLifecycle rejected transition from state "${getGameState()?.state || 'unknown'}" to "playing"`);
      }
      try { onGameplayStarted(selectedMode, lifecycle); } catch (startHookError) {
        console.warn('[Wolfenstein menu] post-start hook was unavailable', startHookError);
      }
      // Audio failures (e.g. browser autoplay restrictions) must not cancel a valid gameplay transition.
      try { ensureAudio(); } catch (audioError) { console.warn('[Wolfenstein audio] start audio was unavailable', audioError); }
      stage = 'first-render';
      draw();
      const overlay = $('overlay');
      if (overlay) {
        overlay.classList.remove('pcMenuOverlay', 'archiveOverlay');
        overlay.classList.add('hidden');
        const display = windowRef?.getComputedStyle?.(overlay)?.display;
        if (display && display !== 'none') {
          throw new Error(`Главное меню не скрылось после перехода в gameplay (computed display: ${display})`);
        }
      }
      return true;
    } catch (error) {
      const lifecycle = getGameLifecycle();
      if (getGameState()?.state === 'playing') {
        lifecycle?.pause?.();
        lifecycle?.toMenu?.();
      }
      showDiagnostic({ stage, error });
      return false;
    } finally {
      startInProgress = false;
    }
  }

  function togglePause() {
    // The full-screen archive owns navigation while it is open. In particular,
    // Escape must not resume the paused simulation underneath the archive.
    if ($('overlay')?.classList.contains('archiveOverlay')) return false;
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

  return Object.freeze({ showOverlay, bindMenu, startGame, togglePause, showDiagnostic });
}

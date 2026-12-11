/** Persistent achievements and per-run distance reward milestones. */
export const PROGRESSION_STORAGE_KEY = 'escape-from-castle-wolfenstein.progress.v1';

export const DISTANCE_MILESTONES = Object.freeze([
  Object.freeze({ distance: 500, id: 'first_mile', title: 'ПЕРВЫЙ РУБЕЖ', points: 150, reward: 'ammo', rewardLabel: 'боеприпасы' }),
  Object.freeze({ distance: 1000, id: 'deep_push', title: 'ГЛУБОКИЙ ПРОРЫВ', points: 250, reward: 'armor', rewardLabel: 'броня +15' }),
  Object.freeze({ distance: 1500, id: 'long_march', title: 'ДЛИННЫЙ МАРШ', points: 400, reward: 'health', rewardLabel: 'здоровье +1' }),
  Object.freeze({ distance: 2500, id: 'black_sun_route', title: 'МАРШРУТ ЧЁРНОГО СОЛНЦА', points: 700, reward: 'grenade', rewardLabel: 'граната +1' }),
  Object.freeze({ distance: 4000, id: 'beyond_the_front', title: 'ЗА ЛИНИЕЙ ФРОНТА', points: 1200, reward: 'supply', rewardLabel: 'комплект снабжения' })
]);

export const ACHIEVEMENT_DEFINITIONS = Object.freeze([
  Object.freeze({ id: 'first_headshot', title: 'МЕТКИЙ СТРЕЛОК', description: 'Попасть противнику точно в голову', action: 'headshot' }),
  Object.freeze({ id: 'sniffer_hunter', title: 'ОХОТНИК НА НЮХАЧА', description: 'Уничтожить Нюхача', action: 'sniffer_kill' }),
  Object.freeze({ id: 'uber_slayer', title: 'НЕ ТАКОЙ УЖ И УБЕР', description: 'Уничтожить Убермутанта', action: 'uber_kill' }),
  Object.freeze({ id: 'relic_seeker', title: 'ОХОТНИК ЗА РЕЛИКВИЯМИ', description: 'Найти редкую реликвию на верхнем маршруте или в здании', action: 'rare_relic' }),
  Object.freeze({ id: 'high_ground', title: 'ПРЫГУН', description: 'Впервые приземлиться на верхнюю платформу', action: 'platform_landing' }),
  Object.freeze({ id: 'dogcatcher', title: 'ПЁС НА ПОВОДКЕ', description: 'Уничтожить боевую овчарку', action: 'dog_kill' }),
  Object.freeze({ id: 'turret_silencer', title: 'ГНЕЗДО ПОДАВЛЕНО', description: 'Уничтожить автоматическую турель', action: 'turret_kill' }),
  Object.freeze({ id: 'mg42_nest_destroyed', title: 'ТИШИНА НА ПЕРИМЕТРЕ', description: 'Уничтожить пулемётное гнездо MG 42', action: 'mg42_nest_destroyed' }),
  Object.freeze({ id: 'run_100_kills', title: 'Жуткий Билли', description: 'Убить 100 врагов за одно прохождение', action: 'run_100_kills' }),
  Object.freeze({ id: 'tesla_saboteur', title: 'БАТАРЕЙКА СЕЛА', description: 'Уничтожить генератор в лаборатории Тесла', action: 'tesla_generator' }),
  Object.freeze({ id: 'radio_silencer', title: 'РАДИОМОЛЧАНИЕ', description: 'Уничтожить центр управления на крыше радиобункера', action: 'radio_control_center' }),
  Object.freeze({ id: 'ss_knife_kill', title: 'СПАСИБО ЗА ОРУЖИЕ', description: 'Убить бойца СС его же ножом.', action: 'ss_knife_kill' }),
  Object.freeze({ id: 'throwing_arm', title: 'ЛЕТЯЩИЙ АРСЕНАЛ', description: 'Убить противника брошенным в него оружием', action: 'thrown_weapon_kill' }),
  Object.freeze({ id: 'shield_breaker', title: 'НЕ СПРЯЧЕШЬСЯ', description: 'Уничтожить солдата-щитоносца', action: 'shield_kill' }),
  Object.freeze({ id: 'full_arsenal', title: 'ПОЛНЫЙ АРСЕНАЛ', description: 'Собрать все семь видов оружия', action: 'full_arsenal' }),
  Object.freeze({ id: 'untouchable', title: 'БЕЗ ЕДИНОЙ ЦАРАПИНЫ', description: 'Уничтожить 10 противников подряд, не получив урона', action: 'clean_streak' }),
  Object.freeze({ id: 'keep_treasure', title: 'ТАЙНА ЧЁРНОЙ ЦИТАДЕЛИ', description: 'Найти реликвию в сундуке на третьем этаже', action: 'third_floor_relic' }),
  Object.freeze({ id: 'secret_archive', title: 'АРХИВ ЗА КАМЕННОЙ СТЕНОЙ', description: 'Найти секретные документы в скрытом помещении Чёрной цитадели', action: 'secret_documents' }),
  Object.freeze({ id: 'geist_hunter', title: 'ОХОТНИК НА ПРИВИДЕНИЙ', description: 'Впервые уничтожить Geist', action: 'geist_kill' }),
  Object.freeze({ id: 'scribe_slayer', title: 'ЗНАНИЕ - СИЛА', description: 'Победить Книжника', action: 'scribe_kill' }),
  Object.freeze({ id: 'rocket_cutter', title: 'РАКЕТА НЕ ВЗЛЕТИТ', description: 'Уничтожить ракетную установку Totenkopf', action: 'rocket_system_destroyed' }),
  Object.freeze({ id: 'chapter1_complete', title: 'ПЕРВАЯ ГЛАВА', description: 'Завершить первую главу после встречи с Людвигом Кесслером', action: 'chapter1_complete' }),
  ...DISTANCE_MILESTONES.map(milestone => Object.freeze({
    id: milestone.id, title: milestone.title, description: `Достичь дистанции ${milestone.distance} м`, distance: milestone.distance
  }))
]);

const ACTION_ACHIEVEMENTS = Object.freeze(Object.fromEntries(
  ACHIEVEMENT_DEFINITIONS.filter(item => item.action).map(item => [item.action, item.id])
));

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  try { return globalThis.localStorage; } catch { return null; }
}

export function createProgressionSystem(storage, now = () => new Date()) {
  const store = resolveStorage(storage);
  const runClaimed = new Set();

  function readState() {
    try {
      const parsed = JSON.parse(store?.getItem(PROGRESSION_STORAGE_KEY) || '{}');
      const unlocked = parsed?.unlocked && typeof parsed.unlocked === 'object' && !Array.isArray(parsed.unlocked)
        ? parsed.unlocked : {};
      return {
        unlocked: Object.fromEntries(Object.entries(unlocked)
          .filter(([id, date]) => ACHIEVEMENT_DEFINITIONS.some(item => item.id === id) && typeof date === 'string')),
        furthestDistance: Math.max(0, Math.floor(Number(parsed?.furthestDistance) || 0)),
        totalKills: Math.max(0, Math.floor(Number(parsed?.totalKills) || 0))
      };
    } catch {
      return { unlocked: {}, furthestDistance: 0, totalKills: 0 };
    }
  }

  function writeState(state) {
    try { store?.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state)); } catch { /* Storage may be disabled or full. */ }
  }

  function unlock(id) {
    if (!ACHIEVEMENT_DEFINITIONS.some(item => item.id === id)) return null;
    const state = readState();
    if (state.unlocked[id]) return null;
    const date = now().toISOString();
    state.unlocked[id] = date;
    writeState(state);
    const definition = ACHIEVEMENT_DEFINITIONS.find(item => item.id === id);
    return { ...definition, unlocked: true, date };
  }

  function recordAction(action) {
    const achievementId = ACTION_ACHIEVEMENTS[action];
    return achievementId ? unlock(achievementId) : null;
  }

  function recordKill(count = 1) {
    const amount = Math.max(0, Math.floor(Number(count) || 0));
    if (!amount) return getProgress().totalKills;
    const state = readState();
    state.totalKills = Math.max(0, Math.floor(Number(state.totalKills) || 0)) + amount;
    writeState(state);
    return state.totalKills;
  }

  function updateDistance(distance) {
    const currentDistance = Math.max(0, Math.floor(Number(distance) || 0));
    const state = readState();
    if (currentDistance > state.furthestDistance) {
      state.furthestDistance = currentDistance;
      writeState(state);
    }
    const reached = [];
    for (const milestone of DISTANCE_MILESTONES) {
      if (currentDistance < milestone.distance || runClaimed.has(milestone.distance)) continue;
      runClaimed.add(milestone.distance);
      const achievement = unlock(milestone.id);
      reached.push({ ...milestone, achievementUnlocked: !!achievement });
    }
    return reached;
  }

  function getAchievements() {
    const state = readState();
    return ACHIEVEMENT_DEFINITIONS.map(item => ({
      ...item,
      unlocked: !!state.unlocked[item.id],
      date: state.unlocked[item.id] || null
    }));
  }

  function getProgress() {
    const state = readState();
    return { furthestDistance: state.furthestDistance, totalKills: state.totalKills, unlockedCount: Object.keys(state.unlocked).length,
      totalAchievements: ACHIEVEMENT_DEFINITIONS.length };
  }

  function reset() {
    runClaimed.clear();
  }

  function clear() {
    runClaimed.clear();
    try { store?.removeItem(PROGRESSION_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
  }

  return Object.freeze({ recordAction, recordKill, updateDistance, getAchievements, getProgress, reset, clear });
}

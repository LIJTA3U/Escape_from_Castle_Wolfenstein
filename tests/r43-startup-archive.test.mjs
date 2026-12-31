import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DEFAULT_CAMPAIGN_SAVE, hasCampaignProgress } from '../js/modules/story/campaign-save.js';
import { createGameLifecycle } from '../js/modules/core/game-lifecycle.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('clean default campaign checkpoint is not mistaken for saved player progress', () => {
  assert.equal(DEFAULT_CAMPAIGN_SAVE.checkpointId, 'perimeter-approach');
  assert.equal(hasCampaignProgress(DEFAULT_CAMPAIGN_SAVE), false);
  assert.equal(hasCampaignProgress({ ...DEFAULT_CAMPAIGN_SAVE, checkpointId: 'perimeter-approach' }), false);
});

test('campaign progress is detected from real checkpoints, world snapshots, objectives and story facts', () => {
  assert.equal(hasCampaignProgress({ ...DEFAULT_CAMPAIGN_SAVE, checkpointId: 'river-opposite-bank' }), true);
  assert.equal(hasCampaignProgress({ ...DEFAULT_CAMPAIGN_SAVE, checkpointState: { ...DEFAULT_CAMPAIGN_SAVE.checkpointState, checkpointId: 'sawmill-arrival' } }), true);
  assert.equal(hasCampaignProgress({ ...DEFAULT_CAMPAIGN_SAVE, checkpointState: { ...DEFAULT_CAMPAIGN_SAVE.checkpointState, worldSnapshot: { version: 1 } } }), true);
  assert.equal(hasCampaignProgress({ ...DEFAULT_CAMPAIGN_SAVE, completedObjectives: ['rocket-launch-prevented'] }), true);
  assert.equal(hasCampaignProgress({ ...DEFAULT_CAMPAIGN_SAVE, main: { ...DEFAULT_CAMPAIGN_SAVE.main, rocketDestroyed: true } }), true);
});

test('new campaign checkpoint restoration runs before the state becomes playing', () => {
  let state = 'start';
  let resetCount = 0;
  const loop = { stop() {} };
  const lifecycle = createGameLifecycle({ getState: () => state, setState: next => { state = next; }, resetRun: () => { resetCount += 1; }, loop });
  const observed = [];
  assert.equal(lifecycle.startNewGame({ beforeTransition: () => observed.push(state) }), true);
  assert.deepEqual(observed, ['start']);
  assert.equal(state, 'playing');
  assert.equal(resetCount, 1);
});

test('duplicate start while playing cannot reset the current run or create a second transition', () => {
  let state = 'start';
  let resetCount = 0;
  const lifecycle = createGameLifecycle({ getState: () => state, setState: next => { state = next; }, resetRun: () => { resetCount += 1; }, loop: { stop() {} } });
  assert.equal(lifecycle.startNewGame(), true);
  assert.equal(lifecycle.startNewGame(), false);
  assert.equal(resetCount, 1);
  assert.equal(state, 'playing');
});

test('failed checkpoint callback aborts before gameplay state and leaves one menu-to-game attempt', () => {
  let state = 'start';
  let resetCount = 0;
  const lifecycle = createGameLifecycle({ getState: () => state, setState: next => { state = next; }, resetRun: () => { resetCount += 1; }, loop: { stop() {} } });
  assert.throws(() => lifecycle.startNewGame({ beforeTransition: () => { throw new Error('checkpoint unavailable'); } }), /checkpoint unavailable/);
  assert.equal(state, 'start');
  assert.equal(resetCount, 1);
  assert.equal(lifecycle.startNewGame(), true, 'the lifecycle lock is released after a failed attempt');
  assert.equal(state, 'playing');
});

test('archive pause return and direct Continue share the one lifecycle and preserve the live run', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const archive = menu.slice(menu.indexOf("if (kind === 'records')"), menu.indexOf("if (kind === 'gameover')"));
  assert.match(archive, /archiveReturnState === 'pauseMenu' \? 'В ПАУЗУ' : 'ГЛАВНОЕ МЕНЮ'/);
  assert.match(archive, /ПРОДОЛЖИТЬ ИГРУ/);
  assert.match(archive, /getGameState\(\)\?\.state !== 'paused'/);
  assert.match(archive, /getGameLifecycle\(\)\?\.resume\?\.\(\)/);
  assert.doesNotMatch(archive, /startNewGame|resetRun|reload\(/);
});

test('archive opened from pause locks gameplay input and Escape cannot resume behind it', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const game = await read('../js/game.js');
  assert.match(menu, /kind === 'records' && archiveReturnState === 'pauseMenu'\) setInputLock\(true\)/);
  assert.match(menu, /if \(\$\('overlay'\)\?\.classList\.contains\('archiveOverlay'\)\) return false/);
  assert.match(menu, /setInputLock\(false\);\s*const resumed = getGameLifecycle\(\)\?\.resume/);
  assert.match(menu, /setInputLock\(false\); showOverlay\('paused'\)/);
  assert.match(game, /setInputLock: locked => inputCommandBus\?\.setLocked\?\.\(locked\)/);
});

test('launch diagnostics protect both sync failures and unhandled promise rejections', async () => {
  const bootstrap = await read('../js/game-bootstrap.js');
  const menu = await read('../js/modules/ui/menu-controller.js');
  assert.match(bootstrap, /addEventListener\('error'/);
  assert.match(bootstrap, /addEventListener\('unhandledrejection'/);
  assert.match(bootstrap, /dataset\.gameBootStep/);
  assert.match(bootstrap, /ПОВТОРИТЬ ЗАПУСК/);
  assert.match(menu, /startupFailureDetails/);
  assert.match(menu, /ТЕХНИЧЕСКАЯ ПРИЧИНА/);
  assert.match(menu, /diagnosticRetryBtn/);
  assert.match(menu, /diagnosticMenuBtn/);
});

test('archive keeps one existing progression store and preserves all achievement IDs', async () => {
  const progression = await read('../js/modules/progression/progression-system.js');
  const menu = await read('../js/modules/ui/menu-controller.js');
  assert.match(progression, /escape-from-castle-wolfenstein\.progress\.v1/);
  for (const id of ['geist_hunter', 'scribe_slayer', 'rocket_cutter', 'chapter1_complete']) {
    assert.match(progression, new RegExp(id));
    assert.match(menu, new RegExp(id));
  }
  assert.doesNotMatch(menu, /progressionSystem\.clear\(/);
});

test('archive layout defines independent full-screen, responsive and safe-area regions', async () => {
  const styles = await read('../styles.css');
  const menu = await read('../js/modules/ui/menu-controller.js');
  assert.match(menu, /archiveTopbar/);
  assert.match(menu, /archiveSidebar/);
  assert.match(menu, /archiveMain/);
  assert.match(menu, /archiveAchievementsPane/);
  assert.match(menu, /archiveRecordsPane/);
  assert.match(styles, /#overlay\.archiveOverlay[\s\S]*?position:\s*fixed/);
  assert.match(styles, /\.archiveContentPane \{[^}]*overflow:auto/);
  assert.match(styles, /@media \(max-width:\s*900px\)/);
  assert.match(styles, /@media \(max-width:\s*520px\)/);
  assert.match(styles, /env\(safe-area-inset-bottom\)/);
  assert.match(styles, /archiveProfileCard \{ display:flex; grid-column:1; grid-row:1;/);
});

test('achievement archive looks up its list container after dynamic archive markup is inserted', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const archive = menu.slice(menu.indexOf("if (kind === 'records')"), menu.indexOf("if (kind === 'gameover')"));
  const render = archive.slice(archive.indexOf('const renderAchievementList = filter =>'), archive.indexOf('const returnLabel ='));
  assert.match(render, /const achievementList = \$\('achievementList'\)/);
  assert.ok(archive.indexOf('panel.innerHTML = `') < archive.indexOf('renderAchievementList(recordsFilter)'),
    'the achievement list is rendered only after the archive DOM exists');
});

test('developer diagnostics expose a read-only player snapshot for confirming input-driven movement', async () => {
  const dev = await read('../js/modules/ui/developer-console.js');
  assert.match(dev, /api\.getPlayerSnapshot = \(\) =>/);
  assert.match(dev, /x: Number\(player\.x\)/);
  assert.match(dev, /y: Number\(player\.y\)/);
});

test('main-menu reference actions remain in the visible rail on desktop and compact layouts', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const toolsAt = menu.indexOf('<section class="pcMenuTools"');
  const railEnd = menu.indexOf('</aside>', toolsAt);
  assert.ok(toolsAt > menu.indexOf('<aside class="pcMenuRail">') && toolsAt < railEnd,
    'controls, help and comic actions are in the rail, not below the fold in the main content');
  for (const id of ['controlsToggleBtn', 'helpOpenBtn', 'introReplayBtn']) assert.match(menu, new RegExp(`id="${id}"`));
  const css = await read('../styles.css');
  assert.match(css, /\.pcMenuToolButton\s*\{[^}]*min-height:\s*(?:48|58|62|64)px/s);
  assert.match(css, /\.pcMenuToolButton--comic\s*\{[^}]*border-left-color/s);
});


test('game-over retry preserves Story mode and continues the saved Story campaign', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const block = menu.slice(menu.indexOf("if (kind === 'gameover')"), menu.indexOf("if (kind === 'chapterComplete')"));
  assert.match(menu, /let lastStartRequest = \{ mode: 'endless', options: \{\} \}/);
  assert.match(menu, /lastStartRequest = \{ mode: selectedMode, options: requestOptions \}/);
  assert.match(block, /if \(request\.mode === 'story'\) startGame\('story', \{ continueCampaign: true \}\)/);
  assert.match(block, /else startGame\('endless', request\.options \|\| \{\}\)/);
});

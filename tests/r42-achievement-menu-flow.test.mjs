import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('single full-screen achievement archive keeps its explicit menu/pause return context', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const styles = await read('../styles.css');
  assert.match(menu, /let archiveReturnState = 'mainMenu'/);
  assert.match(menu, /archiveReturnState = 'mainMenu'; archiveSection = 'achievements'; recordsFilter = 'all'; showOverlay\('records'\)/);
  assert.match(menu, /archiveReturnState = 'pauseMenu'; archiveSection = 'achievements'; recordsFilter = 'all'; showOverlay\('records'\)/);
  assert.match(menu, /if \(archiveReturnState === 'pauseMenu'\) \{ setInputLock\(false\); showOverlay\('paused'\); return; \}/);
  assert.match(menu, /id="pauseAchievementsBtn"/);
  assert.match(menu, /id="archiveBackBtn"/);
  assert.match(menu, /id="archiveContinueBtn"/);
  assert.match(menu, /panel\.className = kind === 'start' \? 'pcMainMenu'[\s\S]*?kind === 'records' \? 'archiveScreen'/);
  assert.match(styles, /#overlay\.archiveOverlay/);
});

test('achievement archive supports all/unlocked/locked filters with accessible active states', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  assert.match(menu, /data-achievement-filter="all"/);
  assert.match(menu, /data-achievement-filter="unlocked"/);
  assert.match(menu, /data-achievement-filter="locked"/);
  assert.match(menu, /aria-pressed/);
  assert.match(menu, /renderAchievementList\(button\.dataset\.achievementFilter\)/);
});

test('mobile achievement and pause navigation controls remain touch sized and independently scrollable', async () => {
  const css = await read('../styles.css');
  assert.match(css, /\.achievementFilters[\s\S]*?flex-wrap:\s*wrap/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /\.archiveContentPane[\s\S]*?overscroll-behavior:\s*contain/);
  assert.match(css, /env\(safe-area-inset-(?:top|bottom)/);
});

test('returning to pause keeps gameplay paused; Continue resumes once without resetting the level', async () => {
  const menu = await read('../js/modules/ui/menu-controller.js');
  const pauseAction = menu.indexOf("archiveReturnState = 'pauseMenu'; archiveSection = 'achievements'; recordsFilter = 'all'; showOverlay('records')");
  const returnAction = menu.indexOf("if (archiveReturnState === 'pauseMenu') { setInputLock(false); showOverlay('paused'); return; }");
  const continueAction = menu.indexOf("$('archiveContinueBtn')?.addEventListener('click'");
  assert.ok(pauseAction > 0 && returnAction > 0 && continueAction > 0);
  assert.doesNotMatch(menu.slice(returnAction, returnAction + 140), /resume\(\)|resumeAudio\(\)/);
  assert.match(menu.slice(continueAction, continueAction + 450), /getGameState\(\)\?\.state !== 'paused'/);
  assert.match(menu.slice(continueAction, continueAction + 550), /getGameLifecycle\(\)\?\.resume\?\.\(\)/);
  assert.match(menu.slice(continueAction, continueAction + 550), /resumeAudio\(\)/);
  assert.match(menu, /id="resumeBtn"/);
});

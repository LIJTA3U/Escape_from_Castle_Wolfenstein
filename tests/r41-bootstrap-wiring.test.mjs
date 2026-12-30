import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('browser loads the composition root before the thin bootstrap module', async () => {
  const html = await read('../index.html');
  const gameScript = html.indexOf('<script type="module" src="./js/game.js?v=4.65.0"></script>');
  const bootstrapScript = html.indexOf('<script type="module" src="./js/game-bootstrap.js?v=4.65.0"></script>');
  assert.ok(gameScript >= 0 && bootstrapScript > gameScript, 'deferred module scripts execute in document order');
  assert.equal((html.match(/<script type="module"/g) || []).length, 2);
  const bootstrap = await read('../js/game-bootstrap.js');
  assert.doesNotMatch(bootstrap, /import .*game\.js/, 'composition root is not imported across the architecture boundary');
  assert.match(bootstrap, /const bootstrap = window\.bootstrapWolfGame/);
  assert.match(bootstrap, /const runtime = bootstrap\(\)/);
  assert.match(bootstrap, /documentElement\.dataset\.gameBoot = 'ready'/);
  assert.match(bootstrap, /documentElement\.dataset\.gameBoot = 'failed'/);
});

test('thin bootstrap consumes the already-registered composition root and provides visible startup diagnostics', async () => {
  const [bootstrap, game] = await Promise.all([read('../js/game-bootstrap.js'), read('../js/game.js')]);
  assert.match(game, /export function bootstrapGame\(\)/);
  assert.doesNotMatch(bootstrap, /import .*game\.js/);
  assert.match(bootstrap, /if \(started\) return/);
  assert.match(bootstrap, /ИГРА НЕ СМОГЛА ЗАПУСТИТЬСЯ/);
});

test('developer console exposes the Scribe debug spawn only in Endless Mode and documents both aliases', async () => {
  const consoleSource = await read('../js/modules/ui/developer-console.js');
  assert.match(consoleSource, /api\.spawnScribe\s*=\s*function/);
  assert.match(consoleSource, /WolfGame\.spawnScribe\(\)/);
  assert.match(consoleSource, /api\.spawnBookman = api\.spawnScribe/);
  assert.match(consoleSource, /WolfGame\.spawnScribe\(\)/);
  assert.match(consoleSource, /WolfGame\.spawnBookman\(\)/);
  assert.match(consoleSource, /only in Endless Mode/);
});

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// The weapon sheet is hand-authored offline pixel art. It deliberately does not
// call drawHeldWeaponVector or capture a Canvas renderer frame.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = spawnSync('python3', [resolve(root, 'scripts/generate-weapon-sprite-atlas.py')], {
  cwd: root, stdio: 'inherit'
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

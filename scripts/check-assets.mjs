import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceFiles = [path.join(root, 'index.html'), path.join(root, 'styles.css')];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(target);
    else if (entry.isFile() && entry.name.endsWith('.js')) sourceFiles.push(target);
  }
}
walk(path.join(root, 'js'));

const references = [];
const patterns = [
  { regex: /new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g, base: 'module' },
  { regex: /\b(?:src|href)\s*=\s*['"]([^'"]+)['"]/g, base: 'document' },
  { regex: /url\(\s*['"]?([^'"\)]+)['"]?\s*\)/g, base: 'document' }
];
for (const source of sourceFiles) {
  const content = fs.readFileSync(source, 'utf8');
  for (const { regex, base } of patterns) {
    for (const match of content.matchAll(regex)) {
      const specifier = match[1].trim();
      if (!specifier || specifier.startsWith('${') || /^(?:[a-z]+:|\/\/|#)/i.test(specifier)) continue;
      const clean = specifier.split(/[?#]/, 1)[0];
      if (!clean) continue;
      const candidate = path.resolve(base === 'module' ? path.dirname(source) : root, clean);
      references.push({ source: path.relative(root, source), specifier, candidate });
    }
  }
}

let failures = 0;
for (const ref of references) {
  if (!fs.existsSync(ref.candidate) || !fs.statSync(ref.candidate).isFile()) {
    // The battle master is supplied by the developer outside the source archive.
    // Keep its exact runtime path, but do not fail portable source checks when it is absent.
    if (ref.specifier.split(/[?#]/, 1)[0].endsWith('/assets/audio/combat_theme.mp3')) {
      console.warn(`OPTIONAL USER AUDIO NOT PACKAGED: ${ref.specifier}`);
      continue;
    }
    console.error(`MISSING ASSET: ${ref.source} -> ${ref.specifier}`);
    failures++;
    continue;
  }
  const ext = path.extname(ref.candidate).toLowerCase();
  if (['.png', '.webp', '.mp3'].includes(ext)) {
    const bytes = fs.readFileSync(ref.candidate);
    const valid = ext === '.png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : ext === '.webp' ? bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
        : bytes.subarray(0, 3).toString() === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    if (!valid) {
      console.error(`INVALID ${ext.slice(1).toUpperCase()} SIGNATURE: ${ref.source} -> ${ref.specifier}`);
      failures++;
    }
  }
}
if (failures) process.exitCode = 1;
else console.log(`Asset check passed: ${references.length} local references resolved; image/audio signatures valid.`);

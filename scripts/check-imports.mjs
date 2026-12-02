import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsRoot = path.join(root, 'js');
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(target);
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(target);
  }
}
walk(jsRoot);
const modulesRoot = path.join(jsRoot, 'modules');
const flatModules = fs.readdirSync(modulesRoot, { withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
  .map(entry => entry.name);
let failures = 0;
if (flatModules.length) {
  console.error(`ARCHITECTURE VIOLATION: flat module duplicates at js/modules/: ${flatModules.join(', ')}`);
  failures++;
}
const graph = new Map(files.map(file => [file, []]));
const importPattern = /(?:\bimport\s+(?:[^'";]*?\s+from\s+)?|\bexport\s+[^'";]*?\s+from\s*)['"]([^'"]+)['"]/g;
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(importPattern)) {
    const specifier = match[1];
    if (!specifier.startsWith('.')) continue;
    const resolved = path.resolve(path.dirname(file), specifier);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      console.error(`BROKEN IMPORT: ${path.relative(root, file)} -> ${specifier}`);
      failures++;
    } else {
      if (path.basename(resolved) === 'game.js' && path.resolve(file) !== path.resolve(jsRoot, 'game.js')) {
        console.error(`ARCHITECTURE VIOLATION: ${path.relative(root, file)} must not import game.js`);
        failures++;
      }
      graph.get(file).push(resolved);
    }
  }
}

const visiting = new Set();
const visited = new Set();
const stack = [];
const cycles = [];
function visit(file) {
  if (visiting.has(file)) {
    const start = stack.indexOf(file);
    cycles.push([...stack.slice(start), file].map(item => path.relative(root, item)));
    return;
  }
  if (visited.has(file)) return;
  visiting.add(file);
  stack.push(file);
  for (const dependency of graph.get(file) ?? []) visit(dependency);
  stack.pop();
  visiting.delete(file);
  visited.add(file);
}
for (const file of files) visit(file);
for (const cycle of cycles) {
  console.error(`IMPORT CYCLE: ${cycle.join(' -> ')}`);
  failures++;
}
if (!failures) {
  const runtimeModules = files.filter(file => path.relative(jsRoot, file).startsWith(`modules${path.sep}`));
  for (const file of runtimeModules) {
    try {
      await import(pathToFileURL(file).href);
    } catch (error) {
      console.error(`MODULE LOAD ERROR: ${path.relative(root, file)}\n${error.stack || error}`);
      failures++;
    }
  }
}

if (failures) process.exitCode = 1;
else console.log(`Import check passed: ${files.length} JavaScript files, ${files.filter(file => path.relative(jsRoot, file).startsWith(`modules${path.sep}`)).length} runtime modules loaded, relative imports resolved, no cycles.`);

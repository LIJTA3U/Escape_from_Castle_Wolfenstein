import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetRoot = path.join(root, 'assets');
const files = [];
function walk(dir) { for (const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) { const file=path.join(dir,entry.name); if(entry.isDirectory()) walk(file); else if(entry.isFile()) { const bytes=fs.readFileSync(file); files.push({path:path.relative(root,file).replaceAll('\\','/'),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}); } } }
walk(assetRoot);
const manifest={version:1,generatedAt:new Date().toISOString(),count:files.length,assets:files};
fs.writeFileSync(path.join(root,'assets-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Asset manifest generated: ${files.length} files`);

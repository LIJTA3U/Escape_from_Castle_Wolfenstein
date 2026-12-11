import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'); const manifestPath=path.join(root,'assets-manifest.json');
if(!fs.existsSync(manifestPath)){console.error('Asset manifest missing. Run npm run assets:manifest.');process.exit(1);}
const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8')); let errors=0;
for(const item of manifest.assets||[]){const file=path.resolve(root,item.path); if(!file.startsWith(path.join(root,'assets')+path.sep)||!fs.existsSync(file)){console.error(`MISSING RESOURCE: ${item.path}`);errors++;continue;} const bytes=fs.readFileSync(file); const hash=crypto.createHash('sha256').update(bytes).digest('hex'); if(bytes.length!==item.bytes||hash!==item.sha256){console.error(`RESOURCE CHECKSUM MISMATCH: ${item.path}`);errors++;}}
if(errors)process.exit(1); console.log(`Asset manifest valid: ${manifest.assets.length} resources, checksums match.`);

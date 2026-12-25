// Baut src/core/texts.json. Zeile: schlüssel|de|en|tr|ar|fr|es
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const o = {}; let bad = 0; const err = m => { console.error(m); bad = 1; };
for (const f of ['1', '2', '3', '4']) for (const l of fs.readFileSync(`tools/texts${f}.txt`, 'utf8').split('\n')) { if (!l.trim()) continue; const [k, ...v] = l.split('|'); if (v.length !== 6 || v.some(x => !x.trim())) err(`Spalten: ${k} (${v.length})`); if (o[k]) err(`doppelt: ${k}`); o[k] = v; const p = s => (s.match(/\{\w+\}/g) ?? []).sort().join(); for (const x of v) if (p(x) !== p(v[0]) && k !== 'pauseNow' && !k.endsWith('1')) err(`Platzhalter: ${k}: ${x}`); }
const used = execSync('node tools/keys.mjs').toString().trim().split(' '); for (const k of used) if (!o[k] && !Object.keys(o).some(x => k.endsWith('_') && x.startsWith(k))) err('fehlt: ' + k);
if (bad) process.exit(1); fs.writeFileSync('src/core/texts.json', '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n'); console.log(Object.keys(o).length, 'Texte in 6 Sprachen');

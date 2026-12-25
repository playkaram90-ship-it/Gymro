// Baut src/core/catalog.json aus tools/catalog.txt (eigene Liste, 6 Sprachen)
// und der gemeinfreien Free Exercise DB (The Unlicense, nur Daten, keine Bilder).
// Aufruf: node tools/build-catalog.mjs [pfad/zu/exercises.json]
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname, bar = { curl: 10, bbcurl: 10, preacher: 10, skull: 10, revcurl: 10, wristcurl: 10, neckcurl: 0, wrollup: 0, backext: 0, wpushup: 0, landmine: 0 };
const own = fs.readFileSync(here + 'catalog.txt', 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => {
  const [id, art, main, sec, r, step, rest, ...names] = l.split('|'), hold = r.endsWith('s'), [lo, hi] = r.replace('s', '').split('-').map(Number);
  return { id, art, main: main.split(','), sec: sec ? sec.split(',') : [], lo, hi, step: +step, rest: +rest, ...(hold ? { hold: true } : {}), ...(art === 'bar' ? { bar: bar[id] ?? 20 } : {}), names };
});
const out = here + '../src/core/catalog.json';
let ext = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).filter(x => x.ext) : [];
if (process.argv[2]) {
  const M = { quadriceps: 'quads', shoulders: 'front', abdominals: 'abs', chest: 'chest', hamstrings: 'hams', triceps: 'triceps', biceps: 'biceps', lats: 'lats', 'middle back': 'upback', calves: 'calves', 'lower back': 'lowback', forearms: 'forearms', glutes: 'glutes', traps: 'traps', adductors: 'adduct', abductors: 'glutes', neck: 'neck' };
  const A = { barbell: 'bar', 'e-z curl bar': 'bar', dumbbell: 'db', kettlebells: 'db', cable: 'stack', machine: 'stack', 'medicine ball': 'db' };
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/s\b/g, '').trim(), seen = new Set(own.map(o => norm(o.names[1])));
  ext = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter(x => !seen.has(norm(x.name)) && seen.add(norm(x.name))).map(x => {
    const hold = x.category === 'stretching' || x.category === 'cardio', art = hold ? 'body' : A[x.equipment] ?? 'body', comp = x.mechanic === 'compound', heavy = /power|olympic|strongman/.test(x.category);
    let main = [...new Set(x.primaryMuscles.map(m => M[m]))], n = x.name.toLowerCase();
    if (main[0] === 'front' && /lateral|side/.test(n)) main = ['side']; if (main[0] === 'front' && /rear|reverse/.test(n)) main = ['rear'];
    const [lo, hi] = hold ? (x.category === 'cardio' ? [300, 1800] : [20, 60]) : heavy ? [3, 6] : comp ? [6, 12] : [10, 15];
    return { id: 'x-' + x.id, art, main, sec: [...new Set(x.secondaryMuscles.map(m => M[m]))].filter(m => m && !main.includes(m)), lo, hi, step: art === 'body' ? 0 : art === 'stack' ? 5 : art === 'db' ? 2 : 2.5, rest: heavy ? 180 : comp ? 120 : hold ? 45 : 75, ...(hold ? { hold: true } : {}), ...(art === 'bar' ? { bar: x.equipment === 'barbell' ? 20 : 10 } : {}), names: [x.name], ext: true };
  });
}
fs.writeFileSync(out, '[\n' + [...own, ...ext].map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(own.length + ' eigene, ' + ext.length + ' weitere');

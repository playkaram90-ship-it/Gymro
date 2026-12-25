import fs from 'node:fs';
const src = ['App.tsx', ...fs.readdirSync('src', { recursive: true }).filter(f => /\.tsx?$/.test(f)).map(f => 'src/' + f)].map(f => fs.readFileSync(f, 'utf8')).join('\n');
const k = new Set(); for (const m of src.matchAll(/\bt\(([^()]*(?:\([^()]*\)[^()]*)*)/g)) for (const q of m[1].split(/[,{]/)[0].matchAll(/'([a-zA-Z]\w*)'/g)) k.add(q[1]);
for (const x of ['bar','belt','db','side','emom','tabata']) k.delete(x);
console.log([...k].sort().join(' '));

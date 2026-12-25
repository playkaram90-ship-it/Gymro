import type { Exercise } from './types';
/** Versteht getippte oder gesprochene Trainings ohne Internet: "Pull-ups 40 Kilo 6 6 5, Rudern 90 mal 8". */
export type Parsed = { ex: string | null; said: string; kg: number | null; reps: number[] };

export const fold = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[أإآ]/g, 'ا').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* Alltagsnamen und typische Hörfehler der Diktierfunktion */
const ALIAS: Record<string, string[]> = {
  pullup: ['pull ups', 'pull up', 'pullups', 'pulli abs', 'pull abs', 'pulls ups', 'pool ups', 'poolaps', 'pullaps', 'klimmzuege', 'klimmzug', 'klimmzuge', 'klimm zuege', 'barfiks', 'tractions', 'dominadas', 'عقلة'],
  dip: ['dips', 'dip', 'tips', 'dibs', 'dipps', 'fondos', 'متوازي', 'barren dips'],
  bench: ['bankdruecken', 'bank druecken', 'bench press', 'bench', 'benchpress', 'bank', 'bankdrucken', 'bankdruck', 'developpe couche', 'press de banca', 'gogus press'],
  row: ['rudern', 'rudern eng', 'ruder', 'row', 'rows', 'rowing', 'remo'],
  tbar: ['t bar', 't bar rudern', 't bar row', 'tibar', 'tee bar', 'teebar'],
  squat: ['kniebeugen', 'kniebeuge', 'squats', 'squat', 'knie beugen', 'sentadillas', 'comelme'],
  deadlift: ['kreuzheben', 'kreuz heben', 'deadlift', 'deadlifts', 'dead lift', 'peso muerto', 'souleve de terre'],
  curl: ['sz curls', 'es zett curls', 'eszett curls', 'curls', 'curl', 'koerls', 'kurls', 'bizeps curls', 'biceps curls'],
  dbcurl: ['kurzhantel curls', 'hantel curls'],
  hammer: ['hammercurls', 'hammer curls', 'hammer curl'],
  lateral: ['seitheben', 'seit heben', 'zeitheben', 'seitlich heben', 'lateral raises', 'lateral raise', 'side raises'],
  facepull: ['face pulls', 'face pull', 'facepulls', 'face pools', 'fes pulls'],
  butterfly: ['butterfly', 'butterflys', 'pec deck'],
  revfly: ['reverse butterfly', 'reverse butterflys', 'reverse fly', 'reverse flys'],
  ohp: ['schulterdruecken', 'schulter druecken', 'shoulder press', 'schulterpress', 'kurzhantel schulterdruecken'],
  bbohp: ['overhead press', 'military press', 'ueberkopfdruecken', 'langhantel schulterdruecken'],
  legpress: ['beinpresse', 'leg press', 'legpress', 'bein presse', 'presse a cuisses'],
  latpull: ['latzug', 'lat zug', 'latziehen', 'lat pulldown', 'latzuege'],
  triceps: ['trizepsdruecken', 'trizeps druecken', 'trizeps', 'pushdowns', 'pushdown', 'triceps', 'tricep pushdown'],
  pushup: ['liegestuetze', 'liegestuetz', 'liegestuetzen', 'push ups', 'push up', 'pushups', 'liege stuetze', 'sinav', 'pompes', 'flexiones'],
  hspu: ['handstand push ups', 'handstand pushups', 'handstand liegestuetze', 'hspu'],
  muscleup: ['muscle ups', 'muscle up', 'muscleups', 'muskel ups', 'mussel ups', 'masselaps'],
  incline: ['schraegbank', 'schraegbankdruecken', 'schraeg bank', 'incline'], rdl: ['rdl', 'rumaenisches kreuzheben', 'romanian deadlift'],
  legcurl: ['beinbeuger', 'leg curls', 'leg curl'], legext: ['beinstrecker', 'leg extension', 'leg extensions'], calf: ['wadenheben', 'waden', 'calf raises', 'waden heben'],
  hipthrust: ['hip thrust', 'hip thrusts', 'hipthrust'], abs: ['bauch', 'abs'], plank: ['planke', 'plank'], hanglr: ['beinheben', 'leg raises'], widepull: ['weite klimmzuege', 'weite pull ups', 'wide pull ups'],
};
const EIN: Record<string, number> = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, einmal: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fuenf: 5, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwoelf: 12, zwolf: 12, dreizehn: 13, vierzehn: 14, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15 };
const ZEHN: Record<string, number> = { zwanzig: 20, dreissig: 30, vierzig: 40, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
export function wordNum(w: string): number | null {
  if (w in EIN) return EIN[w]; if (w in ZEHN) return ZEHN[w];
  const h = w.match(/^(ein|zwei|drei)?hundert(.*)$/); if (h) { const r = h[2] ? wordNum(h[2].replace(/^und/, '')) : 0; return r == null ? null : (h[1] ? EIN[h[1]] : 1) * 100 + r; }
  if (w === 'hundred') return 100;
  const u = w.match(/^(.+)und(.+)$/); if (u && u[1] in EIN && u[2] in ZEHN) return ZEHN[u[2]] + EIN[u[1]];
  return null;
}
export type Index = { names: [string, string][] };
export function buildIndex(list: Exercise[], used: string[] = []): Index {
  const m = new Map<string, string>();
  for (const e of [...list].sort((a, b) => Number(!!a.ext) - Number(!!b.ext) || Number(used.includes(b.id)) - Number(used.includes(a.id)))) for (const n of e.names) { const f = fold(n); if (f && !m.has(f)) m.set(f, e.id); }
  for (const [id, a] of Object.entries(ALIAS)) for (const n of a) m.set(fold(n), id);
  for (const e of list) if (e.own) for (const n of e.names) m.set(fold(n), e.id);
  return { names: [...m].sort((a, b) => b[0].length - a[0].length) };
}
function dist(a: string, b: string) { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return d[b.length]; }
export function findEx(text: string, ix: Index): string | null {
  const s = fold(text); if (!s) return null;
  for (const [n, id] of ix.names) if (n === s) return id;
  for (const [n, id] of ix.names) if (n.length > 3 && (' ' + s + ' ').includes(' ' + n + ' ')) return id;
  let best: string | null = null, bd = 9; const sq = s.replace(/ /g, '');
  for (const [n, id] of ix.names) { const q = n.replace(/ /g, ''), lim = q.length >= 9 ? 3 : q.length >= 6 ? 2 : q.length >= 5 ? 1 : 0; if (Math.abs(q.length - sq.length) > lim) continue; const x = dist(sq, q); if (x <= lim && x < bd) { bd = x; best = id; } }
  return best;
}
const KG = /^(kg|kgs|kilo|kilos|kilogramm|killer|kilogram|kilograms|كيلو|كغ)$/, MAL = /^(x|mal|times|kere|fois|por|veces|في|a|je|wdh|wiederholungen|wiederholung|reps|rep|tekrar)$/, SETS = /^(saetze|satz|sets|set|series|serie|مجموعات)$/;
const SKIP = /^(und|dann|and|then|mit|with|bei|at|auf|heute|today|habe|hab|ich|gemacht|noch|plus|danach|nochmal|sonra|ve|puis|et|y|luego|con|avec|و|ثم|dazu|gab|es|waren|war|zusatz|zusatzgewicht|jeweils|pro|seite)$/;

type Tok = { n?: number; w?: string; kg?: boolean; mal?: boolean; sets?: boolean; sep?: boolean };
function tokens(text: string): Tok[] {
  const s = text.toLowerCase().replace(/(\d)[.,](\d)/g, '$1p$2').replace(/(\d)\s*(?:komma|point|virgule|coma)\s*(\d)/g, '$1p$2').replace(/(\d)(kg|kilos?|x|×|mal)(?=\W|\d|$)/g, '$1 $2 ').replace(/[×*✕]/g, ' x ').replace(/([,;.\n:]+)/g, ' | ');
  const o: Tok[] = [];
  for (const raw of s.split(/\s+/)) {
    if (!raw) continue; if (raw === '|') { o.push({ sep: true }); continue; }
    if (/^[+]?\d+(p\d+)?$/.test(raw)) { o.push({ n: parseFloat(raw.replace('+', '').replace('p', '.')) }); continue; }
    const m = raw.match(/^(\d+)x(\d+)$/); if (m) { o.push({ n: +m[1] }, { mal: true }, { n: +m[2] }); continue; }
    const r = raw.match(/^(\d+)[-–/](\d+)(?:[-–/](\d+))?(?:[-–/](\d+))?$/); if (r) { for (const x of r.slice(1)) if (x) o.push({ n: +x }); continue; }
    for (const w of fold(raw).split(' ')) { if (!w) continue; const n = wordNum(w); if (KG.test(w)) o.push({ kg: true }); else if (n != null) o.push({ n }); else if (MAL.test(w)) o.push({ mal: true }); else if (SETS.test(w)) o.push({ sets: true }); else o.push({ w }); }
  }
  return o;
}
export function parseText(text: string, ix: Index, art: (id: string) => string | undefined): Parsed[] {
  const T = tokens(text), blocks: { words: string[]; toks: Tok[] }[] = [];
  let cur: { words: string[]; toks: Tok[] } | null = null, sep = false;
  for (const k of T) {
    if (k.sep) { sep = true; cur?.toks.push(k); continue; }
    // "T-Bar" und "SZ": ein "a"/"x" zwischen Wörtern gehört nie zum Namen
    if (k.w && (!SKIP.test(k.w) || (cur && !cur.toks.some(t => t.n != null) && k.w.length > 2))) { if (!cur || cur.toks.some(t => t.n != null)) blocks.push((cur = { words: [], toks: [] })); cur.words.push(k.w); }
    else if (cur) cur.toks.push(k);
    sep = false;
  }
  void sep;
  const out: Parsed[] = [];
  for (const b of blocks) {
    const said = b.words.join(' '), ex = findEx(said, ix), body = ex ? art(ex) === 'body' : false;
    // Teile an Kommas nur trennen, wenn dahinter wieder ein Gewicht steht ("80 mal 8, 85 mal 5")
    const parts: Tok[][] = [[]]; for (const k of b.toks) if (k.sep) parts.push([]); else parts[parts.length - 1].push(k);
    const seg: Tok[][] = []; for (const p of parts) { const own = p.some(k => k.kg) || (p.some(k => k.mal) && p.filter(k => k.n != null).length >= 2); if (own || !seg.length) seg.push([...p]); else seg[seg.length - 1].push(...p); }
    for (const p of seg) { const r = readSets(p, body); if (r.kg != null || r.reps.length) out.push({ ex, said, ...r }); }
  }
  return out;
}
function readSets(p: Tok[], body: boolean): { kg: number | null; reps: number[] } {
  const q = p.filter(k => k.n != null || k.kg || k.mal || k.sets); let kg: number | null = null; const k = q.findIndex((x, i) => x.kg && q[i - 1]?.n != null);
  let rest = q; if (k > 0) { kg = q[k - 1].n!; rest = [...q.slice(0, k - 1), ...q.slice(k + 1)]; }
  // "3 Sätze (à) 8", "3 Sätze 8 8 7"
  const si = rest.findIndex((x, i) => x.sets && rest[i - 1]?.n != null); let sets: number | null = null;
  if (si > 0) { sets = rest[si - 1].n!; rest = [...rest.slice(0, si - 1), ...rest.slice(si + 1)]; }
  // Zahlen, die ein "mal" verbindet
  const g: number[][] = []; let join = false; for (const x of rest) { if (x.n != null) { if (join && g.length) g[g.length - 1].push(x.n); else g.push([x.n]); join = false; } else if (x.mal) join = g.length > 0 && !!g.length; }
  let reps: number[] = [];
  const ok = (n: number) => Number.isInteger(n) && n > 0 && n <= 200;
  g.forEach((a, i) => {
    let v = [...a];
    if (kg == null && !body && i === 0) {
      if (v.length === 3) { // "3 x 8 x 80" oder "80 x 3 x 8"
        if (v[2] > v[0] && v[2] > v[1]) { kg = v[2]; v = [v[0], v[1]]; } else { kg = v[0]; v = [v[1], v[2]]; }
      } else if (v.length === 2 && g.length === 1 && v[0] <= 6 && Number.isInteger(v[0]) && v[1] <= 30) { /* 3 mal 8 ohne Gewicht */ }
      else if (v.length === 2) { kg = v[0]; v = [v[1]]; }
      else if (v.length === 1 && (g.length > 1 || !Number.isInteger(v[0]) || v[0] > 30)) { if (v[0] > Math.max(...g.slice(1).flat(), 0) || !Number.isInteger(v[0])) { kg = v[0]; v = []; } }
    }
    if (v.length === 2 && ok(v[0]) && ok(v[1])) { const [n, r] = v[0] <= 10 ? v : [v[1], v[0]]; if (n <= 10) for (let j = 0; j < n; j++) reps.push(r); else reps.push(...v); }
    else reps.push(...v.filter(ok));
  });
  if (sets && ok(sets) && sets <= 20 && reps.length === 1) reps = Array.from({ length: sets }, () => reps[0]);
  return { kg, reps };
}

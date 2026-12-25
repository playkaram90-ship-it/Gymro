import type { Exercise } from './types';
/** Versteht getippte oder gesprochene Trainings ohne Internet: "Pull-ups 40 Kilo 6 6 5, Rudern 90 mal 8". */
export type Parsed = { ex: string | null; said: string; kg: number | null; reps: number[]; same?: boolean };

export const fold = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* Alltagsnamen und typische Hörfehler der Diktierfunktion */
const ALIAS: Record<string, string[]> = {
  pullup: ['pull ups', 'pull up', 'pullups', 'pulli abs', 'pull abs', 'pulls ups', 'pool ups', 'poolaps', 'pullaps', 'klimmzuege', 'klimmzug', 'klimmzuge', 'klimm zuege', 'barfiks', 'tractions', 'dominadas', 'عقلة', 'عقله', 'بول اب', 'بول ابس'],
  dip: ['dips', 'dip', 'tips', 'dibs', 'dipps', 'fondos', 'متوازي', 'ديبس', 'دبس', 'barren dips'],
  bench: ['bankdruecken', 'bank druecken', 'bench press', 'bench', 'benchpress', 'bank', 'bankdrucken', 'bankdruck', 'developpe couche', 'press de banca', 'gogus press', 'بنش برس', 'بنش', 'بنج برس', 'ضغط صدر'],
  row: ['rudern', 'rudern eng', 'ruder', 'row', 'rows', 'rowing', 'remo'],
  tbar: ['t bar', 't bar rudern', 't bar row', 'tibar', 'tee bar', 'teebar'],
  squat: ['kniebeugen', 'kniebeuge', 'squats', 'squat', 'knie beugen', 'sentadillas', 'comelme', 'سكوات', 'سكوت'],
  deadlift: ['kreuzheben', 'kreuz heben', 'deadlift', 'deadlifts', 'dead lift', 'peso muerto', 'souleve de terre', 'ديدلفت', 'ديد ليفت'],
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
  // Der längste Name gewinnt, die Reihenfolge ist egal: "Kurzhantel Bankdrücken" ist nicht "Bankdrücken"
  const ws = new Set(s.split(' '));
  for (const [n, id] of ix.names) if (n.length > 3 && ((' ' + s + ' ').includes(' ' + n + ' ') || (n.includes(' ') && n.split(' ').every(w => ws.has(w))))) return id;
  let best: string | null = null, bd = 9; const sq = s.replace(/ /g, '');
  for (const [n, id] of ix.names) { const q = n.replace(/ /g, ''), lim = q.length >= 9 ? 3 : q.length >= 6 ? 2 : q.length >= 5 ? 1 : 0; if (Math.abs(q.length - sq.length) > lim) continue; const x = dist(sq, q); if (x <= lim && x < bd) { bd = x; best = id; } }
  return best;
}
const KG = /^(kg|kgs|kilo|kilos|kilogramm|killer|kilogram|kilograms|كيلو|كغ)$/, MAL = /^(x|mal|times|kere|fois|por|veces|في|a|je|wdh|wiederholungen|wiederholung|reps|rep|tekrar|repetitions|repetition|repeticiones|repeticion|تكرار|تكرارات|مرات|عدات|عده)$/, REP = /^(wdh|wieder|reps?$|tekrar|repet|تكرار|مرات|عد)/, SETS = /^(saetze|saetzen|satz|sets|set|series|serie|مجموعات|مجموعه)$/;
const SKIP = /^(und|dann|and|then|mit|with|bei|at|auf|heute|today|habe|hab|ich|gemacht|noch|plus|danach|nochmal|sonra|ve|puis|et|y|luego|con|avec|و|ثم|dazu|gab|es|waren|war|zusatz|zusatzgewicht|jeweils|pro|seite|also|aeh|aehm|hm|hmm|ja|genau|ok|okay|so|geschafft|geschaft|gehabt|gewesen|fuer|for|runde|runden|das|der|die|den|dem|mein|meine|gewicht|weight|ohne|koerpergewicht|ende|schluss|weiter|gut|sehr|etwas|bisschen|schwer|leichter|schwerer|leicht|hinten|raus|jetzt|dabei|direkt|wieder|sekunden|sekunde|seconds|saniye|secondes|segundos|ثانيه|ثواني|i|did|my|the|was|were|of|sonunda|bir|de|del|بعدين|بعدها|عملت|كان|مع|انا)$/;
const WITH = /^(mit|with|bei|avec|con|مع|ile)$/, MIN = /^(minuten?|minutes?|dakika|minutos?|دقيقه|دقائق)$/;
const ORD = /(?:im |beim |am |der |den |in the |the )?(?:erste[nrms]?|zweite[nrms]?|dritte[nrms]?|vierte[nrms]?|fünfte[nrms]?|letzte[nrms]?|nächste[nrms]?|first|second|third|fourth|last|next|birinci|ikinci|üçüncü|première|deuxième|troisième|dernière|primera|segunda|tercera|última) (?:satz|set|série|serie)(?=\W|$)/g;
const SAME = /(?:genau |das )?(?:so )?(?:gleiche[sn]? )?(?:wie|same as|as|geçen seferki gibi|comme|como|متل|مثل|زي)? ?(?:beim |das |the )?(?:letztes mal|letzten mal|letzte mal|last time|geçen sefer|la dernière fois|la última vez|المرة الماضية|المره الماضيه|آخر مرة|اخر مره)/g;

type Tok = { n?: number; w?: string; kg?: boolean; mal?: boolean; sets?: boolean; sep?: boolean; rep?: boolean; with?: boolean; same?: boolean };
function tokens(text: string): Tok[] {
  const s = text.toLowerCase().replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)).replace(/٫/g, '.').replace(/،/g, ',').replace(SAME, ' @same ').replace(ORD, ' , ').replace(/(\d)[.,](\d)/g, '$1p$2').replace(/(\d)\s*(?:komma|point|virgule|coma)\s*(\d)/g, '$1p$2').replace(/(\d)(kg|kilos?|x|×|mal)(?=\W|\d|$)/g, '$1 $2 ').replace(/[×*✕]/g, ' x ').replace(/([,;.\n:]+)/g, ' | ');
  const o: Tok[] = []; let w1 = false;
  for (const raw of s.split(/\s+/)) {
    if (!raw) continue; if (raw === '@same') { o.push({ same: true }); continue; } if (raw === '|') { o.push({ sep: true }); continue; }
    if (/^[+]?\d+(p\d+)?$/.test(raw)) { o.push({ n: parseFloat(raw.replace('+', '').replace('p', '.')), with: w1 }); w1 = false; continue; }
    const m = raw.match(/^(\d+)x(\d+)$/); if (m) { o.push({ n: +m[1] }, { mal: true }, { n: +m[2] }); continue; }
    const r = raw.match(/^(\d+)[-–/](\d+)(?:[-–/](\d+))?(?:[-–/](\d+))?$/); if (r) { for (const x of r.slice(1)) if (x) o.push({ n: +x }); continue; }
    for (const w of fold(raw).split(' ')) { if (!w) continue; const n = wordNum(w), was = w1; w1 = WITH.test(w); const prev = o[o.length - 1]; if (MIN.test(w)) { if (prev?.n != null) prev.n = prev.n === 1 || prev.n < 10 ? prev.n * 60 : prev.n; continue; } if (KG.test(w)) o.push({ kg: true }); else if (n != null) o.push({ n, with: was }); else if (MAL.test(w)) o.push({ mal: true, rep: REP.test(w) }); else if (SETS.test(w)) o.push({ sets: true }); else o.push({ w }); }
  }
  return o;
}
export type Talk = { items: Parsed[]; pending: string | null };
export const parseText = (text: string, ix: Index, art: (id: string) => string | undefined): Parsed[] => parseTalk(text, ix, art).items;
/** last: die Übung, von der gerade die Rede ist. Dann reicht "85 mal 5". pending: genannt, aber noch ohne Zahlen. */
export function parseTalk(text: string, ix: Index, art: (id: string) => string | undefined, last?: string | null): Talk {
  type B = { words: string[]; toks: Tok[]; ex?: string };
  const T = tokens(text), blocks: B[] = []; let cur: B | null = null; const full = (b: B) => b.toks.some(t => t.n != null || t.same);
  for (const k of T) {
    if (k.sep) { cur?.toks.push(k); continue; }
    // "T-Bar" und "SZ": ein "a"/"x" zwischen Wörtern gehört nie zum Namen
    if (k.w && (!SKIP.test(k.w) || (cur && !cur.ex && !full(cur) && k.w.length > 2))) { if (!cur || cur.ex || full(cur)) blocks.push((cur = { words: [], toks: [] })); cur.words.push(k.w); }
    else if (cur) cur.toks.push(k);
    else if (last && !k.w) blocks.push((cur = { words: [], toks: [k], ex: last }));
  }
  const out: Parsed[] = []; let pending: string | null = null;
  blocks.forEach((b, i) => {
    const said = b.words.join(' '), ex = b.ex ?? findEx(said, ix), a = ex ? art(ex) : undefined; if (!full(b)) { if (ex && !b.ex && i === blocks.length - 1) pending = ex; return; }
    if (b.toks.some(k => k.same)) { out.push({ ex, said, kg: null, reps: [], same: true }); return; }
    // Teile an Kommas nur trennen, wenn dahinter wieder ein Gewicht steht ("80 mal 8, 85 mal 5")
    const parts: Tok[][] = [[]]; for (const k of b.toks) if (k.sep) parts.push([]); else parts[parts.length - 1].push(k);
    const seg: Tok[][] = []; for (const p of parts) { const own = p.some(k => k.kg) || (p.some(k => k.mal && !k.rep) && p.filter(k => k.n != null).length >= 2); if (own && seg.length && !seg[seg.length - 1].some(k => k.n != null)) seg[seg.length - 1].push(...p); else if (own || !seg.length) seg.push(...cut(p)); else seg[seg.length - 1].push(...p); }
    for (const p of seg) { const r = readSets(p, a === 'body'); if (r.kg != null || r.reps.length) out.push({ ex, said, ...r }); }
  });
  return { items: out, pending };
}
/** "80 Kilo 8 85 Kilo 6" ohne Komma: vor jedem weiteren Gewicht trennen. */
function cut(p: Tok[]): Tok[][] {
  const at = p.flatMap((k, i) => (k.kg && p[i - 1]?.n != null ? [i - 1] : [])); if (at.length < 2) return [[...p]];
  if (!p.slice(0, at[0]).some(k => k.n != null)) return at.map((a, i) => p.slice(i ? a : 0, at[i + 1]));
  return at.map((a, i) => p.slice(i ? at[i - 1] + 2 : 0, a + 2)); // "8 mit 80 Kilo, 6 mit 85 Kilo"
}
/** Die Diktierfunktion klebt Zahlen zusammen: "8 8 7" wird zu "887". */
export function unglue(n: number): number[] | null {
  const s = String(n), o: number[] = []; if (!/^\d+$/.test(s)) return null;
  for (let i = 0; i < s.length;) { const two = +s.slice(i, i + 2); if (i + 1 < s.length && ((two >= 10 && two <= 20) || two === 25 || two === 30)) { o.push(two); i += 2; } else if (s[i] === '0') return null; else { o.push(+s[i]); i++; } }
  return o.length > 1 ? o : null;
}
function readSets(p: Tok[], body: boolean): { kg: number | null; reps: number[] } {
  const q = p.filter(k => k.n != null || k.kg || k.mal || k.sets); let kg: number | null = null; const k = q.findIndex((x, i) => x.kg && q[i - 1]?.n != null);
  let rest = q; if (k > 0) { kg = q[k - 1].n!; rest = [...q.slice(0, k - 1), ...q.slice(k + 1)]; }
  // "3 Sätze (à) 8", "3 Sätze 8 8 7"
  const si = rest.findIndex((x, i) => x.sets && rest[i - 1]?.n != null); let sets: number | null = null;
  if (si > 0) { sets = rest[si - 1].n!; rest = [...rest.slice(0, si - 1), ...rest.slice(si + 1)]; }
  // "Dips mit 20, zehn neun acht" und "8 Wiederholungen mit 80"
  if (kg == null) { const i = rest.findIndex((x, k) => x.with && x.n != null && !rest[k + 1]?.rep && !rest[k + 1]?.sets); if (i >= 0 && rest.filter(x => x.n != null).length > 1) { kg = rest[i].n!; rest = rest.filter((_, k) => k !== i && !(k === i + 1 && rest[k].mal && i === 0)); } }
  const glued = (x: Tok): Tok[] => { const n = x.n; if (n == null || !Number.isInteger(n) || !(n > 200 || (kg != null && n > 40 && n % 10))) return [x]; const u = unglue(n); return u ? u.map(v => ({ n: v })) : [x]; };
  if (kg != null || body) rest = rest.flatMap(glued); else rest = rest.flatMap((x, i) => (i ? glued(x) : [x]));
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
      else if (v.length === 1 && (g.length > 1 || !Number.isInteger(v[0]) || v[0] > 30)) { if (v[0] > 30 || v[0] >= 2 * Math.max(...g.slice(1).flat(), 0) || !Number.isInteger(v[0])) { kg = v[0]; v = []; } }
    }
    if (v.length === 2 && ok(v[0]) && ok(v[1])) { const [n, r] = v[0] <= 10 ? v : [v[1], v[0]]; if (n <= 10) for (let j = 0; j < n; j++) reps.push(r); else reps.push(...v); }
    else reps.push(...v.filter(ok));
  });
  if (sets && ok(sets) && sets <= 20 && reps.length === 1) reps = Array.from({ length: sets }, () => reps[0]);
  return { kg, reps };
}

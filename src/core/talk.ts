import { fold, parseTalk, findEx, type Index, type Parsed } from './parse';
/** Aus Gesprochenem werden Einträge. Jeder Satz verändert die Liste, gespeichert wird erst nach der Bestätigung. */
export type Line = Parsed & { id: string };
export type TalkState = { lines: Line[]; last: string | null; day: number };
export type Did = 'add' | 'fix' | 'undo' | 'day' | 'name' | 'save' | 'done' | 'ask' | 'none';

const SAVE = /^(ok |okay |ja |bitte )?(speichern|speicher|speicher das|abspeichern|save|save it|kaydet|enregistre|enregistrer|guardar|guarda|احفظ|سجل)( bitte| please| ab| es| das)?$/;
const DONE = /^(ok |okay |so |ja )?(fertig|ich bin fertig|das war s|das wars|das war es|das war alles|done|that s it|that s all|finished|bitti|bu kadar|c est tout|termine|fini|listo|eso es todo|خلص|خلصت|انتهيت|هيك بس|بس هيك)$/;
const UNDO = /^(loesch|streich|entfern|weg damit|das weg|delete|remove|undo|sil|supprime|efface|borra|quita|احذف|امسح|شيل)/;
const FIX = /^(nein|nee|ne|noe|quatsch|falsch|korrektur|korrigier|sorry|moment|doch|ich meine|ich meinte|no|wrong|i mean|hayir|yanlis|non|pardon|perdon|لا|لأ|غلط|قصدي)( |$)/;
const ASK = /^(was|wann|wie|welche[nrs]?|wo|wer|warum|wieso|soll|sollte|kann|zeig|sag|what|when|how|which|where|why|should|show|tell|ne|hangi|kac|nasil|nerede|neden|que|quoi|quel|quelle|combien|quand|comment|ou|pourquoi|qu|cual|cuanto|cuantos|cuando|como|donde|por que|ماذا|ما|شو|ايش|وش|كم|كيف|متي|ايمتي|اين|وين|ليش|لماذا|قديش|اي)( |$)/;
const DAYS: [RegExp, number][] = [[/\b(vorgestern|the day before yesterday|evvelsi gun|avant hier|anteayer)\b|اول امس|اول مبارح/, 2], [/\b(gestern|yesterday|dun|ayer)\b|امس|مبارح/, 1]];

export const isAsk = (s: string) => ASK.test(fold(s)) || /[?؟]\s*$/.test(s);
export function step(st: TalkState, text: string, ix: Index, art: (id: string) => string | undefined, id: () => string): { st: TalkState; did: Did } {
  const f = fold(text); if (!f) return { st, did: 'none' };
  if (SAVE.test(f)) return { st, did: 'save' }; if (DONE.test(f)) return { st, did: 'done' };
  const at = st.lines.length - 1, cur = st.lines[at];
  if (UNDO.test(f)) return cur ? { st: { ...st, lines: st.lines.slice(0, -1), last: st.lines[at - 1]?.ex ?? null }, did: 'undo' } : { st, did: 'none' };
  // Der Tag gilt für das ganze Training
  let day = st.day, rest = text; for (const [re, n] of DAYS) if (re.test(f)) { day = n; rest = f.replace(re, ' ').trim(); break; }
  const same = /letzte[sn]? mal|last time|gecen sefer|derniere fois|ultima vez|المره الماضيه|اخر مره/.test(f);
  const p = parseTalk(FIX.test(f) ? rest.replace(/^\s*\S+/, '') : rest, ix, art, st.last);
  if (FIX.test(f) && cur) {
    const x = p.items[0]; if (x && (!x.ex || x.ex === cur.ex || !cur.ex)) return { st: { ...st, day, last: x.ex ?? cur.ex, lines: [...st.lines.slice(0, -1), { ...cur, ex: cur.ex ?? x.ex, kg: x.kg ?? cur.kg, reps: x.reps.length ? x.reps : cur.reps, same: x.same || (cur.same && !x.reps.length) }] }, did: 'fix' };
    if (!x) { const e = p.pending ?? findEx(rest.replace(/^\s*\S+/, ''), ix); if (e) return { st: { ...st, last: e, lines: [...st.lines.slice(0, -1), { ...cur, ex: e }] }, did: 'fix' }; return { st, did: 'none' }; }
  }
  if (!p.items.length || (isAsk(text) && !same)) { if (isAsk(text)) return { st, did: 'ask' }; if (p.pending) return { st: { ...st, last: p.pending, day }, did: 'name' }; return { st: { ...st, day }, did: day !== st.day ? 'day' : 'none' }; }
  const lines = [...st.lines];
  for (const x of p.items) {
    const l = lines[lines.length - 1];
    if (l && x.ex && l.ex === x.ex && !x.same && !l.same && (x.kg == null || l.kg == null || x.kg === l.kg) && (x.kg == null || x.kg === l.kg || !l.reps.length)) lines[lines.length - 1] = { ...l, kg: x.kg ?? l.kg, reps: [...l.reps, ...x.reps] };
    else lines.push({ ...x, id: id() });
  }
  return { st: { lines, last: p.pending ?? p.items[p.items.length - 1].ex ?? st.last, day }, did: 'add' };
}

/** Fragen, die die App ohne KI aus den eigenen Daten beantwortet. */
export type Ask = 'best' | 'last' | 'next' | 'today' | 'week' | 'month' | 'stall' | 'missing';
const HAS: [Ask, RegExp][] = [
  ['stall', /nicht weiter|stillstand|stagnier|stecke|haenge|stuck|plateau|stall|takildi|stagne|estanc|توقفت|ثابت/], ['missing', /fehlt|fehlen|vernachlaess|missing|neglect|eksik|manque|falta|ناقص|ينقص/],
  ['month', /monat|month|\bay|\bmois\b|\bmes\b|شهر/], ['week', /woche|week|hafta|semaine|semana|اسبوع|fortschritt|progress|wie lauf|gelisim|progres/],
  ['best', /best|rekord|record|maximum|\bmax\b|meiste|staerkst|schwerst|en iyi|rekor|meilleur|mejor|افضل|احسن|اعلي|رقم/], ['last', /letzt|zuletzt|\blast\b|gecen|son\b|dernier|ultim|اخر|الماضي/],
  ['next', /naechst|wie viel|wieviel|soll|nehmen|gewicht|\bnext\b|how much|weight|should|sonraki|kac|combien|prochain|cuanto|siguiente|كم|وزن|قديش/], ['today', /heute|trainier|dran|\btoday\b|train|bugun|calis|aujourd|travaille|hoy|entren|اليوم|اتدرب|اتمرن/]];
export function askKind(text: string, ix: Index): { kind: Ask | null; ex: string | null } {
  const f = fold(text), ex = findEx(f, ix), k = HAS.filter(([, r]) => r.test(f)).map(x => x[0]);
  if (ex) return { kind: k.find(x => x === 'best' || x === 'last') ?? 'next', ex };
  return { kind: k.find(x => ['stall', 'missing', 'month'].includes(x)) ?? k.find(x => x === 'today') ?? k.find(x => x === 'week') ?? null, ex: null };
}
/** Welcher Tag im Plan war das? Nur wenn mindestens zwei Übungen und die Hälfte des Gesagten passen. */
export function matchDay<D extends { items: { ex: string }[] }>(days: D[], said: string[]): D | undefined {
  const s = [...new Set(said)], n = (d: D) => s.filter(e => d.items.some(i => i.ex === e)).length; const b = [...days].sort((x, y) => n(y) - n(x))[0];
  return b && n(b) >= 2 && n(b) * 2 >= s.length ? b : undefined;
}

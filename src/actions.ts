import N from '../modules/gymro-native';
import { autoPlan, workSeconds, isRecord, nextStep, phaseAt, rankDays, stalled, topSet, weightAt, e1rm, isWork, diffDays, type Session } from './core/logic';
import { totals } from './core/analyze';
import type { Exercise, PlanDay, PlanItem, SetRow, SetType, Workout } from './core/types';
import { activePlan, all, cfg, ex, get, getLive, lastByGroup, put, remove, sessionsOf, setLive, setsOf, today, trainings, uuid, weekDates, type Live, type LiveItem } from './store';
import { startAuto, getTimer, startRest, stopTimer } from './timer';
import { exName, kgText, repsText, secText, t, ago } from './i18n';

export const bwAt = (d = today()) => weightAt(all('body'), d);
export const lastSession = (e: string): Session | undefined => sessionsOf(e, getLive()?.w).filter(s => !s.start).at(-1) ?? sessionsOf(e, getLive()?.w).at(-1);
export const setText = (e: Exercise, s: Pick<SetRow, 'kg' | 'reps' | 'repsMax' | 'sec'>) => (e.hold ? secText(s.sec) : e.art === 'body' ? `${repsText(s.reps, s.repsMax)}×` : s.kg == null && s.reps == null ? '–' : `${kgText(e, s.kg)} × ${repsText(s.reps, s.repsMax)}`);
export const kgSub = (e: Exercise) => t(e.art === 'belt' ? 'kgBelt' : e.art === 'db' ? 'kgDb' : e.art === 'bar' ? (e.bar === 0 ? 'kgPlain' : 'kgBar') : e.art === 'side' ? 'kgSide' : 'kgStack');

/** Vorschlag für eine Übung: Gewicht aus dem Verlauf, Wiederholungen wie beim letzten Mal. */
export function suggest(id: string, lo: number | null, hi: number | null, start?: number | null) {
  const e = ex(id)!, live = getLive(), ss = sessionsOf(id, live?.w), n = nextStep(e, ss, lo, hi, today(), start), last = lastSession(id), sets = last?.sets.filter(isWork) ?? [], up = n.why === 'up';
  const reps = (i: number) => { const s = sets[Math.min(i, sets.length - 1)]; return up ? lo ?? s?.reps ?? null : s?.reps ?? lo ?? null; };
  return { ...n, last, reps, sec: topSet(e, sets)?.sec ?? (e.hold ? lo : null) };
}
export function whyText(id: string, n: ReturnType<typeof suggest>) {
  const e = ex(id)!; if (e.art === 'body') return '';
  return n.why === 'up' ? t('whyUp', { kg: kgText({ art: 'bar' }, n.delta ?? 0) }) : n.why === 'down' ? t('whyDown') : n.why === 'break' ? t('whyBreak') : '';
}
const toItem = (p: PlanItem): LiveItem => { const s = suggest(p.ex, p.lo, p.hi, p.kg); return { id: uuid(), ex: p.ex, sets: p.sets, lo: p.lo, hi: p.hi, rest: p.rest, note: p.note, ss: p.ss, kg: s.kg, reps: s.reps(0), sec: s.sec ?? null, why: whyText(p.ex, s) }; };
export const blankItem = (id: string): PlanItem => { const e = ex(id)!; return { id: uuid(), ex: id, sets: 3, lo: e.lo, hi: e.hi, rest: e.rest }; };

/** Woche im Plan. Leichte Woche: ein Satz weniger. */
export function planWeek() { const p = activePlan(); if (!p) return null; const w = Math.floor(diffDays(p.start, today()) / 7) + 1; return w < 1 || w > p.weeks ? null : { w, of: p.weeks, light: w === p.deload, test: w === p.test }; }
export const dayItems = (d: PlanDay) => { const light = planWeek()?.light; return light ? d.items.map(i => ({ ...i, sets: Math.max(1, i.sets - 1) })) : d.items; };
export function ranked() { const p = activePlan(); if (!p) return []; const last: Record<string, string> = {}; for (const w of trainings()) if (w.dayId && !last[w.dayId]) last[w.dayId] = w.date; return rankDays(p.days, lastByGroup(), last, ex, today()); }

export function startWorkout(d?: PlanDay) {
  if (getLive()) return; const w = uuid(), now = Date.now(), items = d ? dayItems(d).filter(i => ex(i.ex)).map(toItem) : [];
  put('workout', { id: w, date: today(), start: now, dayId: d?.id, day: d?.name });
  setLive({ w, start: now, day: d?.name, items, cur: 0, type: 'n', rests: [], recs: [] }); widget();
}
const upd = (f: (l: Live) => Live) => { const l = getLive(); if (l) setLive(f(l)); };
export const setsIn = (item: LiveItem) => { const l = getLive(); return l ? setsOf(l.w).filter(s => s.ex === item.ex) : []; };
export const doneOf = (item: LiveItem) => setsIn(item).filter(s => s.type === 'n').length;
export const patchItem = (i: number, p: Partial<LiveItem>) => upd(l => ({ ...l, items: l.items.map((x, k) => (k === i ? { ...x, ...p } : x)) }));
export const goTo = (i: number) => { const l = getLive(); if (l && i >= 0 && i < l.items.length) setLive({ ...l, cur: i, type: 'n' }); };
export const setType = (x: SetType) => upd(l => ({ ...l, type: x }));
export const addItems = (ids: string[]) => upd(l => { const n = ids.filter(id => ex(id)).map(id => toItem(blankItem(id))); return { ...l, items: [...l.items, ...n], cur: l.items.length ? l.cur : 0 }; });
export const swapItem = (i: number, id: string) => upd(l => ({ ...l, items: l.items.map((x, k) => (k === i ? { ...toItem({ ...blankItem(id), sets: x.sets }), ss: x.ss } : x)) }));
export const dropItem = (i: number) => upd(l => { const items = l.items.filter((_, k) => k !== i); return { ...l, items, cur: Math.max(0, Math.min(l.cur > i ? l.cur - 1 : l.cur, items.length - 1)) }; });
export const moveItem = (i: number, d: 1 | -1) => upd(l => { const j = i + d; if (j < 0 || j >= l.items.length) return l; const items = [...l.items], id = items[l.cur]?.id; [items[i], items[j]] = [items[j], items[i]]; return { ...l, items, cur: Math.max(0, items.findIndex(x => x.id === id)) }; });

/** Wer ist nach diesem Satz dran? Supersätze wechseln ohne Pause. */
export function nextIndex(l: Live): number | null {
  let a = l.cur; while (a > 0 && l.items[a - 1].ss) a--; let b = l.cur; while (l.items[b]?.ss && b < l.items.length - 1) b++;
  const open = (i: number) => doneOf(l.items[i]) < l.items[i].sets;
  if (b > a) { const n = b - a + 1; for (let k = 1; k <= n; k++) { const i = a + ((l.cur - a + k) % n); if (open(i)) return i; } } else if (open(l.cur)) return l.cur;
  for (let k = 1; k < l.items.length; k++) { const i = (l.cur + k) % l.items.length; if (open(i)) return i; }
  return null;
}
export type SaveResult = { record?: { ex: Exercise; from: number; to: number; set: SetRow }; id: string };
export function saveSet(sec?: number, noRest?: boolean): SaveResult | null {
  const l = getLive(); if (!l) return null; const it = l.items[l.cur], e = ex(it.ex); if (!e) return null; const now = Date.now();
  if (e.hold ? !sec : !it.reps) return null;
  const before = [...sessionsOf(it.ex, l.w).flatMap(s => s.sets), ...setsIn(it)], pause = l.restFrom ? Math.round((now - l.restFrom) / 1000) : undefined;
  const row = { id: uuid(), w: l.w, ex: it.ex, nr: setsOf(l.w).length + 1, type: l.type, kg: e.art === 'body' ? null : it.kg, reps: e.hold ? null : it.reps, ...(e.hold ? { sec } : {}), ...(pause && pause < 1800 ? { rest: pause } : {}), at: now };
  const rec = l.type !== 'w' && isRecord(e, { ...row, upd: now }, before), top = rec ? topSet(e, before) : undefined;
  put('set', row);
  const val = (s: { kg: number | null; reps: number | null; repsMax?: number; sec?: number }) => (e.hold ? s.sec ?? 0 : e.art === 'body' ? s.repsMax ?? s.reps ?? 0 : s.kg ?? 0), last = lastSession(it.ex)?.sets.filter(isWork) ?? [], n = doneOf(it);
  const nl: Live = { ...getLive()!, type: 'n', restFrom: now, rests: pause && pause < 1800 && l.type === 'n' ? [...l.rests, pause] : l.rests, recs: rec ? [...l.recs, row.id] : l.recs };
  // Nächster Satz: gleiches Gewicht, Wiederholungen vom gleichen Satz beim letzten Mal
  nl.items = nl.items.map((x, k) => (k === l.cur && l.type === 'n' && it.kg === last[n]?.kg && last[n]?.reps ? { ...x, reps: last[n].reps } : x));
  const ni = l.type === 'n' ? nextIndex(nl) : l.cur; const jump = ni != null && ni !== l.cur && it.ss !== undefined && inSuper(nl, l.cur, ni);
  if (jump) nl.cur = ni; setLive(nl);
  if (!noRest) { if (jump && doneOf(nl.items[ni]) < doneOf(it)) stopTimer(); else if (l.type === 'd') stopTimer(); else startRest(l.type === 'w' ? Math.min(60, it.rest) : it.rest, ni == null ? t('allDone') : nextText(nl, ni)); }
  widget();
  return { id: row.id, ...(rec && top ? { record: { ex: e, from: val(top), to: val(row), set: { ...row, upd: now } } } : {}) };
}
const inSuper = (l: Live, a: number, b: number) => { const [x, y] = a < b ? [a, b] : [b, a]; for (let i = x; i < y; i++) if (!l.items[i].ss) return false; return true; };
export function nextText(l: Live, i: number) { const it = l.items[i], e = ex(it.ex)!; return `${exName(e)} · ${setText(e, { kg: it.kg, reps: it.reps, sec: it.sec ?? undefined })}`; }
export function undoSet() { const l = getLive(); if (!l) return; const s = setsOf(l.w).at(-1); if (!s) return; remove('set', s.id); const i = l.items.findIndex(x => x.ex === s.ex); setLive({ ...getLive()!, cur: i < 0 ? l.cur : i, recs: l.recs.filter(r => r !== s.id), restFrom: undefined }); stopTimer(); }
/** Nach der Pause weiter. */
export function advance() { const l = getLive(); stopTimer(); if (!l) return; const n = nextIndex(l); if (n != null && n !== l.cur) setLive({ ...l, cur: n, type: 'n' }); }
export function finishWorkout(): string | null {
  const l = getLive(); if (!l) return null; const w = get('workout', l.w), sets = setsOf(l.w); stopTimer();
  if (!sets.length || !w) { if (w) remove('workout', w.id); setLive(null); widget(); return null; }
  put('workout', { ...w, end: Date.now(), recs: l.recs, avgRest: l.rests.length ? Math.round(l.rests.reduce((a, b) => a + b, 0) / l.rests.length) : undefined } as Workout); setLive(null); widget(); return w.id;
}
export function discardWorkout() { const l = getLive(); if (!l) return; for (const s of setsOf(l.w)) remove('set', s.id); remove('workout', l.w); stopTimer(); setLive(null); widget(); }
/* Geführtes Training: Zeiten kommen aus dem Plan oder aus der eigenen Einstellung */
export function tempo(id: string, lo: number | null, hi: number | null, rest: number, sec?: number | null): [number, number] { const e = ex(id)!; return cfg().tempo[id] ?? [e.hold ? sec ?? lo ?? 30 : e.work ?? workSeconds(lo, hi), rest]; }
export const liveSteps = (l: Live, done = doneOf) => autoPlan(l.items.map(x => { const [work, rest] = tempo(x.ex, x.lo, x.hi, x.rest, x.sec); return { sets: x.sets, done: done(x), work, rest, ss: x.ss }; }), cfg().prep);
type W = NonNullable<Live['auto']>['plan'][number];
function runAuto(l: Live, p: ReturnType<typeof liveSteps>, open: W[] = []) {
  setLive({ ...l, type: 'n', restFrom: undefined, cur: p[0].item, auto: { plan: [...open, ...p.flatMap((x, i) => (x.kind === 'work' ? [{ i, item: l.items[x.item].id, n: x.n, s: x.s }] : []))], ok: [] } });
  startAuto(p.map(x => ({ kind: x.kind, s: x.s, item: l.items[x.item].id, n: x.n, text: nextText(l, x.item) })));
}
/** Am Anfang gibt es mindestens 15 Sekunden, um zum Gerät zu gehen. */
export function beginAuto() { const l = getLive(); if (!l) return; const p = liveSteps(l); if (!p.length) return; stopTimer(); if (p[0].kind === 'prep') p[0].s = Math.max(15, p[0].s); runAuto(l, p); }
/** Bis wohin die Uhr schon ist. Alles davor ist gemacht oder wartet auf die Bestätigung. */
export function autoAt(l: Live) { const h = l.auto?.hold, s = (h?.s ?? getTimer()) as ReturnType<typeof getTimer>; if (!s || s.kind !== 'auto') return Infinity; return s.phases[phaseAt(s.phases, h?.at ?? Date.now()).i]?.i ?? Infinity; }
const groupOf = (l: Live, id: string) => { let a = l.items.findIndex(x => x.id === id), b = a; while (a > 0 && l.items[a - 1].ss) a--; while (l.items[b]?.ss && b < l.items.length - 1) b++; return [a, b]; };
export function canLater(l: Live, id: string) { const at = autoAt(l), [a, b] = groupOf(l, id), g = l.items.slice(a, b + 1).map(x => x.id); return !!l.auto?.plan.some(w => w.i >= at && !g.includes(w.item)); }
/** Gerät besetzt: Die Übung rutscht ans Ende, die Uhr geht mit der nächsten weiter. Noch nicht bestätigte Sätze bleiben stehen. */
export function laterAuto(id: string) {
  const l = getLive(); if (!l?.auto || !canLater(l, id)) return; const at = autoAt(l), gone = l.auto.plan.filter(w => w.i < at), open = gone.filter(w => !l.auto!.ok.includes(w.i)).map(w => ({ ...w, i: w.i - 1e4 }));
  const [a, b] = groupOf(l, id), rest = [...l.items.slice(0, a), ...l.items.slice(b + 1)], cut = (x: LiveItem[]) => x.map((y, i) => (i === x.length - 1 && y.ss ? { ...y, ss: false } : y)), nl = { ...l, items: [...cut(rest), ...cut(l.items.slice(a, b + 1))] };
  const p = liveSteps(nl, x => Math.max(doneOf(x), ...gone.filter(w => w.item === x.id).map(w => w.n))); if (!p.length) return; stopTimer(); if (p[0].kind === 'prep') p[0].s = Math.max(15, p[0].s); runAuto(nl, p, open);
}
/** Übung, um die es in der Führung gerade geht: erst offene Sätze, dann die laufende. */
export function autoEx(l: Live) { const at = autoAt(l), w = l.auto?.plan.find(x => !l.auto!.ok.includes(x.i) && x.i < at) ?? l.auto?.plan.find(x => x.i >= at); return l.items.find(x => x.id === w?.item)?.ex; }
/** Beim Reden während der Führung: trägt den ältesten noch nicht bestätigten Satz dieser Übung ein. Die Uhr läuft weiter. */
export function sayAuto(exId: string, kg: number | null, reps: number): boolean {
  const l = getLive(); if (!l?.auto) return false; const w = l.auto.plan.find(x => !l.auto!.ok.includes(x.i) && l.items.find(y => y.id === x.item)?.ex === exId), it = w && l.items.find(y => y.id === w.item); if (!w || !it) return false;
  return !!saveAuto(w.i, { kg: kg ?? it.kg, reps, sec: reps });
}
export const endAuto = () => { stopTimer(); upd(l => ({ ...l, auto: undefined, restFrom: undefined })); };
/** Trägt einen gemachten Satz ein. Ohne v wird er weggelassen. Von selbst speichert die App hier nichts. */
export function saveAuto(k: number, v?: { kg: number | null; reps: number | null; sec: number }): SaveResult | null {
  const l = getLive(), w = l?.auto?.plan.find(x => x.i === k); if (!l?.auto || !w || l.auto.ok.includes(k)) return null; const auto = { ...l.auto, ok: [...l.auto.ok, k] }, i = l.items.findIndex(x => x.id === w.item); let r: SaveResult | null = null;
  if (v && i >= 0) { const it = l.items[i], hold = ex(it.ex)?.hold; setLive({ ...l, cur: i, type: 'n', restFrom: undefined, items: l.items.map((x, n) => (n === i ? { ...x, kg: v.kg, reps: hold ? x.reps : v.reps } : x)) }); r = saveSet(hold ? v.sec : undefined, true); if (!r) return null; }
  upd(x => ({ ...x, restFrom: undefined, auto })); return r;
}
export const recsOf = (w: Workout): string[] => (w as Workout & { recs?: string[] }).recs ?? [];
export const avgRest = (w: Workout) => (w as Workout & { avgRest?: number }).avgRest;

export function widget() { try { const l = getLive(), r = ranked()[0], d = activePlan()?.days[r?.i ?? 0]; N?.setWidget(t('weekOf', { n: weekDates().length, g: cfg().goal }), l ? l.day ?? t('freeWorkout') : d?.name ?? t('freeWorkout'), l ? t('running') : r?.since != null ? t('lastTime') + ' ' + ago(r.since) : ''); } catch {} }

/* Auswertung ohne Internet */
export const maxOf = (id: string, sets: SetRow[], date: string) => { const e = ex(id)!, bw = bwAt(date); let b: { v: number; s: SetRow } | null = null; for (const s of sets) { if (!isWork(s)) continue; const v = e1rm(e.art, s.kg, s.reps, bw); if (v != null && (!b || v > b.v)) b = { v, s }; } return b; };
export const bestSet = (id: string) => topSet(ex(id)!, sessionsOf(id).flatMap(s => s.sets));
export const isStalled = (id: string) => stalled(ex(id)!, sessionsOf(id).filter(s => !s.start), bwAt);
export const restDone = () => { const s = getTimer(); return !s || phaseAt(s.phases, Date.now()).i >= s.phases.length; };
/** Alles zu einer Übung auf einen Blick. Startwerte zählen als Bestwert, aber nicht in den Summen. */
export function overview(id: string) { const ss = sessionsOf(id), real = ss.filter(s => !s.start), top = ss.map(s => maxOf(id, s.sets, s.date)).filter(x => x != null).sort((a, b) => b.v - a.v)[0]; return { best: bestSet(id), max: top, n: real.length, ...totals(real.flatMap(s => s.sets)) }; }
/** Wie viel das geschätzte Maximum in den letzten Tagen gestiegen ist. Braucht drei Trainings mit Werten. */
export function gain(id: string, from: string) { const v = sessionsOf(id).filter(s => !s.start && s.date >= from).map(s => maxOf(id, s.sets, s.date)?.v).filter(x => x != null); return v.length < 3 ? null : Math.max(...v.slice(1)) - v[0]; }

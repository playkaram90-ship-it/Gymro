import type { Exercise, Group, Muscle, PlanDay, PlanItem, Pause, SetRow, Workout, BodyRow } from './types';

export const GROUP: Record<Muscle, Group> = { chest: 'chest', lats: 'back', upback: 'back', traps: 'back', lowback: 'back', front: 'shoulders', side: 'shoulders', rear: 'shoulders', biceps: 'biceps', forearms: 'biceps', triceps: 'triceps', abs: 'core', obliques: 'core', glutes: 'legs', quads: 'legs', hams: 'legs', calves: 'legs', adduct: 'legs', neck: 'back' };
export const GROUPS: Group[] = ['back', 'chest', 'shoulders', 'biceps', 'triceps', 'core', 'legs'];

/* Datum: immer als Ortszeit "JJJJ-MM-TT" */
export const iso = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const day = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s: string, n: number) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a: string, b: string) => Math.round((day(b).getTime() - day(a).getTime()) / 864e5);
export const monday = (s: string) => addDays(s, -((day(s).getDay() + 6) % 7));

export const round = (n: number, step: number) => Math.round(Math.round(n / step) * step * 100) / 100;

/** "5–7" wird 5 und 7. Leer bleibt leer. */
export function parseReps(r: unknown): { reps: number | null; max?: number } {
  const n = (String(r ?? '').match(/\d+/g) || []).map(Number);
  if (!n.length) return { reps: null };
  return n.length > 1 && n[n.length - 1] !== n[0] ? { reps: n[0], max: n[n.length - 1] } : { reps: n[0] };
}

/** Geschätztes Maximum nach Epley. Ohne Gewicht, ohne Wiederholungen oder über 15 gibt es keinen Wert. */
export function e1rm(art: string, kg: number | null, reps: number | null, bw?: number | null): number | null {
  if (art === 'body' || kg == null || !reps || reps < 1 || reps > 15) return null;
  if (reps === 1) return kg;
  if (art === 'belt') return bw ? (kg + bw) * (1 + reps / 30) - bw : null;
  return kg * (1 + reps / 30);
}
export const rough = (reps: number | null) => (reps ?? 0) >= 10;

/** Körpergewicht am Tag des Satzes: letzter Wert davor, sonst der erste danach. */
export function weightAt(rows: BodyRow[], date: string): number | null {
  const w = rows.filter(r => r.kg && !r.del).sort((a, b) => (a.date < b.date ? -1 : 1));
  const before = w.filter(r => r.date <= date).pop();
  return (before ?? w[0])?.kg ?? null;
}

export const PLATES: [number, string, number][] = [[25, '#cf1b2b', 92], [20, '#1450c8', 92], [15, '#f7b500', 82], [10, '#138a4b', 72], [5, '#ffffff', 58], [2.5, '#161412', 46]];
export type Plate = [number, string, number];
export function plates(w: number): Plate[] {
  const o: Plate[] = [];
  for (const p of PLATES) while (w >= p[0] - 0.01) { o.push(p); w -= p[0]; }
  w = Math.round(w * 100) / 100;
  if (w > 0) o.push([w, '#9a9a9a', 38]);
  return o;
}

/* Verlauf */
export type Session = { date: string; start?: boolean; sets: SetRow[] };
export const isWork = (s: SetRow) => s.type !== 'w' && !s.del;
const val = (ex: Exercise, s: SetRow) => (ex.hold ? s.sec ?? null : ex.art === 'body' ? s.repsMax ?? s.reps : s.kg);
export const setValue = val;
const cmp = (ex: Exercise) => (a: SetRow, b: SetRow) => (val(ex, b) ?? -1e9) - (val(ex, a) ?? -1e9) || (b.repsMax ?? b.reps ?? 0) - (a.repsMax ?? a.reps ?? 0);
export const topSet = (ex: Exercise, sets: SetRow[]) => sets.filter(s => isWork(s) && val(ex, s) != null).sort(cmp(ex))[0];

/** Ist der neue Satz besser als alles davor? Das erste Mal ist kein Rekord. */
export function isRecord(ex: Exercise, s: SetRow, before: SetRow[]): boolean {
  const v = val(ex, s); if (v == null || !isWork(s)) return false;
  const b = topSet(ex, before); if (!b) return false;
  const bv = val(ex, b)!;
  if (v > bv) return true;
  return ex.art !== 'body' && !ex.hold && v === bv && b.reps != null && s.reps != null && s.reps > (b.repsMax ?? b.reps);
}

export type Next = { kg: number | null; why: 'start' | 'up' | 'same' | 'down' | 'break' | 'note'; delta?: number };
/** Nächster Schritt. sessions: älteste zuerst. */
export function nextStep(ex: Exercise, sessions: Session[], lo: number | null, hi: number | null, today: string, startKg?: number | null): Next {
  if (ex.art === 'body') return { kg: null, why: 'same' };
  const has = sessions.filter(s => s.sets.some(x => isWork(x) && x.kg != null));
  const last = has[has.length - 1];
  if (!last) return { kg: startKg ?? null, why: 'start' };
  const work = (s: Session) => { const top = topSet(ex, s.sets)!; return s.sets.filter(x => isWork(x) && x.type === 'n' && x.kg === top.kg); };
  const kg = topSet(ex, last.sets)!.kg!, w = work(last), step = ex.step || 2.5;
  const down = (f: number) => { const n = round(kg * f, step); return n < kg ? n : Math.max(0, kg - step); };
  if (diffDays(last.date, today) > 10 && kg > 0) { const n = down(0.93); return { kg: n, why: 'break', delta: n - kg }; }
  if (!w.length || w.some(x => x.reps == null)) return { kg, why: 'note' };
  if (hi != null && w.every(x => (x.reps ?? 0) >= hi)) return { kg: Math.round((kg + step) * 100) / 100, why: 'up', delta: step };
  const under = (s?: Session) => !!s && lo != null && work(s).length > 0 && work(s).every(x => x.reps != null && x.reps < lo);
  if (under(last) && under(has[has.length - 2]) && kg > 0) { const n = down(0.93); return { kg: n, why: 'down', delta: n - kg }; }
  return { kg, why: 'same' };
}

/** Sätze pro Muskel: Hauptmuskel 1, Nebenmuskel 0,5. Aufwärmen zählt nicht. */
export function setsPerMuscle(sets: SetRow[], ex: (id: string) => Exercise | undefined): Partial<Record<Muscle, number>> {
  const o: Partial<Record<Muscle, number>> = {};
  for (const s of sets) { if (!isWork(s)) continue; const e = ex(s.ex); if (!e) continue; for (const m of e.main) o[m] = (o[m] ?? 0) + 1; for (const m of e.sec) o[m] = (o[m] ?? 0) + 0.5; }
  return o;
}

/** Zählt als Training ab 3 Arbeitssätzen oder 20 Minuten. Importierte zählen immer. */
export function counts(w: Workout, sets: SetRow[]): boolean {
  if (w.del || w.kind === 'start') return false;
  return !!w.imp || sets.filter(isWork).length >= 3 || (!!w.start && !!w.end && w.end - w.start >= 20 * 60e3);
}

export const pausedDays = (from: string, to: string, p: Pause[]) => { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) if (p.some(x => !x.del && x.from <= d && x.to >= d)) n++; return n; };

/** Serie in Wochen. Volle Auszeit-Wochen brechen nichts, angefangene werden anteilig gerechnet. Die laufende Woche bricht nie. */
export function streak(dates: string[], goal: number, pauses: Pause[], today: string): number {
  if (!dates.length) return 0;
  const first = monday([...dates].sort()[0]); let wk = monday(today), n = 0;
  for (; wk >= first; wk = addDays(wk, -7)) {
    const c = dates.filter(d => d >= wk && d < addDays(wk, 7)).length, need = Math.ceil(goal * (7 - pausedDays(wk, addDays(wk, 6), pauses)) / 7);
    if (need > 0 && c >= need) n++; else if (need > 0 && wk !== monday(today)) break;
  }
  return n;
}

/* Heute: was am längsten nicht dran war */
export function dayGroups(d: PlanDay, ex: (id: string) => Exercise | undefined): Group[] {
  const c = new Map<Group, number>();
  for (const i of d.items) { const e = ex(i.ex); if (e?.main[0]) { const g = GROUP[e.main[0]]; c.set(g, (c.get(g) ?? 0) + i.sets); } }
  const max = Math.max(0, ...c.values());
  return [...c].filter(x => x[1] >= max / 2).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
export type Rank = { i: number; since: number | null; offer: boolean };
/** Nie oder über 28 Tage nicht trainiert, obwohl sonst trainiert wird: nur anbieten, nicht vordrängeln. */
export function rankDays(days: PlanDay[], lastBy: Partial<Record<Group, string>>, lastDay: Record<string, string>, ex: (id: string) => Exercise | undefined, today: string): Rank[] {
  const any = Object.keys(lastBy).length > 0;
  const r = days.map((d, i) => {
    const g = dayGroups(d, ex), ds = g.map(x => (lastBy[x] ? diffDays(lastBy[x]!, today) : null));
    const known = ds.filter((x): x is number => x != null), since = known.length ? Math.min(...known.slice(0, 2)) : null;
    const offer = any && (since == null || since > 28);
    return { i, since, offer, own: lastDay[d.id] ? diffDays(lastDay[d.id], today) : 999 };
  });
  return r.sort((a, b) => Number(a.offer) - Number(b.offer) || (b.since ?? 0) - (a.since ?? 0) || b.own - a.own || a.i - b.i).map(({ i, since, offer }) => ({ i, since, offer }));
}

/* Duelle */
export const strengthRatio = (art: string, max: number, bw: number) => (art === 'belt' ? (max + bw) / bw : max / bw);
export const keepUp = (done: number, goal: number) => (goal <= 0 ? 1 : Math.min(done, goal) / goal);
export const progressPct = (from: number, to: number) => (from > 0 ? ((to - from) / from) * 100 : 0);

/* Timer: feste Zeitpunkte statt gezählter Sekunden */
export type PhaseKind = 'prep' | 'work' | 'rest';
export type Phase = { kind: PhaseKind; end: number; set?: number };
export const restTimer = (now: number, s: number): Phase[] => [{ kind: 'rest', end: now + s * 1000 }];
export function guided(now: number, sets: number, work: number, rest: number, prep = 5): Phase[] {
  const o: Phase[] = []; let t = now;
  if (prep > 0) o.push({ kind: 'prep', end: (t += prep * 1000) });
  for (let i = 1; i <= sets; i++) { o.push({ kind: 'work', end: (t += work * 1000), set: i }); if (i < sets && rest > 0) o.push({ kind: 'rest', end: (t += rest * 1000), set: i }); }
  return o;
}
export const tabata = (now: number, rounds = 8, work = 20, rest = 10) => guided(now, rounds, work, rest);
export const emom = (now: number, minutes: number) => guided(now, minutes, 60, 0);
export function phaseAt(p: Phase[], now: number): { i: number; left: number; over: number } {
  const i = p.findIndex(x => x.end > now);
  return i < 0 ? { i: p.length, left: 0, over: p.length ? now - p[p.length - 1].end : 0 } : { i, left: p[i].end - now, over: 0 };
}
export const clock = (ms: number, up = false) => { const s = Math.max(0, up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const workSeconds = (lo: number | null, hi: number | null) => Math.round((((lo ?? 8) + (hi ?? lo ?? 12)) / 2) * 4);

/* Import: Format aus daten/trainings-privat.json */
const FOCUS: Record<string, Group> = { Rücken: 'back', Brust: 'chest', Schultern: 'shoulders', Bizeps: 'biceps', Trizeps: 'triceps', Bauch: 'core', Beine: 'legs' };
type RawSet = { ex: string; kg: number | null; r?: string; n?: string };
export type RawImport = { sessions?: Record<string, { date: string; kind?: string; focus?: string[]; note?: string; sets?: RawSet[] }>; weights?: Record<string, { date: string; kg: number }> };
export function importTracker(j: RawImport, knows: (id: string) => boolean, now: number) {
  const workouts: Workout[] = [], sets: SetRow[] = [], body: BodyRow[] = []; let skipped = 0;
  const ok = (s: unknown) => /^\d{4}-\d\d-\d\d$/.test(String(s));
  for (const [key, s] of Object.entries(j.sessions ?? {})) {
    if (!ok(s?.date)) { skipped++; continue; }
    const id = 'imp-' + key;
    workouts.push({ id, upd: now, date: s.date, imp: true, note: s.note || undefined, focus: (s.focus ?? []).map(f => FOCUS[f]).filter(Boolean), ...(s.kind === 'start' ? { kind: 'start' as const } : {}) });
    let nr = 0;
    (s.sets ?? []).forEach((x, i) => {
      if (!knows(x.ex)) { skipped++; return; }
      const { reps, max } = parseReps(x.r), n = Math.min(20, Math.max(1, parseReps(x.n).reps ?? 1)), kg = typeof x.kg === 'number' && isFinite(x.kg) ? x.kg : null;
      const txt = [x.r && /\D/.test(x.r) ? x.r : '', x.n && /\D/.test(x.n) ? x.n + ' ×' : ''].filter(Boolean).join(', ');
      for (let k = 0; k < n; k++) sets.push({ id: `${id}-${i}-${k}`, upd: now, w: id, ex: x.ex, nr: ++nr, type: 'n', kg, reps, ...(max ? { repsMax: max } : {}), ...(txt ? { note: txt } : {}) });
    });
  }
  for (const w of Object.values(j.weights ?? {})) if (ok(w?.date) && w.kg > 25 && w.kg < 350) body.push({ id: 'imp-w-' + w.date, upd: now, date: w.date, kg: w.kg }); else skipped++;
  return { workouts, sets, body, skipped };
}
export type RawPlan = { name: string; start: string; wochen: number; leichte_woche?: number; testwoche?: number; tage: { name: string; uebungen: { name: string; saetze: number; ziel_min: number | null; ziel_max: number | null; start_kg: number | null; pause_s: number; notiz?: string }[] }[] };
export function importPlan(j: RawPlan, find: (name: string) => string | undefined, now: number) {
  const missing: string[] = [];
  const days: PlanDay[] = j.tage.map((t, a) => ({ id: 'imp-d' + a, name: t.name, items: t.uebungen.flatMap((u, b): PlanItem[] => { const ex = find(u.name); if (!ex) { missing.push(u.name); return []; } return [{ id: `imp-d${a}-${b}`, ex, sets: u.saetze, lo: u.ziel_min, hi: u.ziel_max, kg: u.start_kg, rest: u.pause_s, note: u.notiz || undefined }]; }) }));
  return { plan: { id: 'imp-plan', upd: now, name: j.name, start: j.start, weeks: j.wochen, deload: j.leichte_woche, test: j.testwoche, days, active: true }, missing };
}

/* CSV: Semikolon und Komma, damit Excel auf Deutsch es direkt öffnet */
export const csvCell = (v: unknown) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+([.,]\d+)?$/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const csv = (rows: unknown[][]) => '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');

/** Stillstand: in den letzten 4 Einheiten kein besserer Wert als davor. */
export function stalled(ex: Exercise, sessions: Session[], bw: (d: string) => number | null): boolean {
  const v = sessions.map(s => Math.max(-1, ...s.sets.filter(isWork).map(x => (ex.art === 'body' ? val(ex, x) : e1rm(ex.art, x.kg, x.reps, bw(s.date))) ?? -1))).filter(x => x >= 0);
  if (v.length < 5) return false;
  return Math.max(...v.slice(-4)) <= Math.max(...v.slice(0, -4));
}

/** Ganzes Training am Stück: Ausführung und Pause für jeden offenen Satz. Supersätze wechseln ohne Pause, nur mit kurzem Umbau. */
export type AutoItem = { sets: number; done: number; work: number; rest: number; ss?: boolean };
export type AutoStep = { kind: PhaseKind; s: number; item: number; n: number };
export function autoPlan(items: AutoItem[], prep = 5): AutoStep[] {
  const o: AutoStep[] = [], move = Math.max(5, prep); if (prep > 0) o.push({ kind: 'prep', s: prep, item: 0, n: 0 });
  for (let a = 0; a < items.length;) {
    let b = a; while (items[b].ss && b < items.length - 1) b++;
    const g = items.slice(a, b + 1), max = Math.max(...g.map(x => x.sets));
    for (let n = 1; n <= max; n++) {
      let last: AutoItem | null = null;
      g.forEach((x, k) => { if (n <= x.done || n > x.sets) return; if (last) o.push({ kind: 'prep', s: move, item: 0, n: 0 }); o.push({ kind: 'work', s: x.work, item: a + k, n }); last = x; });
      if (last) { const r = (last as AutoItem).rest; o.push(r > 0 ? { kind: 'rest', s: r, item: 0, n: 0 } : { kind: 'prep', s: move, item: 0, n: 0 }); }
    }
    a = b + 1;
  }
  while (o.length && o[o.length - 1].kind !== 'work') o.pop();
  // Pausen zeigen, was danach kommt
  for (let i = o.length - 2; i >= 0; i--) if (o[i].kind !== 'work') { o[i].item = o[i + 1].item; o[i].n = o[i + 1].n; }
  return o;
}

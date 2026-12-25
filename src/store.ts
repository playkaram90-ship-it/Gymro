import { useSyncExternalStore } from 'react';
import * as Crypto from 'expo-crypto';
import * as D from './db';
import CATALOG from './core/catalog.json';
import type { BodyRow, CustomEx, Exercise, Goal, Group, Pause, Photo, Plan, PlanDay, Row, SetRow, Workout } from './core/types';
import { addDays, counts, GROUP, importPlan, importTracker, iso, monday, type RawImport, type RawPlan, type Session } from './core/logic';

export type Kinds = { workout: Workout; set: SetRow; body: BodyRow; goal: Goal; plan: Plan; pause: Pause; exercise: CustomEx; photo: Photo };
export type Kind = keyof Kinds;
const KINDS: Kind[] = ['workout', 'set', 'body', 'goal', 'plan', 'pause', 'exercise', 'photo'];
/** Fotos bleiben immer auf dem Handy. */
export const LOCAL_ONLY: Kind[] = ['photo'];
export type Vis = 'none' | 'crew' | 'duel';
export type Settings = { name: string; avatar: number; goal: number; lang: string; theme: 'auto' | 'light' | 'dark'; sound: boolean; vibrate: boolean; awake: boolean; prep: number; onboarded: boolean; music: boolean; health: boolean; ai: boolean; aiBody: boolean; speak: boolean; pic: string; picCrew: boolean; favs: string[]; tempo: Record<string, [number, number]>; say: boolean; guide: boolean; height: number; form: '' | 'm' | 'w'; toured: boolean; vis: { workouts: Vis; records: Vis; live: Vis; music: Vis }; url: string; key: string };
export type LiveItem = { id: string; ex: string; sets: number; lo: number | null; hi: number | null; rest: number; note?: string; ss?: boolean; kg: number | null; reps: number | null; sec: number | null; why?: string };
export type Live = { w: string; start: number; day?: string; items: LiveItem[]; cur: number; type: 'n' | 'w' | 'd'; restFrom?: number; rests: number[]; recs: string[]; auto?: { plan: { i: number; item: string; n: number; s: number }[]; ok: number[]; hold?: { at: number; s: unknown } } };
const DEF: Settings = { name: '', avatar: 0, goal: 3, lang: '', theme: 'auto', sound: true, vibrate: true, awake: true, prep: 5, onboarded: false, music: false, health: false, ai: false, aiBody: false, speak: false, pic: '', picCrew: false, favs: [], tempo: {}, say: true, guide: true, height: 0, form: '', toured: false, vis: { workouts: 'crew', records: 'crew', live: 'none', music: 'none' }, url: '', key: '' };

type State = { [K in Kind]: Map<string, Kinds[K]> };
const empty = (): State => Object.fromEntries(KINDS.map(k => [k, new Map()])) as unknown as State;
const parse = <T,>(s: string | null, d: T): T => { try { return s ? { ...d, ...JSON.parse(s) } : d; } catch { return d; } };
let S = empty(), settings: Settings = DEF, live: Live | null = null, ver = 0;
let memo = new Map<string, unknown>();
const subs = new Set<() => void>();
const bump = () => { ver++; memo = new Map(); subs.forEach(f => f()); };
const once = <T,>(k: string, f: () => T): T => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k) as T; };

export function load() {
  S = empty();
  for (const r of D.loadDocs()) if (r.kind in S) try { (S[r.kind as Kind] as Map<string, Row>).set(r.id, JSON.parse(r.data)); } catch {}
  settings = parse(D.getKv('settings'), DEF); settings.vis = { ...DEF.vis, ...settings.vis };
  const l = D.getKv('live'); try { live = l ? JSON.parse(l) : null; } catch { live = null; }
  bump();
}
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => ver, () => ver);
export const uuid = () => Crypto.randomUUID();
export const today = () => iso(new Date());

let onDirty = () => {};
export const setDirtyHook = (f: () => void) => { onDirty = f; };
export function put<K extends Kind>(kind: K, ...rows: (Omit<Kinds[K], 'upd'> & { upd?: number })[]) {
  const now = Date.now(), full = rows.map(r => ({ ...r, upd: now }) as unknown as Kinds[K]);
  D.putDocs(full.map(r => ({ kind, id: r.id, data: JSON.stringify(r), upd: r.upd })), LOCAL_ONLY.includes(kind) ? 0 : 1);
  for (const r of full) (S[kind] as Map<string, Kinds[K]>).set(r.id, r);
  bump(); onDirty();
}
export const remove = <K extends Kind>(kind: K, id: string) => { const r = S[kind].get(id); if (r) put(kind, { ...(r as Kinds[K]), del: true }); };
/** Vom Server: der jüngere Stand gewinnt, pro Zeile. */
export function merge(rows: { kind: string; id: string; data: Row; upd: number }[]) {
  const take = rows.filter(r => r.kind in S && !LOCAL_ONLY.includes(r.kind as Kind) && (S[r.kind as Kind].get(r.id)?.upd ?? -1) < r.upd);
  if (!take.length) return;
  D.putDocs(take.map(r => ({ kind: r.kind, id: r.id, data: JSON.stringify({ ...r.data, id: r.id, upd: r.upd }), upd: r.upd })), 0);
  for (const r of take) (S[r.kind as Kind] as Map<string, Row>).set(r.id, { ...r.data, id: r.id, upd: r.upd });
  bump();
}
export const get = <K extends Kind>(k: K, id: string) => S[k].get(id) as Kinds[K] | undefined;
export const all = <K extends Kind>(k: K): Kinds[K][] => once('all' + k, () => [...(S[k] as Map<string, Kinds[K]>).values()].filter(r => !r.del));
export const cfg = () => settings;
export function setCfg(p: Partial<Settings>) { settings = { ...settings, ...p }; D.setKv('settings', JSON.stringify(settings)); bump(); }
export const getLive = () => live;
export function setLive(l: Live | null) { live = l; D.setKv('live', l ? JSON.stringify(l) : null); bump(); }
export function wipeAll() { D.wipe(); load(); }

/* Übungen */
const BASE = new Map((CATALOG as unknown as Exercise[]).map(e => [e.id, e]));
export const exMap = () => once('ex', () => { const m = new Map(BASE); for (const c of S.exercise.values()) if (!c.del || S.set.size) m.set(c.id, { ...c, names: [c.name], own: true, ...(c.art === 'bar' ? { bar: 20 } : {}) }); return m; });
export const ex = (id: string) => exMap().get(id);
export const exercises = () => once('exlist', () => [...exMap().values()].filter(e => !e.own || !S.exercise.get(e.id)?.del));

/* Abgeleitetes */
export const workouts = () => once('w', () => all('workout').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.start ?? 0) - (a.start ?? 0))));
export const setsOf = (w: string) => once('sw', () => { const m = new Map<string, SetRow[]>(); for (const s of all('set')) { const a = m.get(s.w); if (a) a.push(s); else m.set(s.w, [s]); } for (const a of m.values()) a.sort((x, y) => x.nr - y.nr); return m; }).get(w) ?? [];
const byEx = () => once('be', () => {
  const m = new Map<string, Session[]>();
  for (const w of [...workouts()].reverse()) { const g = new Map<string, SetRow[]>(); for (const s of setsOf(w.id)) g.set(s.ex, [...(g.get(s.ex) ?? []), s]); for (const [e, sets] of g) m.set(e, [...(m.get(e) ?? []), { date: w.date, start: w.kind === 'start', sets, id: w.id } as Session & { id: string }]); }
  return m;
});
export const sessionsOf = (e: string, notW?: string) => { const s = byEx().get(e) ?? []; return notW ? s.filter(x => (x as Session & { id: string }).id !== notW) : s; };
export const usedEx = () => once('used', () => [...byEx()].sort((a, b) => b[1].length - a[1].length).map(x => x[0]).filter(e => ex(e)));
export const trainings = () => once('t', () => workouts().filter(w => w.id !== live?.w && counts(w, setsOf(w.id))));
export const focusOf = (w: Workout): Group[] => { const g = new Set<Group>(w.focus ?? []); for (const s of setsOf(w.id)) { const m = ex(s.ex)?.main[0]; if (m && s.type !== 'w') g.add(GROUP[m]); } return [...g]; };
export const weekDates = (d = today()) => { const a = monday(d), b = addDays(a, 7); return trainings().filter(w => w.date >= a && w.date < b).map(w => w.date).sort(); };
export const lastByGroup = () => once('lg', () => { const o: Partial<Record<Group, string>> = {}; for (const w of trainings()) for (const g of focusOf(w)) if (!o[g]) o[g] = w.date; return o; });
export const activePlan = () => { const p = all('plan'); return p.find(x => x.active) ?? p[0]; };
export const setActivePlan = (id: string) => put('plan', ...all('plan').filter(p => !!p.active !== (p.id === id)).map(p => ({ ...p, active: p.id === id })));
export const saveDay = (p: Plan, d: PlanDay) => put('plan', { ...p, days: p.days.some(x => x.id === d.id) ? p.days.map(x => (x.id === d.id ? d : x)) : [...p.days, d] });

/* Import und Export */
export type ImportResult = { workouts: number; starts: number; sets: number; plan: boolean; skipped: number; missing?: string[] };
export function importJson(text: string): ImportResult {
  const j = JSON.parse(text), now = Date.now(), r: ImportResult = { workouts: 0, starts: 0, sets: 0, plan: false, skipped: 0 };
  if (j.app === 'gymro' && j.docs) {
    for (const k of KINDS) if (Array.isArray(j.docs[k]) && k !== 'photo') { const rows = j.docs[k].filter((x: Row) => x && typeof x.id === 'string'); if (rows.length) put(k, ...rows); if (k === 'workout') r.workouts = rows.length; if (k === 'set') r.sets = rows.length; if (k === 'plan') r.plan = rows.length > 0; }
    return r;
  }
  if (j.sessions || j.weights) {
    const x = importTracker(j as RawImport, id => BASE.has(id), now);
    if (x.workouts.length) put('workout', ...x.workouts); if (x.sets.length) put('set', ...x.sets); if (x.body.length) put('body', ...x.body);
    r.workouts = x.workouts.filter(w => w.kind !== 'start').length; r.starts = x.workouts.length - r.workouts; r.sets = x.sets.length; r.skipped = x.skipped;
  }
  if (j.tage) {
    const names = new Map([...BASE.values()].filter(e => !e.ext).map(e => [e.names[0].toLowerCase(), e.id])); names.set('rudern', 'row'); names.set('curls', 'dbcurl'); names.set('trizepsdrücken am kabel', 'triceps');
    const x = importPlan(j as RawPlan, n => names.get(n.toLowerCase()), now); put('plan', x.plan); setActivePlan(x.plan.id); r.plan = true; r.skipped += x.missing.length; r.missing = x.missing;
  }
  if (!r.workouts && !r.plan && !r.starts && !j.weights) throw new Error('format');
  return r;
}
export const exportJson = () => JSON.stringify({ app: 'gymro', version: 1, exported: new Date().toISOString(), docs: Object.fromEntries(KINDS.filter(k => k !== 'photo').map(k => [k, all(k)])) }, null, 1);
